import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Moon, Sun } from 'lucide-react';
import type { CustodySchedule, ResolvedDay } from '../types/custody';
import {
  WEEKDAY_FULL_PT,
  WEEKDAY_NAMES_PT,
  parseDateKey,
} from '../utils/custodyEngine';

interface Props {
  year: number;
  month0: number;
  days: ResolvedDay[];
  schedule: CustodySchedule;
  todayKey: string;
  selectedDateKey: string | null;
  onSelectDay: (dateKey: string) => void;
}

function shortParentName(label: string, fallback: string): string {
  const clean = label.trim();
  if (!clean) return fallback;
  return clean.split(' ')[0].slice(0, 10);
}

export function CalendarGrid({
  month0,
  days,
  schedule,
  todayKey,
  selectedDateKey,
  onSelectDay,
}: Props) {
  const fatherShort = shortParentName(schedule.fatherLabel, 'Pai');
  const motherShort = shortParentName(schedule.motherLabel, 'Mãe');

  return (
    <section
      aria-label="Calendário mensal de guarda compartilhada"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
        {WEEKDAY_NAMES_PT.map((label, idx) => (
          <div
            key={label}
            className="px-2 py-2.5 text-center text-xs font-semibold text-slate-600"
          >
            <span className="sm:hidden">{label}</span>
            <span className="hidden sm:inline">{WEEKDAY_FULL_PT[idx].split('-')[0]}</span>
          </div>
        ))}
      </div>

      {/* Month cells */}
      <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
        {days.map((day) => {
          const { month, day: dayNum } = parseDateKey(day.dateKey);
          const isCurrentMonth = month - 1 === month0;
          const isToday = day.dateKey === todayKey;
          const isSelected = day.dateKey === selectedDateKey;

          const dayIsFather = day.dayParent === 'father';
          const nightIsFather = day.nightParent === 'father';

          const handoverAria = day.handovers
            .map(
              (h) =>
                `${h.action === 'pickup' ? 'Pegar' : 'Deixar'} às ${h.time} (${
                  h.period === 'day' ? 'Dia' : 'Noite'
                })`,
            )
            .join(', ');

          const ariaLabel = `${WEEKDAY_FULL_PT[day.dayOfWeek]}, ${dayNum}/${String(month).padStart(
            2,
            '0',
          )} — Dia: ${dayIsFather ? schedule.fatherLabel : schedule.motherLabel}, Noite: ${
            nightIsFather ? schedule.fatherLabel : schedule.motherLabel
          }${handoverAria ? `, ${handoverAria}` : ''}`;

          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDay(day.dateKey)}
              aria-label={ariaLabel}
              className={`group relative min-h-[112px] sm:min-h-[132px] p-1.5 sm:p-2.5 flex flex-col justify-between text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                !isCurrentMonth
                  ? 'bg-slate-50/70 text-slate-400'
                  : isSelected
                    ? 'bg-blue-50/40'
                    : 'bg-white hover:bg-slate-50/80'
              }`}
            >
              {/* Top row: Day number + subtle status label */}
              <div className="flex items-center justify-between gap-1 w-full">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-md text-xs sm:text-sm font-mono tabular-nums font-semibold ${
                    isToday
                      ? 'bg-slate-900 text-white'
                      : isCurrentMonth
                        ? 'text-slate-900'
                        : 'text-slate-400'
                  }`}
                >
                  {dayNum}
                </span>

                {day.isOverride && (
                  <span className="text-[10px] font-medium text-amber-700 truncate">
                    {day.overrideMode === 'shift_anchor'
                      ? 'Ciclo'
                      : day.overrideMode === 'swap'
                        ? 'Troca'
                        : 'Ajuste'}
                  </span>
                )}
              </div>

              {/* Dual Dia / Noite bars */}
              <div className={`mt-1.5 space-y-1 w-full ${!isCurrentMonth ? 'opacity-55' : ''}`}>
                <div
                  className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] leading-none font-medium ${
                    dayIsFather
                      ? 'bg-blue-50 text-blue-900'
                      : 'bg-teal-50 text-teal-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <Sun className="w-3 h-3 shrink-0 text-amber-600" aria-hidden="true" />
                    <span className="hidden sm:inline">Dia</span>
                  </span>
                  <span className="truncate font-semibold">
                    {dayIsFather ? fatherShort : motherShort}
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] leading-none font-medium ${
                    nightIsFather
                      ? 'bg-blue-100/80 text-blue-950'
                      : 'bg-teal-100/80 text-teal-950'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <Moon className="w-3 h-3 shrink-0 text-slate-600" aria-hidden="true" />
                    <span className="hidden sm:inline">Noite</span>
                  </span>
                  <span className="truncate font-semibold">
                    {nightIsFather ? fatherShort : motherShort}
                  </span>
                </div>
              </div>

              {/* Exact handover times (Pegar / Deixar) */}
              <div className="mt-1.5 min-h-[18px] space-y-0.5 w-full">
                {day.handovers.slice(0, 2).map((h, idx) => (
                  <div
                    key={`${h.time}-${h.action}-${idx}`}
                    className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-mono tabular-nums leading-tight truncate ${
                      h.action === 'pickup' ? 'text-blue-700 font-medium' : 'text-teal-800 font-medium'
                    }`}
                  >
                    {h.action === 'pickup' ? (
                      <ArrowDownLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{h.time}</span>
                    <span className="hidden md:inline font-sans truncate">
                      {h.action === 'pickup' ? 'Pegar' : 'Deixar'}
                    </span>
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Quiet legend bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
            <span>{schedule.fatherLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-teal-600 inline-block" aria-hidden="true" />
            <span>{schedule.motherLabel}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1">
            <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            Dia ({String(schedule.dayStartHour).padStart(2, '0')}h–{String(schedule.nightStartHour).padStart(2, '0')}h)
          </span>
          <span className="inline-flex items-center gap-1">
            <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
            Noite ({String(schedule.nightStartHour).padStart(2, '0')}h–{String(schedule.dayStartHour).padStart(2, '0')}h)
          </span>
        </div>
        <span className="text-slate-500">
          Clique em qualquer dia para ajustar horários, trocar ou recalcular o ciclo
        </span>
      </div>
    </section>
  );
}
