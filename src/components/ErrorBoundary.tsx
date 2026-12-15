import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Kutilmagan xatolik yuz berdi.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f8f7] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#e4e9e5] p-8 text-center">
            <h1 className="font-display text-xl font-bold text-[#111815] mb-2">
              Sahifani yuklashda xatolik
            </h1>
            <p className="text-sm text-[#526059] mb-6 leading-relaxed">
              Ma’lumotlar bazasi yoki interfeys bilan bog‘lanishda muammo yuz berdi. Sahifani qayta
              yuklab ko‘ring.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
