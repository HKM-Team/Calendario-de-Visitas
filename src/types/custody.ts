export type ParentRole = 'father' | 'mother';
export type TimePeriod = 'day' | 'night';
export type HandoverAction = 'pickup' | 'dropoff';
export type PatternType =
  | 'weekly_custom'
  | 'alternating_weeks'
  | 'two_two_three'
  | 'alternating_weekends_plus';
export type OverrideMode = 'custom_day' | 'shift_anchor' | 'swap';

export interface CustodySegment {
  /** Minutes from midnight (0..1440) */
  startMin: number;
  /** Minutes from midnight (0..1440) */
  endMin: number;
  parent: ParentRole;
}

export interface HandoverEvent {
  /** HH:MM format */
  time: string;
  /** Classified into Dia (diurno) or Noite (noturno) */
  period: TimePeriod;
  /** pickup = pegar ela | dropoff = deixar ela */
  action: HandoverAction;
  /** Which parent is performing the pickup/dropoff (typically father/mother perspective) */
  parent: ParentRole;
  note: string;
}

export interface WeeklyDayRule {
  /** 0..6 (Sun..Sat) or 0..13 for 14-day cycles */
  dayIndex: number;
  /** Who has custody during the daytime window */
  dayParent: ParentRole;
  /** Who has custody during the evening/overnight window */
  nightParent: ParentRole;
  /** Time when daytime transition occurs if morning parent != dayParent (HH:MM) */
  morningTransitionTime: string;
  /** Time when evening transition occurs if dayParent != nightParent (HH:MM) */
  eveningTransitionTime: string;
}

export interface CustodySchedule {
  daughterName: string;
  fatherLabel: string;
  motherLabel: string;
  patternType: PatternType;
  /** YYYY-MM-DD */
  anchorDate: string;
  anchorParent: ParentRole;
  cycleLengthDays: 7 | 14;
  defaultPickupTime: string;
  defaultDropoffTime: string;
  dayStartHour: number;
  nightStartHour: number;
  weeklyRules: WeeklyDayRule[];
  updatedBy?: string;
}

export interface DayOverride {
  dateKey: string;
  mode: OverrideMode;
  segments: CustodySegment[];
  handovers: HandoverEvent[];
  shiftDeltaDays: number;
  swapTargetDate: string;
  note: string;
  updatedBy?: string;
}

export interface ResolvedDay {
  dateKey: string;
  dayOfWeek: number;
  segments: CustodySegment[];
  handovers: HandoverEvent[];
  dayParent: ParentRole;
  nightParent: ParentRole;
  morningParent: ParentRole;
  fatherMinutes: number;
  motherMinutes: number;
  isOverride: boolean;
  overrideMode: OverrideMode | null;
  isShiftedByAnchor: boolean;
  swapTargetDate: string;
  note: string;
}

export interface CustodyStats {
  totalDays: number;
  fatherMinutes: number;
  motherMinutes: number;
  fatherHours: number;
  motherHours: number;
  fatherDaysEquivalent: number;
  motherDaysEquivalent: number;
  fatherPercent: number;
  motherPercent: number;
  fatherDayShifts: number;
  motherDayShifts: number;
  fatherNights: number;
  motherNights: number;
  totalHandovers: number;
  pickupCount: number;
  dropoffCount: number;
  overrideCount: number;
}
