'use client'

import { useEffect, useRef } from 'react'
import { AlertCircle, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ConfirmDialogProps = {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  icon?: 'alert' | 'trash'
  showIcon?: boolean
  align?: 'center' | 'left'
  variant?: 'default' | 'stitch'
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Accessible confirmation dialog used to guard destructive actions.
 * Renders a scrim, traps initial focus and closes on Escape.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  destructive = true,
  icon = 'alert',
  showIcon = true,
  align = 'center',
  variant = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  const isStitch = variant === 'stitch'
  const Icon = icon === 'trash' ? Trash2 : AlertCircle

  return (
    <div
      data-testid="confirm-dialog"
      className={cn(
        'fixed inset-0 z-[90] flex items-center justify-center bg-black/40 transition-all animate-in fade-in duration-150',
        isStitch ? 'p-5 backdrop-blur-sm dark:bg-black/65' : 'p-4 backdrop-blur-[2px]',
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className={cn(
          'w-full max-w-sm rounded-2xl border bg-card p-6',
          align === 'left' ? 'text-left' : 'text-center',
          isStitch
            ? 'border-border/40 shadow-xl dark:border-[#2a2a2e] dark:bg-[#1c1c1f]'
            : 'shadow-xl',
        )}
      >
        <div
          className={cn(
            'mb-4 flex flex-col',
            align === 'left' ? 'items-start' : 'items-center',
          )}
        >
          {showIcon && (
            <span
              className={cn(
                'flex shrink-0 items-center justify-center rounded-full mb-4 size-12',
                destructive
                  ? isStitch
                    ? 'bg-destructive/15 text-destructive dark:bg-[#e11d48]/15 dark:text-[#fb7185]'
                    : 'bg-destructive/10 text-destructive'
                  : 'bg-primary/10 text-primary',
              )}
              aria-hidden="true"
            >
              <Icon className="size-6" />
            </span>
          )}
          <h2
            id="confirm-dialog-title"
            className={cn(
              'font-bold',
              isStitch ? 'text-lg tracking-tight' : 'text-base',
            )}
          >
            {title}
          </h2>
          <p
            id="confirm-dialog-desc"
            className={cn(
              'text-sm text-pretty text-muted-foreground',
              isStitch ? 'mt-2' : 'mt-1.5',
            )}
          >
            {description}
          </p>
        </div>
        <div className={cn('grid grid-cols-2 gap-2.5', isStitch ? 'mt-6' : 'mt-5')}>
          <Button
            ref={cancelRef}
            type="button"
            variant="outline"
            className={cn(
              'rounded-xl',
              isStitch &&
                'h-12 text-sm font-semibold tracking-[0.01em] transition-all duration-200 active:scale-95 dark:border-[#2a2a2e] dark:bg-transparent dark:text-white dark:hover:bg-[#2a2a2e]/40',
              !isStitch && 'h-10',
            )}
            data-testid="confirm-dialog-cancel"
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isStitch ? 'default' : destructive ? 'destructive' : 'default'}
            className={cn(
              'rounded-xl',
              isStitch &&
                destructive &&
                'bg-[#ba1a1a] text-white shadow-sm hover:bg-[#ba1a1a]/95 dark:bg-[#e11d48] dark:hover:bg-[#e11d48]/90',
              isStitch && 'h-12 text-sm font-semibold tracking-[0.01em] shadow-sm transition-all duration-200 active:scale-95',
              !isStitch && 'h-10',
            )}
            data-testid="confirm-dialog-confirm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
