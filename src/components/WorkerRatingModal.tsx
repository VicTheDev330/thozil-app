import React, { useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { t } from '../i18n';
import { REVIEW_TAGS } from '../services/dataService';
import { LangCode, ReviewTag } from '../types';

interface WorkerRatingModalProps {
  isOpen: boolean;
  step: 'confirm_payment' | 'rate';
  workerName: string;
  agreedWage: number;
  lang: LangCode;
  onClose: () => void;
  onConfirmPaymentSettled: () => void;
  onSubmitReview: (payload: { rating: number; tags: ReviewTag[]; comment: string }) => void;
}

export const WorkerRatingModal: React.FC<WorkerRatingModalProps> = ({
  isOpen,
  step,
  workerName,
  agreedWage,
  lang,
  onClose,
  onConfirmPaymentSettled,
  onSubmitReview,
}) => {
  const [paymentChecked, setPaymentChecked] = useState(false);
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<ReviewTag[]>(['punctual', 'skilled']);
  const [comment, setComment] = useState('');

  if (!isOpen) return null;

  const toggleTag = (tag: ReviewTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            {step === 'confirm_payment'
              ? t(lang, 'completeConfirmTitle')
              : t(lang, 'ratingModalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'confirm_payment' ? (
          <div className="mt-4 space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">{workerName}</span>
              <span className="font-mono-nums text-base font-bold text-slate-900">
                ₹{agreedWage.toLocaleString('en-IN')}
              </span>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 cursor-pointer min-h-[48px]">
              <input
                type="checkbox"
                checked={paymentChecked}
                onChange={(e) => setPaymentChecked(e.target.checked)}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {t(lang, 'paymentSettledCheckbox')}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {t(lang, 'paymentSettledHint')}
                </div>
              </div>
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                disabled={!paymentChecked}
                onClick={() => {
                  onConfirmPaymentSettled();
                  setPaymentChecked(false);
                }}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {t(lang, 'proceedToRate')}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitReview({ rating, tags: selectedTags, comment });
            }}
            className="mt-4 space-y-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {workerName} · {t(lang, 'paymentSettledCheckbox')}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                {t(lang, 'selectStars')}
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} stars`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-amber-50 transition-colors cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                {t(lang, 'selectTags')}
              </label>
              <div className="flex flex-wrap gap-2">
                {REVIEW_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {t(lang, `ratingTags.${tag}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t(lang, 'optionalNote')}
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t(lang, 'notePlaceholder')}
                className="w-full p-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              {t(lang, 'submitReview')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
