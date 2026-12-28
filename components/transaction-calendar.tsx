'use client'

import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from '@/components/language-provider'
import { Overlay } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'
import type { Transaction } from '@/lib/db'
import { formatCurrency, fromIso, toIso, WEEKDAYS_FULL } from '@/lib/format'
import { summarize, totalsByDate } from '@/lib/transaction-utils'
import { TransactionRow, TransactionsEmpty, type Lookups } from '@/components/transaction-list'

/** "Kalender" sub-tab: monthly grid with a per-day total in every cell. */
export function TransactionCalendar({
  year,
  month,
  transactions,
  lookups,
  onOpen,
  weekStartDay = 1,
}: {
  year: number
  month: number
  transactions: Transaction[]
  lookups: Lookups
  onOpen: (tx: Transaction) => void
  weekStartDay?: number
}) {
  const { t, language } = useTranslation()
  const baseHeaders = useMemo(() => (
    language === 'en'
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      : ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  ), [language])
  const weekHeaders = useMemo(() => [
    ...baseHeaders.slice(weekStartDay),
    ...baseHeaders.slice(0, weekStartDay),
  ], [baseHeaders, weekStartDay])
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const totals = useMemo(() => totalsByDate(transactions), [transactions])
  const summary = useMemo(() => summarize(transactions), [transactions])

  const cells = useMemo(() => {
    const first = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const offset = (first.getDay() - weekStartDay + 7) % 7
    const list: (string | null)[] = Array.from({ length: offset }, () => null)
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(toIso(new Date(year, month, day)))
    }
    return list
  }, [year, month, weekStartDay])

  const selectedRows = useMemo(
    () => (selectedDay ? transactions.filter((tx) => tx.ZDATE === selectedDay) : []),
    [selectedDay, transactions],
  )
  const selectedTotal = useMemo(() => summarize(selectedRows), [selectedRows])

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
        <div className="flex items-baseline justify-between gap-2 border-b border-border/40 bg-muted/40 px-4 py-2.5">
          <span className="text-xs text-muted-foreground">Total periode</span>
          <span className="text-sm font-semibold tabular-nums" data-testid="calendar-total">
            {formatCurrency(summary.total, lookups.currency)}
          </span>
        </div>

        <div className="grid grid-cols-7 border-b border-border/40 bg-muted/20">
          {weekHeaders.map((label) => (
            <span
              key={label}
              className="py-2 text-center text-[11px] font-medium text-muted-foreground"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((iso, index) => {
            if (!iso) {
              return (
                <span
                  key={`blank-${index}`}
                  aria-hidden="true"
                  className="min-h-14 border-r border-b border-border/40 last:border-r-0"
                />
              )
            }
            const total = totals.get(iso) ?? 0
            const day = fromIso(iso).getDate()
            const hasData = totals.has(iso)
            return (
              <button
                key={iso}
                type="button"
                data-testid={`calendar-cell-${iso}`}
                aria-label={`${WEEKDAYS_FULL[fromIso(iso).getDay()]} ${day}, total ${formatCurrency(total, lookups.currency)}`}
                onClick={() => setSelectedDay(iso)}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 border-r border-b border-border/40 px-0.5 py-1 transition-colors last:border-r-0',
                  'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25',
                )}
              >
                <span className="text-xs font-semibold tabular-nums">{day}</span>
                {hasData ? (
                  <span
                    className={cn(
                      'max-w-full truncate text-[10px] leading-tight tabular-nums',
                      total >= 0 ? 'text-primary' : 'text-destructive',
                    )}
                  >
                    {formatCurrency(total, lookups.currency)}
                  </span>
                ) : (
                  <span className="text-[10px] leading-tight text-transparent">–</span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <Overlay
        open={selectedDay !== null}
        onClose={() => setSelectedDay(null)}
        align="bottom"
        testId="calendar-day-dialog"
        label="Ringkasan hari"
      >
        <div className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out">
          <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/35" />

          <div className="flex items-center justify-between gap-2 border-b border-border/40 px-5 pb-3">
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold" data-testid="calendar-day-title">
                {selectedDay
                  ? `${WEEKDAYS_FULL[fromIso(selectedDay).getDay()]}, ${fromIso(selectedDay).getDate()}/${fromIso(selectedDay).getMonth() + 1}/${fromIso(selectedDay).getFullYear()}`
                  : ''}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t.transaction.income} {formatCurrency(selectedTotal.income, lookups.currency)} · {t.transaction.expense}{' '}
                {formatCurrency(selectedTotal.expense, lookups.currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              aria-label="Tutup"
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {selectedRows.length === 0 ? (
              <TransactionsEmpty hint={t.transaction.emptyDate} />
            ) : (
              <div className="overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
                {selectedRows.map((tx) => (
                  <TransactionRow
                    key={tx.uid}
                    tx={tx}
                    lookups={lookups}
                    onOpen={(row) => {
                      setSelectedDay(null)
                      onOpen(row)
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </Overlay>
    </div>
  )
}
