export type SocialKind = 'facebook' | 'instagram'

export const isHttpUrl = (v: string | null | undefined): v is string =>
  !!v && /^https?:\/\//i.test(v)

export const isEmail = (v: string): boolean => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)

/**
 * Accepts a full link, "@handle", "handle" or "facebook.com/page".
 * ok=false means the text is not usable; value=null with ok=true means empty.
 */
export function parseSocial(
  kind: SocialKind,
  raw: string,
): { ok: boolean; value: string | null } {
  const v = raw.trim()
  if (!v) return { ok: true, value: null }
  if (/^https?:\/\//i.test(v)) return { ok: v.length <= 300, value: v }
  const host = kind === 'facebook' ? 'www.facebook.com' : 'www.instagram.com'
  const cleaned = v
    .replace(/^@/, '')
    .replace(/^(www\.)?(facebook|instagram)\.com\//i, '')
  if (!/^[\w.\-/]+$/.test(cleaned)) return { ok: false, value: null }
  return { ok: true, value: `https://${host}/${cleaned}` }
}