import { ApplicantScreening, Interview } from '../types';

const NAME_PREFIXES = [
  'ว่าที่ร้อยตรีหญิง',
  'ว่าที่ร้อยตรี',
  'ว่าที่ ร.ต.หญิง',
  'ว่าที่ ร.ต. หญิง',
  'ว่าที่ ร.ต.',
  'ว่าที่ร.ต.',
  'นางสาว',
  'น.ส.',
  'น.ส',
  'เด็กหญิง',
  'เด็กชาย',
  'ด.ญ.',
  'ด.ญ',
  'ด.ช.',
  'ด.ช',
  'ศ.ดร.',
  'รศ.ดร.',
  'ผศ.ดร.',
  'ผศ.',
  'รศ.',
  'ศ.',
  'ดร.',
  'พ.ต.อ.',
  'พ.ต.ท.',
  'พ.ต.ต.',
  'ร.ต.อ.',
  'ร.ต.ท.',
  'ร.ต.ต.',
  'พ.อ.',
  'พ.ท.',
  'พ.ต.',
  'ร.อ.',
  'ร.ท.',
  'ร.ต.',
  'นาง',
  'นาย',
];

export function normalizeCandidateName(raw: string): string {
  let s = (raw || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';

  let changed = true;
  while (changed) {
    changed = false;
    const engMatch = s.match(
      /^(miss|mrs|ms|mr|dr|prof|mx|khun|sir|madam|master)(?:\.\s*|\s+)/i
    );
    if (engMatch) {
      s = s.slice(engMatch[0].length).trim();
      changed = true;
      continue;
    }

    if (/^(คุณ|ดร)\s+/.test(s)) {
      s = s.replace(/^(คุณ|ดร)\s+/, '').trim();
      changed = true;
      continue;
    }

    for (const prefix of NAME_PREFIXES) {
      if (s.startsWith(prefix)) {
        const rest = s.slice(prefix.length).trim();
        if (rest.length > 0) {
          s = rest;
          changed = true;
          break;
        }
      }
    }
  }

  return s.replace(/\./g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function getCandidateNameKeys(raw: string): string[] {
  const keys = new Set<string>();
  const primary = normalizeCandidateName(raw);
  if (primary) keys.add(primary);

  const parenMatches = (raw || '').match(/\(([^)]+)\)/g);
  if (parenMatches) {
    const withoutParens = (raw || '').replace(/\([^)]*\)/g, ' ').trim();
    const outerKey = normalizeCandidateName(withoutParens);
    if (outerKey.length >= 2) keys.add(outerKey);

    parenMatches.forEach((m) => {
      const inner = m.slice(1, -1).trim();
      const innerKey = normalizeCandidateName(inner);
      if (innerKey.length >= 2) keys.add(innerKey);
    });
  }

  if (/[\/|]/.test(raw || '')) {
    (raw || '').split(/[\/|]/).forEach((part) => {
      const partKey = normalizeCandidateName(part);
      if (partKey.length >= 2) keys.add(partKey);
    });
  }

  if (/,/.test(primary) && /^[a-z\s,.'-]+$/i.test(primary)) {
    const parts = primary.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      keys.add(`${parts[1]} ${parts[0]}`.replace(/\s+/g, ' ').trim());
    }
  }

  return Array.from(keys);
}

export function normalizePhone(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('66') && digits.length >= 11) {
    digits = `0${digits.slice(2)}`;
  }
  return digits.length >= 7 ? digits : '';
}

export function normalizeEmail(raw: string): string {
  const cleaned = (raw || '').trim().toLowerCase();
  if (!cleaned || !cleaned.includes('@') || cleaned.length < 5) return '';
  return cleaned;
}

function isSameCandidateInfo(
  a: { candidateName: string; phone?: string; email?: string },
  b: { candidateName: string; phone?: string; email?: string }
): boolean {
  const aKeys = getCandidateNameKeys(a.candidateName);
  const bKeys = new Set(getCandidateNameKeys(b.candidateName));
  if (aKeys.length > 0 && aKeys.some((k) => bKeys.has(k))) {
    return true;
  }

  const aPhone = normalizePhone(a.phone || '');
  const bPhone = normalizePhone(b.phone || '');
  if (aPhone && bPhone && aPhone === bPhone) {
    return true;
  }

  const aEmail = normalizeEmail(a.email || '');
  const bEmail = normalizeEmail(b.email || '');
  if (aEmail && bEmail && aEmail === bEmail) {
    return true;
  }

  return false;
}

