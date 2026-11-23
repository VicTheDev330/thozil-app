import React, { useEffect, useState } from 'react';
import { Briefcase, HardHat, ShieldAlert, X } from 'lucide-react';
import { LANGUAGES, t } from '../i18n';
import {
  HIRER_TYPES,
  KERALA_DISTRICTS,
  SKILL_KEYS,
  RoleMismatchError,
  dataService,
} from '../services/dataService';
import {
  DistrictName,
  HirerType,
  LangCode,
  SkillKey,
  User,
  UserRole,
  WorkerProfile,
} from '../types';

interface AuthModalProps {
  isOpen: boolean;
  portalRole: UserRole;
  lang: LangCode;
  onClose: () => void;
  onSwitchPortalRole: (role: UserRole) => void;
  onAuthenticated: (user: Omit<User, 'password_hash'>, profile: WorkerProfile | null) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  portalRole,
  lang,
  onClose,
  onSwitchPortalRole,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState(
    portalRole === 'admin'
      ? '9847000099'
      : portalRole === 'hirer'
        ? '9847000001'
        : '9847000002'
  );
  const [password, setPassword] = useState('thozhil123');
  const [name, setName] = useState('');
  const [hirerType, setHirerType] = useState<HirerType>('homeowner');
  const [preferredLang, setPreferredLang] = useState<LangCode>(lang);
  const [district, setDistrict] = useState<DistrictName>('Palakkad');
  const [homeState, setHomeState] = useState('Kerala');
  const [skills, setSkills] = useState<SkillKey[]>(['helper']);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setPreferredLang(lang);
    if (portalRole === 'admin') {
      setMode('login');
    }
    if (mode === 'login' || portalRole === 'admin') {
      setPhone(
        portalRole === 'admin'
          ? '9847000099'
          : portalRole === 'hirer'
            ? '9847000001'
            : '9847000002'
      );
      setPassword('thozhil123');
    }
  }, [portalRole, mode, isOpen, lang]);

  if (!isOpen) return null;

  const toggleSkill = (skill: SkillKey) => {
    setSkills((prev) =>
      prev.includes(skill)
        ? prev.length > 1
          ? prev.filter((s) => s !== skill)
          : prev
        : [...prev, skill]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login' || portalRole === 'admin') {
        const res = dataService.login(phone, password, portalRole);
        onAuthenticated(res.user, res.profile);
        onClose();
      } else {
        const res = dataService.register({
          name,
          phone,
          password,
          role: portalRole,
          hirer_type: portalRole === 'hirer' ? hirerType : undefined,
          preferred_lang: preferredLang,
          district,
          skills,
          homeState,
        });
        onAuthenticated(res.user, res.profile);
        onClose();
      }
    } catch (err) {
      if (err instanceof RoleMismatchError) {
        setError(
          err.actualRole === 'admin'
            ? t(lang, 'roleMismatchToAdmin')
            : err.actualRole === 'hirer'
              ? t(lang, 'roleMismatchToHirer')
              : t(lang, 'roleMismatchToWorker')
        );
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed');
      }
    }
  };

  const isWorkerPortal = portalRole === 'worker';
  const isAdminPortal = portalRole === 'admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl">
        {/* Portal Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isAdminPortal
                  ? 'bg-red-50 text-red-700'
                  : isWorkerPortal
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-900'
              }`}
            >
              {isAdminPortal ? (
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              ) : isWorkerPortal ? (
                <HardHat className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isAdminPortal
                  ? t(lang, 'adminLoginBtn')
                  : isWorkerPortal
                    ? t(lang, 'workerPortalTitle')
                    : t(lang, 'hirerPortalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onSwitchPortalRole(isWorkerPortal ? 'hirer' : 'worker')}
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                {isWorkerPortal ? t(lang, 'hirerLoginBtn') : t(lang, 'workerLoginBtn')} →
              </button>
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

        {/* Sign In / Create Account Tabs (Admin is Sign-In only) */}
        {!isAdminPortal && (
          <div className="mt-4 flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 min-h-[40px] px-4 py-1.5 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t(lang, 'authLoginTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setPhone('');
                setPassword('');
                setError('');
              }}
              className={`flex-1 min-h-[40px] px-4 py-1.5 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t(lang, 'authRegisterTab')}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          {mode === 'register' && !isAdminPortal && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'fullNameLabel')}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'phoneLabel')}
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={
                isAdminPortal ? '9847000099' : isWorkerPortal ? '9847000002' : '9847000001'
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'passwordLabel')}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {(mode === 'login' || isAdminPortal) && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">{t(lang, 'demoCredentialsHint')}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPhone(
                      isAdminPortal ? '9847000099' : isWorkerPortal ? '9847000002' : '9847000001'
                    );
                    setPassword('thozhil123');
                  }}
                  className="font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  {isAdminPortal
                    ? 'Fill Admin (9847000099)'
                    : isWorkerPortal
                      ? t(lang, 'demoQuickFillWorker')
                      : t(lang, 'demoQuickFillHirer')}
                </button>
              </div>
            )}
          </div>

          {mode === 'register' && !isAdminPortal && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'preferredLangLabel')}
                  </label>
                  <select
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as LangCode)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'locationLabel')}
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value as DistrictName)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900"
                  >
                    {KERALA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {t(lang, `districts.${d}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isWorkerPortal ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t(lang, 'homeStateInputLabel')}
                    </label>
                    <input
                      type="text"
                      value={homeState}
                      onChange={(e) => setHomeState(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t(lang, 'selectSkillLabel')}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {SKILL_KEYS.map((sk) => {
                        const selected = skills.includes(sk);
                        return (
                          <button
                            key={sk}
                            type="button"
                            onClick={() => toggleSkill(sk)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              selected
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            {t(lang, `skills.${sk}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'hirerTypeLabel')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {HIRER_TYPES.map((ht) => (
                      <button
                        key={ht}
                        type="button"
                        onClick={() => setHirerType(ht)}
                        className={`min-h-[42px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          hirerType === ht
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {t(lang, `hirerTypes.${ht}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            className={`w-full min-h-[48px] rounded-xl text-white text-sm font-bold transition-colors cursor-pointer ${
              isAdminPortal
                ? 'bg-red-700 hover:bg-red-800'
                : isWorkerPortal
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {mode === 'login' || isAdminPortal ? t(lang, 'submitLogin') : t(lang, 'submitRegister')}
          </button>
        </form>
      </div>
    </div>
  );
};
