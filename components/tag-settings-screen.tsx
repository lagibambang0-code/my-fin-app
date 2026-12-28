'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronLeft, ChevronUp, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useTranslation } from '@/components/language-provider'
import { cn } from '@/lib/utils'
import {
  type Tag,
  createTag,
  getTags,
  initDB,
  reorderTags,
  softDeleteTag,
  updateTag,
} from '@/lib/db'

/**
 * "Kelola tag" — CRUD + urutan untuk tabel TAG (dipakai form transaksi lewat
 * TX_TAG). Tidak ada halaman ini di PRD-07 §2.1; ditambahkan sebagai pelengkap
 * modul Tag karena PRD-11 menyebut TX_TAG sebagai tabel terkait transaksi.
 */
export function TagSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [tags, setTags] = useState<Tag[]>([])
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [renamingUid, setRenamingUid] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [pendingDelete, setPendingDelete] = useState<Tag | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const touchDragIndex = useRef<number | null>(null)
  const load = useCallback(async () => {
    await initDB()
    setTags(await getTags())
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const duplicate = (value: string, exceptUid?: string) =>
    tags.some(
      (tag) => tag.uid !== exceptUid && tag.name.trim().toLowerCase() === value.trim().toLowerCase(),
    )

  const add = async () => {
    const value = name.trim()
    if (!value) return
    if (duplicate(value)) {
      setError(`Tag "${value}" sudah ada.`)
      return
    }
    setError(null)
    await createTag(value)
    setName('')
    await load()
  }

  const rename = async (tag: Tag) => {
    const value = renameValue.trim()
    if (!value) return
    if (duplicate(value, tag.uid)) {
      setError(`Tag "${value}" sudah ada.`)
      return
    }
    setError(null)
    await updateTag(tag.uid, value)
    setRenamingUid(null)
    await load()
  }

  const move = async (index: number, delta: number) => {
    const next = [...tags]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setTags(next)
    await reorderTags(next.map((tag) => tag.uid))
    await load()
  }

  const handleDrop = async (fromIndex: number, targetIndex: number) => {
    if (
      fromIndex === targetIndex ||
      fromIndex < 0 ||
      targetIndex < 0 ||
      fromIndex >= tags.length ||
      targetIndex >= tags.length
    ) {
      setDragIndex(null)
      setDragOverIndex(null)
      return
    }
    const next = [...tags]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(targetIndex, 0, moved)
    setDragIndex(null)
    setDragOverIndex(null)
    setTags(next)
    await reorderTags(next.map((tag) => tag.uid))
    await load()
  }
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.tag.title}
        onBack={() => router.back()}
        backTestId="tag-back"
      />

      <div className="flex flex-1 flex-col gap-6 px-5 py-6 md:px-10" data-testid="tag-list">
        <div className="flex items-center gap-2.5">
          <input
            id="tag-new-input"
            type="text"
            data-testid="tag-new-input"
            value={name}
            placeholder={t.tag.placeholder}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void add()
            }}
            className="h-12 min-w-0 flex-1 rounded-[12px] border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/60 transition-all focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          />
          <Button
            type="button"
            aria-label="Tambah tag"
            data-testid="tag-add"
            disabled={name.trim() === ''}
            onClick={() => void add()}
            className="h-12 shrink-0 rounded-[12px] px-5 font-bold shadow-sm transition-all active:scale-95"
          >
            <Plus className="size-4" />
            {t.common.add}
          </Button>
        </div>

        {error && (
          <p
            role="alert"
            data-testid="tag-error"
            className="rounded-[12px] border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {loaded && tags.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground" data-testid="tag-empty">
            {t.common.noData}
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {tags.map((tag, index) => (
              <div
                key={tag.uid}
                data-testid={`tag-row-${tag.uid}`}
                data-tag-index={index}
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
                  'flex items-center gap-1 rounded-[12px] border border-border/60 bg-card px-4 py-3.5 shadow-sm transition-all',
                  renamingUid === tag.uid &&
                    'border-primary/50 px-3.5 py-2.5 shadow-sm',
                  dragIndex === index && 'opacity-40 scale-[0.98] border-dashed border-primary',
                  dragOverIndex === index &&
                    dragIndex !== index &&
                    'border-primary ring-2 ring-primary/30 bg-primary/5',
                )}
              >
                {renamingUid === tag.uid ? (
                  <div className="flex flex-1 items-center gap-2.5">
                    <input
                      ref={(el) => {
                        if (el) {
                          el.focus()
                          const len = el.value.length
                          el.setSelectionRange(len, len)
                        }
                      }}
                      autoFocus
                      type="text"
                      data-testid={`tag-rename-input-${tag.uid}`}
                      value={renameValue}
                      onChange={(e) => {
                        setRenameValue(e.target.value)
                        setError(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void rename(tag)
                      }}
                      className="h-10 min-w-0 flex-1 rounded-[12px] border border-primary bg-background px-3.5 text-sm font-medium text-foreground ring-2 ring-primary/25 focus-visible:outline-none dark:bg-[#121214]"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="h-10 shrink-0 rounded-[12px] px-4 font-bold"
                      data-testid={`tag-rename-save-${tag.uid}`}
                      onClick={() => void rename(tag)}
                    >
                      Simpan
                    </Button>
                  </div>
                ) : (
                  <>
                    <span
                      data-testid={`tag-name-${tag.uid}`}
                      className="min-w-0 flex-1 truncate text-base font-medium text-foreground"
                    >
                      {tag.name}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Naikkan"
                      data-testid={`tag-up-${tag.uid}`}
                      disabled={index === 0}
                      onClick={() => void move(index, -1)}
                      className="sr-only"
                    >
                      <ChevronUp className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Turunkan"
                      data-testid={`tag-down-${tag.uid}`}
                      disabled={index === tags.length - 1}
                      onClick={() => void move(index, 1)}
                      className="sr-only"
                    >
                      <ChevronDown className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground active:scale-95"
                      aria-label="Ubah nama tag"
                      data-testid={`tag-edit-${tag.uid}`}
                      onClick={() => {
                        setRenamingUid(tag.uid)
                        setRenameValue(tag.name)
                        setError(null)
                      }}
                    >
                      <Pencil className="size-4.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 shrink-0 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive active:scale-95"
                      aria-label="Hapus tag"
                      data-testid={`tag-delete-${tag.uid}`}
                      onClick={() => setPendingDelete(tag)}
                    >
                      <Trash2 className="size-4.5" />
                    </Button>
                    <span
                      draggable
                      data-testid={`tag-drag-${tag.uid}`}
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
                        const row = target?.closest('[data-tag-index]')
                        if (row) {
                          const targetIdx = Number(row.getAttribute('data-tag-index'))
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
                      className="flex size-10 shrink-0 cursor-grab items-center justify-center rounded-full text-muted-foreground/50 transition-colors hover:text-muted-foreground active:cursor-grabbing touch-none select-none"
                      aria-hidden="true"
                    >
                      <GripVertical className="size-5" />
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        variant="stitch"
        icon="trash"
        title={t.tag.deleteConfirmTitle}
        description={t.tag.deleteConfirmDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.refuse}
        onConfirm={async () => {
          const tag = pendingDelete
          setPendingDelete(null)
          if (tag) await softDeleteTag(tag.uid)
          await load()
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
