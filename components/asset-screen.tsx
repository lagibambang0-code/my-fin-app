'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowUpDown,
  BarChart3,
  ChevronRight,
  Eye,
  EyeOff,
  MoreVertical,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useTranslation } from '@/components/language-provider'
import { Button } from '@/components/ui/button'
import { Overlay } from '@/components/ui/overlay'
import { AssetForm } from '@/components/asset-form'
import { AssetDetail } from '@/components/asset-detail'
import { AssetVisibilityScreen } from '@/components/asset-visibility-screen'
import { AssetDeleteScreen } from '@/components/asset-delete-screen'
import { AssetReorderScreen } from '@/components/asset-reorder-screen'
import { cn } from '@/lib/utils'
import {
  ASSET_GROUP_TYPE,
  type Asset,
  type AssetGroup,
  type AssetSummary,
  type Currency,
  getAllAssets,
  getAssetBalances,
  getAssetByUid,
  getAssetGroups,
  getAssetSummary,
  getCurrencyByUid,
  getMainCurrency,
  initDB,
  softDeleteAsset,
  getAllTransactions,
  type Transaction,
} from '@/lib/db'
import { computeCardCycles, computeCardCycleAmounts } from '@/lib/asset-utils'
import { formatCurrency, formatDayMonth } from '@/lib/format'

const GROUP_NAMES_EN_TO_ID: Record<string, string> = {
  Cash: 'Tunai',
  Accounts: 'Bank',
  Card: 'Kartu',
  'Debit Card': 'Kartu debit',
  Savings: 'Tabungan',
  'Top-Up/Prepaid': 'Top-up / Prabayar',
  Investments: 'Investasi',
  Trading: 'Trading',
  Overdrafts: 'Cerukan',
  Loan: 'Pinjaman',
  Insurance: 'Asuransi',
  Others: 'Lainnya',
}

const GROUP_NAMES_ID_TO_EN: Record<string, string> = {
  Tunai: 'Cash',
  Bank: 'Accounts',
  Kartu: 'Card',
  'Kartu debit': 'Debit Card',
  Tabungan: 'Savings',
  'Top-up / Prabayar': 'Top-Up/Prepaid',
  Investasi: 'Investments',
  Trading: 'Trading',
  Cerukan: 'Overdrafts',
  Pinjaman: 'Loan',
  Lainnya: 'Others',
}

