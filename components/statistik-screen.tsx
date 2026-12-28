'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Overlay } from '@/components/ui/overlay'
import { DatePickerSheet } from '@/components/ui/date-picker-sheet'
import { PickerSheet } from '@/components/ui/picker-sheet'
import { MonthNavigator } from '@/components/month-navigator'
import { CategoryBarChart, StatistikLineChart } from '@/components/statistik-chart'
import { StatistikDetail } from '@/components/statistik-detail'
import { StatistikCategoryFilterSheet } from '@/components/statistik-category-filter-sheet'
import { BookmarkScreen } from '@/components/bookmark-screen'
import { TransactionForm, type TransactionDraft } from '@/components/transaction-form'
import { TransactionsEmpty, type Lookups } from '@/components/transaction-list'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/language-provider'
import { formatCurrency, formatShortDate, todayIso } from '@/lib/format'
import { summarize } from '@/lib/transaction-utils'
import {
  STATS_MODES,
  STATS_MODE_NOUN,
  calculateAverages,
  categoryBreakdown,
  categoryTrend,
  getLineChartPoints,
  initialStatsState,
  matchesStatsType,
  reportingCategoryUid,
  shiftStatsState,
  statsRange,
  subCategoryBreakdown,
  trendMonths,
  type StatsMode,
  type StatsState,
} from '@/lib/statistics-utils'
import {
  getAllAssets,
  getAllCategoriesForReporting,
  getAllTransactions,
  getMainCurrency,
  getSettingByKey,
  initDB,
  setTransactionBookmark,
  softDeleteTransaction,
  type Asset,
  type Category,
  type Currency,
  type Transaction,
} from '@/lib/db'

type ReportType = 'income' | 'expense'

const SWIPE_THRESHOLD = 50

