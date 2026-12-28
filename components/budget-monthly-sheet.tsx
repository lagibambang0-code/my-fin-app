'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, HelpCircle, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { BudgetAmountSheet } from '@/components/budget-amount-sheet'
import type { Budget, Category, Currency } from '@/lib/db'
import { setBudgetMonthAmount, updateBudgetBase } from '@/lib/db'
import { budgetAmountFor, budgetMonthCustomized, budgetName } from '@/lib/budget-utils'
import { formatCurrency } from '@/lib/format'
import { getLocalizedMonths, MONTHS } from '@/lib/month'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'

type BudgetMonthlySheetProps = {
  open: boolean
  budget: Budget | null
  /** Overrides per budget uid (see `budgetAmountMap`). */
  overrides: Map<string, Map<number, number>>
  categories: Map<string, Category>
  currency: Currency | null
  /** Year shown when the sheet opens. */
  initialYear: number
  /** Real "today" — the base change rolls over from the next month (BR-01). */
  currentYear: number
  currentMonth: number
  onClose: () => void
  onDelete: (budget: Budget) => void
  onChanged: () => void
}

/** "Anggaran bulanan" (ConfigBudgetMonthly) — PRD-04 §3.3. */
export function BudgetMonthlySheet({
  open,
  budget,
  overrides,
  categories,
  currency,
  initialYear,
  currentYear,
  currentMonth,
  onClose,
  onDelete,
  onChanged,
}: BudgetMonthlySheetProps) {
  const { t, language } = useTranslation()
  const localizedMonths = getLocalizedMonths(language)
  const [year, setYear] = useState(initialYear)
  const [pad, setPad] = useState<
    { kind: 'base' } | { kind: 'month'; month: number } | null
  >(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    if (open) {
      setYear(initialYear)
      setPad(null)
      setConfirmOpen(false)
    }
  }, [open, initialYear])

  if (!budget) return null

  const name = budgetName(budget, categories)
  const padTitle = pad?.kind === 'base' ? 'Anggaran dasar' : MONTHS[pad?.month ?? 0].short
  const padInitial =
    pad?.kind === 'base'
      ? budget.BASE_AMOUNT
      : pad
        ? budgetAmountFor(budget, overrides, year, pad.month)
        : 0

  const savePad = async (value: number) => {
    if (!pad) return
    if (pad.kind === 'base') {
      // FR-02/BR-01: nilai bulan berjalan (dan bulan lampau di tahun aktif)
      // tetap, perubahan berlaku mulai bulan depan.
      const freezeThrough = year === currentYear ? currentMonth : -1
      await updateBudgetBase(budget, value, year, freezeThrough)
    } else {
      await setBudgetMonthAmount(budget.uid, year, pad.month, value)
    }
    setPad(null)
    onChanged()
  }

  return (
    <>
      <Drawer
        open={open}
        swipeDirection="down"
        showSwipeHandle
        onOpenChange={(v) => {
          if (!v) onClose()
        }}
      >
        <DrawerContent
          data-testid="budget-monthly"
          className="mx-auto max-w-md border-border/50 bg-card dark:border-[#2a2a2e] dark:bg-[#18181b]"
        >
          <DrawerHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/40 px-4 pb-3 text-left dark:border-[#2a2a2e]">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Kembali"
              data-testid="budget-monthly-back"
              onClick={onClose}
              className="rounded-xl"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <DrawerTitle
              className="min-w-0 flex-1 truncate text-base font-bold tracking-tight"
              data-testid="budget-monthly-title"
            >
              {name}
            </DrawerTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Tahun sebelumnya"
                data-testid="budget-year-prev"
                onClick={() => setYear((y) => y - 1)}
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </Button>
              <span className="text-sm font-semibold tabular-nums" data-testid="budget-year">
                {year}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Tahun berikutnya"
                data-testid="budget-year-next"
                onClick={() => setYear((y) => y + 1)}
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Hapus anggaran"
                data-testid="budget-delete"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 aria-hidden="true" className="size-4 text-destructive" />
              </Button>
            </div>
          </DrawerHeader>

          <div className="max-h-[75dvh] overflow-y-auto pb-8">
          <div className="mx-auto w-full max-w-lg space-y-4 px-4 py-4">
            <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/10 p-4 text-xs text-muted-foreground dark:border-[#2a2a2e] dark:bg-[#18181b] dark:text-[#a1a1aa]">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <HelpCircle aria-hidden="true" className="size-4" />
              </div>
              <p className="leading-relaxed">{t.budget.baseBudgetHelp}</p>
            </div>

            <button
              type="button"
              data-testid="budget-base-row"
              onClick={() => setPad({ kind: 'base' })}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border/50 bg-card px-4 py-3.5 text-left shadow-xs transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-[#2a2a2e] dark:bg-[#18181b] dark:hover:bg-[#27272a]/40"
            >
              <span className="text-sm font-semibold">{t.budget.baseBudget}</span>
              <span
                className="text-sm font-semibold tabular-nums"
                data-testid="budget-base-value"
              >
                {formatCurrency(budget.BASE_AMOUNT, currency)}
              </span>
            </button>

            <div className="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-xs dark:border-[#2a2a2e] dark:bg-[#18181b]">
              {Array.from({ length: 12 }, (_, i) => 11 - i).map((m, index) => {
                const amount = budgetAmountFor(budget, overrides, year, m)
                const customized = budgetMonthCustomized(budget, overrides, year, m)
                const isCurrent = year === currentYear && m === currentMonth
                return (
                  <button
                    key={m}
                    type="button"
                    data-testid={`budget-month-row-${m}`}
                    onClick={() => setPad({ kind: 'month', month: m })}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:hover:bg-[#27272a]/40',
                      index > 0 && 'border-t border-border/30 dark:border-[#2a2a2e]',
                      isCurrent && 'bg-primary/5 dark:bg-primary/10',
                    )}
                  >
                    <span
                      className={cn(
                        'flex items-center gap-2 text-sm',
                        isCurrent
                          ? 'font-bold text-primary'
                          : 'font-medium text-muted-foreground',
                      )}
                    >
                      {localizedMonths[m].short}
                      {isCurrent && (
                        <span className="size-1.5 rounded-full bg-primary" />
                      )}
                      {customized && (
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">
                          {t.budget.edited}
                        </span>
                      )}
                    </span>
                    <span
                      className="text-sm font-medium tabular-nums"
                      data-testid={`budget-month-value-${m}`}
                    >
                      {formatCurrency(amount, currency)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          </div>
        </DrawerContent>
      </Drawer>

      <BudgetAmountSheet
        open={pad !== null}
        title={padTitle}
        initial={padInitial}
        currency={currency}
        onClose={() => setPad(null)}
        onSubmit={savePad}
      />

      <ConfirmDialog
        open={confirmOpen}
        variant="stitch"
        icon="trash"
        title={t.budget.deleteConfirmTitle}
        description={t.budget.deleteConfirmDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.refuse}
        onConfirm={() => {
          setConfirmOpen(false)
          onDelete(budget)
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
