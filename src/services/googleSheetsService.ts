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
import { cleanLegacyAutoScreeningNotes } from '../utils/screeningLinkUtils';
import { getDepartmentColor } from '../data/mockData';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const STORAGE_SHEET_ID_KEY = 'hr_google_sheet_id';
const STORAGE_SHEET_TITLE_KEY = 'hr_google_sheet_title';

export const TAB_INTERVIEWS = 'Interviews';
export const TAB_SCREENINGS = 'Screenings';
export const TAB_VACANCIES = 'Vacancies';
export const TAB_DEPARTMENTS = 'Departments';
export const TAB_INTERVIEWERS = 'Interviewers';

const INTERVIEW_HEADERS = [
  'id',
  'candidateName',
  'position',
  'department',
  'departmentColor',
  'date',
  'startTime',
  'endTime',
  'interviewerNames',
  'phone',
  'email',
  'format',
  'locationOrLink',
  'status',
  'score',
  'notes',
  'screeningId',
  'createdAt',
  'updatedAt',
];

const SCREENING_HEADERS = [
  'id',
  'candidateName',
  'position',
  'channel',
  'phone',
  'email',
  'status',
  'comment',
  'screeningDate',
  'sentToDept',
  'recordedBy',
  'interviewId',
  'createdAt',
  'updatedAt',
];

const VACANCY_HEADERS = [
  'id',
  'department',
  'position',
  'quota',
  'status',
  'vacantSince',
  'closedAt',
  'notes',
  'createdAt',
  'updatedAt',
];

const DEPARTMENT_HEADERS = ['name', 'color'];
const INTERVIEWER_HEADERS = ['name'];

export class SheetsAuthExpiredError extends Error {
  constructor(message = 'Google session expired. Please sign in again.') {
    super(message);
    this.name = 'SheetsAuthExpiredError';
  }
}

export class SheetsQuotaExceededError extends Error {
  constructor(message = 'Google Sheets API rate limit exceeded. Please wait ~1 minute.') {
    super(message);
    this.name = 'SheetsQuotaExceededError';
  }
}

let quotaCooldownUntil = 0;

export function isSheetsQuotaCoolingDown(): boolean {
  return Date.now() < quotaCooldownUntil;
}

export function getQuotaCooldownSecondsLeft(): number {
  const diff = quotaCooldownUntil - Date.now();
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export interface SpreadsheetSheetInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SpreadsheetSheetInfo[];
}

export interface LoadedSheetData {
  metadata: SpreadsheetMetadata;
  interviews: Interview[];
  screenings: ApplicantScreening[];
  vacancies: JobVacancy[];
  departments: DepartmentItem[];
  interviewers: string[];
}

