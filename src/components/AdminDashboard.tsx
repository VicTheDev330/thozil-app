import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  Filter,
  ShieldAlert,
} from 'lucide-react';
import { t } from '../i18n';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  KERALA_DISTRICTS,
  dataService,
  isComplaintHighSeverity,
  isComplaintOver48hUnanswered,
} from '../services/dataService';
import {
  ComplaintCategory,
  ComplaintStatus,
  DistrictName,
  EnrichedComplaint,
  LangCode,
  User,
} from '../types';
import {
  ComplaintCategoryBadge,
  ComplaintStatusBadge,
  formatComplaintTimestamp,
} from './ComplaintBadges';
import { ComplaintDetailModal } from './ComplaintDetailModal';
import { SkillIcon } from './SkillIcon';

interface AdminDashboardProps {
  lang: LangCode;
  currentUser: Omit<User, 'password_hash'>;
  refreshTick: number;
  selectedComplaintId: number | null;
  onClearSelectedComplaint: () => void;
  onDataChanged: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  currentUser,
  refreshTick,
  selectedComplaintId,
  onClearSelectedComplaint,
  onDataChanged,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | 'all'>('all');
  const [districtFilter, setDistrictFilter] = useState<DistrictName | 'all'>('all');
  const [hirerFilter, setHirerFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [activeComplaintId, setActiveComplaintId] = useState<number | null>(selectedComplaintId);

  void refreshTick;

  const allComplaints = dataService.getAdminComplaints();
  const filteredComplaints = dataService.getAdminComplaints({
    category: categoryFilter,
    district: districtFilter,
    hirerId: hirerFilter,
    status: statusFilter,
    unansweredOnly,
  });
  const hirers = dataService.getHirersList();

  const effectiveModalId = selectedComplaintId ?? activeComplaintId;
  const activeComplaint: EnrichedComplaint | null = effectiveModalId
    ? allComplaints.find((c) => c.id === effectiveModalId) || null
    : null;

  const unansweredCount = allComplaints.filter(
    (c) => c.status === 'submitted' || c.status === 'delivered'
  ).length;
  const severeOrEscalatedCount = allComplaints.filter(
    (c) =>
      c.status !== 'resolved' &&
      (c.status === 'escalated' || isComplaintHighSeverity(c.category))
  ).length;
  const resolvedCount = allComplaints.filter((c) => c.status === 'resolved').length;

  const handleQuickEscalate = (complaintId: number) => {
    dataService.escalateComplaint(
      complaintId,
      currentUser.id,
      'admin',
      'Escalated by Safety Administrator for immediate action'
    );
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t(lang, 'safety.adminDashboardTitle')}
        </h1>
        <p className="text-sm text-slate-600">{t(lang, 'safety.adminDashboardDesc')}</p>
      </div>

      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-600">
            {t(lang, 'safety.kpiTotalComplaints')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-slate-900">
            {allComplaints.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-amber-200 p-4">
          <div className="text-xs font-semibold text-amber-900">
            {t(lang, 'safety.kpiUnanswered')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-amber-700">
            {unansweredCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-red-200 p-4">
          <div className="text-xs font-semibold text-red-900">
            {t(lang, 'safety.kpiEscalatedSevere')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-red-700">
            {severeOrEscalatedCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200 p-4">
          <div className="text-xs font-semibold text-emerald-900">
            {t(lang, 'safety.kpiResolvedComplaints')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-emerald-700">
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* Multi-Filter Bar */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <Filter className="w-4 h-4 text-slate-500" aria-hidden="true" />
          <span>Filter Complaints</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            aria-label={t(lang, 'safety.filterCategory')}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ComplaintCategory | 'all')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
          >
            <option value="all">{t(lang, 'safety.filterCategory')}</option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(lang, `safety.categories.${cat}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t(lang, 'allDistricts')}
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value as DistrictName | 'all')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
          >
            <option value="all">{t(lang, 'allDistricts')}</option>
            {KERALA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {t(lang, `districts.${d}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t(lang, 'allProviders')}
            value={hirerFilter}
            onChange={(e) =>
              setHirerFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
          >
            <option value="all">{t(lang, 'allProviders')}</option>
            {hirers.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({t(lang, `districts.${h.district}`)})
              </option>
            ))}
          </select>

          <select
            aria-label={t(lang, 'safety.filterStatus')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ComplaintStatus | 'all')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
          >
            <option value="all">{t(lang, 'safety.filterStatus')}</option>
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t(lang, `safety.statuses.${st}`)}
              </option>
            ))}
          </select>

          <label className="min-h-[42px] px-3 rounded-xl border border-amber-200 bg-amber-50 flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={unansweredOnly}
              onChange={(e) => setUnansweredOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-700"
            />
            <span>{t(lang, 'safety.filterUnansweredOnly')}</span>
          </label>
        </div>
      </section>

      {/* Complaints List */}
      <div className="space-y-4">
        {filteredComplaints.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
            No complaints match the current filter.
          </div>
        ) : (
          filteredComplaints.map((c) => {
            const severe = isComplaintHighSeverity(c.category);
            const over48h = isComplaintOver48hUnanswered(c);
            return (
              <article
                key={c.id}
                className={`rounded-2xl bg-white border p-5 space-y-3.5 ${
                  severe && c.status !== 'resolved' ? 'border-red-200' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                        {c.complaint_code}
                      </span>
                      <ComplaintStatusBadge status={c.status} lang={lang} />
                      <ComplaintCategoryBadge category={c.category} lang={lang} />
                      {over48h && (
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-900 text-[11px] font-bold">
                          {t(lang, 'safety.over48hBadge')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <SkillIcon skill={c.skill_key} className="w-4 h-4 text-emerald-700" />
                      <span>{t(lang, `skills.${c.skill_key}`)}</span>
                      <span>·</span>
                      <span>{t(lang, `districts.${c.district}`)}</span>
                      <span className="font-mono-nums">· ₹{c.daily_wage.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="text-xs font-mono-nums text-slate-500">
                    {formatComplaintTimestamp(c.created_at)}
                  </div>
                </div>

                {/* Authorized Admin View of Worker + Hirer Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div>
                    <span className="text-slate-500">{t(lang, 'workerLabel')}: </span>
                    <strong className="text-slate-900">{c.worker_name}</strong>
                    {c.worker_phone && (
                      <span className="font-mono-nums text-slate-600"> · {c.worker_phone}</span>
                    )}
                    {c.anonymous_display && (
                      <span className="ml-1.5 text-[11px] font-semibold text-amber-800">
                        (Anonymous to hirer)
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500">{t(lang, 'hirerLabel')}: </span>
                    <strong className="text-slate-900">{c.hirer_name}</strong>
                    {c.hirer_phone && (
                      <span className="font-mono-nums text-slate-600"> · {c.hirer_phone}</span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-800">{c.description}</p>

                {c.evidence_url && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>{c.evidence_name || t(lang, 'safety.evidenceAttachedLabel')}</span>
                  </div>
                )}

                {c.resolution_notes && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>{t(lang, 'safety.statuses.resolved')}: </strong>
                      {c.resolution_notes}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveComplaintId(c.id)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Investigate / Record Resolution</span>
                  </button>

                  {severe && c.status !== 'resolved' && c.status !== 'escalated' && (
                    <button
                      type="button"
                      onClick={() => handleQuickEscalate(c.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-bold hover:bg-red-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'safety.escalateBtn')}</span>
                    </button>
                  )}

                  {c.status === 'escalated' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Requires Final Resolution</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      <ComplaintDetailModal
        complaint={activeComplaint}
        lang={lang}
        viewerRole="admin"
        viewerId={currentUser.id}
        onClose={() => {
          setActiveComplaintId(null);
          onClearSelectedComplaint();
        }}
        onUpdated={onDataChanged}
      />
    </div>
  );
};
