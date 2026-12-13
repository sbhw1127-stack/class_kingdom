import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuotaError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || '알 수 없는 오류가 발생했습니다.';
    const isQuotaError = raw.toLowerCase().includes('quota exceeded');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          friendly = `접근 권한이 부족합니다 (${parsed.operationType ?? '작업'} · ${parsed.path ?? ''}). 교사 계정 또는 초대된 왕국 계정을 확인해 주세요.`;
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message: friendly, isQuotaError };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen storybook-bg flex items-center justify-center p-5">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">왕국 기록을 불러오는 중 문제가 생겼습니다</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-4 break-words">{this.state.message}</p>
            {this.state.isQuotaError && (
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                무료 일일 데이터베이스 사용량에 도달했습니다. 사용량은 매일 태평양 자정에 초기화됩니다.
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#2D6A8E] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#255B7A] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>새로고침</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
