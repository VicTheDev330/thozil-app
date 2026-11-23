import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Banknote,
  BedDouble,
  Briefcase,
  Bus,
  Calendar,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  FileText,
  Info,
  List,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Star,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { t } from '../i18n';
import { useFirebase } from '../contexts/FirebaseContext';
import { chatService } from '../services/chatService';
import {
  KERALA_DISTRICTS,
  PERK_KEYS,
  SKILL_KEYS,
  dataService,
  isComplaintHighSeverity,
  isComplaintOver48hUnanswered,
} from '../services/dataService';
import {
  ChatLaunchIntent,
  DistrictName,
  EnrichedComplaint,
  EnrichedJob,
  FirestoreJobItem,
  HirerType,
  LangCode,
  PerkKey,
  SkillKey,
  User,
  WorkerProfile,
} from '../types';
import {
  DISTANCE_FILTER_OPTIONS,
  DISTRICT_CENTERS,
  formatDistanceKm,
} from '../utils/keralaGeo';
import { BilingualConfirmationCard } from './BilingualConfirmationCard';
import {
  ComplaintCategoryBadge,
  ComplaintStatusBadge,
  formatComplaintTimestamp,
} from './ComplaintBadges';
import { ComplaintDetailModal } from './ComplaintDetailModal';
import { ReportProblemModal } from './ReportProblemModal';
import { SkillIcon } from './SkillIcon';
import { JobDetailsMap } from './maps/JobDetailsMap';
import { JobInteractiveMap } from './maps/JobInteractiveMap';

interface WorkerViewProps {
  lang: LangCode;
  activeTab: 'discover' | 'near-me' | 'my-jobs' | 'complaints' | 'profile';
  currentUser: Omit<User, 'password_hash'> | null;
  workerProfile: WorkerProfile | null;
  refreshTick: number;
  selectedComplaintId?: number | null;
  onClearSelectedComplaint?: () => void;
  onRequireAuth: () => void;
  onDataChanged: (updatedUser?: Omit<User, 'password_hash'>) => void;
  onSelectTab: (tab: 'discover' | 'near-me' | 'my-jobs' | 'complaints' | 'profile') => void;
  onOpenChat?: (intent: ChatLaunchIntent) => void;
}

interface JobDetailTarget {
  jobId: number;
  skillKey: SkillKey;
  district: DistrictName;
  siteArea?: string;
  fullAddress?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  workNote?: string;
  workDate?: string;
  dailyWage: number;
  perks: PerkKey[];
  fairWageBadge: boolean;
  hirerName: string;
  hirerType?: HirerType;
  workersNeeded: number;
  acceptedCount?: number;
  userApplied?: boolean;
  applicationId?: number;
}

const PerkBadge: React.FC<{ perk: PerkKey; lang: LangCode }> = ({ perk, lang }) => {
  const Icon = perk === 'food' ? Utensils : perk === 'stay' ? BedDouble : Bus;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
      <Icon className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
      <span>{t(lang, `perks.${perk}`)}</span>
    </span>
  );
};

