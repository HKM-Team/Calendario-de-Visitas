import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildDayEditOverrides,
  buildDefaultSchedule,
  buildPresetWeeklyRules,
  buildShiftCycleOverride,
  buildSwapOverrides,
  calculateCustodyStats,
  classifyTimePeriod,
  getMonthDateKeys,
  resolveDayCustody,
  resolveDaysList,
} from './custodyEngine';
import type { DayOverride } from '../types/custody';

test('classifies 20:00 as Noite and 07:00 as Dia', () => {
  assert.equal(classifyTimePeriod('20:00', 7, 19), 'night');
  assert.equal(classifyTimePeriod('07:00', 7, 19), 'day');
  assert.equal(classifyTimePeriod('18:59', 7, 19), 'day');
  assert.equal(classifyTimePeriod('19:00', 7, 19), 'night');
  assert.equal(classifyTimePeriod('06:30', 7, 19), 'night');
});

test('user example: pick up Sunday night at 20:00 and drop off Monday morning at 07:00', () => {
  const schedule = buildDefaultSchedule('2026-12-06'); // Sunday
  // 2026-12-06 is Sunday (dayIndex 0 in alternating_weekends_plus): Dia mother, Noite father (20:00)
  // 2026-12-07 is Monday (dayIndex 1): morning father until 07:00, then mother
  const sunday = resolveDayCustody('2026-12-06', schedule, {});
  const monday = resolveDayCustody('2026-12-07', schedule, {});

  assert.equal(sunday.dayParent, 'mother');
  assert.equal(sunday.nightParent, 'father');
  assert.equal(sunday.fatherMinutes, 240); // 20:00 -> 24:00 = 4h
  assert.equal(sunday.motherMinutes, 1200); // 00:00 -> 20:00 = 20h
  assert.equal(sunday.handovers.length, 1);
  assert.equal(sunday.handovers[0].action, 'pickup');
  assert.equal(sunday.handovers[0].time, '20:00');
  assert.equal(sunday.handovers[0].period, 'night');

  assert.equal(monday.morningParent, 'father');
  assert.equal(monday.dayParent, 'mother');
  assert.equal(monday.nightParent, 'mother');
  assert.equal(monday.fatherMinutes, 420); // 00:00 -> 07:00 = 7h
  assert.equal(monday.motherMinutes, 1020); // 07:00 -> 24:00 = 17h
  assert.equal(monday.handovers.length, 1);
  assert.equal(monday.handovers[0].action, 'dropoff');
  assert.equal(monday.handovers[0].time, '07:00');
  assert.equal(monday.handovers[0].period, 'day');

  // Total overnight stay = 4h + 7h = 11h
  assert.equal((sunday.fatherMinutes + monday.fatherMinutes) / 60, 11);
});

test('custom overnight edit bridges Sunday 20:00 pickup to Monday 07:00 drop-off automatically', () => {
  const schedule = buildDefaultSchedule('2026-12-06');
  const overridesList = buildDayEditOverrides(
    {
      dateKey: '2026-12-20', // Sunday
      morningParent: 'mother',
      dayParent: 'mother',
      nightParent: 'father',
      morningTime: '07:00',
      eveningTime: '20:00',
      nextDayDropoffEnabled: true,
      nextDayDropoffTime: '07:00',
      note: 'Pego domingo 20h e deixo segunda 07h',
    },
    schedule,
    {},
  );

  assert.equal(overridesList.length, 2);
  const map: Record<string, DayOverride> = {};
  for (const ov of overridesList) map[ov.dateKey] = ov;

  const sun = resolveDayCustody('2026-12-20', schedule, map);
  const mon = resolveDayCustody('2026-12-21', schedule, map);

  assert.equal(sun.handovers[0].action, 'pickup');
  assert.equal(sun.handovers[0].time, '20:00');
  assert.equal(sun.handovers[0].period, 'night');

  assert.equal(mon.morningParent, 'father');
  assert.equal(mon.handovers[0].action, 'dropoff');
  assert.equal(mon.handovers[0].time, '07:00');
  assert.equal(mon.handovers[0].period, 'day');
  assert.equal(mon.fatherMinutes, 420);
});

test('shift_anchor propagates automatically to all subsequent days in the calendar', () => {
  const schedule = {
    ...buildDefaultSchedule('2026-12-06'),
    ...buildPresetWeeklyRules('alternating_weeks', '20:00', '07:00', 'father'),
    patternType: 'alternating_weeks' as const,
  };

  // Without shift: 2026-12-14 (day +8) is week 2 (mother)
  const before = resolveDayCustody('2026-12-14', schedule, {});
  assert.equal(before.dayParent, 'mother');

  // Shift cycle starting at 2026-12-14 so father takes over from that day onward
  const shiftOv = buildShiftCycleOverride('2026-12-14', 'father', 'father', schedule, {});
  const overrides: Record<string, DayOverride> = { [shiftOv.dateKey]: shiftOv };

  // Day before shift remains unaffected
  const priorDay = resolveDayCustody('2026-12-10', schedule, overrides);
  assert.equal(priorDay.dayParent, 'father');
  assert.equal(priorDay.isShiftedByAnchor, false);

  // Shift day and subsequent days automatically recalculate!
  const shiftedDay = resolveDayCustody('2026-12-14', schedule, overrides);
  const nextDay = resolveDayCustody(addDays('2026-12-14', 1), schedule, overrides);
  assert.equal(shiftedDay.dayParent, 'father');
  assert.equal(shiftedDay.isShiftedByAnchor, true);
  assert.equal(nextDay.dayParent, 'father');
  assert.equal(nextDay.isShiftedByAnchor, true);
});

test('swap overrides exchange custody between two days and preserve monthly total hours', () => {
  const schedule = buildDefaultSchedule('2026-12-06');
  const decKeys = getMonthDateKeys(2026, 11); // December 2026
  const baseStats = calculateCustodyStats(resolveDaysList(decKeys, schedule, {}));

  // Swap Saturday Dec 12 (father full day) with Saturday Dec 19 (mother full day)
  const [ovA, ovB] = buildSwapOverrides('2026-12-12', '2026-12-19', schedule, {});
  const map: Record<string, DayOverride> = {
    [ovA.dateKey]: ovA,
    [ovB.dateKey]: ovB,
  };

  const dec12 = resolveDayCustody('2026-12-12', schedule, map);
  const dec19 = resolveDayCustody('2026-12-19', schedule, map);
  assert.equal(dec12.dayParent, 'mother');
  assert.equal(dec19.dayParent, 'father');

  const swappedStats = calculateCustodyStats(resolveDaysList(decKeys, schedule, map));
  assert.equal(swappedStats.fatherMinutes, baseStats.fatherMinutes);
  assert.equal(swappedStats.motherMinutes, baseStats.motherMinutes);
  assert.equal(
    Math.round((swappedStats.fatherPercent + swappedStats.motherPercent) * 10) / 10,
    100,
  );
});

test('monthly coexistence statistics sum strictly to 100% and match exact total hours', () => {
  const schedule = buildDefaultSchedule('2026-12-06');
  const decKeys = getMonthDateKeys(2026, 11); // 31 days
  const days = resolveDaysList(decKeys, schedule, {});
  const stats = calculateCustodyStats(days);

  assert.equal(stats.totalDays, 31);
  assert.equal(stats.fatherMinutes + stats.motherMinutes, 31 * 1440);
  assert.equal(stats.fatherDayShifts + stats.motherDayShifts, 31);
  assert.equal(stats.fatherNights + stats.motherNights, 31);
  assert.equal(Math.round((stats.fatherPercent + stats.motherPercent) * 10) / 10, 100);
});
