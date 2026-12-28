'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SubCategoryManager } from '@/components/sub-category-manager'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'
import {
  type Category,
  createCategory,
  deleteCategory,
  getMainCategoriesByType,
  getMaxOrderSeq,
  getSettingByKey,
  getSubCategoriesByParent,
  initDB,
  reorderCategories,
  restoreCategory,
  setSetting,
  updateCategory,
} from '@/lib/db'

type CategoryType = 'income' | 'expense'

const TYPE_LABELS: Record<CategoryType, { title: string; type: number }> = {
  income: { title: 'Kategori pendapatan', type: 0 },
  expense: { title: 'Kategori pengeluaran', type: 1 },
}

type DeletedEntry = { id: number; name: string }

/** Matches a leading emoji (including ZWJ sequences and skin-tone modifiers). */
const LEADING_EMOJI_RE =
  /^([\p{Extended_Pictographic}\u200D\uFE0F\p{Emoji_Modifier}\u20E3]+)\s*/u

/** Keep the original leading emoji when the user renames a category. */
function preserveEmoji(original: string, next: string): string {
  const match = original.match(LEADING_EMOJI_RE)
  if (!match) return next
  if (LEADING_EMOJI_RE.test(next)) return next
  return `${match[1]} ${next}`
}

/** Compare category names ignoring the leading emoji, whitespace and case. */
function normalizeName(name: string): string {
  return name.replace(LEADING_EMOJI_RE, '').trim().toLowerCase()
}