export const WorkerView: React.FC<WorkerViewProps> = ({
  lang,
  activeTab,
  currentUser,
  workerProfile,
  selectedComplaintId = null,
  onClearSelectedComplaint,
  onRequireAuth,
  onDataChanged,
  onSelectTab,
  onOpenChat,
}) => {
  const { firebaseUser, chatProfile, firestoreJobs, firestoreApplications } = useFirebase();
  const [applyingLiveId, setApplyingLiveId] = useState<string | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<SkillKey | 'all'>('all');
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictName | 'all'>('all');
  const [selectedHirerId, setSelectedHirerId] = useState<number | 'all'>('all');
  const [fairOnly, setFairOnly] = useState<boolean>(false);
  const [perkFilter, setPerkFilter] = useState<PerkKey | 'all'>('all');
  const [minWageFilter, setMinWageFilter] = useState<number>(0);
  const [availableOnly, setAvailableOnly] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<'fair_first' | 'highest_wage' | 'newest' | 'distance'>('newest');
  const [toast, setToast] = useState<string | null>(null);

  // Near Me Map & Worker Location state (never requested until user clicks Find Jobs Near Me)
  const [nearMeMode, setNearMeMode] = useState<'map' | 'list'>('map');
  const [workerLocation, setWorkerLocation] = useState<{
    lat: number;
    lng: number;
    source: 'gps' | 'manual';
    district?: DistrictName;
    townName?: string;
  } | null>(null);
  const [locatingGeo, setLocatingGeo] = useState<boolean>(false);
  const [geoPermissionDenied, setGeoPermissionDenied] = useState<boolean>(false);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [manualDistrict, setManualDistrict] = useState<DistrictName>(
    currentUser?.district || 'Palakkad'
  );
  const [manualTownIndex, setManualTownIndex] = useState<number>(0);
  const [selectedMapJobId, setSelectedMapJobId] = useState<number | null>(null);

  // Complaint & Job Details modals
  const [reportModal, setReportModal] = useState<{ open: boolean; applicationId?: number | null }>({
    open: false,
    applicationId: null,
  });
  const [activeComplaintId, setActiveComplaintId] = useState<number | null>(null);
  const [detailJob, setDetailJob] = useState<JobDetailTarget | null>(null);

  // Profile editor state
  const [editSkills, setEditSkills] = useState<SkillKey[]>(workerProfile?.skills || ['helper']);
  const [editDistrict, setEditDistrict] = useState<DistrictName>(
    currentUser?.district || 'Palakkad'
  );

  useEffect(() => {
    if (workerProfile) setEditSkills(workerProfile.skills);
    if (currentUser) {
      setEditDistrict(currentUser.district);
      setManualDistrict(currentUser.district);
    }
  }, [currentUser, workerProfile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const activeProviders = dataService.listActiveHirersWithCounts();
  const districtCounts = dataService.getDistrictJobCounts();

  const openJobs = dataService.listOpenJobs({
    skill: selectedSkill,
    district: selectedDistrict,
    hirerId: selectedHirerId,
    fairOnly,
    perk: perkFilter,
    minWage: minWageFilter,
    availableOnly,
    workerLat: workerLocation?.lat ?? null,
    workerLng: workerLocation?.lng ?? null,
    maxDistanceKm: activeTab === 'near-me' ? maxDistanceKm : null,
    sortBy,
    currentUserId: currentUser?.id,
  });

  const selectedMapJob: EnrichedJob | null =
    selectedMapJobId !== null ? openJobs.find((j) => j.id === selectedMapJobId) || null : null;

  const handleRequestWorkerLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoPermissionDenied(true);
      const town = DISTRICT_CENTERS[manualDistrict]?.sampleTowns[manualTownIndex];
      if (town) {
        setWorkerLocation({
          lat: town.lat,
          lng: town.lng,
          source: 'manual',
          district: manualDistrict,
          townName: town.name,
        });
      }
      return;
    }

    setLocatingGeo(true);
    setGeoPermissionDenied(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGeo(false);
        setWorkerLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          source: 'gps',
        });
        setSortBy('distance');
        if (!maxDistanceKm) setMaxDistanceKm(20);
      },
      () => {
        setLocatingGeo(false);
        setGeoPermissionDenied(true);
        const town = DISTRICT_CENTERS[manualDistrict]?.sampleTowns[manualTownIndex];
        if (town) {
          setWorkerLocation({
            lat: town.lat,
            lng: town.lng,
            source: 'manual',
            district: manualDistrict,
            townName: town.name,
          });
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
    );
  };

  const handleApplyManualLocation = (d: DistrictName, townIdx: number) => {
    setManualDistrict(d);
    setManualTownIndex(townIdx);
    const meta = DISTRICT_CENTERS[d] || DISTRICT_CENTERS.Palakkad;
    const town = meta.sampleTowns[townIdx] || meta.sampleTowns[0];
    setWorkerLocation({
      lat: town ? town.lat : meta.lat,
      lng: town ? town.lng : meta.lng,
      source: 'manual',
      district: d,
      townName: town?.name || d,
    });
    setSortBy('distance');
  };

  const openJobDetailFromEnriched = (job: EnrichedJob) => {
    const matchingApp = myApplications.find((a) => a.job_id === job.id);
    setDetailJob({
      jobId: job.id,
      skillKey: job.skill_key,
      district: job.district,
      siteArea: job.site_area,
      fullAddress: job.full_address,
      landmark: job.landmark,
      latitude: job.latitude ?? null,
      longitude: job.longitude ?? null,
      workNote: job.work_note,
      workDate: job.work_date,
      dailyWage: job.daily_wage,
      perks: job.perks,
      fairWageBadge: job.fair_wage_badge,
      hirerName: job.hirer_name,
      hirerType: job.hirer_type,
      workersNeeded: job.workers_needed,
      acceptedCount: job.accepted_count,
      userApplied: job.user_applied,
      applicationId: matchingApp?.id,
    });
  };

  const myApplications =
    currentUser?.role === 'worker' ? dataService.getWorkerApplications(currentUser.id) : [];

  const myComplaints =
    currentUser?.role === 'worker' ? dataService.getWorkerComplaints(currentUser.id) : [];

  const effectiveComplaintId = selectedComplaintId ?? activeComplaintId;
  const activeComplaint: EnrichedComplaint | null = effectiveComplaintId
    ? myComplaints.find((c) => c.id === effectiveComplaintId) || null
    : null;

  const reviewBundle =
    currentUser?.role === 'worker' ? dataService.getWorkerReviews(currentUser.id) : null;

  const completedApps = myApplications.filter((a) => a.status === 'completed');
  const totalSettledWages = completedApps.reduce((sum, a) => sum + a.daily_wage, 0);

  const openReportModal = (applicationId?: number | null) => {
    if (!currentUser || currentUser.role !== 'worker') {
      onRequireAuth();
      return;
    }
    setReportModal({ open: true, applicationId: applicationId ?? null });
  };

  const handleApply = (jobId: number) => {
    if (!currentUser || currentUser.role !== 'worker') {
      onRequireAuth();
      return;
    }
    try {
      dataService.applyToJob(jobId, currentUser.id);
      showToast(t(lang, 'appliedLabel'));
      onDataChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to apply');
    }
  };

  const handleWithdraw = (applicationId: number) => {
    if (!currentUser) return;
    try {
      dataService.withdrawApplication(applicationId, currentUser.id);
      onDataChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to withdraw');
    }
  };

  const handleToggleAvailability = () => {
    if (!currentUser || !workerProfile) return;
    dataService.toggleAvailability(currentUser.id, !workerProfile.availableToday);
    onDataChanged();
  };

  const handleToggleEditSkill = (sk: SkillKey) => {
    setEditSkills((prev) =>
      prev.includes(sk) ? (prev.length > 1 ? prev.filter((s) => s !== sk) : prev) : [...prev, sk]
    );
  };

  const handleSaveWorkerProfile = () => {
    if (!currentUser) return;
    const res = dataService.updateWorkerProfile(currentUser.id, {
      skills: editSkills,
      district: editDistrict,
    });
    showToast(t(lang, 'profileSavedToast'));
    onDataChanged(res.user || undefined);
  };

  const myFirestoreApps =
    chatProfile?.role === 'worker'
      ? firestoreApplications.filter((a) => a.workerUid === chatProfile.uid)
      : [];

  const liveOpenJobs = firestoreJobs.filter((j) => {
    if (j.status !== 'open') return false;
    if (firebaseUser && j.hirerUid === firebaseUser.uid) return false;
    if (selectedSkill !== 'all' && j.skillKey !== selectedSkill) return false;
    if (selectedDistrict !== 'all' && j.district !== selectedDistrict) return false;
    if (minWageFilter > 0 && j.dailyWage < minWageFilter) return false;
    return true;
  });

  const handleApplyLiveJob = async (job: FirestoreJobItem) => {
    if (!chatProfile || chatProfile.role !== 'worker') {
      onOpenChat?.({
        jobId: job.jobId,
        jobTitle: `${t(lang, `skills.${job.skillKey}`)} · ${job.district}`,
        partnerUid: job.hirerUid,
        partnerName: job.hirerName,
        partnerRole: 'hirer',
        partnerImage: job.hirerImage,
      });
      return;
    }
    setApplyingLiveId(job.jobId);
    try {
      await chatService.applyToFirestoreJob(chatProfile, job);
      showToast(t(lang, 'chat.appliedLiveBadge'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to apply');
    } finally {
      setApplyingLiveId(null);
    }
  };

  const renderMyJobsTab = () => (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          {t(lang, 'myJobsTitle')}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {currentUser?.role === 'worker' && myApplications.length > 0 && (
            <button
              type="button"
              onClick={() => openReportModal(myApplications[0].id)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-bold text-red-800 hover:bg-red-100 cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, 'safety.reportProblemBtn')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('discover')}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {t(lang, 'navDiscover')}
          </button>
        </div>
      </div>

      {myFirestoreApps.length > 0 && (
        <section className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>
              {t(lang, 'chat.appliedLiveBadge')} ({myFirestoreApps.length})
            </span>
          </div>
          <div className="space-y-2.5">
            {myFirestoreApps.map((fsApp) => {
              const matchingJob = firestoreJobs.find((j) => j.jobId === fsApp.jobId);
              const hirerDisplayName = matchingJob?.hirerName || 'Job Provider';
              return (
                <div
                  key={fsApp.applicationId}
                  className="rounded-xl bg-white border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {t(lang, `skills.${fsApp.skillKey}`)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                        {t(lang, `status.${fsApp.status}`)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {fsApp.jobDistrict} · {t(lang, 'postedBy')} {hirerDisplayName} ·{' '}
                      <span className="font-mono-nums font-semibold">
                        ₹{fsApp.dailyWage.toLocaleString('en-IN')}
                      </span>
                    </p>
                  </div>

                  {onOpenChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChat({
                          jobId: fsApp.jobId,
                          jobTitle: `${t(lang, `skills.${fsApp.skillKey}`)} · ${fsApp.jobDistrict}`,
                          partnerUid: fsApp.hirerUid,
                          partnerName: hirerDisplayName,
                          partnerRole: 'hirer',
                          partnerImage: matchingJob?.hirerImage,
                        })
                      }
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'chat.messageHirerBtn')}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!currentUser ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
          <p className="text-sm text-slate-600">{t(lang, 'noApplicationsYet')}</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold cursor-pointer"
          >
            {t(lang, 'workerLoginBtn')}
          </button>
        </div>
      ) : myApplications.length === 0 ? (
        myFirestoreApps.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
            <p className="text-sm text-slate-600">{t(lang, 'noApplicationsYet')}</p>
            <button
              type="button"
              onClick={() => onSelectTab('discover')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              {t(lang, 'navDiscover')}
            </button>
          </div>
        ) : null
      ) : (
        <div className="space-y-5">
          {myApplications.map((app) => (
            <div key={app.id} className="space-y-3">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <SkillIcon skill={app.skill_key} className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {t(lang, `skills.${app.skill_key}`)}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {t(lang, `districts.${app.district}`)}
                        {app.site_area ? ` (${app.site_area})` : ''} · {t(lang, 'postedBy')}{' '}
                        {app.hirer_name}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="font-mono-nums text-lg font-bold text-slate-900 mr-1">
                    ₹{app.daily_wage.toLocaleString('en-IN')}
                    <span className="text-xs font-medium text-slate-500">
                      {' '}
                      {t(lang, 'perDay')}
                    </span>
                  </div>

                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      app.status === 'accepted'
                        ? 'bg-emerald-700 text-white'
                        : app.status === 'completed'
                          ? 'bg-slate-900 text-white'
                          : app.status === 'rejected'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {t(lang, `status.${app.status}`)}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setDetailJob({
                        jobId: app.job_id,
                        skillKey: app.skill_key,
                        district: app.district,
                        siteArea: app.site_area,
                        fullAddress: app.full_address,
                        landmark: app.landmark,
                        latitude: app.latitude ?? null,
                        longitude: app.longitude ?? null,
                        workNote: app.work_note,
                        workDate: app.work_date,
                        dailyWage: app.daily_wage,
                        perks: app.perks,
                        fairWageBadge: app.fair_wage_badge,
                        hirerName: app.hirer_name,
                        hirerType: app.hirer_type,
                        workersNeeded: app.workers_needed,
                        userApplied: true,
                        applicationId: app.id,
                      })
                    }
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'safety.jobDetailsBtn')}</span>
                  </button>

                  {onOpenChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChat({
                          jobId: String(app.job_id),
                          jobTitle: `${t(lang, `skills.${app.skill_key}`)} · ${t(
                            lang,
                            `districts.${app.district}`
                          )}`,
                          partnerName: app.hirer_name,
                          partnerRole: 'hirer',
                        })
                      }
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-700 bg-emerald-50 text-xs font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'chat.messageHirerBtn')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openReportModal(app.id)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-red-300 bg-red-50 text-xs font-bold text-red-800 hover:bg-red-100 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'safety.reportProblemBtn')}</span>
                  </button>

                  {app.status === 'applied' && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(app.id)}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'withdrawBtn')}</span>
                    </button>
                  )}
                </div>
              </div>

              {app.confirmationCard && (
                <BilingualConfirmationCard
                  card={app.confirmationCard}
                  hirerName={app.hirer_name}
                  workerName={currentUser.name}
                  contactPhone={app.hirer_phone}
                  viewerLang={lang}
                  onReportProblem={() => openReportModal(app.id)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderMyComplaintsTab = () => (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t(lang, 'safety.myComplaintsTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {t(lang, 'safety.helpSupportDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openReportModal(myApplications[0]?.id ?? null)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-red-700 text-white text-xs sm:text-sm font-bold hover:bg-red-800 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'safety.reportProblemBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('my-jobs')}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {t(lang, 'navMyJobs')}
          </button>
        </div>
      </div>

      {!currentUser || currentUser.role !== 'worker' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
          <p className="text-sm text-slate-600">{t(lang, 'safety.noWorkerComplaints')}</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold cursor-pointer"
          >
            {t(lang, 'workerLoginBtn')}
          </button>
        </div>
      ) : myComplaints.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
          <p className="text-sm text-slate-600">{t(lang, 'safety.noWorkerComplaints')}</p>
          <button
            type="button"
            onClick={() => openReportModal(myApplications[0]?.id ?? null)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-red-700 text-white text-sm font-bold hover:bg-red-800 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'safety.reportProblemBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myComplaints.map((c) => {
            const severe = isComplaintHighSeverity(c.category);
            const over48h = isComplaintOver48hUnanswered(c);
            const isResolved = c.status === 'resolved';
            const latestReply = c.responses[c.responses.length - 1];

            return (
              <article
                key={c.id}
                className={`rounded-2xl bg-white border p-5 space-y-3.5 ${
                  severe && !isResolved ? 'border-red-200' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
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

                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 pt-0.5">
                      <SkillIcon skill={c.skill_key} className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{t(lang, `skills.${c.skill_key}`)}</span>
                      <span>·</span>
                      <span>{t(lang, `districts.${c.district}`)}</span>
                      <span className="font-mono-nums">· ₹{c.daily_wage.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                      <span>
                        {t(lang, 'hirerLabel')}:{' '}
                        <strong className="text-slate-900">{c.hirer_name}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">
                        {t(lang, 'safety.submittedOnLabel')}: {formatComplaintTimestamp(c.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">{c.description}</p>

                <div className="text-xs text-slate-600">
                  <span className="font-bold text-slate-800">
                    {t(lang, 'safety.expectedLabel')}:{' '}
                  </span>
                  <span>{c.expected_resolution}</span>
                </div>

                {c.evidence_url && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{c.evidence_name || t(lang, 'safety.evidenceAttachedLabel')}</span>
                  </div>
                )}

                {latestReply && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="font-bold text-slate-900 flex items-center justify-between gap-2">
                      <span>{latestReply.sender_name}</span>
                      <span className="font-mono-nums text-[11px] text-slate-500">
                        {formatComplaintTimestamp(latestReply.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-700">{latestReply.message}</p>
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
                    <span>
                      {t(lang, 'safety.timelineTitle')} & {t(lang, 'safety.sendReplyBtn')}
                    </span>
                  </button>

                  {!isResolved && c.status !== 'escalated' && (
                    <button
                      type="button"
                      onClick={() => setActiveComplaintId(c.id)}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        over48h || severe
                          ? 'bg-red-700 text-white hover:bg-red-800'
                          : 'border border-red-300 bg-red-50 text-red-900 hover:bg-red-100'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'safety.escalateBtn')}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderProfileTab = () => {
    const profile = reviewBundle?.profile || workerProfile;
    const reviews = reviewBundle?.reviews || [];

    return (
      <div className="space-y-6">
        {!currentUser || !profile ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
            <button
              type="button"
              onClick={onRequireAuth}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              {t(lang, 'workerLoginBtn')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Summary + Editable Skills + Help & Support Desk */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">{currentUser.name}</h1>
                    <p className="text-xs text-slate-600 mt-1">
                      {t(lang, `districts.${currentUser.district}`)} · {t(lang, 'homeStateLabel')}:{' '}
                      <strong className="text-slate-900">{profile.homeState}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleAvailability}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      profile.availableToday
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {profile.availableToday
                      ? t(lang, 'availableToday')
                      : t(lang, 'unavailableToday')}
                  </button>
                </div>

                {/* Settled Direct Shifts Summary (informational record only) */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      {t(lang, 'settledLedgerTitle')}
                    </div>
                    <div className="font-mono-nums text-lg font-bold text-slate-900 mt-0.5">
                      {completedApps.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      {t(lang, 'totalSettledWages')}
                    </div>
                    <div className="font-mono-nums text-lg font-bold text-emerald-800 mt-0.5">
                      ₹{totalSettledWages.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Overall Rating + Distribution */}
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Star className="w-7 h-7 fill-amber-400 text-amber-500" aria-hidden="true" />
                        <span className="font-mono-nums text-4xl font-bold text-slate-900">
                          {profile.totalRatings > 0 ? profile.averageRating.toFixed(1) : '—'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-600">
                        {profile.totalRatings} {t(lang, 'completedJobsLabel')}
                      </p>
                    </div>

                    <div className="text-right text-xs text-slate-600 space-y-1">
                      {profile.skills.map((sk) => (
                        <div key={sk} className="font-semibold text-slate-800">
                          {t(lang, `skills.${sk}`)}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-700 mb-2">
                      {t(lang, 'ratingDistributionTitle')}
                    </div>
                    {([5, 4, 3, 2, 1] as const).map((star) => {
                      const count = profile.ratingBreakdown[star] || 0;
                      const pct =
                        profile.totalRatings > 0
                          ? Math.round((count / profile.totalRatings) * 100)
                          : 0;
                      return (
                        <div key={star} className="flex items-center gap-2.5 text-xs">
                          <span className="w-7 font-mono-nums font-bold text-slate-700">
                            {star}★
                          </span>
                          <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-7 text-right font-mono-nums text-slate-600">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {profile.topTags.length > 0 && (
                  <div className="pt-4 border-t border-slate-200">
                    <h2 className="text-xs font-bold text-slate-700 mb-2.5">
                      {t(lang, 'earnedTagsTitle')}
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {profile.topTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900"
                        >
                          {t(lang, `ratingTags.${tag}`)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Worker Safety & Help Support Desk */}
              <div className="rounded-2xl bg-white border border-red-200 p-6 space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {t(lang, 'safety.helpSupportTitle')}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {t(lang, 'safety.helpSupportDesc')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openReportModal(myApplications[0]?.id ?? null)}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-bold hover:bg-red-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    <span>{t(lang, 'safety.reportProblemBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTab('complaints')}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    {t(lang, 'navMyComplaints')} ({myComplaints.length})
                  </button>
                </div>
              </div>

              {/* Update Skills & District */}
              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <h2 className="text-sm font-bold text-slate-900">{t(lang, 'editSkillsTitle')}</h2>
                <div>
                  <select
                    aria-label={t(lang, 'locationLabel')}
                    value={editDistrict}
                    onChange={(e) => setEditDistrict(e.target.value as DistrictName)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                  >
                    {KERALA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {t(lang, `districts.${d}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SKILL_KEYS.map((sk) => {
                    const active = editSkills.includes(sk);
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => handleToggleEditSkill(sk)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          active
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {t(lang, `skills.${sk}`)}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleSaveWorkerProfile}
                  className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer"
                >
                  {t(lang, 'saveProfileBtn')}
                </button>
              </div>
            </div>

            {/* Right Reviews List */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
              <h2 className="text-base font-bold text-slate-900 pb-4 border-b border-slate-200">
                {t(lang, 'recentReviewsTitle')}
              </h2>

              {reviews.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">{t(lang, 'noReviewsYet')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{rev.hirerName}</span>
                        <span className="inline-flex items-center gap-1 font-mono-nums text-xs font-bold text-amber-700">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                          {rev.rating}.0
                        </span>
                      </div>
                      {rev.tags.length > 0 && (
                        <div className="text-xs font-semibold text-emerald-800">
                          {rev.tags.map((tg) => t(lang, `ratingTags.${tg}`)).join(' · ')}
                        </div>
                      )}
                      {rev.comment && <p className="text-sm text-slate-700">{rev.comment}</p>}
                      <div className="text-xs text-slate-400 font-mono-nums">
                        {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderJobCardsGrid = () =>
    openJobs.length === 0 ? (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
        <p className="text-sm text-slate-600">{t(lang, 'noJobsMatch')}</p>
        <button
          type="button"
          onClick={() => {
            setSelectedSkill('all');
            setSelectedDistrict('all');
            setSelectedHirerId('all');
            setFairOnly(false);
            setPerkFilter('all');
            setMinWageFilter(0);
            setAvailableOnly(false);
            setMaxDistanceKm(null);
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
        >
          {t(lang, 'clearFilters')}
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {openJobs.map((job) => {
          const remainingSlots = Math.max(1, job.workers_needed - job.accepted_count);
          const isJustPosted = Date.now() - new Date(job.created_at).getTime() < 30 * 60 * 1000;
          return (
            <article
              key={job.id}
              className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3.5">
                {/* Primary Title + Daily Wage */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <SkillIcon skill={job.skill_key} className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 leading-snug">
                          {t(lang, `skills.${job.skill_key}`)}
                        </h2>
                        {isJustPosted && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                            {t(lang, 'justPosted')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>
                          {t(lang, `districts.${job.district}`)}
                          {job.site_area ? ` · ${job.site_area}` : ''}
                        </span>
                        {job.distance_km != null && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 font-mono-nums text-[11px] font-bold text-emerald-800">
                            <Navigation className="w-3 h-3" aria-hidden="true" />
                            {formatDistanceKm(job.distance_km)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono-nums text-xl font-bold text-slate-900">
                      ₹{job.daily_wage.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs font-medium text-slate-500">{t(lang, 'perDay')}</div>
                  </div>
                </div>

                {/* Job Provider Attribution Row */}
                <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                    <div className="text-xs truncate">
                      <span className="text-slate-500">{t(lang, 'jobProviderLabel')}: </span>
                      <strong className="text-slate-900 font-bold">{job.hirer_name}</strong>
                      {job.hirer_type && (
                        <span className="text-slate-600">
                          {' '}
                          · {t(lang, `hirerTypes.${job.hirer_type}`)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-nums text-slate-500 shrink-0">
                    {job.applicant_count} {t(lang, 'applicantsCount')}
                  </span>
                </div>

                {job.landmark && (
                  <p className="text-[11px] text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{job.landmark}</span>
                  </p>
                )}

                {job.work_note && (
                  <p className="text-xs text-slate-700 leading-relaxed">{job.work_note}</p>
                )}

                {/* Work Date + Workers Needed */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  {job.work_date && (
                    <span className="inline-flex items-center gap-1 font-mono-nums font-semibold text-slate-800">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      {job.work_date}
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    <span className="font-mono-nums font-semibold text-slate-800">
                      {remainingSlots}
                    </span>{' '}
                    {remainingSlots === 1 ? t(lang, 'workerNeededOne') : t(lang, 'workersNeeded')}
                  </span>
                </div>

                {/* Fair Wage & Direct Pay Badges */}
                <div className="flex flex-wrap gap-2">
                  {job.fair_wage_badge && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t(lang, 'fairWageBadge')}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800">
                    <Banknote className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>{t(lang, 'directPayBadge')}</span>
                  </span>
                </div>

                {/* Perks */}
                {job.perks.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {job.perks.map((p) => (
                      <PerkBadge key={p} perk={p} lang={lang} />
                    ))}
                  </div>
                )}
              </div>

              {/* Job Details + 1-Tap Apply CTAs */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openJobDetailFromEnriched(job)}
                  className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Info className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'safety.jobDetailsBtn')}</span>
                </button>

                <button
                  type="button"
                  disabled={job.user_applied}
                  onClick={() => handleApply(job.id)}
                  className={`flex-1 min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    job.user_applied
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 cursor-default'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.99] cursor-pointer'
                  }`}
                >
                  {job.user_applied ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{t(lang, 'appliedLabel')}</span>
                    </>
                  ) : (
                    <span>{t(lang, 'applyNow')}</span>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );

  const renderDistrictCountsStrip = () => (
    <section
      aria-label={t(lang, 'maps.districtJobsTitle')}
      className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold text-slate-700">{t(lang, 'maps.districtJobsTitle')}</h2>
        {selectedDistrict !== 'all' && (
          <button
            type="button"
            onClick={() => setSelectedDistrict('all')}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            {t(lang, 'allDistricts')}
          </button>
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {districtCounts.map((dc) => {
          const active = selectedDistrict === dc.district;
          return (
            <button
              key={dc.district}
              type="button"
              onClick={() => setSelectedDistrict(active ? 'all' : dc.district)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <span>{t(lang, `districts.${dc.district}`)}</span>
              <span
                className={`font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded ${
                  active ? 'bg-emerald-800 text-white' : 'bg-white text-emerald-800 border border-slate-200'
                }`}
              >
                {dc.openCount}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );

  const renderNearMeTab = () => {
    const manualTowns = DISTRICT_CENTERS[manualDistrict]?.sampleTowns || [];
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {t(lang, 'maps.nearMeTitle')}
            </h1>
            <p className="text-sm text-slate-600">{t(lang, 'maps.nearMeSubtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={locatingGeo}
              onClick={handleRequestWorkerLocation}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-bold hover:bg-emerald-800 inline-flex items-center gap-2 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" aria-hidden="true" />
              <span>
                {locatingGeo ? t(lang, 'maps.locatingBtn') : t(lang, 'maps.findNearMeBtn')}
              </span>
            </button>

            <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
              <button
                type="button"
                onClick={() => setNearMeMode('map')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  nearMeMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'maps.mapViewBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => setNearMeMode('list')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  nearMeMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'maps.listViewBtn')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Permission Denied / Manual Location Selection & Status Strip */}
        {(geoPermissionDenied || workerLocation) && (
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              geoPermissionDenied
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-blue-50/70 border-blue-200 text-slate-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-2">
                <Navigation className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                <span>
                  {geoPermissionDenied
                    ? t(lang, 'maps.permissionDeniedHint')
                    : workerLocation?.source === 'gps'
                      ? `${t(lang, 'maps.locationActiveLabel')} (${workerLocation.lat.toFixed(3)}, ${workerLocation.lng.toFixed(3)})`
                      : `${t(lang, 'maps.locationManualLabel')}: ${workerLocation?.townName || ''}`}
                </span>
              </span>
              {workerLocation && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkerLocation(null);
                    setMaxDistanceKm(null);
                    setGeoPermissionDenied(false);
                  }}
                  className="text-xs font-bold text-slate-700 hover:underline cursor-pointer"
                >
                  {t(lang, 'maps.clearLocationBtn')}
                </button>
              )}
            </div>

            {/* Always-accessible Manual District & Town Fallback */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                aria-label={t(lang, 'maps.manualLocationTitle')}
                value={manualDistrict}
                onChange={(e) => handleApplyManualLocation(e.target.value as DistrictName, 0)}
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
              >
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {t(lang, `districts.${d}`)}
                  </option>
                ))}
              </select>

              <select
                aria-label={t(lang, 'maps.selectTownLabel')}
                value={manualTownIndex}
                onChange={(e) => handleApplyManualLocation(manualDistrict, Number(e.target.value))}
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
              >
                {manualTowns.map((town, idx) => (
                  <option key={town.name} value={idx}>
                    {town.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Quick Manual District / Town Picker even before geolocation is clicked */}
        {!geoPermissionDenied && !workerLocation && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs font-semibold text-slate-700">
              {t(lang, 'maps.manualLocationTitle')}:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t(lang, 'maps.manualLocationTitle')}
                value={manualDistrict}
                onChange={(e) => handleApplyManualLocation(e.target.value as DistrictName, 0)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
              >
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {t(lang, `districts.${d}`)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t(lang, 'maps.selectTownLabel')}
                value={manualTownIndex}
                onChange={(e) => handleApplyManualLocation(manualDistrict, Number(e.target.value))}
                className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
              >
                {manualTowns.map((town, idx) => (
                  <option key={town.name} value={idx}>
                    {town.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Distance Chips + Skill/District/Wage/Availability Controls */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 mr-1">
              {t(lang, 'maps.distanceFilterLabel')}:
            </span>
            <button
              type="button"
              onClick={() => setMaxDistanceKm(null)}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                maxDistanceKm === null
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {t(lang, 'maps.allDistances')}
            </button>
            {DISTANCE_FILTER_OPTIONS.map((km) => {
              const active = maxDistanceKm === km;
              return (
                <button
                  key={km}
                  type="button"
                  onClick={() => {
                    if (!workerLocation) {
                      handleApplyManualLocation(manualDistrict, manualTownIndex);
                    }
                    setMaxDistanceKm(active ? null : km);
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-lg border font-mono-nums text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t(lang, 'maps.withinKm').replace('{km}', String(km))}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <select
              aria-label={t(lang, 'allSkills')}
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value as SkillKey | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
            >
              <option value="all">{t(lang, 'allSkills')}</option>
              {SKILL_KEYS.map((sk) => (
                <option key={sk} value={sk}>
                  {t(lang, `skills.${sk}`)}
                </option>
              ))}
            </select>

            <select
              aria-label={t(lang, 'locationLabel')}
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value as DistrictName | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
            >
              <option value="all">{t(lang, 'allDistricts')}</option>
              {KERALA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {t(lang, `districts.${d}`)}
                </option>
              ))}
            </select>

            <select
              aria-label={t(lang, 'maps.minWageLabel')}
              value={minWageFilter}
              onChange={(e) => setMinWageFilter(Number(e.target.value))}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
            >
              <option value={0}>{t(lang, 'maps.minWageAny')}</option>
              <option value={700}>₹700+</option>
              <option value={850}>₹850+</option>
              <option value={1000}>₹1,000+</option>
            </select>

            <label className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700"
              />
              <span>{t(lang, 'maps.availableOnlyLabel')}</span>
            </label>
          </div>
        </div>

        {renderDistrictCountsStrip()}

        {nearMeMode === 'map' ? (
          <JobInteractiveMap
            jobs={openJobs}
            lang={lang}
            workerLocation={workerLocation}
            maxDistanceKm={maxDistanceKm}
            selectedJob={selectedMapJob}
            onSelectJob={(job) => setSelectedMapJobId(job ? job.id : null)}
            onViewDetails={openJobDetailFromEnriched}
            onApply={handleApply}
          />
        ) : (
          renderJobCardsGrid()
        )}
      </div>
    );
  };

  const renderDiscoverTab = () => (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            {t(lang, 'discoverTitle')}
          </h1>
          <p className="text-sm text-slate-600">{t(lang, 'discoverSubtitle')}</p>
        </div>

        {/* Sort Control */}
        <div className="flex items-center gap-2 shrink-0">
          <ArrowUpDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
          <select
            aria-label={t(lang, 'sortJobsLabel')}
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'fair_first' | 'highest_wage' | 'newest' | 'distance')
            }
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900 cursor-pointer"
          >
            <option value="fair_first">{t(lang, 'sortFairFirst')}</option>
            <option value="highest_wage">{t(lang, 'sortHighestWage')}</option>
            <option value="newest">{t(lang, 'sortNewest')}</option>
            {workerLocation && <option value="distance">{t(lang, 'maps.sortDistance')}</option>}
          </select>
        </div>
      </div>

      {renderDistrictCountsStrip()}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Icon-First Zero-Form Filter Panel */}
        <aside className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-5 lg:sticky lg:top-20">
          <div>
            <label
              htmlFor="worker-district-select"
              className="block text-xs font-bold text-slate-700 mb-2"
            >
              {t(lang, 'locationLabel')}
            </label>
            <div className="relative">
              <MapPin
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="worker-district-select"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value as DistrictName | 'all')}
                className="w-full min-h-[46px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
              >
                <option value="all">{t(lang, 'allDistricts')}</option>
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {t(lang, `districts.${d}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="worker-provider-select"
              className="block text-xs font-bold text-slate-700 mb-2"
            >
              {t(lang, 'jobProviderLabel')}
            </label>
            <div className="relative">
              <Briefcase
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="worker-provider-select"
                value={selectedHirerId}
                onChange={(e) =>
                  setSelectedHirerId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="w-full min-h-[46px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
              >
                <option value="all">{t(lang, 'allProviders')}</option>
                {activeProviders.map((p) => (
                  <option key={p.hirer_id} value={p.hirer_id}>
                    {p.hirer_name} ({p.openJobCount})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Min Wage + Available Only + Fair Wage + Perks */}
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="worker-min-wage-select"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {t(lang, 'maps.minWageLabel')}
              </label>
              <select
                id="worker-min-wage-select"
                value={minWageFilter}
                onChange={(e) => setMinWageFilter(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
              >
                <option value={0}>{t(lang, 'maps.minWageAny')}</option>
                <option value={700}>₹700+</option>
                <option value={850}>₹850+</option>
                <option value={1000}>₹1,000+</option>
              </select>
            </div>

            <label className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span>{t(lang, 'maps.availableOnlyLabel')}</span>
            </label>

            <label className="min-h-[44px] px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-center gap-2.5 text-xs font-bold text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={fairOnly}
                onChange={(e) => setFairOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'fairWageOnly')}</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {PERK_KEYS.map((pk) => {
                const active = perkFilter === pk;
                return (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => setPerkFilter(active ? 'all' : pk)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t(lang, `perks.${pk}`)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">{t(lang, 'allSkills')}</span>
              {(selectedSkill !== 'all' ||
                selectedDistrict !== 'all' ||
                selectedHirerId !== 'all' ||
                fairOnly ||
                perkFilter !== 'all' ||
                minWageFilter > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSkill('all');
                    setSelectedDistrict('all');
                    setSelectedHirerId('all');
                    setFairOnly(false);
                    setPerkFilter('all');
                    setMinWageFilter(0);
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  {t(lang, 'clearFilters')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              {SKILL_KEYS.map((sk) => {
                const active = selectedSkill === sk;
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setSelectedSkill(active ? 'all' : sk)}
                    className={`min-h-[68px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <SkillIcon
                      skill={sk}
                      className={`w-5 h-5 ${active ? 'text-white' : 'text-emerald-700'}`}
                    />
                    <span className="text-xs font-semibold leading-tight">
                      {t(lang, `skills.${sk}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Job Cards Feed + Active Job Providers Directory */}
        <div className="lg:col-span-8 space-y-4">
          {activeProviders.length > 0 && (
            <section
              aria-label={t(lang, 'activeProvidersTitle')}
              className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-700">
                  {t(lang, 'activeProvidersTitle')}
                </h2>
                {selectedHirerId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedHirerId('all')}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {t(lang, 'allProviders')}
                  </button>
                )}
              </div>

              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {activeProviders.map((provider) => {
                  const active = selectedHirerId === provider.hirer_id;
                  return (
                    <button
                      key={provider.hirer_id}
                      type="button"
                      onClick={() =>
                        setSelectedHirerId(active ? 'all' : provider.hirer_id)
                      }
                      className={`min-h-[56px] px-3.5 py-2 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold whitespace-nowrap">
                        <span>{provider.hirer_name}</span>
                        <span
                          className={`font-mono-nums ${
                            active ? 'text-emerald-100' : 'text-emerald-800'
                          }`}
                        >
                          · {provider.openJobCount} {t(lang, 'openJobsBadge')}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 whitespace-nowrap ${
                          active ? 'text-emerald-100' : 'text-slate-600'
                        }`}
                      >
                        {provider.hirer_type
                          ? `${t(lang, `hirerTypes.${provider.hirer_type}`)} · `
                          : ''}
                        {provider.skillKeys
                          .slice(0, 3)
                          .map((sk) => t(lang, `skills.${sk}`))
                          .join(', ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {liveOpenJobs.length > 0 && (
            <section
              aria-label={t(lang, 'chat.liveJobBadge')}
              className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>
                  {t(lang, 'chat.liveJobBadge')} ({liveOpenJobs.length})
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveOpenJobs.map((liveJob) => {
                  const alreadyApplied = myFirestoreApps.some(
                    (a) => a.jobId === liveJob.jobId
                  );
                  return (
                    <article
                      key={liveJob.jobId}
                      className="rounded-xl bg-white border border-emerald-200 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                            <SkillIcon skill={liveJob.skillKey} className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">
                              {t(lang, `skills.${liveJob.skillKey}`)}
                            </h3>
                            <p className="text-xs text-slate-600">
                              {liveJob.district}
                              {liveJob.siteArea ? ` · ${liveJob.siteArea}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-nums text-base font-bold text-slate-900">
                            ₹{liveJob.dailyWage.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[11px] text-slate-500">{t(lang, 'perDay')}</div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-600">
                        {t(lang, 'jobProviderLabel')}:{' '}
                        <strong className="text-slate-900">{liveJob.hirerName}</strong>
                        {liveJob.workDate ? ` · ${liveJob.workDate}` : ''}
                      </div>

                      <div className="flex items-center gap-2">
                        {alreadyApplied ? (
                          <span className="flex-1 min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center justify-center gap-1.5">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t(lang, 'chat.appliedLiveBadge')}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={applyingLiveId === liveJob.jobId}
                            onClick={() => void handleApplyLiveJob(liveJob)}
                            className="flex-1 min-h-[40px] rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                          >
                            {t(lang, 'chat.applyLiveJobBtn')}
                          </button>
                        )}

                        {alreadyApplied && onOpenChat && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenChat({
                                jobId: liveJob.jobId,
                                jobTitle: `${t(lang, `skills.${liveJob.skillKey}`)} · ${liveJob.district}`,
                                partnerUid: liveJob.hirerUid,
                                partnerName: liveJob.hirerName,
                                partnerRole: 'hirer',
                                partnerImage: liveJob.hirerImage,
                              })
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t(lang, 'chat.messageHirerBtn')}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {renderJobCardsGrid()}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-40 rounded-xl bg-slate-900 text-white px-4 py-3 text-sm font-semibold shadow-lg flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {activeTab === 'near-me'
        ? renderNearMeTab()
        : activeTab === 'my-jobs'
          ? renderMyJobsTab()
          : activeTab === 'complaints'
            ? renderMyComplaintsTab()
            : activeTab === 'profile'
              ? renderProfileTab()
              : renderDiscoverTab()}

      {/* Job Details Modal with Google Maps Location + Report a Problem Entry Point */}
      {detailJob && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <SkillIcon skill={detailJob.skillKey} className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {t(lang, `skills.${detailJob.skillKey}`)}
                  </h2>
                  <p className="text-xs text-slate-600">{t(lang, 'safety.jobDetailsTitle')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailJob(null)}
                aria-label={t(lang, 'close')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-emerald-900">
                  {t(lang, 'agreedDailyWage')}
                </div>
                <div className="font-mono-nums text-2xl font-bold text-slate-900">
                  ₹{detailJob.dailyWage.toLocaleString('en-IN')}{' '}
                  <span className="text-xs font-medium text-slate-600">{t(lang, 'perDay')}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
                <Banknote className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>{t(lang, 'directPayBadge')}</span>
              </span>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  {t(lang, 'jobProviderLabel')}:{' '}
                  <strong className="text-slate-900">{detailJob.hirerName}</strong>
                  {detailJob.hirerType ? ` (${t(lang, `hirerTypes.${detailJob.hirerType}`)})` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  {t(lang, 'locationLabel')}:{' '}
                  <strong className="text-slate-900">
                    {t(lang, `districts.${detailJob.district}`)}
                    {detailJob.siteArea ? ` · ${detailJob.siteArea}` : ''}
                  </strong>
                </span>
              </div>
              {detailJob.workDate && (
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  <span>
                    {t(lang, 'workDateLabel')}:{' '}
                    <strong className="font-mono-nums text-slate-900">{detailJob.workDate}</strong>
                  </span>
                </div>
              )}
              {detailJob.workNote && (
                <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed">
                  {detailJob.workNote}
                </p>
              )}
              {detailJob.perks.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {detailJob.perks.map((p) => (
                    <PerkBadge key={p} perk={p} lang={lang} />
                  ))}
                </div>
              )}
            </div>

            <JobDetailsMap
              district={detailJob.district}
              siteArea={detailJob.siteArea}
              fullAddress={detailJob.fullAddress}
              landmark={detailJob.landmark}
              latitude={detailJob.latitude}
              longitude={detailJob.longitude}
              skillKey={detailJob.skillKey}
              workerLocation={
                workerLocation ? { lat: workerLocation.lat, lng: workerLocation.lng } : null
              }
              lang={lang}
            />

            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              {!detailJob.userApplied && (
                <button
                  type="button"
                  onClick={() => {
                    const id = detailJob.jobId;
                    setDetailJob(null);
                    handleApply(id);
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 cursor-pointer"
                >
                  {t(lang, 'applyNow')}
                </button>
              )}

              {detailJob.userApplied && onOpenChat && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailJob;
                    setDetailJob(null);
                    onOpenChat({
                      jobId: String(target.jobId),
                      jobTitle: `${t(lang, `skills.${target.skillKey}`)} · ${t(
                        lang,
                        `districts.${target.district}`
                      )}`,
                      partnerName: target.hirerName,
                      partnerRole: 'hirer',
                    });
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'chat.messageHirerBtn')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const appId = detailJob.applicationId ?? myApplications[0]?.id ?? null;
                  setDetailJob(null);
                  openReportModal(appId);
                }}
                className="w-full min-h-[44px] rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs sm:text-sm font-bold hover:bg-red-100 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>{t(lang, 'safety.reportProblemBtn')}</span>
              </button>

              {!detailJob.applicationId && (
                <p className="text-[11px] text-slate-500 text-center">
                  {t(lang, 'safety.applyToReportHint')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {currentUser && currentUser.role === 'worker' && (
        <>
          <ReportProblemModal
            isOpen={reportModal.open}
            lang={lang}
            currentUser={currentUser}
            applications={myApplications}
            initialApplicationId={reportModal.applicationId}
            onClose={() => setReportModal({ open: false, applicationId: null })}
            onSubmitted={() => {
              showToast(t(lang, 'safety.complaintSubmittedToast'));
              onDataChanged();
              onSelectTab('complaints');
            }}
          />

          <ComplaintDetailModal
            complaint={activeComplaint}
            lang={lang}
            viewerRole="worker"
            viewerId={currentUser.id}
            onClose={() => {
              setActiveComplaintId(null);
              onClearSelectedComplaint?.();
            }}
            onUpdated={onDataChanged}
          />
        </>
      )}
    </div>
  );
};
