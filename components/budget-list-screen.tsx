'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, HelpCircle, Pencil, Plus, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { BudgetFormSheet } from '@/components/budget-form-sheet'
import { BudgetMonthlySheet } from '@/components/budget-monthly-sheet'
import {
  type Budget,
  type BudgetAmount,
  type Category,
  type Currency,
  deleteBudget,
  getAllBudgetAmounts,
  getBudgets,
  getAllCategories,
  getMainCurrency,
  initDB,
} from '@/lib/db'
import { budgetAmountFor, budgetAmountMap, budgetName } from '@/lib/budget-utils'
import { formatCurrency } from '@/lib/format'

/** "Pengaturan anggaran" (ConfigBudgetList) — PRD-04 §3.1. */
export function BudgetListScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [amounts, setAmounts] = useState<BudgetAmount[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [currency, setCurrency] = useState<Currency | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [detailUid, setDetailUid] = useState<string | null>(null)

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()

  const load = useCallback(async () => {
    await initDB()
    const [rows, overrides, allCats, main] = await Promise.all([
      getBudgets(),
      getAllBudgetAmounts(),
      getAllCategories(),
      getMainCurrency(),
    ])
    setBudgets(rows)
    setAmounts(overrides)
    setCategories(allCats)
    setCurrency(main ?? null)
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const overrides = budgetAmountMap(amounts)
  const categoryMap = new Map(categories.map((c) => [c.uid, c]))
  const detail = budgets.find((b) => b.uid === detailUid) ?? null

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.budget.title}
        onBack={() => router.back()}
        backTestId="budget-back"
        rightAction={
          <Button
            variant="default"
            size="icon"
            aria-label="Tambah anggaran"
            data-testid="budget-add"
            className="size-10 shrink-0 rounded-full shadow-sm transition-all active:scale-95"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus className="size-5" />
          </Button>
        }
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10" data-testid="budget-list">
        <div className="flex items-start gap-3 rounded-[12px] border border-primary/20 bg-primary/10 p-4 text-xs text-muted-foreground">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <HelpCircle aria-hidden="true" className="size-4" />
          </div>
          <p className="leading-relaxed">{t.budget.helpText}</p>
        </div>

        {loaded && budgets.length === 0 ? (
          <p
            className="py-16 text-center text-sm text-muted-foreground"
            data-testid="budget-empty"
          >
            {t.common.noData}
          </p>
        ) : (
          <div className="overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm divide-y divide-border/40">
            {budgets.map((budget) => {
              const name = budgetName(budget, categoryMap, t.budget.totalBudget)
              const emojiMatch = name.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u)
              const emoji = emojiMatch?.[1]
              const cleanName = emoji ? name.slice(emojiMatch[0].length) : name
              const isTotal = !budget.targetUid
              return (
                <div
                  key={budget.uid}
                  data-testid={`budget-row-${budget.uid}`}
                  className="flex items-center gap-1 pr-2 transition-colors hover:bg-muted/40 dark:hover:bg-[#27272a]/40"
                >
                  <button
                    type="button"
                    data-testid={`budget-open-${budget.uid}`}
                    onClick={() => setDetailUid(budget.uid)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={
                          isTotal
                            ? 'flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary'
                            : 'flex size-11 shrink-0 items-center justify-center rounded-full bg-muted/70 text-xl dark:bg-[#27272a]'
                        }
                      >
                        {isTotal ? (
                          <Wallet className="size-5" aria-hidden="true" />
                        ) : emoji ? (
                          <span aria-hidden="true">{emoji}</span>
                        ) : (
                          <Wallet className="size-5 text-muted-foreground" aria-hidden="true" />
                        )}
                      </div>
                      <span className="min-w-0 truncate text-sm font-semibold tracking-[0.01em]">
                        {cleanName}
                      </span>
                    </div>
                    <span
                      className="shrink-0 text-sm font-semibold tabular-nums"
                      data-testid={`budget-amount-${budget.uid}`}
                    >
                      {formatCurrency(budgetAmountFor(budget, overrides, year, month), currency)}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Ubah anggaran ${name}`}
                    data-testid={`budget-edit-${budget.uid}`}
                    className="rounded-lg text-muted-foreground hover:text-foreground dark:text-[#a1a1aa] dark:hover:bg-[#27272a] dark:hover:text-white"
                    onClick={() => {
                      setEditing(budget)
                      setFormOpen(true)
                    }}
                  >
                    <Pencil aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <BudgetFormSheet
        open={formOpen}
        budget={editing}
        categories={categories}
        currency={currency}
        year={year}
        month={month}
        initialAmount={editing ? budgetAmountFor(editing, overrides, year, month) : 0}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={async () => {
          setFormOpen(false)
          setEditing(null)
          await load()
        }}
      />

      <BudgetMonthlySheet
        open={detail !== null}
        budget={detail}
        overrides={overrides}
        categories={categoryMap}
        currency={currency}
        initialYear={year}
        currentYear={year}
        currentMonth={month}
        onClose={() => setDetailUid(null)}
        onDelete={async (budget) => {
          await deleteBudget(budget.uid)
          setDetailUid(null)
          await load()
        }}
        onChanged={load}
      />
    </div>
  )
}
