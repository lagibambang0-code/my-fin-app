'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Overlay } from '@/components/ui/overlay'
import { useTranslation } from '@/components/language-provider'
import {
  db,
  initDB,
  getMainCurrency,
  setMainCurrency,
  getSettingByKey,
  setSetting,
  type Currency,
} from '@/lib/db'
import { cn } from '@/lib/utils'

/* ── constants ─────────────────────────────────────────────────────────────── */

const CURRENCIES: Array<{ uid: string; label: string; iso: string }> = [
  { uid: 'IDR_IDR', label: 'IDR – Indonesia (Rp)', iso: 'IDR' },
  { uid: 'USD_USD', label: 'USD – USA (US$)', iso: 'USD' },
  { uid: 'EUR_EUR', label: 'EUR – Euro (€)', iso: 'EUR' },
  { uid: 'SGD_SGD', label: 'SGD – Singapore ($)', iso: 'SGD' },
  { uid: 'MYR_MYR', label: 'MYR – Malaysia (RM)', iso: 'MYR' },
  { uid: 'JPY_JPY', label: 'JPY – Japan (¥)', iso: 'JPY' },
  { uid: 'GBP_GBP', label: 'GBP – UK (£)', iso: 'GBP' },
  { uid: 'AUD_AUD', label: 'AUD – Australia (A$)', iso: 'AUD' },
]

const WEEK_DAYS = [
  { value: '1', label: 'Senin' },
  { value: '2', label: 'Selasa' },
  { value: '3', label: 'Rabu' },
  { value: '4', label: 'Kamis' },
  { value: '5', label: 'Jumat' },
  { value: '6', label: 'Sabtu' },
  { value: '0', label: 'Minggu' },
]

const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => ({
  value: String(i + 1),
  label: `Tanggal ${i + 1}`,
}))

/* ── RowButton ─────────────────────────────────────────────────────────────── */

function RowButton({
  label,
  value,
  onClick,
  testId,
}: {
  label: string
  value: string
  onClick: () => void
  testId?: string
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="text-sm font-medium">{label}</span>
      <span
        className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"
        data-testid={testId ? `${testId}-value` : undefined}
      >
        {value}
        <ChevronRight className="size-3.5" />
      </span>
    </button>
  )
}

/* ── PickerOverlay ─────────────────────────────────────────────────────────── */

function PickerOverlay<T extends string>({
  open,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  open: boolean
  title: string
  options: Array<{ value: T; label: string }>
  selected: T
  onSelect: (v: T) => void
  onClose: () => void
}) {
  const [dragStartY, setDragStartY] = useState<number | null>(null)
  const [dragOffsetY, setDragOffsetY] = useState(0)

  const handleClose = () => {
    setDragStartY(null)
    setDragOffsetY(0)
    onClose()
  }

  return (
    <Overlay open={open} onClose={handleClose} align="bottom" label={title}>
      <div
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
          transition: dragStartY !== null ? 'none' : 'transform 200ms ease-out',
        }}
        className="mx-auto flex max-h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border/60 bg-card pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out"
      >
        <div
          className="touch-none select-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            setDragStartY(e.clientY)
          }}
          onPointerMove={(e) => {
            if (dragStartY === null) return
            const delta = e.clientY - dragStartY
            setDragOffsetY(delta > 0 ? delta : 0)
          }}
          onPointerUp={() => {
            if (dragOffsetY > 80) handleClose()
            setDragStartY(null)
            setDragOffsetY(0)
          }}
          onPointerCancel={() => {
            setDragStartY(null)
            setDragOffsetY(0)
          }}
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/35" aria-hidden="true" />
          <div className="border-b border-border/40 px-5 py-3">
            <h2 className="text-base font-bold text-foreground">{title}</h2>
          </div>
        </div>
        <div className="overflow-y-auto divide-y divide-border/40">
          {options.map((opt) => {
            const active = opt.value === selected
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelect(opt.value)
                  onClose()
                }}
                className={cn(
                  'flex w-full items-center justify-between px-5 py-3.5 text-sm transition-colors',
                  active
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-foreground hover:bg-muted/50',
                )}
              >
                <span>{opt.label}</span>
                {active && <Check className="size-4 shrink-0" />}
              </button>
            )
          })}
        </div>
      </div>
    </Overlay>
  )
}

