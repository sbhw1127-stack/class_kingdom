import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function BottomSheet({ open, onClose, title, subtitle, children, footer }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-[#3A2E21]/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full lg:max-w-lg max-h-[90vh] bg-[#FFFDF6] border-t-2 lg:border-2 border-[#E5D9B8] rounded-t-[32px] lg:rounded-[32px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 pb-2.5 px-5 border-b-2 border-dashed border-[#EADFC2] shrink-0 bg-[#FFFDF6]">
          <div className="w-12 h-1.5 bg-[#DFD2B0] rounded-full mx-auto mb-3 lg:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xl font-royal text-[#4A3B2C] truncate">{title}</h3>
              {subtitle && <p className="text-xs text-[#7D6B55] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="min-w-[42px] min-h-[42px] -mr-2 -mt-1 flex items-center justify-center rounded-2xl text-[#7D6B55] hover:text-[#4A3B2C] hover:bg-[#F3ECD6] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t-2 border-dashed border-[#EADFC2] bg-[#FFFDF6] pb-safe shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
