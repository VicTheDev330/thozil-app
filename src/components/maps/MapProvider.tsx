import React, { createContext, useContext, useEffect, useState } from 'react';
import { APIProvider, APILoadingStatus, useApiLoadingStatus } from '@vis.gl/react-google-maps';
import { LangCode } from '../../types';

interface MapContextValue {
  hasGoogleKey: boolean;
  quotaOrAuthFailed: boolean;
  shouldUseGoogleMaps: boolean;
  markFallback: () => void;
}

const MapContext = createContext<MapContextValue>({
  hasGoogleKey: false,
  quotaOrAuthFailed: false,
  shouldUseGoogleMaps: false,
  markFallback: () => {},
});

export function useMapContext() {
  return useContext(MapContext);
}

export function useGoogleMapsReady(): boolean {
  const { shouldUseGoogleMaps } = useMapContext();
  const status = useApiLoadingStatus();
  if (!shouldUseGoogleMaps) return false;
  return status === APILoadingStatus.LOADED;
}

export function useGoogleMapsFailed(): boolean {
  const { shouldUseGoogleMaps } = useMapContext();
  const status = useApiLoadingStatus();
  if (!shouldUseGoogleMaps) return true;
  return status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE;
}

interface MapProviderProps {
  lang: LangCode;
  children: React.ReactNode;
}

const SUPPORTED_MAPS_LANGS: Record<LangCode, string> = {
  en: 'en',
  ml: 'ml',
  hi: 'hi',
  bn: 'bn',
  or: 'or',
  as: 'as',
};

export const MapProvider: React.FC<MapProviderProps> = ({ lang, children }) => {
  const rawKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const apiKey = rawKey.trim();
  const hasGoogleKey = apiKey.length > 10 && !apiKey.includes('MY_GOOGLE_MAPS');
  const [quotaOrAuthFailed, setQuotaOrAuthFailed] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaOrAuthFailed(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const shouldUseGoogleMaps = hasGoogleKey && !quotaOrAuthFailed;

  const value: MapContextValue = {
    hasGoogleKey,
    quotaOrAuthFailed,
    shouldUseGoogleMaps,
    markFallback: () => setQuotaOrAuthFailed(true),
  };

  if (!shouldUseGoogleMaps) {
    return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
  }

  return (
    <MapContext.Provider value={value}>
      <APIProvider
        apiKey={apiKey}
        libraries={['marker', 'places']}
        language={SUPPORTED_MAPS_LANGS[lang] || 'en'}
        region="IN"
        onError={() => setQuotaOrAuthFailed(true)}
      >
        {children}
      </APIProvider>
    </MapContext.Provider>
  );
};