export function getSavedSpreadsheetId(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlSheetId = params.get('sheetId')?.trim();
    if (urlSheetId && /^[a-zA-Z0-9_-]{10,}$/.test(urlSheetId)) {
      localStorage.setItem(STORAGE_SHEET_ID_KEY, urlSheetId);
      return urlSheetId;
    }
    return localStorage.getItem(STORAGE_SHEET_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedSpreadsheetInfo(id: string, title?: string): void {
  try {
    if (id) {
      localStorage.setItem(STORAGE_SHEET_ID_KEY, id);
    } else {
      localStorage.removeItem(STORAGE_SHEET_ID_KEY);
    }
    if (title !== undefined) {
      if (title) {
        localStorage.setItem(STORAGE_SHEET_TITLE_KEY, title);
      } else {
        localStorage.removeItem(STORAGE_SHEET_TITLE_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getSavedSpreadsheetTitle(): string {
  try {
    return localStorage.getItem(STORAGE_SHEET_TITLE_KEY) || '';
  } catch {
    return '';
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

async function sheetsFetch<T>(
  accessToken: string,
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new SheetsAuthExpiredError();
  }

  if (!res.ok) {
    let errMsg = `Google Sheets API error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        errMsg = errBody.error.message;
      }
    } catch {
      // ignore json parse error
    }
    if (res.status === 429 || errMsg.toLowerCase().includes('quota exceeded')) {
      quotaCooldownUntil = Date.now() + 65000;
      throw new SheetsQuotaExceededError(errMsg);
    }
    throw new Error(errMsg);
  }

  return res.json() as Promise<T>;
}

const verifiedMetadataCache = new Map<string, SpreadsheetMetadata>();

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`
  );

  const meta: SpreadsheetMetadata = {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'HR Google Sheet',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || '',
    })),
  };
  verifiedMetadataCache.set(meta.spreadsheetId, meta);
  return meta;
}

const REQUIRED_TABS: { title: string; headers: string[] }[] = [
  { title: TAB_INTERVIEWS, headers: INTERVIEW_HEADERS },
  { title: TAB_SCREENINGS, headers: SCREENING_HEADERS },
  { title: TAB_VACANCIES, headers: VACANCY_HEADERS },
  { title: TAB_DEPARTMENTS, headers: DEPARTMENT_HEADERS },
  { title: TAB_INTERVIEWERS, headers: INTERVIEWER_HEADERS },
];

export async function createNewHrSpreadsheet(
  accessToken: string,
  title = 'HR Interview Scheduler & Screening Data'
): Promise<SpreadsheetMetadata> {
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>(accessToken, SHEETS_API_BASE, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: REQUIRED_TABS.map((tab) => ({
        properties: {
          title: tab.title,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  const metadata: SpreadsheetMetadata = {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheets: (created.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || '',
    })),
  };

  // Write header rows in one batchUpdate
  await sheetsFetch(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(metadata.spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: REQUIRED_TABS.map((tab) => ({
          range: `${tab.title}!A1`,
          values: [tab.headers],
        })),
      }),
    }
  );

  // Format header rows cleanly (bold + light background)
  const formatRequests = metadata.sheets.map((s) => ({
    repeatCell: {
      range: {
        sheetId: s.sheetId,
        startRowIndex: 0,
        endRowIndex: 1,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.93, green: 0.95, blue: 0.99 },
          textFormat: { bold: true },
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat)',
    },
  }));

  if (formatRequests.length > 0) {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(metadata.spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({ requests: formatRequests }),
      }
    );
  }

  return metadata;
}

export async function ensureHrTabsExist(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const cached = verifiedMetadataCache.get(spreadsheetId);
  if (cached) {
    const cachedTitles = new Set(cached.sheets.map((s) => s.title));
    if (REQUIRED_TABS.every((t) => cachedTitles.has(t.title))) {
      return cached;
    }
  }

  let metadata = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(metadata.sheets.map((s) => s.title));
  const missingTabs = REQUIRED_TABS.filter((t) => !existingTitles.has(t.title));

  if (missingTabs.length > 0) {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((tab) => ({
            addSheet: {
              properties: {
                title: tab.title,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );

    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: missingTabs.map((tab) => ({
            range: `${tab.title}!A1`,
            values: [tab.headers],
          })),
        }),
      }
    );

    metadata = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  }

  verifiedMetadataCache.set(spreadsheetId, metadata);
  return metadata;
}

function interviewToRow(interview: Interview): string[] {
  const interviewerList =
    Array.isArray(interview.interviewerNames) && interview.interviewerNames.length > 0
      ? interview.interviewerNames
      : interview.interviewerName
        ? interview.interviewerName
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

  return [
    interview.id || '',
    interview.candidateName || '',
    interview.position || '',
    interview.department || '',
    interview.departmentColor || '',
    interview.date || '',
    interview.startTime || '',
    interview.endTime || '',
    interviewerList.join(' | '),
    interview.phone || '',
    interview.email || '',
    interview.format || 'online',
    interview.locationOrLink || '',
    interview.status || 'pending',
    interview.score !== undefined && interview.score !== null && !isNaN(Number(interview.score))
      ? String(interview.score)
      : '',
    cleanLegacyAutoScreeningNotes(interview.notes),
    interview.screeningId || '',
    interview.createdAt || new Date().toISOString(),
    interview.updatedAt || new Date().toISOString(),
  ];
}

function rowToInterview(row: string[]): Interview | null {
  const id = (row[0] || '').trim();
  if (!id) return null;

  const rawInterviewers = (row[8] || '').trim();
  let interviewerNames: string[] = [];
  if (rawInterviewers.startsWith('[')) {
    try {
      const parsed = JSON.parse(rawInterviewers);
      if (Array.isArray(parsed)) interviewerNames = parsed.map(String);
    } catch {
      // fallback below
    }
  }
  if (interviewerNames.length === 0 && rawInterviewers) {
    interviewerNames = rawInterviewers
      .split(/[|,]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const rawScore = (row[14] || '').trim();
  const parsedScore = rawScore !== '' && !isNaN(Number(rawScore)) ? Number(rawScore) : undefined;

  const formatVal: InterviewFormat = row[11] === 'onsite' ? 'onsite' : 'online';
  const validStatuses: InterviewStatus[] = [
    'pending',
    'passed',
    'failed',
    'comparing',
    'cancelled',
    'blacklist',
  ];
  const statusVal: InterviewStatus = validStatuses.includes(row[13] as InterviewStatus)
    ? (row[13] as InterviewStatus)
    : 'pending';

  return {
    id,
    candidateName: row[1] || '',
    position: row[2] || '',
    department: row[3] || '',
    departmentColor: row[4] || '',
    date: row[5] || '',
    startTime: row[6] || '',
    endTime: row[7] || '',
    interviewerName: interviewerNames.join(', '),
    interviewerNames,
    phone: row[9] || '',
    email: row[10] || '',
    format: formatVal,
    locationOrLink: row[12] || '',
    status: statusVal,
    score: parsedScore,
    notes: cleanLegacyAutoScreeningNotes(row[15] || ''),
    screeningId: row[16] || '',
    createdAt: row[17] || new Date().toISOString(),
    updatedAt: row[18] || new Date().toISOString(),
  };
}

function screeningToRow(screening: ApplicantScreening): string[] {
  const safeSent: DepartmentForwardStatus =
    screening.sentToDept === 'sent'
      ? 'sent'
      : screening.sentToDept === 'sent_not_interested'
        ? 'sent_not_interested'
        : 'not_sent';

  return [
    screening.id || '',
    screening.candidateName || '',
    screening.position || '',
    screening.channel || '',
    screening.phone || '',
    screening.email || '',
    screening.status === 'failed' ? 'failed' : 'passed',
    screening.comment || '',
    screening.screeningDate || new Date().toISOString().split('T')[0],
    safeSent,
    screening.recordedBy || '',
    screening.interviewId || '',
    screening.createdAt || new Date().toISOString(),
    screening.updatedAt || new Date().toISOString(),
  ];
}

function rowToScreening(row: string[]): ApplicantScreening | null {
  const id = (row[0] || '').trim();
  if (!id) return null;

  const statusVal: ScreeningStatus = row[6] === 'failed' ? 'failed' : 'passed';
  const sentVal: DepartmentForwardStatus =
    row[9] === 'sent'
      ? 'sent'
      : row[9] === 'sent_not_interested'
        ? 'sent_not_interested'
        : 'not_sent';

  return {
    id,
    candidateName: row[1] || '',
    position: row[2] || '',
    channel: row[3] || '',
    phone: row[4] || '',
    email: row[5] || '',
    status: statusVal,
    comment: row[7] || '',
    screeningDate: row[8] || '',
    sentToDept: sentVal,
    recordedBy: row[10] || '',
    interviewId: row[11] || '',
    createdAt: row[12] || new Date().toISOString(),
    updatedAt: row[13] || new Date().toISOString(),
  };
}

function vacancyToRow(v: JobVacancy): string[] {
  return [
    v.id || '',
    v.department || '',
    v.position || '',
    String(Math.max(1, Number(v.quota) || 1)),
    v.status || 'open',
    v.vacantSince || new Date().toISOString().split('T')[0],
    v.closedAt || '',
    v.notes || '',
    v.createdAt || new Date().toISOString(),
    v.updatedAt || new Date().toISOString(),
  ];
}

function rowToVacancy(row: string[]): JobVacancy | null {
  const id = (row[0] || '').trim();
  if (!id) return null;
  const statusVal: JobVacancy['status'] =
    row[4] === 'filled' ? 'filled' : row[4] === 'cancelled' ? 'cancelled' : 'open';
  const item: JobVacancy = {
    id,
    department: row[1] || '',
    position: row[2] || '',
    quota: Math.max(1, Number(row[3]) || 1),
    status: statusVal,
    vacantSince: row[5] || '',
    notes: row[7] || '',
    createdAt: row[8] || new Date().toISOString(),
    updatedAt: row[9] || new Date().toISOString(),
  };
  if (row[6]) item.closedAt = row[6];
  return item;
}

export async function loadAllDataFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<LoadedSheetData> {
  const metadata = await ensureHrTabsExist(accessToken, spreadsheetId);

  const ranges = [
    `${TAB_INTERVIEWS}!A2:S`,
    `${TAB_SCREENINGS}!A2:N`,
    `${TAB_VACANCIES}!A2:J`,
    `${TAB_DEPARTMENTS}!A2:B`,
    `${TAB_INTERVIEWERS}!A2:A`,
  ];

  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const data = await sheetsFetch<{
    valueRanges?: { values?: string[][] }[];
  }>(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`
  );

  const vr = data.valueRanges || [];
  const interviewRows = vr[0]?.values || [];
  const screeningRows = vr[1]?.values || [];
  const vacancyRows = vr[2]?.values || [];
  const deptRows = vr[3]?.values || [];
  const interviewerRows = vr[4]?.values || [];

  const interviews = interviewRows
    .map(rowToInterview)
    .filter((item): item is Interview => item !== null)
    .sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });

  const screenings = screeningRows
    .map(rowToScreening)
    .filter((item): item is ApplicantScreening => item !== null)
    .sort((a, b) => {
      const dateCmp = (b.screeningDate || '').localeCompare(a.screeningDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const vacancies = vacancyRows
    .map(rowToVacancy)
    .filter((item): item is JobVacancy => item !== null);

  const departments: DepartmentItem[] = deptRows
    .map((r) => ({
      name: (r[0] || '').trim(),
      color: (r[1] || '').trim() || getDepartmentColor((r[0] || '').trim()),
    }))
    .filter((d) => Boolean(d.name));

  const interviewers: string[] = interviewerRows
    .map((r) => (r[0] || '').trim())
    .filter(Boolean);

  return {
    metadata,
    interviews,
    screenings,
    vacancies,
    departments,
    interviewers,
  };
}

async function findRowNumberById(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  id: string
): Promise<number | null> {
  const data = await sheetsFetch<{ values?: string[][] }>(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A:A`
    )}`
  );
  const rows = data.values || [];
  for (let i = 1; i < rows.length; i++) {
    if ((rows[i]?.[0] || '').trim() === id) {
      return i + 1; // 1-indexed sheet row
    }
  }
  return null;
}

async function upsertRowById(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  lastCol: string,
  id: string,
  rowValues: string[]
): Promise<void> {
  const rowNumber = await findRowNumberById(accessToken, spreadsheetId, tabName, id);
  if (rowNumber !== null) {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${tabName}!A${rowNumber}:${lastCol}${rowNumber}`
      )}?valueInputOption=RAW`,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [rowValues] }),
      }
    );
  } else {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${tabName}!A:${lastCol}`
      )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        body: JSON.stringify({ values: [rowValues] }),
      }
    );
  }
}

