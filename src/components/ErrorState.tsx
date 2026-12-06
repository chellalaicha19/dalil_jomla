import { btnPrimary } from '../ui/styles'

type Props = { message?: string; onRetry?: () => void }

export function ErrorState({ message = 'تعذّر تحميل البيانات', onRetry }: Props) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="text-sm text-slate-600">{message}</p>
      {onRetry && (
        <div className="w-full max-w-xs">
          <button type="button" className={btnPrimary} onClick={onRetry}>
            إعادة المحاولة
          </button>
        </div>
      )}
    </div>
  )
}