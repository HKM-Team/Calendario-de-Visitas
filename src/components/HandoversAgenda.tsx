import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Moon, Sun } from 'lucide-react';
import type { CustodySchedule, HandoverEvent, ResolvedDay } from '../types/custody';
import { formatDateShortPtBR } from '../utils/custodyEngine';

interface Props {
  days: ResolvedDay[];
  schedule: CustodySchedule;
  onEditDate: (dateKey: string) => void;
}

type FilterType = 'all' | 'pickup' | 'dropoff' | 'day' | 'night';

interface FlattenedHandover {
  dateKey: string;
  event: HandoverEvent;
  dayNote: string;
}

export function HandoversAgenda({ days, schedule, onEditDate }: Props) {
  const [filter, setFilter] = useState<FilterType>('all');

  const items = useMemo<FlattenedHandover[]>(() => {
    const list: FlattenedHandover[] = [];
    for (const d of days) {
      for (const h of d.handovers) {
        list.push({ dateKey: d.dateKey, event: h, dayNote: d.note });
      }
    }
    return list;
  }, [days]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'pickup' || filter === 'dropoff') return item.event.action === filter;
      return item.event.period === filter;
    });
  }, [items, filter]);

  const filterButtons: { id: FilterType; label: string }[] = [
    { id: 'all', label: 'Todas' },
    { id: 'pickup', label: 'Pegar' },
    { id: 'dropoff', label: 'Deixar' },
    { id: 'day', label: 'Dia' },
    { id: 'night', label: 'Noite' },
  ];

  return (
    <section
      aria-label="Agenda de retiradas e entregas"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Agenda de Retiradas e Entregas
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Horários exatos de pegar e deixar {schedule.daughterName}, separados em Dia e Noite.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          role="group"
          aria-label="Filtrar trocas"
        >
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              aria-pressed={filter === btn.id}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === btn.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            Nenhuma retirada ou entrega encontrada para este filtro.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Clique em um dia do calendário para registrar um horário personalizado de pegar ou deixar.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Data</th>
                <th className="py-3 px-4">Horário</th>
                <th className="py-3 px-4">Período</th>
                <th className="py-3 px-4">Ação</th>
                <th className="py-3 px-4">Observação</th>
                <th className="py-3 px-5 text-right">Ajustar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((item, idx) => {
                const isPickup = item.event.action === 'pickup';
                const isNight = item.event.period === 'night';
                return (
                  <tr
                    key={`${item.dateKey}-${item.event.time}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                      {formatDateShortPtBR(item.dateKey)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {item.event.time}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        {isNight ? (
                          <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        )}
                        {isNight ? 'Noite' : 'Dia'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isPickup ? 'text-blue-700' : 'text-teal-800'
                        }`}
                      >
                        {isPickup ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {isPickup
                          ? `Pegar (${schedule.fatherLabel})`
                          : `Deixar (${schedule.motherLabel})`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {item.event.note || item.dayNote || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditDate(item.dateKey)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
