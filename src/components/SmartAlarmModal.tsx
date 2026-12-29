import React from 'react';
import { Bell, Check, Clock, Plus, Shield, Volume2, X } from 'lucide-react';
import type { ScheduledBlock, SmartAlarm } from '../types';
import { formatMinutesTo12h } from '../utils/prayerTimes';
import { playToneSequence } from '../utils/audio';

interface SmartAlarmModalProps {
  alarm: SmartAlarm;
  block: ScheduledBlock | null;
  onStartFocus: () => void;
  onSnooze5m: () => void;
  onNeed15m: () => void;
  onMarkComplete: () => void;
  onDismiss: () => void;
}

export const SmartAlarmModal: React.FC<SmartAlarmModalProps> = ({
  alarm,
  block,
  onStartFocus,
  onSnooze5m,
  onNeed15m,
  onMarkComplete,
  onDismiss,
}) => {
  const isSalah = alarm.kind === 'salah-adhan';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Alarm Alert"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#33405B] bg-[#121722] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                isSalah
                  ? 'border-[#E5A93C]/50 bg-[#E5A93C]/15 text-[#E5A93C]'
                  : 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
              }`}
            >
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C9BB5]">
                {isSalah ? 'Salah Anchor Alarm' : alarm.kind === 'prep' ? 'Pre-Block Preparation' : alarm.kind === 'wrapup' ? 'Block Wrap-Up & Recall' : 'Automated Block Alarm'}
                {' · '}
                <span className="font-mono-tabular text-[#E6ECF5]">{formatMinutesTo12h(alarm.triggerMinutes)}</span>
                {alarm.silentOverride ? ' · Silent Override On' : ''}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-[#F8FAFC]">{alarm.title}</h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss alarm"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-[#8C9BB5] hover:bg-[#1C2436] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {block && (
          <div className="mt-4 rounded-lg border border-[#1E2636] bg-[#0B0E14] px-4 py-3 text-sm text-[#B6C2D9]">
            <p className="font-medium text-[#E6ECF5]">{block.title}</p>
            <p className="font-mono-tabular mt-1 text-xs text-[#8C9BB5]">
              Window: {formatMinutesTo12h(block.startMinutes)} – {formatMinutesTo12h(block.endMinutes)}
              {block.isImmovable ? ' · Hard immovable anchor' : ' · Flexible auto-slotted block'}
            </p>
            {block.notes && <p className="mt-1.5 text-xs text-[#9AA8C1]">{block.notes}</p>}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onStartFocus}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#EEB854] whitespace-nowrap"
          >
            <Shield className="h-4 w-4" />
            Start Focus Session
          </button>

          <button
            type="button"
            onClick={onSnooze5m}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] px-4 py-2.5 text-sm font-medium text-[#E6ECF5] transition-colors hover:bg-[#1F293D] whitespace-nowrap"
          >
            <Clock className="h-4 w-4 text-[#8C9BB5]" />
            Snooze 5m
          </button>

          <button
            type="button"
            onClick={onNeed15m}
            disabled={isSalah}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2.5 text-sm font-medium text-[#BAE6FD] transition-colors hover:bg-[#38BDF8]/20 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Need +15m (Shift Later)
          </button>

          <button
            type="button"
            onClick={onMarkComplete}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-2.5 text-sm font-medium text-[#86EFAC] transition-colors hover:bg-[#22C55E]/20 whitespace-nowrap"
          >
            <Check className="h-4 w-4" />
            Mark Complete
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#1E2636] pt-3 text-xs text-[#8C9BB5]">
          <span>
            {isSalah
              ? 'Salah anchors never shift — later flexible tasks remain protected.'
              : 'Clicking Need +15m dynamically reflows later flexible tasks around Salah.'}
          </span>
          <button
            type="button"
            onClick={() => playToneSequence(isSalah ? 'adhan' : 'chime')}
            className="inline-flex items-center gap-1 text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Replay Sound
          </button>
        </div>
      </div>
    </div>
  );
};
