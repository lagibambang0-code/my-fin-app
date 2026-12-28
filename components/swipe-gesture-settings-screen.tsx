'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Settings2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { initDB, getSettingByKey, setSetting } from '@/lib/db'
import { cn } from '@/lib/utils'

type SwipeMode = 'change_date' | 'none'

const SWIPE_OPTIONS: Array<{ value: SwipeMode; label: string; description: string }> = [
  {
    value: 'change_date',
    label: 'Ubah periode',
    description: 'Geser mengganti periode (Bulan/Tahun) di layar Transaksi & Statistik',
  },
  {
    value: 'none',
    label: 'Nonaktifkan',
    description: 'Tidak ada respons terhadap geser horizontal',
  },
]

/**
 * "Pengaturan geser" — allows the user to configure what a horizontal swipe
 * does in the app (PRD-06 §2.7).
 */
export function SwipeGestureSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [mode, setMode] = useState<SwipeMode>('change_date')
  const load = useCallback(async () => {
    await initDB()
    const setting = await getSettingByKey('swipe_gesture')
    if (setting?.ZDATA && (setting.ZDATA === 'change_date' || setting.ZDATA === 'none')) {
      setMode(setting.ZDATA as SwipeMode)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleSelect = useCallback(async (value: SwipeMode) => {
    setMode(value)
    await setSetting('swipe_gesture', value)
  }, [])


  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.settings.swipe}
        backTestId="swipe-back"
        onBack={() => router.back()}
      />

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-6 md:px-10" data-testid="swipe-settings">
        <div className="rounded-[12px] border border-dashed border-border/80 bg-card/50 px-4 py-3 text-xs leading-5 text-pretty text-muted-foreground">
          <p>
            {t.swipe.helpText}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label={t.settings.swipe}
          className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm"
        >
          {SWIPE_OPTIONS.map((option) => {
            const selected = mode === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                data-testid={`swipe-option-${option.value}`}
                onClick={() => void handleSelect(option.value)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-inset active:bg-muted"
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
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-[12px]',
                    selected
                      ? 'bg-primary/10 text-primary'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  <Settings2 className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    {option.value === 'change_date' ? t.swipe.changePeriod : t.swipe.disable}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {option.value === 'change_date' ? t.swipe.changePeriodDesc : t.swipe.disableDesc}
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