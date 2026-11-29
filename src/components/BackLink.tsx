import { Link } from 'react-router-dom'

type Props = { to: string; label: string }

export default function BackLink({ to, label }: Props) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-2xl border border-[#e8eefc] bg-white p-3 shadow-sm transition hover:border-[#0a7a4b]/40 hover:shadow-md"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0a7a4b] text-white transition group-hover:translate-x-1">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
      <span className="font-bold text-[#0b1437]">{label}</span>
    </Link>
  )
}