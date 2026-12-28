'use client'

import { useEffect, useState } from 'react'
import { Moon, SlidersHorizontal, Sun, X } from 'lucide-react'
import { useTranslation } from '@/components/language-provider'
import { useCurrency } from '@/components/currency-provider'
import {
  applyTheme,
  MODE_STORAGE_KEY,
  PALETTE_STORAGE_KEY,
  readStoredTheme,
  type ThemeMode,
  type ThemePalette,
} from '@/components/theme-settings'
import { db, initDB, type Currency } from '@/lib/db'
import { cn } from '@/lib/utils'

const PALETTES: { id: ThemePalette; label: string; dot: string }[] = [
  { id: 'teal', label: 'Teal', dot: 'oklch(0.52 0.12 168)' },
  { id: 'ocean', label: 'Ocean', dot: 'oklch(0.52 0.14 235)' },
  { id: 'lavender', label: 'Lavender', dot: 'oklch(0.52 0.14 300)' },
]

/**
 * Dev-only floating shortcut to switch Theme (mode + palette), Language, and
 * Main Currency from any screen during UI review.
 */
export function DevQuickSwitcher() {
  const { language, setLanguage } = useTranslation()
  const { currency, setMainCurrency } = useCurrency()

  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<ThemeMode>('light')
  const [palette, setPalette] = useState<ThemePalette>('teal')
  const [currencies, setCurrencies] = useState<Currency[]>([])

  useEffect(() => {
    const stored = readStoredTheme()
    setMode(stored.mode)
    setPalette(stored.palette)
  }, [])

  useEffect(() => {
    if (!open || currencies.length > 0) return
    void (async () => {
      try {
        await initDB()
        const all = await db.currencies.toArray()
        setCurrencies(all)
      } catch {
        /* ignore */
      }
    })()
  }, [open, currencies.length])

  function updateTheme(nextMode: ThemeMode, nextPalette: ThemePalette) {
    setMode(nextMode)
    setPalette(nextPalette)
    applyTheme(nextMode, nextPalette)
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode)
      localStorage.setItem(PALETTE_STORAGE_KEY, nextPalette)
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      data-testid="dev-quick-switcher"
      className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] right-3 z-[95] flex flex-col items-end gap-2 md:top-4 md:right-4"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle review shortcut"
        className="flex size-10 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground shadow-lg backdrop-blur-md transition-transform hover:bg-card active:scale-95"
      >
        <SlidersHorizontal className="size-4" />
      </button>

      {open && (
        <div className="w-64 rounded-2xl border border-border/70 bg-card/95 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Review Shortcut
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {/* Mode */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Mode</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(['light', 'dark'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateTheme(m, palette)}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors',
                      mode === m
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border/60 text-foreground hover:bg-muted/60',
                    )}
                  >
                    {m === 'light' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                    {m === 'light' ? 'Light' : 'Dark'}
                  </button>
                ))}
              </div>
            </div>

            {/* Palette */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Palette</p>
              <div className="grid grid-cols-3 gap-1.5">
                {PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateTheme(mode, p.id)}
                    className={cn(
                      'flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-medium transition-colors',
                      palette === p.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border/60 text-foreground hover:bg-muted/60',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: p.dot }}
                    />
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Language */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Language</p>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'id', label: 'ID' },
                  { id: 'en', label: 'EN' },
                ] as const).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => void setLanguage(lang.id)}
                    className={cn(
                      'rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors',
                      language === lang.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border/60 text-foreground hover:bg-muted/60',
                    )}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Currency */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Currency</p>
              <select
                value={currency?.uid ?? ''}
                onChange={(e) => {
                  if (e.target.value) void setMainCurrency(e.target.value)
                }}
                className="w-full rounded-xl border border-border/60 bg-background px-2.5 py-1.5 text-xs font-medium text-foreground outline-none focus:border-primary"
              >
                {currencies.length === 0 && (
                  <option value={currency?.uid ?? ''}>
                    {currency ? `${currency.NAME} (${currency.SYMBOL})` : 'Loading...'}
                  </option>
                )}
                {currencies.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.NAME} ({c.SYMBOL})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