/** Tab "Statistik" V2 (PRD-13): laporan per kategori + drill-down per kategori. */
export function StatistikScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [today] = useState(() => new Date())
  const [state, setState] = useState<StatsState>(() => initialStatsState())
  const [type, setType] = useState<ReportType>('expense')

  const [modeOpen, setModeOpen] = useState(false)
  const [periodOpen, setPeriodOpen] = useState(false)
  const [periodField, setPeriodField] = useState<'from' | 'to' | null>(null)
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false)
  const [selectedCategoryUids, setSelectedCategoryUids] = useState<string[] | null>(null)
  const [detailUid, setDetailUid] = useState<string | null>(null)

  const [bookmarkOpen, setBookmarkOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [copyDraft, setCopyDraft] = useState<TransactionDraft | null>(null)

  const [all, setAll] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [currency, setCurrency] = useState<Currency | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [swipeGesture, setSwipeGesture] = useState<'change_date' | 'change_tab' | 'none'>('change_date')

  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  const todayValue = useMemo(
    () => ({ year: today.getFullYear(), month: today.getMonth() }),
    [today],
  )

  const load = useCallback(async () => {
    try {
      await initDB()
      const [transactions, categoryList, assetList, main, swipeSetting] = await Promise.all([
        getAllTransactions(),
        getAllCategoriesForReporting(),
        getAllAssets(),
        getMainCurrency(),
        getSettingByKey('swipe_gesture'),
      ])
      setAll(transactions)
      setCategories(categoryList)
      setAssets(assetList)
      setCurrency(main ?? null)
      setSwipeGesture((swipeSetting?.ZDATA as 'change_date' | 'change_tab' | 'none') ?? 'change_date')
      setLoadError(false)
    } catch (error) {
      console.error('Gagal memuat statistik', error)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()

    const onCurrencyChanged = (e: Event) => {
      const cur = (e as CustomEvent<Currency>).detail
      if (cur) setCurrency(cur)
      void load()
    }
    const onTransactionsChanged = () => {
      void load()
    }
    window.addEventListener('dompetku:currency-changed', onCurrencyChanged)
    window.addEventListener('dompetku:transactions-changed', onTransactionsChanged)
    window.addEventListener('dompetku:settings-changed', onTransactionsChanged)
    return () => {
      window.removeEventListener('dompetku:currency-changed', onCurrencyChanged)
      window.removeEventListener('dompetku:transactions-changed', onTransactionsChanged)
      window.removeEventListener('dompetku:settings-changed', onTransactionsChanged)
    }
  }, [load])

  const categoryMap = useMemo(
    () => new Map(categories.map((category) => [category.uid, category])),
    [categories],
  )

  const lookups: Lookups = useMemo(
    () => ({
      categories: categoryMap,
      assets: new Map(assets.map((asset) => [asset.uid, asset])),
      currency,
    }),
    [categoryMap, assets, currency],
  )

  const range = useMemo(() => statsRange(state), [state])

  const rangeRows = useMemo(
    () => all.filter((tx) => tx.ZDATE >= range.from && tx.ZDATE <= range.to),
    [all, range.from, range.to],
  )

  const availableCategoryStats = useMemo(
    () => categoryBreakdown(rangeRows, type, categoryMap),
    [rangeRows, type, categoryMap],
  )

  const activeRangeRows = useMemo(() => {
    if (!selectedCategoryUids) return rangeRows
    const allowed = new Set(selectedCategoryUids)
    return rangeRows.filter((tx) => {
      if (matchesStatsType(tx.DO_TYPE, type)) {
        const uid = reportingCategoryUid(tx, categoryMap)
        return allowed.has(uid)
      }
      return true
    })
  }, [rangeRows, selectedCategoryUids, type, categoryMap])

  const activeAllRows = useMemo(() => {
    if (!selectedCategoryUids) return all
    const allowed = new Set(selectedCategoryUids)
    return all.filter((tx) => {
      if (matchesStatsType(tx.DO_TYPE, type)) {
        const uid = reportingCategoryUid(tx, categoryMap)
        return allowed.has(uid)
      }
      return true
    })
  }, [all, selectedCategoryUids, type, categoryMap])

  const totals = useMemo(() => summarize(activeRangeRows), [activeRangeRows])
  const currentTotal = type === 'income' ? totals.income : totals.expense

  const averages = useMemo(
    () => calculateAverages(currentTotal, activeRangeRows, type, state, today),
    [currentTotal, activeRangeRows, type, state, today],
  )

  const lineChartPoints = useMemo(
    () => getLineChartPoints(state.mode === 'yearly' ? activeAllRows : activeRangeRows, type, state),
    [activeAllRows, activeRangeRows, type, state],
  )

  const stats = useMemo(
    () => categoryBreakdown(activeRangeRows, type, categoryMap),
    [activeRangeRows, type, categoryMap],
  )
  const selected = useMemo(
    () => stats.find((stat) => stat.uid === detailUid) ?? null,
    [stats, detailUid],
  )

  const detailRows = useMemo(
    () =>
      detailUid
        ? rangeRows.filter(
            (tx) => matchesStatsType(tx.DO_TYPE, type) && reportingCategoryUid(tx, categoryMap) === detailUid,
          )
        : [],
    [rangeRows, detailUid, type, categoryMap],
  )
  const categoryLinePoints = useMemo(() => {
    if (!detailUid) return null
    return getLineChartPoints(
      state.mode === 'yearly' ? all : rangeRows,
      type,
      state,
      detailUid,
      categoryMap,
    )
  }, [all, rangeRows, type, state, detailUid, categoryMap])

  const detailSubs = useMemo(
    () => (detailUid ? subCategoryBreakdown(detailRows, detailUid, categoryMap) : []),
    [detailRows, detailUid, categoryMap],
  )
  const detailTrend = useMemo(() => {
    if (!detailUid) return []
    const rows = all.filter(
      (tx) => matchesStatsType(tx.DO_TYPE, type) && reportingCategoryUid(tx, categoryMap) === detailUid,
    )
    return categoryTrend(rows, trendMonths(state))
  }, [all, detailUid, type, categoryMap, state])

  const bookmarks = useMemo(() => all.filter((tx) => tx.MARK === 1), [all])

  const openEdit = (tx: Transaction) => {
    setEditing(tx)
    setCopyDraft(null)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  const openAdd = (targetDate: string, categoryUid?: string, categoryName?: string) => {
    setEditing(null)
    const todayIsoValue = todayIso()
    const isPast = targetDate < todayIsoValue
    const now = new Date()
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    setCopyDraft({
      type: type === 'income' ? 'income' : 'expense',
      date: targetDate,
      time: isPast ? '20:55' : currentTime,
      amount: 0,
      categoryUid: categoryUid ?? null,
      categoryName: categoryName ?? null,
      assetUid: null,
      assetName: null,
      toAssetUid: null,
      toAssetName: null,
      fee: 0,
      note: '',
      description: '',
      mark: false,
      tagUids: [],
      recurType: null,
      recurFreq: null,
      installmentMonths: null,
    })
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  const step = (delta: number) => {
    setState((current) => shiftStatsState(current, delta))
  }

  const handleSwipeDown = (event: React.PointerEvent<HTMLElement>) => {
    swipeStart.current = { x: event.clientX, y: event.clientY }
  }

  const handleSwipeUp = (event: React.PointerEvent<HTMLElement>) => {
    if (!swipeStart.current) return
    const dx = event.clientX - swipeStart.current.x
    const dy = event.clientY - swipeStart.current.y
    swipeStart.current = null
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (swipeGesture === 'none') return
    step(dx < 0 ? 1 : -1)
  }

  const prevButton = (
    <Button
      variant="ghost"
      size="icon-sm"
      className="size-8 rounded-full hover:bg-muted"
      aria-label="Periode sebelumnya"
      data-testid="stats-prev"
      onClick={() => step(-1)}
    >
      <ChevronLeft className="size-4" />
    </Button>
  )
  const nextButton = (
    <Button
      variant="ghost"
      size="icon-sm"
      className="size-8 rounded-full hover:bg-muted"
      aria-label="Periode selanjutnya"
      data-testid="stats-next"
      onClick={() => step(1)}
    >
      <ChevronRight className="size-4" />
    </Button>
  )

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 flex min-h-16 w-full items-center justify-between gap-2 bg-card/95 px-5 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-md dark:border-b dark:border-border/60 dark:shadow-none md:px-10">
        <h1 className="sr-only">Statistik</h1>
        <div className="flex w-full items-center justify-between gap-2">
          {state.mode === 'monthly' ? (
            <MonthNavigator
              value={state.anchor}
              today={todayValue}
              onChange={(anchor) => setState((current) => ({ ...current, anchor }))}
            />
          ) : state.mode === 'yearly' ? (
            <MonthNavigator
              variant="year"
              value={state.anchor}
              today={todayValue}
              onChange={(anchor) => setState((current) => ({ ...current, anchor }))}
            />
          ) : state.mode === 'weekly' ? (
            <div className="flex min-w-0 items-center gap-0.5">
              {prevButton}
              <span
                data-testid="stats-period-label"
                className="truncate px-1 text-xs font-semibold tabular-nums text-foreground sm:text-sm md:text-base"
              >
                {range.label}
              </span>
              {nextButton}
            </div>
          ) : (
            <button
              type="button"
              data-testid="stats-period-button"
              onClick={() => setPeriodOpen(true)}
              className="flex min-w-0 items-center gap-1.5 rounded-[12px] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 sm:text-sm"
            >
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{range.label}</span>
            </button>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant={selectedCategoryUids ? 'secondary' : 'ghost'}
              size="sm"
              data-testid="stats-category-filter-button"
              aria-label="Filter kategori"
              onClick={() => setCategoryFilterOpen(true)}
              className={cn(
                'h-9 shrink-0 gap-1.5 rounded-[12px] px-2.5 text-xs font-semibold md:text-sm',
                selectedCategoryUids &&
                  'border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20',
              )}
            >
              <Filter className="size-3.5" aria-hidden="true" />
              <span>{selectedCategoryUids ? `${selectedCategoryUids.length}` : 'Filter'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              data-testid="stats-mode-button"
              aria-haspopup="dialog"
              onClick={() => setModeOpen(true)}
              className="h-9 shrink-0 gap-1 rounded-[12px] text-xs font-semibold md:text-sm"
            >
              {t.stats.modes[state.mode]}
              <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </header>

      <section
        data-testid="stats-content"
        className="flex flex-1 touch-pan-y flex-col gap-4 px-5 py-6 md:px-10"
        onPointerDown={handleSwipeDown}
        onPointerUp={handleSwipeUp}
        onPointerCancel={() => {
          swipeStart.current = null
        }}
      >
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 rounded-[12px] border border-border/60 bg-card p-1 shadow-sm"
        >
          {(['income', 'expense'] as const).map((id) => {
            const active = type === id
            const total = id === 'income' ? totals.income : totals.expense
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`stats-type-${id}`}
                onClick={() => {
                  setType(id)
                  setSelectedCategoryUids(null)
                }}
                className={cn(
                  'flex flex-col items-start gap-0.5 rounded-[10px] px-3 py-2 text-left transition-colors duration-200',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-muted/60',
                )}
              >
                <span className="text-[11px] font-medium sm:text-xs">
                  {id === 'income' ? t.stats.income : t.stats.expense}
                </span>
                <span
                  data-testid={`stats-total-${id}`}
                  className="text-xs font-semibold tabular-nums sm:text-sm"
                >
                  {formatCurrency(total, currency)}
                </span>
              </button>
            )
          })}
        </div>

        {selectedCategoryUids && (
          <div
            data-testid="stats-filter-active-chip"
            className="flex items-center justify-between rounded-[12px] border border-border/60 bg-card px-4 py-2 text-xs shadow-sm"
          >
            <span className="text-muted-foreground">
              Menampilkan <b className="text-foreground">{selectedCategoryUids.length}</b> dari {availableCategoryStats.length} kategori
            </span>
            <button
              type="button"
              data-testid="stats-filter-reset-button"
              onClick={() => setSelectedCategoryUids(null)}
              className="font-semibold text-primary hover:underline focus-visible:outline-none"
            >
              Reset
            </button>
          </div>
        )}

        {/* 1. Metrik Rata-rata Harian & Rata-rata Asli */}
        <div
          data-testid="stats-averages-card"
          className="grid grid-cols-2 gap-2 rounded-[12px] border border-border/60 bg-card p-4 shadow-sm"
        >
          <div className="flex flex-col gap-0.5 border-r border-border/40 pr-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.stats.dailyAverage}
            </span>
            <span
              data-testid="stats-daily-average-value"
              className="text-xs font-bold text-foreground tabular-nums sm:text-sm"
            >
              {formatCurrency(averages.dailyAverage, currency)}
            </span>
            <span className="text-[10px] text-muted-foreground/80">
              {averages.elapsedDays} {t.stats.elapsedDaysLabel}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 pl-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.stats.activeAverage}
            </span>
            <span
              data-testid="stats-active-average-value"
              className="text-xs font-bold text-foreground tabular-nums sm:text-sm"
            >
              {formatCurrency(averages.activeDayAverage, currency)}
            </span>
            <span className="text-[10px] text-muted-foreground/80">
              {averages.activeDays} {t.stats.activeDaysLabel}
            </span>
          </div>
        </div>

        {loadError ? (
          <TransactionsEmpty
            testId="stats-error"
            hint="Data statistik gagal dimuat. Coba muat ulang halaman."
          />
        ) : loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Memuat…</p>
        ) : stats.length === 0 ? (
          <TransactionsEmpty
            testId="stats-empty"
            hint={t.stats.noData}
          />
        ) : (
          <>
            <StatistikLineChart
              points={lineChartPoints}
              currency={currency}
              mode={state.mode}
            />

            <CategoryBarChart stats={stats} />

            <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
              {stats.map((stat) => (
                <button
                  key={stat.uid}
                  type="button"
                  data-testid={`stats-row-${stat.uid}`}
                  onClick={() => setDetailUid(stat.uid)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25 active:bg-muted"
                >
                  <span
                    data-testid={`stats-percent-${stat.uid}`}
                    className="w-11 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums"
                  >
                    {Math.round(stat.percent)}%
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: stat.color }}
                    />
                    <span className="truncate text-xs font-medium text-foreground sm:text-sm">
                      {stat.name}
                    </span>
                  </span>
                  <span
                    data-testid={`stats-amount-${stat.uid}`}
                    className="shrink-0 text-xs font-semibold text-foreground tabular-nums sm:text-sm"
                  >
                    {formatCurrency(stat.amount, currency)}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <PickerSheet
        open={modeOpen}
        title={t.stats.rangeMode}
        testId="stats-mode-picker"
        searchable={false}
        selected={state.mode}
        items={STATS_MODES.map((mode) => ({ value: mode.id, label: t.stats.modes[mode.id] }))}
        onSelect={(value) => {
          setState((current) => ({ ...current, mode: value as StatsMode }))
          setModeOpen(false)
        }}
        onClose={() => setModeOpen(false)}
      />

      <Overlay
        open={periodOpen}
        onClose={() => setPeriodOpen(false)}
        align="bottom"
        label={t.stats.periodSheet.title}
        testId="stats-period-sheet"
      >
        <div className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border/60 bg-card px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/35" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">{t.stats.periodSheet.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t.stats.periodSheet.desc}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              {t.stats.periodSheet.from}
              <button
                type="button"
                data-testid="stats-period-from"
                aria-label="Tanggal awal"
                aria-haspopup="dialog"
                onClick={() => setPeriodField('from')}
                className="flex h-12 items-center justify-between gap-2 rounded-[12px] border border-input bg-background px-3.5 text-sm font-semibold text-foreground tabular-nums transition-colors hover:bg-muted/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              >
                {formatShortDate(state.from)}
                <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              {t.stats.periodSheet.to}
              <button
                type="button"
                data-testid="stats-period-to"
                aria-label="Tanggal akhir"
                aria-haspopup="dialog"
                onClick={() => setPeriodField('to')}
                className="flex h-12 items-center justify-between gap-2 rounded-[12px] border border-input bg-background px-3.5 text-sm font-semibold text-foreground tabular-nums transition-colors hover:bg-muted/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              >
                {formatShortDate(state.to)}
                <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </div>
          </div>
          <Button
            type="button"
            className="mt-4 h-12 w-full rounded-[12px] font-bold shadow-sm active:scale-95"
            data-testid="stats-period-apply"
            onClick={() => setPeriodOpen(false)}
          >
            {t.stats.periodSheet.apply}
          </Button>
        </div>
      </Overlay>

      <DatePickerSheet
        open={periodField !== null}
        value={(periodField === 'to' ? state.to : state.from) || state.from}
        title={periodField === 'to' ? t.stats.periodSheet.endDate : t.stats.periodSheet.startDate}
        onSelect={(iso) =>
          setState((current) =>
            periodField === 'to' ? { ...current, to: iso } : { ...current, from: iso },
          )
        }
        onClose={() => setPeriodField(null)}
      />

      <StatistikCategoryFilterSheet
        open={categoryFilterOpen}
        onClose={() => setCategoryFilterOpen(false)}
        categories={availableCategoryStats}
        selectedUids={selectedCategoryUids}
        onApply={(uids) => {
          setSelectedCategoryUids(uids)
          setCategoryFilterOpen(false)
        }}
        currency={currency}
      />

      <StatistikDetail
        open={Boolean(detailUid)}
        stat={
          selected ??
          (detailUid
            ? (() => {
                const cat = categories.find((c) => c.uid === detailUid)
                if (!cat) return null
                return {
                  uid: cat.uid,
                  name: cat.NAME,
                  color: '#0f766e',
                  amount: 0,
                  percent: 0,
                  count: 0,
                }
              })()
            : null)
        }
        rows={detailRows}
        subStats={detailSubs}
        trend={detailTrend}
        linePoints={categoryLinePoints}
        mode={state.mode}
        rangeLabel={range.label}
        modeNoun={STATS_MODE_NOUN[state.mode]}
        lookups={lookups}
        onClose={() => setDetailUid(null)}
        onSwipePeriod={(delta) => {
          setState((current) => {
            if (current.mode === 'yearly') {
              return { ...current, anchor: { ...current.anchor, year: current.anchor.year + delta } }
            }
            const nextDate = new Date(current.anchor.year, current.anchor.month + delta, 1)
            return {
              ...current,
              anchor: { year: nextDate.getFullYear(), month: nextDate.getMonth() },
            }
          })
        }}
        onOpenTransaction={openEdit}
        onAddDate={(dateIso) => openAdd(dateIso, selected?.uid, selected?.name)}
      />

      <BookmarkScreen
        open={bookmarkOpen}
        transactions={bookmarks}
        lookups={lookups}
        onClose={() => setBookmarkOpen(false)}
        onOpen={(tx) => {
          setBookmarkOpen(false)
          openEdit(tx)
        }}
        onUnmark={async (uids) => {
          for (const uid of uids) {
            const row = all.find((tx) => tx.uid === uid)
            if (row?.id) await setTransactionBookmark(row.id, false)
          }
          await load()
        }}
      />

      <TransactionForm
        key={formKey}
        open={formOpen}
        transaction={editing}
        initial={copyDraft}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={async (keepOpen) => {
          await load()
          if (!keepOpen) {
            setFormOpen(false)
            setEditing(null)
          }
        }}
        onDeleted={async () => {
          if (editing?.id) await softDeleteTransaction(editing.id)
          setFormOpen(false)
          setEditing(null)
          await load()
        }}
        onOpenBookmarks={() => {
          setFormOpen(false)
          setBookmarkOpen(true)
        }}
        onCopy={(draft) => {
          setFormOpen(false)
          setEditing(null)
          setCopyDraft(draft)
          setFormKey((key) => key + 1)
          setFormOpen(true)
        }}
      />
    </div>
  )
}
