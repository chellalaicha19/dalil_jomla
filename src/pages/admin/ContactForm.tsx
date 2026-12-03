import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import GeoFilter from '../../components/GeoFilter'
import { addContact, normalizePhone, updateContact } from '../../lib/contacts'
import { getContactNote, saveContactNote } from '../../lib/contactNotes'
import { isEmail, parseSocial } from '../../lib/social'
import type { Contact } from '../../types/contact'
import { btnPrimary, inputCls } from '../../ui/styles'

interface Props {
  portfolioId: string
  contact?: Contact | null // set = edit mode
  onAdded: () => void
  onClose: () => void
}

export default function ContactForm({ portfolioId, contact, onAdded, onClose }: Props) {
  const editing = !!contact
  const contactId = contact?.id
  const [shopName, setShopName] = useState(contact?.shop_name ?? '')
  const [ownerName, setOwnerName] = useState(contact?.owner_name ?? '')
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [phone2, setPhone2] = useState(contact?.phone2 ?? '')
  const [wilaya, setWilaya] = useState(contact?.wilaya ?? '')
  const [commune, setCommune] = useState(contact?.commune ?? '')
  const [address, setAddress] = useState(contact?.address ?? '')
  const [mapsUrl, setMapsUrl] = useState(contact?.maps_url ?? '')
  const [description, setDescription] = useState(contact?.description ?? '')
  const [email, setEmail] = useState(contact?.email ?? '')
  const [facebook, setFacebook] = useState(contact?.facebook_url ?? '')
  const [instagram, setInstagram] = useState(contact?.instagram_url ?? '')
  const [notes, setNotes] = useState('')
  const [loadedNotes, setLoadedNotes] = useState('')
  const [notesLoading, setNotesLoading] = useState(!!contact)
  const [notesFailed, setNotesFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  // the admin-only note lives in its own table
  useEffect(() => {
    if (!contactId) return
    let cancelled = false
    getContactNote(contactId)
      .then((n) => {
        if (cancelled) return
        setNotes(n)
        setLoadedNotes(n)
      })
      .catch(() => {
        if (!cancelled) setNotesFailed(true)
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [contactId])

  const notesEditable = !notesLoading && !notesFailed

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setOk('')

    // manual add stays strict; editing only requires the phone
    if (!editing && shopName.trim().length < 2) return setError('اسم المحل مطلوب.')

    const p1 = normalizePhone(phone)
    if (!p1) return setError('رقم الهاتف غير صالح (مثال: 0550 12 34 56).')

    let p2: string | null = null
    if (phone2.trim() !== '') {
      p2 = normalizePhone(phone2)
      if (!p2) return setError('رقم الهاتف الثاني غير صالح.')
    }

    if (!editing && (!wilaya || !commune)) return setError('اختر الولاية والبلدية.')

    const url = mapsUrl.trim()
    if (url !== '' && !/^https?:\/\//i.test(url)) {
      return setError('رابط الخريطة يجب أن يبدأ بـ http أو https.')
    }

    const mail = email.trim()
    if (mail !== '' && (mail.length > 254 || !isEmail(mail))) {
      return setError('البريد الإلكتروني غير صالح.')
    }

    const fb = parseSocial('facebook', facebook)
    if (!fb.ok) return setError('رابط فيسبوك غير صالح. اكتب الرابط الكامل أو اسم الصفحة.')
    const ig = parseSocial('instagram', instagram)
    if (!ig.ok) return setError('حساب إنستغرام غير صالح. اكتب الرابط أو @الحساب.')

    const input = {
      shop_name: shopName.trim() || null,
      owner_name: ownerName.trim() || null,
      phone: p1,
      phone2: p2,
      wilaya: wilaya || null,
      commune: commune || null,
      address: address.trim() || null,
      maps_url: url || null,
      description: description.trim() || null,
      email: mail || null,
      facebook_url: fb.value,
      instagram_url: ig.value,
    }

    setSaving(true)
    try {
      let id: string
      if (contact) {
        await updateContact(contact.id, input)
        id = contact.id
      } else {
        id = await addContact(portfolioId, input)
      }

      let noteFailed = false
      if (notesEditable && notes.trim() !== loadedNotes.trim()) {
        try {
          await saveContactNote(id, notes)
        } catch {
          noteFailed = true
        }
      }

      if (contact) {
        onAdded()
        if (noteFailed) {
          setError('تم حفظ التعديلات لكن تعذّر حفظ الملاحظات. أعد المحاولة.')
          return
        }
        onClose()
        return
      }

      // keep wilaya/commune to speed up entering several shops in the same area
      setShopName('')
      setOwnerName('')
      setPhone('')
      setPhone2('')
      setAddress('')
      setMapsUrl('')
      setDescription('')
      setEmail('')
      setFacebook('')
      setInstagram('')
      setNotes('')
      onAdded()
      if (noteFailed) {
        setError('تمت إضافة المحل لكن تعذّر حفظ الملاحظات. افتح المحل للتعديل وأضفها.')
      } else {
        setOk('تمت الإضافة ✓')
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE') {
        setError('هذا الرقم موجود مسبقًا في هذه الحقيبة.')
      } else if (err instanceof Error && err.message === 'NOT_UPDATED') {
        setError('لم يتم الحفظ: لا توجد صلاحية تعديل (تحقق من سياسات قاعدة البيانات).')
      } else {
        setError(editing ? 'تعذّر الحفظ. حاول مرة أخرى.' : 'تعذّرت الإضافة. حاول مرة أخرى.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="mb-6 space-y-3 rounded-2xl bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-navy">{editing ? 'تعديل محل' : 'إضافة محل'}</h2>
        <button type="button" onClick={onClose} className="text-sm text-navy/60">
          إغلاق
        </button>
      </div>

      {contact && !contact.is_complete && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
          هذا المحل ناقص: لن يظهر للتجار حتى يكتمل اسم المحل والولاية.
        </p>
      )}

      <input className={inputCls} placeholder={editing ? 'اسم المحل' : 'اسم المحل *'} value={shopName} onChange={(e) => setShopName(e.target.value)} />
      <input className={inputCls} placeholder="اسم المسؤول" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <input className={inputCls} dir="ltr" inputMode="tel" placeholder="الهاتف * 0550 12 34 56" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className={inputCls} dir="ltr" inputMode="tel" placeholder="هاتف ثانٍ" value={phone2} onChange={(e) => setPhone2(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <GeoFilter wilaya={wilaya} commune={commune} placeholder="اختر" onChange={(w, c) => { setWilaya(w); setCommune(c) }} />
      </div>
      <input className={inputCls} placeholder="العنوان (نص)" value={address} onChange={(e) => setAddress(e.target.value)} />
      <input className={inputCls} dir="ltr" placeholder="رابط الخريطة (Google Maps)" value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} />

      <input className={inputCls} dir="ltr" inputMode="email" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <input className={inputCls} dir="ltr" placeholder="فيسبوك: رابط الصفحة أو اسمها" value={facebook} onChange={(e) => setFacebook(e.target.value)} />
        <input className={inputCls} dir="ltr" placeholder="إنستغرام: @الحساب أو الرابط" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
      </div>

      <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-navy">
          نبذة عن نشاط المحل (تظهر للتجار)
        </label>
        <textarea className={inputCls} rows={3} maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      <div className="space-y-1.5 rounded-xl bg-amber-50 p-3">
        <label className="block text-sm font-semibold text-amber-800">
          ملاحظات داخلية (للإدارة فقط، لا تظهر للتجار)
        </label>
        <textarea
          className={inputCls}
          rows={2}
          maxLength={2000}
          disabled={!notesEditable}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {notesLoading && <p className="text-xs text-amber-700">جارٍ تحميل الملاحظات…</p>}
        {notesFailed && (
          <p className="text-xs text-red-700">تعذّر تحميل الملاحظات، لن يتم تعديلها.</p>
        )}
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {ok && <div className="rounded-xl bg-brand/10 p-3 text-sm text-brand">{ok}</div>}

      <button type="submit" disabled={saving} className={btnPrimary}>
        {saving ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'إضافة المحل'}
      </button>
    </form>
  )
}