'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { Check, Search, X } from 'lucide-react'
import { Overlay } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'

export type PickerItem = {
  value: string
  label: string
  sublabel?: string
  trailing?: string
  group?: string
}

export type PickerViewProps = {
  title: ReactNode
  subtitle?: ReactNode
  items: PickerItem[]
  selected?: string | null
  onSelect: (value: string) => void
  onClose?: () => void
  searchable?: boolean
  searchPlaceholder?: string
  emptyLabel?: string
  testId?: string
  showHeader?: boolean
  layout?: 'list' | 'grid'
  columns?: 2 | 3 | 4
}

type PickerSheetProps = PickerViewProps & {
  open: boolean
  onClose: () => void
}

/** Bottom sheet view for selecting options (can be embedded directly in a shared sheet). */
export function PickerView({
  title,
  subtitle,
  items,
  selected,
  onSelect,
  onClose,
  searchable = true,
  searchPlaceholder = 'Cari…',
  emptyLabel = 'Tidak ada data',
  testId = 'picker-sheet',
  showHeader = true,
  layout = 'list',
  columns = 3,
}: PickerViewProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q) ||
        (item.sublabel ?? '').toLowerCase().includes(q),
    )
  }, [items, query])

  const grouped = useMemo(() => {
    const map = new Map<string, PickerItem[]>()
    for (const item of filtered) {
      const key = item.group ?? ''
      const bucket = map.get(key)
      if (bucket) bucket.push(item)
      else map.set(key, [item])
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <div data-testid={testId} className="flex min-h-0 flex-1 flex-col">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      {searchable && (
        <div className="border-b border-border/40 px-5 py-3">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-12 w-full rounded-[12px] border border-input bg-background py-2 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {grouped.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{emptyLabel}</p>
        ) : (
          grouped.map(([letter, options]) => (
            <div key={letter || 'all'}>
              {letter && (
                <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {letter}
                </p>
              )}
              {layout === 'grid' ? (
                <div
                  className={cn(
                    'grid gap-2',
                    columns === 2 && 'grid-cols-2',
                    columns === 3 && 'grid-cols-3',
                    columns === 4 && 'grid-cols-4',
                  )}
                >
                  {options.map((item) => {
                    const isSelected = selected === item.value
                    return (
                      <button
                        key={item.value}
                        type="button"
                        data-testid={`picker-option-${item.value}`}
                        aria-pressed={isSelected}
                        onClick={() => onSelect(item.value)}
                        className={cn(
                          'relative flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[12px] border p-2 text-center transition-colors',
                          'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25',
                          isSelected
                            ? 'border-primary bg-primary/10 font-semibold text-primary shadow-sm'
                            : 'border-border/60 bg-card text-foreground',
                        )}
                      >
                        <span className="w-full truncate text-xs sm:text-sm font-medium">
                          {item.label}
                        </span>
                        {item.trailing && (
                          <span
                            className={cn(
                              'w-full truncate text-[10px] sm:text-xs tabular-nums',
                              isSelected ? 'font-medium text-primary/85' : 'text-muted-foreground',
                            )}
                          >
                            {item.trailing}
                          </span>
                        )}
                        {isSelected && (
                          <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-2.5" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <ul className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card">
                  {options.map((item) => {
                    const isSelected = selected === item.value
                    return (
                      <li key={item.value}>
                        <button
                          type="button"
                          data-testid={`picker-option-${item.value}`}
                          aria-pressed={isSelected}
                          onClick={() => onSelect(item.value)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors',
                            'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25',
                            isSelected && 'bg-primary/5 text-foreground',
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {item.label}
                            </span>
                            {item.sublabel && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {item.sublabel}
                              </span>
                            )}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {item.trailing && (
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {item.trailing}
                              </span>
                            )}
                            {isSelected && <Check className="size-4 text-primary" />}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/** Bottom sheet with an optional search box and letter-grouped options. */
export function PickerSheet({
  open,
  title,
  items,
  selected,
  onSelect,
  onClose,
  searchable = true,
  searchPlaceholder = 'Cari…',
  emptyLabel = 'Tidak ada data',
  testId = 'picker-sheet',
}: PickerSheetProps) {
  if (!open) return null
  return (
    <Overlay
      open={open}
      onClose={onClose}
      align="bottom"
      testId={testId}
      label={typeof title === 'string' ? title : undefined}
    >
      <div className="mx-auto flex max-h-[85vh] w-full max-w-full flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl md:max-w-md md:rounded-[12px] md:border md:pt-0 md:pb-0">
        <PickerView
          title={title}
          items={items}
          selected={selected}
          onSelect={onSelect}
          onClose={onClose}
          searchable={searchable}
          searchPlaceholder={searchPlaceholder}
          emptyLabel={emptyLabel}
          testId={testId}
        />
      </div>
    </Overlay>
  )
}