export function CategoryList({ categoryType }: { categoryType: CategoryType }) {
  const router = useRouter()
  const { t } = useTranslation()
  const title = categoryType === 'income' ? t.settings.incomeCategory : t.settings.expenseCategory
  const type = categoryType === 'income' ? 0 : 1
  const [categories, setCategories] = useState<Category[]>([])
  const [subCategoryMap, setSubCategoryMap] = useState<Record<string, Category[]>>({})
  const [subCategoryEnabled, setSubCategoryEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formName, setFormName] = useState('')
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [openParentUid, setOpenParentUid] = useState<string | null>(null)
  const [lastDeleted, setLastDeleted] = useState<DeletedEntry[]>([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const touchDragIndex = useRef<number | null>(null)
  const loadData = useCallback(async () => {
    await initDB()
    const [cats, setting] = await Promise.all([
      getMainCategoriesByType(type),
      getSettingByKey('use_sub_category'),
    ])
    setCategories(cats)
    const enabled = setting?.ZDATA === '1'
    setSubCategoryEnabled(enabled)

    const subs: Record<string, Category[]> = {}
    for (const cat of cats) {
      subs[cat.uid] = await getSubCategoriesByParent(cat.uid)
    }
    setSubCategoryMap(subs)
    setLoading(false)
  }, [type])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openParent = openParentUid
    ? categories.find((c) => c.uid === openParentUid) ?? null
    : null

  const handleBack = () => router.back()

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const openAdd = () => {
    setFormMode('add')
    setEditingId(null)
    setFormName('')
    setError(null)
  }

  const openEdit = (cat: Category) => {
    setFormMode('edit')
    setEditingId(cat.id!)
    setFormName(cat.NAME)
    setError(null)
  }

  const closeForm = () => {
    setFormMode(null)
    setEditingId(null)
    setFormName('')
    setError(null)
  }

  const handleSave = async () => {
    const trimmed = formName.trim()
    if (!trimmed) {
      setError('Nama kategori tidak boleh kosong')
      return
    }
    const duplicate = categories.some(
      (c) => c.id !== editingId && normalizeName(c.NAME) === normalizeName(trimmed),
    )
    if (duplicate) {
      setError('Nama kategori sudah digunakan')
      return
    }

    try {
      if (formMode === 'add') {
        const maxOrder = await getMaxOrderSeq(type, 0)
        await createCategory({
          uid: `cat_${Date.now()}`,
          C_IS_DEL: 0,
          C_UTIME: Date.now(),
          NAME: trimmed,
          ORDERSEQ: maxOrder + 1,
          TYPE: type,
          STATUS: 0,
          pUid: null,
          IS_DEFAULT: 0,
          isSynced: 0,
          syncTime: 0,
          syncVersion: 1,
        })
      } else if (editingId !== null) {
        await updateCategory(editingId, {
          NAME: trimmed,
          C_UTIME: Date.now(),
        })
      }
      closeForm()
      await loadData()
    } catch {
      setError('Gagal menyimpan kategori. Coba lagi.')
    }
  }

  const handleDelete = async () => {
    const entries: DeletedEntry[] = []
    for (const id of Array.from(selectedIds)) {
      const cat = categories.find((c) => c.id === id)
      if (cat) entries.push({ id, name: cat.NAME })
      await deleteCategory(id)
    }
    setSelectedIds(new Set())
    setConfirmDelete(false)
    setLastDeleted(entries)
    await loadData()
  }

  const handleRestore = async () => {
    for (const entry of lastDeleted) {
      await restoreCategory(entry.id)
    }
    setLastDeleted([])
    await loadData()
  }

  const applySubToggle = async (enable: boolean) => {
    await setSetting('use_sub_category', enable ? '1' : '0')
    setSubCategoryEnabled(enable)
    await loadData()
  }

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= categories.length) return
    const next = [...categories]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setCategories(next)
    await reorderCategories(next.map((c) => c.id!))
    await loadData()
  }

  const handleDrop = async (fromIndex: number, targetIndex: number) => {
    if (
      fromIndex === targetIndex ||
      fromIndex < 0 ||
      targetIndex < 0 ||
      fromIndex >= categories.length ||
      targetIndex >= categories.length
    ) {
      setDragIndex(null)
      setDragOverIndex(null)
      return
    }
    const next = [...categories]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(targetIndex, 0, moved)
    setDragIndex(null)
    setDragOverIndex(null)
    setCategories(next)
    await reorderCategories(next.map((c) => c.id!))
    await loadData()
  }
  const selectedCount = selectedIds.size

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={title}
        onBack={handleBack}
        rightAction={
          <Button
            variant="default"
            size="icon"
            aria-label="Tambah kategori"
            data-testid="add-category"
            className="size-10 shrink-0 rounded-full shadow-sm transition-all active:scale-95"
            onClick={openAdd}
          >
            <Plus className="size-5" />
          </Button>
        }
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-border/60 bg-card p-3.5 shadow-sm">
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">{t.settings.subCategoryFunction}</span>
            <span className="block text-xs text-muted-foreground" data-testid="sub-toggle-state">
              {subCategoryEnabled ? t.common.active : t.common.inactive}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={subCategoryEnabled}
            aria-label="Fungsi sub kategori"
            data-testid="sub-toggle"
            onClick={() => applySubToggle(!subCategoryEnabled)}
            className={cn(
              'relative h-6 w-11 shrink-0 rounded-full transition-colors',
              subCategoryEnabled ? 'bg-primary' : 'bg-muted-foreground/30',
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 size-5 rounded-full bg-white shadow transition-all',
                subCategoryEnabled ? 'left-[1.375rem]' : 'left-0.5',
              )}
            />
          </button>
        </div>

        {lastDeleted.length > 0 && (
          <div
            role="status"
            className="mb-3 flex items-center justify-between gap-2 rounded-lg border bg-secondary/50 p-3"
          >
            <span className="text-sm text-muted-foreground">
              {lastDeleted.length} kategori dihapus
            </span>
            <Button variant="outline" size="sm" onClick={handleRestore}>
              <RotateCcw className="size-3.5" />
              Pulihkan
            </Button>
          </div>
        )}

        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Memuat…</p>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex size-16 items-center justify-center rounded-full bg-secondary/40">
              <AlertCircle className="size-8 text-muted-foreground" />
            </div>
            <h2 className="text-base font-semibold">Belum ada kategori</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambah kategori pertama Anda dengan tombol di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[12px] border border-border/60 bg-card divide-y divide-border/50 shadow-sm">
            {categories.map((cat, index) => {
              const subs = subCategoryMap[cat.uid] || []
              const isSelected = selectedIds.has(cat.id!)
              const emojiMatch = cat.NAME.match(LEADING_EMOJI_RE)
              const emoji = emojiMatch ? emojiMatch[1] : null
              const displayName = emoji ? cat.NAME.slice(emojiMatch![0].length).trim() : cat.NAME
              return (
                <div
                  key={cat.uid}
                  data-testid={`category-row-${cat.NAME}`}
                  data-category-index={index}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(index)
                    e.dataTransfer.setData('text/plain', String(index))
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragEnd={() => {
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dragOverIndex !== index) {
                      setDragOverIndex(index)
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === index) {
                      setDragOverIndex(null)
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const fromIdx = dragIndex ?? Number(e.dataTransfer.getData('text/plain'))
                    if (!isNaN(fromIdx)) {
                      void handleDrop(fromIdx, index)
                    }
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  className={cn(
                    'flex items-center gap-2.5 px-3.5 py-3 transition-colors',
                    dragIndex === index && 'opacity-40 scale-[0.99] bg-primary/5',
                    dragOverIndex === index &&
                      dragIndex !== index &&
                      'ring-2 ring-inset ring-primary/40 bg-primary/5',
                    isSelected
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-secondary/60',
                  )}
                >
                  {/* Baris kategori */}
                  {/*
                    Baris tetap berguna walau fungsi sub kategori dimatikan:
                    saklar hidup → membuka pengelola sub-kategori,
                    saklar mati  → membuka pengubahan kategori (perilaku aplikasi asli).
                    aria-label selalu ada supaya baris tetap terbaca pembaca layar.
                  */}
                  <button
                    type="button"
                    onClick={() => {
                      if (subCategoryEnabled) {
                        setSelectedIds(new Set())
                        setOpenParentUid(cat.uid)
                      } else {
                        openEdit(cat)
                      }
                    }}
                    className="flex min-w-0 flex-1 flex-col items-start text-left"
                    aria-label={
                      subCategoryEnabled
                        ? `Kelola sub kategori ${cat.NAME}`
                        : `Ubah kategori ${cat.NAME}`
                    }
                  >
                    <span className="flex w-full items-center gap-2.5">
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted/70 text-base font-semibold text-muted-foreground"
                        aria-hidden="true"
                      >
                        {emoji ?? displayName.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{displayName}</span>
                      {/* Jumlah sub hanya bermakna saat fungsi sub kategori menyala. */}
                      {subCategoryEnabled && subs.length > 0 && (
                        <span
                          className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums"
                          data-testid={`sub-count-${cat.NAME}`}
                        >
                          {subs.length} sub
                        </span>
                      )}
                      {cat.IS_DEFAULT === 1 && (
                        <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t.common.default}
                        </span>
                      )}
                    </span>
                    {subCategoryEnabled && subs.length > 0 && (
                      <span className="mt-0.5 w-full truncate text-xs text-muted-foreground">
                        {subs.map((s) => s.NAME).join(', ')}
                      </span>
                    )}
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Naikkan ${cat.NAME}`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="sr-only"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Ubah kategori ${cat.NAME}`}
                      onClick={() => openEdit(cat)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Hapus ${cat.NAME}`}
                      onClick={() => {
                        setSelectedIds(new Set([cat.id!]))
                        setConfirmDelete(true)
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Turunkan ${cat.NAME}`}
                      disabled={index === categories.length - 1}
                      onClick={() => move(index, 1)}
                      className="sr-only"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <span
                      data-testid="drag-handle"
                      onDragStart={(e) => {
                        e.stopPropagation()
                        setDragIndex(index)
                        e.dataTransfer.setData('text/plain', String(index))
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragEnd={() => {
                        setDragIndex(null)
                        setDragOverIndex(null)
                      }}
                      onTouchStart={() => {
                        touchDragIndex.current = index
                        setDragIndex(index)
                      }}
                      onTouchMove={(e) => {
                        if (touchDragIndex.current === null) return
                        const touch = e.touches[0]
                        const target = document.elementFromPoint(touch.clientX, touch.clientY)
                        const row = target?.closest('[data-category-index]')
                        if (row) {
                          const targetIdx = Number(row.getAttribute('data-category-index'))
                          if (!isNaN(targetIdx) && targetIdx !== dragOverIndex) {
                            setDragOverIndex(targetIdx)
                          }
                        }
                      }}
                      onTouchEnd={() => {
                        if (
                          touchDragIndex.current !== null &&
                          dragOverIndex !== null &&
                          touchDragIndex.current !== dragOverIndex
                        ) {
                          void handleDrop(touchDragIndex.current, dragOverIndex)
                        }
                        touchDragIndex.current = null
                        setDragIndex(null)
                        setDragOverIndex(null)
                      }}
                      className="cursor-grab p-1.5 text-muted-foreground hover:text-foreground active:cursor-grabbing touch-none select-none"
                      aria-hidden="true"
                    >
                      <GripVertical className="size-4" />
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Drawer
        open={Boolean(formMode)}
        swipeDirection="down"
        showSwipeHandle
        onOpenChange={(open) => {
          if (!open) closeForm()
        }}
      >
        <DrawerContent className="mx-auto max-w-md">
          <DrawerHeader className="flex flex-row items-center justify-between text-left">
            <DrawerTitle id="category-form-title">
              {formMode === 'add' ? 'Tambah kategori' : 'Edit kategori'}
            </DrawerTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Tutup"
              onClick={closeForm}
              className="rounded-xl text-muted-foreground"
            >
              <span aria-hidden="true">✕</span>
            </Button>
          </DrawerHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSave()
            }}
            className="space-y-3 px-4 pb-5"
          >
            <div className="flex items-end gap-3">
              <button
                type="button"
                aria-label="Ubah emoji kategori"
                onClick={() => setEmojiPickerOpen((v) => !v)}
                className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-input bg-muted/50 text-2xl transition-all hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {formName.match(LEADING_EMOJI_RE)?.[1] ?? '💼'}
              </button>
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="category-name-input"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Nama kategori
                </label>
                <input
                  id="category-name-input"
                  type="text"
                  value={formName}
                  autoFocus
                  onChange={(e) => setFormName(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'category-form-error' : undefined}
                  className="h-12 w-full rounded-[12px] border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/60 transition-all focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                  placeholder="Mis. Gaji, Makanan, Transport"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Pertahankan atau ubah ikon emoji untuk kategori ini.
            </p>
            {emojiPickerOpen && (
              <div className="flex items-center justify-between gap-1.5 rounded-xl border border-border/60 bg-muted/40 p-2">
                {['💼', '💻', '📈', '🎁', '💰', '🏦', '🛒', '🍔'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      const clean = formName.replace(LEADING_EMOJI_RE, '').trim()
                      setFormName(clean ? `${em} ${clean}` : `${em} `)
                      setEmojiPickerOpen(false)
                    }}
                    className="flex size-9 items-center justify-center rounded-lg text-lg transition-colors hover:bg-background"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <div
                id="category-form-error"
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={closeForm}>
                Batal
              </Button>
              <Button type="submit" className="h-11 rounded-xl" aria-label="Simpan kategori">
                <Check className="size-4" />
                Menyimpan
              </Button>
            </div>
          </form>
        </DrawerContent>
      </Drawer>

      <ConfirmDialog
        open={confirmDelete}
        variant="stitch"
        icon="trash"
        title={t.settings.deleteCategoryTitle}
        description={
          selectedCount === 1
            ? t.settings.deleteCategorySingleDesc.replace(
                '{name}',
                categories.find((c) => selectedIds.has(c.id!))?.NAME ?? '',
              )
            : t.settings.deleteCategoryMultiDesc.replace('{count}', String(selectedCount))
        }
        cancelLabel={t.settings.cancel}
        confirmLabel={t.settings.delete}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      {openParent && (
        <SubCategoryManager
          parent={openParent}
          parentType={type}
          onClose={() => setOpenParentUid(null)}
          onChanged={loadData}
        />
      )}
    </div>
  )
}
