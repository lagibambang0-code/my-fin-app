'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, HelpCircle, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/language-provider'
import { Overlay } from '@/components/ui/overlay'
import { PageHeader } from '@/components/ui/page-header'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { BookmarkScreen } from '@/components/bookmark-screen'
import { RepeatTypeSheet } from '@/components/repeat-type-sheet'
import { TransactionForm, type TransactionDraft } from '@/components/transaction-form'
import type { Transaction } from '@/lib/db'
import {
  type Asset,
  type Category,
  type Currency,
  getMainCurrency,
  getAllAssets,
  getAllCategories,
  getAllTransactions,
  getRepeatReflectMode,
  initDB,
  setRepeatReflectMode,
  setTransactionBookmark,
  softDeleteTransaction,
} from '@/lib/db'
import { formatDayMonthShort } from '@/lib/repeat-utils'
import { monthBounds, toIso } from '@/lib/format'
import { cn } from '@/lib/utils'

type ReflectMode = 'actual_date' | 'first_of_month'

const REFLECT_OPTIONS: { value: ReflectMode; label: string }[] = [
  { value: 'actual_date', label: 'Tanggal yang bersangkutan' },
  { value: 'first_of_month', label: 'Hari pertama setiap bulan' },
]

/** "Kelola berulang" (ConfigRepeatList) — PRD-05 §3.1–3.4. */
export function RepeatSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [mode, setMode] = useState<ReflectMode>('actual_date')
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [dragOffsetY, setDragOffsetY] = useState(0)
  const [dragStartY, setDragStartY] = useState<number | null>(null)
  const [pendingMode, setPendingMode] = useState<ReflectMode | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [typesOpen, setTypesOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [formInitial, setFormInitial] = useState<Partial<TransactionDraft> | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [bookmarkOpen, setBookmarkOpen] = useState(false)

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Map<string, Category>>(new Map())
  const [assets, setAssets] = useState<Map<string, Asset>>(new Map())
  const [currency, setCurrency] = useState<Currency | null>(null)

  const now = new Date()
  const monthEnd = toIso(monthBounds(now.getFullYear(), now.getMonth()).end)

  const load = useCallback(async () => {
    await initDB()
    const [stored, txs, cats, assetList, main] = await Promise.all([
      getRepeatReflectMode(),
      getAllTransactions(),
      getAllCategories(),
      getAllAssets(),
      getMainCurrency(),
    ])
    setMode(stored)
    setTransactions(txs)
    setCategories(new Map(cats.map((c) => [c.uid, c])))
    setAssets(new Map(assetList.map((a) => [a.uid, a])))
    setCurrency(main ?? null)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const applyMode = async (next: ReflectMode) => {
    setMode(next)
    setOptionsOpen(false)
    setConfirmOpen(false)
    setPendingMode(null)
    await setRepeatReflectMode(next)
  }

  const bookmarks = transactions.filter((tx) => tx.MARK === 1)
  const lookups = { categories, assets, currency }

  const openForm = (initial: Partial<TransactionDraft>) => {
    setEditing(null)
    setFormInitial(initial)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.repeat.title}
        onBack={() => router.back()}
        backTestId="repeat-back"
        rightAction={
          <Button
            variant="default"
            size="icon"
            className="size-10 shrink-0 rounded-full shadow-sm transition-all active:scale-95"
            aria-label="Tambah transaksi berulang"
            data-testid="repeat-add"
            onClick={() => setTypesOpen(true)}
          >
            <Plus className="size-5" />
          </Button>
        }
      />

      <div className="flex flex-1 flex-col gap-6 px-5 py-6 md:px-10" data-testid="repeat-settings">
        <div className="flex items-start gap-3 rounded-[12px] border border-dashed border-border bg-muted/50 p-4 text-muted-foreground">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground shadow-xs"
          >
            <HelpCircle className="size-[18px]" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-foreground">{t.repeat.helpTitle}</p>
            <p className="text-sm leading-relaxed">
              {t.repeat.helpDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="repeat-review-row"
          onClick={() => setOptionsOpen(true)}
          className="flex w-full items-center justify-between gap-4 rounded-[12px] border border-border/60 bg-card p-4 text-left shadow-sm transition-all hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]"
        >
          <span className="flex min-w-0 flex-col gap-1">
            <span className="block text-sm font-semibold text-foreground">{t.repeat.reviewTime}</span>
            <span
              className="block truncate text-sm text-muted-foreground"
              data-testid="repeat-review-value"
            >
              {mode === 'first_of_month' ? t.repeat.firstOfMonth : t.repeat.actualDate}
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground"
          />
        </button>
      </div>

      {/* Dialog opsi "Waktu peninjauan ulang" (§3.2). */}
      <Overlay
        open={optionsOpen}
        onClose={() => {
          setDragStartY(null)
          setDragOffsetY(0)
          setOptionsOpen(false)
        }}
        align="bottom"
        label={t.repeat.reviewTime}
        testId="repeat-review-sheet"
      >
        <div
          style={{
            transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
            transition: dragStartY !== null ? 'none' : 'transform 200ms ease-out',
          }}
          className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-card pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out motion-reduce:animate-none"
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
              if (dragOffsetY > 80) {
                setOptionsOpen(false)
              }
              setDragStartY(null)
              setDragOffsetY(0)
            }}
            onPointerCancel={() => {
              setDragStartY(null)
              setDragOffsetY(0)
            }}
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/35" />
            <div className="border-b border-border/40 px-5 pb-4">
              <h2 className="text-[18px] leading-6 font-bold tracking-tight text-foreground">
                {t.repeat.reviewTime}
              </h2>
            </div>
          </div>
          <div role="radiogroup" aria-label={t.repeat.reviewTime} className="divide-y divide-border/40">
            {REFLECT_OPTIONS.map((option) => {
              const selected = mode === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`repeat-review-option-${option.value}`}
                  onClick={() => {
                    // BR-02: konfirmasi hanya saat beralih ke "Hari pertama".
                    if (option.value === 'first_of_month') {
                      setPendingMode(option.value)
                      setConfirmOpen(true)
                    } else {
                      void applyMode(option.value)
                    }
                  }}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left transition-all duration-150 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.99]"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-muted-foreground/50 bg-card',
                    )}
                  >
                    {selected && <span className="size-2 rounded-full bg-primary-foreground" />}
                  </span>
                  <span className="flex-1 text-sm font-semibold text-foreground">
                    {option.value === 'first_of_month' ? t.repeat.firstOfMonth : t.repeat.actualDate}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </Overlay>

      <ConfirmDialog
        open={confirmOpen}
        variant="stitch"
        destructive={false}
        showIcon={false}
        align="left"
        title={t.repeat.reviewTime}
        description={t.repeat.confirmFirstOfMonth}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.refuse}
        onConfirm={() => {
          if (pendingMode) void applyMode(pendingMode)
        }}
        onCancel={() => {
          // TIDAK → batal, kembali ke dialog opsi tanpa perubahan (TC-REP-05).
          setConfirmOpen(false)
          setPendingMode(null)
        }}
      />

      <RepeatTypeSheet
        open={typesOpen}
        onSelect={(index) => {
          setTypesOpen(false)
          openForm({ recurType: 'repeat', recurFreq: index })
        }}
        onClose={() => setTypesOpen(false)}
      />

      {formOpen && (
        <TransactionForm
          key={formKey}
          open
          transaction={editing}
          initial={formInitial}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
            setFormInitial(null)
          }}
          onSaved={async () => {
            await load()
            setFormOpen(false)
            setEditing(null)
            setFormInitial(null)
          }}
          onDeleted={async () => {
            if (editing?.id) await softDeleteTransaction(editing.id)
            setFormOpen(false)
            setEditing(null)
            await load()
          }}
          onOpenBookmarks={() => setBookmarkOpen(true)}
          onCopy={(draft) => {
            setEditing(null)
            setFormInitial(draft)
            setFormKey((key) => key + 1)
            setFormOpen(true)
          }}
        />
      )}

      <BookmarkScreen
        open={bookmarkOpen}
        transactions={bookmarks}
        lookups={lookups}
        onClose={() => setBookmarkOpen(false)}
        onOpen={(tx) => {
          setBookmarkOpen(false)
          setEditing(tx)
          setFormInitial(null)
          setFormKey((key) => key + 1)
          setFormOpen(true)
        }}
        onUnmark={async (uids) => {
          for (const uid of uids) {
            const row = transactions.find((tx) => tx.uid === uid)
            if (row?.id) await setTransactionBookmark(row.id, false)
          }
          await load()
        }}
      />
    </div>
  )
}
