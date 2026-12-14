import { Interview } from '../types';

export const INITIAL_INTERVIEWS: Interview[] = [
  {
    id: 'int-001',
    candidateName: 'นายพิชญะ วงศ์สวัสดิ์',
    interviewerName: 'คุณธนภัทร (Head of Tech), คุณกานดา (Senior HR)',
    position: 'Senior Frontend Developer',
    department: 'Engineering',
    date: '2026-08-27',
    startTime: '09:30',
    endTime: '11:00',
    phone: '081-234-5678',
    email: 'pichaya.w@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/abc-tech-xyz',
    status: 'pending',
    score: undefined,
    notes: 'สัมภาษณ์รอบ Technical & Architecture Review',
    createdAt: '2026-08-20T10:00:00.000Z',
    updatedAt: '2026-08-20T10:00:00.000Z'
  },
  {
    id: 'int-002',
    candidateName: 'นางสาวกัญญารัตน์ ศิริพงษ์',
    interviewerName: 'คุณอารียา (Marketing Lead)',
    position: 'Content Marketing Specialist',
    department: 'Marketing',
    date: '2026-08-27',
    startTime: '13:30',
    endTime: '14:30',
    phone: '089-876-5432',
    email: 'kanyarat.siri@hotmail.com',
    format: 'onsite',
    locationOrLink: 'ห้องประชุม Meeting Room A (ชั้น 4)',
    status: 'pending',
    score: undefined,
    notes: 'ให้ผู้สมัครนำเสนอ Portfolio แคมเปญโซเชียลมีเดีย 15 นาที',
    createdAt: '2026-08-21T11:00:00.000Z',
    updatedAt: '2026-08-21T11:00:00.000Z'
  },
  {
    id: 'int-003',
    candidateName: 'นายณัฐดนัย รัตนกุล',
    interviewerName: 'คุณวิศรุต (Lead UX/UI Designer)',
    position: 'Product Designer (UX/UI)',
    department: 'Product Design',
    date: '2026-08-28',
    startTime: '10:00',
    endTime: '11:30',
    phone: '086-555-1234',
    email: 'natdanai.des@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/ux-review-demo',
    status: 'pending',
    score: undefined,
    notes: 'Design Challenge presentation & Figma walkthrough',
    createdAt: '2026-08-22T09:00:00.000Z',
    updatedAt: '2026-08-22T09:00:00.000Z'
  },
  {
    id: 'int-004',
    candidateName: 'นางสาวพิมลดา สุขเจริญ',
    interviewerName: 'คุณสุชาติ (CTO), คุณพงศกร (Backend Lead)',
    position: 'Full Stack Engineer',
    department: 'Engineering',
    date: '2026-08-25',
    startTime: '14:00',
    endTime: '15:30',
    phone: '082-999-4321',
    email: 'pimonlada.dev@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/dev-int-99',
    status: 'passed',
    score: 92,
    notes: 'ความรู้ด้าน Node.js, Cloud และ Clean Architecture ยอดเยี่ยม สื่อสารดีมาก พร้อมเริ่มงานเดือนหน้า',
    createdAt: '2026-08-18T14:00:00.000Z',
    updatedAt: '2026-08-25T16:00:00.000Z'
  },
  {
    id: 'int-005',
    candidateName: 'นายวรเมธ เอกปรีชา',
    interviewerName: 'คุณกิตติศักดิ์ (Head of Data)',
    position: 'Data Analyst',
    department: 'Data & BI',
    date: '2026-08-25',
    startTime: '10:30',
    endTime: '11:30',
    phone: '090-111-2233',
    email: 'worameth.data@gmail.com',
    format: 'onsite',
    locationOrLink: 'ห้องประชุม Boardroom 2',
    status: 'comparing',
    score: 78,
    notes: 'ทักษะ SQL ดีมาก แต่ประสบการณ์ด้าน Tableau ยังน้อย รอเปรียบเทียบกับผู้สมัครอีกคนในวันศุกร์นี้',
    createdAt: '2026-08-19T08:30:00.000Z',
    updatedAt: '2026-08-25T12:00:00.000Z'
  },
  {
    id: 'int-006',
    candidateName: 'นายธีรภัทร ชาญวณิช',
    interviewerName: 'คุณศศิธร (Sales Director)',
    position: 'Account Executive (B2B)',
    department: 'Business Development',
    date: '2026-08-24',
    startTime: '11:00',
    endTime: '12:00',
    phone: '085-777-8899',
    email: 'teerapat.b2b@yahoo.com',
    format: 'onsite',
    locationOrLink: 'ห้องรับรอง VIP 1',
    status: 'failed',
    score: 55,
    notes: 'ประสบการณ์ด้าน Enterprise SaaS ยังไม่ตรงกับข้อกำหนด และความคาดหวังเงินเดือนสูงกว่าโครงสร้าง',
    createdAt: '2026-08-17T15:00:00.000Z',
    updatedAt: '2026-08-24T13:00:00.000Z'
  },
  {
    id: 'int-007',
    candidateName: 'นางสาวชลธิชา บุญเรือง',
    interviewerName: 'คุณนภัสสร (HR Manager)',
    position: 'HR Specialist (Talent Acquisition)',
    department: 'Human Resources',
    date: '2026-08-22',
    startTime: '15:00',
    endTime: '16:00',
    phone: '083-444-5566',
    email: 'chonticha.hr@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/hr-interview-01',
    status: 'passed',
    score: 88,
    notes: 'บุคลิกดี เข้าใจกระบวนการสรรหาบุคลากรไอที มีประสบการณ์ใช้ ATS มาก่อน แนะนำให้เสนองาน',
    createdAt: '2026-08-15T09:00:00.000Z',
    updatedAt: '2026-08-22T17:00:00.000Z'
  },
  {
    id: 'int-008',
    candidateName: 'นายธนาธิป จันทร์ประเสริฐ',
    interviewerName: 'คุณธนภัทร (Head of Tech)',
    position: 'DevOps & Cloud Engineer',
    department: 'Engineering',
    date: '2026-09-02',
    startTime: '13:00',
    endTime: '14:30',
    phone: '087-333-2211',
    email: 'thanathip.cloud@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/devops-deepdive',
    status: 'pending',
    score: undefined,
    notes: 'Kubernetes, Terraform, CI/CD Pipeline evaluation',
    createdAt: '2026-08-26T10:00:00.000Z',
    updatedAt: '2026-08-26T10:00:00.000Z'
  },
  {
    id: 'int-009',
    candidateName: 'นางสาวมณีรัตน์ วัฒนากูล',
    interviewerName: 'คุณวิศรุต (Lead UX/UI Designer)',
    position: 'Product Designer (UX/UI)',
    department: 'Product Design',
    date: '2026-09-03',
    startTime: '10:00',
    endTime: '11:00',
    phone: '088-222-9900',
    email: 'maneerat.ux@gmail.com',
    format: 'online',
    locationOrLink: 'https://meet.google.com/design-review',
    status: 'pending',
    score: undefined,
    notes: 'ผู้สมัครจากเอเจนซี่ มีผลงาน Mobile App Fintech',
    createdAt: '2026-08-26T11:30:00.000Z',
    updatedAt: '2026-08-26T11:30:00.000Z'
  }
];

