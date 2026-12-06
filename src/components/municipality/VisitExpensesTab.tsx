import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Home, Plus, Trash2, Check, X } from 'lucide-react';
import { ExpenseLog, TripEntry } from '../../types';
import { newId } from '../../services/api';
import {
  FIXED_EXPENSE_CATEGORIES,
  isFixedCategory,
  isTransportCategory,
  normalizeCategory
} from '../../utils/expenseCategories';
import { DoneButton } from '../DoneButton';

interface VisitExpensesTabProps {
  trip: TripEntry;
  allMunicipalityTrips: TripEntry[];
  isHome: boolean;
  totalExpensesCop: number;
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
  formatSafePassportDate: (iso: string) => string;
  passportToIsoDate: (val?: string) => string;
  onUpdateTrip: (next: TripEntry) => void;
  onMarkDirty: () => void;
  onDone: () => void;
  onRetrySync: () => void;
}

const formatThousands = (val: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(val || 0)));

const parseCopInput = (raw: string): number => {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;
  if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(cleaned)) {
    const withoutDecimals = cleaned.replace(/([.,]\d{3})[.,]\d{1,2}$/, '$1');
    return Math.max(0, parseInt(withoutDecimals.replace(/[.,]/g, ''), 10) || 0);
  }
  return Math.max(0, parseInt(cleaned.replace(/[.,]/g, ''), 10) || 0);
};

