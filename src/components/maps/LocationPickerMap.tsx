import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { CheckCircle2, Crosshair, MapPin, Search } from 'lucide-react';
import { t } from '../../i18n';
import { DistrictName, LangCode } from '../../types';
import {
  DISTRICT_CENTERS,
  KERALA_BOUNDS,
  searchKeralaPlacesLocally,
} from '../../utils/keralaGeo';
import { LeafletMapCanvas, LeafletMarkerItem } from './LeafletMapCanvas';
import { useGoogleMapsFailed, useMapContext } from './MapProvider';

interface LocationPickerMapProps {
  district: DistrictName;
  latitude: number | null;
  longitude: number | null;
  fullAddress: string;
  landmark: string;
  lang: LangCode;
  onLocationChange: (loc: {
    latitude: number;
    longitude: number;
    fullAddress?: string;
    siteArea?: string;
  }) => void;
  onFullAddressChange: (val: string) => void;
  onLandmarkChange: (val: string) => void;
}

interface PlaceResultShape {
  fetchFields: (opts: { fields: string[] }) => Promise<unknown>;
  location?: { lat: () => number; lng: () => number };
  formattedAddress?: string;
  displayName?: string;
}

interface PlacePredictionShape {
  placeId?: string;
  text: { text: string };
  toPlace: () => PlaceResultShape;
}

interface PlacesLibraryShape {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: {
      input: string;
      sessionToken?: unknown;
      includedRegionCodes?: string[];
      locationBias?: { north: number; south: number; east: number; west: number };
    }) => Promise<{ suggestions: Array<{ placePrediction?: PlacePredictionShape }> }>;
  };
}

interface SearchSuggestionItem {
  id: string;
  label: string;
  lat?: number;
  lng?: number;
  placePrediction?: PlacePredictionShape;
}

