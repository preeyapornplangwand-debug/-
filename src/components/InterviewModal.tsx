import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  Briefcase,
  Phone,
  Mail,
  Video,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Award,
  ExternalLink,
  Users,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { Interview, InterviewStatus, InterviewFormat, DepartmentItem } from '../types';
import { checkTimeConflict, formatThaiDate, normalizeMeetingUrl } from '../utils/dateUtils';
import { getStatusLabel } from '../utils/exportUtils';
import { getDepartmentColor } from '../data/mockData';
import { cleanLegacyAutoScreeningNotes } from '../utils/screeningLinkUtils';

interface InterviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (interview: Interview) => void;
  onRequestDelete?: (interview: Interview) => void;
  initialDate?: string;
  interviewToEdit?: Interview | null;
  prefillCandidate?: {
    screeningId?: string;
    candidateName?: string;
    position?: string;
    phone?: string;
    email?: string;
  } | null;
  existingInterviews: Interview[];
  departments: DepartmentItem[];
  interviewers: string[];
}

export const InterviewModal: React.FC<InterviewModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onRequestDelete,
  initialDate,
  interviewToEdit,
  prefillCandidate,
  existingInterviews,
  departments,
  interviewers,
}) => {
  const [candidateName, setCandidateName] = useState('');
  const [selectedInterviewers, setSelectedInterviewers] = useState<string[]>([]);
  const [customInterviewerInput, setCustomInterviewerInput] = useState('');
  const [showCustomInterviewerField, setShowCustomInterviewerField] = useState(false);
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [format, setFormat] = useState<InterviewFormat>('online');
  const [locationOrLink, setLocationOrLink] = useState('');
  const [status, setStatus] = useState<InterviewStatus>('pending');
  const [score, setScore] = useState<number | undefined>(undefined);
  const [notes, setNotes] = useState('');

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [sessionKey, setSessionKey] = useState(() => Math.random().toString(36).substring(2, 9));
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateApproved, setDuplicateApproved] = useState(false);

  // Initialize or reset form values
  useEffect(() => {
    if (isOpen) {
      setSessionKey(Math.random().toString(36).substring(2, 9));
      setShowCustomInterviewerField(false);
      setCustomInterviewerInput('');
      setShowDuplicateModal(false);
      setDuplicateApproved(false);

      if (interviewToEdit) {
        setCandidateName(interviewToEdit.candidateName || '');
        
        // Populate interviewers from existing interview
        if (Array.isArray(interviewToEdit.interviewerNames) && interviewToEdit.interviewerNames.length > 0) {
          setSelectedInterviewers(interviewToEdit.interviewerNames);
        } else if (interviewToEdit.interviewerName) {
          const split = interviewToEdit.interviewerName.split(',').map((s) => s.trim()).filter(Boolean);
          setSelectedInterviewers(split.length > 0 ? split : [interviewToEdit.interviewerName]);
        } else {
          setSelectedInterviewers([]);
        }

        setPosition(interviewToEdit.position || '');
        setDepartment(interviewToEdit.department || (departments[0]?.name || ''));
        setDate(interviewToEdit.date || '');
        setStartTime(interviewToEdit.startTime || '09:00');
        setEndTime(interviewToEdit.endTime || '10:00');
        setPhone(interviewToEdit.phone || '');
        setEmail(interviewToEdit.email || '');
        setFormat(interviewToEdit.format || 'online');
        setLocationOrLink(interviewToEdit.locationOrLink || '');
        setStatus(interviewToEdit.status || 'pending');
        setScore(interviewToEdit.score);
        setNotes(cleanLegacyAutoScreeningNotes(interviewToEdit.notes));
      } else {
        const todayStr = initialDate || new Date().toISOString().split('T')[0];
        setCandidateName(prefillCandidate?.candidateName || '');
        // Pre-select first interviewer if available so appointment creation is instant and never blocked
        const defaultInterviewer = interviewers && interviewers.length > 0 ? [interviewers[0]] : ['ทีมงานสัมภาษณ์ HR'];
        setSelectedInterviewers(defaultInterviewer);
        setPosition(prefillCandidate?.position || '');
        setDepartment(departments[0]?.name || '');
        setDate(todayStr);
        setStartTime('09:30');
        setEndTime('10:30');
        setPhone(prefillCandidate?.phone || '');
        setEmail(prefillCandidate?.email || '');
        setFormat('online');
        setLocationOrLink('https://meet.google.com/new');
        setStatus('pending');
        setScore(undefined);
        setNotes('');
      }
      setFormErrors({});
    }
  }, [isOpen, interviewToEdit, prefillCandidate, initialDate, departments, interviewers]);

  // Check if candidateName or phone matches any existing interviews
  const duplicateInterviews = useMemo(() => {
    if (!isOpen) return [];
    const cleanName = candidateName.trim().toLowerCase();
    const cleanDigits = phone.replace(/\D/g, '');

    if (!cleanName && cleanDigits.length < 8) return [];

    // If user is editing an existing appointment and hasn't changed candidate name or phone, don't trigger duplicate alert
    if (
      interviewToEdit &&
      (interviewToEdit.candidateName || '').trim().toLowerCase() === cleanName &&
      (interviewToEdit.phone || '').replace(/\D/g, '') === cleanDigits
    ) {
      return [];
    }

    return existingInterviews.filter((item) => {
      if (interviewToEdit && item.id === interviewToEdit.id) return false;

      const itemCleanName = (item.candidateName || '').trim().toLowerCase();
      const matchName = cleanName.length >= 2 && itemCleanName === cleanName;

      const itemCleanDigits = (item.phone || '').replace(/\D/g, '');
      const matchPhone = cleanDigits.length >= 8 && itemCleanDigits.length >= 8 && itemCleanDigits === cleanDigits;

      return matchName || matchPhone;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [isOpen, candidateName, phone, existingInterviews, interviewToEdit]);

  if (!isOpen) return null;

  // Add custom interviewer
  const handleAddCustomInterviewer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInterviewerInput.trim();
    if (!trimmed) return;
    if (!selectedInterviewers.includes(trimmed)) {
      setSelectedInterviewers((prev) => [...prev, trimmed]);
    }
    setCustomInterviewerInput('');
    setShowCustomInterviewerField(false);
  };

  // Remove interviewer chip
  const handleRemoveInterviewerChip = (person: string) => {
    setSelectedInterviewers((prev) => prev.filter((p) => p !== person));
  };

  // Check for conflicts across any selected interviewer
  const primaryInterviewer = selectedInterviewers[0] || 'HR Team';
  const conflict = checkTimeConflict(
    existingInterviews,
    date,
    startTime,
    endTime,
    primaryInterviewer,
    interviewToEdit?.id
  );

  const selectedDeptColor = getDepartmentColor(department, departments);

  // Form Validation
  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!candidateName.trim()) {
      errors.candidateName = 'กรุณากรอกชื่อ-นามสกุลผู้สมัคร';
    }
    if (!position.trim()) {
      errors.position = 'กรุณากรอกตำแหน่งที่สัมภาษณ์';
    }
    if (!date) {
      errors.date = 'กรุณาเลือกวันที่สัมภาษณ์';
    }
    if (!startTime) {
      errors.startTime = 'กรุณาระบุเวลาเริ่ม';
    }
    if (!endTime) {
      errors.endTime = 'กรุณาระบุเวลาสิ้นสุด';
    }
    // Required notes for failed or blacklist status
    if ((status === 'failed' || status === 'blacklist') && !notes.trim()) {
      errors.notes = 'กรณีสถานะไม่ผ่าน หรือ Blacklist จำเป็นต้องระบุข้อเสนอแนะ / สรุปผลการสัมภาษณ์ หรือเหตุผลประกอบ';
    }
    // If no interviewer is selected, fallback to the first available interviewer rather than hard-blocking
    if (selectedInterviewers.length === 0) {
      const fallback = interviewers && interviewers.length > 0 ? [interviewers[0]] : ['ทีมงานสัมภาษณ์ HR'];
      setSelectedInterviewers(fallback);
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const doSave = () => {
    const effectiveInterviewers = selectedInterviewers.length > 0
      ? selectedInterviewers
      : (interviewers && interviewers.length > 0 ? [interviewers[0]] : ['ทีมงานสัมภาษณ์ HR']);

    const effectiveScreeningId =
      interviewToEdit?.screeningId || prefillCandidate?.screeningId || '';

    const interviewData: Interview = {
      id: interviewToEdit ? interviewToEdit.id : `interview-${Date.now()}`,
      candidateName: candidateName.trim(),
      interviewerName: effectiveInterviewers.join(', '),
      interviewerNames: effectiveInterviewers,
      position: position.trim(),
      department: department || (departments[0]?.name || 'ทั่วไป'),
      departmentColor: selectedDeptColor,
      date,
      startTime,
      endTime,
      phone: phone.trim(),
      email: email.trim(),
      format,
      locationOrLink: locationOrLink.trim(),
      status,
      score: score !== undefined && !isNaN(score) ? score : undefined,
      notes: notes.trim(),
      screeningId: effectiveScreeningId,
      createdAt: interviewToEdit ? interviewToEdit.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(interviewData);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    // Requirement 2: If name or phone is duplicate, show popup with previous status
    if (duplicateInterviews.length > 0 && !duplicateApproved) {
      setShowDuplicateModal(true);
      return;
    }

    doSave();
  };

  const handleTestLink = () => {
    if (locationOrLink) {
      window.open(normalizeMeetingUrl(locationOrLink), '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        id="interview-modal-container"
        className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
                {interviewToEdit ? 'Edit Scheduled Session' : 'New Interview Session'}
              </span>
              <h2 className="text-xl font-bold text-slate-900">
                {interviewToEdit ? 'แก้ไขตารางนัดหมายสัมภาษณ์' : 'ลงตารางนัดหมายสัมภาษณ์ใหม่'}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          key={`form-session-${sessionKey}`}
          onSubmit={handleSubmit}
          autoComplete="off"
          className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto"
        >
          {/* Section 1: Candidate Info */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <User className="w-3.5 h-3.5 text-blue-600" />
              ข้อมูลผู้สมัคร (Candidate Details)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Candidate Full Name */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อ - นามสกุลผู้สมัคร <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-candidate-name"
                  type="text"
                  name={`cand_name_${sessionKey}`}
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={candidateName}
                  onChange={(e) => {
                    setCandidateName(e.target.value);
                    setDuplicateApproved(false);
                  }}
                  placeholder="กรอกชื่อและนามสกุลผู้สมัคร เช่น นายสมชาย ใจดี"
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
                {formErrors.candidateName && (
                  <p className="text-red-600 text-xs mt-1 font-medium">{formErrors.candidateName}</p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-400" />
                  เบอร์โทรติดต่อ <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-phone"
                  type="text"
                  name={`phone_${sessionKey}`}
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setDuplicateApproved(false);
                  }}
                  placeholder="เช่น 081-234-5678"
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-400" />
                  อีเมลผู้สมัคร
                </label>
                <input
                  id="input-email"
                  type="text"
                  name={`mail_${sessionKey}`}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="เช่น somchai@gmail.com (ถ้ามี)"
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
              </div>
            </div>

            {/* Live Duplicate Candidate Alert Banner */}
            {duplicateInterviews.length > 0 && (
              <div className="mt-2 p-3 bg-amber-50 border border-amber-300 rounded-xl flex items-start justify-between gap-3 text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <span>ตรวจพบประวัตินัดหมายซ้ำในระบบ ({duplicateInterviews.length} รายการ)</span>
                      {duplicateInterviews.some((d) => d.status === 'blacklist') && (
                        <span className="px-1.5 py-0.5 bg-zinc-900 text-rose-400 text-[10px] rounded font-bold">
                          ⛔ มีประวัติ Blacklist
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      ผู้สมัครนี้เคยลงตารางนัดแล้ว สถานะครั้งก่อนหน้า:{' '}
                      <strong className="underline text-slate-900">
                        {getStatusLabel(duplicateInterviews[0].status)}
                      </strong>{' '}
                      ({formatThaiDate(duplicateInterviews[0].date)})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDuplicateModal(true)}
                  className="px-2.5 py-1 text-xs font-bold bg-amber-200 hover:bg-amber-300 text-amber-950 rounded-lg shrink-0 transition-colors cursor-pointer"
                >
                  ดูข้อมูลซ้ำ
                </button>
              </div>
            )}
          </div>

          {/* Section 2: Position, Department & Multiple Interviewers */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Briefcase className="w-3.5 h-3.5 text-blue-600" />
              ตำแหน่ง, ฝ่าย & ผู้เข้าสัมภาษณ์ (Position & Interviewers)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Position Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ตำแหน่งที่สัมภาษณ์ <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-position"
                  type="text"
                  name={`pos_${sessionKey}`}
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="เช่น Senior Frontend Developer, HR Officer..."
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
                {formErrors.position && (
                  <p className="text-red-600 text-xs mt-1 font-medium">{formErrors.position}</p>
                )}
              </div>

              {/* Department: Select with color preview */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>แผนก / ฝ่าย (จากหน้าตั้งค่า)</span>
                  <span
                    className="text-[11px] px-2 py-0.2 rounded font-bold text-white shadow-2xs"
                    style={{ backgroundColor: selectedDeptColor }}
                  >
                    {department}
                  </span>
                </label>
                <select
                  id="select-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium cursor-pointer"
                >
                  {departments.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.color || '#2563EB'})
                    </option>
                  ))}
                  {department && !departments.some((d) => d.name === department) && (
                    <option value={department}>{department}</option>
                  )}
                </select>
              </div>

              {/* Dropdown Interviewers Selection (ดรอปดาวน์เลือกผู้เข้าสัมภาษณ์) */}
              <div className="sm:col-span-2 space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-600" />
                    <span>ผู้เข้าสัมภาษณ์ (เลือกจากดรอปดาวน์)</span>
                    <span className="text-red-600">*</span>
                  </label>
                  {selectedInterviewers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedInterviewers([])}
                      className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer underline"
                    >
                      ล้างผู้สัมภาษณ์ทั้งหมด ({selectedInterviewers.length})
                    </button>
                  )}
                </div>

                {/* Dropdown Selector */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    id="select-interviewer"
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      if (val === '__custom__') {
                        setShowCustomInterviewerField(true);
                        return;
                      }
                      if (!selectedInterviewers.includes(val)) {
                        setSelectedInterviewers((prev) => [...prev, val]);
                      }
                      if (formErrors.interviewers) {
                        setFormErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.interviewers;
                          return copy;
                        });
                      }
                    }}
                    className="flex-1 px-3 py-2.5 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium cursor-pointer"
                  >
                    <option value="">-- คลิกเลือกผู้สัมภาษณ์ --</option>
                    {interviewers.map((person) => {
                      const isChosen = selectedInterviewers.includes(person);
                      return (
                        <option key={person} value={person}>
                          {person} {isChosen ? '✓ (เลือกแล้ว)' : ''}
                        </option>
                      );
                    })}
                    <option value="__custom__">➕ พิมพ์ระบุชื่อผู้สัมภาษณ์อื่น...</option>
                  </select>

                  {!showCustomInterviewerField && (
                    <button
                      type="button"
                      onClick={() => setShowCustomInterviewerField(true)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors shrink-0 flex items-center justify-center gap-1 cursor-pointer border border-slate-200"
                    >
                      <Plus className="w-3.5 h-3.5 text-slate-600" />
                      <span>พิมพ์ชื่อเอง</span>
                    </button>
                  )}
                </div>

                {/* Custom interviewer inline add box */}
                {showCustomInterviewerField && (
                  <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <input
                      type="text"
                      value={customInterviewerInput}
                      onChange={(e) => setCustomInterviewerInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomInterviewer(e);
                        }
                      }}
                      placeholder="พิมพ์ชื่อผู้สัมภาษณ์เพิ่มเติม แล้วกด Enter..."
                      className="flex-1 px-3 py-1.5 text-xs bg-white rounded-lg border border-slate-300 font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomInterviewer}
                      disabled={!customInterviewerInput.trim()}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      เพิ่ม
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomInterviewerField(false);
                        setCustomInterviewerInput('');
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Selected Interviewers Badges */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    รายชื่อผู้เข้าสัมภาษณ์ที่เลือกไว้:
                  </span>
                  <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 bg-slate-50 rounded-xl border border-slate-200 items-center">
                    {selectedInterviewers.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">
                        (ยังไม่มีผู้เข้าสัมภาษณ์ - กรุณาคลิกเลือกจากดรอปดาวน์ด้านบน)
                      </span>
                    ) : (
                      selectedInterviewers.map((person) => (
                        <span
                          key={person}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-lg text-xs font-bold shadow-2xs"
                        >
                          <User className="w-3 h-3 text-indigo-600 shrink-0" />
                          <span>{person}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveInterviewerChip(person)}
                            className="hover:bg-indigo-200 p-0.5 rounded-full text-indigo-600 transition-colors ml-0.5 cursor-pointer"
                            title="ลบออก"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {formErrors.interviewers && (
                  <p className="text-red-600 text-xs font-medium">{formErrors.interviewers}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Schedule Date & Time Slot */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              วันและช่วงเวลาที่สัมภาษณ์ (Date & Time Window)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  วันที่สัมภาษณ์ <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-interview-date"
                  type="date"
                  required
                  autoComplete="off"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
                />
              </div>

              {/* Start Time */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เวลาเริ่มต้น <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-start-time"
                  type="time"
                  required
                  autoComplete="off"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
                />
              </div>

              {/* End Time */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เวลาสิ้นสุด <span className="text-red-600">*</span>
                </label>
                <input
                  id="input-end-time"
                  type="time"
                  required
                  autoComplete="off"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Time Conflict Alert */}
            {conflict.hasConflict && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <p className="font-bold">แจ้งเตือน: ช่วงเวลาสัมภาษณ์ชนกัน</p>
                  <p className="text-amber-800">
                    {conflict.message || 'ผู้สัมภาษณ์มีนัดอื่นอยู่แล้วในช่วงเวลานี้'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Format (Online / Onsite) & Meeting Link */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Video className="w-3.5 h-3.5 text-blue-600" />
              รูปแบบการสัมภาษณ์ & ลิงก์ประชุม (Format & Meeting Room)
            </h3>

            {/* Format Selection Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormat('online');
                  if (!locationOrLink || locationOrLink.includes('สำนักงาน')) {
                    setLocationOrLink('https://meet.google.com/new');
                  }
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'online'
                    ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600 ring-inset text-blue-950 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700 font-medium'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-blue-600" />
                  <span className="text-sm">ออนไลน์ (Google Meet / Zoom)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 font-normal">
                  พร้อมปุ่มกดเข้าห้องสัมภาษณ์จากหน้าปฏิทินทันที
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormat('onsite');
                  if (!locationOrLink || locationOrLink.includes('http')) {
                    setLocationOrLink('ห้องประชุม A (สำนักงานใหญ่ ชั้น 3)');
                  }
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'onsite'
                    ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600 ring-inset text-blue-950 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700 font-medium'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm">ออนไซต์ (On-site)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 font-normal">
                  สัมภาษณ์ที่สำนักงาน / ห้องประชุมบริษัท
                </p>
              </button>
            </div>

            {/* Location or Online Meeting Link Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {format === 'online' ? 'ลิงก์การประชุมออนไลน์' : 'สถานที่นัดหมาย / ห้องประชุม'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={locationOrLink}
                  onChange={(e) => setLocationOrLink(e.target.value)}
                  placeholder={
                    format === 'online'
                      ? 'เช่น https://meet.google.com/abc-defg-hij หรือ Zoom link...'
                      : 'เช่น ห้องสัมภาษณ์ 1 อาคารสำนักงานใหญ่ ชั้น 4'
                  }
                  className="flex-1 px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
                {format === 'online' && locationOrLink && (
                  <button
                    type="button"
                    onClick={handleTestLink}
                    className="px-3 py-2 bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                  >
                    <span>ทดสอบลิงก์</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 5: Status, Score & Feedback Notes */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              สถานะ & สรุปผลการประเมิน (Status & Evaluation)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Interview Status */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  สถานะการสัมภาษณ์
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InterviewStatus)}
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-semibold cursor-pointer"
                >
                  <option value="pending">⏳ รอดำเนินการ (Pending)</option>
                  <option value="passed">✅ ผ่านการสัมภาษณ์ (Passed)</option>
                  <option value="comparing">⚖️ รอเปรียบเทียบ (Hold)</option>
                  <option value="failed">❌ ไม่ผ่านการสัมภาษณ์ (Failed)</option>
                  <option value="blacklist">⛔ แบล็กลิสต์ (Blacklist)</option>
                  <option value="cancelled">🚫 ยกเลิก / สละสิทธิ์ (Cancelled)</option>
                </select>
              </div>

              {/* Score Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  คะแนนการสัมภาษณ์ (เต็ม 100 คะแนน)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={score !== undefined ? score : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setScore(val === '' ? undefined : Number(val));
                  }}
                  placeholder="เช่น 85 (เว้นว่างได้)"
                  className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
                />
              </div>

              {/* Feedback / Summary Notes */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between flex-wrap gap-1">
                  <span>บันทึกข้อเสนอแนะ / สรุปผลการสัมภาษณ์</span>
                  {(status === 'failed' || status === 'blacklist') && (
                    <span className="text-rose-600 font-bold text-[11px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                      * บังคับระบุเหตุผล (กรณีไม่ผ่านหรือ Blacklist)
                    </span>
                  )}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    if (formErrors.notes) {
                      setFormErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.notes;
                        return copy;
                      });
                    }
                  }}
                  placeholder={
                    status === 'failed' || status === 'blacklist'
                      ? 'กรุณาระบุเหตุผลที่ไม่ผ่าน หรือข้อเสนอแนะ/เหตุผล Blacklist (จำเป็นต้องระบุ)...'
                      : 'บันทึกข้อเสนอแนะ / สรุปผลหลังสัมภาษณ์จบ เช่น จุดเด่น, ประสบการณ์, ทัศนคติ หรือความเห็นของคณะกรรมการ...'
                  }
                  className={`w-full px-3 py-2 text-sm bg-white rounded-lg border font-medium text-slate-900 focus:outline-none focus:ring-2 ${
                    formErrors.notes
                      ? 'border-rose-500 focus:ring-rose-500 bg-rose-50/20 ring-1 ring-rose-500'
                      : 'border-slate-300 focus:ring-blue-500'
                  }`}
                />
                {formErrors.notes && (
                  <p className="text-rose-600 text-xs font-bold mt-1 flex items-center gap-1">
                    <span>⚠️ {formErrors.notes}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="pt-2 flex items-center justify-between gap-3">
            {interviewToEdit && onRequestDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (interviewToEdit) {
                    onRequestDelete(interviewToEdit);
                  }
                }}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบนัดหมายนี้</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{interviewToEdit ? 'บันทึกการแก้ไข' : 'บันทึกนัดหมาย'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Duplicate Candidate Confirmation Popup Modal */}
      {showDuplicateModal && (
        <div className="fixed inset-0 z-60 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            id="duplicate-candidate-modal"
            className="bg-white w-full max-w-lg rounded-2xl border-2 border-amber-400 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-amber-50 border-b border-amber-200 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider block">
                  แจ้งเตือนข้อมูลผู้สมัครซ้ำ (Duplicate Warning)
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  พบชื่อ-นามสกุล หรือเบอร์โทรศัพท์นี้ในระบบแล้ว
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  ชื่อ: <strong className="text-slate-900">{candidateName}</strong> | เบอร์: <strong className="text-slate-900">{phone || '-'}</strong>
                </p>
              </div>
            </div>

            {/* Modal Body - List of duplicate records */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 bg-slate-50/50 flex-1">
              <p className="text-xs font-bold text-slate-700">
                ประวัติการนัดหมายสัมภาษณ์ที่เคยบันทึกไว้ก่อนหน้า ({duplicateInterviews.length} รายการ):
              </p>

              {duplicateInterviews.map((prev, idx) => {
                const isBlacklist = prev.status === 'blacklist';
                const isFailed = prev.status === 'failed';
                const isPassed = prev.status === 'passed';

                return (
                  <div
                    key={prev.id || idx}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isBlacklist
                        ? 'bg-rose-950/5 border-rose-600 ring-1 ring-rose-500/20'
                        : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    {/* Header: Date & Previous Status */}
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        {formatThaiDate(prev.date, true)} ({prev.startTime} - {prev.endTime} น.)
                      </span>

                      {/* Status Badge */}
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1 ${
                          isBlacklist
                            ? 'bg-zinc-900 text-rose-400 border border-rose-600 animate-pulse'
                            : isPassed
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : isFailed
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : prev.status === 'comparing'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-blue-100 text-blue-800 border border-blue-300'
                        }`}
                      >
                        {isBlacklist && <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />}
                        สถานะครั้งที่แล้ว: {getStatusLabel(prev.status)}
                      </span>
                    </div>

                    {/* Position & Department */}
                    <div className="text-xs text-slate-700 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>ตำแหน่งเดิม: <strong className="text-slate-900">{prev.position}</strong></span>
                        {prev.department && (
                          <span className="text-slate-500">({prev.department})</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>ผู้สัมภาษณ์เดิม: <strong className="text-slate-800">{prev.interviewerName || (prev.interviewerNames ? prev.interviewerNames.join(', ') : '-')}</strong></span>
                      </div>

                      {prev.notes && (
                        <div className="mt-1.5 p-2 bg-slate-100/80 rounded-lg text-[11px] text-slate-700 border border-slate-200">
                          <strong className="text-slate-900">บันทึกเดิม:</strong> {prev.notes}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  // ปุ่มปิด หมายถึงยืนยันข้อมูลเก่า ไม่นัดเพิ่มเติม
                  setShowDuplicateModal(false);
                  onClose();
                }}
                className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 order-2 sm:order-1"
                title="ปิดและยกเลิกการนัดหมายนี้ ยืนยันตามประวัติเดิม"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>ปิด (ยืนยันข้อมูลเก่า ไม่นัดเพิ่มเติม)</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end order-1 sm:order-2">
                <button
                  type="button"
                  onClick={() => setShowDuplicateModal(false)}
                  className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  ย้อนกลับไปแก้ไข
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // ปุ่มลงตารางนัดใหม่ จึงจะสามารถบันทึกซ้ำได้
                    setDuplicateApproved(true);
                    setShowDuplicateModal(false);
                    doSave();
                  }}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>ลงตารางนัดใหม่ (บันทึกนัดหมายเพิ่ม)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
