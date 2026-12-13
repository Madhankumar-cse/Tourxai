import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Layers, Mountain, Play, Pause, RotateCcw } from 'lucide-react';
import { BalancingRecommendation, Destination } from '../types/tourism';
import { getDestinationMarkerCategory3D } from '../domain/map-3d';

interface MapLibre3DTerrainCanvasProps {
  visibleDestinations: Destination[];
  selectedDestination: Destination | null;
  routeStops: Destination[];
  balancingAlternatives: BalancingRecommendation[];
  showBalancingArcs: boolean;
  onSelectDestination: (destId: string) => void;
  onSwitchToThreeRelief: () => void;
  onFallbackTo2D: () => void;
}

// Crisp cartographic Tamil Nadu coast polygon (lon, lat) in clockwise loop
const TAMIL_NADU_COAST_POLY: [number, number][] = [
  [80.32, 13.48],
  [80.28, 13.08],
  [80.2, 12.61],
  [79.92, 12.15],
  [79.84, 11.75],
  [79.85, 11.43],
  [79.85, 10.76],
  [79.87, 10.29],
  [79.22, 9.95],
  [78.95, 9.48],
  [79.35, 9.28],
  [78.92, 9.15],
  [78.18, 8.78],
  [77.82, 8.22],
  [77.54, 8.08],
  [77.22, 8.32],
  [77.26, 8.95],
  [77.25, 9.7],
  [76.85, 10.32],
  [76.95, 10.85],
  [76.48, 11.45],
  [76.62, 11.78],
  [77.45, 11.95],
  [78.1, 12.65],
  [79.1, 13.15],
  [79.95, 13.45],
  [80.32, 13.48],
];

// Terraced 3D extruded mountain massif polygons for Tamil Nadu topography
const GHATS_MASSIFS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { name: 'Nilgiris Massif', height: 28000, color: '#1e4d36' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [76.45, 11.2],
            [77.02, 11.2],
            [77.05, 11.62],
            [76.48, 11.6],
            [76.45, 11.2],
          ],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { name: 'Palani & Anamalai Hills', height: 22000, color: '#276345' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [76.82, 10.08],
            [77.72, 10.08],
            [77.7, 10.48],
            [76.84, 10.46],
            [76.82, 10.08],
          ],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { name: 'Shevaroy & Kolli Ranges', height: 15000, color: '#2f6e49' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [78.08, 11.18],
            [78.52, 11.18],
            [78.42, 11.95],
            [78.05, 11.92],
            [78.08, 11.18],
          ],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { name: 'Meghamalai & Agasthyamalai', height: 17000, color: '#265c3f' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [77.15, 8.55],
            [77.58, 8.55],
            [77.56, 9.78],
            [77.18, 9.76],
            [77.15, 8.55],
          ],
        ],
      },
    },
  ],
};

function createCirclePoly(
  lng: number,
  lat: number,
  radiusDeg: number
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push([lng + Math.cos(a) * radiusDeg * 1.15, lat + Math.sin(a) * radiusDeg]);
  }
  return pts;
}