export const PRESET_POSITIONS = [
  'Senior Frontend Developer',
  'Full Stack Engineer',
  'Backend Developer',
  'DevOps & Cloud Engineer',
  'Product Designer (UX/UI)',
  'Data Analyst / BI',
  'Content Marketing Specialist',
  'Digital Marketing Manager',
  'Account Executive (B2B)',
  'HR Specialist (Talent Acquisition)',
  'Customer Success Specialist',
  'QA Automation Engineer',
  'Project Manager / Scrum Master'
];

export const PRESET_COLOR_PALETTES = [
  '#2563EB', // Blue (น้ำเงิน)
  '#8B5CF6', // Purple (ม่วง)
  '#EC4899', // Pink (ชมพู)
  '#F43F5E', // Rose (แดงกุหลาบ)
  '#EF4444', // Red (แดง)
  '#F97316', // Orange (ส้ม)
  '#F59E0B', // Amber (เหลืองทอง)
  '#10B981', // Emerald (เขียวมรกต)
  '#14B8A6', // Teal (เขียวหัวเป็ด)
  '#06B6D4', // Cyan (ฟ้าไซแอน)
  '#6366F1', // Indigo (คราม)
  '#64748B', // Slate (เทาเข้ม)
];

export const PRESET_DEPARTMENTS_WITH_COLOR = [
  { name: 'Engineering', color: '#2563EB' },
  { name: 'Product Design', color: '#8B5CF6' },
  { name: 'Data & BI', color: '#06B6D4' },
  { name: 'Marketing', color: '#EC4899' },
  { name: 'Sales & BD', color: '#F59E0B' },
  { name: 'Human Resources', color: '#10B981' },
  { name: 'Operations', color: '#6366F1' },
  { name: 'Customer Support', color: '#14B8A6' },
];

export const PRESET_DEPARTMENTS = PRESET_DEPARTMENTS_WITH_COLOR.map((d) => d.name);

export function getDepartmentColor(
  deptName?: string,
  deptList?: { name: string; color: string }[],
  fallbackColor?: string
): string {
  if (!deptName || !deptName.trim()) return fallbackColor || '#64748B'; // Default Slate

  const normalized = deptName.trim().toLowerCase();

  // 1. Find in provided active department list with custom colors (takes highest priority)
  if (deptList && deptList.length > 0) {
    const found = deptList.find((d) => (d.name || '').trim().toLowerCase() === normalized);
    if (found?.color) return found.color;
  }

  // 2. Check if fallbackColor was provided (e.g. from saved interview)
  if (fallbackColor) return fallbackColor;

  // 3. Fallback to preset defaults
  const preset = PRESET_DEPARTMENTS_WITH_COLOR.find(
    (d) => (d.name || '').trim().toLowerCase() === normalized
  );
  if (preset?.color) return preset.color;

  // 4. Generate deterministic color based on string hash if not configured
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = normalized.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PRESET_COLOR_PALETTES.length;
  return PRESET_COLOR_PALETTES[index];
}

export const PRESET_INTERVIEWERS = [
  'คุณธนภัทร (Head of Tech)',
  'คุณกานดา (Senior HR)',
  'คุณอารียา (Marketing Lead)',
  'คุณวิศรุต (Lead UX/UI Designer)',
  'คุณสุชาติ (CTO)',
  'คุณพงศกร (Backend Lead)',
  'คุณกิตติศักดิ์ (Head of Data)',
  'คุณนฤมล (HR Director)'
];