const PlacesSearchBridge: React.FC<{
  query: string;
  onSuggestions: (items: SearchSuggestionItem[]) => void;
  placesLibReady: (lib: PlacesLibraryShape | null) => void;
}> = ({ query, onSuggestions, placesLibReady }) => {
  const placesLib = useMapsLibrary('places') as unknown as PlacesLibraryShape | null;
  const sessionTokenRef = useRef<unknown | null>(null);

  useEffect(() => {
    placesLibReady(placesLib || null);
  }, [placesLib, placesLibReady]);

  useEffect(() => {
    if (!placesLib || query.trim().length < 2) {
      onSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const request = {
          input: query.trim(),
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['in'],
          locationBias: KERALA_BOUNDS,
        };
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        if (cancelled) return;
        const mapped: SearchSuggestionItem[] = suggestions
          .filter((s): s is { placePrediction: PlacePredictionShape } =>
            Boolean(s.placePrediction)
          )
          .slice(0, 6)
          .map((s, idx) => ({
            id: s.placePrediction.placeId || `gp-${idx}`,
            label: s.placePrediction.text.text,
            placePrediction: s.placePrediction,
          }));
        onSuggestions(mapped);
      } catch {
        if (!cancelled) onSuggestions([]);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query, onSuggestions]);

  return null;
};

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  district,
  latitude,
  longitude,
  fullAddress,
  landmark,
  lang,
  onLocationChange,
  onFullAddressChange,
  onLandmarkChange,
}) => {
  const { shouldUseGoogleMaps } = useMapContext();
  const googleFailed = useGoogleMapsFailed();
  const useGoogleNow = shouldUseGoogleMaps && !googleFailed;

  const [searchQuery, setSearchQuery] = useState('');
  const [googleSuggestions, setGoogleSuggestions] = useState<SearchSuggestionItem[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [placesLib, setPlacesLib] = useState<PlacesLibraryShape | null>(null);

  const districtCenter = DISTRICT_CENTERS[district] || DISTRICT_CENTERS.Palakkad;
  const activeCenter = useMemo(
    () =>
      latitude != null && longitude != null
        ? { lat: latitude, lng: longitude }
        : { lat: districtCenter.lat, lng: districtCenter.lng },
    [latitude, longitude, districtCenter.lat, districtCenter.lng]
  );

  const localMatches = useMemo(() => {
    if (!showDropdown && searchQuery.trim().length === 0) return [];
    return searchKeralaPlacesLocally(searchQuery);
  }, [searchQuery, showDropdown]);

  const handleSelectGoogleSuggestion = async (item: SearchSuggestionItem) => {
    if (!item.placePrediction) return;
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'displayName'],
      });
      if (place.location) {
        const lat = Number(place.location.lat().toFixed(6));
        const lng = Number(place.location.lng().toFixed(6));
        const addr = place.formattedAddress || item.label;
        onLocationChange({
          latitude: lat,
          longitude: lng,
          fullAddress: addr,
          siteArea: place.displayName || undefined,
        });
        setSearchQuery(addr);
      }
    } catch {
      // ignore place fetch error
    } finally {
      setShowDropdown(false);
      setGoogleSuggestions([]);
    }
  };

  const handleSelectLocalPlace = (place: {
    label: string;
    lat: number;
    lng: number;
  }) => {
    onLocationChange({
      latitude: Number(place.lat.toFixed(6)),
      longitude: Number(place.lng.toFixed(6)),
      fullAddress: fullAddress.trim() || place.label,
      siteArea: place.label.split(',')[0],
    });
    setSearchQuery(place.label);
    setShowDropdown(false);
  };

  const handleUseDistrictCenter = () => {
    onLocationChange({
      latitude: Number(districtCenter.lat.toFixed(6)),
      longitude: Number(districtCenter.lng.toFixed(6)),
    });
  };

  const leafletMarkers: LeafletMarkerItem[] = useMemo(
    () => [
      {
        id: 'picker-pin',
        lat: activeCenter.lat,
        lng: activeCenter.lng,
        label: 'PIN',
        colorHex: '#047857',
        borderHex: '#064E3B',
        draggable: true,
        isSelected: true,
        onDragEnd: (lat, lng) =>
          onLocationChange({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
          }),
      },
    ],
    [activeCenter.lat, activeCenter.lng, onLocationChange]
  );

  const hasCapturedCoords = latitude != null && longitude != null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      {useGoogleNow && (
        <PlacesSearchBridge
          query={searchQuery}
          onSuggestions={setGoogleSuggestions}
          placesLibReady={setPlacesLib}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-900">{t(lang, 'maps.pickerTitle')}</h3>
          <p className="text-[11px] text-slate-600">{t(lang, 'maps.pickerSearchHint')}</p>
        </div>
        <button
          type="button"
          onClick={handleUseDistrictCenter}
          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          <span>{t(lang, `districts.${district}`)}</span>
        </button>
      </div>

      {/* Address / Town Search */}
      <div className="relative">
        <label htmlFor="hirer-location-search" className="sr-only">
          {t(lang, 'maps.pickerSearchLabel')}
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="hirer-location-search"
            type="text"
            value={searchQuery}
            onFocus={() => setShowDropdown(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowDropdown(true);
            }}
            placeholder={t(lang, 'maps.pickerSearchPlaceholder')}
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        {showDropdown && (googleSuggestions.length > 0 || localMatches.length > 0) && (
          <div className="absolute left-0 right-0 mt-1 z-[450] rounded-xl bg-white border border-slate-200 shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
            {useGoogleNow &&
              placesLib &&
              googleSuggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectGoogleSuggestion(s)}
                  className="w-full text-left px-3 py-2.5 text-xs text-slate-800 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            {localMatches.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => handleSelectLocalPlace(m)}
                className="w-full text-left px-3 py-2.5 text-xs text-slate-800 hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </span>
                <span className="font-mono-nums text-[10px] text-slate-500 shrink-0">
                  {m.lat.toFixed(3)}, {m.lng.toFixed(3)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Map Picker */}
      <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
        {useGoogleNow ? (
          <div className="w-full h-56">
            <GoogleMap
              defaultCenter={activeCenter}
              center={activeCenter}
              defaultZoom={13}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              onClick={(e) => {
                const ll = e.detail.latLng;
                if (!ll) return;
                onLocationChange({
                  latitude: Number(ll.lat.toFixed(6)),
                  longitude: Number(ll.lng.toFixed(6)),
                });
              }}
              className="w-full h-full"
            >
              <AdvancedMarker
                position={activeCenter}
                draggable
                onDragEnd={(e) => {
                  const ll = e.latLng;
                  if (!ll) return;
                  onLocationChange({
                    latitude: Number(ll.lat().toFixed(6)),
                    longitude: Number(ll.lng().toFixed(6)),
                  });
                }}
              >
                <Pin background="#047857" borderColor="#064E3B" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            </GoogleMap>
          </div>
        ) : (
          <LeafletMapCanvas
            center={activeCenter}
            zoom={13}
            markers={leafletMarkers}
            className="w-full h-56 z-0"
            onMapClick={(lat, lng) =>
              onLocationChange({
                latitude: Number(lat.toFixed(6)),
                longitude: Number(lng.toFixed(6)),
              })
            }
          />
        )}
      </div>

      {/* Landmark & Full Address Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="hirer-landmark-input"
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            {t(lang, 'maps.landmarkLabel')}
          </label>
          <input
            id="hirer-landmark-input"
            type="text"
            maxLength={140}
            value={landmark}
            onChange={(e) => onLandmarkChange(e.target.value)}
            placeholder={t(lang, 'maps.landmarkPlaceholder')}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label
            htmlFor="hirer-full-address-input"
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            {t(lang, 'maps.fullAddressLabel')}
          </label>
          <input
            id="hirer-full-address-input"
            type="text"
            maxLength={220}
            value={fullAddress}
            onChange={(e) => onFullAddressChange(e.target.value)}
            placeholder={t(lang, 'maps.fullAddressPlaceholder')}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </div>

      {/* Live Preview Before Publishing */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
          hasCapturedCoords
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        <div className="space-y-0.5 min-w-0">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                hasCapturedCoords ? 'text-emerald-700' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>
              {hasCapturedCoords
                ? t(lang, 'maps.coordinatesCaptured')
                : t(lang, 'maps.noCoordinatesYet')}
            </span>
          </div>
          {(fullAddress || landmark) && (
            <div className="text-[11px] text-slate-700 truncate">
              {fullAddress}
              {fullAddress && landmark ? ' · ' : ''}
              {landmark}
            </div>
          )}
        </div>

        <span className="font-mono-nums text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800 shrink-0">
          {(latitude ?? activeCenter.lat).toFixed(4)}, {(longitude ?? activeCenter.lng).toFixed(4)}
        </span>
      </div>
    </div>
  );
};
