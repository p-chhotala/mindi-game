import React, { useEffect } from 'react';
import { LogOut, X } from 'lucide-react';

interface LeaveConfirmModalProps {
  open: boolean;
  isOnline: boolean;
  isWaitingRoom: boolean;
  isHandSummary: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LeaveConfirmModal: React.FC<LeaveConfirmModalProps> = ({
  open,
  isOnline,
  isWaitingRoom,
  isHandSummary,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const description = isWaitingRoom
    ? 'Are you sure you want to leave this private table and return to the lobby?'
    : isHandSummary
    ? 'Leaving now will end your current match standings and return you to the lobby.'
    : isOnline
    ? 'This round is still in progress. If you leave now, a computer bot will step into your seat so the table can continue.'
    : 'This round is still in progress. Leaving now will reset your current round and match score.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-table-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#0A2419] border border-[#D4AF37]/35 text-[#F4EFE4] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#071B12]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#5E1D1D]/60 border border-[#DC2626]/40 flex items-center justify-center text-[#FCA5A5]">
              <LogOut className="w-4 h-4" />
            </div>
            <h2 id="leave-table-title" className="font-display text-lg font-semibold text-[#FAF6EC]">
              Leave Table?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel leaving table"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8CCC0] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <p className="text-sm text-[#CBDAD1] leading-relaxed">{description}</p>
        </div>

        <div className="px-5 py-4 border-t border-white/10 bg-[#071B12]/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-lg bg-white/8 text-[#E8F1EC] text-sm font-medium hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            Stay at Table
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 px-4 rounded-lg bg-[#B91C1C] text-white text-sm font-semibold hover:bg-[#DC2626] transition-colors whitespace-nowrap"
          >
            Leave Table
          </button>
        </div>
      </div>
    </div>
  );
};
