import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { t } from '../i18n';
import { ComplaintCategory, ComplaintStatus, LangCode } from '../types';
import { isComplaintHighSeverity } from '../services/dataService';

export const ComplaintStatusBadge: React.FC<{
  status: ComplaintStatus;
  lang: LangCode;
}> = ({ status, lang }) => {
  const styles: Record<ComplaintStatus, string> = {
    submitted: 'bg-slate-100 text-slate-800 border-slate-200',
    delivered: 'bg-amber-50 text-amber-900 border-amber-200',
    acknowledged: 'bg-sky-50 text-sky-900 border-sky-200',
    under_review: 'bg-amber-100 text-amber-950 border-amber-300',
    response_submitted: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    resolved: 'bg-emerald-700 text-white border-emerald-700',
    escalated: 'bg-red-700 text-white border-red-700',
  };

  const Icon =
    status === 'resolved'
      ? CheckCircle2
      : status === 'escalated'
        ? ShieldAlert
        : status === 'response_submitted'
          ? MessageSquare
          : status === 'acknowledged'
            ? Eye
            : status === 'delivered'
              ? Send
              : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t(lang, `safety.statuses.${status}`)}</span>
    </span>
  );
};

export const ComplaintCategoryBadge: React.FC<{
  category: ComplaintCategory;
  lang: LangCode;
}> = ({ category, lang }) => {
  const severe = isComplaintHighSeverity(category);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold whitespace-nowrap ${
        severe
          ? 'bg-red-50 text-red-900 border-red-200'
          : 'bg-orange-50 text-orange-900 border-orange-200'
      }`}
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t(lang, `safety.categories.${category}`)}</span>
    </span>
  );
};

export function formatComplaintTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
