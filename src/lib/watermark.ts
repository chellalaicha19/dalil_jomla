/** Phone (editable by the user) + a short fixed code from the account id. */
export function watermarkText(
  phone: string | null | undefined,
  userId: string | undefined,
): string {
  const code = userId ? userId.slice(0, 6).toUpperCase() : ''
  return [phone, code].filter(Boolean).join(' - ') || 'دليل جملة'
}