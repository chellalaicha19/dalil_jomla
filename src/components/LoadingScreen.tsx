import { Loader2 } from 'lucide-react'

export function LoadingScreen({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 text-sm text-slate-500 ${
        fullScreen ? 'min-h-screen' : 'py-16'
      }`}
    >
      <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      جاري التحميل...
    </div>
  )
}