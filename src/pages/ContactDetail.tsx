import {
  BadgeCheck,
  Building2,
  Camera,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  Store,
  User,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import BackLink from '../components/BackLink'
import ProtectedContent from '../components/ProtectedContent'
import { useWilayas } from '../hooks/useWilayas'
import { formatPhone, getContact } from '../lib/contacts'
import { fmtDate } from '../lib/format'
import { isEmail, isHttpUrl } from '../lib/social'
import { watermarkText } from '../lib/watermark'
import type { Contact } from '../types/contact'

// Set to true only if the "notes" field is meant to be read by wholesalers.

const isMobile = (p: string) => /^0[567]\d{8}$/.test(p)

function mapsLink(c: Contact): string | null {
  if (c.maps_url && /^https?:\/\//i.test(c.maps_url)) return c.maps_url
  if (c.latitude !== null && c.longitude !== null) {
    return `https://www.google.com/maps?q=${c.latitude},${c.longitude}`
  }
  if (c.address) {
    const q = [c.address, c.commune, c.wilaya].filter(Boolean).join(' ')
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
  }
  return null
}

function InfoCell(props: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-surface p-3">
      <span className="mt-0.5 text-navy/50">{props.icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-navy/60">{props.label}</p>
        <p className="text-sm font-bold text-navy">{props.children}</p>
      </div>
    </div>
  )
}

function ContactButtons(props: { phone: string }) {
  const { phone } = props
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href={`tel:${phone}`}
        className="flex min-w-36 flex-1 items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-bold text-white"
      >
        <Phone className="size-4" />
        اتصال مباشر
      </a>
      {isMobile(phone) && (
        <a
          href={`https://wa.me/213${phone.slice(1)}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-w-36 flex-1 items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white"
        >
          <MessageCircle className="size-4" />
          تواصل عبر واتساب
        </a>
      )}
    </div>
  )
}

export default function ContactDetail() {
  const { id = '' } = useParams()
  const { profile, session } = useAuth()
  const wilayas = useWilayas()
  const [contact, setContact] = useState<Contact | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getContact(id)
      .then((c) => {
        if (cancelled) return
        setContact(c)
        setError('')
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل بيانات المحل.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const c = contact
  const code = c ? wilayas.find((w) => w.name_ar === c.wilaya)?.code : undefined
  const mapUrl = c ? mapsLink(c) : null
  const email = c && c.email && isEmail(c.email) ? c.email : null
  const facebook = c && isHttpUrl(c.facebook_url) ? c.facebook_url : null
  const instagram = c && isHttpUrl(c.instagram_url) ? c.instagram_url : null

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <BackLink to="/my" label="رجوع إلى قائمة المحلات" />

      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {!loading && !error && !c && (
        <div className="space-y-3 rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-navy/70">
            هذا المحل غير متاح. قد يكون اشتراكك منتهياً أو أن الرابط غير صحيح.
          </p>
          <Link
            to="/my"
            className="inline-block rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white"
          >
            العودة إلى حقائبي
          </Link>
        </div>
      )}

      {c && (
        <ProtectedContent watermark={watermarkText(profile?.phone, session?.user.id)}>
          <div className="space-y-4">
            <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy text-white">
                  <Store className="size-7" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <h1 className="wrap-break-word text-2xl font-bold leading-snug text-navy">
                    {c.shop_name}
                  </h1>
                  {c.last_verified_at && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-brand">
                      <BadgeCheck className="size-4" />
                      آخر تحقق: <bdi>{fmtDate(c.last_verified_at)}</bdi>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoCell icon={<Building2 className="size-5" />} label="الولاية والبلدية">
                  {c.wilaya}
                  {code !== undefined && (
                    <>
                      {' '}
                      (<bdi>{code}</bdi>)
                    </>
                  )}
                  {c.commune ? ` - ${c.commune}` : ''}
                </InfoCell>
                {c.owner_name && (
                  <InfoCell icon={<User className="size-5" />} label="المسؤول / المسير">
                    {c.owner_name}
                  </InfoCell>
                )}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                <Phone className="size-5" />
                التواصل المباشر
              </h2>
              <p className="text-2xl font-bold text-navy">
                <bdi dir="ltr">{formatPhone(c.phone)}</bdi>
              </p>
              <ContactButtons phone={c.phone} />

              {c.phone2 && (
                <div className="space-y-3 border-t border-navy/10 pt-3">
                  <p className="text-sm text-navy/60">رقم آخر</p>
                  <p className="text-xl font-bold text-navy">
                    <bdi dir="ltr">{formatPhone(c.phone2)}</bdi>
                  </p>
                  <ContactButtons phone={c.phone2} />
                </div>
              )}

              {email && (
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2 rounded-xl bg-soft px-4 py-3 text-sm font-bold text-navy"
                >
                  <Mail className="size-4 shrink-0" />
                  <bdi dir="ltr" className="min-w-0 break-all">
                    {email}
                  </bdi>
                </a>
              )}
            </section>

            {(c.address || mapUrl) && (
              <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                  <MapPin className="size-5" />
                  العنوان والخريطة
                </h2>
                {c.address && (
                  <p className="text-sm leading-relaxed text-navy/80">{c.address}</p>
                )}
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-soft py-3 text-sm font-bold text-navy"
                  >
                    <ExternalLink className="size-4" />
                    فتح في خرائط جوجل
                  </a>
                )}
              </section>
            )}

            {c.description && (
              <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                  <Store className="size-5" />
                  نبذة عن نشاط المحل
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-navy/80">
                  {c.description}
                </p>
              </section>
            )}

            {(facebook || instagram) && (
              <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                  <Share2 className="size-5" />
                  روابط التواصل الاجتماعي
                </h2>
                <div className="flex flex-wrap gap-3">
                  {facebook && (
                    <a
                      href={facebook}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex min-w-36 flex-1 items-center justify-center gap-2 rounded-xl bg-soft py-3 text-sm font-bold text-navy"
                    >
                      <Globe className="size-4" />
                      صفحة فيسبوك
                    </a>
                  )}
                  {instagram && (
                    <a
                      href={instagram}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex min-w-36 flex-1 items-center justify-center gap-2 rounded-xl bg-soft py-3 text-sm font-bold text-navy"
                    >
                      <Camera className="size-4" />
                      حساب إنستغرام
                    </a>
                  )}
                </div>
              </section>
            )}
          </div>
        </ProtectedContent>
      )}
    </div>
  )
}