import React from 'react';
import { motion } from 'motion/react';
import { MapPin, Navigation } from 'lucide-react';
import { STARTING_CITY_COORDINATES } from '../data/destinations';
import { Destination, GeneratedItinerary } from '../types/tourism';

interface CulturalRouteMapProps {
  itinerary: GeneratedItinerary;
  destinations: Destination[];
  onSelectDestinationForStory?: (destinationId: string) => void;
}

/**
 * Projects real Tamil Nadu & gateway GPS coordinates (Lat 8.0°N–13.6°N, Lng 76.1°E–80.5°E)
 * onto a normalized 360x420 SVG viewport for smooth route-drawing visualization.
 */
function projectCoordinatesToSVG(lat: number, lng: number): { x: number; y: number } {
  const minLat = 7.9;
  const maxLat = 13.7;
  const minLng = 76.0;
  const maxLng = 80.6;

  const width = 360;
  const height = 420;
  const pad = 34;

  const xRatio = (lng - minLng) / (maxLng - minLng);
  const yRatio = (maxLat - lat) / (maxLat - minLat);

  const x = Math.round(pad + xRatio * (width - pad * 2));
  const y = Math.round(pad + yRatio * (height - pad * 2));
  return { x, y };
}

export const CulturalRouteMap: React.FC<CulturalRouteMapProps> = ({
  itinerary,
  destinations,
  onSelectDestinationForStory,
}) => {
  const startCoord = STARTING_CITY_COORDINATES[itinerary.preferences.startingCity];
  const startPoint = projectCoordinatesToSVG(startCoord.lat, startCoord.lng);

  // Deduplicate consecutive days at the same stop for route plotting
  const uniqueStops: {
    id: string;
    name: string;
    district: string;
    isHiddenGem: boolean;
    x: number;
    y: number;
  }[] = [];

  for (const day of itinerary.days) {
    if (
      uniqueStops.length === 0 ||
      uniqueStops[uniqueStops.length - 1].id !== day.destinationId
    ) {
      const destObj = destinations.find((d) => d.id === day.destinationId);
      if (destObj) {
        const pt = projectCoordinatesToSVG(
          destObj.coordinates.lat,
          destObj.coordinates.lng
        );
        uniqueStops.push({
          id: destObj.id,
          name: destObj.name.split(' (')[0],
          district: destObj.district,
          isHiddenGem: destObj.isHiddenGem,
          x: pt.x,
          y: pt.y,
        });
      }
    }
  }

  const allPoints = [startPoint, ...uniqueStops];
  const pathD =
    allPoints.length > 1
      ? allPoints
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
          .join(' ')
      : '';

  return (
    <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8DAC8]">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#2A1810] shrink-0" />
          <h3 className="font-display text-base font-semibold text-[#2A1810]">
            Animated Cultural Route Schematic
          </h3>
        </div>
        <span className="font-mono tabular-nums text-xs text-stone-600">
          {itinerary.budget.totalRouteKm} km Haversine Route
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* SVG Map Canvas */}
        <div className="sm:col-span-7 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-3 flex items-center justify-center">
          <svg
            viewBox="0 0 360 420"
            className="w-full max-w-[310px] h-auto select-none"
            role="img"
            aria-label={`Route map starting from ${itinerary.preferences.startingCity} through ${uniqueStops.map((s) => s.name).join(', ')}`}
          >
            {/* Subtle Coordinate Grid Lines */}
            <g stroke="#E7E0D6" strokeWidth="1" strokeDasharray="3 3">
              <line x1="30" y1="90" x2="330" y2="90" />
              <line x1="30" y1="180" x2="330" y2="180" />
              <line x1="30" y1="270" x2="330" y2="270" />
              <line x1="30" y1="360" x2="330" y2="360" />
              <line x1="100" y1="25" x2="100" y2="395" />
              <line x1="200" y1="25" x2="200" y2="395" />
              <line x1="300" y1="25" x2="300" y2="395" />
            </g>

            {/* Stylized Coromandel & Gulf of Mannar Coastline Contour */}
            <path
              d="M 308 32 L 298 110 L 282 185 L 278 245 L 250 285 L 265 318 L 210 355 L 158 388 L 122 330 L 90 250 L 72 175 L 95 100 L 160 45 Z"
              fill="#EFE4D3"
              stroke="#CBB89E"
              strokeWidth="1.5"
            />

            {/* Animated Route Path */}
            {pathD && (
              <motion.path
                key={pathD}
                d={pathD}
                fill="none"
                stroke="#2A1810"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              />
            )}

            {/* Starting Gateway Node */}
            <g transform={`translate(${startPoint.x}, ${startPoint.y})`}>
              <circle r="6" fill="#A46434" stroke="#FFFDF8" strokeWidth="2" />
              <text
                x="10"
                y="4"
                fontSize="10"
                fontWeight="700"
                fill="#2A1810"
              >
                {itinerary.preferences.startingCity} (Start)
              </text>
            </g>

            {/* Sequenced Destination Nodes */}
            {uniqueStops.map((stop, idx) => (
              <g
                key={`${stop.id}-${idx}`}
                transform={`translate(${stop.x}, ${stop.y})`}
                className="cursor-pointer"
                onClick={() =>
                  onSelectDestinationForStory &&
                  onSelectDestinationForStory(stop.id)
                }
              >
                <circle
                  r="6.5"
                  fill={stop.isHiddenGem ? '#1F5E3B' : '#2A1810'}
                  stroke="#FFFDF8"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {idx + 1}
                </text>
                <text
                  x={stop.x > 230 ? -10 : 10}
                  y="4"
                  textAnchor={stop.x > 230 ? 'end' : 'start'}
                  fontSize="10"
                  fontWeight="600"
                  fill="#2A1810"
                >
                  {stop.name}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Route Sequence Legend */}
        <div className="sm:col-span-5 space-y-2.5 text-xs">
          <p className="font-semibold text-[#2A1810]">
            Sequenced Journey Stops ({uniqueStops.length})
          </p>
          <ol className="space-y-2">
            <li className="flex items-center gap-2.5 text-stone-700">
              <span className="w-5 h-5 rounded-full bg-[#A46434] text-white font-mono text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                S
              </span>
              <span className="font-medium">
                {itinerary.preferences.startingCity} Gateway
              </span>
            </li>
            {uniqueStops.map((stop, idx) => (
              <li
                key={`${stop.id}-legend-${idx}`}
                className="flex items-center justify-between gap-2 text-stone-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#2A1810] text-white font-mono text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate font-medium">{stop.name}</span>
                </div>
                <span className="text-[11px] text-stone-500 shrink-0">
                  {stop.district}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-stone-500 pt-2 border-t border-stone-100">
            Coordinates plotted from verified district latitudes/longitudes. No fabricated live traffic telemetry is shown.
          </p>
        </div>
      </div>
    </div>
  );
};