/**
 * Find the scheduled Interview linked to an ApplicantScreening record.
 * Prefers explicit ID links (`screening.interviewId` / `interview.screeningId`),
 * and falls back to matching unlinked interviews for passed screening candidates.
 */
export function findLinkedInterviewForScreening(
  screening: ApplicantScreening,
  interviews: Interview[],
  allScreenings: ApplicantScreening[] = []
): Interview | undefined {
  if (screening.interviewId) {
    const byScreeningRef = interviews.find((i) => i.id === screening.interviewId);
    if (byScreeningRef) return byScreeningRef;
  }

  const byInterviewRef = interviews.find((i) => i.screeningId === screening.id);
  if (byInterviewRef) return byInterviewRef;

  // Fallback for legacy or manually created calendar entries without explicit IDs
  if (screening.status !== 'passed') return undefined;

  const claimedInterviewIds = new Set<string>();
  allScreenings.forEach((s) => {
    if (s.id !== screening.id && s.interviewId) {
      claimedInterviewIds.add(s.interviewId);
    }
  });

  // Only match the most recent passed unlinked screening if multiple share the same identity
  const matchingPassedScreenings = allScreenings
    .filter(
      (s) =>
        s.status === 'passed' &&
        !s.interviewId &&
        !interviews.some((i) => i.screeningId === s.id) &&
        isSameCandidateInfo(s, screening)
    )
    .sort((a, b) => {
      const dateCmp = (b.screeningDate || '').localeCompare(a.screeningDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  if (
    matchingPassedScreenings.length > 0 &&
    matchingPassedScreenings[0].id !== screening.id
  ) {
    return undefined;
  }

  const unlinkedMatches = interviews.filter(
    (i) =>
      !i.screeningId &&
      !claimedInterviewIds.has(i.id) &&
      isSameCandidateInfo(screening, i)
  );

  if (unlinkedMatches.length === 0) return undefined;
  return [...unlinkedMatches].sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
}

/**
 * Find the ApplicantScreening record linked to an Interview.
 * Prefers explicit ID links (`interview.screeningId` / `screening.interviewId`),
 * and falls back to matching unlinked passed screening records.
 */
export function findLinkedScreeningForInterview(
  interview: Interview,
  screenings: ApplicantScreening[],
  allInterviews: Interview[] = []
): ApplicantScreening | undefined {
  if (interview.screeningId) {
    const byInterviewRef = screenings.find((s) => s.id === interview.screeningId);
    if (byInterviewRef) return byInterviewRef;
  }

  const byScreeningRef = screenings.find((s) => s.interviewId === interview.id);
  if (byScreeningRef) return byScreeningRef;

  const claimedScreeningIds = new Set<string>();
  allInterviews.forEach((i) => {
    if (i.id !== interview.id && i.screeningId) {
      claimedScreeningIds.add(i.screeningId);
    }
  });

  const unlinkedCandidates = screenings
    .filter(
      (s) =>
        s.status === 'passed' &&
        !s.interviewId &&
        !claimedScreeningIds.has(s.id) &&
        isSameCandidateInfo(s, interview)
    )
    .sort((a, b) => {
      const dateCmp = (b.screeningDate || '').localeCompare(a.screeningDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  return unlinkedCandidates[0];
}

/**
 * Remove legacy auto-generated screening comment text from interview.notes
 * so initial screening comments never appear in post-interview feedback notes.
 */
export function cleanLegacyAutoScreeningNotes(rawNotes?: string): string {
  const text = (rawNotes || '').trim();
  if (!text) return '';
  if (/^ช่องทาง:\s*.*?\|\s*คอมเม้นคัดกรอง:\s*[\s\S]*$/.test(text)) {
    return '';
  }
  if (/^ช่องทางที่สมัคร:\s*[^\n]*$/.test(text)) {
    return '';
  }
  return rawNotes || '';
}
