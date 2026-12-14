import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  getDocFromServer,
  doc,
  query,
  limit,
  Firestore,
} from 'firebase/firestore';
import app, { auth } from '../lib/firebase';
import {
  Interview,
  ApplicantScreening,
  DepartmentItem,
  JobVacancy,
  InterviewFormat,
  InterviewStatus,
  ScreeningStatus,
  DepartmentForwardStatus,
} from '../types';
import { normalizeDepartments } from './interviewService';
import { cleanLegacyAutoScreeningNotes } from '../utils/screeningLinkUtils';
import { PRESET_DEPARTMENTS_WITH_COLOR, PRESET_INTERVIEWERS } from '../data/mockData';

export const LEGACY_FIRESTORE_DB_ID =
  'ai-studio-interviewcalenda-43394a9d-ae34-4d02-80d1-9125b548e8f0';

const LEGACY_BACKUP_STORAGE_KEY = 'hr_legacy_recovery_backup_v1';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

export interface HrDataset {
  interviews: Interview[];
  screenings: ApplicantScreening[];
  vacancies: JobVacancy[];
  departments: DepartmentItem[];
  interviewers: string[];
}

export interface LegacyRecoveryResult {
  ok: boolean;
  foundCount: number;
  errorType?: 'permission' | 'quota' | 'offline' | 'unknown';
  errorMessage?: string;
  data: HrDataset;
}

function logFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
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
  console.warn('Legacy Firestore Recovery:', JSON.stringify(errInfo));
  return errInfo;
}

function getLegacyDb(): Firestore {
  return getFirestore(app, LEGACY_FIRESTORE_DB_ID);
}

export function areDepartmentsDefaultPreset(depts: DepartmentItem[]): boolean {
  if (!Array.isArray(depts) || depts.length === 0) return true;
  if (depts.length !== PRESET_DEPARTMENTS_WITH_COLOR.length) return false;
  return PRESET_DEPARTMENTS_WITH_COLOR.every((preset, idx) => {
    const cur = depts[idx];
    return (
      cur &&
      cur.name.trim().toLowerCase() === preset.name.trim().toLowerCase() &&
      (cur.color || '').toUpperCase() === preset.color.toUpperCase()
    );
  });
}

export function areInterviewersDefaultPreset(list: string[]): boolean {
  if (!Array.isArray(list) || list.length === 0) return true;
  if (list.length !== PRESET_INTERVIEWERS.length) return false;
  return PRESET_INTERVIEWERS.every(
    (preset, idx) => (list[idx] || '').trim() === preset.trim()
  );
}

export function deriveSettingsFromInterviews(
  interviews: Interview[],
  currentDepts: DepartmentItem[],
  currentInterviewers: string[]
): { departments: DepartmentItem[]; interviewers: string[]; changed: boolean } {
  let changed = false;
  const deptMap = new Map<string, DepartmentItem>();
  for (const d of currentDepts) {
    const key = (d?.name || '').trim().toLowerCase();
    if (key) {
      deptMap.set(key, { name: d.name.trim(), color: d.color || '#2563EB' });
    }
  }

  const interviewerSet = new Set<string>(
    currentInterviewers.map((n) => (n || '').trim()).filter(Boolean)
  );

  for (const iv of interviews) {
    const deptName = (iv.department || '').trim();
    if (deptName) {
      const key = deptName.toLowerCase();
      const existing = deptMap.get(key);
      if (!existing) {
        deptMap.set(key, {
          name: deptName,
          color: iv.departmentColor || '#2563EB',
        });
        changed = true;
      } else if (iv.departmentColor && !existing.color) {
        deptMap.set(key, { ...existing, color: iv.departmentColor });
        changed = true;
      }
    }

    const ivNames =
      Array.isArray(iv.interviewerNames) && iv.interviewerNames.length > 0
        ? iv.interviewerNames
        : iv.interviewerName
          ? iv.interviewerName
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
    for (const name of ivNames) {
      const clean = name.trim();
      if (clean && !interviewerSet.has(clean)) {
        interviewerSet.add(clean);
        changed = true;
      }
    }
  }

  return {
    departments: Array.from(deptMap.values()),
    interviewers: Array.from(interviewerSet.values()),
    changed,
  };
}

