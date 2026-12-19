'use client'

import { ArrowLeftRight, ChevronLeft, LayoutTemplate, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FullScreenSheet } from '@/components/ui/overlay'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'
import type { TransactionTemplate } from '@/lib/db'
import type { Lookups } from '@/components/transaction-list'
import { formatCurrency } from '@/lib/format'

type TemplateSheetProps = {
  open: boolean
  templates: TransactionTemplate[]
  lookups: Lookups
  onClose: () => void
  onSelect: (template: TransactionTemplate) => void
  onDelete: (uid: string) => void
}

export function TemplateSheet({
  open,
  templates,
  lookups,
  onClose,
  onSelect,
  onDelete,
}: TemplateSheetProps) {
  const { t } = useTranslation()
  if (!open) return null

  return (
    <FullScreenSheet open={open} testId="template-sheet">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/85 px-3 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-xl">
        <Button variant="ghost" size="icon-sm" aria-label={t.common.back} onClick={onClose}>
          <ChevronLeft className="size-5" />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold tracking-tight">
          {t.transaction.template.title}
        </h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-lg space-y-3 px-4 py-4">
          <p className="text-xs text-muted-foreground">
            {t.transaction.template.description}{' '}
            <strong className="text-foreground">{t.transaction.template.makeTemplate}</strong>.
          </p>

          {templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center">
              <span className="mb-3 flex size-14 items-center justify-center rounded-full bg-secondary/50 text-primary">
                <LayoutTemplate aria-hidden="true" className="size-6" />
              </span>
              <h2 className="text-sm font-semibold">{t.transaction.template.emptyTitle}</h2>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                {t.transaction.template.emptyHint}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card divide-y">
              {templates.map((tpl) => {
                const isTransfer = tpl.type === 'transfer'
                const isIncome = tpl.type === 'income'
                const fromAsset =
                  lookups.assets.get(tpl.assetUid)?.NIC_NAME ?? t.transaction.template.noAccount
                const toAsset = tpl.toAssetUid
                  ? (lookups.assets.get(tpl.toAssetUid)?.NIC_NAME ?? tpl.toAssetUid)
                  : '—'
                const assetText = isTransfer ? `${fromAsset} → ${toAsset}` : fromAsset
                const title = tpl.categoryName || (isTransfer ? t.transaction.transfer : tpl.name)

                return (
                  <div key={tpl.uid} className="flex items-stretch">
                    <button
                      type="button"
                      data-testid={`template-row-${tpl.uid}`}
                      onClick={() => onSelect(tpl)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isTransfer && (
                            <ArrowLeftRight className="size-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="truncate text-sm font-semibold text-foreground">
                            {title}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {tpl.note ? `${tpl.note} · ${assetText}` : assetText}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={cn(
                            'block text-sm font-bold tabular-nums',
                            isTransfer
                              ? 'text-foreground'
                              : isIncome
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-destructive',
                          )}
                        >
                          {formatCurrency(tpl.amount, lookups.currency)}
                        </span>
                        {isTransfer && tpl.fee && tpl.fee > 0 ? (
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {t.transaction.template.feeLabel}: {formatCurrency(tpl.fee, lookups.currency)}
                          </span>
                        ) : null}
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`${t.transaction.template.deleteLabel} ${title}`}
                      data-testid={`template-delete-${tpl.uid}`}
                      onClick={() => onDelete(tpl.uid)}
                      className="flex shrink-0 items-center justify-center border-l px-3 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </FullScreenSheet>
  )
}
