'use client'

import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Overlay } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import type { Currency } from '@/lib/db'
import type { CategoryStat } from '@/lib/statistics-utils'

type CategoryFilterSheetV2Props = {
  open: boolean
  onClose: () => void
  categories: CategoryStat[]
  selectedUids: string[] | null
  onApply: (selectedUids: string[] | null) => void
  currency: Currency | null
}

/** Bottom sheet modal untuk memilih atau mengecualikan kategori pada tab Statistik. */
export function StatistikCategoryFilterSheet({
  open,
  onClose,
  categories,
  selectedUids,
  onApply,
  currency,
}: CategoryFilterSheetV2Props) {
  const [draft, setDraft] = useState<Set<string>>(() => new Set())
  const [dragStartY, setDragStartY] = useState<number | null>(null)
  const [dragOffsetY, setDragOffsetY] = useState(0)

  useEffect(() => {
    if (!open) return
    if (selectedUids === null) {
      setDraft(new Set(categories.map((c) => c.uid)))
    } else {
      setDraft(new Set(selectedUids))
    }
  }, [open, selectedUids, categories])

  if (!open) return null

  const allUids = categories.map((c) => c.uid)
  const isAllSelected = categories.length > 0 && draft.size === categories.length
  const isNoneSelected = draft.size === 0

  const toggleCategory = (uid: string) => {
    setDraft((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) {
        next.delete(uid)
      } else {
        next.add(uid)
      }
      return next
    })
  }

  const selectAll = () => {
    setDraft(new Set(allUids))
  }

  const clearAll = () => {
    setDraft(new Set())
  }

  const handleApply = () => {
    if (draft.size === categories.length) {
      onApply(null)
    } else {
      onApply(Array.from(draft))
    }
  }

  const handleReset = () => {
    onApply(null)
  }

  return (
    <Overlay
      open={open}
      onClose={() => {
        setDragStartY(null)
        setDragOffsetY(0)
        onClose()
      }}
      align="bottom"
      testId="stats-category-filter-sheet"
      label="Filter Kategori Statistik"
    >
      <div
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
          transition: dragStartY !== null ? 'none' : 'transform 200ms ease-out',
        }}
        className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 duration-200 ease-out"
      >
        <div
          className="touch-none select-none cursor-grab pb-3 active:cursor-grabbing"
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
            if (dragOffsetY > 80) onClose()
            setDragStartY(null)
            setDragOffsetY(0)
          }}
          onPointerCancel={() => {
            setDragStartY(null)
            setDragOffsetY(0)
          }}
        >
          <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/35" />
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-border/40 px-5 pb-3">
          <div className="flex flex-col">
            <h2 className="text-sm font-bold text-foreground">Pilih Kategori</h2>
            <span className="text-xs text-muted-foreground">
              {draft.size} dari {categories.length} kategori dipilih
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-border/40 bg-muted/40 px-5 py-2.5">
          <span className="text-xs text-muted-foreground">Pilihan Cepat</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isAllSelected}
              onClick={selectAll}
              className="text-xs font-semibold text-primary transition-opacity hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              Pilih Semua
            </button>
            <span className="text-xs text-muted-foreground/40">•</span>
            <button
              type="button"
              disabled={isNoneSelected}
              onClick={clearAll}
              className="text-xs font-semibold text-muted-foreground transition-opacity hover:text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              Batal Semua
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {categories.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Tidak ada kategori transaksi pada periode ini
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {categories.map((cat) => {
                const checked = draft.has(cat.uid)
                return (
                  <li key={cat.uid}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      data-testid={`stats-filter-category-${cat.uid}`}
                      onClick={() => toggleCategory(cat.uid)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2.5 text-left text-sm transition-colors',
                        'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25',
                        checked ? 'bg-muted/50' : 'opacity-60',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'flex size-4.5 shrink-0 items-center justify-center rounded-[6px] border transition-colors',
                            checked
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-muted-foreground/40 bg-background',
                          )}
                        >
                          {checked && <Check className="size-3 stroke-[2.5]" />}
                        </span>
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: cat.color }}
                        />
                        <span className="truncate text-xs font-medium text-foreground sm:text-sm">
                          {cat.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                        {formatCurrency(cat.amount, currency)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border/40 bg-card px-5 pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="h-11 flex-1 rounded-[12px] text-xs font-medium"
          >
            Reset
          </Button>
          <Button
            type="button"
            onClick={handleApply}
            className="h-11 flex-1 rounded-[12px] text-xs font-bold shadow-sm active:scale-95"
          >
            Terapkan
          </Button>
        </div>
      </div>
    </Overlay>
  )
}
