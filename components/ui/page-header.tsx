'use client'

import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  onBack: () => void
  backLabel?: string
  backTestId?: string
  rightAction?: ReactNode
  className?: string
}

/**
 * Shared sticky header for `/more/*` sub-pages.
 * Keeps Light/Dark surface, border, shadow, and back button sizing consistent.
 */
export function PageHeader({
  eyebrow,
  title,
  onBack,
  backLabel = 'Kembali',
  backTestId,
  rightAction,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex min-h-16 w-full items-center justify-between gap-3 bg-card/95 px-5 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-md dark:border-b dark:border-border/60 dark:shadow-none md:px-10',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 size-10 shrink-0 rounded-full transition-all hover:bg-muted active:scale-95"
          aria-label={backLabel}
          data-testid={backTestId}
          onClick={onBack}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Button>
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              {eyebrow}
            </p>
          )}
          <h1 className="truncate text-[18px] leading-6 font-bold tracking-tight">
            {title}
          </h1>
        </div>
      </div>
      {rightAction && <div className="shrink-0">{rightAction}</div>}
    </header>
  )
}