async function deleteRowById(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  id: string
): Promise<void> {
  const cachedMeta = verifiedMetadataCache.get(spreadsheetId);
  const [rowNumber, metadata] = await Promise.all([
    findRowNumberById(accessToken, spreadsheetId, tabName, id),
    cachedMeta
      ? Promise.resolve(cachedMeta)
      : getSpreadsheetMetadata(accessToken, spreadsheetId),
  ]);

  if (rowNumber === null) return;
  const sheet = metadata.sheets.find((s) => s.title === tabName);
  if (!sheet) return;

  await sheetsFetch(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: sheet.sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}

export async function upsertInterviewInSheet(
  accessToken: string,
  spreadsheetId: string,
  interview: Interview
): Promise<void> {
  await upsertRowById(
    accessToken,
    spreadsheetId,
    TAB_INTERVIEWS,
    'S',
    interview.id,
    interviewToRow(interview)
  );
}

export async function deleteInterviewInSheet(
  accessToken: string,
  spreadsheetId: string,
  id: string
): Promise<void> {
  await deleteRowById(accessToken, spreadsheetId, TAB_INTERVIEWS, id);
}

export async function clearAllInterviewsInSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<void> {
  await sheetsFetch(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${TAB_INTERVIEWS}!A2:S`
    )}:clear`,
    { method: 'POST' }
  );
}

export async function upsertScreeningInSheet(
  accessToken: string,
  spreadsheetId: string,
  screening: ApplicantScreening
): Promise<void> {
  await upsertRowById(
    accessToken,
    spreadsheetId,
    TAB_SCREENINGS,
    'N',
    screening.id,
    screeningToRow(screening)
  );
}

export async function deleteScreeningInSheet(
  accessToken: string,
  spreadsheetId: string,
  id: string
): Promise<void> {
  await deleteRowById(accessToken, spreadsheetId, TAB_SCREENINGS, id);
}

async function replaceTabRows(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  lastCol: string,
  rows: string[][]
): Promise<void> {
  await sheetsFetch(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A2:${lastCol}`
    )}:clear`,
    { method: 'POST' }
  );

  if (rows.length > 0) {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${tabName}!A2:${lastCol}${rows.length + 1}`
      )}?valueInputOption=RAW`,
      {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      }
    );
  }
}

