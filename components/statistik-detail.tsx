'use client'

import { useRef } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { FullScreenSheet } from '@/components/ui/overlay'
import { MonthlyBarChart, StatistikLineChart } from '@/components/statistik-chart'
import { useTranslation } from '@/components/language-provider'
import { DailyTransactionList, TransactionsEmpty, type Lookups } from '@/components/transaction-list'
import { formatCurrency } from '@/lib/format'
import type { Transaction } from '@/lib/db'
import {
  formatPercent,
  type CategoryStat,
  type LineChartPoint,
  type SubStat,
  type TrendPoint,
} from '@/lib/statistics-utils'

type StatistikDetailProps = {
  open: boolean
  stat: CategoryStat | null
  /** Transactions of this category inside the active range. */
  rows: Transaction[]
  /** Sub-category split of `rows` (the "Semua" row is rendered here). */
  subStats: SubStat[]
  /** Monthly totals for the trend chart. */
  trend: TrendPoint[]
  linePoints?: LineChartPoint[] | null
  mode?: 'weekly' | 'monthly' | 'yearly' | 'period'
  rangeLabel: string
  /** "bulanan" / "tahunan" / … for the total row label. */
  modeNoun: string
  lookups: Lookups
  onClose: () => void
  onOpenTransaction: (tx: Transaction) => void
  onAddDate?: (dateIso: string) => void
  onSwipePeriod?: (delta: -1 | 1) => void
}

/**
 * `StatsDetail` drill-down (PRD-13 §3.2.6): total for the period, split per
 * sub-category, a monthly bar chart and the matching transactions.
 */
export function StatistikDetail({
  open,
  stat,
  rows,
  subStats,
  trend,
  linePoints,
  mode,
  rangeLabel,
  modeNoun,
  lookups,
  onClose,
  onOpenTransaction,
  onAddDate,
  onSwipePeriod,
}: StatistikDetailProps) {
  const { t, language } = useTranslation()
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  if (!open || !stat) return null
  const subTotal = subStats.reduce((sum, sub) => sum + sub.amount, 0)
  const restAmount = stat.amount - subTotal
  const restPercent = stat.amount > 0 ? (restAmount / stat.amount) * 100 : 0

  return (
    <FullScreenSheet open={open} testId="stats-detail">
      <PageHeader
        eyebrow={rangeLabel}
        title={stat.name}
        onBack={onClose}
      />

      <div
        className="min-h-0 flex-1 overflow-y-auto"
        onPointerDown={(e) => {
          swipeStart.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={(e) => {
          if (!swipeStart.current || !onSwipePeriod) return
          const deltaX = e.clientX - swipeStart.current.x
          const deltaY = e.clientY - swipeStart.current.y
          swipeStart.current = null
          if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY)) {
            onSwipePeriod(deltaX < 0 ? 1 : -1)
          }
        }}
        onPointerCancel={() => {
          swipeStart.current = null
        }}
      >
        <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-6 md:px-10">
          <div className="rounded-[12px] border border-border/60 bg-card px-4 py-3 shadow-sm">
            <p className="text-xs text-muted-foreground">
              {language === 'en'
                ? (modeNoun === 'bulanan'
                    ? t.stats.detail.monthlyTotal
                    : modeNoun === 'tahunan'
                    ? t.stats.detail.yearlyTotal
                    : modeNoun === 'mingguan'
                    ? t.stats.detail.weeklyTotal
                    : t.stats.detail.periodTotal)
                : `Total ${modeNoun}`}
            </p>
            <p
              data-testid="stats-detail-total"
              className="mt-0.5 text-lg font-bold tabular-nums"
            >
              {formatCurrency(stat.amount, lookups.currency)}
            </p>
          </div>

          <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
            <SubRow
              testId="stats-detail-sub-all"
              name={t.stats.detail.all}
              percent={100}
              amount={stat.amount}
              currency={lookups.currency}
              emphasis
            />
            {subStats
              .filter((sub) => sub.amount > 0)
              .map((sub) => (
                <SubRow
                  key={sub.uid}
                  testId={`stats-detail-sub-${sub.uid}`}
                  name={sub.name}
                  percent={sub.percent}
                  amount={sub.amount}
                  currency={lookups.currency}
                />
              ))}
            {restAmount > 0 && (
              <SubRow
                testId="stats-detail-sub-rest"
                name={t.stats.detail.other}
                percent={restPercent}
                amount={restAmount}
                currency={lookups.currency}
              />
            )}
          </div>

          {linePoints ? (
            <StatistikLineChart
              points={linePoints}
              currency={lookups.currency}
              mode={mode ?? 'monthly'}
              color={stat.color}
              title={`${stat.name} · ${mode === 'yearly' ? t.stats.monthlyTrend : t.stats.dailyTrend}`}
              testId="stats-detail-chart"
            />
          ) : stat.amount > 0 ? (
            <MonthlyBarChart points={trend} currency={lookups.currency} />
          ) : null}

          <section data-testid="stats-detail-transactions">
            <h2 className="px-1 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t.transaction.title}
            </h2>
            {rows.length === 0 ? (
              <TransactionsEmpty testId="stats-detail-empty" />
            ) : (
              <DailyTransactionList
                transactions={rows}
                lookups={lookups}
                onOpen={onOpenTransaction}
                onAddDate={onAddDate}
              />
            )}
          </section>
        </div>
      </div>
    </FullScreenSheet>
  )
}

function SubRow({
  testId,
  name,
  percent,
  amount,
  currency,
  emphasis,
}: {
  testId: string
  name: string
  percent: number
  amount: number
  currency: Lookups['currency']
  emphasis?: boolean
}) {
  return (
    <div
      data-testid={testId}
      className="flex items-center gap-3 px-4 py-3"
    >
      <span className="min-w-0 flex-1 truncate text-xs font-medium sm:text-sm">{name}</span>
      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground sm:text-xs">
        {formatPercent(percent)}
      </span>
      <span
        className={emphasis ? 'shrink-0 text-xs font-bold tabular-nums sm:text-sm' : 'shrink-0 text-xs font-semibold tabular-nums sm:text-sm'}
      >
        {formatCurrency(amount, currency)}
      </span>
    </div>
  )
}
