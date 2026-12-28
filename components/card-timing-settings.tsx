'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'
import { getSettingByKey, setSetting } from '@/lib/db'


/** "Cara catat pengeluaran kartu" (PRD-08 §3.2.10). Default: Lump sum. */
export function CardTimingSettings() {
  const router = useRouter()
  const { t } = useTranslation()
  const [value, setValue] = useState('0')

  useEffect(() => {
    ;(async () => {
      const setting = await getSettingByKey('card_accounting_type')
      setValue(setting?.ZDATA ?? '0')
    })()
  }, [])

  async function select(next: string) {
    setValue(next)
    await setSetting('card_accounting_type', next)
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.settings.manageAsset}
        title={t.asset.cardAccounting}
        onBack={() => router.back()}
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <div
          role="radiogroup"
          aria-label={t.asset.cardAccounting}
          className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm"
        >
          {[
            {
              value: '1',
              label: t.asset.cardTimingUse,
              description: t.asset.cardTimingUseDesc,
            },
            {
              value: '0',
              label: t.asset.cardTimingLump,
              description: t.asset.cardTimingLumpDesc,
            },
          ].map((opt) => {
            const selected = value === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                data-testid={`card-timing-${opt.value}`}
                onClick={() => select(opt.value)}
                className={cn(
                  'flex w-full items-center gap-4 px-5 py-4 text-left transition-colors',
                  'hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-inset active:bg-muted',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    selected
                      ? 'border-primary bg-primary'
                      : 'border-muted-foreground/40 bg-transparent',
                  )}
                >
                  {selected && <span className="size-2 rounded-full bg-primary-foreground" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{opt.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {opt.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
