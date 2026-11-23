import React from 'react';
import { RotateCcw, UserCheck } from 'lucide-react';
import { t } from '../i18n';
import { dataService } from '../services/dataService';
import { LangCode, User } from '../types';

interface DemoQuickSwitchProps {
  lang: LangCode;
  currentUser: Omit<User, 'password_hash'> | null;
  onSwitchPersona: (userId: number) => void;
  onResetDemo: () => void;
}

export const DemoQuickSwitch: React.FC<DemoQuickSwitchProps> = ({
  lang,
  currentUser,
  onSwitchPersona,
  onResetDemo,
}) => {
  const personas = dataService.getDemoPersonas();

  return (
    <section
      aria-label={t(lang, 'demoBarTitle')}
      className="bg-slate-900 text-slate-100 border-b border-slate-800"
    >
      <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
            {t(lang, 'demoBarTitle')}:
          </span>

          <div className="flex items-center gap-2">
            {personas.map((p) => {
              const active = currentUser?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchPersona(p.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {active && <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{p.name}</span>
                  <span className="text-slate-300/80 font-normal hidden sm:inline">
                    · {t(lang, p.tagKey)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t(lang, 'resetDemo')}</span>
        </button>
      </div>
    </section>
  );
};
