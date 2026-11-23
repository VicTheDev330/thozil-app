import React from 'react';
import { MapPin, MessageSquare, Star, X } from 'lucide-react';
import { t } from '../i18n';
import { dataService } from '../services/dataService';
import { LangCode } from '../types';

interface WorkerReviewDrawerProps {
  workerId: number | null;
  lang: LangCode;
  onClose: () => void;
  onMessageWorker?: (workerName: string) => void;
}

export const WorkerReviewDrawer: React.FC<WorkerReviewDrawerProps> = ({
  workerId,
  lang,
  onClose,
  onMessageWorker,
}) => {
  if (!workerId) return null;

  const { worker, profile, reviews } = dataService.getWorkerReviews(workerId);
  const workerName = worker?.name || 'Worker';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate">
              {workerName}
            </h3>
            <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
              <span>{t(lang, 'workerReviewsDrawerTitle')}</span>
              <span aria-hidden="true">·</span>
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{profile.homeState}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onMessageWorker && (
              <button
                type="button"
                onClick={() => onMessageWorker(workerName)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'chat.messageWorkerBtn')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'closeDrawer')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Summary + Breakdown Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200">
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-1.5">
                <Star className="w-6 h-6 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span className="font-mono-nums text-3xl font-bold text-slate-900">
                  {profile.totalRatings > 0 ? profile.averageRating.toFixed(1) : '—'}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {profile.totalRatings} {t(lang, 'jobsRated')}
              </p>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = profile.ratingBreakdown[star] || 0;
                const pct =
                  profile.totalRatings > 0 ? Math.round((count / profile.totalRatings) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-7 font-mono-nums font-semibold text-slate-700">{star}★</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right font-mono-nums text-slate-500">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Tags */}
          {profile.topTags.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-slate-700 mb-2">
                {t(lang, 'earnedTagsTitle')}
              </h4>
              <div className="flex flex-wrap gap-2">
                {profile.topTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800"
                  >
                    {t(lang, `ratingTags.${tag}`)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Review List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700">
              {t(lang, 'recentReviewsTitle')}
            </h4>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">{t(lang, 'noReviewsYet')}</p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="py-3 border-b border-slate-100 last:border-b-0 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{rev.hirerName}</span>
                    <span className="inline-flex items-center gap-1 font-mono-nums text-xs font-bold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {rev.rating}.0
                    </span>
                  </div>
                  {rev.tags.length > 0 && (
                    <div className="text-xs font-medium text-emerald-800">
                      {rev.tags.map((tg) => t(lang, `ratingTags.${tg}`)).join(' · ')}
                    </div>
                  )}
                  {rev.comment && <p className="text-sm text-slate-700">{rev.comment}</p>}
                  <p className="text-xs text-slate-400 font-mono-nums">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
