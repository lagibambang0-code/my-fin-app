'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CornerUpRight,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'
import {
  type Category,
  createCategory,
  deleteCategory,
  getMaxOrderSeq,
  getSubCategoriesByParent,
  promoteSubToMain,
  reorderCategories,
  updateCategory,
} from '@/lib/db'

type SubCategoryManagerProps = {
  parent: Category
  parentType: number
  onClose: () => void
  onChanged: () => void
}

export function SubCategoryManager({
  parent,
  parentType,
  onClose,
  onChanged,
}: SubCategoryManagerProps) {
  const { t } = useTranslation()
  const [subs, setSubs] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [deletingSub, setDeletingSub] = useState<Category | null>(null)
  const [promoteTarget, setPromoteTarget] = useState<Category | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const touchDragIndex = useRef<number | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const list = await getSubCategoriesByParent(parent.uid)
    setSubs(list)
    setLoading(false)
  }, [parent.uid])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) {
      setError('Nama sub kategori tidak boleh kosong')
      return
    }
    const duplicate = subs.some((s) => s.NAME.toLowerCase() === trimmed.toLowerCase())
    if (duplicate) {
      setError('Nama sub kategori sudah digunakan')
      return
    }
    try {
      const maxSeq = await getMaxOrderSeq(parentType, 2, parent.uid)
      await createCategory({
        NAME: trimmed,
        TYPE: parentType,
        pUid: parent.uid,
        ORDERSEQ: maxSeq + 1,
        STATUS: 2,
        C_IS_DEL: 0,
        C_UTIME: Date.now(),
        uid: crypto.randomUUID(),
        IS_DEFAULT: 0,
        isSynced: 0,
        syncTime: 0,
        syncVersion: 0,
      })
      setNewName('')
      setError(null)
      await loadData()
      onChanged()
    } catch {
      setError('Gagal menambah sub kategori. Coba lagi.')
    }
  }

  const startEdit = (sub: Category) => {
    setEditingId(sub.id!)
    setEditName(sub.NAME)
    setError(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
    setError(null)
  }

  const handleSaveEdit = async (sub: Category) => {
    const trimmed = editName.trim()
    if (!trimmed) {
      setError('Nama sub kategori tidak boleh kosong')
      return
    }
    const duplicate = subs.some(
      (s) => s.id !== sub.id && s.NAME.toLowerCase() === trimmed.toLowerCase(),
    )
    if (duplicate) {
      setError('Nama sub kategori sudah digunakan')
      return
    }
    try {
      await updateCategory(sub.id!, { NAME: trimmed, C_UTIME: Date.now() })
      setEditingId(null)
      setEditName('')
      setError(null)
      await loadData()
      onChanged()
    } catch {
      setError('Gagal menyimpan sub kategori. Coba lagi.')
    }
  }

  const handleDelete = async () => {
    if (!deletingSub?.id) return
    await deleteCategory(deletingSub.id)
    setDeletingSub(null)
    await loadData()
    onChanged()
  }

  const handlePromote = async () => {
    if (!promoteTarget?.id) return
    await promoteSubToMain(promoteTarget.id, parentType)
    setPromoteTarget(null)
    await loadData()
    onChanged()
  }

  const handleDrop = async (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return
    const next = [...subs]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    setSubs(next)
    await reorderCategories(next.map((s) => s.id!))
    await loadData()
    onChanged()
  }

  return (
    <>
      <Drawer
        open
        swipeDirection="down"
        showSwipeHandle
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <DrawerContent
          data-testid="sub-category-manager"
          className="mx-auto max-w-md border-border/50 bg-card dark:border-[#2a2a2e] dark:bg-[#18181b]"
        >
          <DrawerHeader className="flex flex-row items-center justify-between border-b border-border/40 px-5 pb-3 text-left dark:border-[#2a2a2e]">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground dark:text-[#a1a1aa]">
                {t.settings.subCategoryTitle}
              </p>
              <DrawerTitle className="truncate text-lg font-bold tracking-tight">
                {parent.NAME}
              </DrawerTitle>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.settings.cancel}
              onClick={onClose}
              className="rounded-xl text-muted-foreground"
            >
              <X className="size-4" />
            </Button>
          </DrawerHeader>

          <div className="max-h-[70dvh] space-y-4 overflow-y-auto px-5 py-4">
            <form onSubmit={handleAdd} className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value)
                  if (error) setError(null)
                }}
                placeholder={t.settings.addSubCategoryPlaceholder}
                aria-label={t.settings.addSubCategoryPlaceholder}
                className="h-12 min-w-0 flex-1 rounded-[12px] border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/60 transition-all focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              />
              <button
                type="submit"
                aria-label={t.settings.addSubCategoryBtn}
                className="flex h-12 shrink-0 items-center gap-1.5 rounded-[12px] bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 active:scale-95"
              >
                <Plus className="size-4" />
                <span>{t.settings.addSubCategoryBtn}</span>
              </button>
            </form>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] border border-destructive/30 bg-destructive/10 p-3 text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Memuat…</p>
            ) : subs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-muted/60 dark:bg-[#2a2a2e]/60">
                  <AlertCircle className="size-7 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold">{t.settings.emptySubCategoryTitle}</h3>
                <p className="mt-1 text-sm text-muted-foreground dark:text-[#a1a1aa]">
                  {t.settings.emptySubCategoryDesc.replace('{name}', parent.NAME)}
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm divide-y divide-border/40">
                {subs.map((sub, index) => {
                  const isEditing = editingId === sub.id
                  const isDragging = dragIndex === index
                  const isDragOver = dragOverIndex === index && dragIndex !== index
                  return (
                    <div
                      key={sub.uid}
                      data-testid={`sub-row-${sub.NAME}`}
                      data-sub-index={index}
                      draggable={!isEditing}
                      onDragStart={(e) => {
                        setDragIndex(index)
                        e.dataTransfer.setData('text/plain', String(index))
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverIndex !== index) setDragOverIndex(index)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragIndex !== null) void handleDrop(dragIndex, index)
                        setDragIndex(null)
                        setDragOverIndex(null)
                      }}
                      onDragEnd={() => {
                        setDragIndex(null)
                        setDragOverIndex(null)
                      }}
                      className={cn(
                        'flex items-center gap-2 px-3.5 py-2.5 transition-colors',
                        isDragging && 'opacity-50',
                        isDragOver && 'bg-primary/10',
                      )}
                    >
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            autoFocus
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleSaveEdit(sub)
                              if (e.key === 'Escape') cancelEdit()
                            }}
                            className="h-10 min-w-0 flex-1 rounded-[12px] border border-primary bg-background px-3.5 text-sm font-medium text-foreground ring-2 ring-primary/25 focus-visible:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Simpan"
                            onClick={() => void handleSaveEdit(sub)}
                            className="flex size-10 items-center justify-center rounded-[12px] bg-primary text-primary-foreground transition-colors hover:bg-primary/90 active:scale-95"
                          >
                            <Check className="size-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={t.settings.cancel}
                            onClick={cancelEdit}
                            className="flex size-10 items-center justify-center rounded-[12px] text-muted-foreground transition-colors hover:bg-muted active:scale-95"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {sub.NAME}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Jadikan ${sub.NAME} kategori utama`}
                              onClick={() => setPromoteTarget(sub)}
                              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:text-[#a1a1aa] dark:hover:bg-[#27272a] dark:hover:text-white"
                            >
                              <CornerUpRight className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${sub.NAME}`}
                              onClick={() => startEdit(sub)}
                              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:text-[#a1a1aa] dark:hover:bg-[#27272a] dark:hover:text-white"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus ${sub.NAME}`}
                              onClick={() => setDeletingSub(sub)}
                              className="flex size-9 items-center justify-center rounded-lg text-destructive transition-colors hover:bg-destructive/10 dark:text-[#fb7185] dark:hover:bg-[#e11d48]/15"
                            >
                              <Trash2 className="size-4" />
                            </button>
                            <span
                              onTouchStart={() => {
                                touchDragIndex.current = index
                                setDragIndex(index)
                              }}
                              onTouchMove={(e) => {
                                if (touchDragIndex.current === null) return
                                const touch = e.touches[0]
                                const target = document.elementFromPoint(
                                  touch.clientX,
                                  touch.clientY,
                                )
                                const row = target?.closest('[data-sub-index]')
                                if (row) {
                                  const targetIdx = Number(row.getAttribute('data-sub-index'))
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
                              className="cursor-grab p-1.5 text-muted-foreground hover:text-foreground active:cursor-grabbing touch-none select-none dark:text-[#a1a1aa]"
                              aria-hidden="true"
                            >
                              <GripVertical className="size-4" />
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deletingSub)}
        variant="stitch"
        icon="trash"
        title={t.settings.deleteSubCategoryTitle}
        description={t.settings.deleteSubCategoryDesc.replace(
          '{name}',
          deletingSub?.NAME ?? '',
        )}
        cancelLabel={t.settings.cancel}
        confirmLabel={t.settings.delete}
        onConfirm={handleDelete}
        onCancel={() => setDeletingSub(null)}
      />

      <ConfirmDialog
        open={Boolean(promoteTarget)}
        variant="stitch"
        destructive={false}
        title={t.settings.promoteSubTitle}
        description={t.settings.promoteSubDesc.replace(
          '{name}',
          promoteTarget?.NAME ?? '',
        )}
        cancelLabel={t.settings.cancel}
        confirmLabel={t.settings.promoteSubConfirm}
        onConfirm={handlePromote}
        onCancel={() => setPromoteTarget(null)}
      />
    </>
  )
}
