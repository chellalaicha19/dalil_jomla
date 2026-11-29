export type FieldKey =
  | 'shop_name'
  | 'owner_name'
  | 'phone'
  | 'phone2'
  | 'wilaya'
  | 'daira'
  | 'commune'
  | 'address'
  | 'notes'
  | 'maps_url'
  | 'latitude'
  | 'longitude'

export type FieldDef = {
  key: FieldKey
  label: string
  required: boolean
  aliases: string[]
}

export const FIELDS: FieldDef[] = [
  { key: 'shop_name', label: 'اسم المحل', required: false, aliases: ['shop_name', 'shop', 'name', 'nom', 'magasin', 'boutique', 'اسم المحل', 'المحل', 'محل'] },
  { key: 'owner_name', label: 'اسم الصاحب', required: false, aliases: ['owner_name', 'owner', 'proprietaire', 'propriétaire', 'gérant', 'gerant', 'صاحب المحل', 'المالك', 'الصاحب'] },
  { key: 'phone', label: 'الهاتف', required: true, aliases: ['phone', 'tel', 'telephone', 'téléphone', 'mobile', 'الهاتف', 'رقم الهاتف', 'هاتف'] },
  { key: 'phone2', label: 'هاتف ثان', required: false, aliases: ['phone2', 'tel2', 'telephone2', 'téléphone2', 'téléphone 2', 'هاتف 2', 'هاتف ثان'] },
  { key: 'wilaya', label: 'الولاية', required: false, aliases: ['wilaya', 'ولاية', 'الولاية'] },
  { key: 'daira', label: 'الدائرة', required: false, aliases: ['daira', 'دائرة', 'الدائرة'] },
  { key: 'commune', label: 'البلدية', required: false, aliases: ['commune', 'بلدية', 'البلدية'] },
  { key: 'address', label: 'العنوان', required: false, aliases: ['address', 'adresse', 'عنوان', 'العنوان'] },
  { key: 'notes', label: 'ملاحظات', required: false, aliases: ['notes', 'note', 'remarque', 'remarques', 'ملاحظات'] },
  { key: 'maps_url', label: 'رابط الخريطة', required: false, aliases: ['maps_url', 'maps', 'google maps', 'lien maps', 'رابط الخريطة', 'رابط'] },
  { key: 'latitude', label: 'خط العرض', required: false, aliases: ['latitude', 'lat'] },
  { key: 'longitude', label: 'خط الطول', required: false, aliases: ['longitude', 'lng', 'lon', 'long'] },
]

// field key -> index of the Excel column (-1 = not mapped)
export type Mapping = Record<FieldKey, number>

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function guessMapping(headers: string[]): Mapping {
  const normalized = headers.map(norm)
  const used = new Set<number>()
  const result = {} as Mapping

  for (const field of FIELDS) {
    const idx = normalized.findIndex(
      (h, i) => !used.has(i) && field.aliases.includes(h),
    )
    result[field.key] = idx
    if (idx !== -1) used.add(idx)
  }
  return result
}