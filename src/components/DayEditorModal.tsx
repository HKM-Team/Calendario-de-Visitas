import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CustodySchedule,
  DayOverride,
  OverrideMode,
  ParentRole,
  ResolvedDay,
} from '../types/custody';
import {
  MINUTES_PER_DAY,
  WEEKDAY_FULL_PT,
  addDays,
  buildDayEditOverrides,
  buildShiftCycleOverride,
  buildSwapOverrides,
  classifyTimePeriod,
  formatDatePtBR,
  formatDateShortPtBR,
  minutesToTime,
  parseTimeToMinutes,
  resolveDayCustody,
} from '../utils/custodyEngine';

interface Props {
  dateKey: string;
  resolvedDay: ResolvedDay;
  schedule: CustodySchedule;
  overrides: Record<string, DayOverride>;
  saving: boolean;
  onClose: () => void;
  onSaveOverrides: (overridesToSave: DayOverride[]) => Promise<void>;
  onDeleteOverride: (dateKey: string) => Promise<void>;
}

export function DayEditorModal({
  dateKey,
  resolvedDay,
  schedule,
  overrides,
  saving,
  onClose,
  onSaveOverrides,
  onDeleteOverride,
}: Props) {
  const initialMorningTime = useMemo(() => {
    const first = resolvedDay.handovers.find((h) => parseTimeToMinutes(h.time) < 12 * 60);
    return first ? first.time : schedule.defaultDropoffTime;
  }, [resolvedDay, schedule.defaultDropoffTime]);

  const initialEveningTime = useMemo(() => {
    const second = resolvedDay.handovers.find((h) => parseTimeToMinutes(h.time) >= 12 * 60);
    return second ? second.time : schedule.defaultPickupTime;
  }, [resolvedDay, schedule.defaultPickupTime]);

  const [mode, setMode] = useState<OverrideMode>(resolvedDay.overrideMode || 'custom_day');
  const [morningParent, setMorningParent] = useState<ParentRole>(resolvedDay.morningParent);
  const [dayParent, setDayParent] = useState<ParentRole>(resolvedDay.dayParent);
  const [nightParent, setNightParent] = useState<ParentRole>(resolvedDay.nightParent);
  const [morningTime, setMorningTime] = useState(initialMorningTime);
  const [eveningTime, setEveningTime] = useState(initialEveningTime);
  const [nextDayDropoffEnabled, setNextDayDropoffEnabled] = useState(false);
  const [nextDayDropoffTime, setNextDayDropoffTime] = useState(schedule.defaultDropoffTime);
  const [swapTargetDate, setSwapTargetDate] = useState(
    resolvedDay.swapTargetDate || addDays(dateKey, 7),
  );
  const [note, setNote] = useState(resolvedDay.note || '');
  const [localError, setLocalError] = useState('');

  const nextDateKey = addDays(dateKey, 1);

  const previewOverrides = useMemo<DayOverride[]>(() => {
    if (mode === 'custom_day') {
      return buildDayEditOverrides(
        {
          dateKey,
          morningParent,
          dayParent,
          nightParent,
          morningTime,
          eveningTime,
          nextDayDropoffEnabled,
          nextDayDropoffTime,
          note,
        },
        schedule,
        overrides,
      );
    }
    if (mode === 'shift_anchor') {
      return [
        buildShiftCycleOverride(dateKey, dayParent, nightParent, schedule, overrides, note),
      ];
    }
    if (mode === 'swap' && swapTargetDate && swapTargetDate !== dateKey) {
      return buildSwapOverrides(dateKey, swapTargetDate, schedule, overrides, note);
    }
    return [];
  }, [
    mode,
    dateKey,
    morningParent,
    dayParent,
    nightParent,
    morningTime,
    eveningTime,
    nextDayDropoffEnabled,
    nextDayDropoffTime,
    note,
    schedule,
    overrides,
    swapTargetDate,
  ]);

  const previewDay = useMemo(() => {
    const tempOverrides = { ...overrides };
    for (const ov of previewOverrides) {
      tempOverrides[ov.dateKey] = ov;
    }
    return resolveDayCustody(dateKey, schedule, tempOverrides);
  }, [previewOverrides, overrides, dateKey, schedule]);

  const previewNextDay = useMemo(() => {
    if (!nextDayDropoffEnabled || mode !== 'custom_day') return null;
    const tempOverrides = { ...overrides };
    for (const ov of previewOverrides) {
      tempOverrides[ov.dateKey] = ov;
    }
    return resolveDayCustody(nextDateKey, schedule, tempOverrides);
  }, [previewOverrides, overrides, nextDateKey, schedule, nextDayDropoffEnabled, mode]);

  const applyQuickOvernightPreset = () => {
    setMode('custom_day');
    setMorningParent('mother');
    setDayParent('mother');
    setNightParent('father');
    setMorningTime(schedule.defaultDropoffTime);
    setEveningTime(schedule.defaultPickupTime);
    setNextDayDropoffEnabled(true);
    setNextDayDropoffTime(schedule.defaultDropoffTime);
    setNote(
      `Pego ${WEEKDAY_FULL_PT[resolvedDay.dayOfWeek].toLowerCase()} às ${schedule.defaultPickupTime} e deixo amanhã às ${schedule.defaultDropoffTime}`,
    );
  };

  const applyFullParentPreset = (parent: ParentRole) => {
    setMorningParent(parent);
    setDayParent(parent);
    setNightParent(parent);
    setNextDayDropoffEnabled(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    if (mode === 'swap' && (!swapTargetDate || swapTargetDate === dateKey)) {
      setLocalError('Escolha uma data diferente para realizar a troca compensatória.');
      return;
    }

    if (previewOverrides.length === 0) {
      setLocalError('Não foi possível montar a alteração. Verifique os horários informados.');
      return;
    }

    try {
      await onSaveOverrides(previewOverrides);
      onClose();
    } catch {
      setLocalError('Erro ao salvar no Firestore. Verifique sua conexão e permissões.');
    }
  };

  const handleDelete = async () => {
    setLocalError('');
    try {
      await onDeleteOverride(dateKey);
      onClose();
    } catch {
      setLocalError('Não foi possível restaurar este dia. Tente novamente.');
    }
  };

  const eveningPeriodLabel =
    classifyTimePeriod(eveningTime, schedule.dayStartHour, schedule.nightStartHour) === 'night'
      ? 'Noite'
      : 'Dia';
  const morningPeriodLabel =
    classifyTimePeriod(morningTime, schedule.dayStartHour, schedule.nightStartHour) === 'night'
      ? 'Noite'
      : 'Dia';
  const nextDropPeriodLabel =
    classifyTimePeriod(nextDayDropoffTime, schedule.dayStartHour, schedule.nightStartHour) ===
    'night'
      ? 'Noite'
      : 'Dia';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-editor-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {WEEKDAY_FULL_PT[resolvedDay.dayOfWeek]} · {formatDatePtBR(dateKey)}
            </p>
            <h2 id="day-editor-title" className="text-lg font-bold text-slate-900 mt-0.5">
              Organizar Convivência e Horários
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor do dia"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSave} className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {/* 24h Live Timeline Preview */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-2">
              <span className="font-semibold text-slate-800">Prévia das 24h deste dia</span>
              <span className="font-mono tabular-nums">
                {(previewDay.fatherMinutes / 60).toFixed(1).replace('.', ',')}h {schedule.fatherLabel}
                {' · '}
                {(previewDay.motherMinutes / 60).toFixed(1).replace('.', ',')}h {schedule.motherLabel}
              </span>
            </div>

            <div className="h-4 w-full rounded-md overflow-hidden flex border border-slate-200">
              {previewDay.segments.map((seg, idx) => {
                const widthPct = ((seg.endMin - seg.startMin) / MINUTES_PER_DAY) * 100;
                return (
                  <div
                    key={`${seg.startMin}-${seg.endMin}-${idx}`}
                    style={{ width: `${widthPct}%` }}
                    title={`${minutesToTime(seg.startMin)}–${
                      seg.endMin === 1440 ? '24:00' : minutesToTime(seg.endMin)
                    }: ${seg.parent === 'father' ? schedule.fatherLabel : schedule.motherLabel}`}
                    className={`h-full transition-all ${
                      seg.parent === 'father' ? 'bg-blue-600' : 'bg-teal-600'
                    }`}
                  />
                );
              })}
            </div>

            <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>00:00</span>
              <span>07:00 (Dia)</span>
              <span>12:00</span>
              <span>19:00 (Noite)</span>
              <span>24:00</span>
            </div>

            {previewDay.handovers.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {previewDay.handovers.map((h, idx) => (
                  <span
                    key={`${h.time}-${idx}`}
                    className={`inline-flex items-center gap-1 font-medium ${
                      h.action === 'pickup' ? 'text-blue-800' : 'text-teal-800'
                    }`}
                  >
                    {h.action === 'pickup' ? (
                      <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span className="font-mono tabular-nums">{h.time}</span>
                    <span>
                      ({h.period === 'night' ? 'Noite' : 'Dia'}) ·{' '}
                      {h.action === 'pickup' ? 'Pegar' : 'Deixar'}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Recalculation Mode Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Como esta alteração deve afetar o calendário?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMode('custom_day')}
                aria-pressed={mode === 'custom_day'}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  mode === 'custom_day'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CalendarClock className="w-4 h-4 mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <div className="text-xs font-semibold">Este dia / pernoite</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Horários exatos de pegar e deixar
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('shift_anchor')}
                aria-pressed={mode === 'shift_anchor'}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  mode === 'shift_anchor'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <RefreshCw className="w-4 h-4 mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <div className="text-xs font-semibold">Recalcular ciclo</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Ajusta todos os dias seguintes
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('swap')}
                aria-pressed={mode === 'swap'}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  mode === 'swap'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ArrowLeftRight className="w-4 h-4 mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <div className="text-xs font-semibold">Trocar com outro dia</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Compensa mantendo o total
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Mode 1: Custom Day / Overnight */}
          {mode === 'custom_day' && (
            <div className="space-y-4">
              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={applyQuickOvernightPreset}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  Pego à Noite ({schedule.defaultPickupTime}) → Deixo amanhã ({schedule.defaultDropoffTime})
                </button>
                <button
                  type="button"
                  onClick={() => applyFullParentPreset('father')}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Dia inteiro: {schedule.fatherLabel}
                </button>
                <button
                  type="button"
                  onClick={() => applyFullParentPreset('mother')}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Dia inteiro: {schedule.motherLabel}
                </button>
              </div>

              {/* Madrugada / Manhã + Dia + Noite selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Madrugada / Manhã */}
                <div className="p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    00:00 até {morningTime} ({morningPeriodLabel})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMorningParent('father')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        morningParent === 'father'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Pai
                    </button>
                    <button
                      type="button"
                      onClick={() => setMorningParent('mother')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        morningParent === 'mother'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Mãe
                    </button>
                  </div>
                  <div>
                    <label
                      htmlFor="morning-time"
                      className="block text-[11px] text-slate-500 mb-1"
                    >
                      Horário troca manhã
                    </label>
                    <input
                      id="morning-time"
                      type="time"
                      value={morningTime}
                      onChange={(e) => setMorningTime(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                {/* Dia */}
                <div className="p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Dia ({morningTime}–{eveningTime})</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDayParent('father')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        dayParent === 'father'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Pai
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayParent('mother')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        dayParent === 'mother'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Mãe
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Define quem fica com {schedule.daughterName} no período diurno.
                  </p>
                </div>

                {/* Noite */}
                <div className="p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Noite ({eveningTime}–24:00)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNightParent('father')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        nightParent === 'father'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Pai
                    </button>
                    <button
                      type="button"
                      onClick={() => setNightParent('mother')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        nightParent === 'mother'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Mãe
                    </button>
                  </div>
                  <div>
                    <label
                      htmlFor="evening-time"
                      className="block text-[11px] text-slate-500 mb-1"
                    >
                      Horário troca ({eveningPeriodLabel})
                    </label>
                    <input
                      id="evening-time"
                      type="time"
                      value={eveningTime}
                      onChange={(e) => setEveningTime(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Overnight bridge to next day */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nextDayDropoffEnabled}
                    onChange={(e) => setNextDayDropoffEnabled(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-900">
                      Atualizar automaticamente a entrega no dia seguinte ({formatDateShortPtBR(nextDateKey)})
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Ex.: Pego às {eveningTime} ({eveningPeriodLabel}) e deixo em {formatDateShortPtBR(nextDateKey)} às {nextDayDropoffTime} ({nextDropPeriodLabel}).
                    </p>
                  </div>
                </label>

                {nextDayDropoffEnabled && (
                  <div className="flex flex-wrap items-center gap-4 pl-6">
                    <div>
                      <label
                        htmlFor="next-day-dropoff-time"
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Horário de entrega em {formatDatePtBR(nextDateKey)}
                      </label>
                      <input
                        id="next-day-dropoff-time"
                        type="time"
                        value={nextDayDropoffTime}
                        onChange={(e) => setNextDayDropoffTime(e.target.value)}
                        className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                    {previewNextDay && (
                      <div className="text-xs text-slate-600">
                        Madrugada de {formatDateShortPtBR(nextDateKey)}: 00:00–{nextDayDropoffTime} com{' '}
                        <span className="font-semibold text-slate-900">
                          {nightParent === 'father' ? schedule.fatherLabel : schedule.motherLabel}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode 2: Shift Cycle */}
          {mode === 'shift_anchor' && (
            <div className="p-4 rounded-xl border border-slate-200 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Escolha quem fica com {schedule.daughterName} neste dia. O sistema deslocará automaticamente toda a sequência de guarda a partir de{' '}
                <strong className="text-slate-900">{formatDatePtBR(dateKey)}</strong> em diante, mantendo todos os dias futuros sincronizados.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Quem fica de Dia?</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDayParent('father')}
                      className={`py-2 px-2 text-xs font-medium rounded-md border cursor-pointer ${
                        dayParent === 'father'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {schedule.fatherLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayParent('mother')}
                      className={`py-2 px-2 text-xs font-medium rounded-md border cursor-pointer ${
                        dayParent === 'mother'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {schedule.motherLabel}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Quem fica à Noite?</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNightParent('father')}
                      className={`py-2 px-2 text-xs font-medium rounded-md border cursor-pointer ${
                        nightParent === 'father'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {schedule.fatherLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNightParent('mother')}
                      className={`py-2 px-2 text-xs font-medium rounded-md border cursor-pointer ${
                        nightParent === 'mother'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {schedule.motherLabel}
                    </button>
                  </div>
                </div>
              </div>

              {previewOverrides[0] && (
                <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5">
                  Deslocamento calculado automaticamente:{' '}
                  <span className="font-mono font-semibold">
                    {previewOverrides[0].shiftDeltaDays > 0
                      ? `+${previewOverrides[0].shiftDeltaDays}`
                      : previewOverrides[0].shiftDeltaDays}{' '}
                    dia(s)
                  </span>{' '}
                  no ciclo a partir de {formatDatePtBR(dateKey)}. Todos os meses seguintes serão atualizados.
                </p>
              )}
            </div>
          )}

          {/* Mode 3: Swap */}
          {mode === 'swap' && (
            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Permute toda a convivência (Dia, Noite e horários) de{' '}
                <strong className="text-slate-900">{formatDatePtBR(dateKey)}</strong> com outra data para manter a contagem mensal equilibrada automaticamente.
              </p>
              <div>
                <label
                  htmlFor="swap-target-date"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Data para trocar
                </label>
                <input
                  id="swap-target-date"
                  type="date"
                  value={swapTargetDate}
                  onChange={(e) => setSwapTargetDate(e.target.value)}
                  className="h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <label
              htmlFor="day-note"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Observação (opcional)
            </label>
            <input
              id="day-note"
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Buscar na casa da mãe às 20h, deixar na escola às 07h"
              className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {localError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {localError}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              {resolvedDay.isOverride && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Restaurar regra padrão
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving ? 'Salvando...' : 'Salvar e recalcular'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