export function AssetScreen() {
  const router = useRouter()
  const { t, language } = useTranslation()
  const [groups, setGroups] = useState<AssetGroup[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [summary, setSummary] = useState<AssetSummary>({
    assets: 0,
    liabilities: 0,
    total: 0,
  })
  const [mainCurrency, setMainCurrency] = useState<Currency | null>(null)
  const [currencyMap, setCurrencyMap] = useState<Record<string, Currency>>({})
  const [balances, setBalances] = useState<Map<string, number>>(new Map())
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)

  const [menuOpen, setMenuOpen] = useState(false)
  const [dragStartY, setDragStartY] = useState<number | null>(null)
  const [dragOffsetY, setDragOffsetY] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Asset | null>(null)
  const [formGroupUid, setFormGroupUid] = useState<string | null>(null)
  const [visibilityOpen, setVisibilityOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [reorderOpen, setReorderOpen] = useState(false)
  const [detailAsset, setDetailAsset] = useState<Asset | null>(null)

  const load = useCallback(async () => {
    await initDB()
    const [g, a, s, main, balanceMap, txs] = await Promise.all([
      getAssetGroups(),
      getAllAssets(),
      getAssetSummary(),
      getMainCurrency(),
      getAssetBalances(),
      getAllTransactions(),
    ])
    setTransactions(txs)
    setGroups(g)
    setAssets(a)
    setSummary(s)
    setMainCurrency(main ?? null)
    setBalances(balanceMap)

    const map: Record<string, Currency> = {}
    for (const asset of a) {
      if (!map[asset.currencyUid]) {
        const cur = await getCurrencyByUid(asset.currencyUid)
        if (cur) map[asset.currencyUid] = cur
      }
    }
    setCurrencyMap(map)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()

    const onCurrencyChanged = (e: Event) => {
      const cur = (e as CustomEvent<Currency>).detail
      if (cur) setMainCurrency(cur)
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

  const currencyFor = (asset: Asset) => currencyMap[asset.currencyUid] ?? mainCurrency
  const balanceFor = (asset: Asset) => balances.get(asset.uid) ?? 0

  const openAdd = () => {
    setEditing(null)
    setFormGroupUid(null)
    setMenuOpen(false)
    setFormOpen(true)
  }

  const openEdit = async (asset: Asset) => {
    const latestBalances = await getAssetBalances()
    setBalances(latestBalances)
    setEditing(asset)
    setFormGroupUid(null)
    setMenuOpen(false)
    setFormOpen(true)
  }

  const visibleByGroup = (groupUid: string) =>
    assets.filter((a) => a.groupUid === groupUid && a.IS_SHOW === 1)

  const visibleGroups = groups.filter((group) =>
    assets.some((a) => a.groupUid === group.uid),
  )

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 flex min-h-16 w-full items-center justify-between gap-3 bg-card/95 px-5 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-md dark:border-b dark:border-border/60 dark:shadow-none md:px-10">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            {t.asset.subtitle}
          </p>
          <h1 className="truncate text-[18px] leading-6 font-bold tracking-tight text-foreground">
            {t.asset.title}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-full transition-all hover:bg-muted active:scale-95"
            aria-label="Total statistik"
            data-testid="asset-stats-button"
            onClick={() => router.push('/accounts/stats')}
          >
            <BarChart3 className="size-4.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-full transition-all hover:bg-muted active:scale-95"
            aria-label="Menu aset"
            data-testid="asset-edit-button"
            onClick={() => setMenuOpen(true)}
          >
            <MoreVertical className="size-4.5" />
          </Button>
        </div>
      </header>

      <section className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
          {/* Ringkasan saldo */}
          <dl
            className="grid grid-cols-3 gap-2 rounded-[12px] border border-border/60 bg-card p-4 shadow-sm"
            data-testid="asset-summary"
          >
            <SummaryItem
              label={t.asset.assets}
              value={formatCurrency(summary.assets, mainCurrency)}
              testId="asset-summary-assets"
            />
            <SummaryItem
              label={t.asset.liabilities}
              value={formatCurrency(summary.liabilities, mainCurrency)}
              testId="asset-summary-liabilities"
            />
            <SummaryItem
              label={t.asset.total}
              value={formatCurrency(summary.total, mainCurrency)}
              testId="asset-summary-total"
              emphasis
            />
          </dl>

          {loading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Memuat…</p>
          ) : visibleGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-border/60 bg-card px-5 py-12 text-center shadow-sm">
              <div className="mb-3 flex size-16 items-center justify-center rounded-full bg-muted">
                <Wallet className="size-7 text-primary" />
              </div>
              <h2 className="text-base font-semibold text-foreground">{t.asset.emptyAccounts}</h2>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                {t.asset.emptyAccountsHint}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleGroups.map((group) => {
                const groupAssets = visibleByGroup(group.uid)
                const groupTotal = groupAssets.reduce((sum, a) => sum + balanceFor(a), 0)
                const isCredit = group.TYPE === ASSET_GROUP_TYPE.creditCard
                const cardAsset = isCredit ? assets.find((a) => a.groupUid === group.uid) : null
                const cycles =
                  cardAsset && cardAsset.CARD_DAY_FIN
                    ? computeCardCycles(cardAsset.CARD_DAY_FIN, cardAsset.CARD_DAY_PAY)
                    : null
                return (
                  <section key={group.uid} data-testid={`asset-group-${group.ACC_GROUP_NAME}`}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
                      <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        {language === 'en'
                          ? (GROUP_NAMES_ID_TO_EN[group.ACC_GROUP_NAME] ?? group.ACC_GROUP_NAME)
                          : (GROUP_NAMES_EN_TO_ID[group.ACC_GROUP_NAME] ?? group.ACC_GROUP_NAME)}
                      </h2>
                      <span
                        className="text-xs font-medium text-muted-foreground tabular-nums"
                        data-testid={`asset-group-total-${group.ACC_GROUP_NAME}`}
                      >
                        {formatCurrency(groupTotal, mainCurrency)}
                      </span>
                    </div>

                    <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
                      {cycles && (
                        <>
                          <CardCycleRow
                            label={t.asset.mustPay}
                            payLabel={t.asset.paymentDate}
                            cycle={cycles.payable}
                            amount={computeCardCycleAmounts(cycles, transactions, cardAsset!.uid).payableAmount}
                            currency={currencyFor(cardAsset!)}
                            testId={`card-payable-${group.ACC_GROUP_NAME}`}
                          />
                          <CardCycleRow
                            label={t.asset.willPay}
                            payLabel={t.asset.paymentDate}
                            cycle={cycles.upcoming}
                            amount={computeCardCycleAmounts(cycles, transactions, cardAsset!.uid).upcomingAmount}
                            currency={currencyFor(cardAsset!)}
                            testId={`card-upcoming-${group.ACC_GROUP_NAME}`}
                          />
                        </>
                      )}
                      {groupAssets.map((asset) => (
                        <button
                          key={asset.uid}
                          type="button"
                          data-testid={`asset-row-${asset.NIC_NAME}`}
                          onClick={() => setDetailAsset(asset)}
                          className={cn(
                            'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors',
                            'hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25 active:bg-muted',
                          )}
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="truncate text-sm font-medium text-foreground">
                              {asset.NIC_NAME}
                            </span>
                            {asset.IS_SHOW === 0 && (
                              <EyeOff
                                aria-label="Disembunyikan"
                                className="size-3.5 shrink-0 text-muted-foreground"
                              />
                            )}
                          </span>
                          <span className="shrink-0 text-sm font-medium text-foreground tabular-nums">
                            {formatCurrency(balanceFor(asset), currencyFor(asset))}
                          </span>
                          <ChevronRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>

        {/* Menu Aset */}
        <Overlay
          open={menuOpen}
          onClose={() => {
            setDragStartY(null)
            setDragOffsetY(0)
            setMenuOpen(false)
          }}
          align="bottom"
          label="Menu aset"
          testId="asset-menu"
        >
          <div
            style={{
              transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
              transition: dragStartY !== null ? 'none' : 'transform 200ms ease-out',
            }}
            className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border/60 bg-card pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out"
          >
            <div
              className="touch-none select-none cursor-grab pb-3 active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setDragStartY(e.clientY)
              }}
              onPointerMove={(e) => {
                if (dragStartY === null) return
                const delta = e.clientY - dragStartY
                setDragOffsetY(delta > 0 ? delta : 0)
              }}
              onPointerUp={() => {
                if (dragOffsetY > 80) setMenuOpen(false)
                setDragStartY(null)
                setDragOffsetY(0)
              }}
              onPointerCancel={() => {
                setDragStartY(null)
                setDragOffsetY(0)
              }}
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-muted-foreground/35" aria-hidden="true" />
            </div>
            <div className="divide-y divide-border/40">
              <MenuItem
                icon={<Plus className="size-4" />}
                label={t.asset.menuAdd}
                testId="asset-menu-add"
                onClick={openAdd}
              />
              <MenuItem
                icon={<Eye className="size-4" />}
                label={t.asset.menuVisibility}
                testId="asset-menu-visibility"
                onClick={() => {
                  setMenuOpen(false)
                  setVisibilityOpen(true)
                }}
              />
              <MenuItem
                icon={<Trash2 className="size-4" />}
                label={t.asset.menuDelete}
                testId="asset-menu-delete"
                onClick={() => {
                  setMenuOpen(false)
                  setDeleteOpen(true)
                }}
              />
              <MenuItem
                icon={<ArrowUpDown className="size-4" />}
                label={t.asset.menuReorder}
                testId="asset-menu-reorder"
                onClick={() => {
                  setMenuOpen(false)
                  setReorderOpen(true)
                }}
              />
            </div>
          </div>
        </Overlay>

        <AssetDetail
          open={detailAsset !== null}
          asset={detailAsset}
          onClose={() => {
            setDetailAsset(null)
            void load()
          }}
          onEdit={async (asset) => {
            await openEdit(asset)
          }}
        />

        {formOpen && (
          <AssetForm
            key={editing?.id ?? 'new'}
            open
            asset={editing}
            initialBalance={editing ? (balances.get(editing.uid) ?? 0) : 0}
            groups={groups}
            initialGroupUid={formGroupUid}
            onClose={() => setFormOpen(false)}
            onSaved={async () => {
              setFormOpen(false)
              if (editing?.uid && detailAsset?.uid === editing.uid) {
                const refreshed = await getAssetByUid(editing.uid)
                if (refreshed) setDetailAsset(refreshed)
              }
              await load()
            }}
            onDeleted={async () => {
              if (editing?.id) await softDeleteAsset(editing.id)
              setFormOpen(false)
              setDetailAsset(null)
              await load()
            }}
          />
        )}

        <AssetVisibilityScreen
          open={visibilityOpen}
          onClose={() => setVisibilityOpen(false)}
          onChanged={load}
          onEdit={(asset) => {
            setVisibilityOpen(false)
            openEdit(asset)
          }}
        />

        <AssetDeleteScreen
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onChanged={load}
        />

        <AssetReorderScreen
          open={reorderOpen}
          onClose={() => setReorderOpen(false)}
          onChanged={load}
        />
      </section>
    </div>
  )
}

function SummaryItem({
  label,
  value,
  testId,
  emphasis,
}: {
  label: string
  value: string
  testId: string
  emphasis?: boolean
}) {
  const isLong = value.length > 11
  const isVeryLong = value.length > 14

  return (
    <div className="min-w-0">
      <dt className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">{label}</dt>
      <dd
        data-testid={testId}
        title={value}
        className={cn(
          'mt-0.5 truncate font-semibold tabular-nums tracking-tight',
          isVeryLong
            ? 'text-[10px] sm:text-xs md:text-sm'
            : isLong
            ? 'text-[11px] sm:text-[12px] md:text-base'
            : 'text-xs sm:text-sm md:text-base',
          emphasis ? 'text-primary' : 'text-foreground',
        )}
      >
        {value}
      </dd>
    </div>
  )
}

function CardCycleRow({
  label,
  payLabel,
  cycle,
  amount,
  currency,
  testId,
}: {
  label: string
  payLabel: string
  cycle: { start: Date; end: Date; pay: Date }
  amount: number
  currency?: Currency | null
  testId: string
}) {
  return (
    <div
      data-testid={testId}
      className="flex items-center justify-between gap-2 bg-muted/40 px-4 py-2.5 text-xs"
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-2 tabular-nums">
        <span className="text-muted-foreground">
          {formatDayMonth(cycle.start)} ~ {formatDayMonth(cycle.end)} ({payLabel}:{' '}
          {formatDayMonth(cycle.pay)})
        </span>
        <span className="font-medium text-foreground">{formatCurrency(amount, currency)}</span>
      </span>
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  testId,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="flex w-full items-center gap-3 px-5 py-3.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25 active:bg-muted"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-muted text-muted-foreground">
        {icon}
      </span>
      {label}
    </button>
  )
}
