'use client'

import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/language-provider'
import { FullScreenSheet } from '@/components/ui/overlay'
import { RECUR_FREQUENCIES } from '@/lib/transaction-utils'

type RepeatTypeSheetProps = {
  open: boolean
  /** Index into `RECUR_FREQUENCIES` (also the `REPEAT_TYPE` value). */
  onSelect: (index: number) => void
  onClose: () => void
}

/** "Ulang" (RepeatTypeList) — the 14 repeat frequencies, PRD-05 §3.3. */
export function RepeatTypeSheet({ open, onSelect, onClose }: RepeatTypeSheetProps) {
  const { t } = useTranslation()
  const freqKeys = [
    'none',
    'daily',
    'weekdays',
    'weekends',
    'weekly',
    'biweekly',
    'fourWeekly',
    'monthly',
    'endOfMonth',
    'bimonthly',
    'quarterly',
    'fourMonthly',
    'semiannual',
    'yearly',
  ] as const

  return (
    <FullScreenSheet open={open} testId="repeat-type-screen">
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-border/40 bg-card px-5 pt-[env(safe-area-inset-top)]">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 size-10 shrink-0 rounded-full transition-all hover:bg-muted/60 active:scale-95"
          aria-label="Kembali"
          data-testid="repeat-type-back"
          onClick={onClose}
        >
          <ChevronLeft aria-hidden="true" className="size-6" />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-[18px] leading-6 font-bold tracking-tight">{t.transaction.repeat}</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-card pb-8">
        <ul role="radiogroup" aria-label={t.transaction.repeat} className="mx-auto w-full max-w-lg divide-y divide-border/30">
          {RECUR_FREQUENCIES.map((_, index) => {
            const label = t.repeat.frequencies[freqKeys[index]] ?? RECUR_FREQUENCIES[index]
            return (
              <li key={freqKeys[index]}>
                <button
                  type="button"
                  role="radio"
                  aria-checked="false"
                  data-testid={`repeat-option-${index}`}
                  onClick={() => onSelect(index)}
                  className="flex w-full items-center gap-4 bg-card px-5 py-4 text-left transition-colors duration-150 hover:bg-muted/40 active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/50 transition-colors"
                  />
                  <span className="text-base font-medium text-foreground">{label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </FullScreenSheet>
  )
}
