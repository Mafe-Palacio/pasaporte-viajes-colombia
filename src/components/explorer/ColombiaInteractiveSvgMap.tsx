import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Geometry, Position } from 'geojson';
import { Department } from '../../types';
import { DEPT_CODE_TO_ID } from '../../data/colombiaData';
import {
  getBundledColombiaGeoJson,
  getGeometryLabelCenter,
  mapPolygonCodeToDepartmentCode
} from '../../utils/colombiaGeo';

interface ColombiaInteractiveSvgMapProps {
  departments: Department[];
  displayedDeptIds: Set<string>;
  homeDepartmentId?: string | null;
  externalHighlightedDeptId?: string | null;
  onSelectDepartment: (deptId: string) => void;
}

interface MapPolygonItem {
  polygonCode: string;
  mappedCode: string;
  rawName: string;
  path: string;
  labelX: number;
  labelY: number;
  shortLabel: string;
  showLabelAtBase: boolean;
}

interface HoveredDeptState {
  dept: Department;
  polygonCode: string;
  displayName: string;
  isBogota: boolean;
  isHome: boolean;
}

interface ViewTransform {
  zoom: number;
  x: number;
  y: number;
}

interface PinchAnchor {
  dist: number;
  midX: number;
  midY: number;
  zoom: number;
  x: number;
  y: number;
}

// Límites geográficos de Colombia continental
const MIN_LNG = -79.25;
const MAX_LNG = -66.65;
const MIN_LAT = -4.45;
const MAX_LAT = 12.65;

// Lienzo SVG optimizado para cartografía editorial con espacio para mares y países vecinos
const VIEW_W = 680;
const VIEW_H = 770;
const PAD_X = 64;
const PAD_Y = 34;

const DRAW_W = VIEW_W - PAD_X * 2;
const DRAW_H = VIEW_H - PAD_Y * 2;

const COMPACT_BASE_LABELS = new Set(['11', '63', '66', '17', '08', '70', '88']);

