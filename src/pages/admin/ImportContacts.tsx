import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useParams } from 'react-router-dom'
import BackLink from '../../components/BackLink'
import { readSheet } from '../../lib/excelRead'
import type { RawSheet } from '../../lib/excelRead'
import { FIELDS, guessMapping } from '../../lib/importFields'
import type { FieldKey, Mapping } from '../../lib/importFields'
import { cleanRows } from '../../lib/cleanRows'
import type { ImportReport } from '../../lib/cleanRows'
import { loadExistingPhones, loadGeoIndex } from '../../lib/importData'
import type { GeoIndex } from '../../lib/geoMatch'
import { Link} from 'react-router-dom'
import { insertContacts } from '../../lib/importData'
import type { InsertSummary } from '../../lib/importData'

const card = 'rounded-2xl border border-[#e8eefc] bg-white p-4 shadow-sm'
const MAX_SHOWN = 100

type Tab = 'rejected' | 'duplicates' | 'warnings' | 'valid'

const labelOf = (k: FieldKey) => FIELDS.find((f) => f.key === k)?.label ?? k

function csvCell(v: string | number): string {
  const s = String(v)
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function downloadProblems(report: ImportReport, fileName: string) {
  const lines: (string | number)[][] = [
    ['النوع', 'السطر', 'اسم المحل', 'الهاتف', 'السبب'],
  ]
  for (const r of report.rejected) {
    lines.push(['مرفوض', r.line, r.shop_name, r.phone, r.reason])
  }
  for (const d of report.duplicates) {
    lines.push([
      'مكرر',
      d.line,
      d.shop_name,
      d.phone,
      d.where === 'file'
        ? `مكرر في الملف (السطر ${d.firstLine})`
        : 'موجود مسبقاً في قاعدة البيانات',
    ])
  }
  for (const r of report.valid) {
    for (const w of r.warnings) {
      lines.push(['تنبيه', r.line, r.shop_name ?? '', r.phone, w])
    }
  }
  const csv =
    '\uFEFFsep=;\r\n' + lines.map((l) => l.map(csvCell).join(';')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\.xlsx$/i, '')}-problemes.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function firstTab(r: ImportReport): Tab {
  if (r.rejected.length > 0) return 'rejected'
  if (r.duplicates.length > 0) return 'duplicates'
  if (r.withWarnings > 0) return 'warnings'
  return 'valid'
}

function Stat({
  value,
  label,
  tone,
}: {
  value: number
  label: string
  tone: string
}) {
  return (
    <div className={`rounded-xl p-3 text-center ${tone}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs">{label}</div>
    </div>
  )
}

function Table({
  head,
  children,
}: {
  head: string[]
  children: React.ReactNode
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-[#e8eefc]">
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap p-2 text-start">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const td = 'p-2 align-top'
const row = 'border-b border-[#e8eefc]'

export default function ImportContacts() {
  const { id } = useParams()
  const geoRef = useRef<GeoIndex | null>(null)
  const [sheet, setSheet] = useState<RawSheet | null>(null)
  const [mapping, setMapping] = useState<Mapping | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const [tab, setTab] = useState<Tab>('valid')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [summary, setSummary] = useState<InsertSummary | null>(null)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setSheet(null)
    setMapping(null)
    setReport(null)
    setSummary(null)
    setProgress(null)

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setError('يرجى اختيار ملف بصيغة .xlsx')
      return
    }

    setLoading(true)
    try {
      const data = await readSheet(file)
      const map = guessMapping(data.headers)
      setSheet(data)
      setMapping(map)
      setFileName(file.name)
      if (map.phone === -1) return // the red message explains it

      if (!id) throw new Error('معرّف الحقيبة مفقود')
      if (!geoRef.current) geoRef.current = await loadGeoIndex()
      const existing = await loadExistingPhones(id)
      const rep = cleanRows(data.rows, map, geoRef.current, existing)
      setReport(rep)
      setTab(firstTab(rep))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّرت قراءة الملف')
    } finally {
      setLoading(false)
    }
  }
    async function runImport() {
    if (!report || !id || importing) return
    setImporting(true)
    setError('')
    setProgress({ done: 0, total: report.valid.length })
    try {
      const s = await insertContacts(id, report.valid, (done, total) =>
        setProgress({ done, total }),
      )
      setSummary(s)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الاستيراد')
    } finally {
      setImporting(false)
    }
  }

  const missingRequired = mapping
    ? FIELDS.filter((f) => f.required && mapping[f.key] === -1)
    : []

  const problems = report
    ? report.rejected.length + report.duplicates.length + report.withWarnings
    : 0

  const tabs: { key: Tab; label: string; count: number }[] = report
    ? [
        { key: 'rejected', label: 'مرفوضة', count: report.rejected.length },
        { key: 'duplicates', label: 'مكررة', count: report.duplicates.length },
        { key: 'warnings', label: 'تنبيهات', count: report.withWarnings },
        { key: 'valid', label: 'صالحة', count: report.valid.length },
      ]
    : []

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <BackLink
        to={`/admin/portfolios/${id}/contacts`}
        label="العودة إلى قائمة المحلات"
      />

      <h1 className="text-xl font-bold text-[#0b1437]">استيراد جهات الاتصال</h1>

      <section className={card}>
        <h2 className="mb-1 font-bold text-[#0b1437]">1. اختر الملف</h2>
        <p className="mb-3 text-sm text-gray-500">
          ملف Excel بصيغة .xlsx، الصف الأول يحتوي على عناوين الأعمدة. العمود
          الوحيد المطلوب هو الهاتف، والبيانات الناقصة الأخرى يمكن إكمالها لاحقاً.
        </p>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#0a7a4b]/40 bg-[#f4f6fd] px-4 py-8 text-center transition hover:bg-[#e8eefc]">
          <span className="text-3xl">📄</span>
          <span className="font-bold text-[#0a7a4b]">
            {sheet ? <bdi>{fileName}</bdi> : 'اضغط لاختيار ملف Excel'}
          </span>
          <span className="text-xs text-gray-500">
            {sheet ? 'اضغط لاختيار ملف آخر' : '.xlsx'}
          </span>
          <input
            type="file"
            accept=".xlsx"
            onChange={onFile}
            className="sr-only"
          />
        </label>

        {loading && (
          <p className="mt-3 text-sm text-gray-600">جارٍ تحليل الملف…</p>
        )}
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      {sheet && mapping && missingRequired.length > 0 && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          الملف غير مطابق: لم نجد الأعمدة التالية:{' '}
          {missingRequired.map((f) => f.label).join('، ')}. تأكد من عناوين
          الأعمدة في الصف الأول.
        </p>
      )}

      {report && (
        <>
          <section className={card}>
            <h2 className="mb-3 font-bold text-[#0b1437]">2. تقرير التحليل</h2>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat
                value={report.valid.length}
                label="صفوف صالحة"
                tone="bg-green-50 text-[#0a7a4b]"
              />
              <Stat
                value={report.rejected.length}
                label="مرفوضة"
                tone="bg-red-50 text-red-700"
              />
              <Stat
                value={report.duplicates.length}
                label="مكررة (تم تخطيها)"
                tone="bg-amber-50 text-amber-700"
              />
              <Stat
                value={report.incomplete}
                label="ناقصة (بدون اسم أو ولاية)"
                tone="bg-[#e8eefc] text-[#0b1437]"
              />
            </div>

            <p className="mt-3 text-sm text-gray-600">
                              إجمالي الصفوف في الملف: {report.total}.{' '}
              {summary ? 'تم الاستيراد.' : 'لم يتم حفظ أي شيء بعد.'}
            </p>

            {report.columnsMissing.length > 0 && (
              <p className="mt-2 rounded-xl bg-[#f4f6fd] p-3 text-sm text-[#0b1437]">
                أعمدة غير موجودة في الملف (ستبقى فارغة):{' '}
                {report.columnsMissing.map(labelOf).join('، ')}
              </p>
            )}

            {Object.keys(report.missingByField).length > 0 && (
              <div className="mt-2 rounded-xl bg-[#f4f6fd] p-3 text-sm text-[#0b1437]">
                <p className="mb-1 font-bold">خانات فارغة في صفوف صالحة:</p>
                <ul className="list-inside list-disc">
                  {(
                    Object.entries(report.missingByField) as [FieldKey, number][]
                  ).map(([k, n]) => (
                    <li key={k}>
                      {labelOf(k)}: {n}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {problems > 0 && (
              <button
                type="button"
                onClick={() => downloadProblems(report, fileName)}
                className="mt-3 rounded-xl border border-[#0a7a4b] px-4 py-2 text-sm font-bold text-[#0a7a4b] hover:bg-green-50"
              >
                تحميل المشاكل (CSV)
              </button>
            )}
          </section>

          <section className={card}>
            <div className="mb-3 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`rounded-full px-3 py-1 text-sm font-bold ${
                    tab === t.key
                      ? 'bg-[#0a7a4b] text-white'
                      : 'bg-[#e8eefc] text-[#0b1437]'
                  }`}
                >
                  {t.label} ({t.count})
                </button>
              ))}
            </div>

            {tab === 'rejected' &&
              (report.rejected.length === 0 ? (
                <p className="text-sm text-gray-500">لا توجد صفوف مرفوضة.</p>
              ) : (
                <Table head={['السطر', 'اسم المحل', 'الهاتف', 'السبب']}>
                  {report.rejected.slice(0, MAX_SHOWN).map((r) => (
                    <tr key={r.line} className={row}>
                      <td className={td}>{r.line}</td>
                      <td className={td}>
                        <bdi>{r.shop_name || '—'}</bdi>
                      </td>
                      <td className={td}>
                        <bdi>{r.phone || '—'}</bdi>
                      </td>
                      <td className={td}>{r.reason}</td>
                    </tr>
                  ))}
                </Table>
              ))}

            {tab === 'duplicates' &&
              (report.duplicates.length === 0 ? (
                <p className="text-sm text-gray-500">لا توجد صفوف مكررة.</p>
              ) : (
                <Table head={['السطر', 'اسم المحل', 'الهاتف', 'السبب']}>
                  {report.duplicates.slice(0, MAX_SHOWN).map((d) => (
                    <tr key={d.line} className={row}>
                      <td className={td}>{d.line}</td>
                      <td className={td}>
                        <bdi>{d.shop_name || '—'}</bdi>
                      </td>
                      <td className={td}>
                        <bdi>{d.phone}</bdi>
                      </td>
                      <td className={td}>
                        {d.where === 'file'
                          ? `مكرر في الملف (السطر ${d.firstLine})`
                          : 'موجود مسبقاً في قاعدة البيانات'}
                      </td>
                    </tr>
                  ))}
                </Table>
              ))}

            {tab === 'warnings' &&
              (report.withWarnings === 0 ? (
                <p className="text-sm text-gray-500">لا توجد تنبيهات.</p>
              ) : (
                <Table head={['السطر', 'اسم المحل', 'الهاتف', 'التنبيهات']}>
                  {report.valid
                    .filter((r) => r.warnings.length > 0)
                    .slice(0, MAX_SHOWN)
                    .map((r) => (
                      <tr key={r.line} className={row}>
                        <td className={td}>{r.line}</td>
                        <td className={td}>
                          <bdi>{r.shop_name ?? '—'}</bdi>
                        </td>
                        <td className={td}>
                          <bdi>{r.phone}</bdi>
                        </td>
                        <td className={td}>{r.warnings.join(' / ')}</td>
                      </tr>
                    ))}
                </Table>
              ))}

            {tab === 'valid' &&
              (report.valid.length === 0 ? (
                <p className="text-sm text-gray-500">لا توجد صفوف صالحة.</p>
              ) : (
                <Table
                  head={['السطر', 'اسم المحل', 'الهاتف', 'الولاية', 'البلدية', 'ناقص']}
                >
                  {report.valid.slice(0, MAX_SHOWN).map((r) => (
                    <tr key={r.line} className={row}>
                      <td className={td}>{r.line}</td>
                      <td className={td}>
                        <bdi>{r.shop_name ?? '—'}</bdi>
                      </td>
                      <td className={td}>
                        <bdi>{r.phone}</bdi>
                      </td>
                      <td className={td}>{r.wilaya ?? '—'}</td>
                      <td className={td}>{r.commune ?? '—'}</td>
                      <td className={td}>
                        {r.missing.map(labelOf).join('، ') || '—'}
                      </td>
                    </tr>
                  ))}
                </Table>
              ))}

            {tabs.find((t) => t.key === tab && t.count > MAX_SHOWN) && (
              <p className="mt-2 text-xs text-gray-500">
                عرض أول {MAX_SHOWN} صف فقط.
              </p>
            )}
            <p className="mt-2 text-xs text-gray-500">
              رقم السطر هو ترتيب الصف بين صفوف البيانات (بدون صف العناوين
              والصفوف الفارغة).
            </p>
          </section>
                    {report.valid.length > 0 && !summary && (
            <section className={card}>
              <h2 className="mb-1 font-bold text-[#0b1437]">3. الاستيراد</h2>
              <p className="mb-3 text-sm text-gray-600">
                سيتم حفظ {report.valid.length} صف. المرفوضة والمكررة لن تُحفظ.
                {report.incomplete > 0 &&
                  ` منها ${report.incomplete} ناقصة: تُحفظ لكنها لن تظهر للتجار حتى يكتمل اسم المحل والولاية.`}
              </p>

              {progress && importing && (
                <div className="mb-3">
                  <div className="h-2 overflow-hidden rounded-full bg-[#e8eefc]">
                    <div
                      className="h-full bg-[#0a7a4b] transition-all"
                      style={{ width: `${(progress.done / progress.total) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {progress.done} / {progress.total}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={importing}
                onClick={() => void runImport()}
                className="rounded-xl bg-[#0a7a4b] px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {importing ? 'جارٍ الاستيراد…' : `استيراد ${report.valid.length} صف`}
              </button>
            </section>
          )}

          {summary && (
            <section className={card}>
              <h2 className="mb-2 font-bold text-[#0b1437]">نتيجة الاستيراد</h2>
              <div className="grid grid-cols-3 gap-2">
                <Stat value={summary.inserted} label="تمت إضافتها" tone="bg-green-50 text-[#0a7a4b]" />
                <Stat value={summary.skipped} label="موجودة مسبقاً" tone="bg-amber-50 text-amber-700" />
                <Stat value={summary.failed.length} label="فشلت" tone="bg-red-50 text-red-700" />
              </div>

              {summary.failed.length > 0 && (
                <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  <p className="mb-1 font-bold">
                    اختر نفس الملف مرة أخرى بعد إصلاح المشكلة: المكررات تُتخطى تلقائياً.
                  </p>
                  <ul className="list-inside list-disc">
                    {summary.failed.slice(0, 20).map((f) => (
                      <li key={f.line}>
                        السطر {f.line} (<bdi>{f.phone}</bdi>): <bdi>{f.reason}</bdi>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Link
                to={`/admin/portfolios/${id}/contacts`}
                className="mt-3 inline-block rounded-xl border border-[#0a7a4b] px-4 py-2 text-sm font-bold text-[#0a7a4b] hover:bg-green-50"
              >
                عرض المحلات
              </Link>
            </section>
          )}
        </>
      )}
    </div>
  )
}