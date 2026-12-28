'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  ChevronRight,
  Layers,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/language-provider'
import {
  type Currency,
  type InvestmentAsset,
  type InvestmentRecord,
  getInvestments,
  getInvestmentRecords,
  getMainCurrency,
  initDB,
} from '@/lib/db'
import { formatCurrency, formatPercent3, formatShortDate } from '@/lib/format'
import { InvestmentDetailScreen } from '@/components/investment-detail-screen'
import { InvestmentFormSheet } from '@/components/investment-form-sheet'
import { InvestmentMergedScreen } from '@/components/investment-merged-screen'
import { cn } from '@/lib/utils'

type AssetSummaryData = {
  asset: InvestmentAsset
  records: InvestmentRecord[]
  currentValue: number
  previousValue: number
  diff: number
  diffPercent: number
  hasPnl: boolean
}

export function InvestmentsScreen() {
  const { t } = useTranslation()
  const [investments, setInvestments] = useState<InvestmentAsset[]>([])
  const [summaries, setSummaries] = useState<Map<string, AssetSummaryData>>(new Map())
  const [currency, setCurrency] = useState<Currency | null>(null)
  const [selectedAsset, setSelectedAsset] = useState<InvestmentAsset | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [mergedOpen, setMergedOpen] = useState(false)
  const [recordsByAsset, setRecordsByAsset] = useState<Map<string, InvestmentRecord[]>>(new Map())
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      await initDB()
      const [list, mainCur] = await Promise.all([
        getInvestments(),
        getMainCurrency(),
      ])
      setInvestments(list)
      setCurrency(mainCur ?? null)

      const sumMap = new Map<string, AssetSummaryData>()
      const recsMap = new Map<string, InvestmentRecord[]>()
      for (const item of list) {
        const records = await getInvestmentRecords(item.uid)
        recsMap.set(item.uid, records)

        let runningCapital = 0
        let latestPnl = 0
        let hasPnl = false
        for (const r of records) {
          if (r.type === 'deposit') runningCapital += r.amount
          else if (r.type === 'pnl') {
            latestPnl = r.amount
            hasPnl = true
          }
        }
        const currentValue = runningCapital + latestPnl
        const totalDeposit = runningCapital
        const pnlAmount = latestPnl
        const pnlPercent = totalDeposit > 0 ? (pnlAmount / totalDeposit) * 100 : 0

        sumMap.set(item.uid, {
          asset: item,
          records,
          currentValue,
          previousValue: totalDeposit,
          diff: pnlAmount,
          diffPercent: pnlPercent,
          hasPnl,
        })
      }
      setSummaries(sumMap)
      setRecordsByAsset(recsMap)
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
    window.addEventListener('dompetku:currency-changed', onCurrencyChanged)
    return () => window.removeEventListener('dompetku:currency-changed', onCurrencyChanged)
  }, [load])

  const totalPortfolioValue = Array.from(summaries.values()).reduce(
    (sum, s) => sum + s.currentValue,
    0,
  )

  const totalPortfolioDiff = Array.from(summaries.values()).reduce(
    (sum, s) => sum + s.diff,
    0,
  )
  const totalPortfolioCapital = Array.from(summaries.values()).reduce(
    (sum, s) => sum + s.previousValue,
    0,
  )
  const totalPortfolioPercent =
    totalPortfolioCapital > 0 ? (totalPortfolioDiff / totalPortfolioCapital) * 100 : 0

  return (
    <div className="flex flex-1 flex-col" data-testid="investments-screen">
      <header className="sticky top-0 z-30 flex min-h-16 w-full items-center justify-between gap-3 bg-card/95 px-5 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-md dark:border-b dark:border-border/60 dark:shadow-none md:px-10">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            {t.investments.subtitle}
          </p>
          <h1
            className="truncate text-[18px] leading-6 font-bold tracking-tight text-foreground"
            data-testid="investments-header-title"
          >
            {t.investments.title}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {investments.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 rounded-[12px] text-xs font-semibold"
              data-testid="investments-merge-button"
              onClick={() => setMergedOpen(true)}
            >
              <Layers className="size-3.5" aria-hidden="true" />
              <span>Gabung</span>
            </Button>
          )}
          <Button
            size="sm"
            className="h-9 gap-1.5 rounded-[12px] text-xs font-semibold shadow-sm"
            data-testid="investments-add-button"
            onClick={() => setFormOpen(true)}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>{t.investments.addAsset}</span>
          </Button>
        </div>
      </header>

      <section className="flex flex-1 flex-col px-5 py-6 pb-28 md:px-10">
        <div className="flex flex-1 flex-col gap-5">
          {/* Kartu Ringkasan Total Portofolio */}
          <div
            data-testid="portfolio-summary-card"
            className="rounded-[12px] border border-border/60 bg-card p-5 text-center shadow-sm"
          >
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
              {t.investments.totalValue}
            </p>
            <p
              data-testid="portfolio-total-value"
              className="mt-1 text-3xl font-extrabold tracking-tight text-foreground tabular-nums"
            >
              {formatCurrency(totalPortfolioValue, currency)}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                  totalPortfolioDiff > 0
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : totalPortfolioDiff < 0
                    ? 'bg-rose-500/10 text-rose-500'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {totalPortfolioDiff > 0 ? (
                  <TrendingUp className="size-3.5" aria-hidden="true" />
                ) : totalPortfolioDiff < 0 ? (
                  <TrendingDown className="size-3.5" aria-hidden="true" />
                ) : null}
                <span>
                  {totalPortfolioDiff > 0 ? '+' : ''}
                  {formatCurrency(totalPortfolioDiff, currency)} ({totalPortfolioDiff > 0 ? '+' : ''}
                  {formatPercent3(totalPortfolioPercent)})
                </span>
              </span>
              <span className="text-xs text-muted-foreground">
                ({investments.length} {t.investments.allInvestments})
              </span>
            </div>
          </div>

          {/* Daftar Aset Investasi */}
          {loading ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Memuat…</p>
          ) : investments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-border/60 bg-card px-5 py-16 text-center shadow-sm">
              <div className="mb-3 flex size-14 items-center justify-center rounded-[12px] bg-primary/10 text-primary">
                <Wallet className="size-7" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-foreground">{t.investments.emptyTitle}</h2>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                {t.investments.emptyDesc}
              </p>
              <Button
                className="mt-4 h-10 gap-1.5 rounded-[12px] px-4 text-xs font-semibold shadow-sm"
                data-testid="investments-empty-add-button"
                onClick={() => setFormOpen(true)}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{t.investments.addAsset}</span>
              </Button>
            </div>
          ) : (
            <div
              className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm"
              data-testid="investments-list"
            >
              {investments.map((item) => {
                const summary = summaries.get(item.uid)
                const currentVal = summary?.currentValue ?? 0
                const diffVal = summary?.diff ?? 0
                const diffPct = summary?.diffPercent ?? 0
                const recordCount = summary?.records.length ?? 0
                const lastRecord = recordCount > 0 ? summary?.records[recordCount - 1] : null
                const hasPnl = summary?.hasPnl ?? false

                return (
                  <button
                    key={item.uid}
                    type="button"
                    data-testid={`investment-card-${item.uid}`}
                    onClick={() => setSelectedAsset(item)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25 active:bg-muted"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-foreground">
                        {item.name}
                      </span>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {lastRecord ? (
                          <span>
                            {t.investments.lastUpdated}: {formatShortDate(lastRecord.date)}
                          </span>
                        ) : (
                          <span>{t.investments.noRecords}</span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="block text-sm font-bold text-foreground tabular-nums">
                        {formatCurrency(currentVal, currency)}
                      </span>

                      {hasPnl ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums',
                            diffVal > 0
                              ? 'text-emerald-500'
                              : diffVal < 0
                              ? 'text-rose-500'
                              : 'text-muted-foreground',
                          )}
                        >
                          {diffVal > 0 ? '+' : ''}
                          {formatCurrency(diffVal, currency)} ({diffVal > 0 ? '+' : ''}
                          {formatPercent3(diffPct)})
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {recordCount === 0
                            ? t.investments.noRecords
                            : recordCount === 1
                            ? t.investments.entrySingular
                            : `${recordCount} ${t.investments.entryPlural}`}
                        </span>
                      )}
                    </div>

                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Form Tambah Investasi Baru */}
      <InvestmentFormSheet
        open={formOpen}
        investment={null}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />

      {/* Layar Detail Investasi */}
      <InvestmentDetailScreen
        open={Boolean(selectedAsset)}
        investment={selectedAsset}
        onClose={() => setSelectedAsset(null)}
        onUpdated={load}
      />

      {/* Layar Gabung Aset (Multi-Asset Merge - Read Only) */}
      <InvestmentMergedScreen
        open={mergedOpen}
        investments={investments}
        recordsByAsset={recordsByAsset}
        currency={currency}
        onClose={() => setMergedOpen(false)}
      />
    </div>
  )
}
