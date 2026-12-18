import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Check,
  LogOut,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { getActiveProfileLabel, useAuth } from '../context/AuthContext';
import {
  deleteOverrideFromFirestore,
  saveOverridesToFirestore,
  saveScheduleToFirestore,
  subscribeToOverrides,
  subscribeToSchedule,
  type FirestoreErrorInfo,
} from '../services/firestoreService';
import type { CustodySchedule, DayOverride } from '../types/custody';
import {
  MONTH_NAMES_PT,
  buildDefaultSchedule,
  calculateCustodyStats,
  getCalendarGridDateKeys,
  getMonthDateKeys,
  getTodayDateKey,
  resolveDayCustody,
  resolveDaysList,
} from '../utils/custodyEngine';
import { CalendarGrid } from './CalendarGrid';
import { CoexistenceSummary } from './CoexistenceSummary';
import { DayEditorModal } from './DayEditorModal';
import { HandoversAgenda } from './HandoversAgenda';
import { ScheduleSettingsView } from './ScheduleSettingsView';

type ActiveTab = 'calendar' | 'handovers' | 'settings';

export function CustodyWorkspace() {
  const { user, logout } = useAuth();
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const initialDate = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth0, setViewMonth0] = useState(initialDate.getMonth());
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [statsScope, setStatsScope] = useState<'month' | 'year'>('month');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const [schedule, setSchedule] = useState<CustodySchedule>(() => buildDefaultSchedule());
  const [hasStoredSchedule, setHasStoredSchedule] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, DayOverride>>({});
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [firestoreError, setFirestoreError] = useState<FirestoreErrorInfo | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    setLoadingData(true);
    setFirestoreError(null);

    let scheduleLoaded = false;
    let overridesLoaded = false;

    const markLoaded = () => {
      if (scheduleLoaded && overridesLoaded) {
        setLoadingData(false);
      }
    };

    const unsubSchedule = subscribeToSchedule(
      (docSchedule) => {
        if (docSchedule && docSchedule.weeklyRules.length >= 7) {
          setSchedule(docSchedule);
          setHasStoredSchedule(true);
        } else {
          setHasStoredSchedule(false);
        }
        scheduleLoaded = true;
        markLoaded();
      },
      (errInfo) => {
        setFirestoreError(errInfo);
        setLoadingData(false);
      },
    );

    const unsubOverrides = subscribeToOverrides(
      (map) => {
        setOverrides(map);
        overridesLoaded = true;
        markLoaded();
      },
      (errInfo) => {
        setFirestoreError(errInfo);
        setLoadingData(false);
      },
    );

    return () => {
      unsubSchedule();
      unsubOverrides();
    };
  }, [uid]);

  const gridDateKeys = useMemo(
    () => getCalendarGridDateKeys(viewYear, viewMonth0),
    [viewYear, viewMonth0],
  );

  const gridDays = useMemo(
    () => resolveDaysList(gridDateKeys, schedule, overrides),
    [gridDateKeys, schedule, overrides],
  );

  const monthDateKeys = useMemo(
    () => getMonthDateKeys(viewYear, viewMonth0),
    [viewYear, viewMonth0],
  );

  const monthDays = useMemo(
    () => resolveDaysList(monthDateKeys, schedule, overrides),
    [monthDateKeys, schedule, overrides],
  );

  const yearDays = useMemo(() => {
    if (statsScope !== 'year') return monthDays;
    const allKeys: string[] = [];
    for (let m = 0; m < 12; m++) {
      allKeys.push(...getMonthDateKeys(viewYear, m));
    }
    return resolveDaysList(allKeys, schedule, overrides);
  }, [statsScope, viewYear, schedule, overrides, monthDays]);

  const stats = useMemo(
    () => calculateCustodyStats(statsScope === 'month' ? monthDays : yearDays),
    [statsScope, monthDays, yearDays],
  );

  const selectedResolvedDay = useMemo(() => {
    if (!selectedDateKey) return null;
    return resolveDayCustody(selectedDateKey, schedule, overrides);
  }, [selectedDateKey, schedule, overrides]);

  const handlePrevMonth = () => {
    if (viewMonth0 === 0) {
      setViewMonth0(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth0((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth0 === 11) {
      setViewMonth0(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth0((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth0(now.getMonth());
  };

  const handleSaveSchedule = async (updated: CustodySchedule) => {
    setSaving(true);
    try {
      await saveScheduleToFirestore(updated);
      setSchedule(updated);
      setHasStoredSchedule(true);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOverrides = async (list: DayOverride[]) => {
    setSaving(true);
    try {
      if (!hasStoredSchedule) {
        await saveScheduleToFirestore(schedule);
        setHasStoredSchedule(true);
      }
      await saveOverridesToFirestore(list);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOverride = async (dateKey: string) => {
    setSaving(true);
    try {
      await deleteOverrideFromFirestore(dateKey);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUid = async () => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  const periodLabel =
    statsScope === 'month'
      ? `${MONTH_NAMES_PT[viewMonth0]} ${viewYear}`
      : `Ano de ${viewYear}`;

  const isPermissionDenied = firestoreError?.error.toLowerCase().includes('permission');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Convivência
          </button>

          {/* Zone 2: Concise single-line navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'calendar'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Calendário
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('handovers')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'handovers'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Retiradas e Entregas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'settings'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Regras da Guarda
            </button>
          </nav>

          {/* Zone 3: Logout action */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline text-xs font-medium text-slate-600 truncate max-w-[180px]">
              {getActiveProfileLabel(user?.email)}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Navegação móvel"
          className="md:hidden flex items-center gap-1 px-4 pb-2.5 overflow-x-auto border-t border-slate-100 pt-2"
        >
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'calendar'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Calendário
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('handovers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'handovers'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Trocas
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Regras
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Permission guidance banner if UID placeholders haven't been replaced yet */}
        {isPermissionDenied && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                <p className="font-semibold">
                  Autorize seu UID nas Regras do Firestore para sincronizar na nuvem
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Substitua <code className="font-mono font-semibold">'SEU_UID_AQUI'</code> pelo seu UID abaixo no arquivo <code className="font-mono">firestore.rules</code> no Console do Firebase:
                </p>
                <p className="font-mono text-xs bg-white/80 border border-amber-200 rounded px-2.5 py-1 inline-block text-slate-900">
                  {uid}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyUid}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-amber-300 text-amber-950 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedUid ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  UID copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copiar meu UID
                </>
              )}
            </button>
          </div>
        )}

        {/* Workspace Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {MONTH_NAMES_PT[viewMonth0]} {viewYear}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Guarda compartilhada de {schedule.daughterName} · {schedule.fatherLabel} e {schedule.motherLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Mês anterior"
                className="h-9 w-9 flex items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="h-9 px-3 text-xs font-medium text-slate-700 border-x border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Próximo mês"
                className="h-9 w-9 flex items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDateKey(todayKey)}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Registrar troca
            </button>
          </div>
        </div>

        {/* Automatic Coexistence Summary */}
        <CoexistenceSummary
          schedule={schedule}
          stats={stats}
          scope={statsScope}
          onScopeChange={setStatsScope}
          periodLabel={periodLabel}
        />

        {/* Loading skeleton or Active View */}
        {loadingData ? (
          <div
            aria-label="Carregando calendário do Firestore"
            className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse"
          >
            <div className="h-6 bg-slate-100 rounded w-1/3" />
            <div className="grid grid-cols-7 gap-3">
              {Array.from({ length: 14 }).map((_, i) => (
                <div key={i} className="h-24 bg-slate-100 rounded-lg" />
              ))}
            </div>
          </div>
        ) : activeTab === 'calendar' ? (
          <CalendarGrid
            year={viewYear}
            month0={viewMonth0}
            days={gridDays}
            schedule={schedule}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDay={(dk) => setSelectedDateKey(dk)}
          />
        ) : activeTab === 'handovers' ? (
          <HandoversAgenda
            days={monthDays}
            schedule={schedule}
            onEditDate={(dk) => setSelectedDateKey(dk)}
          />
        ) : (
          <ScheduleSettingsView
            schedule={schedule}
            saving={saving}
            onSaveSchedule={handleSaveSchedule}
          />
        )}
      </main>

      {/* Day & Handover Editor Modal */}
      {selectedDateKey && selectedResolvedDay && (
        <DayEditorModal
          dateKey={selectedDateKey}
          resolvedDay={selectedResolvedDay}
          schedule={schedule}
          overrides={overrides}
          saving={saving}
          onClose={() => setSelectedDateKey(null)}
          onSaveOverrides={handleSaveOverrides}
          onDeleteOverride={handleDeleteOverride}
        />
      )}
    </div>
  );
}
