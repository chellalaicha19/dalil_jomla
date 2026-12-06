import { Component, type ErrorInfo, type ReactNode } from 'react'
import { btnPrimary } from '../ui/styles'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f4f6fd] p-6 text-center">
        <h1 className="text-xl font-bold text-[#0b1437]">حدث خطأ غير متوقع</h1>
        <p className="text-sm text-slate-600">
          يرجى إعادة تحميل الصفحة. إذا استمرت المشكلة، تواصل معنا.
        </p>
        <div className="w-full max-w-xs">
          <button type="button" className={btnPrimary} onClick={() => window.location.reload()}>
            إعادة التحميل
          </button>
        </div>
      </div>
    )
  }
}