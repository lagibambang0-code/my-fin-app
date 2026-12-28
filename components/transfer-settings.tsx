'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PageHeader } from '@/components/ui/page-header'
import { Switch } from '@/components/ui/switch'
import { useTranslation } from '@/components/language-provider'
import { getAllAssets, getAssetGroups, updateAsset, type Asset, type AssetGroup } from '@/lib/db'

/** Group types considered "hard to liquidate" (PRD-08 §3.2.9). */
const ILLIQUID_TYPES = new Set([4, 5, 8, 10])

export function TransferSettings() {
  const router = useRouter()
  const { t } = useTranslation()
  const [groups, setGroups] = useState<AssetGroup[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const load = useCallback(async () => {
    setGroups(await getAssetGroups())
    setAssets(await getAllAssets())
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function toggle(asset: Asset) {
    const next = asset.IS_TRANS_EXPENSE === 1 ? 0 : 1
    // Update locally first so the switch reacts immediately.
    setAssets((prev) =>
      prev.map((a) => (a.id === asset.id ? { ...a, IS_TRANS_EXPENSE: next } : a)),
    )
    await updateAsset(asset.id!, { IS_TRANS_EXPENSE: next })
  }

  const eligible = groups.filter((g) => ILLIQUID_TYPES.has(g.TYPE))
  const eligibleAssets = eligible.flatMap((g) => assets.filter((a) => a.groupUid === g.uid))

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.settings.manageAsset}
        title={t.asset.transferExpense}
        onBack={() => router.back()}
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <p className="text-xs leading-5 text-muted-foreground">
          {t.asset.transferExpenseDesc}
        </p>

        {eligibleAssets.length === 0 ? (
          <div className="rounded-[12px] border border-border/60 bg-card px-5 py-12 text-center shadow-sm">
            <p className="text-sm text-muted-foreground" data-testid="transfer-empty">
              {t.common.noData}
            </p>
          </div>
        ) : (
          eligible.map((group) => {
            const rows = assets.filter((a) => a.groupUid === group.uid)
            if (rows.length === 0) return null
            return (
              <section key={group.uid} className="space-y-2">
                <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {group.ACC_GROUP_NAME}
                </h2>
                <ul className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
                  {rows.map((asset) => (
                    <li
                      key={asset.uid}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <span className="min-w-0 truncate text-sm font-medium text-foreground">
                        {asset.NIC_NAME}
                      </span>
                      <Switch
                        checked={asset.IS_TRANS_EXPENSE === 1}
                        onChange={() => toggle(asset)}
                        label={`Pengaruhi beban ${asset.NIC_NAME}`}
                        testId={`transfer-toggle-${asset.NIC_NAME}`}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })
        )}
      </div>
    </div>
  )
}
