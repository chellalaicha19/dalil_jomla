const nf = new Intl.NumberFormat('en-US')

export function fmtNumber(n: number): string {
  return nf.format(n)
}

export function timeAgoAr(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 1) return 'اليوم'
  if (days === 1) return 'منذ يوم'
  if (days === 2) return 'منذ يومين'
  if (days <= 10) return `منذ ${days} أيام`
  if (days < 30) return `منذ ${days} يومًا`

  const months = Math.floor(days / 30)
  if (months === 1) return 'منذ شهر'
  if (months === 2) return 'منذ شهرين'
  if (months <= 10) return `منذ ${months} أشهر`
  if (months < 12) return `منذ ${months} شهرًا`

  const years = Math.floor(days / 365)
  if (years === 1) return 'منذ سنة'
  if (years === 2) return 'منذ سنتين'
  return `منذ ${years} سنوات`
}

export function fmtDate(iso: string): string {
  const d = new Date(iso)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()}`
}

export function daysLeft(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}