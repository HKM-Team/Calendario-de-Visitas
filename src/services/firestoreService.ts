import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { CustodySchedule, DayOverride } from '../types/custody';
import { isValidDateKey, isValidTime, normalizeSegments } from '../utils/custodyEngine';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function sanitizeScheduleForFirestore(schedule: CustodySchedule, uid: string) {
  const safeAnchor = isValidDateKey(schedule.anchorDate) ? schedule.anchorDate : '2026-12-06';
  const safePickup = isValidTime(schedule.defaultPickupTime) ? schedule.defaultPickupTime : '20:00';
  const safeDropoff = isValidTime(schedule.defaultDropoffTime) ? schedule.defaultDropoffTime : '07:00';
  const safeDayStart = Math.max(4, Math.min(11, Math.round(schedule.dayStartHour || 7)));
  const safeNightStart = Math.max(16, Math.min(22, Math.round(schedule.nightStartHour || 19)));
  const cycleLengthDays: 7 | 14 = schedule.cycleLengthDays === 7 ? 7 : 14;
  const rules = schedule.weeklyRules.slice(0, cycleLengthDays).map((r, idx) => ({
    dayIndex: idx,
    dayParent: r.dayParent === 'father' ? 'father' : 'mother',
    nightParent: r.nightParent === 'father' ? 'father' : 'mother',
    morningTransitionTime: isValidTime(r.morningTransitionTime)
      ? r.morningTransitionTime
      : safeDropoff,
    eveningTransitionTime: isValidTime(r.eveningTransitionTime)
      ? r.eveningTransitionTime
      : safePickup,
  }));

  return {
    daughterName: (schedule.daughterName.trim() || 'Minha Filha').slice(0, 80),
    fatherLabel: (schedule.fatherLabel.trim() || 'Hindley (Pai)').slice(0, 40),
    motherLabel: (schedule.motherLabel.trim() || 'Laine (Mãe)').slice(0, 40),
    patternType: schedule.patternType,
    anchorDate: safeAnchor,
    anchorParent: schedule.anchorParent === 'mother' ? 'mother' : 'father',
    cycleLengthDays,
    defaultPickupTime: safePickup,
    defaultDropoffTime: safeDropoff,
    dayStartHour: safeDayStart,
    nightStartHour: safeNightStart,
    weeklyRules: rules,
    updatedBy: uid.slice(0, 128),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeOverrideForFirestore(override: DayOverride, uid: string) {
  if (!isValidDateKey(override.dateKey)) {
    throw new Error(`Data inválida para salvar alteração: ${override.dateKey}`);
  }
  const normalizedSegments = normalizeSegments(override.segments).slice(0, 6);
  const safeHandovers = override.handovers.slice(0, 4).map((h) => ({
    time: isValidTime(h.time) ? h.time : '07:00',
    period: h.period === 'night' ? 'night' : 'day',
    action: h.action === 'pickup' ? 'pickup' : 'dropoff',
    parent: h.parent === 'mother' ? 'mother' : 'father',
    note: (h.note || '').trim().slice(0, 120),
  }));
  const clampedShift = Math.max(-14, Math.min(14, Math.trunc(override.shiftDeltaDays || 0)));
  const safeSwapTarget = isValidDateKey(override.swapTargetDate) ? override.swapTargetDate : '';

  return {
    dateKey: override.dateKey,
    mode: override.mode,
    segments: normalizedSegments,
    handovers: safeHandovers,
    shiftDeltaDays: clampedShift,
    swapTargetDate: safeSwapTarget,
    note: (override.note || '').trim().slice(0, 240),
    updatedBy: uid.slice(0, 128),
    updatedAt: serverTimestamp(),
  };
}

export function subscribeToSchedule(
  onData: (schedule: CustodySchedule | null) => void,
  onError: (errInfo: FirestoreErrorInfo) => void,
): Unsubscribe {
  if (!auth.currentUser) {
    return () => {};
  }
  const path = 'schedules/main';
  return onSnapshot(
    doc(db, 'schedules', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        daughterName: String(data.daughterName || 'Minha Filha'),
        fatherLabel: String(data.fatherLabel || 'Hindley (Pai)'),
        motherLabel: String(data.motherLabel || 'Laine (Mãe)'),
        patternType: data.patternType || 'alternating_weekends_plus',
        anchorDate: String(data.anchorDate || '2026-12-06'),
        anchorParent: data.anchorParent === 'mother' ? 'mother' : 'father',
        cycleLengthDays: data.cycleLengthDays === 7 ? 7 : 14,
        defaultPickupTime: String(data.defaultPickupTime || '20:00'),
        defaultDropoffTime: String(data.defaultDropoffTime || '07:00'),
        dayStartHour: Number(data.dayStartHour ?? 7),
        nightStartHour: Number(data.nightStartHour ?? 19),
        weeklyRules: Array.isArray(data.weeklyRules) ? data.weeklyRules : [],
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      });
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError(info);
    },
  );
}

export function subscribeToOverrides(
  onData: (overrides: Record<string, DayOverride>) => void,
  onError: (errInfo: FirestoreErrorInfo) => void,
): Unsubscribe {
  if (!auth.currentUser) {
    return () => {};
  }
  const path = 'overrides';
  const q = query(collection(db, 'overrides'), limit(400));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, DayOverride> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const dateKey = String(data.dateKey || docSnap.id);
        if (!isValidDateKey(dateKey)) return;
        map[dateKey] = {
          dateKey,
          mode:
            data.mode === 'shift_anchor' || data.mode === 'swap' ? data.mode : 'custom_day',
          segments: Array.isArray(data.segments) ? data.segments : [],
          handovers: Array.isArray(data.handovers) ? data.handovers : [],
          shiftDeltaDays: Number(data.shiftDeltaDays ?? 0),
          swapTargetDate: String(data.swapTargetDate || ''),
          note: String(data.note || ''),
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        };
      });
      onData(map);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError(info);
    },
  );
}

export async function saveScheduleToFirestore(schedule: CustodySchedule): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado.');
  }
  const path = 'schedules/main';
  try {
    const payload = sanitizeScheduleForFirestore(schedule, uid);
    await setDoc(doc(db, 'schedules', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOverridesToFirestore(overrides: DayOverride[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado.');
  }
  if (!overrides.length) return;
  const path = `overrides/${overrides.map((o) => o.dateKey).join(',')}`;
  try {
    const batch = writeBatch(db);
    for (const ov of overrides) {
      const payload = sanitizeOverrideForFirestore(ov, uid);
      batch.set(doc(db, 'overrides', ov.dateKey), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOverrideFromFirestore(dateKey: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado.');
  }
  if (!isValidDateKey(dateKey)) return;
  const path = `overrides/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'overrides', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
