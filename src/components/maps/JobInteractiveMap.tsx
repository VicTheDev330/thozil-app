import React, { useMemo } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  InfoWindow,
  Pin,
} from '@vis.gl/react-google-maps';
import { Banknote, Briefcase, Calendar, Eye, MapPin, Navigation, ShieldCheck, Users, X } from 'lucide-react';
import { t } from '../../i18n';
import { EnrichedJob, LangCode } from '../../types';
import {
  KERALA_CENTER,
  SKILL_MARKER_META,
  formatDistanceKm,
  getJobCoordinates,
} from '../../utils/keralaGeo';
import { LeafletMapCanvas, LeafletMarkerItem } from './LeafletMapCanvas';
import { useGoogleMapsFailed, useMapContext } from './MapProvider';

interface JobInteractiveMapProps {
  jobs: EnrichedJob[];
  lang: LangCode;
  workerLocation: { lat: number; lng: number } | null;
  maxDistanceKm: number | null;
  selectedJob: EnrichedJob | null;
  onSelectJob: (job: EnrichedJob | null) => void;
  onViewDetails: (job: EnrichedJob) => void;
  onApply: (jobId: number) => void;
}

const JobInfoCardContent: React.FC<{
  job: EnrichedJob;
  lang: LangCode;
  onClose: () => void;
  onViewDetails: (job: EnrichedJob) => void;
  onApply: (jobId: number) => void;
}> = ({ job, lang, onClose, onViewDetails, onApply }) => {
  const remainingSlots = Math.max(0, job.workers_needed - job.accepted_count);
  const style = SKILL_MARKER_META[job.skill_key];

  return (
    <div className="space-y-2.5 text-slate-900 min-w-[240px] max-w-[300px]">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${style.badgeClass}`}>
              {t(lang, `skills.${job.skill_key}`)}
            </span>
            {job.fair_wage_badge && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              </span>
            )}
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {t(lang, `skills.${job.skill_key}`)} · {job.hirer_name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, 'close')}
          className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-baseline justify-between gap-2 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200">
        <div className="font-mono-nums text-base font-bold text-slate-900">
          ₹{job.daily_wage.toLocaleString('en-IN')}{' '}
          <span className="text-[11px] font-medium text-slate-500">{t(lang, 'perDay')}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800">
          <Banknote className="w-3 h-3" aria-hidden="true" />
          <span>Cash / UPI</span>
        </span>
      </div>

      <div className="space-y-1 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {t(lang, `districts.${job.district}`)}
            {job.site_area ? ` · ${job.site_area}` : ''}
          </span>
        </div>
        {job.work_date && (
          <div className="flex items-center gap-1.5 font-mono-nums">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>{job.work_date}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span className="font-mono-nums font-semibold text-slate-800">{remainingSlots}</span>{' '}
            <span>{t(lang, 'maps.positionsAvailable')}</span>
          </span>
          {job.distance_km != null && (
            <span className="inline-flex items-center gap-1 font-mono-nums font-bold text-emerald-700">
              <Navigation className="w-3 h-3" aria-hidden="true" />
              {formatDistanceKm(job.distance_km)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onViewDetails(job)}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'maps.viewDetailsBtn')}</span>
        </button>
        <button
          type="button"
          disabled={job.user_applied}
          onClick={() => onApply(job.id)}
          className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
            job.user_applied
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 cursor-default'
              : 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
          }`}
        >
          {job.user_applied ? t(lang, 'appliedLabel') : t(lang, 'applyNow')}
        </button>
      </div>
    </div>
  );
};