export const VisitExpensesTab: React.FC<VisitExpensesTabProps> = ({
  trip,
  allMunicipalityTrips,
  isHome,
  totalExpensesCop,
  dirty,
  isSaving,
  hasSyncProblem,
  formatSafePassportDate,
  passportToIsoDate,
  onUpdateTrip,
  onMarkDirty,
  onDone,
  onRetrySync
}) => {
  const [draftExtraExpenses, setDraftExtraExpenses] = useState<ExpenseLog[]>([]);
  const [extraNameDrafts, setExtraNameDrafts] = useState<Record<string, string>>({});
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteExpenseId, setConfirmDeleteExpenseId] = useState<string | null>(null);
  const pendingFocusNameRef = useRef<string | null>(null);
  const pendingFocusAmountRef = useRef<string | null>(null);
  const extraNameRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const extraAmountRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setDraftExtraExpenses([]);
    setExtraNameDrafts({});
    setAmountDrafts({});
    setConfirmDeleteExpenseId(null);
  }, [trip.id]);

  useEffect(() => {
    if (pendingFocusNameRef.current) {
      const el = extraNameRefs.current[pendingFocusNameRef.current];
      if (el) {
        el.focus();
        pendingFocusNameRef.current = null;
      }
    }
    if (pendingFocusAmountRef.current) {
      const el = extraAmountRefs.current[pendingFocusAmountRef.current];
      if (el) {
        el.focus();
        pendingFocusAmountRef.current = null;
      }
    }
  }, [draftExtraExpenses, trip.expenses]);

  const suggestedExtraCategories = useMemo(() => {
    const defaults = ['Gasolina', 'Entradas', 'Parqueadero', 'Recuerdos', 'Propinas'];
    const seen = new Set<string>();
    const list: string[] = [];
    allMunicipalityTrips.forEach((t) => {
      (t.expenses || []).forEach((e) => {
        const norm = normalizeCategory(e.category);
        if (!isFixedCategory(norm) && norm.toLowerCase() !== 'otros' && !seen.has(norm.toLowerCase())) {
          seen.add(norm.toLowerCase());
          list.push(norm);
        }
      });
    });
    defaults.forEach((d) => {
      if (!seen.has(d.toLowerCase())) {
        seen.add(d.toLowerCase());
        list.push(d);
      }
    });
    return list.slice(0, 8);
  }, [allMunicipalityTrips]);

  const persistedExtra = trip.expenses.filter((e) => !isFixedCategory(e.category));
  const allExtraRows = [
    ...persistedExtra.map((expense) => ({ expense, isDraft: false })),
    ...draftExtraExpenses.map((expense) => ({ expense, isDraft: true }))
  ];

  const handleAddExtra = () => {
    const id = newId();
    pendingFocusNameRef.current = id;
    setDraftExtraExpenses((prev) => [
      ...prev,
      { id, tripEntryId: trip.id, category: '', amountCop: 0, date: trip.tripDate, notes: '' }
    ]);
    setExtraNameDrafts((prev) => ({ ...prev, [id]: '' }));
    setAmountDrafts((prev) => ({ ...prev, [id]: '' }));
  };

  const updateExtraRow = (
    row: ExpenseLog,
    isDraft: boolean,
    patch: Partial<Pick<ExpenseLog, 'category' | 'amountCop' | 'date' | 'notes'>>
  ) => {
    const nextNameRaw =
      patch.category !== undefined ? patch.category : extraNameDrafts[row.id] ?? row.category;
    const nextAmount = patch.amountCop !== undefined ? patch.amountCop : row.amountCop;
    const nextDate = patch.date !== undefined ? patch.date : row.date;
    const nextNotes = patch.notes !== undefined ? patch.notes : row.notes;

    const hasName = nextNameRaw.trim().length > 0;
    const hasAmount = nextAmount > 0;

    if (isDraft) {
      if (hasName || hasAmount) {
        const promoted: ExpenseLog = {
          ...row,
          category: hasName ? normalizeCategory(nextNameRaw) : 'Otros',
          amountCop: nextAmount,
          date: nextDate || trip.tripDate,
          notes: nextNotes || ''
        };
        setDraftExtraExpenses((prev) => prev.filter((d) => d.id !== row.id));
        onMarkDirty();
        onUpdateTrip({ ...trip, expenses: [...trip.expenses, promoted] });
      } else {
        setDraftExtraExpenses((prev) =>
          prev.map((d) =>
            d.id === row.id
              ? { ...d, category: nextNameRaw, amountCop: nextAmount, date: nextDate, notes: nextNotes }
              : d
          )
        );
      }
      return;
    }

    const updated = trip.expenses.map((item) =>
      item.id === row.id
        ? {
            ...item,
            category: hasName ? normalizeCategory(nextNameRaw) : 'Otros',
            amountCop: nextAmount,
            date: nextDate || trip.tripDate,
            notes: nextNotes || ''
          }
        : item
    );
    onMarkDirty();
    onUpdateTrip({ ...trip, expenses: updated });
  };

  const handleDeleteExtra = (expenseId: string, isDraft: boolean) => {
    setConfirmDeleteExpenseId(null);
    if (isDraft) {
      setDraftExtraExpenses((prev) => prev.filter((d) => d.id !== expenseId));
      return;
    }
    onMarkDirty();
    onUpdateTrip({ ...trip, expenses: trip.expenses.filter((e) => e.id !== expenseId) });
  };

  const handlePickSuggestion = (suggestion: string) => {
    const clean = normalizeCategory(suggestion);
    const id = newId();
    pendingFocusAmountRef.current = id;
    setExtraNameDrafts((prev) => ({ ...prev, [id]: clean }));
    onMarkDirty();
    onUpdateTrip({
      ...trip,
      expenses: [
        ...trip.expenses,
        { id, tripEntryId: trip.id, category: clean, amountCop: 0, date: trip.tripDate, notes: '' }
      ]
    });
  };

  return (
    <div className="space-y-4">
      {isHome && (
        <div className="p-4 rounded-xl home-badge flex items-start gap-3">
          <Home className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold">Ciudad hogar · Balance $ 0 COP válido</p>
            <p className="opacity-85 mt-0.5">
              En tu lugar de residencia no aplican gastos turísticos obligatorios. Puedes registrar
              consumos especiales solo si lo deseas.
            </p>
          </div>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        {/* Cabecera fija con total en JetBrains Mono */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Gastos de la visita
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Consolida tus rubros fijos y gastos adicionales en pesos colombianos (COP)
            </p>
          </div>
          <div
            className="accent-feedback-badge px-3.5 py-1.5 rounded-xl font-mono-data text-sm font-semibold"
            aria-live="polite"
          >
            Total: $ {formatThousands(totalExpensesCop)} COP
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* 1. Rubros fijos */}
          <section className="space-y-3" aria-label="Categorías principales">
            <h4 className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Categorías principales
            </h4>
            <div className="space-y-2.5">
              {FIXED_EXPENSE_CATEGORIES.map((fixedCategory) => {
                const matching =
                  fixedCategory === 'Transporte'
                    ? trip.expenses.filter((e) => isTransportCategory(e.category))
                    : trip.expenses.filter(
                        (e) => (e.category || '').trim().toLowerCase() === fixedCategory.toLowerCase()
                      );

                const primaryExp =
                  fixedCategory === 'Transporte'
                    ? matching.find((e) => e.category === 'Transporte') || matching[0]
                    : matching[0];

                const amount =
                  matching.length > 1
                    ? matching.reduce((sum, item) => sum + (Number(item.amountCop) || 0), 0)
                    : primaryExp
                      ? Number(primaryExp.amountCop) || 0
                      : 0;
                const notes = primaryExp?.notes || '';
                const date = primaryExp?.date || trip.tripDate;
                const draftKey = `fixed-${fixedCategory}`;
                const displayAmount =
                  amountDrafts[draftKey] !== undefined
                    ? amountDrafts[draftKey]
                    : amount > 0
                      ? formatThousands(amount)
                      : '';

                const upsert = (patch: Partial<Pick<ExpenseLog, 'amountCop' | 'date' | 'notes'>>) => {
                  let nextList: ExpenseLog[];
                  if (primaryExp) {
                    const dupes = new Set(matching.filter((m) => m.id !== primaryExp.id).map((m) => m.id));
                    nextList = trip.expenses
                      .filter((i) => !dupes.has(i.id))
                      .map((i) =>
                        i.id === primaryExp.id
                          ? {
                              ...i,
                              category: fixedCategory,
                              amountCop: patch.amountCop !== undefined ? patch.amountCop : amount,
                              date: patch.date ?? date,
                              notes: patch.notes ?? notes
                            }
                          : i
                      );
                  } else {
                    nextList = [
                      ...trip.expenses,
                      {
                        id: newId(),
                        tripEntryId: trip.id,
                        category: fixedCategory,
                        amountCop: patch.amountCop ?? 0,
                        date: patch.date ?? trip.tripDate,
                        notes: patch.notes ?? ''
                      }
                    ];
                  }
                  onMarkDirty();
                  onUpdateTrip({ ...trip, expenses: nextList });
                };

                return (
                  <div
                    key={fixedCategory}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-[var(--bg-surface-2)]/60 border border-[var(--border-subtle)]"
                  >
                    <div className="lg:col-span-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {fixedCategory}
                      </span>
                    </div>

                    <div className="lg:col-span-3 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-data text-[var(--text-muted)]">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Monto en COP para ${fixedCategory}`}
                        value={displayAmount}
                        onFocus={() =>
                          setAmountDrafts((prev) => ({
                            ...prev,
                            [draftKey]: amount > 0 ? formatThousands(amount) : ''
                          }))
                        }
                        onChange={(e) => {
                          const filtered = e.target.value.replace(/[^\d.,]/g, '');
                          setAmountDrafts((prev) => ({ ...prev, [draftKey]: filtered }));
                          upsert({ amountCop: parseCopInput(filtered) });
                        }}
                        onBlur={() =>
                          setAmountDrafts((prev) => {
                            const next = { ...prev };
                            delete next[draftKey];
                            return next;
                          })
                        }
                        placeholder="0"
                        className="input-field w-full pl-7 pr-11 py-2 font-mono-data text-xs font-medium"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono-data text-[var(--text-muted)]">
                        COP
                      </span>
                    </div>

                    <div className="lg:col-span-3">
                      <input
                        type="date"
                        aria-label={`Fecha para ${fixedCategory}`}
                        value={passportToIsoDate(date)}
                        onChange={(e) =>
                          upsert({
                            date: e.target.value ? formatSafePassportDate(e.target.value) : trip.tripDate
                          })
                        }
                        className="input-field w-full px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="lg:col-span-4">
                      <input
                        type="text"
                        maxLength={500}
                        aria-label={`Detalle para ${fixedCategory}`}
                        value={notes}
                        onChange={(e) => upsert({ notes: e.target.value.slice(0, 500) })}
                        placeholder="Detalle opcional (ej. almuerzo, peajes, hotel)"
                        className="input-field w-full px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Otros gastos adicionales */}
          <section className="pt-5 border-t border-[var(--border-subtle)] space-y-4" aria-label="Otros gastos">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Otros gastos
                </h4>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Agrega gasolina, entradas, parqueaderos, recuerdos u otros ítems
                </p>
              </div>
              <button
                id="add-extra-expense-btn"
                type="button"
                onClick={handleAddExtra}
                className="btn-accent px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Agregar gasto</span>
              </button>
            </div>

            {/* Sugerencias rápidas */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)] mr-1">Sugeridos:</span>
              {suggestedExtraCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handlePickSuggestion(cat)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium btn-secondary cursor-pointer"
                >
                  + {cat}
                </button>
              ))}
            </div>

            {allExtraRows.length > 0 && (
              <div className="space-y-2.5">
                {allExtraRows.map(({ expense, isDraft }) => {
                  const nameVal = extraNameDrafts[expense.id] ?? expense.category;
                  const amtVal =
                    amountDrafts[expense.id] !== undefined
                      ? amountDrafts[expense.id]
                      : expense.amountCop > 0
                        ? formatThousands(expense.amountCop)
                        : '';
                  const confirming = confirmDeleteExpenseId === expense.id;

                  return (
                    <div
                      key={expense.id}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-[var(--bg-surface-2)]/60 border border-[var(--border-subtle)]"
                    >
                      <div className="lg:col-span-3">
                        <input
                          ref={(el) => {
                            extraNameRefs.current[expense.id] = el;
                          }}
                          type="text"
                          value={nameVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraNameDrafts((prev) => ({ ...prev, [expense.id]: val }));
                            updateExtraRow(expense, isDraft, { category: val });
                          }}
                          placeholder="Categoría (ej. Gasolina)"
                          className="input-field w-full px-3 py-2 text-xs font-medium"
                        />
                      </div>

                      <div className="lg:col-span-3 relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-data text-[var(--text-muted)]">
                          $
                        </span>
                        <input
                          ref={(el) => {
                            extraAmountRefs.current[expense.id] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          value={amtVal}
                          onChange={(e) => {
                            const filtered = e.target.value.replace(/[^\d.,]/g, '');
                            setAmountDrafts((prev) => ({ ...prev, [expense.id]: filtered }));
                            updateExtraRow(expense, isDraft, { amountCop: parseCopInput(filtered) });
                          }}
                          onBlur={() =>
                            setAmountDrafts((prev) => {
                              const next = { ...prev };
                              delete next[expense.id];
                              return next;
                            })
                          }
                          placeholder="0"
                          className="input-field w-full pl-7 pr-11 py-2 font-mono-data text-xs font-medium"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono-data text-[var(--text-muted)]">
                          COP
                        </span>
                      </div>

                      <div className="lg:col-span-4">
                        <input
                          type="text"
                          value={expense.notes || ''}
                          onChange={(e) =>
                            updateExtraRow(expense, isDraft, { notes: e.target.value.slice(0, 500) })
                          }
                          placeholder="Detalle opcional"
                          className="input-field w-full px-3 py-2 text-xs"
                        />
                      </div>

                      <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                        {confirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteExtra(expense.id, isDraft)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Borrar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteExpenseId(null)}
                              className="p-1.5 rounded-lg btn-secondary cursor-pointer"
                              aria-label="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExpenseId(expense.id)}
                            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-tint)] transition-colors cursor-pointer"
                            aria-label={`Eliminar gasto ${nameVal || 'adicional'}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <DoneButton
            dirty={dirty}
            isSaving={isSaving}
            hasSyncProblem={hasSyncProblem}
            onDone={onDone}
            onRetry={onRetrySync}
          />
        </div>
      </div>
    </div>
  );
};
