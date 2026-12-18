import React, { useState } from 'react';
import { Check, Moon, Sun } from 'lucide-react';
import type { CustodySchedule, ParentRole, PatternType } from '../types/custody';
import {
  WEEKDAY_NAMES_PT,
  buildPresetWeeklyRules,
  getDayOfWeek,
} from '../utils/custodyEngine';

interface Props {
  schedule: CustodySchedule;
  saving: boolean;
  onSaveSchedule: (updated: CustodySchedule) => Promise<void>;
}

const PATTERN_OPTIONS: { id: PatternType; title: string; subtitle: string }[] = [
  {
    id: 'alternating_weekends_plus',
    title: 'Fins de Semana Alternados + Pernoites',
    subtitle: 'Ciclo de 14 dias com pernoites (ex.: Dom 20h → Seg 07h e Qua 20h → Qui 07h)',
  },
  {
    id: 'alternating_weeks',
    title: 'Semana Alternada (7x7)',
    subtitle: 'Uma semana inteira com cada responsável (50/50)',
  },
  {
    id: 'two_two_three',
    title: 'Esquema 2-2-3',
    subtitle: 'Alternância equilibrada de 2 dias, 2 dias e 3 dias no ciclo de 14 dias',
  },
  {
    id: 'weekly_custom',
    title: 'Rotina Semanal Personalizada',
    subtitle: 'Ciclo fixo de 7 dias com definição livre de Dia, Noite e horários',
  },
];

