import React, { useMemo } from 'react';
import type { Geometry, Position } from 'geojson';
import { getBundledColombiaGeoJson, getGeometryLabelCenter } from '../../utils/colombiaGeo';

interface ProjectedDepartment {
  code: string;
  name: string;
  shortLabel: string;
  path: string;
  labelX: number;
  labelY: number;
  darkFill: string;
  lightFill: string;
  showLabel: boolean;
}

// Paleta cartográfica oscura (Modo Oscuro — diseño original preservado)
const DARK_DEPARTMENT_TONES = [
  '#162632',
  '#1B2E3B',
  '#14222D',
  '#1E3340',
  '#172A34',
  '#1A2B38',
  '#13242E',
  '#1F3542'
];

// Paleta cartográfica beige/arena (Modo Claro — estética del Explorador Nacional)
const LIGHT_DEPARTMENT_TONES = [
  '#DFD7C8',
  '#DAD1C0',
  '#E3DBCD',
  '#DCD3C3',
  '#E0D8C9',
  '#D8CFC0',
  '#E2DACB',
  '#DDD4C5'
];

// Departamentos muy pequeños donde omitimos etiqueta directa para evitar solapamiento
const COMPACT_CODES = new Set(['11', '63', '66', '08', '88']);

const SHORT_NAME_OVERRIDES: Record<string, string> = {
  'ARCHIPIÉLAGO DE SAN ANDRÉS, PROVIDENCIA Y SANTA CATALINA': 'SAN ANDRÉS',
  'NORTE DE SANTANDER': 'N. SANTANDER',
  'VALLE DEL CAUCA': 'VALLE',
  'LA GUAJIRA': 'LA GUAJIRA',
  'BOGOTÁ, D.C.': 'BOGOTÁ'
};

// Límites geográficos de Colombia continental (en grados)
const MIN_LNG = -79.2;
const MAX_LNG = -66.6;
const MIN_LAT = -4.45;
const MAX_LAT = 12.65;

// Lienzo SVG de cada baldosa del mapa (aspecto vertical amplio para recorrido continuo)
const VIEW_W = 1440;
const VIEW_H = 1480;

// Ubicamos el mapa continental hacia la izquierda-centro para que luzca junto al pasaporte a la derecha
const MAP_OFFSET_X = 76;
const MAP_DRAW_W = 860;
const MAP_OFFSET_Y = 72;
const MAP_DRAW_H = 1320;

function projectCoord(lng: number, lat: number): [number, number] {
  const nx = (lng - MIN_LNG) / (MAX_LNG - MIN_LNG);
  const ny = (MAX_LAT - lat) / (MAX_LAT - MIN_LAT);
  const x = MAP_OFFSET_X + nx * MAP_DRAW_W;
  const y = MAP_OFFSET_Y + ny * MAP_DRAW_H;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function ringToSvgPath(ring: Position[]): string {
  if (!ring || ring.length < 2) return '';
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const [lng, lat] = ring[i];
    const [x, y] = projectCoord(lng, lat);
    d += i === 0 ? `M${x},${y}` : `L${x},${y}`;
  }
  return `${d}Z`;
}

function geometryToSvgPath(geometry: Geometry): string {
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map(ringToSvgPath).join(' ');
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates
      .map((poly) => poly.map(ringToSvgPath).join(' '))
      .join(' ');
  }
  return '';
}

// Ciudades emblemáticas para pequeños marcadores y rutas cartográficas
const LANDMARK_CITIES: Array<{ name: string; lng: number; lat: number }> = [
  { name: 'Cartagena', lng: -75.514, lat: 10.391 },
  { name: 'Medellín', lng: -75.563, lat: 6.244 },
  { name: 'Bogotá', lng: -74.072, lat: 4.711 },
  { name: 'Salento', lng: -75.57, lat: 4.637 },
  { name: 'Cali', lng: -76.532, lat: 3.451 },
  { name: 'Leticia', lng: -69.94, lat: -4.215 }
];

const ROUTE_PAIRS: Array<[number, number]> = [
  [0, 1],
  [1, 3],
  [3, 2],
  [3, 4],
  [2, 5]
];

interface MapTileSvgProps {
  departments: ProjectedDepartment[];
  landmarks: Array<{ name: string; x: number; y: number }>;
  routePaths: string[];
  tileKey: string;
  isDarkMode: boolean;
}

