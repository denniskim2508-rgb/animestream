import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

// Last line of defence: an unexpected render error anywhere below this point
// shows a readable page with a way out instead of a blank white screen.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="mx-auto mb-4 w-14 h-14 rounded-full flex items-center justify-center bg-red-400/10 text-red-300">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-white">Something went wrong</h1>
          <p className="text-sm text-gray-400 mt-2">
            This page hit an unexpected error. Reloading usually fixes it.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-full transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload page
            </button>
            <a
              href="/"
              className="inline-flex items-center px-6 py-2.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold rounded-full transition-colors"
            >
              Go home
            </a>
          </div>
          {error?.message && (
            <p className="mt-6 text-xs text-gray-500 break-words">{String(error.message)}</p>
          )}
        </div>
      </div>
    )
  }
}
