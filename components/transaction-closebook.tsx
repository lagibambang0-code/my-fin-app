'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, FileSpreadsheet, Wallet, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/language-provider'
import { Overlay } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'
import type { Budget, BudgetAmount, Transaction } from '@/lib/db'
import { getAllBudgetAmounts, getBudgets, initDB } from '@/lib/db'
import {
  budgetAmountMap,
  budgetStatuses,
  budgetTotals,
  expenseByCategory,
} from '@/lib/budget-utils'
import { formatCurrency, formatDotRange, monthBounds } from '@/lib/format'
import { amountOf, comparisonPercent, summarize } from '@/lib/transaction-utils'
import { categoryLabelFor, assetLabelFor, type Lookups } from '@/components/transaction-list'
import { buildExcelHtml, downloadFile } from '@/lib/export'
import { MONTHS } from '@/components/month-navigator'

type CloseBookV2Props = {
  year: number
  month: number
  transactions: Transaction[]
  previousTransactions: Transaction[]
  lookups: Lookups
  /** Asset uids that belong to a card group (credit/debit card). */
  cardAssetUids: Set<string>
}

/** "Tutup buku" sub-tab: monthly closing summary + Excel export. */
export function TransactionClosebook({
  year,
  month,
  transactions,
  previousTransactions,
  lookups,
  cardAssetUids,
}: CloseBookV2Props) {
  const router = useRouter()
  const { t } = useTranslation()
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [budgetAmounts, setBudgetAmounts] = useState<BudgetAmount[]>([])

  useEffect(() => {
    let active = true
    ;(async () => {
      await initDB()
      const [list, amounts] = await Promise.all([getBudgets(), getAllBudgetAmounts()])
      if (!active) return
      setBudgets(list)
      setBudgetAmounts(amounts)
    })()
    return () => {
      active = false
    }
  }, [])

  const current = useMemo(() => summarize(transactions), [transactions])
  const previous = useMemo(() => summarize(previousTransactions), [previousTransactions])
  const percent = comparisonPercent(current.expense, previous.expense)

  const statuses = useMemo(
    () =>
      budgetStatuses(
        budgets,
        budgetAmountMap(budgetAmounts),
        expenseByCategory(transactions, lookups.categories),
        current.expense,
        lookups.categories,
        year,
        month,
      ),
    [budgets, budgetAmounts, transactions, current.expense, lookups.categories, year, month],
  )
  const totals = useMemo(() => budgetTotals(statuses), [statuses])

  const { cashExpense, cardExpense, transferTotal, transferFee } = useMemo(() => {
    let cash = 0
    let card = 0
    let transfer = 0
    let fee = 0
    for (const tx of transactions) {
      if (tx.DO_TYPE === 'expense' || tx.DO_TYPE === '1') {
        if (cardAssetUids.has(tx.assetUid)) card += amountOf(tx)
        else cash += amountOf(tx)
      } else if (tx.DO_TYPE === 'transfer' || tx.DO_TYPE === '3') {
        transfer += amountOf(tx)
        fee += Number(tx.FEE) || 0
      }
    }
    return { cashExpense: cash, cardExpense: card, transferTotal: transfer, transferFee: fee }
  }, [transactions, cardAssetUids])

  const bounds = monthBounds(year, month)
  const periodLabel = formatDotRange(bounds.start, bounds.end)

  const exportExcel = () => {
    const heading = [
      'Tanggal',
      'Tipe',
      'Kategori',
      'Aset',
      'Jumlah',
      'Catatan',
      'Deskripsi',
    ]
    const body = transactions.map((tx) => [
      tx.ZDATE,
      tx.DO_TYPE,
      (tx.DO_TYPE === 'transfer' || tx.DO_TYPE === '3' || tx.DO_TYPE === '4') ? 'Transfer' : categoryLabelFor(tx, lookups),
      assetLabelFor(tx, lookups),
      amountOf(tx),
      tx.ZCONTENT ?? '',
      tx.ZDATA ?? '',
    ])
    const summaryRows = [
      ['Ringkasan', ''],
      ['Pendapatan', current.income],
      ['Pengeluaran', current.expense],
      ['Total', current.total],
      ['Pengeluaran (Cash, Accounts)', cashExpense],
      ['Pengeluaran (Kartu)', cardExpense],
      ['Transfer (Cash, Accounts)', transferTotal],
      ['Biaya transfer', transferFee],
      ['Perbandingan pengeluaran bulan lalu', `${percent}%`],
    ]

    const html = buildExcelHtml([
      {
        title: `Tutup buku ${MONTHS[month].full} ${year}`,
        rows: [heading, ...body, [], ...summaryRows],
      },
    ])
    downloadFile(`tutup-buku-${year}-${String(month + 1).padStart(2, '0')}.xls`, 'application/vnd.ms-excel', html)
  }

  return (
    <div className="space-y-4" data-testid="close-book-view">
      <button
        type="button"
        data-testid="close-book-budget"
        onClick={() => setBudgetOpen(true)}
        className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-border/60 bg-card px-4 py-3 text-left shadow-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25"
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium">{t.settings.budget}</span>
          <span
            className="block text-xs tabular-nums text-muted-foreground"
            data-testid="close-book-budget-value"
          >
            {statuses.length > 0
              ? `${formatCurrency(totals.spent, lookups.currency)} / ${formatCurrency(totals.amount, lookups.currency)}`
              : t.budget.emptyTitle}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>

      <div className="divide-y divide-border/40 rounded-[12px] border border-border/60 bg-card shadow-sm">
        <Row
          label={t.transaction.accountPeriod}
          value={periodLabel}
          testId="close-book-asset-period"
          icon={<Wallet aria-hidden="true" className="size-4 text-muted-foreground" />}
        />
        <div className="px-4 py-3" data-testid="close-book-comparison">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              {t.transaction.lastMonthComparison}
            </span>
            <span className="text-sm font-semibold tabular-nums">{percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={t.transaction.lastMonthComparison}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn('h-full rounded-full', percent >= 100 ? 'bg-destructive' : 'bg-primary')}
              style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
          </div>
        </div>
      </div>

      <div className="divide-y divide-border/40 rounded-[12px] border border-border/60 bg-card shadow-sm">
        <Row
          label={t.transaction.cashExpense}
          value={formatCurrency(cashExpense, lookups.currency)}
          testId="close-book-cash-expense"
        />
        <Row
          label={t.transaction.cardExpense}
          value={formatCurrency(cardExpense, lookups.currency)}
          testId="close-book-card-expense"
        />
        <Row
          label={t.transaction.transferTotal}
          value={formatCurrency(transferTotal, lookups.currency)}
          testId="close-book-transfer"
        />
        {transferFee > 0 && (
          <Row
            label={t.transaction.transferFee}
            value={formatCurrency(transferFee, lookups.currency)}
            testId="close-book-transfer-fee"
          />
        )}
        <Row
          label={t.transaction.total}
          value={formatCurrency(current.total, lookups.currency)}
          testId="close-book-total"
          emphasis
        />
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-11 w-full rounded-[12px] font-semibold"
        data-testid="close-book-export"
        onClick={exportExcel}
      >
        <FileSpreadsheet className="size-4" />
        {t.backup.exportExcel}
      </Button>

      <Overlay
        open={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        align="bottom"
        label="Anggaran"
        testId="budget-notice"
      >
        <div className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out">
          <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/35" />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold">Anggaran</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {statuses.length > 0
                  ? `Realisasi ${MONTHS[month].full} ${year} terhadap anggaran.`
                  : 'Belum ada anggaran. Atur batas pengeluaran per kategori di Pengaturan anggaran.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBudgetOpen(false)}
              aria-label="Tutup"
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          {statuses.length > 0 && (
            <div className="mt-3 space-y-3" data-testid="budget-statuses">
              {statuses.map((status) => (
                <div key={status.uid} data-testid={`budget-status-${status.uid}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-medium">{status.name}</span>
                    <span className="shrink-0 text-xs tabular-nums">
                      {formatCurrency(status.spent, lookups.currency)} /{' '}
                      {formatCurrency(status.amount, lookups.currency)}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={status.percent}
                    aria-label={`Anggaran ${status.name}`}
                    className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={cn(
                        'h-full rounded-full',
                        status.over ? 'bg-destructive' : 'bg-primary',
                      )}
                      style={{ width: `${status.percent}%` }}
                    />
                  </div>
                  <p
                    className={cn(
                      'mt-1 text-xs',
                      status.over ? 'text-destructive' : 'text-muted-foreground',
                    )}
                    data-testid={`budget-remain-${status.uid}`}
                  >
                    {status.over
                      ? `Lebih ${formatCurrency(Math.abs(status.remaining), lookups.currency)}`
                      : `Sisa ${formatCurrency(status.remaining, lookups.currency)}`}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="mt-4 h-10 w-full rounded-[12px]"
            data-testid="budget-open-settings"
            onClick={() => {
              setBudgetOpen(false)
              router.push('/lainnya/anggaran')
            }}
          >
            Buka pengaturan anggaran
          </Button>
        </div>
      </Overlay>
    </div>
  )
}

function Row({
  label,
  value,
  testId,
  icon,
  emphasis,
}: {
  label: string
  value: string
  testId: string
  icon?: React.ReactNode
  emphasis?: boolean
}) {
  return (
    <div
      data-testid={testId}
      className="flex items-center justify-between gap-3 px-4 py-3"
    >
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span
        className={cn(
          'shrink-0 text-sm tabular-nums',
          emphasis ? 'font-bold' : 'font-medium',
        )}
      >
        {value}
      </span>
    </div>
  )
}
