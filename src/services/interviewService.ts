import { Interview, DepartmentItem, JobVacancy } from '../types';
import {
  PRESET_DEPARTMENTS_WITH_COLOR,
  PRESET_INTERVIEWERS,
  getDepartmentColor,
} from '../data/mockData';
import { cleanLegacyAutoScreeningNotes } from '../utils/screeningLinkUtils';
import { getAccessToken } from '../lib/googleAuth';
import {
  getSavedSpreadsheetId,
  upsertInterviewInSheet,
  deleteInterviewInSheet,
  clearAllInterviewsInSheet,
  saveDepartmentsToSheet,
  saveInterviewersToSheet,
  saveVacanciesToSheet,
} from './googleSheetsService';

const LOCAL_STORAGE_INTERVIEWS_KEY = 'interview_cal_interviews_cache';
const LOCAL_STORAGE_DEPTS_KEY = 'interview_cal_departments';
const LOCAL_STORAGE_INTERVIEWERS_KEY = 'interview_cal_interviewers';
const LOCAL_STORAGE_VACANCIES_KEY = 'interview_cal_vacancies';

export function getLocalCachedInterviews(): Interview[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_INTERVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      notes: cleanLegacyAutoScreeningNotes(item?.notes),
    }));
  } catch {
    return [];
  }
}

export function setLocalCachedInterviews(list: Interview[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_INTERVIEWS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function normalizeDepartments(rawList: any[]): DepartmentItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return PRESET_DEPARTMENTS_WITH_COLOR;
  }

  return rawList
    .map((item) => {
      if (typeof item === 'string') {
        return {
          name: item,
          color: getDepartmentColor(item),
        };
      }
      if (item && typeof item === 'object') {
        return {
          name: item.name || '',
          color: item.color || getDepartmentColor(item.name),
        };
      }
      return {
        name: String(item),
        color: '#2563EB',
      };
    })
    .filter((d) => Boolean(d.name.trim()));
}

export function getLocalCachedSettings(): {
  departments: DepartmentItem[];
  interviewers: string[];
} | null {
  try {
    const rawDepts = localStorage.getItem(LOCAL_STORAGE_DEPTS_KEY);
    const rawInterviews = localStorage.getItem(LOCAL_STORAGE_INTERVIEWERS_KEY);
    if (!rawDepts && !rawInterviews) return null;

    const parsedDepts = rawDepts ? JSON.parse(rawDepts) : PRESET_DEPARTMENTS_WITH_COLOR;
    const parsedInterviewers = rawInterviews ? JSON.parse(rawInterviews) : PRESET_INTERVIEWERS;

    return {
      departments: normalizeDepartments(parsedDepts),
      interviewers: Array.isArray(parsedInterviewers) ? parsedInterviewers : PRESET_INTERVIEWERS,
    };
  } catch {
    return null;
  }
}

export function setLocalCachedSettings(
  departments?: DepartmentItem[],
  interviewers?: string[]
) {
  try {
    if (departments) {
      localStorage.setItem(LOCAL_STORAGE_DEPTS_KEY, JSON.stringify(departments));
    }
    if (interviewers) {
      localStorage.setItem(LOCAL_STORAGE_INTERVIEWERS_KEY, JSON.stringify(interviewers));
    }
  } catch {
    // ignore
  }
}

export function getLocalCachedVacancies(): JobVacancy[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_VACANCIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function setLocalCachedVacancies(vacancies: JobVacancy[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_VACANCIES_KEY, JSON.stringify(vacancies));
  } catch {
    // ignore
  }
}

function getActiveSheetCreds(): { token: string; sheetId: string } | null {
  const token = getAccessToken();
  const sheetId = getSavedSpreadsheetId();
  if (!token || !sheetId) return null;
  return { token, sheetId };
}

export async function saveInterviewToCloud(interview: Interview): Promise<boolean> {
  const cleanInterview: Interview = {
    ...interview,
    notes: cleanLegacyAutoScreeningNotes(interview.notes),
    updatedAt: interview.updatedAt || new Date().toISOString(),
  };

  const current = getLocalCachedInterviews();
  const idx = current.findIndex((i) => i.id === cleanInterview.id);
  if (idx >= 0) {
    current[idx] = cleanInterview;
  } else {
    current.push(cleanInterview);
  }
  setLocalCachedInterviews(current);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await upsertInterviewInSheet(creds.token, creds.sheetId, cleanInterview);
  return true;
}

export async function deleteInterviewFromCloud(id: string): Promise<boolean> {
  const current = getLocalCachedInterviews().filter((i) => i.id !== id);
  setLocalCachedInterviews(current);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await deleteInterviewInSheet(creds.token, creds.sheetId, id);
  return true;
}

export async function clearAllInterviewsFromCloud(): Promise<boolean> {
  setLocalCachedInterviews([]);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await clearAllInterviewsInSheet(creds.token, creds.sheetId);
  return true;
}

export async function saveSettingsToCloud(
  departments: (DepartmentItem | string)[],
  interviewers: string[]
): Promise<boolean> {
  const cleanDepts = normalizeDepartments(departments);
  setLocalCachedSettings(cleanDepts, interviewers);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await Promise.all([
    saveDepartmentsToSheet(creds.token, creds.sheetId, cleanDepts),
    saveInterviewersToSheet(creds.token, creds.sheetId, interviewers),
  ]);
  return true;
}

export async function saveDepartmentsToCloud(
  departments: (DepartmentItem | string)[]
): Promise<boolean> {
  const cleanDepts = normalizeDepartments(departments);
  setLocalCachedSettings(cleanDepts, undefined);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await saveDepartmentsToSheet(creds.token, creds.sheetId, cleanDepts);
  return true;
}

export async function saveInterviewersToCloud(interviewers: string[]): Promise<boolean> {
  setLocalCachedSettings(undefined, interviewers);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await saveInterviewersToSheet(creds.token, creds.sheetId, interviewers);
  return true;
}

export async function saveVacanciesToCloud(vacancies: JobVacancy[]): Promise<boolean> {
  const cleanVacancies: JobVacancy[] = vacancies.map((v) => {
    const item: JobVacancy = {
      id: v.id,
      department: v.department || '',
      position: v.position || '',
      quota: Math.max(1, Number(v.quota) || 1),
      vacantSince: v.vacantSince || new Date().toISOString().split('T')[0],
      status: v.status || 'open',
      notes: v.notes || '',
      createdAt: v.createdAt || new Date().toISOString(),
      updatedAt: v.updatedAt || new Date().toISOString(),
    };
    if (v.closedAt) {
      item.closedAt = v.closedAt;
    }
    return item;
  });

  setLocalCachedVacancies(cleanVacancies);

  const creds = getActiveSheetCreds();
  if (!creds) return false;

  await saveVacanciesToSheet(creds.token, creds.sheetId, cleanVacancies);
  return true;
}
