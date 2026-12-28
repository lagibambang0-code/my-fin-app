'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, MoreVertical, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { Overlay } from '@/components/ui/overlay'
import { AssetForm } from '@/components/asset-form'
import { AssetReorderScreen } from '@/components/asset-reorder-screen'
import { AssetVisibilityScreen } from '@/components/asset-visibility-screen'
import { AssetDeleteScreen } from '@/components/asset-delete-screen'
import {
  type Asset,
  type AssetGroup,
  type Currency,
  getAllAssets,
  getAssetBalances,
  getAssetGroups,
  getCurrencyByUid,
  getMainCurrency,
} from '@/lib/db'
import { formatCurrency } from '@/lib/format'

/** "Pengaturan aset" — assets grouped per group, tap to edit (PRD-08 §3.2.7). */
export function AssetSettingsList() {
  const router = useRouter()
  const { t } = useTranslation()
  const [groups, setGroups] = useState<AssetGroup[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [mainCurrency, setMainCurrency] = useState<Currency | null>(null)
  const [currencyMap, setCurrencyMap] = useState<Record<string, Currency>>({})
  const [balances, setBalances] = useState<Map<string, number>>(new Map())
  const [menuOpen, setMenuOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Asset | null>(null)
  const [formGroupUid, setFormGroupUid] = useState<string | null>(null)
  const [reorderOpen, setReorderOpen] = useState(false)
  const [visibilityOpen, setVisibilityOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const load = useCallback(async () => {
    const [g, a, main, balanceMap] = await Promise.all([
      getAssetGroups(),
      getAllAssets(),
      getMainCurrency(),
      getAssetBalances(),
    ])
    setGroups(g)
    setAssets(a)
    setMainCurrency(main ?? null)
    setBalances(balanceMap)
    const map: Record<string, Currency> = {}
    for (const asset of a) {
      if (!map[asset.currencyUid]) {
        const cur = await getCurrencyByUid(asset.currencyUid)
        if (cur) map[asset.currencyUid] = cur
      }
    }
    setCurrencyMap(map)
  }, [])

  useEffect(() => {
    load()

    const onCurrencyChanged = (e: Event) => {
      const cur = (e as CustomEvent<Currency>).detail
      if (cur) setMainCurrency(cur)
      void load()
    }
    window.addEventListener('dompetku:currency-changed', onCurrencyChanged)
    return () => window.removeEventListener('dompetku:currency-changed', onCurrencyChanged)
  }, [load])

  const openAdd = (groupUid?: string) => {
    setEditing(null)
    setFormGroupUid(groupUid ?? null)
    setMenuOpen(false)
    setFormOpen(true)
  }

  const openEdit = (asset: Asset) => {
    setEditing(asset)
    setFormGroupUid(null)
    setFormOpen(true)
  }

  const groupsWithAssets = groups.filter((g) => assets.some((a) => a.groupUid === g.uid))

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.settings.manageAsset}
        title={t.asset.settingsTitle}
        onBack={() => router.back()}
        backLabel="Kembali"
        rightAction={
          <div className="flex items-center gap-1.5">
            <Button
              variant="default"
              size="icon"
              className="size-10 rounded-full shadow-sm active:scale-95"
              aria-label={t.asset.addAccount}
              data-testid="asset-settings-add"
              onClick={() => openAdd()}
            >
              <Plus className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-10 rounded-full hover:bg-muted active:scale-95"
              aria-label="Menu lainnya"
              data-testid="asset-settings-menu"
              onClick={() => setMenuOpen(true)}
            >
              <MoreVertical className="size-5" />
            </Button>
          </div>
        }
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        {groupsWithAssets.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground" data-testid="asset-settings-empty">
            {t.common.noData}
          </p>
        ) : (
          groupsWithAssets.map((group) => (
            <section key={group.uid}>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {group.ACC_GROUP_NAME}
              </h2>
              <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
                {assets
                  .filter((a) => a.groupUid === group.uid)
                  .map((asset) => (
                    <button
                      key={asset.uid}
                      type="button"
                      data-testid={`settings-asset-${asset.NIC_NAME}`}
                      onClick={() => openEdit(asset)}
                      className="flex w-full items-center gap-2 px-4 py-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/25"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{asset.NIC_NAME}</span>
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {formatCurrency(
                          balances.get(asset.uid) ?? 0,
                          currencyMap[asset.currencyUid] ?? mainCurrency,
                        )}
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
              </div>
            </section>
          ))
        )}
      </div>

      <Overlay
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        align="bottom"
        label="Menu pengaturan aset"
        testId="asset-settings-menu-sheet"
      >
        <div className="mx-auto flex max-h-[85vh] w-full max-w-full flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl md:max-w-md md:rounded-[12px] md:border md:pt-0 md:pb-0">
          <div className="divide-y divide-border/40">
            <button
              type="button"
              data-testid="asset-settings-menu-add"
              onClick={() => openAdd()}
              className="flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-medium text-foreground hover:bg-muted"
            >
              <Plus className="size-4 text-muted-foreground" />
              {t.asset.addAccount}
            </button>
            <button
              type="button"
              data-testid="asset-settings-menu-visibility"
              onClick={() => {
                setMenuOpen(false)
                setVisibilityOpen(true)
              }}
              className="flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-medium text-foreground hover:bg-muted"
            >
              <MoreVertical className="size-4 text-muted-foreground" />
              {t.asset.menuVisibility}
            </button>
            <button
              type="button"
              data-testid="asset-settings-menu-delete"
              onClick={() => {
                setMenuOpen(false)
                setDeleteOpen(true)
              }}
              className="flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" />
              {t.asset.menuDelete}
            </button>
            <button
              type="button"
              data-testid="asset-settings-menu-reorder"
              onClick={() => {
                setMenuOpen(false)
                setReorderOpen(true)
              }}
              className="flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-medium text-foreground hover:bg-muted"
            >
              <MoreVertical className="size-4 text-muted-foreground" />
              {t.asset.menuReorder}
            </button>
          </div>
        </div>
      </Overlay>

      {formOpen && (
        <AssetForm
          key={editing?.id ?? 'new'}
          open
          asset={editing}
          initialBalance={editing ? (balances.get(editing.uid) ?? 0) : 0}
          groups={groups}
          initialGroupUid={formGroupUid}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false)
            load()
          }}
          onDeleted={() => {
            setFormOpen(false)
            load()
          }}
        />
      )}

      <AssetReorderScreen
        open={reorderOpen}
        onClose={() => setReorderOpen(false)}
        onChanged={load}
      />

      <AssetDeleteScreen
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onChanged={load}
      />

      <AssetVisibilityScreen
        open={visibilityOpen}
        onClose={() => setVisibilityOpen(false)}
        onChanged={load}
        onEdit={(asset) => {
          setVisibilityOpen(false)
          openEdit(asset)
        }}
      />
    </div>
  )
}
