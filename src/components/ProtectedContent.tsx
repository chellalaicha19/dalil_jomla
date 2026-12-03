import { useMemo } from 'react'
import type { ReactNode } from 'react'

type Props = { watermark: string; children: ReactNode }

/** Repeating diagonal text as a CSS background (an SVG tile). */
function watermarkUrl(text: string): string {
  const safe = text.replace(/[<>&"']/g, '')
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150">` +
    `<text x="120" y="75" text-anchor="middle" transform="rotate(-25 120 75)" ` +
    `font-family="sans-serif" font-size="15" font-weight="700" ` +
    `fill="rgba(11,20,55,0.13)">${safe}</text></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

export default function ProtectedContent({ watermark, children }: Props) {
  const background = useMemo(() => watermarkUrl(watermark), [watermark])
  const block = (e: { preventDefault: () => void }) => e.preventDefault()

  return (
    <div
      className="relative select-none [-webkit-touch-callout:none] print:hidden"
      onCopy={block}
      onCut={block}
      onContextMenu={block}
      onDragStart={block}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{ backgroundImage: background, backgroundRepeat: 'repeat' }}
      />
    </div>
  )
}