const SHORT_LABELS: Record<string, string> = {
  'NORTE DE SANTANDER': 'N. Santander',
  'VALLE DEL CAUCA': 'Valle',
  'LA GUAJIRA': 'La Guajira',
  CUNDINAMARCA: 'Cundinamarca',
  'BOGOTÁ, D.C.': 'Bogotá'
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toTitleCase(name: string): string {
  const lower = name.toLowerCase();
  return lower.replace(/(^|\s|\.)([a-záéíóúñ])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

function projectCoord(lng: number, lat: number): [number, number] {
  const lngSpan = MAX_LNG - MIN_LNG;
  const latSpan = MAX_LAT - MIN_LAT;
  const scale = Math.min(DRAW_W / lngSpan, DRAW_H / latSpan);
  const offsetX = PAD_X + (DRAW_W - lngSpan * scale) / 2;
  const offsetY = PAD_Y + (DRAW_H - latSpan * scale) / 2;

  const x = offsetX + (lng - MIN_LNG) * scale;
  const y = offsetY + (MAX_LAT - lat) * scale;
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
    return geometry.coordinates.map((poly) => poly.map(ringToSvgPath).join(' ')).join(' ');
  }
  return '';
}

// Contornos cartográficos muy tenues de costas/países vecinos proyectados en el mismo sistema geográfico
const NEIGHBOR_SILHOUETTES: Array<{ id: string; coords: Position[] }> = [
  {
    id: 'panama',
    coords: [
      [-83.2, 9.6],
      [-80.8, 9.4],
      [-79.3, 9.55],
      [-77.8, 8.75],
      [-77.35, 8.2],
      [-77.9, 7.25],
      [-78.5, 7.9],
      [-79.6, 8.85],
      [-80.8, 7.5],
      [-83.0, 8.2],
      [-83.2, 9.6]
    ]
  },
  {
    id: 'venezuela',
    coords: [
      [-71.5, 12.1],
      [-69.8, 12.1],
      [-67.2, 10.7],
      [-63.0, 10.6],
      [-62.5, 1.5],
      [-67.1, 1.2],
      [-67.8, 4.0],
      [-67.4, 6.2],
      [-70.1, 7.0],
      [-72.4, 7.5],
      [-72.9, 9.4],
      [-72.1, 11.1],
      [-71.5, 12.1]
    ]
  },
  {
    id: 'brasil',
    coords: [
      [-67.1, 1.2],
      [-62.5, 1.5],
      [-62.5, -5.8],
      [-70.0, -5.8],
      [-70.0, -4.1],
      [-69.5, -1.6],
      [-67.0, 1.2],
      [-67.1, 1.2]
    ]
  },
  {
    id: 'ecuador-peru',
    coords: [
      [-78.9, 1.4],
      [-77.5, 0.8],
      [-75.3, -0.1],
      [-73.2, -1.5],
      [-70.0, -4.1],
      [-70.0, -5.8],
      [-81.5, -5.8],
      [-80.9, -2.2],
      [-80.2, 0.2],
      [-78.9, 1.4]
    ]
  }
];

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const BUTTON_ZOOM_FACTOR = 1.42;
const DRAG_THRESHOLD_PX = 6;

function clampZoomValue(z: number): number {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
  return clamped < 1.03 ? MIN_ZOOM : Math.round(clamped * 1000) / 1000;
}

export const ColombiaInteractiveSvgMap: React.FC<ColombiaInteractiveSvgMapProps> = ({
  departments,
  displayedDeptIds,
  homeDepartmentId,
  externalHighlightedDeptId,
  onSelectDepartment
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Único estado compartido para el tooltip flotante (solo escritorio/mouse, nunca pegado en táctil)
  const [hoveredDept, setHoveredDept] = useState<HoveredDeptState | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Estado sincronizado de Pan & Zoom (translate3d + scale)
  const [view, setView] = useState<ViewTransform>({ zoom: 1, x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState<boolean>(false);

  const viewRef = useRef<ViewTransform>({ zoom: 1, x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const singlePanRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    captured: boolean;
  } | null>(null);
  const pinchAnchorRef = useRef<PinchAnchor | null>(null);

  // Banderas para distinguir arrastre/pinch (> 6px) de clic/tap sobre un departamento
  const didDragRef = useRef<boolean>(false);
  const wasPinchingRef = useRef<boolean>(false);
  const isTouchPointerRef = useRef<boolean>(false);
  const lastTouchTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const wheelIdleTimerRef = useRef<number | null>(null);

  const { zoom, x: panX, y: panY } = view;

  // Resolución robusta por código DIVIPOLA, ID canónico o nombre normalizado
  const departmentLookup = useMemo(() => {
    const byCode = new Map<string, Department>();
    const byId = new Map<string, Department>();
    const byNormName = new Map<string, Department>();

    for (const dept of departments) {
      if (dept.code) byCode.set(String(dept.code).trim().padStart(2, '0'), dept);
      byId.set(dept.id, dept);
      byNormName.set(normalizeText(dept.name), dept);
    }

    return (polygonCode: string, rawName?: string): Department | undefined => {
      const normalizedCode = String(polygonCode || '').trim().padStart(2, '0');
      const mappedCode = mapPolygonCodeToDepartmentCode(normalizedCode);

      const direct = byCode.get(mappedCode) ?? byCode.get(normalizedCode);
      if (direct) return direct;

      const mappedId = DEPT_CODE_TO_ID[mappedCode] ?? DEPT_CODE_TO_ID[normalizedCode];
      if (mappedId && byId.has(mappedId)) {
        return byId.get(mappedId);
      }

      if (rawName) {
        const norm = normalizeText(rawName);
        const byName = byNormName.get(norm);
        if (byName) return byName;
        for (const [key, dept] of byNormName.entries()) {
          if (key.includes(norm) || norm.includes(key)) return dept;
        }
      }
      return undefined;
    };
  }, [departments]);

  const neighborPaths = useMemo(
    () =>
      NEIGHBOR_SILHOUETTES.map((n) => ({
        id: n.id,
        d: ringToSvgPath(n.coords)
      })),
    []
  );

  // Proyectamos el GeoJSON real de los departamentos una sola vez
  const polygons = useMemo<MapPolygonItem[]>(() => {
    const geo = getBundledColombiaGeoJson();
    if (!geo) return [];

    const items: MapPolygonItem[] = [];
    for (const feature of geo.features) {
      const polygonCode = feature.properties.code;
      if (polygonCode === '88') continue;

      const path = geometryToSvgPath(feature.geometry);
      if (!path) continue;

      const center = getGeometryLabelCenter(feature.geometry);
      const [labelX, labelY] = center ? projectCoord(center[1], center[0]) : [0, 0];
      const upperName = feature.properties.name.toUpperCase();
      const shortLabel = SHORT_LABELS[upperName] ?? toTitleCase(upperName);

      items.push({
        polygonCode,
        mappedCode: mapPolygonCodeToDepartmentCode(polygonCode),
        rawName: feature.properties.name,
        path,
        labelX,
        labelY,
        shortLabel,
        showLabelAtBase: Boolean(center) && !COMPACT_BASE_LABELS.has(polygonCode)
      });
    }

    // Bogotá D.C. ("11") siempre encima de Cundinamarca ("25")
    items.sort((a, b) => {
      if (a.polygonCode === '11') return 1;
      if (b.polygonCode === '11') return -1;
      return 0;
    });

    return items;
  }, []);

  const sanAndresDept = useMemo(
    () =>
      departmentLookup('88', 'San Andrés') ??
      departments.find((d) => d.code === '88' || d.id === 'san-andres'),
    [departmentLookup, departments]
  );

  // Límites suaves proporcionales al contenedor: permite llevar La Guajira o Amazonas al centro sin perder el mapa
  const clampPan = useCallback((nextX: number, nextY: number, targetZoom: number) => {
    if (targetZoom <= MIN_ZOOM + 0.001) return { x: 0, y: 0 };
    const rect = containerRef.current?.getBoundingClientRect();
    const width = rect?.width || 680;
    const height = rect?.height || 680;

    const taper = Math.min(1, (targetZoom - 1) / 0.35);
    const maxX = width * 0.46 * (targetZoom - 1 + 0.45 * taper);
    const maxY = height * 0.48 * (targetZoom - 1 + 0.48 * taper);

    return {
      x: Math.round(Math.max(-maxX, Math.min(maxX, nextX)) * 10) / 10,
      y: Math.round(Math.max(-maxY, Math.min(maxY, nextY)) * 10) / 10
    };
  }, []);

  const commitView = useCallback((next: ViewTransform) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const clearHover = useCallback(() => {
    setHoveredDept(null);
    setTooltipPos(null);
  }, []);

  // Hace zoom manteniendo estacionario el punto del mapa bajo (clientX, clientY)
  const zoomAtClientPoint = useCallback(
    (rawNextZoom: number, clientX?: number, clientY?: number) => {
      const prev = viewRef.current;
      const nextZoom = clampZoomValue(rawNextZoom);

      if (nextZoom <= MIN_ZOOM) {
        commitView({ zoom: MIN_ZOOM, x: 0, y: 0 });
        return;
      }

      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || clientX === undefined || clientY === undefined) {
        const scaleRatio = nextZoom / prev.zoom;
        const clamped = clampPan(prev.x * scaleRatio, prev.y * scaleRatio, nextZoom);
        commitView({ zoom: nextZoom, x: clamped.x, y: clamped.y });
        return;
      }

      const px = clientX - rect.left - rect.width / 2;
      const py = clientY - rect.top - rect.height / 2;
      const ratio = nextZoom / prev.zoom;
      const rawX = px - (px - prev.x) * ratio;
      const rawY = py - (py - prev.y) * ratio;
      const clamped = clampPan(rawX, rawY, nextZoom);
      commitView({ zoom: nextZoom, x: clamped.x, y: clamped.y });
    },
    [clampPan, commitView]
  );

  // Listener nativo no-pasivo de rueda del mouse para zoom suave sin desplazar la página
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      clearHover();
      setIsInteracting(true);

      const prevZoom = viewRef.current.zoom;
      // Normaliza deltaY para trackpads y ruedas de ratón tradicionales
      const deltaFactor = Math.exp(-Math.max(-180, Math.min(180, e.deltaY)) * 0.0022);
      zoomAtClientPoint(prevZoom * deltaFactor, e.clientX, e.clientY);

      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
      }
      wheelIdleTimerRef.current = window.setTimeout(() => {
        setIsInteracting(false);
        wheelIdleTimerRef.current = null;
      }, 120);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
      }
    };
  }, [clearHover, zoomAtClientPoint]);

  const handleZoomIn = () => {
    clearHover();
    setIsInteracting(false);
    zoomAtClientPoint(viewRef.current.zoom * BUTTON_ZOOM_FACTOR);
  };

  const handleZoomOut = () => {
    clearHover();
    setIsInteracting(false);
    zoomAtClientPoint(viewRef.current.zoom / BUTTON_ZOOM_FACTOR);
  };

  const handleResetZoom = () => {
    clearHover();
    setIsInteracting(false);
    commitView({ zoom: MIN_ZOOM, x: 0, y: 0 });
  };

  const updatePointerPos = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTooltipPos({
      x: clientX - rect.left,
      y: clientY - rect.top
    });
  }, []);

  const initPinchFromPointers = useCallback(() => {
    const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
    if (pts.length < 2) return;
    const [a, b] = pts;
    const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
    pinchAnchorRef.current = {
      dist,
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      zoom: viewRef.current.zoom,
      x: viewRef.current.x,
      y: viewRef.current.y
    };
    singlePanRef.current = null;
    wasPinchingRef.current = true;
    didDragRef.current = true;
    setIsInteracting(true);
    clearHover();
  }, [clearHover]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (e.pointerType === 'touch') {
      isTouchPointerRef.current = true;
      clearHover();
    } else {
      isTouchPointerRef.current = false;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      didDragRef.current = false;
      wasPinchingRef.current = false;
      pinchAnchorRef.current = null;
      singlePanRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panX: viewRef.current.x,
        panY: viewRef.current.y,
        captured: false
      };
    } else if (activePointersRef.current.size >= 2) {
      initPinchFromPointers();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      isTouchPointerRef.current = false;
      if (hoveredDept && !isInteracting) {
        updatePointerPos(e.clientX, e.clientY);
      }
    }

    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 1. Pinch-to-zoom con 2 dedos
    if (activePointersRef.current.size >= 2 && pinchAnchorRef.current) {
      const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
      const [a, b] = pts;
      const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;

      const anchor = pinchAnchorRef.current;
      const nextZoom = clampZoomValue(anchor.zoom * (dist / anchor.dist));

      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const localX = (anchor.midX - cx - anchor.x) / anchor.zoom;
        const localY = (anchor.midY - cy - anchor.y) / anchor.zoom;
        const rawX = midX - cx - localX * nextZoom;
        const rawY = midY - cy - localY * nextZoom;
        const clamped = clampPan(rawX, rawY, nextZoom);
        commitView({ zoom: nextZoom, x: clamped.x, y: clamped.y });
      }
      return;
    }

    // 2. Arrastre con 1 dedo o mouse sostenido
    const single = singlePanRef.current;
    if (!single || single.pointerId !== e.pointerId) return;

    const dx = e.clientX - single.startX;
    const dy = e.clientY - single.startY;
    const distance = Math.hypot(dx, dy);

    if (!didDragRef.current && distance > DRAG_THRESHOLD_PX) {
      didDragRef.current = true;
      clearHover();
      if (viewRef.current.zoom > MIN_ZOOM) {
        setIsInteracting(true);
        if (!single.captured) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
            single.captured = true;
          } catch {
            /* ignorar si el navegador no soporta captura */
          }
        }
      }
    }

    if (didDragRef.current && viewRef.current.zoom > MIN_ZOOM) {
      const clamped = clampPan(single.panX + dx, single.panY + dy, viewRef.current.zoom);
      commitView({ zoom: viewRef.current.zoom, x: clamped.x, y: clamped.y });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const single = singlePanRef.current;
    if (single?.captured && single.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignorar */
      }
    }

    activePointersRef.current.delete(e.pointerId);

    // Doble toque en táctil sobre el fondo del mapa para acercar
    if (
      e.type === 'pointerup' &&
      e.pointerType === 'touch' &&
      !didDragRef.current &&
      !wasPinchingRef.current &&
      activePointersRef.current.size === 0
    ) {
      const target = e.target as Element | null;
      const isDeptPath = Boolean(target?.closest('path[data-dept-id]'));
      if (!isDeptPath) {
        const now = Date.now();
        const prevTap = lastTouchTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < 300 &&
          Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 32
        ) {
          lastTouchTapRef.current = null;
          setIsInteracting(false);
          const nextZoom =
            viewRef.current.zoom >= MAX_ZOOM - 0.2
              ? MIN_ZOOM
              : viewRef.current.zoom * 1.65;
          zoomAtClientPoint(nextZoom, e.clientX, e.clientY);
        } else {
          lastTouchTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    }

    // Si aún queda un dedo después de hacer pinch, reanclar suavemente para seguir arrastrando
    if (activePointersRef.current.size === 1) {
      const entries = Array.from(activePointersRef.current.entries()) as Array<
        [number, { x: number; y: number }]
      >;
      const [remainingId, pos] = entries[0];
      pinchAnchorRef.current = null;
      singlePanRef.current = {
        pointerId: remainingId,
        startX: pos.x,
        startY: pos.y,
        panX: viewRef.current.x,
        panY: viewRef.current.y,
        captured: false
      };
      return;
    }

    if (activePointersRef.current.size === 0) {
      pinchAnchorRef.current = null;
      singlePanRef.current = null;
      setIsInteracting(false);

      // Mantener didDragRef / wasPinchingRef activos durante el ciclo del click inmediatamente posterior
      window.setTimeout(() => {
        didDragRef.current = false;
        wasPinchingRef.current = false;
      }, 40);
    }
  };

  // Doble clic en escritorio sobre el fondo del mapa para acercar/restablecer
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element | null;
    if (target?.closest('button') || target?.closest('path[data-dept-id]')) return;
    clearHover();
    setIsInteracting(false);
    const nextZoom =
      viewRef.current.zoom >= MAX_ZOOM - 0.2
        ? MIN_ZOOM
        : viewRef.current.zoom * 1.65;
    zoomAtClientPoint(nextZoom, e.clientX, e.clientY);
  };

  const activePolygonForOverlay = useMemo(() => {
    if (hoveredDept) {
      return polygons.find((p) => p.polygonCode === hoveredDept.polygonCode) ?? null;
    }
    if (externalHighlightedDeptId) {
      return (
        polygons.find((p) => {
          const dept = departmentLookup(p.polygonCode, p.rawName);
          return dept?.id === externalHighlightedDeptId;
        }) ?? null
      );
    }
    return null;
  }, [hoveredDept, externalHighlightedDeptId, polygons, departmentLookup]);

  const tooltipStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!tooltipPos || !containerRef.current) return undefined;
    const width = containerRef.current.clientWidth || 600;
    const height = containerRef.current.clientHeight || 500;
    const estW = 214;
    const estH = 86;

    const flipLeft = tooltipPos.x + estW + 22 > width;
    const flipTop = tooltipPos.y - estH - 14 < 56;

    const left = flipLeft
      ? Math.max(12, tooltipPos.x - estW - 14)
      : Math.min(width - estW - 12, tooltipPos.x + 16);
    const top = flipTop
      ? Math.min(height - estH - 12, tooltipPos.y + 18)
      : Math.max(12, tooltipPos.y - estH - 10);

    return { left, top };
  }, [tooltipPos]);

  const isZoomed = zoom > MIN_ZOOM + 0.01;
  const strokeScale = Math.pow(zoom, 0.72);
  const labelScale = Math.pow(zoom, 0.75);

  return (
    <div
      ref={containerRef}
      id="colombia-interactive-svg-map"
      data-hovered-dept={hoveredDept?.dept.id ?? ''}
      data-zoom={zoom.toFixed(2)}
      onMouseLeave={clearHover}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onDoubleClick={handleDoubleClick}
      className={`relative w-full h-full passport-map-canvas overflow-hidden select-none touch-none ${
        isZoomed ? (isInteracting ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
    >
      {/* Rosa de los vientos vintage en la esquina superior derecha del mapa (pointer-events-none) */}
      <div
        className="pointer-events-none absolute top-4 right-4 sm:top-5 sm:right-6 z-10 opacity-45"
        aria-hidden="true"
      >
        <svg viewBox="0 0 110 110" className="w-16 h-16 sm:w-20 sm:h-20">
          <circle cx="55" cy="55" r="42" fill="none" stroke="var(--map-pending-stroke)" strokeWidth="0.7" strokeDasharray="2 3" />
          <circle cx="55" cy="55" r="32" fill="none" stroke="var(--map-pending-stroke)" strokeWidth="0.9" />
          <circle cx="55" cy="55" r="5" fill="none" stroke="var(--map-pending-stroke)" strokeWidth="0.9" />
          <path
            d="M55 25 L61 49 L85 55 L61 61 L55 85 L49 61 L25 55 L49 49 Z"
            fill="none"
            stroke="var(--map-pending-stroke)"
            strokeWidth="0.75"
            transform="rotate(45 55 55)"
          />
          <path d="M55 15 L62 48 L55 55 Z" fill="var(--map-sea-color)" fillOpacity="0.65" />
          <path d="M55 15 L48 48 L55 55 Z" fill="none" stroke="var(--map-sea-color)" strokeWidth="0.9" />
          <path d="M95 55 L62 62 L55 55 Z" fill="var(--map-sea-color)" fillOpacity="0.5" />
          <path d="M95 55 L62 48 L55 55 Z" fill="none" stroke="var(--map-sea-color)" strokeWidth="0.9" />
          <path d="M55 95 L48 62 L55 55 Z" fill="var(--map-sea-color)" fillOpacity="0.5" />
          <path d="M55 95 L62 62 L55 55 Z" fill="none" stroke="var(--map-sea-color)" strokeWidth="0.9" />
          <path d="M15 55 L48 48 L55 55 Z" fill="var(--map-sea-color)" fillOpacity="0.5" />
          <path d="M15 55 L48 62 L55 55 Z" fill="none" stroke="var(--map-sea-color)" strokeWidth="0.9" />
          <text x="55" y="10" textAnchor="middle" fill="var(--map-sea-color)" fontSize="9.5" fontFamily="Marcellus, Georgia, serif">N</text>
          <text x="55" y="106" textAnchor="middle" fill="var(--map-sea-color)" fontSize="8.5" fontFamily="Marcellus, Georgia, serif">S</text>
          <text x="103" y="58" textAnchor="middle" fill="var(--map-sea-color)" fontSize="8.5" fontFamily="Marcellus, Georgia, serif">E</text>
          <text x="7" y="58" textAnchor="middle" fill="var(--map-sea-color)" fontSize="8.5" fontFamily="Marcellus, Georgia, serif">O</text>
        </svg>
      </div>

      {/* Lienzo transformable GPU (translate3d + scale) */}
      <div
        className="w-full h-full flex items-center justify-center p-2 sm:p-4 will-change-transform"
        style={{
          transform: `translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: isInteracting ? 'none' : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          onMouseLeave={clearHover}
          className="w-full h-full max-h-full overflow-visible"
          role="group"
          aria-label="Mapa cartográfico interactivo de los departamentos de Colombia"
        >
          {/* Contornos muy tenues de costas/países vecinos en tono arena claro (pointer-events-none) */}
          <g className="pointer-events-none" aria-hidden="true" opacity="0.62">
            {neighborPaths.map((neighbor) => (
              <path
                key={neighbor.id}
                d={neighbor.d}
                fill="var(--map-neighbor-fill)"
                stroke="var(--map-neighbor-stroke)"
                strokeWidth={0.9 / strokeScale}
                strokeDasharray="3 4"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Nombres de los mares en tipografía serif suave Marcellus (pointer-events-none) */}
          <g className="pointer-events-none" aria-hidden="true">
            <text
              x="188"
              y="114"
              textAnchor="middle"
              fill="var(--map-sea-color)"
              fillOpacity="0.65"
              fontSize={12 / Math.sqrt(zoom)}
              fontFamily="Marcellus, Georgia, serif"
              letterSpacing="0.34em"
            >
              MAR CARIBE
            </text>
            <text
              x="78"
              y="438"
              textAnchor="middle"
              fill="var(--map-sea-color)"
              fillOpacity="0.62"
              fontSize={11.5 / Math.sqrt(zoom)}
              fontFamily="Marcellus, Georgia, serif"
              letterSpacing="0.32em"
              transform="rotate(-76 78 438)"
            >
              OCÉANO PACÍFICO
            </text>
          </g>

          {/* Polígonos interactivos de cada departamento de Colombia */}
          {polygons.map((item) => {
            const dept = departmentLookup(item.polygonCode, item.rawName);
            const isBogota = item.polygonCode === '11';
            const isHome = Boolean(dept && homeDepartmentId === dept.id);
            const isVisited = Boolean(dept && (dept.isVisited || dept.visitedMunicipalities > 0));
            const isMatchedFilter = !dept || displayedDeptIds.has(dept.id);
            const isHovered =
              hoveredDept?.polygonCode === item.polygonCode ||
              (Boolean(dept) && externalHighlightedDeptId === dept?.id);

            const displayName = isBogota
              ? 'Bogotá D.C.'
              : dept?.name ?? toTitleCase(item.rawName);

            let fillColor = 'var(--map-pending-fill)';
            let fillOpacity = isMatchedFilter ? (isHovered ? 0.98 : 0.88) : 0.32;
            let strokeColor = 'var(--map-pending-stroke)';
            let strokeWidth = 1.05 / strokeScale;

            if (isHome) {
              fillColor = 'var(--color-accent-fill, var(--color-accent))';
              fillOpacity = isMatchedFilter ? (isHovered ? 0.98 : 0.9) : 0.28;
              strokeColor = 'var(--color-home)';
              strokeWidth = (isHovered ? 2.2 : 1.75) / strokeScale;
            } else if (isVisited) {
              fillColor = 'var(--color-accent-fill, var(--color-accent))';
              fillOpacity = isMatchedFilter ? (isHovered ? 0.98 : 0.86) : 0.25;
              strokeColor = isHovered ? 'var(--color-accent-readable)' : 'var(--map-pending-stroke)';
              strokeWidth = (isHovered ? 1.7 : 1.1) / strokeScale;
            } else if (isHovered && isMatchedFilter) {
              strokeColor = 'var(--color-accent-readable)';
              strokeWidth = 1.55 / strokeScale;
            }

            return (
              <path
                key={item.polygonCode}
                id={`svg-dept-${dept?.id ?? item.polygonCode}${isBogota ? '-bogota' : ''}`}
                data-dept-id={dept?.id ?? ''}
                data-dept-code={item.polygonCode}
                d={item.path}
                fill={fillColor}
                fillOpacity={fillOpacity}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
                role="button"
                tabIndex={dept ? 0 : -1}
                aria-label={
                  dept
                    ? `${displayName}${isBogota ? ' (Cundinamarca)' : ''}: ${dept.visitedMunicipalities} de ${dept.totalMunicipalities} municipios visitados`
                    : displayName
                }
                className={`pointer-events-auto outline-none transition-[fill,fill-opacity,stroke] duration-150 focus-visible:stroke-[var(--color-accent-readable)] focus-visible:stroke-[2] ${
                  isInteracting ? 'cursor-grabbing' : 'cursor-pointer'
                }`}
                onMouseEnter={(e) => {
                  if (!dept || isTouchPointerRef.current || isInteracting) return;
                  setHoveredDept({
                    dept,
                    polygonCode: item.polygonCode,
                    displayName,
                    isBogota,
                    isHome
                  });
                  updatePointerPos(e.clientX, e.clientY);
                }}
                onMouseMove={(e) => {
                  if (!dept || isTouchPointerRef.current || isInteracting) return;
                  updatePointerPos(e.clientX, e.clientY);
                }}
                onMouseLeave={() => {
                  setHoveredDept((prev) =>
                    prev?.polygonCode === item.polygonCode ? null : prev
                  );
                }}
                onClick={(e) => {
                  if (didDragRef.current || wasPinchingRef.current || !dept) {
                    e.preventDefault();
                    return;
                  }
                  clearHover();
                  onSelectDepartment(dept.id);
                }}
                onKeyDown={(e) => {
                  if (!dept) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDepartment(dept.id);
                  }
                }}
              />
            );
          })}

          {/* Contorno de resaltado encima del departamento activo sin bloquear eventos */}
          {activePolygonForOverlay && (
            <path
              d={activePolygonForOverlay.path}
              fill="none"
              stroke="var(--color-accent-readable)"
              strokeWidth={1.85 / strokeScale}
              strokeLinejoin="round"
              className="pointer-events-none"
            />
          )}

          {/* Nombres nítidos y legibles de los departamentos en marrón/sepia oscuro (#4A3B32) */}
          <g className="pointer-events-none" aria-hidden="true">
            {polygons.map((item) => {
              // Al acercar (> 1.35x) mostramos también departamentos compactos (Quindío, Risaralda, Caldas, Atlántico, Bogotá)
              if (!item.showLabelAtBase && zoom < 1.35) return null;
              const dept = departmentLookup(item.polygonCode, item.rawName);
              if (dept && !displayedDeptIds.has(dept.id)) return null;
              const isHome = Boolean(dept && homeDepartmentId === dept.id);
              const isVisited = Boolean(dept && (dept.isVisited || dept.visitedMunicipalities > 0));
              const baseSize = item.showLabelAtBase ? 8.7 : 7.4;
              const fontSize = baseSize / labelScale;

              return (
                <text
                  key={`label-${item.polygonCode}`}
                  x={item.labelX}
                  y={item.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--map-label-color)"
                  fillOpacity={isHome || isVisited ? 0.96 : 0.84}
                  fontSize={fontSize}
                  fontWeight={isHome || isVisited ? '700' : '600'}
                  fontFamily="Plus Jakarta Sans, Nunito, sans-serif"
                  style={{
                    paintOrder: 'stroke',
                    stroke: isHome || isVisited ? 'var(--bg-surface)' : 'var(--map-canvas)',
                    strokeWidth: 2.2 / labelScale,
                    strokeLinejoin: 'round'
                  }}
                >
                  {item.shortLabel}
                </text>
              );
            })}
          </g>
        </svg>
      </div>

      {/* ÚNICO tooltip flotante global en crema (#FDFBF7) — solo mouse, nunca pegado en táctil */}
      {hoveredDept && tooltipStyle && !isInteracting && (
        <div
          role="tooltip"
          style={tooltipStyle}
          className="pointer-events-none absolute z-30 w-[210px] rounded-2xl bg-[var(--bg-surface)]/98 backdrop-blur-md border border-[var(--border-subtle)] shadow-[0_14px_28px_-10px_rgba(44,30,27,0.22)] px-3.5 py-2.5 transition-opacity duration-100"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[var(--text-primary)] leading-tight truncate">
                {hoveredDept.displayName}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                {hoveredDept.isBogota
                  ? 'En Cundinamarca'
                  : `Capital: ${hoveredDept.dept.capital}`}
              </p>
            </div>
            <span className="font-mono-data text-[10px] font-semibold px-1.5 py-0.5 rounded-full accent-feedback-badge flex-shrink-0">
              {hoveredDept.dept.progressPercentage}%
            </span>
          </div>

          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono-data text-[var(--text-secondary)]">
              <span>
                {hoveredDept.dept.visitedMunicipalities}/{hoveredDept.dept.totalMunicipalities} mpios
              </span>
              {hoveredDept.isHome && (
                <span className="inline-flex items-center gap-1 font-sans font-semibold text-[var(--color-home)] text-[10px]">
                  <Home className="w-3 h-3" aria-hidden="true" />
                  Casa
                </span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${hoveredDept.dept.progressPercentage}%`,
                  backgroundColor: 'var(--color-accent-fill, var(--color-accent))'
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Controles inferiores flotantes en crema #FDFBF7 con borde #E5DDD0 */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-2">
        {/* Abajo a la izquierda: píldora San Andrés + Leyenda compacta */}
        <div className="flex flex-col sm:flex-row sm:items-center items-start gap-1.5 sm:gap-2">
          {sanAndresDept && (
            <button
              id="map-san-andres-inset-btn"
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              onClick={() => onSelectDepartment(sanAndresDept.id)}
              onMouseEnter={(e) => {
                if (isTouchPointerRef.current) return;
                setHoveredDept({
                  dept: sanAndresDept,
                  polygonCode: '88',
                  displayName: sanAndresDept.name,
                  isBogota: false,
                  isHome: homeDepartmentId === sanAndresDept.id
                });
                updatePointerPos(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (isTouchPointerRef.current) return;
                updatePointerPos(e.clientX, e.clientY);
              }}
              onMouseLeave={clearHover}
              title={`Ir a ${sanAndresDept.name}`}
              className={`pointer-events-auto h-8 sm:h-9 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm hover:border-[var(--color-accent)] hover:shadow-md transition-all cursor-pointer text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                displayedDeptIds.has(sanAndresDept.id) ? 'opacity-100' : 'opacity-50'
              }`}
            >
              {homeDepartmentId === sanAndresDept.id ? (
                <Home className="w-3.5 h-3.5 text-[var(--color-home)]" aria-hidden="true" />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{
                    backgroundColor:
                      sanAndresDept.isVisited || sanAndresDept.visitedMunicipalities > 0
                        ? 'var(--color-accent-fill, var(--color-accent))'
                        : 'var(--map-pending-fill)'
                  }}
                />
              )}
              <span className="whitespace-nowrap">San Andrés</span>
            </button>
          )}

          {/* Leyenda compacta (no bloquea clics en el mapa) */}
          <div className="pointer-events-none h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm flex items-center gap-2 sm:gap-3 text-[10.5px] sm:text-[11px] font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: 'var(--color-accent-fill, var(--color-accent))' }}
                aria-hidden="true"
              />
              Explorado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block border border-[var(--map-pending-stroke)]/60"
                style={{ backgroundColor: 'var(--map-pending-fill)' }}
                aria-hidden="true"
              />
              Pendiente
            </span>
            <span className="inline-flex items-center gap-1">
              <Home className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--color-home)]" aria-hidden="true" />
              Casa
            </span>
          </div>
        </div>

        {/* Abajo a la derecha: botones de zoom (- / + / Centrar) en crema #FDFBF7 */}
        <div
          role="group"
          aria-label="Controles de zoom y centrado del mapa"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm flex-shrink-0"
        >
          {isZoomed && (
            <button
              id="map-zoom-reset-btn"
              type="button"
              onClick={handleResetZoom}
              aria-label="Centrar y restablecer vista completa de Colombia"
              title="Centrar mapa (100%)"
              className="h-7 px-2 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-accent-readable transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={2.1} aria-hidden="true" />
              <span className="hidden sm:inline font-mono-data text-[10px]">
                {Math.round(zoom * 100)}%
              </span>
            </button>
          )}

          <button
            id="map-zoom-out-btn"
            type="button"
            onClick={handleZoomOut}
            disabled={!isZoomed}
            aria-label="Alejar mapa"
            title="Alejar"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:text-accent-readable disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          >
            <Minus className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
          </button>

          <button
            id="map-zoom-in-btn"
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM - 0.01}
            aria-label="Acercar mapa"
            title="Acercar"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:text-accent-readable disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
