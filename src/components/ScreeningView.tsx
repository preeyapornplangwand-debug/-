import React, { useState, useMemo, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import {
  UserCheck,
  UserPlus,
  Plus,
  CheckCircle2,
  XCircle,
  Search,
  Phone,
  Mail,
  Calendar,
  Briefcase,
  Globe,
  MessageSquare,
  Pencil,
  Trash2,
  CalendarPlus,
  CalendarCheck,
  FileSpreadsheet,
  X,
  Check,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Send,
  Clock,
  UserX,
  UserPen,
} from 'lucide-react';
import {
  ApplicantScreening,
  ScreeningStatus,
  DepartmentForwardStatus,
  JobVacancy,
  Interview,
} from '../types';
import { PRESET_POSITIONS } from '../data/mockData';
import { formatThaiDate, formatThaiDateShort } from '../utils/dateUtils';
import {
  normalizeCandidateName,
  getCandidateNameKeys,
  normalizePhone,
  normalizeEmail,
  findLinkedInterviewForScreening,
} from '../utils/screeningLinkUtils';

interface ScreeningViewProps {
  screenings: ApplicantScreening[];
  interviews?: Interview[];
  vacancies?: JobVacancy[];
  onSaveScreening: (screening: ApplicantScreening, isEdit: boolean) => Promise<void> | void;
  onDeleteScreening: (id: string) => Promise<void> | void;
  onScheduleInterview?: (screening: ApplicantScreening) => void;
  onSelectScheduledInterview?: (interview: Interview) => void;
  onJumpToCalendar?: (dateStr: string) => void;
  globalSearchQuery?: string;
}

const PRESET_CHANNELS = [
  'JobsDB',
  'JobThai',
  'JobBKK',
  'Jobtopgun',
  'LinkedIn',
  'Facebook',
  'Website บริษัท',
  'Walk-in',
  'พนักงานแนะนำ',
];

const ITEMS_PER_PAGE = 30;

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeSentToDept(val: unknown): DepartmentForwardStatus {
  if (val === 'sent') return 'sent';
  if (val === 'sent_not_interested') return 'sent_not_interested';
  return 'not_sent';
}

function getSentToDeptLabel(val: unknown): string {
  const status = normalizeSentToDept(val);
  if (status === 'sent') return 'ส่งให้ฝ่ายพิจารณาแล้ว';
  if (status === 'sent_not_interested') return 'ส่งแล้วไม่สนใจนัดสัมภาษณ์';
  return 'ยังไม่ส่งฝ่ายพิจารณา';
}

type DuplicateMatchReason = 'name' | 'phone' | 'email';

interface DuplicateMatchItem {
  item: ApplicantScreening;
  reasons: DuplicateMatchReason[];
}

export const ScreeningView: React.FC<ScreeningViewProps> = ({
  screenings,
  interviews = [],
  vacancies = [],
  onSaveScreening,
  onDeleteScreening,
  onScheduleInterview,
  onSelectScheduledInterview,
  onJumpToCalendar,
  globalSearchQuery = '',
}) => {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const formContainerRef = useRef<HTMLDivElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

  // Form visibility & editing state
  const [isFormOpen, setIsFormOpen] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCreatedAt, setEditingCreatedAt] = useState<string | null>(null);
  const [editingInterviewId, setEditingInterviewId] = useState<string>('');

  // Form fields
  const [candidateName, setCandidateName] = useState('');
  const [position, setPosition] = useState('');
  const [channel, setChannel] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<ScreeningStatus>('passed');
  const [comment, setComment] = useState('');
  const [screeningDate, setScreeningDate] = useState(getTodayDateString);
  const [sentToDept, setSentToDept] = useState<DepartmentForwardStatus>('not_sent');
  const [recordedBy, setRecordedBy] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Duplicate detection state
  const [acknowledgedNameKey, setAcknowledgedNameKey] = useState('');
  const [acknowledgedPhoneKey, setAcknowledgedPhoneKey] = useState('');
  const [acknowledgedEmailKey, setAcknowledgedEmailKey] = useState('');
  const [duplicateAlert, setDuplicateAlert] = useState<{
    matches: DuplicateMatchItem[];
    mode: 'blur' | 'submit';
    triggerField?: DuplicateMatchReason;
    pendingRecord?: ApplicantScreening;
  } | null>(null);

  // Filters & search
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ScreeningStatus>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [sentFilter, setSentFilter] = useState<'all' | DepartmentForwardStatus>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Delete confirmation modal state
  const [itemToDelete, setItemToDelete] = useState<ApplicantScreening | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Available position suggestions (from vacancies + presets + existing records)
  const positionSuggestions = useMemo(() => {
    const set = new Set<string>(PRESET_POSITIONS);
    vacancies.forEach((v) => {
      if (v.position?.trim()) set.add(v.position.trim());
    });
    screenings.forEach((s) => {
      if (s.position?.trim()) set.add(s.position.trim());
    });
    return Array.from(set);
  }, [vacancies, screenings]);

  // Unique channels in existing records for filtering
  const availableChannels = useMemo(() => {
    const set = new Set<string>();
    screenings.forEach((s) => {
      if (s.channel?.trim()) set.add(s.channel.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [screenings]);

  // Unique recorder names for autocomplete suggestions
  const availableRecorders = useMemo(() => {
    const set = new Set<string>();
    screenings.forEach((s) => {
      if (s.recordedBy?.trim()) set.add(s.recordedBy.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [screenings]);

  // Live duplicate matches across Name (TH/EN), Phone, and Email
  const currentNameKey = useMemo(() => normalizeCandidateName(candidateName), [candidateName]);
  const currentPhoneKey = useMemo(() => normalizePhone(phone), [phone]);
  const currentEmailKey = useMemo(() => normalizeEmail(email), [email]);

  const {
    nameDuplicateMatches,
    phoneDuplicateMatches,
    emailDuplicateMatches,
    allDuplicateMatches,
  } = useMemo(() => {
    const inputNameKeys = new Set(getCandidateNameKeys(candidateName));
    const nameList: DuplicateMatchItem[] = [];
    const phoneList: DuplicateMatchItem[] = [];
    const emailList: DuplicateMatchItem[] = [];
    const merged: DuplicateMatchItem[] = [];

    screenings.forEach((item) => {
      if (editingId && item.id === editingId) return;

      const reasons: DuplicateMatchReason[] = [];
      if (inputNameKeys.size > 0) {
        const itemKeys = getCandidateNameKeys(item.candidateName);
        if (itemKeys.some((k) => inputNameKeys.has(k))) {
          reasons.push('name');
        }
      }
      if (currentPhoneKey && normalizePhone(item.phone) === currentPhoneKey) {
        reasons.push('phone');
      }
      if (currentEmailKey && normalizeEmail(item.email) === currentEmailKey) {
        reasons.push('email');
      }

      if (reasons.length > 0) {
        const entry: DuplicateMatchItem = { item, reasons };
        merged.push(entry);
        if (reasons.includes('name')) nameList.push(entry);
        if (reasons.includes('phone')) phoneList.push(entry);
        if (reasons.includes('email')) emailList.push(entry);
      }
    });

    return {
      nameDuplicateMatches: nameList,
      phoneDuplicateMatches: phoneList,
      emailDuplicateMatches: emailList,
      allDuplicateMatches: merged,
    };
  }, [candidateName, currentPhoneKey, currentEmailKey, screenings, editingId]);

  // Map each screening item to its linked interview appointment (if scheduled)
  const linkedInterviewMap = useMemo(() => {
    const map = new Map<string, Interview>();
    screenings.forEach((item) => {
      const linked = findLinkedInterviewForScreening(item, interviews, screenings);
      if (linked) {
        map.set(item.id, linked);
      }
    });
    return map;
  }, [screenings, interviews]);

  // Stats
  const stats = useMemo(() => {
    const total = screenings.length;
    const passed = screenings.filter((s) => s.status === 'passed').length;
    const failed = screenings.filter((s) => s.status === 'failed').length;
    const sent = screenings.filter((s) => s.sentToDept === 'sent').length;
    const sentNotInterested = screenings.filter(
      (s) => s.sentToDept === 'sent_not_interested'
    ).length;
    const notSent = total - sent - sentNotInterested;
    const scheduled = screenings.filter((s) => linkedInterviewMap.has(s.id)).length;
    return { total, passed, failed, sent, sentNotInterested, notSent, scheduled };
  }, [screenings, linkedInterviewMap]);

  // Filtered list
  const filteredScreenings = useMemo(() => {
    const combinedQuery = (localSearch || globalSearchQuery).trim().toLowerCase();

    return screenings.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (channelFilter !== 'all' && (item.channel || '').trim() !== channelFilter) return false;
      const itemSentStatus: DepartmentForwardStatus = normalizeSentToDept(item.sentToDept);
      if (sentFilter !== 'all' && itemSentStatus !== sentFilter) return false;

      if (combinedQuery) {
        const matches =
          (item.candidateName || '').toLowerCase().includes(combinedQuery) ||
          (item.position || '').toLowerCase().includes(combinedQuery) ||
          (item.channel || '').toLowerCase().includes(combinedQuery) ||
          (item.phone || '').toLowerCase().includes(combinedQuery) ||
          (item.email || '').toLowerCase().includes(combinedQuery) ||
          (item.comment || '').toLowerCase().includes(combinedQuery) ||
          (item.recordedBy || '').toLowerCase().includes(combinedQuery);
        if (!matches) return false;
      }

      return true;
    });
  }, [screenings, localSearch, globalSearchQuery, statusFilter, channelFilter, sentFilter]);

  // Pagination (30 records per page)
  const totalPages = Math.max(1, Math.ceil(filteredScreenings.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [localSearch, globalSearchQuery, statusFilter, channelFilter, sentFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedScreenings = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredScreenings.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredScreenings, safeCurrentPage]);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, safeCurrentPage - 1);
    const end = Math.min(totalPages - 1, safeCurrentPage + 1);
    if (start > 2) pages.push('ellipsis');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safeCurrentPage]);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    setTimeout(() => {
      listContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingCreatedAt(null);
    setEditingInterviewId('');
    setCandidateName('');
    setPosition('');
    setChannel('');
    setPhone('');
    setEmail('');
    setStatus('passed');
    setComment('');
    setScreeningDate(getTodayDateString());
    setSentToDept('not_sent');
    setRecordedBy('');
    setAcknowledgedNameKey('');
    setAcknowledgedPhoneKey('');
    setAcknowledgedEmailKey('');
    setDuplicateAlert(null);
    setFormError('');
  };

  const handleOpenAddForm = () => {
    resetForm();
    setIsFormOpen(true);
    setTimeout(() => {
      formContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      nameInputRef.current?.focus();
    }, 60);
  };

  const handleStartEdit = (item: ApplicantScreening) => {
    const linked = linkedInterviewMap.get(item.id);
    setEditingId(item.id);
    setEditingCreatedAt(item.createdAt);
    setEditingInterviewId(item.interviewId || linked?.id || '');
    setCandidateName(item.candidateName);
    setPosition(item.position);
    setChannel(item.channel);
    setPhone(item.phone);
    setEmail(item.email);
    setStatus(item.status);
    setComment(item.comment);
    setScreeningDate(item.screeningDate || getTodayDateString());
    setSentToDept(normalizeSentToDept(item.sentToDept));
    setRecordedBy(item.recordedBy || '');
    setAcknowledgedNameKey(normalizeCandidateName(item.candidateName));
    setAcknowledgedPhoneKey(normalizePhone(item.phone));
    setAcknowledgedEmailKey(normalizeEmail(item.email));
    setDuplicateAlert(null);
    setFormError('');
    setIsFormOpen(true);
    setTimeout(() => {
      formContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      nameInputRef.current?.focus();
    }, 60);
  };

  const handleQuickSentChange = async (
    item: ApplicantScreening,
    newSentStatus: DepartmentForwardStatus
  ) => {
    const updated: ApplicantScreening = {
      ...item,
      sentToDept: newSentStatus,
      updatedAt: new Date().toISOString(),
    };
    try {
      await onSaveScreening(updated, true);
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED_BY_USER') {
        return;
      }
      console.error('Failed to update sentToDept status:', err);
    }
  };

  const executeSaveRecord = async (record: ApplicantScreening, isEdit: boolean) => {
    setIsSubmitting(true);
    try {
      await onSaveScreening(record, isEdit);
      resetForm();
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 50);
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED_BY_USER') {
        return;
      }
      console.error('Failed to save applicant screening:', err);
      setFormError('เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNameBlur = () => {
    if (!currentNameKey || currentNameKey === acknowledgedNameKey) return;
    if (nameDuplicateMatches.length > 0) {
      setDuplicateAlert({
        matches: allDuplicateMatches,
        mode: 'blur',
        triggerField: 'name',
      });
    }
  };

  const handlePhoneBlur = () => {
    if (!currentPhoneKey || currentPhoneKey === acknowledgedPhoneKey) return;
    if (phoneDuplicateMatches.length > 0) {
      setDuplicateAlert({
        matches: allDuplicateMatches,
        mode: 'blur',
        triggerField: 'phone',
      });
    }
  };

  const handleEmailBlur = () => {
    if (!currentEmailKey || currentEmailKey === acknowledgedEmailKey) return;
    if (emailDuplicateMatches.length > 0) {
      setDuplicateAlert({
        matches: allDuplicateMatches,
        mode: 'blur',
        triggerField: 'email',
      });
    }
  };

  const acknowledgeCurrentDuplicates = () => {
    if (nameDuplicateMatches.length > 0) setAcknowledgedNameKey(currentNameKey);
    if (phoneDuplicateMatches.length > 0) setAcknowledgedPhoneKey(currentPhoneKey);
    if (emailDuplicateMatches.length > 0) setAcknowledgedEmailKey(currentEmailKey);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = candidateName.trim();
    const trimmedPos = position.trim();

    if (!trimmedName) {
      setFormError('กรุณากรอกชื่อ-นามสกุลผู้สมัคร');
      nameInputRef.current?.focus();
      return;
    }
    if (!trimmedPos) {
      setFormError('กรุณากรอกตำแหน่งที่สมัคร');
      return;
    }

    setFormError('');

    const nowIso = new Date().toISOString();
    const isEdit = Boolean(editingId);
    const id =
      editingId ||
      `scr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const record: ApplicantScreening = {
      id,
      candidateName: trimmedName,
      position: trimmedPos,
      channel: channel.trim(),
      phone: phone.trim(),
      email: email.trim(),
      status,
      comment: comment.trim(),
      screeningDate: screeningDate || getTodayDateString(),
      sentToDept,
      recordedBy: recordedBy.trim(),
      interviewId: isEdit ? editingInterviewId : '',
      createdAt: editingCreatedAt || nowIso,
      updatedAt: nowIso,
    };

    const hasUnacknowledgedNameDup =
      nameDuplicateMatches.length > 0 && currentNameKey !== acknowledgedNameKey;
    const hasUnacknowledgedPhoneDup =
      phoneDuplicateMatches.length > 0 && currentPhoneKey !== acknowledgedPhoneKey;
    const hasUnacknowledgedEmailDup =
      emailDuplicateMatches.length > 0 && currentEmailKey !== acknowledgedEmailKey;

    if (
      hasUnacknowledgedNameDup ||
      hasUnacknowledgedPhoneDup ||
      hasUnacknowledgedEmailDup
    ) {
      setDuplicateAlert({
        matches: allDuplicateMatches,
        mode: 'submit',
        pendingRecord: record,
      });
      return;
    }

    await executeSaveRecord(record, isEdit);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteScreening(itemToDelete.id);
      if (editingId === itemToDelete.id) {
        resetForm();
      }
      setItemToDelete(null);
    } catch (err) {
      console.error('Failed to delete screening:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportExcel = () => {
    const rows = filteredScreenings.map((item, idx) => {
      const linked = linkedInterviewMap.get(item.id);
      return {
        'ลำดับ': idx + 1,
        'วันที่คัดกรอง': formatThaiDate(item.screeningDate),
        'ชื่อ-นามสกุล': item.candidateName,
        'ตำแหน่งที่สมัคร': item.position,
        'ช่องทางที่สมัคร': item.channel || '-',
        'เบอร์โทร': item.phone || '-',
        'อีเมล': item.email || '-',
        'สถานะ': item.status === 'passed' ? 'ผ่านการคัดกรอง' : 'ไม่ผ่านการคัดกรอง',
        'คอมเม้น': item.comment || '-',
        'สถานะส่งฝ่ายพิจารณา': getSentToDeptLabel(item.sentToDept),
        'สถานะนัดสัมภาษณ์': linked
          ? `ลงตารางนัดแล้ว (${formatThaiDateShort(linked.date)} ${linked.startTime})`
          : 'ยังไม่ลงตารางนัด',
        'ผู้บันทึก': item.recordedBy || '-',
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'คัดกรองผู้สมัคร');
    XLSX.writeFile(wb, `applicant-screening-${getTodayDateString()}.xlsx`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/80 flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
              Applicant Resume Screening
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              คัดกรองประวัติผู้สมัคร
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              บันทึกข้อมูลผู้สมัคร ช่องทางการสมัคร ผลการคัดกรองเบื้องต้น และคอมเม้น พร้อมระบุวันที่อัตโนมัติ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick KPI Chips */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
            <span className="text-slate-600">ทั้งหมด {stats.total}</span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              ผ่าน {stats.passed}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-rose-700 flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5" />
              ไม่ผ่าน {stats.failed}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-indigo-700 flex items-center gap-1">
              <Send className="w-3.5 h-3.5" />
              ส่งฝ่ายแล้ว {stats.sent}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-teal-700 flex items-center gap-1">
              <CalendarCheck className="w-3.5 h-3.5" />
              นัดแล้ว {stats.scheduled}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600 flex items-center gap-1">
              <UserX className="w-3.5 h-3.5" />
              ไม่สนใจนัด {stats.sentNotInterested}
            </span>
          </div>

          <button
            id="btn-open-screening-form"
            type="button"
            onClick={handleOpenAddForm}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>เพิ่มผู้สมัครใหม่</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Form Card */}
      <div
        ref={formContainerRef}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div
          onClick={() => setIsFormOpen((prev) => !prev)}
          className="px-5 sm:px-6 py-4 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100/70 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                editingId ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
              }`}
            >
              {editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId ? 'แก้ไขข้อมูลการคัดกรองผู้สมัคร' : 'เพิ่มข้อมูลคัดกรองประวัติผู้สมัคร'}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                กรอกข้อมูลผู้สมัคร เลือกสถานะคัดกรอง และกดปุ่ม Add เพื่อบันทึกลงรายการด้านล่าง
              </p>
            </div>
          </div>

          <button
            type="button"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white border border-transparent hover:border-slate-200 transition-all"
            title={isFormOpen ? 'ย่อฟอร์ม' : 'ขยายฟอร์ม'}
          >
            {isFormOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {isFormOpen && (
          <form onSubmit={handleSubmit} autoComplete="off" className="p-5 sm:p-6 space-y-5">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* ชื่อ-นามสกุล */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  id="input-screening-name"
                  ref={nameInputRef}
                  type="text"
                  maxLength={200}
                  value={candidateName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCandidateName(nextVal);
                    if (normalizeCandidateName(nextVal) !== acknowledgedNameKey) {
                      setAcknowledgedNameKey('');
                    }
                  }}
                  onBlur={handleNameBlur}
                  placeholder="ชื่อ-นามสกุล ไทย หรือ อังกฤษ (ตรวจซ้ำอัตโนมัติ)"
                  className={`w-full px-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white text-slate-900 font-medium transition-all ${
                    nameDuplicateMatches.length > 0
                      ? 'border-amber-400 focus:ring-amber-500 bg-amber-50/40'
                      : 'border-slate-300 focus:ring-blue-500'
                  }`}
                />
                {nameDuplicateMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDuplicateAlert({
                        matches: allDuplicateMatches,
                        mode: 'blur',
                        triggerField: 'name',
                      })
                    }
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-800 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      พบชื่อ-นามสกุลซ้ำ {nameDuplicateMatches.length} รายการ (คลิกดูประวัติเดิม)
                    </span>
                  </button>
                )}
              </div>

              {/* ตำแหน่งที่สมัคร */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ตำแหน่งที่สมัคร <span className="text-rose-500">*</span>
                </label>
                <input
                  id="input-screening-position"
                  type="text"
                  list="screening-position-suggestions"
                  maxLength={200}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="ระบุหรือเลือกตำแหน่งที่สมัคร"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium transition-all"
                />
                <datalist id="screening-position-suggestions">
                  {positionSuggestions.map((pos) => (
                    <option key={pos} value={pos} />
                  ))}
                </datalist>
              </div>

              {/* วันที่คัดกรอง */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  วันที่บันทึก / คัดกรอง
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-screening-date"
                    type="date"
                    value={screeningDate}
                    onChange={(e) => setScreeningDate(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium transition-all"
                  />
                </div>
              </div>

              {/* ช่องทางที่สมัคร */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ช่องทางที่สมัคร
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-screening-channel"
                    type="text"
                    list="screening-channel-suggestions"
                    maxLength={150}
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    placeholder="เช่น JobsDB, JobThai, Jobtopgun, LinkedIn"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium transition-all"
                  />
                  <datalist id="screening-channel-suggestions">
                    {PRESET_CHANNELS.map((ch) => (
                      <option key={ch} value={ch} />
                    ))}
                  </datalist>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {PRESET_CHANNELS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                        channel === ch
                          ? 'bg-blue-50 text-blue-700 border-blue-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              {/* เบอร์โทร */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  เบอร์โทร
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-screening-phone"
                    ref={phoneInputRef}
                    type="tel"
                    maxLength={50}
                    value={phone}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setPhone(nextVal);
                      if (normalizePhone(nextVal) !== acknowledgedPhoneKey) {
                        setAcknowledgedPhoneKey('');
                      }
                    }}
                    onBlur={handlePhoneBlur}
                    placeholder="08x-xxx-xxxx"
                    className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white text-slate-900 font-medium transition-all ${
                      phoneDuplicateMatches.length > 0
                        ? 'border-amber-400 focus:ring-amber-500 bg-amber-50/40'
                        : 'border-slate-300 focus:ring-blue-500'
                    }`}
                  />
                </div>
                {phoneDuplicateMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDuplicateAlert({
                        matches: allDuplicateMatches,
                        mode: 'blur',
                        triggerField: 'phone',
                      })
                    }
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-800 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      พบเบอร์โทรซ้ำในระบบ {phoneDuplicateMatches.length} รายการ (คลิกดูประวัติเดิม)
                    </span>
                  </button>
                )}
              </div>

              {/* อีเมล */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  อีเมล
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-screening-email"
                    ref={emailInputRef}
                    type="email"
                    maxLength={200}
                    value={email}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setEmail(nextVal);
                      if (normalizeEmail(nextVal) !== acknowledgedEmailKey) {
                        setAcknowledgedEmailKey('');
                      }
                    }}
                    onBlur={handleEmailBlur}
                    placeholder="example@email.com"
                    className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white text-slate-900 font-medium transition-all ${
                      emailDuplicateMatches.length > 0
                        ? 'border-amber-400 focus:ring-amber-500 bg-amber-50/40'
                        : 'border-slate-300 focus:ring-blue-500'
                    }`}
                  />
                </div>
                {emailDuplicateMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDuplicateAlert({
                        matches: allDuplicateMatches,
                        mode: 'blur',
                        triggerField: 'email',
                      })
                    }
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-800 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      พบอีเมลซ้ำในระบบ {emailDuplicateMatches.length} รายการ (คลิกดูประวัติเดิม)
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* สถานะการคัดกรอง */}
              <div className="lg:col-span-4">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ผลการคัดกรอง <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="btn-status-passed"
                    type="button"
                    onClick={() => setStatus('passed')}
                    className={`flex items-center justify-center gap-1.5 py-3 px-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                      status === 'passed'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        status === 'passed' ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <span>ผ่านการคัดกรอง</span>
                  </button>

                  <button
                    id="btn-status-failed"
                    type="button"
                    onClick={() => setStatus('failed')}
                    className={`flex items-center justify-center gap-1.5 py-3 px-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                      status === 'failed'
                        ? 'bg-rose-50 border-rose-500 text-rose-800 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <XCircle
                      className={`w-4 h-4 shrink-0 ${
                        status === 'failed' ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    />
                    <span>ไม่ผ่านการคัดกรอง</span>
                  </button>
                </div>
              </div>

              {/* ผู้บันทึก */}
              <div className="lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ผู้บันทึก
                </label>
                <div className="relative">
                  <UserPen className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-screening-recorder"
                    type="text"
                    list="screening-recorder-suggestions"
                    maxLength={150}
                    value={recordedBy}
                    onChange={(e) => setRecordedBy(e.target.value)}
                    placeholder="ระบุชื่อผู้บันทึกข้อมูล"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium transition-all"
                  />
                  <datalist id="screening-recorder-suggestions">
                    {availableRecorders.map((rec) => (
                      <option key={rec} value={rec} />
                    ))}
                  </datalist>
                </div>
                {availableRecorders.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {availableRecorders.slice(0, 4).map((rec) => (
                      <button
                        key={rec}
                        type="button"
                        onClick={() => setRecordedBy(rec)}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                          recordedBy === rec
                            ? 'bg-blue-50 text-blue-700 border-blue-300'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {rec}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* คอมเม้น */}
              <div className="lg:col-span-5">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  คอมเม้น / บันทึกเพิ่มเติม
                </label>
                <div className="relative">
                  <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <textarea
                    id="input-screening-comment"
                    rows={2}
                    maxLength={2000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="ระบุรายละเอียดการคัดกรอง ประสบการณ์ เงินเดือนที่คาดหวัง หรือเหตุผลประกอบ..."
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium transition-all resize-y"
                  />
                </div>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  ยกเลิกการแก้ไข
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  ล้างข้อมูลที่กรอก
                </button>
              )}

              <button
                id="btn-submit-screening-add"
                type="submit"
                disabled={isSubmitting}
                className={`px-6 py-2.5 text-sm font-bold text-white rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  editingId
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {editingId ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>{isSubmitting ? 'กำลังเพิ่ม...' : 'Add'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Screened Candidates List Below */}
      <div
        ref={listContainerRef}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs"
      >
        {/* Filter & Search Header */}
        <div className="p-4 sm:p-5 rounded-t-2xl border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 mr-2">
              รายชื่อผู้สมัครที่คัดกรองแล้ว ({filteredScreenings.length})
            </h3>

            {/* Status filter tabs */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ทั้งหมด ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('passed')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  statusFilter === 'passed'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-emerald-700'
                }`}
              >
                ผ่านการคัดกรอง ({stats.passed})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('failed')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  statusFilter === 'failed'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-rose-700'
                }`}
              >
                ไม่ผ่านการคัดกรอง ({stats.failed})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search box */}
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ค้นหาชื่อ, ตำแหน่ง, คอมเม้น..."
                className="w-full pl-9 pr-7 py-2 text-xs bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Channel filter */}
            {availableChannels.length > 0 && (
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">ทุกช่องทาง</option>
                {availableChannels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            )}

            {/* Sent to Department filter */}
            <select
              value={sentFilter}
              onChange={(e) => setSentFilter(e.target.value as 'all' | DepartmentForwardStatus)}
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">สถานะส่งฝ่าย: ทั้งหมด</option>
              <option value="sent">ส่งให้ฝ่ายพิจารณาแล้ว ({stats.sent})</option>
              <option value="sent_not_interested">
                ส่งแล้วไม่สนใจนัดสัมภาษณ์ ({stats.sentNotInterested})
              </option>
              <option value="not_sent">ยังไม่ส่งฝ่ายพิจารณา ({stats.notSent})</option>
            </select>

            {/* Excel Export */}
            {filteredScreenings.length > 0 && (
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                title="ส่งออกรายการเป็นไฟล์ Excel"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredScreenings.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <UserCheck className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-700">
              {screenings.length === 0
                ? 'ยังไม่มีข้อมูลการคัดกรองผู้สมัคร'
                : 'ไม่พบข้อมูลที่ตรงกับเงื่อนไขการค้นหา'}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              {screenings.length === 0
                ? 'กรอกรายละเอียดผู้สมัครด้านบนแล้วกดปุ่ม Add เพื่อเพิ่มรายชื่อแรก'
                : 'ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะด้านบน'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table (No Horizontal Scrollbar + Sticky Header Row) */}
            <div className="hidden lg:block w-full">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[12%] shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      วันที่ / ผู้บันทึก
                    </th>
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[16%] shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      ชื่อ-นามสกุล / ช่องทาง
                    </th>
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[19%] shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      ตำแหน่ง / ติดต่อ
                    </th>
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[21%] shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      สถานะ / ส่งฝ่ายพิจารณา
                    </th>
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[19%] shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      คอมเม้น
                    </th>
                    <th className="sticky top-[72px] z-20 bg-slate-100 border-b border-slate-300 py-3 px-3 w-[13%] text-right shadow-[0_1px_0_0_rgba(203,213,225,0.9)]">
                      จัดการ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedScreenings.map((item) => {
                    const isPassed = item.status === 'passed';
                    const currentSent = normalizeSentToDept(item.sentToDept);
                    const linkedInterview = linkedInterviewMap.get(item.id);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-blue-50/30 transition-colors align-top"
                      >
                        {/* วันที่ / ผู้บันทึก */}
                        <td className="py-3 px-3 space-y-1.5 break-words">
                          <div className="inline-flex items-center gap-1 font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/70">
                            <Calendar className="w-3 h-3 text-blue-600 shrink-0" />
                            <span>{formatThaiDateShort(item.screeningDate)}</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatThaiDate(item.screeningDate)}
                          </div>
                          <div className="pt-0.5 flex items-start gap-1 text-[11px] text-slate-600 font-medium">
                            <UserPen className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span className="break-words">
                              {item.recordedBy ? item.recordedBy : '-'}
                            </span>
                          </div>
                        </td>

                        {/* ชื่อ-นามสกุล / ช่องทาง */}
                        <td className="py-3 px-3 space-y-1.5 break-words">
                          <div className="font-bold text-sm text-slate-900 break-words leading-snug">
                            {item.candidateName}
                          </div>
                          {item.channel ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-semibold break-words">
                              <Globe className="w-3 h-3 shrink-0" />
                              <span>{item.channel}</span>
                            </span>
                          ) : null}
                        </td>

                        {/* ตำแหน่ง / เบอร์โทร / อีเมล */}
                        <td className="py-3 px-3 space-y-1 break-words">
                          <div className="flex items-start gap-1.5 font-semibold text-slate-800">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="break-words">{item.position}</span>
                          </div>
                          {item.phone && (
                            <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="break-all">{item.phone}</span>
                            </div>
                          )}
                          {item.email && (
                            <div className="flex items-start gap-1.5 text-slate-600">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                              <span className="break-all text-[11px]">{item.email}</span>
                            </div>
                          )}
                        </td>

                        {/* สถานะคัดกรอง / ส่งฝ่ายพิจารณา */}
                        <td className="py-3 px-3 space-y-2">
                          <div>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                isPassed
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {isPassed ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  <span>ผ่านการคัดกรอง</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3 shrink-0" />
                                  <span>ไม่ผ่านการคัดกรอง</span>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="relative w-full">
                            {currentSent === 'sent' ? (
                              <Send className="w-3 h-3 text-indigo-600 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            ) : currentSent === 'sent_not_interested' ? (
                              <UserX className="w-3 h-3 text-slate-600 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            ) : (
                              <Clock className="w-3 h-3 text-amber-600 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            )}
                            <select
                              aria-label="สถานะส่งฝ่ายพิจารณา"
                              value={currentSent}
                              onChange={(e) =>
                                handleQuickSentChange(
                                  item,
                                  e.target.value as DepartmentForwardStatus
                                )
                              }
                              className={`w-full pl-6 pr-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                currentSent === 'sent'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100/80'
                                  : currentSent === 'sent_not_interested'
                                    ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200/70'
                                    : 'bg-amber-50/80 text-amber-800 border-amber-200 hover:bg-amber-100/70'
                              }`}
                            >
                              <option value="not_sent">ยังไม่ส่งฝ่ายพิจารณา</option>
                              <option value="sent">ส่งให้ฝ่ายพิจารณาแล้ว</option>
                              <option value="sent_not_interested">
                                ส่งแล้วไม่สนใจนัดสัมภาษณ์
                              </option>
                            </select>
                          </div>
                        </td>

                        {/* คอมเม้น */}
                        <td className="py-3 px-3 text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                          {item.comment ? (
                            <span>{item.comment}</span>
                          ) : (
                            <span className="text-slate-400 italic">ไม่มีคอมเม้น</span>
                          )}
                        </td>

                        {/* จัดการ */}
                        <td className="py-3 px-3 text-right">
                          <div className="flex flex-col items-end gap-1.5">
                            {linkedInterview ? (
                              <div className="flex flex-col items-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => onSelectScheduledInterview?.(linkedInterview)}
                                  title="ลงตารางนัดแล้ว — คลิกเพื่อดูหรือแก้ไขข้อมูลนัดสัมภาษณ์ (อัปเดตตรงกับหน้าปฏิทินอัตโนมัติ)"
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-lg font-bold text-[11px] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                                  <span>ลงตารางนัดแล้ว</span>
                                </button>
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium whitespace-nowrap">
                                  <span>
                                    {formatThaiDateShort(linkedInterview.date)} {linkedInterview.startTime}
                                  </span>
                                  {onJumpToCalendar && (
                                    <button
                                      type="button"
                                      onClick={() => onJumpToCalendar(linkedInterview.date)}
                                      title="เปิดดูรายการนี้ในหน้าปฏิทิน"
                                      className="text-blue-600 hover:text-blue-800 underline font-bold cursor-pointer"
                                    >
                                      ดูปฏิทิน
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : isPassed && onScheduleInterview ? (
                              <button
                                type="button"
                                onClick={() => onScheduleInterview(item)}
                                title="ส่งต่อเพื่อนัดสัมภาษณ์ในปฏิทิน"
                                className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-bold text-[11px] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                                <span>นัดสัมภาษณ์</span>
                              </button>
                            ) : null}
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(item)}
                                title="แก้ไขข้อมูล"
                                className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setItemToDelete(item)}
                                title="ลบข้อมูล"
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Card List */}
            <div className="lg:hidden divide-y divide-slate-200">
              {paginatedScreenings.map((item) => {
                const isPassed = item.status === 'passed';
                const currentSent = normalizeSentToDept(item.sentToDept);
                const linkedInterview = linkedInterviewMap.get(item.id);
                return (
                  <div key={item.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            <Calendar className="w-3 h-3 text-blue-600" />
                            <span>{formatThaiDate(item.screeningDate)}</span>
                          </div>
                          {item.recordedBy && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                              <UserPen className="w-3 h-3 text-slate-500" />
                              <span>ผู้บันทึก: {item.recordedBy}</span>
                            </div>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 break-words">
                          {item.candidateName}
                        </h4>
                        <p className="text-xs font-semibold text-slate-600 mt-0.5 flex items-center gap-1">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="break-words">{item.position}</span>
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${
                          isPassed
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {isPassed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ผ่านการคัดกรอง</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ไม่ผ่านการคัดกรอง</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                      {item.channel && (
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span className="font-semibold">ช่องทาง:</span>
                          <span>{item.channel}</span>
                        </div>
                      )}
                      {item.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold">เบอร์โทร:</span>
                          <span>{item.phone}</span>
                        </div>
                      )}
                      {item.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold">อีเมล:</span>
                          <span className="break-all">{item.email}</span>
                        </div>
                      )}
                      {item.comment && (
                        <div className="pt-1 mt-1 border-t border-slate-200/80">
                          <span className="font-semibold text-slate-600 block mb-0.5">คอมเม้น:</span>
                          <p className="text-slate-700 whitespace-pre-wrap break-words">
                            {item.comment}
                          </p>
                        </div>
                      )}
                      <div className="pt-2 mt-1 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-600">ส่งฝ่ายพิจารณา:</span>
                        <select
                          aria-label="สถานะส่งฝ่ายพิจารณา"
                          value={currentSent}
                          onChange={(e) =>
                            handleQuickSentChange(
                              item,
                              e.target.value as DepartmentForwardStatus
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            currentSent === 'sent'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : currentSent === 'sent_not_interested'
                                ? 'bg-slate-100 text-slate-700 border-slate-300'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <option value="not_sent">ยังไม่ส่งฝ่ายพิจารณา</option>
                          <option value="sent">ส่งให้ฝ่ายพิจารณาแล้ว</option>
                          <option value="sent_not_interested">
                            ส่งแล้วไม่สนใจนัดสัมภาษณ์
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {linkedInterview ? (
                        <div className="flex items-center gap-2 mr-auto">
                          <button
                            type="button"
                            onClick={() => onSelectScheduledInterview?.(linkedInterview)}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-lg font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span>ลงตารางนัดแล้ว</span>
                            <span className="text-[11px] font-medium text-emerald-800">
                              ({formatThaiDateShort(linkedInterview.date)} {linkedInterview.startTime})
                            </span>
                          </button>
                          {onJumpToCalendar && (
                            <button
                              type="button"
                              onClick={() => onJumpToCalendar(linkedInterview.date)}
                              className="text-xs font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                            >
                              ดูปฏิทิน
                            </button>
                          )}
                        </div>
                      ) : isPassed && onScheduleInterview ? (
                        <button
                          type="button"
                          onClick={() => onScheduleInterview(item)}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>นัดสัมภาษณ์</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        className="px-3 py-1.5 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>แก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(item)}
                        className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Pagination Bar (30 records/page) */}
            <div className="px-4 sm:px-5 py-3.5 rounded-b-2xl bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs font-medium text-slate-600">
                แสดงรายการที่{' '}
                <strong className="text-slate-900">
                  {(safeCurrentPage - 1) * ITEMS_PER_PAGE + 1}
                </strong>{' '}
                –{' '}
                <strong className="text-slate-900">
                  {Math.min(safeCurrentPage * ITEMS_PER_PAGE, filteredScreenings.length)}
                </strong>{' '}
                จากทั้งหมด <strong className="text-slate-900">{filteredScreenings.length}</strong>{' '}
                คน (หน้า {safeCurrentPage} / {totalPages})
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => handlePageChange(safeCurrentPage - 1)}
                    disabled={safeCurrentPage <= 1}
                    className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>ก่อนหน้า</span>
                  </button>

                  {pageNumbers.map((page, idx) =>
                    page === 'ellipsis' ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-2 py-1 text-xs font-bold text-slate-400"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        className={`min-w-[32px] h-8 px-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                          page === safeCurrentPage
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {page}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(safeCurrentPage + 1)}
                    disabled={safeCurrentPage >= totalPages}
                    className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>หน้าถัดไป</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Duplicate Candidate Alert Popup */}
      {duplicateAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-amber-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-amber-100 bg-amber-50">
              <div className="flex items-center gap-2.5 text-amber-800">
                <div className="p-2 bg-amber-100 rounded-xl">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    แจ้งเตือนพบข้อมูลผู้สมัครซ้ำในระบบ
                  </h3>
                  <p className="text-xs text-amber-700 font-semibold">
                    พบประวัติเดิม {duplicateAlert.matches.length} รายการ (ตรวจชื่อไทย/อังกฤษ ไม่นับคำนำหน้า เบอร์โทร และอีเมล)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateAlert(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-amber-100/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                พบข้อมูลที่ตรงกับประวัติการคัดกรองเดิมในระบบ ดังรายละเอียดด้านล่าง:
              </p>

              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {duplicateAlert.matches.map(({ item: m, reasons }) => {
                  const wasPassed = m.status === 'passed';
                  return (
                    <div
                      key={m.id}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2"
                    >
                      {/* Matched Reason Badges */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {reasons.includes('name') && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                            ชื่อ-นามสกุลซ้ำ
                          </span>
                        )}
                        {reasons.includes('phone') && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-300 text-[10px] font-bold">
                            เบอร์โทรซ้ำ
                          </span>
                        )}
                        {reasons.includes('email') && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold">
                            อีเมลซ้ำ
                          </span>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{m.candidateName}</div>
                          <div className="text-slate-600 font-semibold mt-0.5">
                            ตำแหน่ง: {m.position}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${
                            wasPassed
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {wasPassed ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>ผ่านการคัดกรอง</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>ไม่ผ่านการคัดกรอง</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 border-t border-slate-200/80 text-[11px] text-slate-600">
                        <div>
                          <strong>วันที่บันทึก:</strong> {formatThaiDate(m.screeningDate)}
                        </div>
                        <div>
                          <strong>ส่งฝ่ายพิจารณา:</strong> {getSentToDeptLabel(m.sentToDept)}
                        </div>
                        <div>
                          <strong>เบอร์โทร:</strong> {m.phone || '-'}
                        </div>
                        <div className="break-all">
                          <strong>อีเมล:</strong> {m.email || '-'}
                        </div>
                        <div>
                          <strong>ช่องทาง:</strong> {m.channel || '-'}
                        </div>
                        <div>
                          <strong>ผู้บันทึก:</strong> {m.recordedBy || '-'}
                        </div>
                      </div>

                      {m.comment && (
                        <div className="text-[11px] text-slate-700 bg-white border border-slate-200/70 rounded-lg p-2">
                          <strong className="text-slate-600">คอมเม้นเดิม:</strong> {m.comment}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                {duplicateAlert.mode === 'blur' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const field = duplicateAlert.triggerField;
                        if (field === 'phone') {
                          setPhone('');
                          setAcknowledgedPhoneKey('');
                          setDuplicateAlert(null);
                          setTimeout(() => phoneInputRef.current?.focus(), 40);
                        } else if (field === 'email') {
                          setEmail('');
                          setAcknowledgedEmailKey('');
                          setDuplicateAlert(null);
                          setTimeout(() => emailInputRef.current?.focus(), 40);
                        } else {
                          setCandidateName('');
                          setAcknowledgedNameKey('');
                          setDuplicateAlert(null);
                          setTimeout(() => nameInputRef.current?.focus(), 40);
                        }
                      }}
                      className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                    >
                      {duplicateAlert.triggerField === 'phone'
                        ? 'ล้างเบอร์โทร / แก้ไขใหม่'
                        : duplicateAlert.triggerField === 'email'
                          ? 'ล้างอีเมล / แก้ไขใหม่'
                          : 'ล้างชื่อ / เปลี่ยนรายชื่อ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        acknowledgeCurrentDuplicates();
                        setDuplicateAlert(null);
                      }}
                      className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                    >
                      รับทราบ / กรอกข้อมูลต่อ
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateAlert(null);
                        setTimeout(() => nameInputRef.current?.focus(), 40);
                      }}
                      disabled={isSubmitting}
                      className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      ยกเลิก / กลับไปแก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const pending = duplicateAlert.pendingRecord;
                        const isEdit = Boolean(editingId);
                        acknowledgeCurrentDuplicates();
                        setDuplicateAlert(null);
                        if (pending) {
                          await executeSaveRecord(pending, isEdit);
                        }
                      }}
                      disabled={isSubmitting}
                      className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmitting ? 'กำลังบันทึก...' : 'ยืนยันบันทึกซ้ำ'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50">
              <div className="flex items-center gap-2.5 text-rose-700">
                <div className="p-2 bg-rose-100 rounded-xl">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">ยืนยันการลบข้อมูลผู้สมัคร</h3>
                  <p className="text-xs text-rose-600 font-medium">{itemToDelete.candidateName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1">
                <div><strong>ชื่อ-นามสกุล:</strong> {itemToDelete.candidateName}</div>
                <div><strong>ตำแหน่ง:</strong> {itemToDelete.position}</div>
                <div><strong>วันที่คัดกรอง:</strong> {formatThaiDate(itemToDelete.screeningDate)}</div>
              </div>
              <p className="text-sm text-slate-600 font-medium">
                ต้องการลบรายการคัดกรองประวัติผู้สมัครท่านนี้ออกจากระบบและ Google Sheets ใช่หรือไม่?
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setItemToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeleting ? 'กำลังลบ...' : 'ยืนยันลบข้อมูล'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
