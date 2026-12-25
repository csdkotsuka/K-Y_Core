import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface FloatingModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  variant?: 'center' | 'sheet' | 'drawer';
  fullScreen?: boolean;
}

function isEditableElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type.toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file'].includes(type);
  }
  return false;
}

/**
 * 共通フローティングウィンドウ
 * ガイドライン準拠: 必ず ESC キー または 背景クリックで閉じる
 * - 日本語IMEの未確定入力（変換中）の ESC では閉じない
 * - 入力・編集中に ESC を押した場合は閉じるか確認ダイアログを表示する
 */
export function FloatingModal({
  open,
  onClose,
  title,
  children,
  variant = 'sheet',
  fullScreen = false,
}: FloatingModalProps) {
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const hasEditedRef = useRef(false);
  const composingRef = useRef(false);
  const justEndedCompositionRef = useRef(false);

  useEffect(() => {
    if (!open) {
      hasEditedRef.current = false;
      composingRef.current = false;
      justEndedCompositionRef.current = false;
      setConfirmCloseOpen(false);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;

      // IME未確定（変換中）または変換キャンセル直後の ESC は閉じない
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        composingRef.current ||
        justEndedCompositionRef.current
      ) {
        return;
      }

      if (confirmCloseOpen) {
        e.preventDefault();
        setConfirmCloseOpen(false);
        return;
      }

      const activeInModal =
        contentRef.current !== null &&
        document.activeElement !== null &&
        contentRef.current.contains(document.activeElement) &&
        isEditableElement(document.activeElement);

      if (hasEditedRef.current || activeInModal) {
        e.preventDefault();
        setConfirmCloseOpen(true);
        return;
      }

      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, confirmCloseOpen]);

  if (!open) return null;

  const handleCompositionStart = () => {
    composingRef.current = true;
    justEndedCompositionRef.current = false;
  };

  const handleCompositionEnd = () => {
    composingRef.current = false;
    justEndedCompositionRef.current = true;
    window.setTimeout(() => {
      justEndedCompositionRef.current = false;
    }, 0);
  };

  const handleMarkEdited = () => {
    hasEditedRef.current = true;
  };

  const confirmOverlay = confirmCloseOpen ? (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/35 p-5 backdrop-blur-xs"
      onClick={(e) => {
        e.stopPropagation();
        setConfirmCloseOpen(false);
      }}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-white/80 bg-white/95 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-black text-slate-900">入力・編集中です</h3>
        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-600">
          このままウィンドウを閉じますか？（未保存の入力内容は破棄される場合があります）
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmCloseOpen(false)}
            className="flex-1 rounded-2xl bg-slate-900/8 py-3 text-sm font-extrabold text-slate-800 transition active:scale-95"
          >
            続けて入力
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmCloseOpen(false);
              onClose();
            }}
            className="flex-1 rounded-2xl bg-rose-600 py-3 text-sm font-extrabold text-white transition active:scale-95"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const modal =
    variant === 'drawer' ? (
      <div
        className="fixed inset-0 z-50 flex bg-slate-900/25 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          ref={contentRef}
          className="liquid-glass relative flex h-full w-[82%] max-w-xs flex-col rounded-r-3xl p-4 sm:p-5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
          onCompositionStartCapture={handleCompositionStart}
          onCompositionEndCapture={handleCompositionEnd}
          onInputCapture={handleMarkEdited}
          onChangeCapture={handleMarkEdited}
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
          {confirmOverlay}
        </div>
      </div>
    ) : (
      <div
        className={`fixed inset-0 z-50 flex justify-center bg-slate-900/25 backdrop-blur-sm ${
          fullScreen
            ? 'items-stretch p-0 sm:items-center sm:p-4'
            : variant === 'sheet'
              ? 'items-end sm:items-center sm:p-4'
              : 'items-center p-4'
        }`}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          ref={contentRef}
          className={`liquid-glass relative flex w-full max-w-2xl flex-col overflow-hidden shadow-2xl ${
            fullScreen
              ? 'h-dvh max-h-dvh rounded-none sm:h-auto sm:max-h-[90dvh] sm:rounded-3xl'
              : variant === 'sheet'
                ? 'max-h-[90dvh] rounded-t-3xl sm:rounded-3xl'
                : 'max-h-[88dvh] rounded-3xl'
          }`}
          onClick={(e) => e.stopPropagation()}
          onCompositionStartCapture={handleCompositionStart}
          onCompositionEndCapture={handleCompositionEnd}
          onInputCapture={handleMarkEdited}
          onChangeCapture={handleMarkEdited}
        >
          {title && (
            <div
              className={`flex shrink-0 items-center justify-between border-b border-slate-200/70 px-6 ${
                fullScreen
                  ? 'pb-3.5 pt-[max(0.85rem,env(safe-area-inset-top))] sm:py-4'
                  : 'py-4'
              }`}
            >
              <h2 className="min-w-0 truncate text-xl font-bold text-slate-900">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="閉じる"
                className="mr-12 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900/5 text-slate-700 active:scale-95 sm:mr-0"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
          {confirmOverlay}
        </div>
      </div>
    );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
