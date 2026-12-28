'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useTranslation } from '@/components/language-provider'
import { Overlay } from '@/components/ui/overlay'
import { BudgetAmountSheet } from '@/components/budget-amount-sheet'
import type { Budget, Category, Currency } from '@/lib/db'
import { saveBudget, updateBudgetBase } from '@/lib/db'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'

type BudgetFormSheetProps = {
  open: boolean
  /** Set when editing an existing budget (the pencil in the list). */
  budget: Budget | null
  /** Main expense categories shown in the picker grid. */
  categories: Category[]
  currency: Currency | null
  /** Month the typed value is stored on (EC-03: the month currently in view). */
  year: number
  month: number
  /** Value prefilled from the budget being edited. */
  initialAmount: number
  onClose: () => void
  onSaved: () => void
}

/** `'ALL'` = the "· Semua" option (all categories). */
const ALL = '__all__'

/** "Tambah anggaran" (ConfigBudgetAdd) — PRD-04 §3.2. */
export function BudgetFormSheet({
  open,
  budget,
  categories,
  currency,
  year,
  month,
  initialAmount,
  onClose,
  onSaved,
}: BudgetFormSheetProps) {
  const { t } = useTranslation()
  const [target, setTarget] = useState<string | null>(budget?.targetUid ?? null)
  const [amount, setAmount] = useState(initialAmount)
  const [padOpen, setPadOpen] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
   const [saving, setSaving] = useState(false)
  const [selectedMain, setSelectedMain] = useState<string | null>(null)

  const mainCategories = categories.filter((c) => c.TYPE === 1 && c.STATUS !== 2 && !c.pUid)

  useEffect(() => {
    if (!open) return
    const initTarget = budget ? (budget.IS_TOTAL === 1 ? ALL : budget.targetUid) : ''
    setTarget(initTarget)
    setAmount(budget ? initialAmount : 0)
    setPadOpen(false)
    setAlertOpen(false)
    setSaving(false)
    if (initTarget && initTarget !== ALL) {
      const found = categories.find((c) => c.uid === initTarget)
      if (found?.STATUS === 2 && found.pUid) {
        setSelectedMain(found.pUid)
      } else if (found) {
        setSelectedMain(found.uid)
      }
    } else {
      setSelectedMain(null)
    }
  }, [open, budget, initialAmount, categories])

  const targetCategory = target && target !== ALL ? categories.find((c) => c.uid === target) : null
  const targetLabel = target
    ? target === ALL
      ? '· Semua'
      : targetCategory
        ? targetCategory.STATUS === 2 && targetCategory.pUid
          ? `${categories.find((c) => c.uid === targetCategory.pUid)?.NAME ?? ''} › ${targetCategory.NAME}`
          : targetCategory.NAME
        : '—'
    : null

  const selectTarget = (uid: string) => {
    setTarget(uid)
    setPadOpen(true)
  }

  const onMainCategoryClick = (uid: string) => {
    if (uid === ALL) {
      setSelectedMain(null)
      selectTarget(ALL)
      return
    }
    setSelectedMain(uid)
    setTarget(uid)
  }

  const submit = async () => {
    if (!target) {
      setAlertOpen(true)
      return
    }
    setSaving(true)
    const targetUid = target === ALL ? null : target
    // Changing the value of an existing budget moves the base too, but months
    // already past keep their old value (BR-01).
    if (budget) await updateBudgetBase(budget, amount, year, month)
    await saveBudget({ targetUid, amount, year, month })
    setSaving(false)
    onSaved()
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
          data-testid="budget-form"
          className="mx-auto max-w-md border-border/50 bg-card dark:border-[#2a2a2e] dark:bg-[#18181b]"
        >
          <DrawerHeader className="flex flex-row items-center justify-between border-b border-border/40 px-5 pb-3 text-left dark:border-[#2a2a2e]">
            <DrawerTitle className="truncate text-lg font-bold tracking-tight">
              {budget ? t.budget.editBudget : t.budget.addBudget}
            </DrawerTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Kembali"
              data-testid="budget-form-back"
              onClick={onClose}
              className="rounded-xl text-muted-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </DrawerHeader>

          <div className="max-h-[82dvh] overflow-y-auto px-5 py-4">
            <div className="space-y-4">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground dark:text-[#a1a1aa]">
                {t.transaction.category}
              </p>

              <section className="overflow-hidden rounded-2xl border border-border/70 bg-background/60 dark:border-[#2a2a2e] dark:bg-[#141416]">
              <div className="grid grid-cols-2 divide-x divide-border/70 dark:divide-[#2a2a2e]">
                {/* Kolom Kiri: Kategori Utama */}
                <div className="flex max-h-72 flex-col overflow-y-auto">
                  <button
                    type="button"
                    data-testid="budget-category-option-all"
                    aria-pressed={target === ALL}
                    onClick={() => onMainCategoryClick(ALL)}
                    className={cn(
                      'flex w-full items-center justify-start px-3.5 py-3 text-left text-sm font-medium transition-colors',
                      'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      target === ALL
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'bg-card text-foreground dark:border-[#2a2a2e] dark:bg-[#141416]',
                    )}
                  >
                    {t.common.all}
                  </button>
                  {mainCategories.map((category) => (
                    <button
                      key={category.uid}
                      type="button"
                      data-testid={`budget-category-option-${category.uid}`}
                      aria-pressed={selectedMain === category.uid}
                      onClick={() => onMainCategoryClick(category.uid)}
                      className={cn(
                        'flex w-full items-center justify-between px-3.5 py-3 text-left text-sm font-medium transition-colors',
                        'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selectedMain === category.uid
                          ? 'border-primary bg-primary/10 font-semibold text-primary'
                          : 'bg-card text-foreground dark:border-[#2a2a2e] dark:bg-[#141416]',
                      )}
                    >
                      <span className="truncate">{category.NAME}</span>
                      <ChevronRight className="size-4 shrink-0 opacity-50" />
                    </button>
                  ))}
                </div>

                {/* Kolom Kanan: Sub-kategori */}
                <div className="flex max-h-72 flex-col overflow-y-auto">
                  {selectedMain ? (
                    <>
                      {(() => {
                        const activeMain = categories.find((c) => c.uid === selectedMain)
                        const subList = categories.filter((c) => c.pUid === selectedMain && c.C_IS_DEL === 0)
                        return (
                          <>
                            <button
                              type="button"
                              data-testid={`budget-subcategory-option-all-${selectedMain}`}
                              aria-pressed={target === selectedMain}
                              onClick={() => selectTarget(selectedMain)}
                              className={cn(
                                'flex w-full items-center justify-start px-3.5 py-3 text-left text-sm font-medium transition-colors',
                                'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                target === selectedMain
                                  ? 'border-primary bg-primary font-semibold text-primary-foreground'
                                  : 'bg-muted/40 text-foreground dark:border-[#2a2a2e] dark:bg-[#18181b]',
                              )}
                            >
                              <span className="truncate">{activeMain?.NAME} (Semua)</span>
                            </button>

                            {subList.map((sub) => (
                              <button
                                key={sub.uid}
                                type="button"
                                data-testid={`budget-subcategory-option-${sub.uid}`}
                                aria-pressed={target === sub.uid}
                                onClick={() => selectTarget(sub.uid)}
                                className={cn(
                                  'flex w-full items-center justify-start px-3.5 py-3 text-left text-sm font-medium transition-colors',
                                  'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                  target === sub.uid
                                    ? 'border-primary bg-primary/10 font-semibold text-primary'
                                    : 'bg-card text-foreground dark:border-[#2a2a2e] dark:bg-[#141416]',
                                )}
                              >
                                <span className="truncate">{sub.NAME}</span>
                              </button>
                            ))}
                          </>
                        )
                      })()}
                    </>
                  ) : (
                    <div className="flex h-44 items-center justify-center p-3 text-center text-xs text-muted-foreground">
                      Pilih kategori utama di sebelah kiri untuk melihat sub-kategori
                    </div>
                  )}
                </div>
              </div>
            </section>

              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground dark:text-[#a1a1aa]">
                  {t.budget.baseBudget}
                </p>
                <button
                  type="button"
                  data-testid="budget-total-button"
                  onClick={() => setPadOpen(true)}
                  className="flex w-full items-center justify-between rounded-2xl border border-border/70 bg-background/60 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-[#2a2a2e] dark:bg-[#141416] dark:hover:bg-[#27272a]/40"
                >
                  <span
                    data-testid="budget-total-value"
                    className="text-base font-bold tabular-nums"
                  >
                    {formatCurrency(amount, currency)}
                  </span>
                </button>
                <p className="mt-1.5 text-xs text-muted-foreground dark:text-[#a1a1aa]">
                  {t.budget.baseBudgetHelp}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-border/40 px-5 py-4 dark:border-[#2a2a2e]">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold tracking-[0.01em] text-foreground transition-all duration-200 hover:bg-muted/50 active:scale-95 dark:border-[#2a2a2e] dark:bg-transparent dark:text-white dark:hover:bg-[#2a2a2e]/40"
            >
              {t.settings.cancel}
            </button>
            <button
              type="button"
              disabled={saving}
              data-testid="budget-save"
              onClick={submit}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold tracking-[0.01em] text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 active:scale-95 disabled:opacity-50"
            >
              {t.common.save}
            </button>
          </div>
        </DrawerContent>
      </Drawer>

      <BudgetAmountSheet
        open={padOpen}
        title="Total"
        initial={amount}
        currency={currency}
        onClose={() => setPadOpen(false)}
        onSubmit={(value) => {
          setAmount(value)
          setPadOpen(false)
        }}
      />

      {/* BR-06 / E-01: menyimpan tanpa kategori diblokir dengan dialog. */}
      <Overlay
        open={alertOpen}
        onClose={() => setAlertOpen(false)}
        align="center"
        label={t.budget.alertSelectCategory}
        testId="budget-category-alert"
      >
        <div className="mx-auto w-full max-w-sm rounded-2xl border bg-card p-5 shadow-xl">
          <h2 className="text-base font-bold">{t.budget.alertSelectCategory}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.budget.alertSelectCategoryDesc}
          </p>
          <Button
            type="button"
            className="mt-4 h-10 w-full"
            data-testid="budget-category-alert-ok"
            onClick={() => setAlertOpen(false)}
          >
            {t.common.confirm}
          </Button>
        </div>
      </Overlay>
    </>
  )
}
