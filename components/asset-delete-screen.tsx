'use client'

import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { FullScreenSheet } from '@/components/ui/overlay'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { cn } from '@/lib/utils'
import {
  type Asset,
  type AssetGroup,
  type Currency,
  getAllAssets,
  getAssetBalances,
  getAssetGroups,
  getCurrencyByUid,
  getMainCurrency,
  restoreAsset,
  softDeleteAsset,
} from '@/lib/db'
import { formatCurrency } from '@/lib/format'

type DeleteScreenProps = {
  open: boolean
  onClose: () => void
  onChanged: () => void
}

/**
 * "Hapus" screen from the Aset menu: tap the checkbox on a row to reveal the
 * trash button; tapping it soft-deletes the asset immediately (PRD-08 §3.2.12).
 */
export function AssetDeleteScreen({ open, onClose, onChanged }: DeleteScreenProps) {
  const [groups, setGroups] = useState<AssetGroup[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [mainCurrency, setMainCurrency] = useState<Currency | null>(null)
  const [currencyMap, setCurrencyMap] = useState<Record<string, Currency>>({})
  const [balances, setBalances] = useState<Map<string, number>>(new Map())
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [lastDeleted, setLastDeleted] = useState<number[]>([])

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
    if (open) {
      setSelected(new Set())
      setLastDeleted([])
      load()
    }
  }, [open, load])

  function toggle(uid: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })
  }

  async function removeSelected() {
    const toDelete = assets.filter((a) => selected.has(a.uid) && a.id !== undefined)
    const ids: number[] = []
    for (const asset of toDelete) {
      await softDeleteAsset(asset.id!)
      ids.push(asset.id!)
    }
    setSelected(new Set())
    setConfirmOpen(false)
    setLastDeleted((prev) => [...prev, ...ids])
    await load()
    onChanged()
  }

  async function restoreAll() {
    for (const id of lastDeleted) await restoreAsset(id)
    setLastDeleted([])
    await load()
    onChanged()
  }

  return (
    <FullScreenSheet open={open} testId="asset-delete-screen">
      <PageHeader
        title="Hapus aset"
        onBack={onClose}
        backLabel="Kembali"
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
          {lastDeleted.length > 0 && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-[12px] border border-border/60 bg-card p-3.5 shadow-sm"
            >
              <span className="text-sm text-muted-foreground">
                {lastDeleted.length} aset dihapus
              </span>
              <Button variant="outline" size="sm" className="rounded-[12px]" onClick={restoreAll}>
                <RotateCcw className="size-3.5" />
                Pulihkan
              </Button>
            </div>
          )}

          {groups.map((group) => {
            const rows = assets.filter((a) => a.groupUid === group.uid)
            if (rows.length === 0) return null
            return (
              <section key={group.uid}>
                <h2 className="mb-2 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {group.ACC_GROUP_NAME}
                </h2>
                <ul className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
                  {rows.map((asset) => {
                    const isChecked = selected.has(asset.uid)
                    const currency = currencyMap[asset.currencyUid] ?? mainCurrency
                    return (
                      <li key={asset.uid}>
                        <button
                          type="button"
                          data-testid={`delete-row-${asset.NIC_NAME}`}
                          onClick={() => toggle(asset.uid)}
                          className={cn(
                            'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 active:bg-muted/60',
                            isChecked ? 'bg-primary/5' : 'bg-card',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            readOnly
                            tabIndex={-1}
                            aria-label={`Pilih aset ${asset.NIC_NAME}`}
                            data-testid={`delete-check-${asset.NIC_NAME}`}
                            className="pointer-events-none size-5 shrink-0 rounded text-primary accent-primary"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-foreground">{asset.NIC_NAME}</span>
                            <span className="block text-xs text-muted-foreground tabular-nums">
                              {formatCurrency(balances.get(asset.uid) ?? 0, currency)}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
          {assets.length === 0 && (
            <p className="py-12 text-center text-sm text-muted-foreground">Tidak ada data</p>
          )}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="sticky bottom-0 z-20 border-t border-border/60 bg-card/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md md:px-10">
          <Button
            type="button"
            variant="destructive"
            data-testid="delete-confirm-bar"
            onClick={() => setConfirmOpen(true)}
            className="h-12 w-full rounded-[12px] font-bold shadow-sm active:scale-[0.99]"
          >
            <Trash2 className="size-4" />
            Hapus {selected.size} aset
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        variant="stitch"
        icon="trash"
        destructive
        title={`Hapus ${selected.size} aset?`}
        description="Aset yang dipilih akan dihapus. Anda masih dapat memulihkannya kembali."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        onConfirm={() => void removeSelected()}
        onCancel={() => setConfirmOpen(false)}
      />
    </FullScreenSheet>
  )
}
