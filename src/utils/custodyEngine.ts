import type {
  CustodySchedule,
  CustodySegment,
  CustodyStats,
  DayOverride,
  HandoverEvent,
  ParentRole,
  PatternType,
  ResolvedDay,
  TimePeriod,
  WeeklyDayRule,
} from '../types/custody';

export const MINUTES_PER_DAY = 1440;

const DATE_KEY_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function isValidDateKey(val: string): boolean {
  return DATE_KEY_REGEX.test(val);
}

export function isValidTime(val: string): boolean {
  return TIME_REGEX.test(val);
}

export function parseTimeToMinutes(time: string): number {
  if (!isValidTime(time)) return 0;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(MINUTES_PER_DAY - 1, Math.round(minutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function classifyTimePeriod(
  time: string,
  dayStartHour = 7,
  nightStartHour = 19,
): TimePeriod {
  const mins = parseTimeToMinutes(time);
  const dayStart = dayStartHour * 60;
  const nightStart = nightStartHour * 60;
  return mins >= dayStart && mins < nightStart ? 'day' : 'night';
}

export function formatDateKey(year: number, month1Based: number, day: number): string {
  return `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  return formatDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split('-').map(Number);
  return { year, month, day };
}

export function toUtcDayNumber(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function fromUtcDayNumber(dayNum: number): string {
  const d = new Date(dayNum * 86_400_000);
  return formatDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(dateKey: string, delta: number): string {
  return fromUtcDayNumber(toUtcDayNumber(dateKey) + delta);
}

export function diffDays(fromDateKey: string, toDateKey: string): number {
  return toUtcDayNumber(toDateKey) - toUtcDayNumber(fromDateKey);
}

export function getDayOfWeek(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getMonthDateKeys(year: number, month0Based: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, month0Based + 1, 0)).getUTCDate();
  const keys: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    keys.push(formatDateKey(year, month0Based + 1, d));
  }
  return keys;
}

export function getCalendarGridDateKeys(year: number, month0Based: number): string[] {
  const firstOfMonth = formatDateKey(year, month0Based + 1, 1);
  const firstDow = getDayOfWeek(firstOfMonth);
  const daysInMonth = new Date(Date.UTC(year, month0Based + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;
  const startKey = addDays(firstOfMonth, -firstDow);
  const grid: string[] = [];
  for (let i = 0; i < totalCells; i++) {
    grid.push(addDays(startKey, i));
  }
  return grid;
}

export function normalizeSegments(
  segments: CustodySegment[],
  fallbackParent: ParentRole = 'mother',
): CustodySegment[] {
  if (!segments.length) {
    return [{ startMin: 0, endMin: MINUTES_PER_DAY, parent: fallbackParent }];
  }

  const sorted = [...segments]
    .map((seg) => ({
      startMin: Math.max(0, Math.min(MINUTES_PER_DAY, Math.round(seg.startMin))),
      endMin: Math.max(0, Math.min(MINUTES_PER_DAY, Math.round(seg.endMin))),
      parent: seg.parent,
    }))
    .filter((seg) => seg.endMin > seg.startMin)
    .sort((a, b) => a.startMin - b.startMin);

  if (!sorted.length) {
    return [{ startMin: 0, endMin: MINUTES_PER_DAY, parent: fallbackParent }];
  }

  const filled: CustodySegment[] = [];
  let cursor = 0;

  for (const seg of sorted) {
    if (seg.startMin > cursor) {
      filled.push({
        startMin: cursor,
        endMin: seg.startMin,
        parent: filled.length ? filled[filled.length - 1].parent : seg.parent,
      });
    }
    const start = Math.max(cursor, seg.startMin);
    if (seg.endMin > start) {
      filled.push({ startMin: start, endMin: seg.endMin, parent: seg.parent });
      cursor = seg.endMin;
    }
  }

  if (cursor < MINUTES_PER_DAY) {
    filled.push({
      startMin: cursor,
      endMin: MINUTES_PER_DAY,
      parent: filled[filled.length - 1].parent,
    });
  }

  // Merge adjacent segments with identical parent
  const merged: CustodySegment[] = [];
  for (const seg of filled) {
    const prev = merged[merged.length - 1];
    if (prev && prev.parent === seg.parent) {
      prev.endMin = seg.endMin;
    } else {
      merged.push({ ...seg });
    }
  }

  return merged;
}

export function getDominantParentInWindow(
  segments: CustodySegment[],
  windowStart: number,
  windowEnd: number,
): ParentRole {
  let fatherMins = 0;
  let motherMins = 0;
  for (const seg of segments) {
    const overlap = Math.max(0, Math.min(seg.endMin, windowEnd) - Math.max(seg.startMin, windowStart));
    if (seg.parent === 'father') fatherMins += overlap;
    else motherMins += overlap;
  }
  return fatherMins >= motherMins ? 'father' : 'mother';
}

export function deriveHandoversFromSegments(
  segments: CustodySegment[],
  dayStartHour = 7,
  nightStartHour = 19,
): HandoverEvent[] {
  const normalized = normalizeSegments(segments);
  const events: HandoverEvent[] = [];
  for (let i = 1; i < normalized.length; i++) {
    const prev = normalized[i - 1];
    const curr = normalized[i];
    if (prev.parent === curr.parent) continue;
    const time = minutesToTime(curr.startMin);
    const period = classifyTimePeriod(time, dayStartHour, nightStartHour);
    const action = curr.parent === 'father' ? 'pickup' : 'dropoff';
    events.push({
      time,
      period,
      action,
      parent: 'father',
      note: '',
    });
  }
  return events;
}

export function buildPresetWeeklyRules(
  patternType: PatternType,
  defaultPickupTime = '20:00',
  defaultDropoffTime = '07:00',
  anchorParent: ParentRole = 'father',
): { cycleLengthDays: 7 | 14; weeklyRules: WeeklyDayRule[] } {
  const other: ParentRole = anchorParent === 'father' ? 'mother' : 'father';

  const makeRule = (
    dayIndex: number,
    dayParent: ParentRole,
    nightParent: ParentRole,
  ): WeeklyDayRule => ({
    dayIndex,
    dayParent,
    nightParent,
    morningTransitionTime: defaultDropoffTime,
    eveningTransitionTime: defaultPickupTime,
  });

  if (patternType === 'alternating_weeks') {
    // 14-day cycle: 7 days with anchorParent, 7 days with other
    const rules: WeeklyDayRule[] = [];
    for (let i = 0; i < 14; i++) {
      const isFirstHalf = i < 7;
      // Transition happens Sunday evening at defaultPickupTime (day 6 night -> switches)
      if (i === 6) {
        rules.push(makeRule(i, anchorParent, other));
      } else if (i === 13) {
        rules.push(makeRule(i, other, anchorParent));
      } else {
        const owner = isFirstHalf ? anchorParent : other;
        rules.push(makeRule(i, owner, owner));
      }
    }
    return { cycleLengthDays: 14, weeklyRules: rules };
  }

  if (patternType === 'two_two_three') {
    // Classic 2-2-3 14-day balanced cycle (50/50)
    // Days 0-1: A, Days 2-3: B, Days 4-6: A, Days 7-8: B, Days 9-10: A, Days 11-13: B
    const patternOwners: ParentRole[] = [
      anchorParent, anchorParent,
      other, other,
      anchorParent, anchorParent, anchorParent,
      other, other,
      anchorParent, anchorParent,
      other, other, other,
    ];
    const rules = patternOwners.map((owner, idx) => {
      const nextOwner = patternOwners[(idx + 1) % 14];
      return makeRule(idx, owner, owner !== nextOwner ? nextOwner : owner);
    });
    return { cycleLengthDays: 14, weeklyRules: rules };
  }

  if (patternType === 'weekly_custom') {
    // 7-day weekly routine (Sun=0 .. Sat=6)
    // Example built around user's prompt: Sunday night 20:00 -> Monday 07:00, Wednesday night -> Thursday 07:00, plus Saturday
    const rules: WeeklyDayRule[] = [
      makeRule(0, other, anchorParent), // Domingo: Dia mãe, Noite pai (pega 20h)
      makeRule(1, other, other),        // Segunda: deixa 07h, Dia e Noite mãe
      makeRule(2, other, other),        // Terça: mãe
      makeRule(3, other, anchorParent), // Quarta: Dia mãe, Noite pai (pega 20h)
      makeRule(4, other, other),        // Quinta: deixa 07h, Dia e Noite mãe
      makeRule(5, other, anchorParent), // Sexta: pega 20h
      makeRule(6, anchorParent, other), // Sábado: Dia pai, Noite mãe
    ];
    return { cycleLengthDays: 7, weeklyRules: rules };
  }

  // Default: 'alternating_weekends_plus' (14-day cycle starting on Sunday)
  // Week 1 (0..6): Sun night -> Mon 07:00 (user's exact example!), Wed night -> Thu 07:00, Fri night -> Sun night
  // Week 2 (7..13): Mon 07:00 dropoff, Wed night -> Thu 07:00, Sun night -> Mon 07:00
  const rules: WeeklyDayRule[] = [
    // Semana 1 (Dom=0..Sáb=6)
    makeRule(0, other, anchorParent),        // Dom 1: Dia mãe, pega Noite 20:00
    makeRule(1, other, other),               // Seg 1: deixa Dia 07:00, restante mãe
    makeRule(2, other, other),               // Ter 1: mãe
    makeRule(3, other, anchorParent),        // Qua 1: pega Noite 20:00
    makeRule(4, other, other),               // Qui 1: deixa Dia 07:00, restante mãe
    makeRule(5, other, anchorParent),        // Sex 1: pega Noite 20:00 (fim de semana comigo)
    makeRule(6, anchorParent, anchorParent), // Sáb 1: Dia e Noite comigo
    // Semana 2 (Dom=7..Sáb=13)
    makeRule(7, anchorParent, anchorParent), // Dom 2: Dia e Noite comigo (deixa Seg 07:00)
    makeRule(8, other, other),               // Seg 2: deixa Dia 07:00, restante mãe
    makeRule(9, other, other),               // Ter 2: mãe
    makeRule(10, other, anchorParent),       // Qua 2: pega Noite 20:00
    makeRule(11, other, other),              // Qui 2: deixa Dia 07:00, restante mãe
    makeRule(12, other, other),              // Sex 2: mãe
    makeRule(13, other, other),              // Sáb 2: mãe
  ];
  return { cycleLengthDays: 14, weeklyRules: rules };
}

export function buildDefaultSchedule(anchorDate = '2026-12-06'): CustodySchedule {
  // 2026-12-06 is a Sunday
  const { cycleLengthDays, weeklyRules } = buildPresetWeeklyRules(
    'alternating_weekends_plus',
    '20:00',
    '07:00',
    'father',
  );
  return {
    daughterName: 'Minha Filha',
    fatherLabel: 'Hindley (Pai)',
    motherLabel: 'Laine (Mãe)',
    patternType: 'alternating_weekends_plus',
    anchorDate,
    anchorParent: 'father',
    cycleLengthDays,
    defaultPickupTime: '20:00',
    defaultDropoffTime: '07:00',
    dayStartHour: 7,
    nightStartHour: 19,
    weeklyRules,
  };
}

function positiveMod(n: number, mod: number): number {
  return ((n % mod) + mod) % mod;
}

function getAccumulatedShiftDelta(
  dateKey: string,
  overrides: Record<string, DayOverride>,
): { totalShift: number; shiftedByAnchor: boolean } {
  let totalShift = 0;
  let shiftedByAnchor = false;
  for (const ov of Object.values(overrides)) {
    if (ov.mode === 'shift_anchor' && ov.dateKey <= dateKey) {
      totalShift += ov.shiftDeltaDays;
      if (ov.shiftDeltaDays !== 0) {
        shiftedByAnchor = true;
      }
    }
  }
  return { totalShift, shiftedByAnchor };
}

function resolveBaseSegmentsForDate(
  dateKey: string,
  schedule: CustodySchedule,
  shiftDelta: number,
): { segments: CustodySegment[]; handovers: HandoverEvent[] } {
  const cycleLen = schedule.weeklyRules.length || schedule.cycleLengthDays || 7;
  const rawOffset = diffDays(schedule.anchorDate, dateKey) + shiftDelta;
  const idx = positiveMod(rawOffset, cycleLen);
  const prevIdx = positiveMod(rawOffset - 1, cycleLen);

  const rule = schedule.weeklyRules[idx];
  const prevRule = schedule.weeklyRules[prevIdx];

  const morningParent = prevRule ? prevRule.nightParent : rule.dayParent;
  const dayParent = rule.dayParent;
  const nightParent = rule.nightParent;

  const morningMin = parseTimeToMinutes(
    isValidTime(rule.morningTransitionTime)
      ? rule.morningTransitionTime
      : schedule.defaultDropoffTime,
  );
  const eveningMin = parseTimeToMinutes(
    isValidTime(rule.eveningTransitionTime)
      ? rule.eveningTransitionTime
      : schedule.defaultPickupTime,
  );

  const safeMorning = Math.max(60, Math.min(12 * 60, morningMin));
  const safeEvening = Math.max(safeMorning + 60, Math.min(MINUTES_PER_DAY - 30, eveningMin));

  const rawSegments: CustodySegment[] = [
    { startMin: 0, endMin: safeMorning, parent: morningParent },
    { startMin: safeMorning, endMin: safeEvening, parent: dayParent },
    { startMin: safeEvening, endMin: MINUTES_PER_DAY, parent: nightParent },
  ];

  const segments = normalizeSegments(rawSegments, dayParent);
  const handovers = deriveHandoversFromSegments(
    segments,
    schedule.dayStartHour,
    schedule.nightStartHour,
  );
  return { segments, handovers };
}

export function resolveDayCustody(
  dateKey: string,
  schedule: CustodySchedule,
  overrides: Record<string, DayOverride>,
): ResolvedDay {
  const { totalShift, shiftedByAnchor } = getAccumulatedShiftDelta(dateKey, overrides);
  const base = resolveBaseSegmentsForDate(dateKey, schedule, totalShift);
  const override = overrides[dateKey];

  let segments = base.segments;
  let handovers = base.handovers;
  let isOverride = false;
  let overrideMode: ResolvedDay['overrideMode'] = null;
  let swapTargetDate = '';
  let note = '';

  if (override) {
    isOverride = true;
    overrideMode = override.mode;
    swapTargetDate = override.swapTargetDate || '';
    note = override.note || '';

    // For shift_anchor, if the user didn't customize segments beyond shifting, base already reflects totalShift;
    // if they also supplied explicit segments (e.g. custom handover hour), honor them!
    if (override.mode === 'custom_day' || override.mode === 'swap') {
      segments = normalizeSegments(override.segments, schedule.anchorParent);
      handovers =
        override.handovers && override.handovers.length > 0
          ? override.handovers
          : deriveHandoversFromSegments(segments, schedule.dayStartHour, schedule.nightStartHour);
    } else if (override.mode === 'shift_anchor') {
      // shift_anchor uses the newly shifted base schedule unless explicit custom handovers were entered
      if (override.segments && override.segments.length > 0) {
        segments = normalizeSegments(override.segments, schedule.anchorParent);
        handovers =
          override.handovers && override.handovers.length > 0
            ? override.handovers
            : deriveHandoversFromSegments(segments, schedule.dayStartHour, schedule.nightStartHour);
      }
    }
  }

  let fatherMinutes = 0;
  let motherMinutes = 0;
  for (const seg of segments) {
    const dur = seg.endMin - seg.startMin;
    if (seg.parent === 'father') fatherMinutes += dur;
    else motherMinutes += dur;
  }

  const dayStartMin = schedule.dayStartHour * 60;
  const nightStartMin = schedule.nightStartHour * 60;

  return {
    dateKey,
    dayOfWeek: getDayOfWeek(dateKey),
    segments,
    handovers,
    morningParent: segments[0]?.parent ?? 'mother',
    dayParent: getDominantParentInWindow(segments, dayStartMin, nightStartMin),
    nightParent: getDominantParentInWindow(segments, nightStartMin, MINUTES_PER_DAY),
    fatherMinutes,
    motherMinutes,
    isOverride,
    overrideMode,
    isShiftedByAnchor: shiftedByAnchor,
    swapTargetDate,
    note,
  };
}

export function resolveDaysList(
  dateKeys: string[],
  schedule: CustodySchedule,
  overrides: Record<string, DayOverride>,
): ResolvedDay[] {
  return dateKeys.map((dk) => resolveDayCustody(dk, schedule, overrides));
}

export function calculateCustodyStats(days: ResolvedDay[]): CustodyStats {
  let fatherMinutes = 0;
  let motherMinutes = 0;
  let fatherDayShifts = 0;
  let motherDayShifts = 0;
  let fatherNights = 0;
  let motherNights = 0;
  let totalHandovers = 0;
  let pickupCount = 0;
  let dropoffCount = 0;
  let overrideCount = 0;

  for (const d of days) {
    fatherMinutes += d.fatherMinutes;
    motherMinutes += d.motherMinutes;
    if (d.dayParent === 'father') fatherDayShifts++;
    else motherDayShifts++;
    if (d.nightParent === 'father') fatherNights++;
    else motherNights++;
    totalHandovers += d.handovers.length;
    for (const h of d.handovers) {
      if (h.action === 'pickup') pickupCount++;
      else dropoffCount++;
    }
    if (d.isOverride) overrideCount++;
  }

  const totalMinutes = fatherMinutes + motherMinutes;
  const fatherPercent =
    totalMinutes > 0 ? Math.round((fatherMinutes / totalMinutes) * 1000) / 10 : 0;
  const motherPercent =
    totalMinutes > 0 ? Math.round((100 - fatherPercent) * 10) / 10 : 0;

  return {
    totalDays: days.length,
    fatherMinutes,
    motherMinutes,
    fatherHours: Math.round((fatherMinutes / 60) * 10) / 10,
    motherHours: Math.round((motherMinutes / 60) * 10) / 10,
    fatherDaysEquivalent: Math.round((fatherMinutes / MINUTES_PER_DAY) * 10) / 10,
    motherDaysEquivalent: Math.round((motherMinutes / MINUTES_PER_DAY) * 10) / 10,
    fatherPercent,
    motherPercent,
    fatherDayShifts,
    motherDayShifts,
    fatherNights,
    motherNights,
    totalHandovers,
    pickupCount,
    dropoffCount,
    overrideCount,
  };
}

export interface CustomDayEditInput {
  dateKey: string;
  dayParent: ParentRole;
  nightParent: ParentRole;
  morningParent: ParentRole;
  morningTime: string;
  eveningTime: string;
  /** Optional explicit overnight bridge: drop-off on the next day morning */
  nextDayDropoffEnabled: boolean;
  nextDayDropoffTime: string;
  note: string;
}

/**
 * Builds one or two DayOverride documents when editing a specific day with Dia/Noite & exact hours.
 * If overnight pickup is set (e.g. Sunday Night 20:00 -> Monday Day 07:00), automatically updates
 * Monday's morning segment (00:00..07:00) and drop-off handover so continuity is 100% accurate.
 */
export function buildDayEditOverrides(
  input: CustomDayEditInput,
  schedule: CustodySchedule,
  existingOverrides: Record<string, DayOverride>,
): DayOverride[] {
  const mMin = Math.max(60, Math.min(12 * 60, parseTimeToMinutes(input.morningTime)));
  const eMin = Math.max(mMin + 60, Math.min(MINUTES_PER_DAY - 15, parseTimeToMinutes(input.eveningTime)));

  const rawSegments: CustodySegment[] = [
    { startMin: 0, endMin: mMin, parent: input.morningParent },
    { startMin: mMin, endMin: eMin, parent: input.dayParent },
    { startMin: eMin, endMin: MINUTES_PER_DAY, parent: input.nightParent },
  ];

  const segments = normalizeSegments(rawSegments, input.dayParent);
  const handovers = deriveHandoversFromSegments(
    segments,
    schedule.dayStartHour,
    schedule.nightStartHour,
  );

  const primaryOverride: DayOverride = {
    dateKey: input.dateKey,
    mode: 'custom_day',
    segments,
    handovers,
    shiftDeltaDays: 0,
    swapTargetDate: '',
    note: input.note.trim().slice(0, 240),
  };

  const results: DayOverride[] = [primaryOverride];

  if (input.nextDayDropoffEnabled && isValidTime(input.nextDayDropoffTime)) {
    const nextDateKey = addDays(input.dateKey, 1);
    const nextResolved = resolveDayCustody(nextDateKey, schedule, existingOverrides);
    const dropMin = Math.max(
      30,
      Math.min(18 * 60, parseTimeToMinutes(input.nextDayDropoffTime)),
    );
    const afterDropParent: ParentRole = input.nightParent === 'father' ? 'mother' : 'father';

    // Keep the rest of the next day intact after dropMin, or switch to afterDropParent during day
    const nextDayEveningMin = schedule.nightStartHour * 60;
    const nextRawSegments: CustodySegment[] = [
      { startMin: 0, endMin: dropMin, parent: input.nightParent },
      { startMin: dropMin, endMin: nextDayEveningMin, parent: afterDropParent },
      { startMin: nextDayEveningMin, endMin: MINUTES_PER_DAY, parent: nextResolved.nightParent },
    ];
    const nextSegments = normalizeSegments(nextRawSegments, afterDropParent);
    const nextHandovers = deriveHandoversFromSegments(
      nextSegments,
      schedule.dayStartHour,
      schedule.nightStartHour,
    );

    results.push({
      dateKey: nextDateKey,
      mode: 'custom_day',
      segments: nextSegments,
      handovers: nextHandovers,
      shiftDeltaDays: 0,
      swapTargetDate: '',
      note: nextResolved.note || `Continuidade de pernoite (${input.dateKey})`,
    });
  }

  return results;
}

/**
 * Computes a shift_anchor override so that modifying `dateKey` to `desiredDayParent`
 * automatically recalculates and shifts all subsequent days in the recurring cycle.
 */
export function buildShiftCycleOverride(
  dateKey: string,
  desiredDayParent: ParentRole,
  desiredNightParent: ParentRole,
  schedule: CustodySchedule,
  existingOverrides: Record<string, DayOverride>,
  note = '',
): DayOverride {
  const cycleLen = schedule.weeklyRules.length || schedule.cycleLengthDays || 7;
  // Exclude any existing shift_anchor on the exact same dateKey when searching for delta
  const otherOverrides: Record<string, DayOverride> = {};
  for (const [k, v] of Object.entries(existingOverrides)) {
    if (k !== dateKey) otherOverrides[k] = v;
  }
  const { totalShift: priorShift } = getAccumulatedShiftDelta(dateKey, otherOverrides);

  // Search for the smallest non-zero delta in [-cycleLen/2 .. +cycleLen/2] whose base rule matches desiredDayParent & desiredNightParent (or at least desiredDayParent)
  let bestDelta = 1;
  let foundExact = false;
  let foundDayMatch = false;

  const candidates: number[] = [];
  for (let d = 1; d < cycleLen; d++) {
    candidates.push(d);
    candidates.push(-d);
  }

  for (const delta of candidates) {
    const rawOffset = diffDays(schedule.anchorDate, dateKey) + priorShift + delta;
    const rule = schedule.weeklyRules[positiveMod(rawOffset, cycleLen)];
    if (!rule) continue;
    if (rule.dayParent === desiredDayParent && rule.nightParent === desiredNightParent) {
      bestDelta = delta;
      foundExact = true;
      break;
    }
    if (!foundDayMatch && rule.dayParent === desiredDayParent) {
      bestDelta = delta;
      foundDayMatch = true;
    }
  }

  // Clamp shiftDeltaDays to [-14, 14] to respect Firestore rules
  const clampedDelta = Math.max(-14, Math.min(14, foundExact || foundDayMatch ? bestDelta : 1));
  const newBase = resolveBaseSegmentsForDate(dateKey, schedule, priorShift + clampedDelta);

  return {
    dateKey,
    mode: 'shift_anchor',
    segments: newBase.segments,
    handovers: newBase.handovers,
    shiftDeltaDays: clampedDelta,
    swapTargetDate: '',
    note: note.trim().slice(0, 240) || `Ciclo recalculado a partir de ${dateKey}`,
  };
}

/**
 * Swaps full day custody (segments & handovers) between dateKeyA and dateKeyB,
 * automatically rebalancing coexistence totals.
 */
export function buildSwapOverrides(
  dateKeyA: string,
  dateKeyB: string,
  schedule: CustodySchedule,
  existingOverrides: Record<string, DayOverride>,
  note = '',
): [DayOverride, DayOverride] {
  const dayA = resolveDayCustody(dateKeyA, schedule, existingOverrides);
  const dayB = resolveDayCustody(dateKeyB, schedule, existingOverrides);

  const overrideA: DayOverride = {
    dateKey: dateKeyA,
    mode: 'swap',
    segments: normalizeSegments(dayB.segments),
    handovers: dayB.handovers.map((h) => ({ ...h })),
    shiftDeltaDays: 0,
    swapTargetDate: dateKeyB,
    note: note.trim().slice(0, 240) || `Troca compensatória com ${dateKeyB}`,
  };

  const overrideB: DayOverride = {
    dateKey: dateKeyB,
    mode: 'swap',
    segments: normalizeSegments(dayA.segments),
    handovers: dayA.handovers.map((h) => ({ ...h })),
    shiftDeltaDays: 0,
    swapTargetDate: dateKeyA,
    note: note.trim().slice(0, 240) || `Troca compensatória com ${dateKeyA}`,
  };

  return [overrideA, overrideB];
}

export const WEEKDAY_NAMES_PT = [
  'Dom',
  'Seg',
  'Ter',
  'Qua',
  'Qui',
  'Sex',
  'Sáb',
];

export const WEEKDAY_FULL_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatDatePtBR(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const { year, month, day } = parseDateKey(dateKey);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatDateShortPtBR(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const { month, day } = parseDateKey(dateKey);
  const dow = WEEKDAY_NAMES_PT[getDayOfWeek(dateKey)];
  return `${dow}, ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}
