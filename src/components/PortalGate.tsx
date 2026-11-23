import React from 'react';
import { ArrowRight, Briefcase, HardHat, ShieldCheck, Banknote } from 'lucide-react';
import { t } from '../i18n';
import { LangCode, UserRole } from '../types';

interface PortalGateProps {
  lang: LangCode;
  onSelectPortal: (role: UserRole) => void;
  onBrowsePublic: () => void;
}

export const PortalGate: React.FC<PortalGateProps> = ({
  lang,
  onSelectPortal,
  onBrowsePublic,
}) => {
  return (
    <div className="space-y-8 py-4 sm:py-8">
      <div className="max-w-2xl space-y-2.5">
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          {t(lang, 'portalHeroTitle')}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          {t(lang, 'portalHeroSubtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Worker Portal Card */}
        <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <HardHat className="w-6 h-6" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-slate-900">
                {t(lang, 'workerPortalTitle')}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t(lang, 'workerPortalSubtitle')}
              </p>
            </div>

            <div className="pt-2 space-y-2 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{t(lang, 'fairWageBadge')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{t(lang, 'directPayBadge')}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectPortal('worker')}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <span>{t(lang, 'workerPortalCta')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </section>

        {/* Hirer / Job Provider Portal Card */}
        <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center">
              <Briefcase className="w-6 h-6" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-slate-900">
                {t(lang, 'hirerPortalTitle')}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t(lang, 'hirerPortalSubtitle')}
              </p>
            </div>

            <div className="pt-2 text-xs text-slate-600">
              {t(lang, 'hirerTypes.homeowner')} · {t(lang, 'hirerTypes.farmer')} ·{' '}
              {t(lang, 'hirerTypes.shop')} · {t(lang, 'hirerTypes.contractor')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectPortal('hirer')}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>{t(lang, 'hirerPortalCta')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBrowsePublic}
          className="text-sm font-semibold text-emerald-800 hover:underline cursor-pointer"
        >
          {t(lang, 'browseOpenJobsLink')} →
        </button>

        <button
          type="button"
          onClick={() => onSelectPortal('admin')}
          className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
        >
          {t(lang, 'adminLoginBtn')} →
        </button>
      </div>
    </div>
  );
};
