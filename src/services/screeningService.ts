import {
  ApplicantScreening,
  ScreeningStatus,
  DepartmentForwardStatus,
} from '../types';
import { getAccessToken } from '../lib/googleAuth';
import {
  getSavedSpreadsheetId,
  upsertScreeningInSheet,
  deleteScreeningInSheet,
} from './googleSheetsService';

const LOCAL_STORAGE_SCREENINGS_KEY = 'interview_cal_screenings_cache';

function clampString(val: unknown, maxLen: number): string {
  const str = typeof val === 'string' ? val.trim() : String(val ?? '').trim();
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function normalizeSentToDept(val: unknown): DepartmentForwardStatus {
  if (val === 'sent') return 'sent';
  if (val === 'sent_not_interested') return 'sent_not_interested';
  return 'not_sent';
}

function sanitizeScreeningData(screening: ApplicantScreening): ApplicantScreening {
  const safeId = clampString(screening.id, 128).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeStatus: ScreeningStatus = screening.status === 'failed' ? 'failed' : 'passed';
  const safeSentToDept: DepartmentForwardStatus = normalizeSentToDept(screening.sentToDept);
  const todayStr = new Date().toISOString().split('T')[0];

  return {
    id: safeId || `scr-${Date.now()}`,
    candidateName: clampString(screening.candidateName, 200) || 'ไม่ระบุชื่อ',
    position: clampString(screening.position, 200) || 'ไม่ระบุตำแหน่ง',
    channel: clampString(screening.channel, 150),
    phone: clampString(screening.phone, 50),
    email: clampString(screening.email, 200),
    status: safeStatus,
    comment: clampString(screening.comment, 2000),
    screeningDate: clampString(screening.screeningDate, 20) || todayStr,
    sentToDept: safeSentToDept,
    recordedBy: clampString(screening.recordedBy, 150),
    interviewId: clampString(screening.interviewId, 128),
    createdAt: clampString(screening.createdAt, 50) || new Date().toISOString(),
    updatedAt: new Date().toISOString().slice(0, 50),
  };
}

function sortScreenings(list: ApplicantScreening[]): ApplicantScreening[] {
  return [...list].sort((a, b) => {
    const dateCompare = (b.screeningDate || '').localeCompare(a.screeningDate || '');
    if (dateCompare !== 0) return dateCompare;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function getLocalCachedScreenings(): ApplicantScreening[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SCREENINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sortScreenings(parsed) : [];
  } catch {
    return [];
  }
}

export function setLocalCachedScreenings(list: ApplicantScreening[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_SCREENINGS_KEY, JSON.stringify(sortScreenings(list)));
  } catch {
    // ignore storage quota errors
  }
}

export async function saveScreeningToCloud(
  screening: ApplicantScreening,
  _isEdit = false
): Promise<boolean> {
  const clean = sanitizeScreeningData(screening);
  const current = getLocalCachedScreenings();
  const idx = current.findIndex((item) => item.id === clean.id);
  if (idx >= 0) {
    current[idx] = clean;
  } else {
    current.unshift(clean);
  }
  setLocalCachedScreenings(sortScreenings(current));

  const token = getAccessToken();
  const sheetId = getSavedSpreadsheetId();
  if (!token || !sheetId) return false;

  await upsertScreeningInSheet(token, sheetId, clean);
  return true;
}

export async function deleteScreeningFromCloud(id: string): Promise<boolean> {
  const current = getLocalCachedScreenings().filter((item) => item.id !== id);
  setLocalCachedScreenings(current);

  const token = getAccessToken();
  const sheetId = getSavedSpreadsheetId();
  if (!token || !sheetId) return false;

  await deleteScreeningInSheet(token, sheetId, id);
  return true;
}
