import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  EyeOff,
  FileText,
  Paperclip,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import {
  COMPLAINT_CATEGORIES,
  dataService,
  isComplaintHighSeverity,
} from '../services/dataService';
import {
  ComplaintCategory,
  EnrichedComplaint,
  LangCode,
  User,
  WorkerApplicationDetail,
} from '../types';

interface ReportProblemModalProps {
  isOpen: boolean;
  lang: LangCode;
  currentUser: Omit<User, 'password_hash'>;
  applications: WorkerApplicationDetail[];
  initialApplicationId?: number | null;
  onClose: () => void;
  onSubmitted: (complaint: EnrichedComplaint) => void;
}

export const ReportProblemModal: React.FC<ReportProblemModalProps> = ({
  isOpen,
  lang,
  currentUser,
  applications,
  initialApplicationId,
  onClose,
  onSubmitted,
}) => {
  const [selectedAppId, setSelectedAppId] = useState<number>(
    initialApplicationId || applications[0]?.id || 0
  );
  const [category, setCategory] = useState<ComplaintCategory>('unpaid_wages');
  const [description, setDescription] = useState('');
  const [expectedResolution, setExpectedResolution] = useState('');
  const [anonymousDisplay, setAnonymousDisplay] = useState(false);
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceName, setEvidenceName] = useState('');
  const [evidenceType, setEvidenceType] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultAppId =
      initialApplicationId && applications.some((a) => a.id === initialApplicationId)
        ? initialApplicationId
        : applications[0]?.id || 0;
    setSelectedAppId(defaultAppId);
    setCategory('unpaid_wages');
    setDescription('');
    setExpectedResolution('');
    setAnonymousDisplay(false);
    setEvidenceUrl('');
    setEvidenceName('');
    setEvidenceType('');
    setError('');
    setSubmitting(false);
    setIdempotencyKey(`cmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  }, [isOpen, initialApplicationId, applications]);

  if (!isOpen) return null;

  const selectedApp = applications.find((a) => a.id === selectedAppId) || null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Only JPG, PNG, WebP images or PDF documents are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('File size must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceUrl(reader.result);
        setEvidenceName(file.name);
        setEvidenceType(file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (!selectedApp) {
      setError(t(lang, 'safety.noEligibleJobs'));
      return;
    }
    setSubmitting(true);
    try {
      const created = dataService.createComplaint(currentUser.id, {
        applicationId: selectedApp.id,
        jobId: selectedApp.job_id,
        category,
        description,
        expectedResolution,
        evidenceUrl,
        evidenceName,
        evidenceType,
        anonymousDisplay,
        idempotencyKey,
      });
      onSubmitted(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit complaint');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {t(lang, 'safety.modalTitle')}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{t(lang, 'safety.modalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {applications.length === 0 ? (
          <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-2">
            <p className="font-semibold">{t(lang, 'safety.noEligibleJobs')}</p>
            <p className="text-xs text-amber-800">{t(lang, 'safety.applyToReportHint')}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. Related Job */}
            <div>
              <label
                htmlFor="complaint-job-select"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {t(lang, 'safety.selectJobLabel')}
              </label>
              <select
                id="complaint-job-select"
                value={selectedAppId}
                onChange={(e) => setSelectedAppId(Number(e.target.value))}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {applications.map((app) => (
                  <option key={app.id} value={app.id}>
                    {t(lang, `skills.${app.skill_key}`)} · {app.hirer_name} ·{' '}
                    {t(lang, `districts.${app.district}`)} · ₹{app.daily_wage} (
                    {t(lang, `status.${app.status}`)})
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Complaint Category */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                {t(lang, 'safety.selectCategoryLabel')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMPLAINT_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  const severe = isComplaintHighSeverity(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                        selected
                          ? severe
                            ? 'border-red-700 bg-red-700 text-white'
                            : 'border-amber-700 bg-amber-700 text-white'
                          : severe
                            ? 'border-red-200 bg-red-50/50 text-red-900 hover:bg-red-50'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t(lang, `safety.categories.${cat}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Description */}
            <div>
              <label
                htmlFor="complaint-description"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {t(lang, 'safety.descriptionLabel')}
              </label>
              <textarea
                id="complaint-description"
                rows={3}
                required
                minLength={10}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t(lang, 'safety.descriptionPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            {/* 4. Expected Resolution */}
            <div>
              <label
                htmlFor="complaint-expected-resolution"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {t(lang, 'safety.expectedResolutionLabel')}
              </label>
              <input
                id="complaint-expected-resolution"
                type="text"
                required
                minLength={3}
                maxLength={500}
                value={expectedResolution}
                onChange={(e) => setExpectedResolution(e.target.value)}
                placeholder={t(lang, 'safety.expectedResolutionPlaceholder')}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            {/* 5. Optional Evidence Upload */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                {t(lang, 'safety.evidenceLabel')}
              </label>
              {!evidenceUrl ? (
                <label className="min-h-[46px] px-4 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <Paperclip className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>{t(lang, 'safety.uploadEvidenceBtn')}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {evidenceType.startsWith('image/') ? (
                      <img
                        src={evidenceUrl}
                        alt={evidenceName}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <FileText className="w-5 h-5 text-slate-600 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-xs font-semibold text-slate-800 truncate">
                      {evidenceName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEvidenceUrl('');
                      setEvidenceName('');
                      setEvidenceType('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'safety.removeEvidenceBtn')}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Anonymous Option */}
            <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={anonymousDisplay}
                onChange={(e) => setAnonymousDisplay(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <EyeOff className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>{t(lang, 'safety.anonymousToggle')}</span>
                </div>
                <p className="text-[11px] text-slate-600">{t(lang, 'safety.anonymousHint')}</p>
              </div>
            </label>

            {/* Auto-attached Metadata Preview */}
            {selectedApp && (
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 text-[11px] text-slate-700 flex flex-wrap gap-x-3 gap-y-1 font-mono-nums">
                <span>
                  {t(lang, 'safety.autoAttachedLabel')}: Job #{selectedApp.job_id}
                </span>
                <span>·</span>
                <span>
                  {t(lang, 'hirerLabel')}: {selectedApp.hirer_name}
                </span>
                <span>·</span>
                <span>
                  {t(lang, 'workerLabel')}: {currentUser.name}
                </span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="sm:w-1/3 min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="sm:w-2/3 min-h-[46px] px-5 py-2 rounded-xl bg-red-700 text-white text-sm font-bold hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? t(lang, 'safety.submittingBtn') : t(lang, 'safety.submitComplaintBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