export const JobInteractiveMap: React.FC<JobInteractiveMapProps> = ({
  jobs,
  lang,
  workerLocation,
  maxDistanceKm,
  selectedJob,
  onSelectJob,
  onViewDetails,
  onApply,
}) => {
  const { shouldUseGoogleMaps } = useMapContext();
  const googleFailed = useGoogleMapsFailed();

  const center = workerLocation || KERALA_CENTER;
  const zoom = workerLocation ? (maxDistanceKm && maxDistanceKm <= 10 ? 12 : 10) : 7.5;

  const leafletMarkers: LeafletMarkerItem[] = useMemo(() => {
    const items: LeafletMarkerItem[] = jobs.map((job) => {
      const coords = getJobCoordinates(job);
      const style = SKILL_MARKER_META[job.skill_key];
      return {
        id: job.id,
        lat: coords.lat,
        lng: coords.lng,
        label: style.code,
        colorHex: style.hex,
        borderHex: style.borderHex,
        textHex: style.glyphHex,
        isSelected: selectedJob?.id === job.id,
        onClick: () => onSelectJob(job),
      };
    });

    if (workerLocation) {
      items.push({
        id: 'worker-pin',
        lat: workerLocation.lat,
        lng: workerLocation.lng,
        label: t(lang, 'maps.workerPinLabel'),
        colorHex: '#2563EB',
        borderHex: '#1D4ED8',
        isWorker: true,
      });
    }
    return items;
  }, [jobs, workerLocation, selectedJob, lang, onSelectJob]);

  const useGoogleNow = shouldUseGoogleMaps && !googleFailed;

  const selectedCoords = selectedJob ? getJobCoordinates(selectedJob) : null;

  return (
    <div className="space-y-3">
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
        {useGoogleNow ? (
          <div className="w-full h-[420px] sm:h-[480px]">
            <GoogleMap
              defaultCenter={center}
              center={center}
              defaultZoom={zoom}
              zoom={Math.round(zoom)}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              onClick={() => onSelectJob(null)}
              className="w-full h-full"
            >
              {workerLocation && (
                <AdvancedMarker position={workerLocation} title={t(lang, 'maps.workerPinLabel')}>
                  <div className="px-2 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold border-2 border-white shadow-md">
                    {t(lang, 'maps.workerPinLabel')}
                  </div>
                </AdvancedMarker>
              )}

              {jobs.map((job) => {
                const coords = getJobCoordinates(job);
                const style = SKILL_MARKER_META[job.skill_key];
                const isSelected = selectedJob?.id === job.id;
                return (
                  <AdvancedMarker
                    key={job.id}
                    position={{ lat: coords.lat, lng: coords.lng }}
                    onClick={() => onSelectJob(job)}
                    zIndex={isSelected ? 50 : 10}
                  >
                    <Pin
                      background={style.hex}
                      borderColor={isSelected ? '#0F172A' : style.borderHex}
                      glyphColor={style.glyphHex}
                      glyph={style.code}
                      scale={isSelected ? 1.25 : 1}
                    />
                  </AdvancedMarker>
                );
              })}

              {selectedJob && selectedCoords && (
                <InfoWindow
                  position={{ lat: selectedCoords.lat, lng: selectedCoords.lng }}
                  onCloseClick={() => onSelectJob(null)}
                >
                  <JobInfoCardContent
                    job={selectedJob}
                    lang={lang}
                    onClose={() => onSelectJob(null)}
                    onViewDetails={onViewDetails}
                    onApply={onApply}
                  />
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        ) : (
          <div className="relative">
            <LeafletMapCanvas
              center={center}
              zoom={Math.round(zoom)}
              markers={leafletMarkers}
              className="w-full h-[420px] sm:h-[480px] z-0"
              onMapClick={() => onSelectJob(null)}
              radiusCircleKm={maxDistanceKm}
              radiusCenter={workerLocation}
            />
            <div className="absolute top-3 left-14 z-[400] px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-semibold text-slate-700 shadow-sm">
              {t(lang, 'maps.demoMapNote')}
            </div>

            {selectedJob && (
              <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-80 z-[400] rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xl">
                <JobInfoCardContent
                  job={selectedJob}
                  lang={lang}
                  onClose={() => onSelectJob(null)}
                  onViewDetails={onViewDetails}
                  onApply={onApply}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Skill Legend Bar */}
      <div className="flex flex-wrap items-center gap-2 px-1">
        {(Object.keys(SKILL_MARKER_META) as Array<keyof typeof SKILL_MARKER_META>).map((sk) => {
          const meta = SKILL_MARKER_META[sk];
          return (
            <span
              key={sk}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded-lg"
            >
              <span
                className="w-3 h-3 rounded-full inline-block shrink-0"
                style={{ backgroundColor: meta.hex }}
              />
              <span>{t(lang, `skills.${sk}`)}</span>
            </span>
          );
        })}
        {workerLocation && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg">
            <Briefcase className="w-3 h-3" aria-hidden="true" />
            <span>{t(lang, 'maps.workerPinLabel')}</span>
          </span>
        )}
      </div>
    </div>
  );
};
