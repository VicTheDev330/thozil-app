import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  MessageSquare,
  Send,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import {
  dataService,
  isComplaintHighSeverity,
  isComplaintOver48hUnanswered,
} from '../services/dataService';
import { EnrichedComplaint, LangCode, UserRole } from '../types';
import {
  ComplaintCategoryBadge,
  ComplaintStatusBadge,
  formatComplaintTimestamp,
} from './ComplaintBadges';
import { SkillIcon } from './SkillIcon';

interface ComplaintDetailModalProps {
  complaint: EnrichedComplaint | null;
  lang: LangCode;
  viewerRole: UserRole;
  viewerId: number;
  onClose: () => void;
  onUpdated: () => void;
}

export const ComplaintDetailModal: React.FC<ComplaintDetailModalProps> = ({
  complaint,
  lang,
  viewerRole,
  viewerId,
  onClose,
  onUpdated,
}) => {
  const [replyText, setReplyText] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [showResolveBox, setShowResolveBox] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [showEscalateBox, setShowEscalateBox] = useState(false);
  const [adminNotes, setAdminNotes] = useState(complaint?.admin_notes || '');
  const [error, setError] = useState('');

  if (!complaint) return null;

  const isSevere = isComplaintHighSeverity(complaint.category);
  const over48h = isComplaintOver48hUnanswered(complaint);
  const isResolved = complaint.status === 'resolved';

  const handleAcknowledge = () => {
    setError('');
    try {
      dataService.acknowledgeComplaint(complaint.id, viewerId);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge');
    }
  };

  const handleRespond = (requestAdditionalInfo = false) => {
    setError('');
    try {
      dataService.respondToComplaint(complaint.id, viewerId, viewerRole, {
        message: replyText,
        requestAdditionalInfo,
      });
      setReplyText('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send response');
    }
  };

  const handleEscalate = () => {
    setError('');
    try {
      dataService.escalateComplaint(complaint.id, viewerId, viewerRole, escalateReason);
      setShowEscalateBox(false);
      setEscalateReason('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to escalate');
    }
  };

  const handleResolve = () => {
    setError('');
    try {
      dataService.resolveComplaint(
        complaint.id,
        viewerId,
        viewerRole,
        resolutionText,
        viewerRole === 'admin' ? adminNotes : undefined
      );
      setShowResolveBox(false);
      setResolutionText('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark resolved');
    }
  };

  const handleSaveAdminNotes = (markUnderReview: boolean) => {
    setError('');
    try {
      dataService.updateAdminComplaintNotes(complaint.id, viewerId, adminNotes, markUnderReview);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save notes');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-nums text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                {complaint.complaint_code}
              </span>
              <ComplaintStatusBadge status={complaint.status} lang={lang} />
              <ComplaintCategoryBadge category={complaint.category} lang={lang} />
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 pt-1">
              <SkillIcon skill={complaint.skill_key} className="w-4 h-4 text-emerald-700" />
              <span>{t(lang, `skills.${complaint.skill_key}`)}</span>
              <span>·</span>
              <span>{t(lang, `districts.${complaint.district}`)}</span>
              <span className="font-mono-nums">· ₹{complaint.daily_wage.toLocaleString('en-IN')}</span>
            </div>
            <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
              <span>
                {t(lang, 'workerLabel')}: <strong className="text-slate-900">{complaint.worker_name}</strong>
              </span>
              <span>·</span>
              <span>
                {t(lang, 'hirerLabel')}: <strong className="text-slate-900">{complaint.hirer_name}</strong>
              </span>
              <span>·</span>
              <span className="font-mono-nums">
                {t(lang, 'safety.submittedOnLabel')}: {formatComplaintTimestamp(complaint.created_at)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(isSevere || over48h) && !isResolved && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>
                {over48h ? t(lang, 'safety.over48hBadge') : t(lang, 'safety.highSeverityBadge')}
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800">
            {error}
          </div>
        )}

        {/* Description & Expected Resolution */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <p className="text-sm text-slate-900 leading-relaxed">{complaint.description}</p>
          <div className="pt-2 border-t border-slate-200 text-xs">
            <span className="font-bold text-slate-700">{t(lang, 'safety.expectedLabel')}: </span>
            <span className="text-slate-900">{complaint.expected_resolution}</span>
          </div>
          {complaint.evidence_url && (
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-700">
                {t(lang, 'safety.evidenceAttachedLabel')}: {complaint.evidence_name || 'Attachment'}
              </div>
              {complaint.evidence_url.startsWith('data:image/') ? (
                <img
                  src={complaint.evidence_url}
                  alt={complaint.evidence_name || 'Complaint evidence'}
                  className="max-h-56 rounded-xl border border-slate-200 object-contain bg-white"
                />
              ) : (
                <a
                  href={complaint.evidence_url}
                  download={complaint.evidence_name || 'evidence.pdf'}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'safety.viewEvidenceBtn')}</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Visual Status Timeline */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>{t(lang, 'safety.timelineTitle')}</span>
          </h3>
          <ol className="space-y-2 pl-2 border-l border-slate-200 ml-2">
            {complaint.history.map((h) => (
              <li key={h.id} className="pl-3 relative text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {t(lang, `safety.statuses.${h.new_status}`)}
                  </span>
                  <span className="text-slate-500">· {h.changed_by_name}</span>
                  <span className="font-mono-nums text-[11px] text-slate-400">
                    {formatComplaintTimestamp(h.created_at)}
                  </span>
                </div>
                {h.remarks && <p className="text-slate-600 mt-0.5">{h.remarks}</p>}
              </li>
            ))}
          </ol>
        </section>

        {/* Structured Communication History */}
        <section className="space-y-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>{t(lang, 'safety.conversationTitle')}</span>
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>{t(lang, 'safety.privacyNote')}</span>
            </span>
          </div>

          {complaint.responses.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">{t(lang, 'safety.noMessagesYet')}</p>
          ) : (
            <div className="space-y-2.5">
              {complaint.responses.map((resp) => {
                const isHirer = resp.sender_role === 'hirer';
                const isAdminMsg = resp.sender_role === 'admin';
                return (
                  <div
                    key={resp.id}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      resp.response_type === 'resolution'
                        ? 'bg-emerald-50 border-emerald-200'
                        : isAdminMsg
                          ? 'bg-slate-900 text-white border-slate-900'
                          : isHirer
                            ? 'bg-sky-50/70 border-sky-200'
                            : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        {resp.sender_name}{' '}
                        {resp.response_type === 'info_request'
                          ? `(${t(lang, 'safety.requestInfoBtn')})`
                          : resp.response_type === 'resolution'
                            ? `(${t(lang, 'safety.statuses.resolved')})`
                            : ''}
                      </span>
                      <span
                        className={`font-mono-nums text-[11px] ${
                          isAdminMsg ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {formatComplaintTimestamp(resp.created_at)}
                      </span>
                    </div>
                    <p className={isAdminMsg ? 'text-slate-100' : 'text-slate-800'}>
                      {resp.message}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Reply / Action Controls */}
          {!isResolved && (
            <div className="space-y-3 pt-2">
              {viewerRole === 'hirer' &&
                (complaint.status === 'submitted' || complaint.status === 'delivered') && (
                  <button
                    type="button"
                    onClick={handleAcknowledge}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{t(lang, 'safety.acknowledgeBtn')}</span>
                  </button>
                )}

              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  viewerRole === 'hirer'
                    ? t(lang, 'safety.hirerResponsePlaceholder')
                    : t(lang, 'safety.replyPlaceholder')
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />

              <div className="flex flex-wrap gap-2">
                {viewerRole === 'hirer' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRespond(false)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'safety.submitResponseBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(true)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      {t(lang, 'safety.requestInfoBtn')}
                    </button>
                  </>
                )}

                {viewerRole === 'worker' && (
                  <button
                    type="button"
                    onClick={() => handleRespond(false)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'safety.sendReplyBtn')}</span>
                  </button>
                )}

                {(viewerRole === 'worker' || viewerRole === 'admin') &&
                  complaint.status !== 'escalated' && (
                    <button
                      type="button"
                      onClick={() => setShowEscalateBox((v) => !v)}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        isSevere || over48h
                          ? 'bg-red-700 text-white hover:bg-red-800'
                          : 'border border-red-300 bg-red-50 text-red-900 hover:bg-red-100'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'safety.escalateBtn')}</span>
                    </button>
                  )}

                {(viewerRole === 'hirer' || viewerRole === 'admin') && (
                  <button
                    type="button"
                    onClick={() => setShowResolveBox((v) => !v)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'safety.markResolvedBtn')}</span>
                  </button>
                )}
              </div>

              {showEscalateBox && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2.5">
                  <div className="text-xs font-bold text-red-900">
                    {t(lang, 'safety.escalatePromptTitle')}
                  </div>
                  <input
                    type="text"
                    value={escalateReason}
                    onChange={(e) => setEscalateReason(e.target.value)}
                    placeholder={t(lang, 'safety.escalateReasonPlaceholder')}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-red-300 bg-white text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleEscalate}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800 cursor-pointer"
                  >
                    {t(lang, 'safety.confirmEscalateBtn')}
                  </button>
                </div>
              )}

              {showResolveBox && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <label className="block text-xs font-bold text-emerald-950">
                    {t(lang, 'safety.resolutionNotesLabel')}
                  </label>
                  <textarea
                    rows={2}
                    value={resolutionText}
                    onChange={(e) => setResolutionText(e.target.value)}
                    placeholder={t(lang, 'safety.resolutionPlaceholder')}
                    className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleResolve}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer"
                  >
                    {t(lang, 'safety.confirmResolveBtn')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Admin Investigation Notes Panel */}
          {viewerRole === 'admin' && (
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 space-y-2.5">
              <label className="block text-xs font-bold text-slate-800">
                {t(lang, 'safety.adminNotesLabel')}
              </label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={t(lang, 'safety.adminNotesPlaceholder')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveAdminNotes(false)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'safety.saveAdminNotesBtn')}
                </button>
                {!isResolved && complaint.status !== 'under_review' && (
                  <button
                    type="button"
                    onClick={() => handleSaveAdminNotes(true)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    {t(lang, 'safety.markUnderReviewBtn')}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {viewerRole === 'hirer' && (
          <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
            {t(lang, 'safety.cannotDeleteNote')}
          </p>
        )}
      </div>
    </div>
  );
};
