import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { CustodySchedule, CustodyStats } from '../types/custody';

interface Props {
  schedule: CustodySchedule;
  stats: CustodyStats;
  scope: 'month' | 'year';
  onScopeChange: (scope: 'month' | 'year') => void;
  periodLabel: string;
}

function formatBrNumber(num: number, decimals = 1): string {
  return num.toFixed(decimals).replace('.', ',');
}

export function CoexistenceSummary({
  schedule,
  stats,
  scope,
  onScopeChange,
  periodLabel,
}: Props) {
  const hourDiff = Math.round((stats.fatherHours - stats.motherHours) * 10) / 10;
  const balanceText =
    Math.abs(hourDiff) < 0.5
      ? 'Divisão exatamente equilibrada (50/50)'
      : hourDiff > 0
        ? `+${formatBrNumber(hourDiff)}h com ${schedule.fatherLabel}`
        : `+${formatBrNumber(Math.abs(hourDiff))}h com ${schedule.motherLabel}`;

  return (
    <section
      aria-label="Resumo automático de convivência"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">Cálculo de Convivência</span>
          <span aria-hidden="true">·</span>
          <span>{periodLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {stats.totalDays} dias
          </span>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="group"
          aria-label="Período do cálculo"
        >
          <button
            type="button"
            onClick={() => onScopeChange('month')}
            aria-pressed={scope === 'month'}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'month'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Este mês
          </button>
          <button
            type="button"
            onClick={() => onScopeChange('year')}
            aria-pressed={scope === 'year'}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'year'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ano todo
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {/* Father KPI */}
        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-blue-800 mb-1.5">
            <span className="truncate">{schedule.fatherLabel}</span>
            <span className="font-mono tabular-nums font-semibold">
              {formatBrNumber(stats.fatherPercent)}%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {formatBrNumber(stats.fatherDaysEquivalent)}
            </span>
            <span className="text-xs text-slate-500">
              dias eq. ({formatBrNumber(stats.fatherHours)}h)
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              {stats.fatherDayShifts} dias
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1">
              <Moon className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              {stats.fatherNights} noites
            </span>
          </div>
        </div>

        {/* Mother KPI */}
        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-teal-800 mb-1.5">
            <span className="truncate">{schedule.motherLabel}</span>
            <span className="font-mono tabular-nums font-semibold">
              {formatBrNumber(stats.motherPercent)}%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {formatBrNumber(stats.motherDaysEquivalent)}
            </span>
            <span className="text-xs text-slate-500">
              dias eq. ({formatBrNumber(stats.motherHours)}h)
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              {stats.motherDayShifts} dias
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1">
              <Moon className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              {stats.motherNights} noites
            </span>
          </div>
        </div>

        {/* Handovers KPI */}
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 mb-1.5">
            Retiradas e Entregas
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {stats.totalHandovers}
            </span>
            <span className="text-xs text-slate-500">trocas agendadas</span>
          </div>
          <div className="mt-2.5 flex items-center gap-2.5 text-xs text-slate-600 font-mono tabular-nums">
            <span>↓ {stats.pickupCount} pegar</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>↑ {stats.dropoffCount} deixar</span>
          </div>
        </div>

        {/* Balance bar KPI */}
        <div className="p-5 flex flex-col justify-between">
          <div className="text-xs font-medium text-slate-500 mb-2">
            Proporção da Convivência
          </div>
          <div>
            <div
              className="h-2.5 w-full rounded-full bg-teal-600 overflow-hidden flex"
              role="img"
              aria-label={`${formatBrNumber(stats.fatherPercent)}% ${schedule.fatherLabel} e ${formatBrNumber(stats.motherPercent)}% ${schedule.motherLabel}`}
            >
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${Math.max(0, Math.min(100, stats.fatherPercent))}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
              <span className="truncate">{balanceText}</span>
            </div>
            {stats.overrideCount > 0 && (
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {stats.overrideCount} {stats.overrideCount === 1 ? 'ajuste manual' : 'ajustes manuais'}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
