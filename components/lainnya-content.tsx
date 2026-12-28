'use client'

import Link from 'next/link'
import {
  ChevronRight,
  Ellipsis,
  FileDown,
  Globe,
  Landmark,
  Lock,
  Palette,
  PiggyBank,
  Repeat,
  SlidersHorizontal,
  Smartphone,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { TabPage } from '@/components/tab-page'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'

export function LainnyaContent() {
  const { t } = useTranslation()

  const sections = [
    {
      title: t.settings.sectionCategories,
      items: [
        {
          label: t.settings.incomeCategory,
          href: '/more/income-categories',
          icon: TrendingUp,
          iconClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
        },
        {
          label: t.settings.expenseCategory,
          href: '/more/expense-categories',
          icon: TrendingDown,
          iconClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
        },
        {
          label: t.settings.budget,
          href: '/more/budget',
          icon: PiggyBank,
          iconClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
        },
        {
          label: t.settings.repeat,
          href: '/more/repeat',
          icon: Repeat,
          iconClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
        },
        {
          label: t.settings.tag,
          href: '/more/tags',
          icon: Tag,
          iconClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
        },
      ],
    },
    {
      title: t.nav.asset,
      items: [
        {
          label: t.settings.manageAsset,
          href: '/more/manage-accounts',
          icon: Landmark,
          iconClass: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
        },
      ],
    },
    {
      title: t.settings.sectionSettings,
      items: [
        {
          label: t.settings.general,
          href: '/more/general-settings',
          icon: SlidersHorizontal,
          iconClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
        },
        {
          label: t.settings.swipe,
          href: '/more/swipe-settings',
          icon: Smartphone,
          iconClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
        },
      ],
    },
    {
      title: t.settings.sectionOther,
      items: [
        {
          label: t.settings.password,
          href: '/more/passcode',
          icon: Lock,
          iconClass: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
        },
        {
          label: t.settings.theme,
          href: '/more/theme',
          icon: Palette,
          iconClass: 'bg-pink-500/12 text-pink-600 dark:text-pink-400',
        },
        {
          label: t.settings.language,
          href: '/more/language',
          icon: Globe,
          iconClass: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
        },
        {
          label: t.settings.backup,
          href: '/more/backup',
          icon: FileDown,
          iconClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
        },
      ],
    },
  ]

  return (
    <TabPage title={t.nav.more} subtitle={t.settings.title} icon={Ellipsis}>
      <section className="flex flex-col gap-5 px-4 pb-6">
        {sections.map((section) => (
          <div key={section.title} className="flex flex-col gap-2">
            <h3 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {section.title}
            </h3>
            <div className="overflow-hidden rounded-2xl border border-border/70 bg-card divide-y divide-border/50 shadow-xs">
              {section.items.map((item, index) => {
                const testIdKey = item.href.split('/').pop()
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    data-testid={`settings-item-${testIdKey}`}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-3 text-left transition-colors hover:bg-secondary/70 active:bg-secondary',
                      index === 0 && 'focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', item.iconClass)}>
                        <item.icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-medium text-foreground">{item.label}</span>
                    </div>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground/70"
                      aria-hidden="true"
                    />
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </section>
    </TabPage>
  )
}
