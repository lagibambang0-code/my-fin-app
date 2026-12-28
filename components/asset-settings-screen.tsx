'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeftRight,
  ChevronRight,
  CreditCard,
  FolderCog,
  ListChecks,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { getSettingByKey } from '@/lib/db'

export function AssetSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [cardTimingValue, setCardTimingValue] = useState('0')

  useEffect(() => {
    ;(async () => {
      const setting = await getSettingByKey('card_accounting_type')
      setCardTimingValue(setting?.ZDATA ?? '0')
    })()
  }, [])

  const items = [
    {
      label: t.asset.groups,
      href: '/more/manage-accounts/groups',
      icon: FolderCog,
      testId: 'aset-menu-grup',
    },
    {
      label: t.asset.settingsTitle,
      href: '/more/manage-accounts/accounts',
      icon: ListChecks,
      testId: 'aset-menu-aset',
    },
    {
      label: t.asset.deletedGroups,
      href: '/more/manage-accounts/deleted-groups',
      icon: RotateCcw,
      testId: 'aset-menu-grup-dihapus',
    },
    {
      label: t.asset.deletedAccounts,
      href: '/more/manage-accounts/deleted-accounts',
      icon: Trash2,
      testId: 'aset-menu-aset-dihapus',
    },
    {
      label: t.asset.transferExpense,
      href: '/more/manage-accounts/transfer-expenses',
      icon: ArrowLeftRight,
      testId: 'aset-menu-transfer',
    },
  ]

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.settings.manageAsset}
        onBack={() => router.back()}
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
          {items.map((item) => (
            <button
              key={item.href}
              type="button"
              data-testid={item.testId}
              onClick={() => router.push(item.href)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-inset active:bg-muted"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-muted text-muted-foreground">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <span className="truncate text-sm font-medium text-foreground">{item.label}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}

          <button
            type="button"
            data-testid="aset-menu-card-timing"
            onClick={() => router.push('/more/manage-accounts/card-accounting')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-inset active:bg-muted"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-muted text-muted-foreground">
                <CreditCard className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate text-sm font-medium text-foreground">
                {t.asset.cardAccounting}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span
                className="text-xs text-muted-foreground"
                data-testid="aset-menu-card-timing-value"
              >
                {cardTimingValue === '1' ? t.asset.cardTimingUse : t.asset.cardTimingLump}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
