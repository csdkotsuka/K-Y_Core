import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface FloatingModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  variant?: 'center' | 'sheet' | 'drawer';
}

/**
 * 共通フローティングウィンドウ
 * ガイドライン準拠: 必ず ESC キー または 背景クリックで閉じる
 */
export function FloatingModal({
  open,
  onClose,
  title,
  children,
  variant = 'sheet',
}: FloatingModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const modal =
    variant === 'drawer' ? (
      <div
        className="fixed inset-0 z-50 flex bg-slate-900/25 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="liquid-glass relative flex h-full w-[82%] max-w-xs flex-col rounded-r-3xl p-4 sm:p-5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3.5 flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              {title || 'メニュー'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/5 text-slate-700 active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="no-scrollbar flex-1 overflow-y-auto">{children}</div>
        </div>
      </div>
    ) : (
      <div
        className={`fixed inset-0 z-50 flex justify-center bg-slate-900/25 backdrop-blur-sm ${
          variant === 'sheet' ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'
        }`}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className={`liquid-glass flex w-full max-w-2xl flex-col overflow-hidden shadow-2xl ${
            variant === 'sheet'
              ? 'max-h-[90dvh] rounded-t-3xl sm:rounded-3xl'
              : 'max-h-[88dvh] rounded-3xl'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {title && (
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200/70 px-6 py-4">
              <h2 className="text-xl font-bold text-slate-900">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="閉じる"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/5 text-slate-700 active:scale-95"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
        </div>
      </div>
    );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