export function saveLegacyBackupSnapshot(dataset: Partial<HrDataset>): void {
  try {
    const existing = loadLegacyBackupSnapshot();
    const merged = mergeHrDatasets(
      {
        interviews: dataset.interviews || [],
        screenings: dataset.screenings || [],
        vacancies: dataset.vacancies || [],
        departments: dataset.departments || [],
        interviewers: dataset.interviewers || [],
      },
      existing
    );
    if (
      merged.interviews.length > 0 ||
      merged.screenings.length > 0 ||
      merged.vacancies.length > 0 ||
      !areDepartmentsDefaultPreset(merged.departments) ||
      !areInterviewersDefaultPreset(merged.interviewers)
    ) {
      localStorage.setItem(LEGACY_BACKUP_STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // ignore storage errors
  }
}

export function saveExactSettingsToLegacyBackup(
  departments?: DepartmentItem[],
  interviewers?: string[]
): void {
  try {
    const existing = loadLegacyBackupSnapshot();
    const next: HrDataset = {
      ...existing,
      departments: departments ?? existing.departments,
      interviewers: interviewers ?? existing.interviewers,
    };
    localStorage.setItem(LEGACY_BACKUP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function removeIdsFromLegacyBackup(options: {
  interviewIds?: string[];
  clearAllInterviews?: boolean;
  screeningIds?: string[];
  vacancyIds?: string[];
}): void {
  try {
    const existing = loadLegacyBackupSnapshot();
    const intRemove = new Set(options.interviewIds || []);
    const scrRemove = new Set(options.screeningIds || []);
    const vacRemove = new Set(options.vacancyIds || []);

    const next: HrDataset = {
      ...existing,
      interviews: options.clearAllInterviews
        ? []
        : existing.interviews.filter((i) => !intRemove.has(i.id)),
      screenings: existing.screenings.filter((s) => !scrRemove.has(s.id)),
      vacancies: existing.vacancies.filter((v) => !vacRemove.has(v.id)),
    };

    localStorage.setItem(LEGACY_BACKUP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function loadLegacyBackupSnapshot(): HrDataset {
  try {
    const raw = localStorage.getItem(LEGACY_BACKUP_STORAGE_KEY);
    if (!raw) {
      return {
        interviews: [],
        screenings: [],
        vacancies: [],
        departments: [],
        interviewers: [],
      };
    }
    const parsed = JSON.parse(raw);
    return {
      interviews: Array.isArray(parsed?.interviews) ? parsed.interviews : [],
      screenings: Array.isArray(parsed?.screenings) ? parsed.screenings : [],
      vacancies: Array.isArray(parsed?.vacancies) ? parsed.vacancies : [],
      departments: Array.isArray(parsed?.departments)
        ? normalizeDepartments(parsed.departments)
        : [],
      interviewers: Array.isArray(parsed?.interviewers) ? parsed.interviewers : [],
    };
  } catch {
    return {
      interviews: [],
      screenings: [],
      vacancies: [],
      departments: [],
      interviewers: [],
    };
  }
}

function normalizeInterviewDoc(id: string, data: Record<string, any>): Interview {
  const validStatuses: InterviewStatus[] = [
    'pending',
    'passed',
    'failed',
    'comparing',
    'cancelled',
    'blacklist',
  ];
  const formatVal: InterviewFormat = data.format === 'onsite' ? 'onsite' : 'online';
  const statusVal: InterviewStatus = validStatuses.includes(data.status)
    ? data.status
    : 'pending';

  const interviewerNames: string[] = Array.isArray(data.interviewerNames)
    ? data.interviewerNames.map(String).filter(Boolean)
    : typeof data.interviewerName === 'string' && data.interviewerName.trim()
      ? data.interviewerName
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : [];

  return {
    id,
    candidateName: String(data.candidateName || ''),
    interviewerName:
      typeof data.interviewerName === 'string' && data.interviewerName.trim()
        ? data.interviewerName
        : interviewerNames.join(', '),
    interviewerNames,
    position: String(data.position || ''),
    department: String(data.department || ''),
    departmentColor: data.departmentColor ? String(data.departmentColor) : undefined,
    date: String(data.date || ''),
    startTime: String(data.startTime || ''),
    endTime: String(data.endTime || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    format: formatVal,
    locationOrLink: String(data.locationOrLink || ''),
    status: statusVal,
    score:
      data.score !== undefined && data.score !== null && !isNaN(Number(data.score))
        ? Number(data.score)
        : undefined,
    notes: cleanLegacyAutoScreeningNotes(
      typeof data.notes === 'string'
        ? data.notes
        : typeof data.evaluationNotes === 'string'
          ? data.evaluationNotes
          : ''
    ),
    screeningId: data.screeningId ? String(data.screeningId) : undefined,
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || data.createdAt || new Date().toISOString()),
  };
}

function normalizeScreeningDoc(id: string, data: Record<string, any>): ApplicantScreening {
  const statusVal: ScreeningStatus = data.status === 'failed' ? 'failed' : 'passed';
  const sentVal: DepartmentForwardStatus =
    data.sentToDept === 'sent'
      ? 'sent'
      : data.sentToDept === 'sent_not_interested'
        ? 'sent_not_interested'
        : 'not_sent';

  return {
    id: String(data.id || id),
    candidateName: String(data.candidateName || ''),
    position: String(data.position || ''),
    channel: String(data.channel || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    status: statusVal,
    comment: String(data.comment || ''),
    screeningDate: String(data.screeningDate || ''),
    sentToDept: sentVal,
    recordedBy: String(data.recordedBy || ''),
    interviewId: data.interviewId ? String(data.interviewId) : '',
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || data.createdAt || new Date().toISOString()),
  };
}

function normalizeVacancyDoc(id: string, data: Record<string, any>): JobVacancy {
  const statusVal: JobVacancy['status'] =
    data.status === 'filled' ? 'filled' : data.status === 'cancelled' ? 'cancelled' : 'open';
  const item: JobVacancy = {
    id,
    department: String(data.department || ''),
    position: String(data.position || ''),
    quota: Math.max(1, Number(data.quota) || 1),
    vacantSince: String(data.vacantSince || new Date().toISOString().split('T')[0]),
    status: statusVal,
    notes: String(data.notes || ''),
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || data.createdAt || new Date().toISOString()),
  };
  if (data.closedAt) {
    item.closedAt = String(data.closedAt);
  }
  return item;
}

export function mergeHrDatasets(primary: HrDataset, secondary: HrDataset): HrDataset {
  const interviewMap = new Map<string, Interview>();
  for (const item of secondary.interviews) {
    if (item?.id) interviewMap.set(item.id, item);
  }
  for (const item of primary.interviews) {
    if (!item?.id) continue;
    const existing = interviewMap.get(item.id);
    if (!existing || (item.updatedAt || '') >= (existing.updatedAt || '')) {
      interviewMap.set(item.id, item);
    }
  }

  const screeningMap = new Map<string, ApplicantScreening>();
  for (const item of secondary.screenings) {
    if (item?.id) screeningMap.set(item.id, item);
  }
  for (const item of primary.screenings) {
    if (!item?.id) continue;
    const existing = screeningMap.get(item.id);
    if (!existing || (item.updatedAt || '') >= (existing.updatedAt || '')) {
      screeningMap.set(item.id, item);
    }
  }

  const vacancyMap = new Map<string, JobVacancy>();
  for (const item of secondary.vacancies) {
    if (item?.id) vacancyMap.set(item.id, item);
  }
  for (const item of primary.vacancies) {
    if (!item?.id) continue;
    const existing = vacancyMap.get(item.id);
    if (!existing || (item.updatedAt || '') >= (existing.updatedAt || '')) {
      vacancyMap.set(item.id, item);
    }
  }

  // Smart department merge: never overwrite custom departments with default presets
  const primaryDepts = primary.departments || [];
  const secondaryDepts = secondary.departments || [];
  const primaryDeptsIsCustom =
    primaryDepts.length > 0 && !areDepartmentsDefaultPreset(primaryDepts);
  const secondaryDeptsIsCustom =
    secondaryDepts.length > 0 && !areDepartmentsDefaultPreset(secondaryDepts);

  let mergedDepts: DepartmentItem[];
  if (primaryDeptsIsCustom && !secondaryDeptsIsCustom) {
    mergedDepts = primaryDepts;
  } else if (secondaryDeptsIsCustom && !primaryDeptsIsCustom) {
    mergedDepts = secondaryDepts;
  } else {
    const deptMap = new Map<string, DepartmentItem>();
    for (const d of [...secondaryDepts, ...primaryDepts]) {
      const key = (d?.name || '').trim().toLowerCase();
      if (!key) continue;
      deptMap.set(key, { name: d.name.trim(), color: d.color || '#2563EB' });
    }
    mergedDepts =
      deptMap.size > 0 ? Array.from(deptMap.values()) : PRESET_DEPARTMENTS_WITH_COLOR;
  }

  // Smart interviewer merge: never overwrite custom interviewers with default presets
  const primaryIv = primary.interviewers || [];
  const secondaryIv = secondary.interviewers || [];
  const primaryIvIsCustom = primaryIv.length > 0 && !areInterviewersDefaultPreset(primaryIv);
  const secondaryIvIsCustom =
    secondaryIv.length > 0 && !areInterviewersDefaultPreset(secondaryIv);

  let mergedInterviewers: string[];
  if (primaryIvIsCustom && !secondaryIvIsCustom) {
    mergedInterviewers = primaryIv;
  } else if (secondaryIvIsCustom && !primaryIvIsCustom) {
    mergedInterviewers = secondaryIv;
  } else {
    const interviewerSet = new Set<string>();
    for (const name of [...secondaryIv, ...primaryIv]) {
      const clean = (name || '').trim();
      if (clean) interviewerSet.add(clean);
    }
    mergedInterviewers =
      interviewerSet.size > 0 ? Array.from(interviewerSet.values()) : PRESET_INTERVIEWERS;
  }

  const mergedInterviews = Array.from(interviewMap.values()).sort((a, b) => {
    const d = (a.date || '').localeCompare(b.date || '');
    if (d !== 0) return d;
    return (a.startTime || '').localeCompare(b.startTime || '');
  });

  const mergedScreenings = Array.from(screeningMap.values()).sort((a, b) => {
    const d = (b.screeningDate || '').localeCompare(a.screeningDate || '');
    if (d !== 0) return d;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  return {
    interviews: mergedInterviews,
    screenings: mergedScreenings,
    vacancies: Array.from(vacancyMap.values()),
    departments: mergedDepts,
    interviewers: mergedInterviewers,
  };
}

export async function recoverLegacyFirestoreData(): Promise<LegacyRecoveryResult> {
  const emptyData: HrDataset = {
    interviews: [],
    screenings: [],
    vacancies: [],
    departments: [],
    interviewers: [],
  };

  let db: Firestore;
  try {
    db = getLegacyDb();
  } catch (err) {
    return {
      ok: false,
      foundCount: 0,
      errorType: 'unknown',
      errorMessage: err instanceof Error ? err.message : String(err),
      data: emptyData,
    };
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      return {
        ok: false,
        foundCount: 0,
        errorType: 'offline',
        errorMessage: 'ไม่สามารถเชื่อมต่อฐานข้อมูลเดิม (Firestore) ได้ในขณะนี้',
        data: emptyData,
      };
    }
  }

  const interviews: Interview[] = [];
  const screenings: ApplicantScreening[] = [];
  const vacancies: JobVacancy[] = [];
  let departments: DepartmentItem[] = [];
  let interviewers: string[] = [];

  let lastErrType: LegacyRecoveryResult['errorType'] | undefined;
  let lastErrMsg: string | undefined;

  const classifyErr = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes('permission') || lower.includes('insufficient')) {
      lastErrType = 'permission';
      lastErrMsg =
        'ฐานข้อมูลเดิม (Firestore) ปฏิเสธสิทธิ์การเข้าถึง หรือยังไม่ได้เปิดสิทธิ์อ่านข้อมูลเดิม';
    } else if (lower.includes('quota') || lower.includes('resource-exhausted')) {
      lastErrType = 'quota';
      lastErrMsg = 'ฐานข้อมูลเดิม (Firestore) ใช้งานเกินโควต้าฟรีประจำวันแล้ว';
    } else if (lower.includes('offline') || lower.includes('unavailable')) {
      lastErrType = 'offline';
      lastErrMsg = 'ไม่สามารถเชื่อมต่อฐานข้อมูลเดิม (Firestore) ได้';
    } else {
      lastErrType = 'unknown';
      lastErrMsg = msg;
    }
  };

  try {
    const snap = await getDocs(query(collection(db, 'interviews'), limit(1000)));
    snap.forEach((docSnap) => {
      interviews.push(normalizeInterviewDoc(docSnap.id, docSnap.data()));
    });
  } catch (err) {
    logFirestoreErrorInfo(err, OperationType.LIST, 'interviews');
    classifyErr(err);
  }

  try {
    const snap = await getDocs(query(collection(db, 'screenings'), limit(1000)));
    snap.forEach((docSnap) => {
      screenings.push(normalizeScreeningDoc(docSnap.id, docSnap.data()));
    });
  } catch (err) {
    logFirestoreErrorInfo(err, OperationType.LIST, 'screenings');
    classifyErr(err);
  }

  try {
    const snap = await getDocs(query(collection(db, 'vacancies'), limit(1000)));
    snap.forEach((docSnap) => {
      vacancies.push(normalizeVacancyDoc(docSnap.id, docSnap.data()));
    });
  } catch (err) {
    logFirestoreErrorInfo(err, OperationType.LIST, 'vacancies');
    classifyErr(err);
  }

  try {
    const settingsColSnap = await getDocs(query(collection(db, 'settings'), limit(20)));
    settingsColSnap.forEach((docSnap) => {
      const sData = docSnap.data();
      if (Array.isArray(sData.departments) && sData.departments.length > 0) {
        const normalized = normalizeDepartments(sData.departments);
        if (departments.length === 0 || !areDepartmentsDefaultPreset(normalized)) {
          departments = normalized;
        }
      }
      if (Array.isArray(sData.interviewers) && sData.interviewers.length > 0) {
        const list = sData.interviewers.map(String).filter(Boolean);
        if (interviewers.length === 0 || !areInterviewersDefaultPreset(list)) {
          interviewers = list;
        }
      }
      if (Array.isArray(sData.vacancies)) {
        for (const v of sData.vacancies) {
          if (v && typeof v === 'object' && v.id) {
            vacancies.push(normalizeVacancyDoc(String(v.id), v));
          }
        }
      }
    });
  } catch (err) {
    logFirestoreErrorInfo(err, OperationType.LIST, 'settings');
    classifyErr(err);
  }

  if (departments.length === 0 && interviewers.length === 0) {
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'general'));
      if (settingsSnap.exists()) {
        const sData = settingsSnap.data();
        if (Array.isArray(sData.departments)) {
          departments = normalizeDepartments(sData.departments);
        }
        if (Array.isArray(sData.interviewers)) {
          interviewers = sData.interviewers.map(String).filter(Boolean);
        }
      }
    } catch (err) {
      logFirestoreErrorInfo(err, OperationType.GET, 'settings/general');
      classifyErr(err);
    }
  }

  const hasCustomDepts = departments.length > 0 && !areDepartmentsDefaultPreset(departments);
  const hasCustomInterviewers =
    interviewers.length > 0 && !areInterviewersDefaultPreset(interviewers);

  const foundCount =
    interviews.length +
    screenings.length +
    vacancies.length +
    (hasCustomDepts ? departments.length : 0) +
    (hasCustomInterviewers ? interviewers.length : 0);

  const resultData: HrDataset = {
    interviews,
    screenings,
    vacancies,
    departments,
    interviewers,
  };

  if (foundCount > 0 || departments.length > 0 || interviewers.length > 0) {
    saveLegacyBackupSnapshot(resultData);
  }

  return {
    ok: foundCount > 0 || !lastErrType,
    foundCount,
    errorType: foundCount > 0 ? undefined : lastErrType,
    errorMessage: foundCount > 0 ? undefined : lastErrMsg,
    data: resultData,
  };
}
