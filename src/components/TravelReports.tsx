import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  TrendingUp,
  MapPin,
  Star,
  CheckCircle2,
  ArrowUpDown,
  RotateCcw,
  ArrowLeft,
  ChevronDown,
  FileSpreadsheet,
  Home,
  Wallet,
  Compass
} from 'lucide-react';
import { Department, Municipality, PassportMilestonesData, TripEntry } from '../types';
import { PassportStampsSheet } from './PassportStampsSheet';
import {
  FIXED_EXPENSE_CATEGORIES,
  isFixedCategory,
  normalizeCategory,
  getCategoryVisual,
  type CategoryVisual
} from '../utils/expenseCategories';

interface TravelReportsProps {
  departments: Department[];
  municipalities: Municipality[];
  trips: TripEntry[];
  homeMunicipalityId?: string | null;
  userName?: string;
  passportData?: PassportMilestonesData | null;
  passportLoading?: boolean;
  passportError?: string | null;
  onRefreshPassport?: () => void;
  onMarkPassportSeen?: (stampKeys: string[]) => void;
  onNavigateToMunicipality: (municipalityId: string) => void;
  onNavigateToDepartment?: (departmentId: string) => void;
  onNavigateToMap: () => void;
}

interface FlattenedExpense {
  id: string;
  tripId: string;
  date: string;
  municipalityId: string;
  municipalityName: string;
  departmentId: string;
  departmentName: string;
  category: string;
  amountCop: number;
  notes: string;
}

