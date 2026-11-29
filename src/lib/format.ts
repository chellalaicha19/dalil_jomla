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