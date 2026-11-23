import React from 'react';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { LANGUAGES, t } from '../i18n';
import { ConfirmationCard, LangCode } from '../types';
import { SkillIcon } from './SkillIcon';

interface BilingualConfirmationCardProps {
  card: ConfirmationCard;
  hirerName: string;
  workerName: string;
  contactPhone?: string;
  viewerLang: LangCode;
  onReportProblem?: () => void;
}

export const BilingualConfirmationCard: React.FC<BilingualConfirmationCardProps> = ({
  card,
  hirerName,
  workerName,
  contactPhone,
  viewerLang,
  onReportProblem,
}) => {
  const primaryLang = card.hirerLang;
  const secondaryLang = card.workerLang === card.hirerLang ? 'en' : card.workerLang;

  const langLabel = (code: LangCode) =>
    LANGUAGES.find((l) => l.code === code)?.label || code.toUpperCase();

  return (
    <div className="rounded-2xl bg-white border border-emerald-200 shadow-sm overflow-hidden">
      {/* Header Banner */}
      <div className="bg-emerald-900 text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-bold leading-tight">
              {t(viewerLang, 'confirmationTitle')}
            </h4>
            <p className="text-xs text-emerald-200">{t(viewerLang, 'confirmationSubtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-xs font-semibold bg-emerald-800 px-2.5 py-1 rounded-md text-emerald-100">
            {card.id}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            title={t(viewerLang, 'printRecord')}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md bg-emerald-800/80 hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t(viewerLang, 'printRecord')}</span>
          </button>
        </div>
      </div>

      {/* Agreed Wage & Direct Pay Banner */}
      <div className="px-4 py-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-emerald-900">
            {t(primaryLang, 'agreedDailyWage')} / {t(secondaryLang, 'agreedDailyWage')}
          </div>
          <div className="mt-0.5 font-mono-nums text-2xl font-bold text-slate-900">
            ₹{card.agreedWage.toLocaleString('en-IN')}
            <span className="text-sm font-medium text-slate-600">
              {' '}
              {t(viewerLang, 'perDay')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
            <Banknote className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{t(viewerLang, 'directPayBadge')}</span>
          </div>

          {contactPhone && (
            <a
              href={`tel:${contactPhone}`}
              className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono-nums">{contactPhone}</span>
            </a>
          )}
        </div>
      </div>

      {/* Bilingual Side-by-Side Written Record */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {[primaryLang, secondaryLang].map((code, idx) => (
          <div key={`${code}-${idx}`} className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800">
                {idx === 0 ? t(code, 'hirerLabel') : t(code, 'workerLabel')} ({langLabel(code)})
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {idx === 0 ? hirerName : workerName}
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SkillIcon skill={card.skillKey} className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{t(code, `skills.${card.skillKey}`)}</span>
            </div>

            <div className="space-y-1 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  {t(code, 'locationLabel')}:{' '}
                  <strong className="text-slate-900">
                    {t(code, `districts.${card.district}`)}
                    {card.siteArea ? ` (${card.siteArea})` : ''}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  {t(code, 'workDateLabel')}:{' '}
                  <strong className="font-mono-nums text-slate-900">{card.workDate}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{t(code, 'directPayBadge')}</span>
              </div>
            </div>

            {card.perks.length > 0 && (
              <div className="pt-1 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{t(code, 'perksLabel')}: </span>
                {card.perks.map((p) => t(code, `perks.${p}`)).join(' · ')}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Zero Confusion Footer + Report a Problem Action */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-600">{t(viewerLang, 'zeroConfusionNote')}</span>
        {onReportProblem && (
          <button
            type="button"
            onClick={onReportProblem}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg border border-red-300 bg-red-50 text-xs font-bold text-red-800 hover:bg-red-100 cursor-pointer shrink-0"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(viewerLang, 'safety.reportProblemBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