export async function saveVacanciesToSheet(
  accessToken: string,
  spreadsheetId: string,
  vacancies: JobVacancy[]
): Promise<void> {
  await replaceTabRows(
    accessToken,
    spreadsheetId,
    TAB_VACANCIES,
    'J',
    vacancies.map(vacancyToRow)
  );
}

export async function saveDepartmentsToSheet(
  accessToken: string,
  spreadsheetId: string,
  departments: DepartmentItem[]
): Promise<void> {
  await replaceTabRows(
    accessToken,
    spreadsheetId,
    TAB_DEPARTMENTS,
    'B',
    departments.map((d) => [d.name || '', d.color || '#2563EB'])
  );
}

export async function saveInterviewersToSheet(
  accessToken: string,
  spreadsheetId: string,
  interviewers: string[]
): Promise<void> {
  await replaceTabRows(
    accessToken,
    spreadsheetId,
    TAB_INTERVIEWERS,
    'A',
    interviewers.map((name) => [name])
  );
}

export async function seedAllDataToSheet(
  accessToken: string,
  spreadsheetId: string,
  payload: {
    interviews: Interview[];
    screenings: ApplicantScreening[];
    vacancies: JobVacancy[];
    departments: DepartmentItem[];
    interviewers: string[];
  }
): Promise<void> {
  await ensureHrTabsExist(accessToken, spreadsheetId);

  // Clear A2:* for all 5 tabs first
  await sheetsFetch(
    accessToken,
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `${TAB_INTERVIEWS}!A2:S`,
          `${TAB_SCREENINGS}!A2:N`,
          `${TAB_VACANCIES}!A2:J`,
          `${TAB_DEPARTMENTS}!A2:B`,
          `${TAB_INTERVIEWERS}!A2:A`,
        ],
      }),
    }
  );

  const updates: { range: string; values: string[][] }[] = [];
  if (payload.interviews.length > 0) {
    updates.push({
      range: `${TAB_INTERVIEWS}!A2`,
      values: payload.interviews.map(interviewToRow),
    });
  }
  if (payload.screenings.length > 0) {
    updates.push({
      range: `${TAB_SCREENINGS}!A2`,
      values: payload.screenings.map(screeningToRow),
    });
  }
  if (payload.vacancies.length > 0) {
    updates.push({
      range: `${TAB_VACANCIES}!A2`,
      values: payload.vacancies.map(vacancyToRow),
    });
  }
  if (payload.departments.length > 0) {
    updates.push({
      range: `${TAB_DEPARTMENTS}!A2`,
      values: payload.departments.map((d) => [d.name || '', d.color || '#2563EB']),
    });
  }
  if (payload.interviewers.length > 0) {
    updates.push({
      range: `${TAB_INTERVIEWERS}!A2`,
      values: payload.interviewers.map((name) => [name]),
    });
  }

  if (updates.length > 0) {
    await sheetsFetch(
      accessToken,
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates,
        }),
      }
    );
  }
}
