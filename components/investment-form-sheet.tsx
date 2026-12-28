'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Link as LinkIcon, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { FullScreenSheet } from '@/components/ui/overlay'
import { PickerSheet, type PickerItem } from '@/components/ui/picker-sheet'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useTranslation } from '@/components/language-provider'
import {
  type Asset,
  type InvestmentAsset,
  createInvestment,
  getAllAssets,
  getMainCurrency,
  softDeleteInvestment,
  updateInvestment,
} from '@/lib/db'

type InvestmentFormSheetProps = {
  open: boolean
  investment: InvestmentAsset | null
  onClose: () => void
  onSaved: () => void
  onDeleted?: () => void
}

const inputClass =
  'h-12 w-full rounded-[12px] border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25'

export function InvestmentFormSheet({
  open,
  investment,
  onClose,
  onSaved,
  onDeleted,
}: InvestmentFormSheetProps) {
  const { t } = useTranslation()
  const nameInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [linkedAssetUid, setLinkedAssetUid] = useState<string | null>(null)
  const [linkPickerOpen, setLinkPickerOpen] = useState(false)
  const [currencyUid, setCurrencyUid] = useState('IDR_IDR')
  const [notes, setNotes] = useState('')
  const [availableAssets, setAvailableAssets] = useState<Asset[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Tunda focus sampai animasi drawer selesai (200ms) agar dvh tidak resize
  // di tengah animasi → mencegah efek "mantul/anjlok" pada drawer
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      nameInputRef.current?.focus()
    }, 280)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    setName(investment?.name ?? '')
    setLinkedAssetUid(investment?.linkedAssetUid ?? null)
    setNotes(investment?.notes ?? '')
    setError(null)

    // Muat daftar aset untuk opsi penautan
    getAllAssets().then((rows) => {
      setAvailableAssets(rows.filter((a) => a.IS_DEL === 0))
    }).catch(() => {})

    getMainCurrency().then((cur) => {
      if (cur) setCurrencyUid(cur.uid)
    }).catch(() => {})
  }, [open, investment])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t.investments.assetNamePlaceholder)
      return
    }

    setSaving(true)
    try {
      if (investment?.uid) {
        await updateInvestment(investment.uid, {
          name: trimmed,
          linkedAssetUid: linkedAssetUid || null,
          notes: notes.trim() || undefined,
        })
      } else {
        await createInvestment({
          name: trimmed,
          linkedAssetUid: linkedAssetUid || null,
          currencyUid,
          notes: notes.trim() || undefined,
        })
      }
      onSaved()
      onClose()
    } catch {
      setError('Gagal menyimpan investasi. Coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!investment?.uid) return
    setSaving(true)
    try {
      await softDeleteInvestment(investment.uid)
      setConfirmDelete(false)
      onDeleted?.()
      onClose()
    } catch {
      /* ignore */
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return (
    <FullScreenSheet open={open} onClose={onClose} testId="investment-form-sheet" variant="drawer">
      <PageHeader
        title={investment ? t.investments.editAsset : t.investments.addAsset}
        onBack={onClose}
        backLabel="Tutup"
        rightAction={
          investment?.uid && onDeleted ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-10 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive active:scale-95"
              aria-label="Hapus aset investasi"
              data-testid="investment-delete-button"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-5" />
            </Button>
          ) : undefined
        }
      />

      <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-y-auto px-5 py-6 md:px-10">
        <div className="mx-auto w-full max-w-lg space-y-4">
          {/* Nama Investasi */}
          <div>
            <label htmlFor="inv-name-input" className="mb-1 block text-xs font-semibold text-muted-foreground uppercase">
              {t.investments.assetName}
            </label>
            <input
              ref={nameInputRef}
              id="inv-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.investments.assetNamePlaceholder}
              data-testid="investment-name-input"
              className={inputClass}
            />
          </div>

          {/* Opsi Tautkan ke Akun Terdaftar */}
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
              <LinkIcon className="size-3.5" />
              <span>{t.investments.linkExistingAsset}</span>
            </label>
            <p className="mb-2 text-xs text-muted-foreground">
              {t.investments.linkExistingDesc}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="inv-link-select"
                data-testid="investment-link-select"
                onClick={() => setLinkPickerOpen(true)}
                className="flex h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-[12px] border border-input bg-background px-3.5 text-left text-sm transition-colors hover:bg-muted/40 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              >
                <span className={linkedAssetUid ? 'truncate font-medium text-foreground' : 'truncate text-muted-foreground/70'}>
                  {availableAssets.find((a) => a.uid === linkedAssetUid)?.NIC_NAME ?? t.investments.noLink}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
              {linkedAssetUid && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t.investments.noLink}
                  onClick={() => setLinkedAssetUid(null)}
                  className="size-12 shrink-0 rounded-[12px] text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Catatan Tambahan */}
          <div>
            <label htmlFor="inv-notes-input" className="mb-1 block text-xs font-semibold text-muted-foreground uppercase">
              {t.investments.recordNote}
            </label>
            <textarea
              id="inv-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Akun RDN, target jangka panjang, dsb."
              className="h-auto min-h-24 w-full rounded-[12px] border border-input bg-background px-3.5 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-[12px] border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="pt-4">
            <Button
              type="submit"
              disabled={saving}
              className="h-12 w-full gap-2 rounded-[12px] text-sm font-bold shadow-sm transition-all active:scale-95"
              data-testid="investment-save-button"
            >
              <Check className="size-4" />
              {t.common.save}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        variant="stitch"
        title={t.investments.deleteConfirmTitle}
        description={t.investments.deleteConfirmDesc}
        confirmLabel={t.common.yes}
        cancelLabel={t.common.no}
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
      <PickerSheet
        open={linkPickerOpen}
        title={t.investments.linkExistingAsset}
        selected={linkedAssetUid ?? ''}
        searchable={availableAssets.length > 5}
        items={[
          { value: '', label: t.investments.noLink },
          ...availableAssets.map((asset): PickerItem => ({
            value: asset.uid,
            label: asset.NIC_NAME,
          })),
        ]}
        onSelect={(val) => {
          setLinkedAssetUid(val || null)
          setLinkPickerOpen(false)
        }}
        onClose={() => setLinkPickerOpen(false)}
        testId="investment-link-picker"
      />
    </FullScreenSheet>
  )
}
