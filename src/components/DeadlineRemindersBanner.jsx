import React from 'react';
import { Bell, ExternalLink, X, Clock } from 'lucide-react';
import { getVerifiedApplicationTarget } from '../utils/opportunityHelpers.js';

export default function DeadlineRemindersBanner({
  reminders = [],
  onApplyNow,
  onDismissReminder,
  onOpenOpportunityById
}) {
  if (!Array.isArray(reminders) || reminders.length === 0) return null;

  return (
    <div className="p-4 rounded-2xl bg-[#141724] border border-amber-500/30 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
          <Bell className="w-4 h-4 text-amber-400" />
          <span>In-App Deadline Reminders ({reminders.length} approaching within 7 days)</span>
        </div>
        <span className="text-[10px] text-gray-400">Saved, tracked, or eligible roles • IST</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {reminders.slice(0, 6).map(rem => {
          const target = getVerifiedApplicationTarget(rem);
          return (
            <div key={rem.id} className="p-3 rounded-xl bg-[#0d1018] border border-[#1f2638] flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" /> {rem.urgencyLabel}
                  </span>
                  {rem.isSaved && <span className="text-brand-emerald font-semibold">Saved</span>}
                </div>
                <div
                  onClick={() => onOpenOpportunityById?.(rem.opportunityId)}
                  className="text-xs font-semibold text-white hover:text-brand-emerald cursor-pointer truncate"
                >
                  {rem.company} — {rem.title}
                </div>
                <div className="text-[10px] text-gray-400 font-mono">Due: {rem.deadlineDisplayIST}</div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {!target.isDisabled && (
                  <button
                    onClick={() => onApplyNow?.(rem, target)}
                    className="px-2 py-1 rounded bg-brand-emerald text-black text-[10px] font-semibold hover:bg-emerald-400 flex items-center gap-1"
                    title={target.reason}
                  >
                    <span>Apply</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
                <button
                  onClick={() => onDismissReminder?.(rem.id)}
                  className="p-1 rounded text-gray-400 hover:text-white hover:bg-[#1a2030]"
                  title="Dismiss reminder"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