/* ── GeneralSettingsScreen ─────────────────────────────────────────────────── */

type Sheet = 'currency' | 'week' | 'month' | null


export function GeneralSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [currencyUid, setCurrencyUid] = useState<string>('IDR_IDR')
  const [weekStart, setWeekStart] = useState<string>('1')
  const [monthStart, setMonthStart] = useState<string>('1')

  /* ── load ── */
  const load = useCallback(async () => {
    await initDB()
    const [main, weekRow, monthRow] = await Promise.all([
      getMainCurrency(),
      getSettingByKey('week_start_day'),
      getSettingByKey('start_day'),
    ])
    if (main) setCurrencyUid(main.uid)
    if (weekRow?.ZDATA) setWeekStart(weekRow.ZDATA)
    if (monthRow?.ZDATA) setMonthStart(monthRow.ZDATA)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /* ── save handlers ── */
  const saveCurrency = useCallback(async (uid: string) => {
    setCurrencyUid(uid)
    await setMainCurrency(uid)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dompetku:settings-changed'))
    }
  }, [])

  const saveWeek = useCallback(async (v: string) => {
    setWeekStart(v)
    await setSetting('week_start_day', v)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dompetku:settings-changed'))
    }
  }, [])

  const saveMonth = useCallback(async (v: string) => {
    setMonthStart(v)
    await setSetting('start_day', v)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dompetku:settings-changed'))
    }
  }, [])

  /* ── derived display values ── */
  const weekDays = [
    { value: '1', label: t.general.days.mon },
    { value: '2', label: t.general.days.tue },
    { value: '3', label: t.general.days.wed },
    { value: '4', label: t.general.days.thu },
    { value: '5', label: t.general.days.fri },
    { value: '6', label: t.general.days.sat },
    { value: '0', label: t.general.days.sun },
  ]

  const monthDays = Array.from({ length: 28 }, (_, i) => ({
    value: String(i + 1),
    label: `${t.general.dayPrefix}${i + 1}`,
  }))

  const currencyLabel =
    CURRENCIES.find((c) => c.uid === currencyUid)?.iso ?? currencyUid
  const weekLabel =
    weekDays.find((d) => d.value === weekStart)?.label ?? weekStart
  const monthLabel =
    monthDays.find((d) => d.value === monthStart)?.label ?? `${t.general.dayPrefix}${monthStart}`
  return (
    <div className="flex flex-1 flex-col" data-testid="general-settings-screen">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.general.title}
        backTestId="general-settings-back"
        onBack={() => router.back()}
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
          <RowButton
            label={t.general.mainCurrency}
            value={currencyLabel}
            testId="setting-currency"
            onClick={() => setSheet('currency')}
          />
          <RowButton
            label={t.general.weekStart}
            value={weekLabel}
            testId="setting-week-start"
            onClick={() => setSheet('week')}
          />
          <RowButton
            label={t.general.monthStart}
            value={monthLabel}
            testId="setting-month-start"
            onClick={() => setSheet('month')}
          />
        </div>
      </div>
      <PickerOverlay
        open={sheet === 'currency'}
        title={t.general.mainCurrency}
        options={CURRENCIES.map((c) => ({ value: c.uid, label: c.label }))}
        selected={currencyUid}
        onSelect={saveCurrency}
        onClose={() => setSheet(null)}
      />

      <PickerOverlay
        open={sheet === 'week'}
        title={t.general.weekStart}
        options={weekDays}
        selected={weekStart}
        onSelect={saveWeek}
        onClose={() => setSheet(null)}
      />

      <PickerOverlay
        open={sheet === 'month'}
        title={t.general.monthStart}
        options={monthDays}
        selected={monthStart}
        onSelect={saveMonth}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
