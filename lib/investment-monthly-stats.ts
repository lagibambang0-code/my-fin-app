import type { InvestmentAsset, InvestmentRecord } from '@/lib/db'

export type MonthlyAssetStats = {
  monthKey: string
  monthlyPnl: number
  avgPnl: number
  pnlCount: number
  recordCount: number
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

/** Mengembalikan kunci bulan saat ini dalam format YYYY-MM. */
export function getCurrentMonthKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/** Mengubah kunci YYYY-MM menjadi label ramah pengguna (mis. "Desember 2026"). */
export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-')
  const mIdx = Number(mStr) - 1
  const monthName = MONTH_NAMES_ID[mIdx] ?? mStr
  return `${monthName} ${yStr}`
}

/**
 * Mengembalikan daftar bulan unik (YYYY-MM) dari records, selalu menyertakan bulan saat ini,
 * diurutkan kronologis terlama ke terbaru.
 */
export function getAvailableMonths(records: Pick<InvestmentRecord, 'date'>[]): string[] {
  const set = new Set<string>()
  set.add(getCurrentMonthKey())
  for (const r of records) {
    if (r.date && r.date.length >= 7) {
      set.add(r.date.slice(0, 7))
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}

/**
 * Menghitung PnL bulanan & rata-rata PnL per record untuk satu aset pada bulan tertentu.
 * - PnL bulan ini = PnL terakhir bulan ini - PnL terakhir bulan sebelumnya (0 jika belum ada).
 * - Rata-rata PnL = PnL bulan ini / jumlah record PnL di bulan ini.
 */
export function computeMonthlyStatsForAsset(
  records: InvestmentRecord[],
  monthKey: string,
): MonthlyAssetStats {
  const sorted = [...records].sort((a, b) =>
    a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
  )

  let lastPnlBeforeMonth = 0
  let lastPnlInMonth: number | null = null
  let pnlCount = 0
  let recordCount = 0

  for (const r of sorted) {
    const recMonth = r.date.slice(0, 7)
    if (recMonth < monthKey) {
      if (r.type === 'pnl') {
        lastPnlBeforeMonth = r.amount
      }
    } else if (recMonth === monthKey) {
      recordCount++
      if (r.type === 'pnl') {
        lastPnlInMonth = r.amount
        pnlCount++
      }
    }
  }

  const monthlyPnl =
    pnlCount > 0 && lastPnlInMonth !== null ? lastPnlInMonth - lastPnlBeforeMonth : 0
  const avgPnl = pnlCount > 0 ? monthlyPnl / pnlCount : 0

  return {
    monthKey,
    monthlyPnl,
    avgPnl,
    pnlCount,
    recordCount,
  }
}

/**
 * Menghitung PnL bulanan & rata-rata PnL gabungan untuk beberapa aset terpilih.
 * Menjumlahkan monthlyPnl dan pnlCount dari masing-masing aset agar PnL kumulatif tidak saling menimpa.
 */
export function computeMergedMonthlyStats(
  activeInvestments: InvestmentAsset[],
  recordsByAsset: Map<string, InvestmentRecord[]>,
  monthKey: string,
): MonthlyAssetStats {
  let totalMonthlyPnl = 0
  let totalPnlCount = 0
  let totalRecordCount = 0

  for (const asset of activeInvestments) {
    const recs = recordsByAsset.get(asset.uid) ?? []
    const stats = computeMonthlyStatsForAsset(recs, monthKey)
    totalMonthlyPnl += stats.monthlyPnl
    totalPnlCount += stats.pnlCount
    totalRecordCount += stats.recordCount
  }

  return {
    monthKey,
    monthlyPnl: totalMonthlyPnl,
    avgPnl: totalPnlCount > 0 ? totalMonthlyPnl / totalPnlCount : 0,
    pnlCount: totalPnlCount,
    recordCount: totalRecordCount,
  }
}
