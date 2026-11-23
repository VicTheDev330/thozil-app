import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Banknote,
  Calendar,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { t } from '../i18n';
import { useFirebase } from '../contexts/FirebaseContext';
import { chatService } from '../services/chatService';
import {
  KERALA_DISTRICTS,
  PERK_KEYS,
  SKILL_KEYS,
  dataService,
  evaluateFairWage,
  isComplaintHighSeverity,
  isComplaintOver48hUnanswered,
} from '../services/dataService';
import {
  ChatLaunchIntent,
  DistrictName,
  EnrichedApplicant,
  EnrichedComplaint,
  HirerJobWithApplicants,
  LangCode,
  PerkKey,
  ReviewTag,
  SkillKey,
  User,
} from '../types';
import { BilingualConfirmationCard } from './BilingualConfirmationCard';
import {
  ComplaintCategoryBadge,
  ComplaintStatusBadge,
  formatComplaintTimestamp,
} from './ComplaintBadges';
import { ComplaintDetailModal } from './ComplaintDetailModal';
import { SkillIcon } from './SkillIcon';
import { WorkerRatingModal } from './WorkerRatingModal';
import { WorkerReviewDrawer } from './WorkerReviewDrawer';
import { DISTRICT_CENTERS } from '../utils/keralaGeo';
import { LocationPickerMap } from './maps/LocationPickerMap';

interface HirerViewProps {
  lang: LangCode;
  activeTab: 'post' | 'manage' | 'complaints';
  currentUser: Omit<User, 'password_hash'>;
  refreshTick: number;
  selectedComplaintId?: number | null;
  onClearSelectedComplaint?: () => void;
  onDataChanged: () => void;
  onSelectTab: (tab: 'post' | 'manage' | 'complaints') => void;
  onOpenChat?: (intent: ChatLaunchIntent) => void;
}

