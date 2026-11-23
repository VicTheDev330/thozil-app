import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface LeafletMarkerItem {
  id: string | number;
  lat: number;
  lng: number;
  label: string;
  colorHex: string;
  borderHex: string;
  textHex?: string;
  isWorker?: boolean;
  isSelected?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onDragEnd?: (lat: number, lng: number) => void;
}

interface LeafletMapCanvasProps {
  center: { lat: number; lng: number };
  zoom: number;
  markers: LeafletMarkerItem[];
  className?: string;
  onMapClick?: (lat: number, lng: number) => void;
  radiusCircleKm?: number | null;
  radiusCenter?: { lat: number; lng: number } | null;
}

export const LeafletMapCanvas: React.FC<LeafletMapCanvasProps> = ({
  center,
  zoom,
  markers,
  className = 'w-full h-72',
  onMapClick,
  radiusCircleKm,
  radiusCenter,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (radiusCenter && radiusCircleKm && radiusCircleKm > 0) {
      L.circle([radiusCenter.lat, radiusCenter.lng], {
        radius: radiusCircleKm * 1000,
        color: '#047857',
        weight: 1.5,
        fillColor: '#10b981',
        fillOpacity: 0.08,
      }).addTo(group);
    }

    for (const item of markers) {
      const iconHtml = item.isWorker
        ? `<div style="width:20px;height:20px;border-radius:9999px;background:#2563EB;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.55);"></div>`
        : `<div style="min-width:${item.isSelected ? '34px' : '28px'};height:${item.isSelected ? '34px' : '28px'};padding:0 6px;border-radius:9999px;background:${item.colorHex};border:2.5px solid ${item.isSelected ? '#0F172A' : '#FFFFFF'};color:${item.textHex || '#FFFFFF'};font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(15,23,42,0.28);transform:${item.isSelected ? 'scale(1.12)' : 'scale(1)'};">${item.label}</div>`;

      const icon = L.divIcon({
        className: 'thozhil-leaflet-pin',
        html: iconHtml,
        iconSize: item.isWorker ? [20, 20] : [32, 32],
        iconAnchor: item.isWorker ? [10, 10] : [16, 16],
      });

      const marker = L.marker([item.lat, item.lng], {
        icon,
        draggable: Boolean(item.draggable),
        zIndexOffset: item.isSelected ? 500 : item.isWorker ? 400 : 100,
      });

      if (item.onClick) {
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          item.onClick?.();
        });
      }

      if (item.draggable && item.onDragEnd) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          item.onDragEnd?.(pos.lat, pos.lng);
        });
      }

      marker.addTo(group);
    }
  }, [markers, radiusCircleKm, radiusCenter]);

  return <div ref={containerRef} className={className} />;
};