export const MapLibre3DTerrainCanvas: React.FC<MapLibre3DTerrainCanvasProps> = ({
  visibleDestinations,
  selectedDestination,
  routeStops,
  balancingAlternatives,
  showBalancingArcs,
  onSelectDestination,
  onSwitchToThreeRelief,
  onFallbackTo2D,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const onSelectRef = useRef(onSelectDestination);
  onSelectRef.current = onSelectDestination;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container,
        center: [78.45, 10.92],
        zoom: 6.45,
        pitch: 56,
        bearing: -16,
        minZoom: 5.2,
        maxZoom: 13.5,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            'tn-land': {
              type: 'geojson',
              data: {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'Polygon',
                  coordinates: [TAMIL_NADU_COAST_POLY],
                },
              },
            },
            'tn-massifs': {
              type: 'geojson',
              data: GHATS_MASSIFS_GEOJSON,
            },
            'tn-route': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
            'tn-balancing': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
            'tn-pins-3d': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
          },
          layers: [
            {
              id: 'ocean-bg',
              type: 'background',
              paint: { 'background-color': '#182B30' },
            },
            {
              id: 'tn-land-fill',
              type: 'fill',
              source: 'tn-land',
              paint: {
                'fill-color': '#EAE0D0',
                'fill-outline-color': '#A46434',
              },
            },
            {
              id: 'tn-massifs-3d',
              type: 'fill-extrusion',
              source: 'tn-massifs',
              paint: {
                'fill-extrusion-color': ['get', 'color'],
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-base': 0,
                'fill-extrusion-opacity': 0.85,
              },
            },
            {
              id: 'tn-pins-extrude',
              type: 'fill-extrusion',
              source: 'tn-pins-3d',
              paint: {
                'fill-extrusion-color': ['get', 'color'],
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-base': 0,
                'fill-extrusion-opacity': 0.92,
              },
            },
            {
              id: 'tn-balancing-line',
              type: 'line',
              source: 'tn-balancing',
              paint: {
                'line-color': '#1F5E3B',
                'line-width': 3.5,
                'line-dasharray': [2, 1.5],
              },
            },
            {
              id: 'tn-route-line',
              type: 'line',
              source: 'tn-route',
              paint: {
                'line-color': '#A46434',
                'line-width': 4.5,
              },
            },
          ],
        },
      });
    } catch {
      setLoadFailed(true);
      return;
    }

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      'top-left'
    );

    map.on('load', () => {
      setMapReady(true);
    });
    map.on('error', (evt) => {
      const msg = String(
        (evt as { error?: { message?: string } })?.error?.message || ''
      );
      if (/webgl|context|shader|gpu/i.test(msg)) {
        setLoadFailed(true);
      }
    });

    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Gentle orbital spin when enabled (respects reduced motion)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !isRotating) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let raf = 0;
    const step = () => {
      if (!mapRef.current) return;
      mapRef.current.rotateTo((mapRef.current.getBearing() + 0.18) % 360, {
        duration: 0,
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isRotating, mapReady]);

  // Update GeoJSON 3D extruded marker pillars, route, balancing arcs, and interactive DOM pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // 1. Update 3D extruded monument pillars per destination
    const pinFeatures = visibleDestinations.map((dest) => {
      const cat = getDestinationMarkerCategory3D(dest);
      const isSelected = selectedDestination?.id === dest.id;
      const color =
        isSelected
          ? '#A46434'
          : cat === 'hidden_gem'
          ? '#1F5E3B'
          : cat === 'beach'
          ? '#245863'
          : cat === 'nature'
          ? '#2D6A4F'
          : '#2A1810';
      return {
        type: 'Feature' as const,
        properties: {
          id: dest.id,
          color,
          height: isSelected ? 32000 : dest.isHiddenGem ? 21000 : 16000,
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [
            createCirclePoly(dest.coordinates.lng, dest.coordinates.lat, 0.048),
          ],
        },
      };
    });

    const pinsSource = map.getSource('tn-pins-3d') as maplibregl.GeoJSONSource | undefined;
    pinsSource?.setData({
      type: 'FeatureCollection',
      features: pinFeatures,
    });

    // 2. Update Route Line
    const routeSource = map.getSource('tn-route') as maplibregl.GeoJSONSource | undefined;
    if (routeStops.length >= 2) {
      routeSource?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: routeStops.map((s) => [
                s.coordinates.lng,
                s.coordinates.lat,
              ]),
            },
          },
        ],
      });
    } else {
      routeSource?.setData({ type: 'FeatureCollection', features: [] });
    }

    // 3. Update Balancing Connections
    const balSource = map.getSource('tn-balancing') as maplibregl.GeoJSONSource | undefined;
    if (
      showBalancingArcs &&
      selectedDestination &&
      balancingAlternatives.length > 0
    ) {
      balSource?.setData({
        type: 'FeatureCollection',
        features: balancingAlternatives.map((rec) => ({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [
                selectedDestination.coordinates.lng,
                selectedDestination.coordinates.lat,
              ],
              [
                rec.alternativeDestination.coordinates.lng,
                rec.alternativeDestination.coordinates.lat,
              ],
            ],
          },
        })),
      });
    } else {
      balSource?.setData({ type: 'FeatureCollection', features: [] });
    }

    // 4. Refresh interactive DOM marker badges
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = visibleDestinations.map((dest) => {
      const isSelected = selectedDestination?.id === dest.id;
      const routeIdx = routeStops.findIndex((s) => s.id === dest.id);
      const el = document.createElement('button');
      el.type = 'button';
      el.title = dest.name;
      el.setAttribute('aria-label', `${dest.name} (${dest.district})`);
      el.className = `px-2 py-0.5 rounded-full text-[10px] font-semibold border shadow-sm transition-transform cursor-pointer ${
        isSelected
          ? 'bg-[#A46434] text-white border-white scale-110 z-20'
          : routeIdx !== -1
          ? 'bg-[#2A1810] text-white border-[#E5A93C] z-10'
          : dest.isHiddenGem
          ? 'bg-[#1F5E3B] text-white border-white/80'
          : 'bg-[#FFFDF8] text-[#2A1810] border-[#DFCEB8]'
      }`;
      el.textContent =
        routeIdx !== -1
          ? `#${routeIdx + 1} ${dest.name.split(' (')[0]}`
          : isSelected || dest.typicalDemandLevel === 'High'
          ? dest.name.split(' (')[0]
          : '•';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectRef.current(dest.id);
      });

      return new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([dest.coordinates.lng, dest.coordinates.lat])
        .addTo(map);
    });
  }, [
    mapReady,
    visibleDestinations,
    selectedDestination,
    routeStops,
    balancingAlternatives,
    showBalancingArcs,
  ]);

  // Fly smoothly to newly selected destination
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedDestination) return;
    map.flyTo({
      center: [
        selectedDestination.coordinates.lng,
        selectedDestination.coordinates.lat,
      ],
      zoom: 7.75,
      pitch: 60,
      duration: 900,
    });
  }, [selectedDestination, mapReady]);

  if (loadFailed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#FAF4EB]">
        <Mountain className="w-9 h-9 text-[#A46434] mb-2" />
        <p className="font-display text-base font-semibold text-[#2A1810]">
          MapLibre 3D WebGL context unavailable on this device
        </p>
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToThreeRelief}
            className="px-3.5 py-2 text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-white rounded-lg cursor-pointer"
          >
            Try 3D Terrain Relief
          </button>
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="px-3.5 py-2 text-xs font-semibold border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] rounded-lg cursor-pointer"
          >
            Switch to 2D Google Maps
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#182B30]">
      <div ref={containerRef} className="w-full h-full" />

      <div className="absolute top-3 end-3 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsRotating((r) => !r)}
          className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] text-[11px] font-semibold text-[#2A1810] hover:bg-[#FAF4EB] shadow-sm inline-flex items-center gap-1 cursor-pointer"
        >
          {isRotating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isRotating ? 'Pause Orbit' : '3D Orbit'}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            mapRef.current?.flyTo({
              center: [78.45, 10.92],
              zoom: 6.45,
              pitch: 56,
              bearing: -16,
              duration: 750,
            })
          }
          className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] text-[11px] font-semibold text-[#2A1810] hover:bg-[#FAF4EB] shadow-sm inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-[#2A1810]" />
          <span>Reset</span>
        </button>
        <button
          type="button"
          onClick={onFallbackTo2D}
          className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] text-[11px] font-semibold text-[#2A1810] hover:bg-[#FAF4EB] shadow-sm inline-flex items-center gap-1 cursor-pointer"
        >
          <Layers className="w-3 h-3 text-[#A46434]" />
          <span>2D Fallback</span>
        </button>
      </div>

      <div className="absolute bottom-3 start-3 z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] text-[11px] font-medium text-[#2A1810] inline-flex items-center gap-1.5 shadow-sm">
        <Compass className="w-3.5 h-3.5 text-[#A46434]" />
        <span>MapLibre GL 3D Extruded Terrain · Right-drag or Ctrl+drag to tilt & rotate</span>
      </div>
    </div>
  );
};