export const TravelReports: React.FC<TravelReportsProps> = ({
  departments,
  municipalities,
  trips,
  homeMunicipalityId,
  userName,
  passportData = null,
  passportLoading = false,
  passportError = null,
  onRefreshPassport,
  onMarkPassportSeen,
  onNavigateToMunicipality,
  onNavigateToDepartment,
  onNavigateToMap
}) => {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc' | 'name'>('desc');

  const allExpenses: FlattenedExpense[] = useMemo(() => {
    const list: FlattenedExpense[] = [];
    trips.forEach((trip) => {
      const muni = municipalities.find((m) => m.id === trip.municipalityId);
      const deptId = muni?.departmentId || '';
      const deptName = trip.departmentName || muni?.departmentName || 'Colombia';

      (trip.expenses || []).forEach((exp) => {
        list.push({
          id: exp.id,
          tripId: trip.id,
          date: exp.date || trip.tripDate,
          municipalityId: trip.municipalityId,
          municipalityName: trip.municipalityName,
          departmentId: deptId,
          departmentName: deptName,
          category: normalizeCategory(exp.category),
          amountCop: Number(exp.amountCop) || 0,
          notes: exp.notes
        });
      });
    });

    return list.sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0));
  }, [trips, municipalities]);

  const categoryFilterOptions = useMemo(() => {
    const customTotals = new Map<string, number>();
    allExpenses.forEach((item) => {
      if (!isFixedCategory(item.category)) {
        customTotals.set(
          item.category,
          (customTotals.get(item.category) || 0) + (Number(item.amountCop) || 0)
        );
      }
    });
    const sortedCustom = Array.from(customTotals.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .map(([cat]) => cat);
    return ['all', ...FIXED_EXPENSE_CATEGORIES, ...sortedCustom];
  }, [allExpenses]);

  const effectiveSelectedCategory = categoryFilterOptions.includes(selectedCategory)
    ? selectedCategory
    : 'all';

  const filteredExpenses = useMemo(() => {
    return allExpenses.filter((item) => {
      if (startDate) {
        const itemTime = new Date(item.date).getTime();
        const startTime = new Date(startDate).getTime();
        if (!isNaN(itemTime) && !isNaN(startTime) && itemTime < startTime) return false;
      }
      if (endDate) {
        const itemTime = new Date(item.date).getTime();
        const endTime = new Date(endDate).getTime() + 86400000;
        if (!isNaN(itemTime) && !isNaN(endTime) && itemTime > endTime) return false;
      }
      if (selectedDeptFilter !== 'all') {
        const matchesDept =
          item.departmentId === selectedDeptFilter ||
          item.departmentName.toLowerCase() === selectedDeptFilter.toLowerCase();
        if (!matchesDept) return false;
      }
      if (effectiveSelectedCategory !== 'all' && item.category !== effectiveSelectedCategory) {
        return false;
      }
      return true;
    });
  }, [allExpenses, startDate, endDate, selectedDeptFilter, effectiveSelectedCategory]);

  const totalFilteredBudget = useMemo(
    () => filteredExpenses.reduce((acc, curr) => acc + curr.amountCop, 0),
    [filteredExpenses]
  );

  const categoryBreakdown = useMemo(() => {
    const grouped = new Map<string, { total: number; count: number }>();
    filteredExpenses.forEach((item) => {
      const prev = grouped.get(item.category) || { total: 0, count: 0 };
      grouped.set(item.category, {
        total: prev.total + (Number(item.amountCop) || 0),
        count: prev.count + 1
      });
    });

    const grandTotal = Array.from(grouped.values()).reduce((acc, v) => acc + v.total, 0);

    return Array.from(grouped.entries())
      .map(([category, stats]): {
        category: string;
        total: number;
        count: number;
        pct: number;
        visual: CategoryVisual;
      } => ({
        category,
        total: stats.total,
        count: stats.count,
        pct: grandTotal > 0 ? Math.round((stats.total / grandTotal) * 100) : 0,
        visual: getCategoryVisual(category)
      }))
      .sort((a, b) => b.total - a.total || b.count - a.count || a.category.localeCompare(b.category, 'es'));
  }, [filteredExpenses]);

  const positiveCategoryCount = useMemo(
    () => categoryBreakdown.filter((i) => i.total > 0).length,
    [categoryBreakdown]
  );

  const chartCategoryBreakdown = useMemo(() => {
    const positive = categoryBreakdown.filter((i) => i.total > 0);
    if (positive.length <= 6) return positive;
    const top5 = positive.slice(0, 5);
    const rest = positive.slice(5);
    const restTotal = rest.reduce((acc, i) => acc + i.total, 0);
    const restCount = rest.reduce((acc, i) => acc + i.count, 0);
    const grandTotal = positive.reduce((acc, i) => acc + i.total, 0);
    return [
      ...top5,
      {
        category: 'Otras',
        total: restTotal,
        count: restCount,
        pct: grandTotal > 0 ? Math.round((restTotal / grandTotal) * 100) : 0,
        visual: getCategoryVisual('Otras')
      }
    ];
  }, [categoryBreakdown]);

  const chartSegments = useMemo(() => {
    const chartTotal = chartCategoryBreakdown.reduce((acc, i) => acc + i.total, 0);
    if (chartTotal <= 0) return [];
    let accumulated = 0;
    return chartCategoryBreakdown.map((item) => {
      const length = (item.total / chartTotal) * 100;
      const offset = accumulated;
      accumulated += length;
      return { ...item, length, offset };
    });
  }, [chartCategoryBreakdown]);

  const visitedMuniIds = useMemo(() => {
    const set = new Set<string>();
    municipalities.forEach((m) => {
      if (m.isVisited) set.add(m.id);
    });
    trips.forEach((t) => {
      if (t.municipalityId) set.add(t.municipalityId);
    });
    return set;
  }, [municipalities, trips]);

  const totalVisitedCount = visitedMuniIds.size;
  const nationalTotalMunicipalities = municipalities.length > 0 ? municipalities.length : 1122;
  const nationalProgressPct =
    totalVisitedCount > 0 ? Math.round((totalVisitedCount / nationalTotalMunicipalities) * 100) : 0;

  const totalDepartments = departments.length || 32;
  const visitedDepartmentsCount = useMemo(() => {
    const set = new Set<string>();
    municipalities.forEach((m) => {
      if (m.isVisited || visitedMuniIds.has(m.id)) {
        if (m.departmentId) set.add(m.departmentId);
      }
    });
    return set.size;
  }, [municipalities, visitedMuniIds]);
  const remainingDepartments = Math.max(0, totalDepartments - visitedDepartmentsCount);

  const topRatedDestination = useMemo(() => {
    if (trips.length === 0) return null;
    const ratingMap: Record<string, { total: number; count: number; name: string; dept: string }> = {};
    trips.forEach((t) => {
      if (!ratingMap[t.municipalityId]) {
        ratingMap[t.municipalityId] = {
          total: 0,
          count: 0,
          name: t.municipalityName,
          dept: t.departmentName || 'Colombia'
        };
      }
      ratingMap[t.municipalityId].total += t.rating || 0;
      ratingMap[t.municipalityId].count += 1;
    });

    let bestId: string | null = null;
    let bestAvg = -1;
    Object.entries(ratingMap).forEach(([id, item]) => {
      const avg = item.count > 0 ? item.total / item.count : 0;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestId = id;
      }
    });

    if (!bestId) return null;
    const best = ratingMap[bestId];
    return {
      name: best.name,
      department: best.dept,
      rating: Number(bestAvg.toFixed(1)),
      municipalityId: bestId
    };
  }, [trips]);

  const departmentCoverageList = useMemo(() => {
    const list = departments.map((dept) => {
      const deptMunis = municipalities.filter((m) => m.departmentId === dept.id);
      const visitedCount = deptMunis.filter((m) => m.isVisited || visitedMuniIds.has(m.id)).length;
      const totalCount = dept.totalMunicipalities || deptMunis.length || 1;
      const pendingCount = Math.max(0, totalCount - visitedCount);
      const advancePct = Math.min(100, Math.round((visitedCount / totalCount) * 100));
      return {
        id: dept.id,
        name: dept.name,
        totalMunicipalities: totalCount,
        visitedMunicipalities: visitedCount,
        pendingMunicipalities: pendingCount,
        advancePercentage: advancePct
      };
    });

    if (sortOrder === 'desc') {
      return list.sort(
        (a, b) => b.advancePercentage - a.advancePercentage || b.visitedMunicipalities - a.visitedMunicipalities
      );
    }
    if (sortOrder === 'asc') {
      return list.sort((a, b) => a.advancePercentage - b.advancePercentage);
    }
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [departments, municipalities, visitedMuniIds, sortOrder]);

  const formatCOP = (amount: number) => `$ ${Math.round(amount).toLocaleString('es-CO')}`;

  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const ws1 = XLSX.utils.json_to_sheet(
        departmentCoverageList.map((d) => ({
          Departamento: d.name,
          'Municipios Totales': d.totalMunicipalities,
          Visitados: d.visitedMunicipalities,
          Pendientes: d.pendingMunicipalities,
          '% Avance': `${d.advancePercentage}%`
        }))
      );
      XLSX.utils.book_append_sheet(wb, ws1, 'Avance Departamentos');

      const ws2 = XLSX.utils.json_to_sheet(
        filteredExpenses.length > 0
          ? filteredExpenses.map((exp) => ({
              Fecha: exp.date,
              Municipio: exp.municipalityName,
              Departamento: exp.departmentName,
              Categoría: normalizeCategory(exp.category),
              'Gasto (COP)': exp.amountCop,
              Notas: exp.notes || ''
            }))
          : [{ Mensaje: 'Sin gastos registrados en el filtro seleccionado.' }]
      );
      XLSX.utils.book_append_sheet(wb, ws2, 'Bitácora Financiera');

      const ws3 = XLSX.utils.json_to_sheet(
        categoryBreakdown.length > 0
          ? categoryBreakdown.map((i) => ({
              Categoría: i.category,
              Movimientos: i.count,
              'Total (COP)': i.total,
              '% del Total': `${i.pct}%`
            }))
          : [{ Mensaje: 'Sin movimientos por categoría.' }]
      );
      XLSX.utils.book_append_sheet(wb, ws3, 'Resumen Categorías');

      const today = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `Reporte_Pasaporte_Colombia_${today}.xlsx`);
    } catch (error) {
      console.error('Error al exportar a Excel:', error);
    }
  };

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSelectedDeptFilter('all');
    setSelectedCategory('all');
  };

  const hasActiveFilters =
    startDate !== '' ||
    endDate !== '' ||
    selectedDeptFilter !== 'all' ||
    effectiveSelectedCategory !== 'all';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pt-5 sm:pt-7 pb-24 md:pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Cabecera */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onNavigateToMap}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-accent-readable cursor-pointer mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver al explorador</span>
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
              Reportes y Métricas
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              {userName
                ? `Inversión total y avance territorial del pasaporte de ${userName}.`
                : 'Inversión total acumulada y municipios visitados frente a pendientes por departamento.'}
            </p>
          </div>

          <button
            id="export-excel-btn"
            type="button"
            onClick={handleExportExcel}
            className="btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" aria-hidden="true" />
            <span>Exportar Excel (.xlsx)</span>
          </button>
        </header>

        {/* 1. Barra compacta de filtros globales */}
        <section
          aria-label="Filtros globales de reportes"
          className="surface-card p-4 sm:p-5 space-y-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 block">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Desde
              </span>
              <input
                id="filter-date-desde"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field w-full px-3 py-2 text-xs"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Hasta
              </span>
              <input
                id="filter-date-hasta"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field w-full px-3 py-2 text-xs"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Departamento
              </span>
              <div className="relative">
                <select
                  id="filter-department-select"
                  value={selectedDeptFilter}
                  onChange={(e) => setSelectedDeptFilter(e.target.value)}
                  className="input-field w-full appearance-none px-3 pr-8 py-2 text-xs cursor-pointer"
                >
                  <option value="all">Todos los departamentos</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </label>

            <div className="flex items-end">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-secondary w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Limpiar filtros</span>
                </button>
              ) : (
                <div className="w-full py-2 px-3 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] text-center font-mono-data">
                  {trips.length} {trips.length === 1 ? 'viaje' : 'viajes'} totales
                </div>
              )}
            </div>
          </div>

          {/* Chips de categoría */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Categoría:
            </span>
            {categoryFilterOptions.map((cat) => {
              const isActive = effectiveSelectedCategory === cat;
              const label = cat === 'all' ? 'Todas' : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer truncate max-w-[180px] ${
                    isActive ? 'btn-accent' : 'btn-secondary'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 4 KPIs equilibrados con contraste AA en ambos modos */}
        <section
          aria-label="Indicadores principales"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {/* KPI 1: Progreso Nacional */}
          <div className="surface-card p-5 flex items-center gap-4">
            <div className="relative w-16 h-16 flex-shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <path
                  stroke="var(--bg-surface-2)"
                  strokeWidth="3.5"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  stroke="var(--color-accent)"
                  strokeDasharray={`${nationalProgressPct}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute font-mono-data text-xs font-semibold text-[var(--text-primary)]">
                {nationalProgressPct}%
              </span>
            </div>
            <div className="min-w-0">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Progreso nacional
              </span>
              <p className="font-mono-data text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                {totalVisitedCount}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {' '}
                  / {nationalTotalMunicipalities}
                </span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">municipios visitados</p>
            </div>
          </div>

          {/* KPI 2: Inversión Total */}
          <div className="surface-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Inversión total
              </span>
              <Wallet className="w-4 h-4 text-accent-readable" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono-data text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
                {formatCOP(totalFilteredBudget)}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                COP · {filteredExpenses.length}{' '}
                {filteredExpenses.length === 1 ? 'movimiento' : 'movimientos'}
              </p>
            </div>
          </div>

          {/* KPI 3: Cobertura Departamental (contraste corregido en modo oscuro) */}
          <div className="surface-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Departamentos faltantes
              </span>
              <Compass className="w-4 h-4 text-accent-readable" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono-data text-2xl font-semibold text-[var(--text-primary)]">
                {remainingDepartments}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {' '}
                  de {totalDepartments}
                </span>
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {visitedDepartmentsCount} con al menos una visita
              </p>
            </div>
          </div>

          {/* KPI 4: Destino Mejor Calificado */}
          <div className="surface-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Mejor calificado
              </span>
              {topRatedDestination && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--color-warning-tint)] text-[var(--color-warning)] font-mono-data text-[11px] font-semibold">
                  <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                  {topRatedDestination.rating}
                </span>
              )}
            </div>

            {topRatedDestination ? (
              <div>
                <h2 className="font-display text-xl font-medium text-[var(--text-primary)] truncate">
                  {topRatedDestination.name}
                </h2>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="text-xs text-[var(--text-muted)] truncate">
                    {topRatedDestination.department}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateToMunicipality(topRatedDestination.municipalityId)}
                    className="text-xs font-semibold text-accent-readable hover:underline cursor-pointer flex-shrink-0"
                  >
                    Ver ›
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)]">Sin visitas aún</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Registra tu primer viaje
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 2.5 Hoja de Sellos e Hitos Globales del Pasaporte (P-04) */}
        <PassportStampsSheet
          data={passportData}
          loading={passportLoading}
          error={passportError}
          onRefresh={() => onRefreshPassport?.()}
          onNavigateToDepartment={onNavigateToDepartment}
          onMarkSeen={onMarkPassportSeen}
        />

        {/* 3. Gastos por Categoría (Donut + Barras accesibles) */}
        <section aria-label="Distribución de gastos por categoría" className="surface-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-accent-readable" aria-hidden="true" />
                <span>Gastos por categoría</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Haz clic en una categoría para filtrar la bitácora financiera
              </p>
            </div>
            <span className="font-mono-data text-xs font-semibold px-3 py-1 rounded-lg accent-feedback-badge">
              {formatCOP(totalFilteredBudget)} COP
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/40">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                No hay gastos que coincidan con los filtros activos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Donut SVG */}
              <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-3">
                {chartSegments.length > 0 ? (
                  <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
                    <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
                      <svg
                        className="w-full h-full -rotate-90"
                        viewBox="0 0 36 36"
                        role="img"
                        aria-label="Gráfico de distribución de gastos por categoría"
                      >
                        <circle
                          cx="18"
                          cy="18"
                          r="15.91549430918954"
                          fill="transparent"
                          stroke="var(--bg-surface)"
                          strokeWidth="4.2"
                        />
                        {chartSegments.map((seg) => (
                          <circle
                            key={seg.category}
                            cx="18"
                            cy="18"
                            r="15.91549430918954"
                            fill="transparent"
                            stroke={seg.visual.chartColor}
                            strokeWidth="4.2"
                            strokeDasharray={`${seg.length} ${Math.max(0, 100 - seg.length)}`}
                            strokeDashoffset={-seg.offset}
                          />
                        ))}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
                        <span className="font-mono-data text-[10px] uppercase text-[var(--text-muted)]">
                          Total
                        </span>
                        <span className="font-mono-data text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                          {formatCOP(totalFilteredBudget)}
                        </span>
                      </div>
                    </div>

                    <div className="w-full flex-1 space-y-2">
                      {chartCategoryBreakdown.map((item) => (
                        <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: item.visual.chartColor }}
                            />
                            <span className="text-[var(--text-secondary)] truncate">{item.category}</span>
                          </div>
                          <span className="font-mono-data font-semibold text-[var(--text-primary)] flex-shrink-0">
                            {item.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] text-center py-6">
                    Todos los movimientos filtrados tienen monto $ 0 COP.
                  </p>
                )}
                {positiveCategoryCount > 6 && (
                  <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                    La gráfica agrupa en «Otras» las {positiveCategoryCount - 5} categorías menores.
                  </p>
                )}
              </div>

              {/* Barras horizontales interactivas */}
              <div className="lg:col-span-7 space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {categoryBreakdown.map((item) => {
                  const isFiltered = effectiveSelectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() =>
                        setSelectedCategory((prev) => (prev === item.category ? 'all' : item.category))
                      }
                      className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
                        isFiltered
                          ? 'bg-[var(--bg-surface-2)] border-[var(--color-accent)]'
                          : 'bg-[var(--bg-surface-2)]/50 hover:bg-[var(--bg-surface-hover)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            style={item.visual.badgeStyle}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold truncate ${item.visual.badgeClassName}`}
                          >
                            {item.category}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] font-mono-data">
                            {item.count} {item.count === 1 ? 'mov.' : 'movs.'}
                          </span>
                        </div>
                        <div className="font-mono-data text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                          <span>{formatCOP(item.total)}</span>
                          <span className="text-[var(--text-muted)] w-8 text-right">{item.pct}%</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${item.total > 0 ? Math.max(3, item.pct) : 0}%`,
                            backgroundColor: item.visual.chartColor
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 4. Tablas de Avance Territorial y Bitácora Financiera */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Tabla 1: Avance por Departamento (RF-17) */}
          <section aria-label="Avance por departamento" className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Avance por departamento
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Municipios visitados vs. pendientes ({departmentCoverageList.length})
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSortOrder((prev) => (prev === 'desc' ? 'asc' : prev === 'asc' ? 'name' : 'desc'))
                }
                className="btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {sortOrder === 'desc' ? 'Mayor %' : sortOrder === 'asc' ? 'Menor %' : 'A–Z'}
                </span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] max-h-[460px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)]">
                  <tr className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-3.5">Departamento</th>
                    <th className="py-3 px-2 text-center">Visit.</th>
                    <th className="py-3 px-2 text-center">Faltan</th>
                    <th className="py-3 px-3.5 text-right">Avance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {departmentCoverageList.map((dept) => {
                    const homeMuni = municipalities.find(
                      (m) => m.id === homeMunicipalityId || m.code === homeMunicipalityId
                    );
                    const isHomeDept = Boolean(homeMuni && homeMuni.departmentId === dept.id);

                    return (
                      <tr
                        key={dept.id}
                        onClick={() => onNavigateToDepartment?.(dept.id)}
                        className="hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-3.5 font-medium text-[var(--text-primary)] group-hover:text-accent-readable">
                          <div className="flex items-center gap-1.5">
                            <span>{dept.name}</span>
                            {isHomeDept && (
                              <Home
                                className="w-3.5 h-3.5 text-[var(--color-home)] flex-shrink-0"
                                aria-label="Departamento hogar"
                              />
                            )}
                            {dept.advancePercentage === 100 && (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-[var(--color-success)] flex-shrink-0"
                                aria-label="Completado"
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-mono-data font-semibold text-[var(--text-primary)]">
                          {dept.visitedMunicipalities}
                        </td>
                        <td className="py-3 px-2 text-center font-mono-data text-[var(--text-muted)]">
                          {dept.pendingMunicipalities}
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-14 h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${dept.advancePercentage}%`,
                                  backgroundColor: 'var(--color-accent)'
                                }}
                              />
                            </div>
                            <span className="font-mono-data text-[11px] text-[var(--text-secondary)] w-8 text-right">
                              {dept.advancePercentage}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tabla 2: Bitácora Financiera (RF-16) */}
          <section aria-label="Bitácora financiera" className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Bitácora financiera
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {filteredExpenses.length}{' '}
                  {filteredExpenses.length === 1 ? 'registro' : 'registros'} en el filtro actual
                </p>
              </div>
              <span className="font-mono-data text-xs font-semibold px-3 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                {formatCOP(totalFilteredBudget)}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] max-h-[460px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)]">
                  <tr className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-3">Fecha</th>
                    <th className="py-3 px-3">Destino</th>
                    <th className="py-3 px-2.5">Categoría</th>
                    <th className="py-3 px-3 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredExpenses.length > 0 ? (
                    filteredExpenses.map((expense) => {
                      const visual = getCategoryVisual(expense.category);
                      return (
                        <tr
                          key={expense.id}
                          onClick={() => onNavigateToMunicipality(expense.municipalityId)}
                          className="hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-3 font-mono-data text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                            {expense.date}
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-medium text-[var(--text-primary)] group-hover:text-accent-readable block truncate max-w-[140px]">
                              {expense.municipalityName}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] block truncate max-w-[140px]">
                              {expense.notes || expense.departmentName}
                            </span>
                          </td>
                          <td className="py-3 px-2.5">
                            <span
                              style={visual.badgeStyle}
                              className={`inline-block max-w-[120px] truncate px-2 py-0.5 rounded-md text-[10px] font-semibold ${visual.badgeClassName}`}
                            >
                              {expense.category}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-data font-semibold text-[var(--text-primary)] whitespace-nowrap">
                            {formatCOP(expense.amountCop)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-12 px-4 text-center">
                        <TrendingUp className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-2" strokeWidth={1.5} />
                        <p className="text-xs font-medium text-[var(--text-secondary)]">
                          Aún no hay gastos registrados en este filtro.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredExpenses.length > 0 && (
                  <tfoot className="bg-[var(--bg-surface-2)] border-t border-[var(--border-strong)]">
                    <tr>
                      <td colSpan={3} className="py-3 px-3 font-mono-data text-[11px] uppercase font-semibold text-[var(--text-secondary)]">
                        Total consolidado
                      </td>
                      <td className="py-3 px-3 text-right font-mono-data text-sm font-semibold text-accent-readable whitespace-nowrap">
                        {formatCOP(totalFilteredBudget)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