export const HirerView: React.FC<HirerViewProps> = ({
  lang,
  activeTab,
  currentUser,
  selectedComplaintId = null,
  onClearSelectedComplaint,
  onDataChanged,
  onSelectTab,
  onOpenChat,
}) => {
  const { chatProfile, firestoreJobs, firestoreApplications } = useFirebase();
  const defaultTomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);

  // 30-second job form state
  const initialDistrict: DistrictName = currentUser.district || 'Palakkad';
  const initialCenter = DISTRICT_CENTERS[initialDistrict] || DISTRICT_CENTERS.Palakkad;
  const [skillKey, setSkillKey] = useState<SkillKey>('painter');
  const [district, setDistrict] = useState<DistrictName>(initialDistrict);
  const [siteArea, setSiteArea] = useState<string>('');
  const [fullAddress, setFullAddress] = useState<string>('');
  const [landmark, setLandmark] = useState<string>('');
  const [latitude, setLatitude] = useState<number | null>(initialCenter.lat);
  const [longitude, setLongitude] = useState<number | null>(initialCenter.lng);
  const [workNote, setWorkNote] = useState<string>('');
  const [workDate, setWorkDate] = useState<string>(defaultTomorrow);
  const [dailyWage, setDailyWage] = useState<number>(900);
  const [workersNeeded, setWorkersNeeded] = useState<number>(1);
  const [perks, setPerks] = useState<PerkKey[]>(['food']);
  const [toast, setToast] = useState<string | null>(null);

  // Applicant management state
  const [sortByRating, setSortByRating] = useState<boolean>(true);
  const [inspectWorkerId, setInspectWorkerId] = useState<number | null>(null);
  const [expandedCardAppId, setExpandedCardAppId] = useState<number | null>(null);

  // Mark Completed & Rating modal state
  const [ratingTarget, setRatingTarget] = useState<{
    applicationId: number;
    workerName: string;
    agreedWage: number;
    step: 'confirm_payment' | 'rate';
  } | null>(null);

  // Complaint management modal state
  const [activeComplaintId, setActiveComplaintId] = useState<number | null>(null);

  const postedJobs = dataService.getHirerJobs(currentUser.id);
  const hirerComplaints = dataService.getHirerComplaints(currentUser.id);
  const unreadComplaintNotifs = dataService
    .getUserNotifications(currentUser.id)
    .filter((n) => !n.is_read && n.complaint_id !== null);
  const qualifiesFairWage = evaluateFairWage(skillKey, dailyWage);

  const effectiveComplaintId = selectedComplaintId ?? activeComplaintId;
  const activeComplaint: EnrichedComplaint | null = effectiveComplaintId
    ? hirerComplaints.find((c) => c.id === effectiveComplaintId) || null
    : null;

  // KPIs computed directly from persisted data
  const openJobsCount = postedJobs.filter((j) => j.status === 'open').length;
  const pendingApplicantsCount = postedJobs.reduce(
    (sum, j) => sum + j.applicants.filter((a) => a.status === 'applied').length,
    0
  );
  const confirmedShiftsCount = postedJobs.reduce(
    (sum, j) => sum + j.applicants.filter((a) => a.status === 'accepted').length,
    0
  );
  const completedShiftsCount = postedJobs.reduce(
    (sum, j) => sum + j.applicants.filter((a) => a.status === 'completed').length,
    0
  );
  const unacknowledgedComplaintsCount = hirerComplaints.filter(
    (c) => c.status === 'submitted' || c.status === 'delivered'
  ).length;
  const alertBadgeCount = Math.max(unreadComplaintNotifs.length, unacknowledgedComplaintsCount);

  const togglePerk = (perk: PerkKey) => {
    setPerks((prev) =>
      prev.includes(perk) ? prev.filter((p) => p !== perk) : [...prev, perk]
    );
  };

  const handlePublishJob = (e: React.FormEvent) => {
    e.preventDefault();
    const createdJob = dataService.createJob(currentUser.id, {
      skill_key: skillKey,
      district,
      site_area: siteArea,
      full_address: fullAddress,
      landmark,
      latitude,
      longitude,
      work_note: workNote,
      work_date: workDate,
      daily_wage: dailyWage,
      workers_needed: workersNeeded,
      perks,
    });

    if (chatProfile?.role === 'hirer') {
      const fsJobId = `fs_${createdJob.id}_${chatProfile.uid.slice(0, 8)}_${Date.now().toString(36)}`;
      void chatService
        .publishFirestoreJob(chatProfile, {
          jobId: fsJobId,
          skillKey: createdJob.skill_key,
          district: createdJob.district,
          siteArea: createdJob.site_area,
          dailyWage: createdJob.daily_wage,
          workDate: createdJob.work_date,
        })
        .catch(() => {
          // Local job still succeeds even if Firestore write fails offline
        });
    }

    setSiteArea('');
    setFullAddress('');
    setLandmark('');
    const dc = DISTRICT_CENTERS[district] || DISTRICT_CENTERS.Palakkad;
    setLatitude(dc.lat);
    setLongitude(dc.lng);
    setWorkNote('');
    setToast(t(lang, 'jobPostedToast'));
    onDataChanged();
    onSelectTab('manage');
    setTimeout(() => setToast(null), 2500);
  };

  const handleRepostSimilar = (job: HirerJobWithApplicants) => {
    setSkillKey(job.skill_key);
    setDistrict(job.district);
    setSiteArea(job.site_area || '');
    setFullAddress(job.full_address || '');
    setLandmark(job.landmark || '');
    const dc = DISTRICT_CENTERS[job.district] || DISTRICT_CENTERS.Palakkad;
    setLatitude(job.latitude ?? dc.lat);
    setLongitude(job.longitude ?? dc.lng);
    setWorkNote(job.work_note || '');
    setDailyWage(job.daily_wage);
    setWorkersNeeded(job.workers_needed);
    setPerks(job.perks);
    onSelectTab('post');
  };

  const handleAccept = (applicationId: number) => {
    dataService.acceptApplication(applicationId, currentUser.id);
    setExpandedCardAppId(applicationId);
    onDataChanged();
  };

  const handleReject = (applicationId: number) => {
    dataService.rejectApplication(applicationId, currentUser.id);
    onDataChanged();
  };

  const handleConfirmPaymentAndComplete = () => {
    if (!ratingTarget) return;
    dataService.completeApplication(ratingTarget.applicationId, currentUser.id, true);
    onDataChanged();
    setRatingTarget({ ...ratingTarget, step: 'rate' });
  };

  const handleSubmitReview = (payload: {
    rating: number;
    tags: ReviewTag[];
    comment: string;
  }) => {
    if (!ratingTarget) return;
    dataService.createReview(currentUser.id, {
      applicationId: ratingTarget.applicationId,
      rating: payload.rating,
      tags: payload.tags,
      comment: payload.comment,
      paymentSettledConfirmed: true,
    });
    setRatingTarget(null);
    onDataChanged();
  };

  const sortApplicants = (applicants: EnrichedApplicant[]) => {
    if (!sortByRating) return applicants;
    return [...applicants].sort(
      (a, b) => (b.workerProfile.averageRating || 0) - (a.workerProfile.averageRating || 0)
    );
  };

  const handleAcknowledgeComplaint = (complaintId: number) => {
    try {
      dataService.acknowledgeComplaint(complaintId, currentUser.id);
      setToast(t(lang, 'safety.statuses.acknowledged'));
      setTimeout(() => setToast(null), 2500);
      onDataChanged();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to acknowledge');
      setTimeout(() => setToast(null), 2500);
    }
  };

  const PostJobPanel = (
    <form
      onSubmit={handlePublishJob}
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5"
    >
      <div>
        <h2 className="text-lg font-bold text-slate-900">{t(lang, 'postJobTitle')}</h2>
        <p className="text-xs text-slate-600 mt-1">{t(lang, 'postJobSubtitle')}</p>
      </div>

      {/* 1. Skill Grid */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-2">
          {t(lang, 'selectSkillLabel')}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SKILL_KEYS.map((sk) => {
            const selected = skillKey === sk;
            return (
              <button
                key={sk}
                type="button"
                onClick={() => setSkillKey(sk)}
                className={`min-h-[54px] px-3 py-2 rounded-xl border flex items-center gap-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <SkillIcon
                  skill={sk}
                  className={`w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-emerald-700'}`}
                />
                <span className="leading-tight">{t(lang, `skills.${sk}`)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. District + Site Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="hirer-district-select"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            {t(lang, 'selectDistrictLabel')}
          </label>
          <select
            id="hirer-district-select"
            value={district}
            onChange={(e) => {
              const nextDistrict = e.target.value as DistrictName;
              setDistrict(nextDistrict);
              const dc = DISTRICT_CENTERS[nextDistrict];
              if (dc) {
                setLatitude(dc.lat);
                setLongitude(dc.lng);
              }
            }}
            className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            {KERALA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {t(lang, `districts.${d}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="hirer-site-input"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            {t(lang, 'siteAreaLabel')}
          </label>
          <input
            id="hirer-site-input"
            type="text"
            maxLength={120}
            value={siteArea}
            onChange={(e) => setSiteArea(e.target.value)}
            placeholder={t(lang, 'siteAreaPlaceholder')}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </div>

      <LocationPickerMap
        district={district}
        latitude={latitude}
        longitude={longitude}
        fullAddress={fullAddress}
        landmark={landmark}
        lang={lang}
        onLocationChange={(loc) => {
          setLatitude(loc.latitude);
          setLongitude(loc.longitude);
          if (loc.fullAddress && !fullAddress.trim()) {
            setFullAddress(loc.fullAddress);
          }
          if (loc.siteArea && !siteArea.trim()) {
            setSiteArea(loc.siteArea);
          }
        }}
        onFullAddressChange={setFullAddress}
        onLandmarkChange={setLandmark}
      />

      <div>
        <label
          htmlFor="hirer-note-input"
          className="block text-xs font-bold text-slate-700 mb-1.5"
        >
          {t(lang, 'workNoteLabel')}
        </label>
        <input
          id="hirer-note-input"
          type="text"
          maxLength={200}
          value={workNote}
          onChange={(e) => setWorkNote(e.target.value)}
          placeholder={t(lang, 'workNotePlaceholder')}
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
        />
      </div>

      {/* 3. Daily Wage + Work Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="hirer-wage-input"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            {t(lang, 'dailyWageLabel')}
          </label>
          <input
            id="hirer-wage-input"
            type="number"
            min={200}
            max={25000}
            step={50}
            required
            value={dailyWage}
            onChange={(e) => setDailyWage(Number(e.target.value))}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 font-mono-nums text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label
            htmlFor="hirer-date-input"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            {t(lang, 'workDateInputLabel')}
          </label>
          <input
            id="hirer-date-input"
            type="date"
            required
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 font-mono-nums text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </div>

      {/* Live Kerala Fair-Wage Check Banner */}
      <div
        className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
          qualifiesFairWage
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {qualifiesFairWage ? t(lang, 'fairWageLivePass') : t(lang, 'fairWageLiveFail')}
        </span>
      </div>

      {/* 4. Workers Needed Stepper */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-2">
          {t(lang, 'workersCountLabel')}
        </label>
        <div className="inline-flex items-center gap-3 p-1 rounded-xl border border-slate-300 bg-slate-50">
          <button
            type="button"
            onClick={() => setWorkersNeeded((n) => Math.max(1, n - 1))}
            aria-label="Decrease workers"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="font-mono-nums text-base font-bold text-slate-900 px-3">
            {workersNeeded}
          </span>
          <button
            type="button"
            onClick={() => setWorkersNeeded((n) => Math.min(20, n + 1))}
            aria-label="Increase workers"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 5. Perks Checkboxes */}
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-2">
          {t(lang, 'perksCheckLabel')}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {PERK_KEYS.map((perk) => {
            const checked = perks.includes(perk);
            return (
              <label
                key={perk}
                className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                  checked
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePerk(perk)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>{t(lang, `perks.${perk}`)}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Direct Pay Notice */}
      <div className="text-xs text-slate-600 flex items-center gap-2">
        <Banknote className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
        <span>{t(lang, 'directPayNote')}</span>
      </div>

      <button
        type="submit"
        className="w-full min-h-[48px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 transition-colors cursor-pointer"
      >
        {t(lang, 'publishJobBtn')}
      </button>
    </form>
  );

  const myFirestoreJobs =
    chatProfile?.role === 'hirer'
      ? firestoreJobs.filter((j) => j.hirerUid === chatProfile.uid)
      : [];
  const myFirestoreApps =
    chatProfile?.role === 'hirer'
      ? firestoreApplications.filter((a) => a.hirerUid === chatProfile.uid)
      : [];

  const ManageJobsPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">{t(lang, 'myPostedJobsTitle')}</h2>
        <button
          type="button"
          onClick={() => setSortByRating((s) => !s)}
          className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            sortByRating
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : 'border-slate-300 bg-white text-slate-700'
          }`}
        >
          <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'sortByRating')}</span>
        </button>
      </div>

      {chatProfile?.role === 'hirer' && (myFirestoreApps.length > 0 || myFirestoreJobs.length > 0) && (
        <section className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>
                {t(lang, 'chat.liveJobBadge')} ({myFirestoreJobs.length}) ·{' '}
                {t(lang, 'applicantsHeading')} ({myFirestoreApps.length})
              </span>
            </div>
          </div>

          {myFirestoreApps.length === 0 ? (
            <p className="text-xs text-emerald-900/80">{t(lang, 'noApplicantsYet')}</p>
          ) : (
            <div className="space-y-2.5">
              {myFirestoreApps.map((fsApp) => (
                <div
                  key={fsApp.applicationId}
                  className="rounded-xl bg-white border border-emerald-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{fsApp.workerName}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                        {t(lang, `status.${fsApp.status}`)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {t(lang, `skills.${fsApp.skillKey}`)} · {fsApp.jobDistrict} ·{' '}
                      <span className="font-mono-nums font-semibold">
                        ₹{fsApp.dailyWage.toLocaleString('en-IN')}
                      </span>
                      {fsApp.workerLocation ? ` · ${fsApp.workerLocation}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {fsApp.status === 'applied' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void chatService
                              .updateFirestoreApplicationStatus(fsApp.applicationId, 'accepted')
                              .catch((err) =>
                                setToast(err instanceof Error ? err.message : 'Error updating')
                              )
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer"
                        >
                          {t(lang, 'acceptApplicant')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void chatService
                              .updateFirestoreApplicationStatus(fsApp.applicationId, 'rejected')
                              .catch((err) =>
                                setToast(err instanceof Error ? err.message : 'Error updating')
                              )
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {t(lang, 'rejectApplicant')}
                        </button>
                      </>
                    )}

                    {onOpenChat && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenChat({
                            jobId: fsApp.jobId,
                            jobTitle: `${t(lang, `skills.${fsApp.skillKey}`)} · ${fsApp.jobDistrict}`,
                            partnerUid: fsApp.workerUid,
                            partnerName: fsApp.workerName,
                            partnerRole: 'worker',
                            partnerImage: fsApp.workerImage,
                          })
                        }
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t(lang, 'chat.messageWorkerBtn')}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {postedJobs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
          {t(lang, 'noPostedJobs')}
        </div>
      ) : (
        <div className="space-y-4">
          {postedJobs.map((job) => {
            const sortedApplicants = sortApplicants(job.applicants);
            return (
              <article
                key={job.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
              >
                {/* Job Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <SkillIcon skill={job.skill_key} className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {t(lang, `skills.${job.skill_key}`)}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            job.status === 'open'
                              ? 'bg-emerald-100 text-emerald-900'
                              : job.status === 'accepted'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-900 text-white'
                          }`}
                        >
                          {t(lang, `status.${job.status}`)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          {t(lang, `districts.${job.district}`)}
                          {job.site_area ? ` · ${job.site_area}` : ''}
                        </span>
                        {job.work_date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono-nums">
                              <Calendar className="w-3 h-3" aria-hidden="true" />
                              {job.work_date}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" aria-hidden="true" />
                          <span className="font-mono-nums">
                            {job.accepted_count}/{job.workers_needed}
                          </span>{' '}
                          {t(lang, 'slotsFilled')}
                        </span>
                      </div>
                      {job.landmark && (
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {t(lang, 'maps.landmarkLabel')}: {job.landmark}
                        </p>
                      )}
                      {job.work_note && (
                        <p className="text-xs text-slate-700 mt-1">{job.work_note}</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right space-y-1.5">
                    <div className="font-mono-nums text-xl font-bold text-slate-900">
                      ₹{job.daily_wage.toLocaleString('en-IN')}
                      <span className="text-xs font-medium text-slate-500">
                        {' '}
                        {t(lang, 'perDay')}
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {job.fair_wage_badge && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          {t(lang, 'fairWageBadge')}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        <Banknote className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                        {t(lang, 'directPayBadge')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Repost Quick Action */}
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-600">
                    {t(lang, 'applicantsHeading')} ({sortedApplicants.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleRepostSimilar(job)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'repostJob')}</span>
                  </button>
                </div>

                {/* Applicants List */}
                <div className="space-y-3">
                  {sortedApplicants.length === 0 ? (
                    <p className="text-xs text-slate-500">{t(lang, 'noApplicantsYet')}</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {sortedApplicants.map((app) => {
                        const prof = app.workerProfile;
                        const isAccepted = app.status === 'accepted';
                        const isCompleted = app.status === 'completed';
                        return (
                          <div key={app.id} className="py-3 first:pt-0 last:pb-0 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-slate-900">
                                    {app.worker_name}
                                  </span>

                                  {/* Clickable Star Rating Badge */}
                                  <button
                                    type="button"
                                    onClick={() => setInspectWorkerId(app.worker_id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                                  >
                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                    <span className="font-mono-nums">
                                      {prof.totalRatings > 0
                                        ? `${prof.averageRating.toFixed(1)} (${prof.totalRatings})`
                                        : t(lang, 'newWorker')}
                                    </span>
                                  </button>
                                </div>

                                <div className="text-xs text-slate-600">
                                  {t(lang, 'fromState')}:{' '}
                                  <strong className="text-slate-800">{prof.homeState}</strong> ·{' '}
                                  {prof.skills.map((s) => t(lang, `skills.${s}`)).join(', ')}
                                </div>

                                {prof.topTags.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {prof.topTags.slice(0, 3).map((tag) => (
                                      <span
                                        key={tag}
                                        className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-700"
                                      >
                                        {t(lang, `ratingTags.${tag}`)}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {onOpenChat && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenChat({
                                        jobId: String(job.id),
                                        jobTitle: `${t(lang, `skills.${job.skill_key}`)} · ${t(
                                          lang,
                                          `districts.${job.district}`
                                        )}`,
                                        partnerName: app.worker_name,
                                        partnerRole: 'worker',
                                      })
                                    }
                                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-700 bg-emerald-50 text-emerald-900 text-xs font-bold hover:bg-emerald-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{t(lang, 'chat.messageWorkerBtn')}</span>
                                  </button>
                                )}

                                {job.status === 'open' && app.status === 'applied' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleAccept(app.id)}
                                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors cursor-pointer"
                                    >
                                      {t(lang, 'acceptApplicant')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleReject(app.id)}
                                      className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                                    >
                                      {t(lang, 'rejectApplicant')}
                                    </button>
                                  </>
                                )}

                                {(isAccepted || isCompleted) && app.confirmationCard && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCardAppId(
                                        expandedCardAppId === app.id ? null : app.id
                                      )
                                    }
                                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-700 text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors cursor-pointer"
                                  >
                                    {t(lang, 'viewConfirmation')}
                                  </button>
                                )}

                                {isAccepted && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRatingTarget({
                                        applicationId: app.id,
                                        workerName: app.worker_name,
                                        agreedWage: job.daily_wage,
                                        step: 'confirm_payment',
                                      })
                                    }
                                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                                  >
                                    {t(lang, 'markCompleted')}
                                  </button>
                                )}

                                {isCompleted && !app.reviewed && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRatingTarget({
                                        applicationId: app.id,
                                        workerName: app.worker_name,
                                        agreedWage: job.daily_wage,
                                        step: 'rate',
                                      })
                                    }
                                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors cursor-pointer"
                                  >
                                    {t(lang, 'rateWorkerBtn')}
                                  </button>
                                )}

                                {isCompleted && app.reviewed && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {t(lang, 'reviewedLabel')}
                                  </span>
                                )}

                                {app.status === 'rejected' && (
                                  <span className="text-xs font-medium text-slate-400">
                                    {t(lang, 'status.rejected')}
                                  </span>
                                )}
                              </div>
                            </div>

                            {app.confirmationCard &&
                              (expandedCardAppId === app.id || isAccepted) && (
                                <BilingualConfirmationCard
                                  card={app.confirmationCard}
                                  hirerName={currentUser.name}
                                  workerName={app.worker_name}
                                  contactPhone={app.worker_phone}
                                  viewerLang={lang}
                                />
                              )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  const WorkerComplaintsPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {t(lang, 'safety.hirerComplaintsTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {t(lang, 'safety.hirerComplaintsDesc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectTab('manage')}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
        >
          {t(lang, 'navManageJobs')}
        </button>
      </div>

      <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
        {t(lang, 'safety.cannotDeleteNote')}
      </p>

      {hirerComplaints.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
          {t(lang, 'safety.noHirerComplaints')}
        </div>
      ) : (
        <div className="space-y-4">
          {hirerComplaints.map((c) => {
            const severe = isComplaintHighSeverity(c.category);
            const over48h = isComplaintOver48hUnanswered(c);
            const latestHirerReply = [...c.responses]
              .reverse()
              .find((r) => r.sender_role === 'hirer');
            const canAcknowledge = c.status === 'submitted' || c.status === 'delivered';
            const isResolved = c.status === 'resolved';

            return (
              <article
                key={c.id}
                className={`rounded-2xl bg-white border p-5 space-y-4 ${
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
                        {t(lang, 'workerLabel')}:{' '}
                        <strong className="text-slate-900">
                          {c.anonymous_display
                            ? t(lang, 'safety.anonymousWorkerLabel')
                            : c.worker_name}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">
                        {t(lang, 'safety.submittedOnLabel')}: {formatComplaintTimestamp(c.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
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
                </div>

                {latestHirerReply && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1">
                    <div className="font-bold text-sky-950 flex items-center justify-between gap-2">
                      <span>{t(lang, 'safety.submitResponseBtn')}</span>
                      <span className="font-mono-nums text-[11px] text-sky-700">
                        {formatComplaintTimestamp(latestHirerReply.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-800">{latestHirerReply.message}</p>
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
                    <span>View Complaint</span>
                  </button>

                  {canAcknowledge && (
                    <button
                      type="button"
                      onClick={() => handleAcknowledgeComplaint(c.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t(lang, 'safety.acknowledgeBtn')}</span>
                    </button>
                  )}

                  {!isResolved && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveComplaintId(c.id)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t(lang, 'safety.submitResponseBtn')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveComplaintId(c.id)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {t(lang, 'safety.requestInfoBtn')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveComplaintId(c.id)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t(lang, 'safety.markResolvedBtn')}</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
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

      {/* Prominent Unread Worker Complaint Notification Banner */}
      {activeTab !== 'complaints' && alertBadgeCount > 0 && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-red-900">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-mono-nums">{alertBadgeCount}</span>{' '}
              {t(lang, 'safety.unreadComplaintAlert')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('complaints')}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-red-700 text-white text-xs font-bold hover:bg-red-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'navWorkerComplaints')}</span>
          </button>
        </div>
      )}

      {/* Hirer KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-600">{t(lang, 'kpiOpenJobs')}</div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-slate-900">
            {openJobsCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-600">
            {t(lang, 'kpiPendingApplicants')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-amber-700">
            {pendingApplicantsCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-600">
            {t(lang, 'kpiConfirmedShifts')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-emerald-700">
            {confirmedShiftsCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-600">
            {t(lang, 'kpiCompletedShifts')}
          </div>
          <div className="mt-1 font-mono-nums text-2xl font-bold text-slate-900">
            {completedShiftsCount}
          </div>
        </div>
      </div>

      {activeTab === 'complaints' ? (
        WorkerComplaintsPanel
      ) : (
        /* Desktop 2-column layout; Mobile toggles between activeTab ('post' | 'manage') */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`lg:col-span-5 ${activeTab === 'post' ? 'block' : 'hidden lg:block'}`}>
            {PostJobPanel}
          </div>
          <div className={`lg:col-span-7 ${activeTab === 'manage' ? 'block' : 'hidden lg:block'}`}>
            {ManageJobsPanel}
          </div>
        </div>
      )}

      <WorkerReviewDrawer
        workerId={inspectWorkerId}
        lang={lang}
        onClose={() => setInspectWorkerId(null)}
        onMessageWorker={
          onOpenChat
            ? (workerName) => {
                setInspectWorkerId(null);
                onOpenChat({
                  jobId: 'direct_profile',
                  jobTitle: `${t(lang, 'navMessages')} · ${workerName}`,
                  partnerName: workerName,
                  partnerRole: 'worker',
                });
              }
            : undefined
        }
      />

      <WorkerRatingModal
        isOpen={Boolean(ratingTarget)}
        step={ratingTarget?.step || 'confirm_payment'}
        workerName={ratingTarget?.workerName || ''}
        agreedWage={ratingTarget?.agreedWage || 0}
        lang={lang}
        onClose={() => setRatingTarget(null)}
        onConfirmPaymentSettled={handleConfirmPaymentAndComplete}
        onSubmitReview={handleSubmitReview}
      />

      <ComplaintDetailModal
        complaint={activeComplaint}
        lang={lang}
        viewerRole="hirer"
        viewerId={currentUser.id}
        onClose={() => {
          setActiveComplaintId(null);
          onClearSelectedComplaint?.();
        }}
        onUpdated={onDataChanged}
      />
    </div>
  );
};