const MapTileSvg: React.FC<MapTileSvgProps> = React.memo(
  ({ departments, landmarks, routePaths, tileKey, isDarkMode }) => {
    const gridStroke = isDarkMode ? '#D4AF37' : '#B5A48B';
    const gridOpacity = isDarkMode ? 0.065 : 0.16;
    const latLineStroke = isDarkMode ? '#D4AF37' : '#B5A48B';
    const latLineOpacity = isDarkMode ? 0.1 : 0.28;
    const latTextFill = isDarkMode ? '#D4AF37' : '#4A3B32';
    const latTextOpacity = isDarkMode ? 0.32 : 0.42;

    const compassStroke = isDarkMode ? '#D4AF37' : '#8A765D';
    const compassFill = isDarkMode ? '#D4AF37' : '#6E5B47';
    const compassOpacity = isDarkMode ? 0.28 : 0.38;

    const deptStroke = isDarkMode ? '#D4AF37' : '#B5A48B';
    const deptStrokeOpacity = isDarkMode ? 0.46 : 0.85;
    const deptFillOpacity = isDarkMode ? 0.88 : 0.9;

    const routeStroke = isDarkMode ? '#F0D175' : '#8E7358';
    const routeOpacity = isDarkMode ? 0.34 : 0.34;

    const labelFill = isDarkMode ? '#F3E5B8' : '#4A3B32';
    const labelOpacity = isDarkMode ? 0.54 : 0.62;
    const labelHalo = isDarkMode ? '#0A131C' : '#F5F0E6';

    const seaFill = isDarkMode ? '#D4AF37' : '#4A3B32';
    const seaOpacity = isDarkMode ? 0.23 : 0.32;

    return (
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMin slice"
        className="block w-full h-full select-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`col-aura-${tileKey}`} cx="36%" cy="48%" r="48%">
            {isDarkMode ? (
              <>
                <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.11" />
                <stop offset="55%" stopColor="#1B3A4B" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#091119" stopOpacity="0" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#FDFBF7" stopOpacity="0.55" />
                <stop offset="60%" stopColor="#EDE4D5" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#F5F0E6" stopOpacity="0" />
              </>
            )}
          </radialGradient>
          <pattern
            id={`grid-${tileKey}`}
            width="90"
            height="90"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 90 0 L 0 0 0 90"
              fill="none"
              stroke={gridStroke}
              strokeOpacity={gridOpacity}
              strokeWidth="0.8"
            />
          </pattern>
        </defs>

        {/* Fondo cartográfico y retícula de paralelos/meridianos */}
        <rect width={VIEW_W} height={VIEW_H} fill={`url(#grid-${tileKey})`} />
        <rect width={VIEW_W} height={VIEW_H} fill={`url(#col-aura-${tileKey})`} />

        {/* Líneas de latitud destacadas con coordenadas sutiles */}
        {[12, 8, 4, 0, -4].map((lat) => {
          const [, y] = projectCoord(MIN_LNG, lat);
          return (
            <g key={`lat-${lat}`}>
              <line
                x1="0"
                y1={y}
                x2={VIEW_W}
                y2={y}
                stroke={latLineStroke}
                strokeOpacity={latLineOpacity}
                strokeDasharray="4 8"
                strokeWidth="0.9"
              />
              <text
                x="24"
                y={y - 6}
                fill={latTextFill}
                fillOpacity={latTextOpacity}
                fontSize="10"
                fontFamily="IBM Plex Mono, JetBrains Mono, monospace"
                letterSpacing="0.14em"
              >
                {lat >= 0 ? `${lat}°N` : `${Math.abs(lat)}°S`}
              </text>
            </g>
          );
        })}

        {/* Rosa de los vientos decorativa en el Mar Caribe */}
        <g transform="translate(178, 224)" opacity={compassOpacity}>
          <circle cx="0" cy="0" r="46" fill="none" stroke={compassStroke} strokeWidth="0.8" strokeDasharray="2 4" />
          <circle cx="0" cy="0" r="32" fill="none" stroke={compassStroke} strokeWidth="0.7" />
          <path d="M0 -54 L8 -8 L54 0 L8 8 L0 54 L-8 8 L-54 0 L-8 -8 Z" fill="none" stroke={compassStroke} strokeWidth="1" />
          <path d="M0 -54 L8 -8 L0 0 Z" fill={compassFill} fillOpacity="0.55" />
          <path d="M54 0 L8 8 L0 0 Z" fill={compassFill} fillOpacity="0.35" />
          <path d="M0 54 L-8 8 L0 0 Z" fill={compassFill} fillOpacity="0.35" />
          <path d="M-54 0 L-8 -8 L0 0 Z" fill={compassFill} fillOpacity="0.55" />
          <text
            x="0"
            y="-60"
            textAnchor="middle"
            fill={compassFill}
            fontSize="11"
            fontFamily="Marcellus, Cinzel, serif"
            letterSpacing="0.18em"
          >
            N
          </text>
        </g>

        {/* Recuadro sutil de San Andrés y Providencia en el Caribe */}
        <g transform="translate(86, 88)" opacity={isDarkMode ? 0.72 : 0.85}>
          <rect
            x="0"
            y="0"
            width="112"
            height="56"
            rx="8"
            fill={isDarkMode ? '#101D29' : '#FAF6EE'}
            fillOpacity={isDarkMode ? 0.6 : 0.72}
            stroke={deptStroke}
            strokeOpacity={isDarkMode ? 0.32 : 0.65}
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
          <ellipse
            cx="32"
            cy="24"
            rx="5.5"
            ry="10"
            transform="rotate(18 32 24)"
            fill={isDarkMode ? '#1E3544' : '#DFD7C8'}
            stroke={isDarkMode ? '#E5C158' : '#B5A48B'}
            strokeWidth="1.1"
          />
          <circle
            cx="52"
            cy="17"
            r="3.2"
            fill={isDarkMode ? '#1E3544' : '#DFD7C8'}
            stroke={isDarkMode ? '#E5C158' : '#B5A48B'}
            strokeWidth="0.9"
          />
          <text
            x="14"
            y="47"
            fill={isDarkMode ? '#E5C158' : '#4A3B32'}
            fillOpacity={isDarkMode ? 0.65 : 0.68}
            fontSize="8.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            letterSpacing="0.12em"
          >
            SAN ANDRÉS
          </text>
        </g>

        {/* Polígonos reales de los 32 departamentos + Bogotá D.C. */}
        <g>
          {departments.map((dept) => (
            <path
              key={dept.code}
              d={dept.path}
              fill={isDarkMode ? dept.darkFill : dept.lightFill}
              fillOpacity={deptFillOpacity}
              stroke={deptStroke}
              strokeOpacity={deptStrokeOpacity}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Rutas de bitácora de viaje sutiles sobre Colombia */}
        <g fill="none" stroke={routeStroke} strokeOpacity={routeOpacity} strokeWidth="1.35" strokeDasharray="5 6">
          {routePaths.map((d, idx) => (
            <path key={`route-${idx}`} d={d} />
          ))}
        </g>

        {/* Nombres de los departamentos */}
        <g>
          {departments
            .filter((d) => d.showLabel)
            .map((dept) => (
              <text
                key={`lbl-${dept.code}`}
                x={dept.labelX}
                y={dept.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fill={labelFill}
                fillOpacity={labelOpacity}
                fontSize="9.5"
                fontWeight="600"
                fontFamily="Plus Jakarta Sans, sans-serif"
                letterSpacing="0.11em"
                style={{
                  paintOrder: 'stroke',
                  stroke: labelHalo,
                  strokeWidth: 3,
                  strokeLinejoin: 'round'
                }}
              >
                {dept.shortLabel}
              </text>
            ))}
        </g>

        {/* Puntos de hitos viajeros */}
        <g>
          {landmarks.map((pt) => (
            <g key={pt.name} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle
                r="7.5"
                fill={isDarkMode ? '#D4AF37' : '#A86B5E'}
                fillOpacity={isDarkMode ? 0.16 : 0.14}
              />
              <circle
                r="3"
                fill={isDarkMode ? '#F5DF8E' : '#C59A4B'}
                stroke={isDarkMode ? '#360D1A' : '#4A3B32'}
                strokeWidth="1.15"
              />
            </g>
          ))}
        </g>

        {/* Inscripciones oceánicas sutiles en serif */}
        <text
          x="150"
          y="468"
          fill={seaFill}
          fillOpacity={seaOpacity}
          fontSize="13"
          fontFamily="Marcellus, Cinzel, serif"
          letterSpacing="0.38em"
          transform="rotate(-12 150 468)"
        >
          OCÉANO PACÍFICO
        </text>
        <text
          x="388"
          y="128"
          fill={seaFill}
          fillOpacity={seaOpacity}
          fontSize="13"
          fontFamily="Marcellus, Cinzel, serif"
          letterSpacing="0.36em"
        >
          MAR CARIBE
        </text>
      </svg>
    );
  }
);

MapTileSvg.displayName = 'MapTileSvg';

interface ColombiaMapBackdropProps {
  isPaused?: boolean;
  isDarkMode?: boolean;
}

export const ColombiaMapBackdrop: React.FC<ColombiaMapBackdropProps> = React.memo(
  ({ isPaused = false, isDarkMode = false }) => {
    const { departments, landmarks, routePaths } = useMemo(() => {
      const geo = getBundledColombiaGeoJson();
      const projected: ProjectedDepartment[] = [];

      if (geo) {
        geo.features.forEach((feature, idx) => {
          const code = feature.properties.code;
          if (code === '88') return;

          const path = geometryToSvgPath(feature.geometry);
          if (!path) return;

          const center = getGeometryLabelCenter(feature.geometry);
          const [labelX, labelY] = center ? projectCoord(center[1], center[0]) : [0, 0];
          const rawName = feature.properties.name.toUpperCase();
          const shortLabel = SHORT_NAME_OVERRIDES[rawName] ?? rawName;

          projected.push({
            code,
            name: rawName,
            shortLabel,
            path,
            labelX,
            labelY,
            darkFill: DARK_DEPARTMENT_TONES[idx % DARK_DEPARTMENT_TONES.length],
            lightFill: LIGHT_DEPARTMENT_TONES[idx % LIGHT_DEPARTMENT_TONES.length],
            showLabel: Boolean(center) && !COMPACT_CODES.has(code)
          });
        });
      }

      const landmarkPoints = LANDMARK_CITIES.map((c) => {
        const [x, y] = projectCoord(c.lng, c.lat);
        return { name: c.name, x, y };
      });

      const routes = ROUTE_PAIRS.map(([aIdx, bIdx]) => {
        const a = landmarkPoints[aIdx];
        const b = landmarkPoints[bIdx];
        const midX = (a.x + b.x) / 2 + (b.y - a.y) * 0.12;
        const midY = (a.y + b.y) / 2 - (b.x - a.x) * 0.12;
        return `M${a.x},${a.y} Q${midX.toFixed(1)},${midY.toFixed(1)} ${b.x},${b.y}`;
      });

      return { departments: projected, landmarks: landmarkPoints, routePaths: routes };
    }, []);

    return (
      <div
        className={`fixed inset-0 z-0 overflow-hidden transition-colors duration-300 ${
          isDarkMode ? 'bg-[#081018]' : 'bg-[#F5F0E6]'
        }`}
      >
        {/* Pista vertical infinita: dos mapas idénticos apilados desplazándose 0% -> -50% sin saltos */}
        <div
          className={`colombia-map-track absolute left-0 top-0 w-full flex flex-col pointer-events-none ${
            isPaused ? 'is-paused' : ''
          }`}
          style={{ height: '280vh', minHeight: '2400px' }}
          aria-hidden="true"
        >
          <div className="w-full h-1/2 flex-shrink-0">
            <MapTileSvg
              departments={departments}
              landmarks={landmarks}
              routePaths={routePaths}
              tileKey="tile-a"
              isDarkMode={isDarkMode}
            />
          </div>
          <div className="w-full h-1/2 flex-shrink-0">
            <MapTileSvg
              departments={departments}
              landmarks={landmarks}
              routePaths={routePaths}
              tileKey="tile-b"
              isDarkMode={isDarkMode}
            />
          </div>
        </div>

        {/* Viñeta atmosférica adaptativa: crema cálido #F8F4ED en Modo Claro / viñeta oscura en Modo Oscuro */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: isDarkMode
              ? 'radial-gradient(ellipse 78% 72% at 34% 50%, rgba(8, 16, 24, 0.12) 0%, rgba(7, 13, 20, 0.62) 72%, rgba(5, 9, 15, 0.88) 100%)'
              : 'radial-gradient(ellipse 76% 74% at 36% 50%, rgba(248, 244, 237, 0) 0%, rgba(248, 244, 237, 0.36) 72%, rgba(248, 244, 237, 0.82) 100%)'
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 hidden lg:block transition-opacity duration-300"
          style={{
            background: isDarkMode
              ? 'linear-gradient(90deg, rgba(6, 12, 18, 0.15) 0%, rgba(6, 12, 18, 0.08) 42%, rgba(11, 7, 12, 0.56) 100%)'
              : 'linear-gradient(90deg, rgba(248, 244, 237, 0.25) 0%, rgba(248, 244, 237, 0) 35%, rgba(245, 240, 230, 0.42) 100%)'
          }}
          aria-hidden="true"
        />
      </div>
    );
  }
);

ColombiaMapBackdrop.displayName = 'ColombiaMapBackdrop';
