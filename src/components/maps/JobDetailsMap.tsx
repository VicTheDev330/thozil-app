import React, { useMemo } from 'react';
import { AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { t } from '../../i18n';
import { DistrictName, LangCode, SkillKey } from '../../types';
import {
  SKILL_MARKER_META,
  buildGoogleMapsDirectionsUrl,
  formatDistanceKm,
  getJobCoordinates,
  haversineDistanceKm,
} from '../../utils/keralaGeo';
import { LeafletMapCanvas, LeafletMarkerItem } from './LeafletMapCanvas';
import { useGoogleMapsFailed, useMapContext } from './MapProvider';

interface JobDetailsMapProps {
  district: DistrictName;
  siteArea?: string;
  fullAddress?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  skillKey: SkillKey;
  workerLocation?: { lat: number; lng: number } | null;
  lang: LangCode;
}

export const JobDetailsMap: React.FC<JobDetailsMapProps> = ({
  district,
  siteArea,
  fullAddress,
  landmark,
  latitude,
  longitude,
  skillKey,
  workerLocation,
  lang,
}) => {
  const { shouldUseGoogleMaps } = useMapContext();
  const googleFailed = useGoogleMapsFailed();
  const useGoogleNow = shouldUseGoogleMaps && !googleFailed;

  const coords = useMemo(
    () => getJobCoordinates({ district, latitude, longitude }),
    [district, latitude, longitude]
  );

  const distanceKm = useMemo(() => {
    if (!workerLocation) return null;
    return haversineDistanceKm(workerLocation.lat, workerLocation.lng, coords.lat, coords.lng);
  }, [workerLocation, coords.lat, coords.lng]);

  const style = SKILL_MARKER_META[skillKey];
  const directionsUrl = buildGoogleMapsDirectionsUrl(coords.lat, coords.lng);

  const leafletMarkers: LeafletMarkerItem[] = useMemo(() => {
    const items: LeafletMarkerItem[] = [
      {
        id: 'detail-job-pin',
        lat: coords.lat,
        lng: coords.lng,
        label: style.code,
        colorHex: style.hex,
        borderHex: style.borderHex,
        textHex: style.glyphHex,
        isSelected: true,
      },
    ];
    if (workerLocation) {
      items.push({
        id: 'detail-worker-pin',
        lat: workerLocation.lat,
        lng: workerLocation.lng,
        label: t(lang, 'maps.workerPinLabel'),
        colorHex: '#2563EB',
        borderHex: '#1D4ED8',
        isWorker: true,
      });
    }
    return items;
  }, [coords.lat, coords.lng, style, workerLocation, lang]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{t(lang, 'maps.jobLocationTitle')}</span>
        </h3>
        {distanceKm !== null && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono-nums text-[11px] font-bold">
            <Navigation className="w-3 h-3" aria-hidden="true" />
            <span>
              {formatDistanceKm(distanceKm)} {t(lang, 'maps.awaySuffix')}
            </span>
          </span>
        )}
      </div>

      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
        {useGoogleNow ? (
          <div className="w-full h-48">
            <GoogleMap
              defaultCenter={{ lat: coords.lat, lng: coords.lng }}
              center={{ lat: coords.lat, lng: coords.lng }}
              defaultZoom={coords.isApproximate ? 11 : 14}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              className="w-full h-full"
            >
              <AdvancedMarker position={{ lat: coords.lat, lng: coords.lng }}>
                <Pin
                  background={style.hex}
                  borderColor={style.borderHex}
                  glyphColor={style.glyphHex}
                  glyph={style.code}
                />
              </AdvancedMarker>
              {workerLocation && (
                <AdvancedMarker position={workerLocation}>
                  <div className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold border-2 border-white shadow">
                    {t(lang, 'maps.workerPinLabel')}
                  </div>
                </AdvancedMarker>
              )}
            </GoogleMap>
          </div>
        ) : (
          <LeafletMapCanvas
            center={{ lat: coords.lat, lng: coords.lng }}
            zoom={coords.isApproximate ? 11 : 14}
            markers={leafletMarkers}
            className="w-full h-48 z-0"
          />
        )}
      </div>

      <div className="space-y-1 text-xs text-slate-700">
        <div>
          <span className="font-semibold text-slate-900">
            {t(lang, `districts.${district}`)}
          </span>
          {siteArea ? <span> · {siteArea}</span> : null}
        </div>
        {fullAddress && (
          <div className="text-slate-700">
            <strong className="text-slate-900">{t(lang, 'maps.fullAddressLabel')}: </strong>
            {fullAddress}
          </div>
        )}
        {landmark && (
          <div className="text-slate-700">
            <strong className="text-slate-900">{t(lang, 'maps.landmarkLabel')}: </strong>
            {landmark}
          </div>
        )}
        {coords.isApproximate && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
            {t(lang, 'maps.approxPinNote')}
          </p>
        )}
      </div>

      <a
        href={directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
      >
        <ExternalLink className="w-4 h-4" aria-hidden="true" />
        <span>{t(lang, 'maps.openInGoogleMaps')}</span>
      </a>
    </div>
  );
};