export function ScheduleSettingsView({ schedule, saving, onSaveSchedule }: Props) {
  const [draft, setDraft] = useState<CustodySchedule>(schedule);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePatternSelect = (patternType: PatternType) => {
    const preset = buildPresetWeeklyRules(
      patternType,
      draft.defaultPickupTime,
      draft.defaultDropoffTime,
      draft.anchorParent,
    );
    setDraft((prev) => ({
      ...prev,
      patternType,
      cycleLengthDays: preset.cycleLengthDays,
      weeklyRules: preset.weeklyRules,
    }));
    setSavedNotice(false);
  };

  const updateRule = (
    idx: number,
    patch: Partial<CustodySchedule['weeklyRules'][number]>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      weeklyRules: prev.weeklyRules.map((rule, i) =>
        i === idx ? { ...rule, ...patch } : rule,
      ),
    }));
    setSavedNotice(false);
  };

  const applyDefaultTimesToAll = (pickup: string, dropoff: string) => {
    setDraft((prev) => ({
      ...prev,
      defaultPickupTime: pickup,
      defaultDropoffTime: dropoff,
      weeklyRules: prev.weeklyRules.map((r) => ({
        ...r,
        morningTransitionTime: dropoff,
        eveningTransitionTime: pickup,
      })),
    }));
    setSavedNotice(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(false);

    if (!draft.daughterName.trim()) {
      setErrorMsg('Informe o nome ou apelido da filha.');
      return;
    }

    try {
      await onSaveSchedule(draft);
      setSavedNotice(true);
    } catch {
      setErrorMsg('Não foi possível salvar as regras no Firestore. Verifique as permissões.');
    }
  };

  const anchorDow = getDayOfWeek(draft.anchorDate);

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Regras da Guarda Compartilhada
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ao salvar qualquer alteração aqui, todos os meses e contagens de convivência são recalculados automaticamente.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {savedNotice ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              Salvo no Firestore
            </>
          ) : saving ? (
            'Salvando...'
          ) : (
            'Salvar e recalcular tudo'
          )}
        </button>
      </div>

      <div className="p-6 space-y-8">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {/* Basic names & defaults */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="daughter-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nome da filha
            </label>
            <input
              id="daughter-name"
              type="text"
              maxLength={80}
              value={draft.daughterName}
              onChange={(e) => setDraft({ ...draft, daughterName: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="father-label"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Rótulo do Pai (azul)
            </label>
            <input
              id="father-label"
              type="text"
              maxLength={40}
              value={draft.fatherLabel}
              onChange={(e) => setDraft({ ...draft, fatherLabel: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="mother-label"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Rótulo da Mãe (verde-água)
            </label>
            <input
              id="mother-label"
              type="text"
              maxLength={40}
              value={draft.motherLabel}
              onChange={(e) => setDraft({ ...draft, motherLabel: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Anchor date & standard handover times */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-slate-200">
          <div>
            <label
              htmlFor="anchor-date"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Data de início do ciclo
            </label>
            <input
              id="anchor-date"
              type="date"
              value={draft.anchorDate}
              onChange={(e) => setDraft({ ...draft, anchorDate: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="default-pickup"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Horário padrão de Pegar (Noite)
            </label>
            <input
              id="default-pickup"
              type="time"
              value={draft.defaultPickupTime}
              onChange={(e) => applyDefaultTimesToAll(e.target.value, draft.defaultDropoffTime)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="default-dropoff"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Horário padrão de Deixar (Dia)
            </label>
            <input
              id="default-dropoff"
              type="time"
              value={draft.defaultDropoffTime}
              onChange={(e) => applyDefaultTimesToAll(draft.defaultPickupTime, e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="anchor-parent"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Responsável inicial
            </label>
            <select
              id="anchor-parent"
              value={draft.anchorParent}
              onChange={(e) => {
                const nextParent: ParentRole =
                  e.target.value === 'mother' ? 'mother' : 'father';
                const preset = buildPresetWeeklyRules(
                  draft.patternType,
                  draft.defaultPickupTime,
                  draft.defaultDropoffTime,
                  nextParent,
                );
                setDraft({
                  ...draft,
                  anchorParent: nextParent,
                  weeklyRules: preset.weeklyRules,
                });
              }}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="father">{draft.fatherLabel}</option>
              <option value="mother">{draft.motherLabel}</option>
            </select>
          </div>
        </div>

        {/* Pattern Templates */}
        <div className="pt-6 border-t border-slate-200">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Modelo Base de Convivência
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PATTERN_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePatternSelect(opt.id)}
                aria-pressed={draft.patternType === opt.id}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  draft.patternType === opt.id
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{opt.title}</div>
                <div className="text-xs text-slate-500 mt-1 leading-relaxed">{opt.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Fine-grained Day/Night Cycle Table */}
        <div className="pt-6 border-t border-slate-200">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Grade do Ciclo ({draft.cycleLengthDays} dias) — Separação por Dia e Noite
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Personalize exatamente quem fica durante o Dia e à Noite em cada dia da semana, junto com os horários de entrega (manhã) e retirada (noite).
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Dia do Ciclo</th>
                  <th className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1">
                      <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                      Dia (Diurno)
                    </span>
                  </th>
                  <th className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1">
                      <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                      Noite (Pernoite)
                    </span>
                  </th>
                  <th className="py-2.5 px-3">Troca Manhã</th>
                  <th className="py-2.5 px-3">Troca Noite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {draft.weeklyRules.map((rule, idx) => {
                  const weekdayName = WEEKDAY_NAMES_PT[(anchorDow + idx) % 7];
                  const weekNum = Math.floor(idx / 7) + 1;
                  return (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {draft.cycleLengthDays === 14
                          ? `Sem ${weekNum} · ${weekdayName}`
                          : weekdayName}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateRule(idx, { dayParent: 'father' })}
                            className={`px-2.5 py-1 font-medium cursor-pointer ${
                              rule.dayParent === 'father'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Pai
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRule(idx, { dayParent: 'mother' })}
                            className={`px-2.5 py-1 font-medium cursor-pointer ${
                              rule.dayParent === 'mother'
                                ? 'bg-teal-600 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Mãe
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateRule(idx, { nightParent: 'father' })}
                            className={`px-2.5 py-1 font-medium cursor-pointer ${
                              rule.nightParent === 'father'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Pai
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRule(idx, { nightParent: 'mother' })}
                            className={`px-2.5 py-1 font-medium cursor-pointer ${
                              rule.nightParent === 'mother'
                                ? 'bg-teal-600 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Mãe
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <input
                          type="time"
                          aria-label={`Horário troca manhã dia ${idx + 1}`}
                          value={rule.morningTransitionTime}
                          onChange={(e) =>
                            updateRule(idx, { morningTransitionTime: e.target.value })
                          }
                          className="h-8 px-2 font-mono tabular-nums border border-slate-300 rounded-md"
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <input
                          type="time"
                          aria-label={`Horário troca noite dia ${idx + 1}`}
                          value={rule.eveningTransitionTime}
                          onChange={(e) =>
                            updateRule(idx, { eveningTransitionTime: e.target.value })
                          }
                          className="h-8 px-2 font-mono tabular-nums border border-slate-300 rounded-md"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </form>
  );
}
