import React, { useState } from 'react';
import {
  Building2,
  Users,
  Plus,
  Trash2,
  RotateCcw,
  Check,
  ShieldAlert,
  Pencil,
  X,
  Palette,
  Briefcase,
  Calendar,
  Clock,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { DepartmentItem, JobVacancy } from '../types';
import {
  PRESET_DEPARTMENTS_WITH_COLOR,
  PRESET_INTERVIEWERS,
  PRESET_COLOR_PALETTES,
  getDepartmentColor,
} from '../data/mockData';
import { calculateDaysVacant, formatThaiDate } from '../utils/dateUtils';

interface SettingsViewProps {
  departments: DepartmentItem[];
  setDepartments: React.Dispatch<React.SetStateAction<DepartmentItem[]>>;
  interviewers: string[];
  setInterviewers: React.Dispatch<React.SetStateAction<string[]>>;
  vacancies?: JobVacancy[];
  onUpdateVacancies?: (vacancies: JobVacancy[]) => void;
  onUpdateDepartments?: (depts: DepartmentItem[]) => void;
  onUpdateInterviewers?: (interviewers: string[]) => void;
  onResetDefaultsSettings?: () => void;
  onOpenClearModal?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  departments,
  setDepartments,
  interviewers,
  setInterviewers,
  vacancies = [],
  onUpdateVacancies,
  onUpdateDepartments,
  onUpdateInterviewers,
  onResetDefaultsSettings,
  onOpenClearModal,
}) => {
  // Passcode gate state (Passcode: 6810074)
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const handleVerifyPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim() === '6810074') {
      setIsUnlocked(true);
      setPasscodeError('');
    } else {
      setPasscodeError('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
    }
  };

  // Add new department state
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentColor, setNewDepartmentColor] = useState('#2563EB');

  // Edit department state
  const [editingDeptIndex, setEditingDeptIndex] = useState<number | null>(null);
  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptColor, setEditDeptColor] = useState('#2563EB');

  // Add new interviewer state
  const [newInterviewer, setNewInterviewer] = useState('');

  // Edit interviewer state
  const [editingInterviewerIndex, setEditingInterviewerIndex] = useState<number | null>(null);
  const [editInterviewerName, setEditInterviewerName] = useState('');

  // Job Vacancy state
  const todayStr = new Date().toISOString().split('T')[0];
  const [newVacancyDept, setNewVacancyDept] = useState(departments[0]?.name || '');
  const [newVacancyPosition, setNewVacancyPosition] = useState('');
  const [newVacancyQuota, setNewVacancyQuota] = useState(1);
  const [newVacancySince, setNewVacancySince] = useState(todayStr);
  const [newVacancyNotes, setNewVacancyNotes] = useState('');

  // Edit Job Vacancy state
  const [editingVacancyId, setEditingVacancyId] = useState<string | null>(null);
  const [editVacancyDept, setEditVacancyDept] = useState('');
  const [editVacancyPosition, setEditVacancyPosition] = useState('');
  const [editVacancyQuota, setEditVacancyQuota] = useState(1);
  const [editVacancySince, setEditVacancySince] = useState(todayStr);
  const [editVacancyStatus, setEditVacancyStatus] = useState<'open' | 'filled'>('open');
  const [editVacancyNotes, setEditVacancyNotes] = useState('');
  const [vacancyToast, setVacancyToast] = useState<{ message: string; isClosing: boolean } | null>(null);
  const [vacancyToDelete, setVacancyToDelete] = useState<JobVacancy | null>(null);
  const [interviewerToDelete, setInterviewerToDelete] = useState<{ index: number; name: string } | null>(null);
  const [showResetDefaultsModal, setShowResetDefaultsModal] = useState(false);

  const showNotice = (message: string, isClosing = false) => {
    setVacancyToast({ message, isClosing });
    setTimeout(() => setVacancyToast(null), 3500);
  };

  // Handle Add Vacancy
  const handleAddVacancy = (e: React.FormEvent) => {
    e.preventDefault();
    const pos = newVacancyPosition.trim();
    if (!pos) return;

    const dept = newVacancyDept || departments[0]?.name || 'ทั่วไป';
    const newVac: JobVacancy = {
      id: `vac-${Date.now()}`,
      department: dept,
      position: pos,
      quota: Math.max(1, Number(newVacancyQuota) || 1),
      vacantSince: newVacancySince || todayStr,
      status: 'open',
      notes: newVacancyNotes.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [newVac, ...vacancies];
    if (onUpdateVacancies) onUpdateVacancies(updated);

    setNewVacancyPosition('');
    setNewVacancyQuota(1);
    setNewVacancyNotes('');
    setVacancyToast({
      message: `เพิ่มตำแหน่ง "${pos}" เรียบร้อยแล้ว`,
      isClosing: false,
    });
    setTimeout(() => setVacancyToast(null), 3500);
  };

  // Start Edit Vacancy
  const handleStartEditVacancy = (vac: JobVacancy) => {
    setEditingVacancyId(vac.id);
    setEditVacancyDept(vac.department);
    setEditVacancyPosition(vac.position);
    setEditVacancyQuota(vac.quota);
    setEditVacancySince(vac.vacantSince);
    setEditVacancyStatus(vac.status);
    setEditVacancyNotes(vac.notes || '');
  };

  // Save Edit Vacancy
  const handleSaveEditVacancy = (id: string) => {
    const today = new Date().toISOString().split('T')[0];
    const updated = vacancies.map((item) => {
      if (item.id === id) {
        let closedAt = item.closedAt;
        let vacantSince = editVacancySince;

        // If changed from open to filled, stop day count
        if (editVacancyStatus !== 'open' && item.status === 'open') {
          closedAt = today;
        } else if (editVacancyStatus === 'open' && item.status !== 'open') {
          // Re-opened: restart counting from today!
          vacantSince = today;
          closedAt = undefined;
        }

        return {
          ...item,
          department: editVacancyDept,
          position: editVacancyPosition.trim() || item.position,
          quota: Math.max(1, Number(editVacancyQuota) || 1),
          vacantSince,
          status: editVacancyStatus,
          closedAt,
          notes: editVacancyNotes.trim(),
          updatedAt: new Date().toISOString(),
        };
      }
      return item;
    });

    if (onUpdateVacancies) onUpdateVacancies(updated);
    setEditingVacancyId(null);
  };

  // Set explicit status for vacancy: 'open' or 'filled' (Instant toggle, no iframe-blocking confirm)
  const handleSetVacancyStatus = (vac: JobVacancy, targetStatus: 'open' | 'filled') => {
    if (vac.status === targetStatus) return;
    const today = new Date().toISOString().split('T')[0];

    if (targetStatus === 'filled') {
      const updated: JobVacancy[] = vacancies.map((item) => {
        if (item.id === vac.id) {
          return {
            ...item,
            status: 'filled' as const,
            closedAt: today,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
      if (onUpdateVacancies) onUpdateVacancies(updated);
      setVacancyToast({
        message: `ปิดรับสมัครตำแหน่ง "${vac.position}" เรียบร้อยแล้ว (หยุดนับวันสรรหา ณ วันนี้)`,
        isClosing: true,
      });
      setTimeout(() => setVacancyToast(null), 4000);
    } else {
      const updated: JobVacancy[] = vacancies.map((item) => {
        if (item.id === vac.id) {
          return {
            ...item,
            status: 'open' as const,
            vacantSince: today, // Restart day count fresh from today!
            closedAt: undefined, // Clear closedAt
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
      if (onUpdateVacancies) onUpdateVacancies(updated);
      setVacancyToast({
        message: `เปิดรับสมัครใหม่ตำแหน่ง "${vac.position}" เรียบร้อยแล้ว (เริ่มนับ 0 วันจากวันนี้)`,
        isClosing: false,
      });
      setTimeout(() => setVacancyToast(null), 4000);
    }
  };

  // Delete Vacancy modal trigger
  const handleDeleteVacancy = (vac: JobVacancy) => {
    setVacancyToDelete(vac);
  };

  const handleConfirmDeleteVacancy = () => {
    if (!vacancyToDelete) return;
    const updated = vacancies.filter((v) => v.id !== vacancyToDelete.id);
    if (onUpdateVacancies) onUpdateVacancies(updated);
    setVacancyToDelete(null);
  };

  // Handle Add Department
  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDepartmentName.trim();
    if (!trimmed) return;

    if (departments.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())) {
      showNotice(`มีฝ่าย "${trimmed}" ในระบบอยู่แล้ว`, true);
      return;
    }

    const newItem: DepartmentItem = {
      name: trimmed,
      color: newDepartmentColor || '#2563EB',
    };

    const updated = [...departments, newItem];
    setDepartments(updated);
    if (onUpdateDepartments) onUpdateDepartments(updated);
    setNewDepartmentName('');
    // Pick next color from palette for convenience
    const nextColorIndex = (departments.length + 1) % PRESET_COLOR_PALETTES.length;
    setNewDepartmentColor(PRESET_COLOR_PALETTES[nextColorIndex]);
  };

  // Start Editing Department
  const handleStartEditDept = (dept: DepartmentItem, index: number) => {
    setEditingDeptIndex(index);
    setEditDeptName(dept.name);
    setEditDeptColor(dept.color || '#2563EB');
  };

  // Save Edited Department
  const handleSaveEditDept = (index: number) => {
    const trimmed = editDeptName.trim();
    if (!trimmed) return;

    // Check duplicate if name changed
    const duplicate = departments.some(
      (d, i) => i !== index && d.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showNotice(`มีฝ่าย "${trimmed}" ในระบบอยู่แล้ว`, true);
      return;
    }

    const updated = [...departments];
    updated[index] = {
      ...updated[index],
      name: trimmed,
      color: editDeptColor || '#2563EB',
    };

    setDepartments(updated);
    if (onUpdateDepartments) onUpdateDepartments(updated);
    setEditingDeptIndex(null);
  };

  // Cancel Editing Department
  const handleCancelEditDept = () => {
    setEditingDeptIndex(null);
  };

  // Handle Delete Department
  const handleDeleteDepartment = (indexToDelete: number) => {
    if (departments.length <= 1) {
      return;
    }
    const updated = departments.filter((_, idx) => idx !== indexToDelete);
    setDepartments(updated);
    if (onUpdateDepartments) onUpdateDepartments(updated);
    if (editingDeptIndex === indexToDelete) {
      setEditingDeptIndex(null);
    }
  };

  // Handle Add Interviewer
  const handleAddInterviewer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newInterviewer.trim();
    if (!trimmed) return;

    if (interviewers.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      showNotice(`มีผู้สัมภาษณ์ "${trimmed}" ในระบบอยู่แล้ว`, true);
      return;
    }

    const updated = [...interviewers, trimmed];
    setInterviewers(updated);
    if (onUpdateInterviewers) onUpdateInterviewers(updated);
    setNewInterviewer('');
  };

  // Start Editing Interviewer
  const handleStartEditInterviewer = (person: string, index: number) => {
    setEditingInterviewerIndex(index);
    setEditInterviewerName(person);
  };

  // Save Edited Interviewer
  const handleSaveEditInterviewer = (index: number) => {
    const trimmed = editInterviewerName.trim();
    if (!trimmed) return;

    const duplicate = interviewers.some(
      (p, i) => i !== index && p.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showNotice(`มีชื่อ "${trimmed}" ในระบบอยู่แล้ว`, true);
      return;
    }

    const updated = [...interviewers];
    updated[index] = trimmed;
    setInterviewers(updated);
    if (onUpdateInterviewers) onUpdateInterviewers(updated);
    setEditingInterviewerIndex(null);
  };

  // Cancel Editing Interviewer
  const handleCancelEditInterviewer = () => {
    setEditingInterviewerIndex(null);
  };

  // Handle Delete Interviewer
  const handleDeleteInterviewer = (indexToDelete: number) => {
    if (interviewers.length <= 1) {
      showNotice('ระบบต้องมีรายชื่อผู้สัมภาษณ์อย่างน้อย 1 ท่าน', true);
      return;
    }

    const personName = interviewers[indexToDelete];
    setInterviewerToDelete({ index: indexToDelete, name: personName });
  };

  const handleConfirmDeleteInterviewer = () => {
    if (!interviewerToDelete) return;
    const { index } = interviewerToDelete;
    const updated = interviewers.filter((_, idx) => idx !== index);
    setInterviewers(updated);
    if (onUpdateInterviewers) onUpdateInterviewers(updated);
    if (editingInterviewerIndex === index) {
      setEditingInterviewerIndex(null);
    }
    setInterviewerToDelete(null);
  };

  // Reset to default presets
  const handleResetDefaults = () => {
    setShowResetDefaultsModal(true);
  };

  const handleConfirmResetDefaults = () => {
    setShowResetDefaultsModal(false);
    if (onResetDefaultsSettings) {
      onResetDefaultsSettings();
    } else {
      setDepartments(PRESET_DEPARTMENTS_WITH_COLOR);
      setInterviewers(PRESET_INTERVIEWERS);
      if (onUpdateDepartments) onUpdateDepartments(PRESET_DEPARTMENTS_WITH_COLOR);
      if (onUpdateInterviewers) onUpdateInterviewers(PRESET_INTERVIEWERS);
    }
  };

  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto my-12 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shadow-xs mb-4">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              กรุณาใส่รหัสผ่านเพื่อเข้าใช้งาน
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              ส่วนการตั้งค่าระบบต้องยืนยันรหัสความปลอดภัยก่อนเข้าถึง
            </p>
          </div>

          <form onSubmit={handleVerifyPasscode} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                รหัสผ่านเข้าใช้งาน
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    if (passcodeError) setPasscodeError('');
                  }}
                  autoFocus
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all tracking-widest text-center"
                />
              </div>
              {passcodeError && (
                <p className="text-xs text-rose-600 font-semibold mt-2 text-center">
                  {passcodeError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>ยืนยันเข้าสู่ระบบตั้งค่า</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
            System Configuration & Department Themes
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            การตั้งค่าระบบ (Settings)
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl font-medium">
            จัดการฝ่าย/แผนก พร้อมกำหนดโค้ดสีประจำฝ่ายเพื่อแยกสีบนปฏิทิน และจัดการรายชื่อผู้สัมภาษณ์ (สามารถกดไอคอนดินสอเพื่อแก้ไข หรือถังขยะเพื่อลบ)
          </p>
        </div>

        <button
          onClick={handleResetDefaults}
          className="self-start md:self-center px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>รีเซ็ตเป็นค่าเริ่มต้น</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Manage Departments with Colors & Edit Pencil */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    ฝ่าย / แผนก & กำหนดสี (Departments)
                  </h3>
                  <span className="text-xs font-semibold text-slate-400">
                    ทั้งหมด {departments.length} ฝ่าย
                  </span>
                </div>
              </div>
            </div>

            {/* Add New Department Form with Color Selector */}
            <form onSubmit={handleAddDepartment} autoComplete="off" className="space-y-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200/80">
              <label className="block text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>เพิ่มฝ่ายใหม่ & กำหนดโค้ดสี</span>
                {newDepartmentName.trim() && (
                  <span
                    className="text-[11px] px-2 py-0.5 rounded font-bold text-white shadow-2xs"
                    style={{ backgroundColor: newDepartmentColor }}
                  >
                    ตัวอย่าง: {newDepartmentName.trim()}
                  </span>
                )}
              </label>

              {/* Department Name Input */}
              <div>
                <input
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={newDepartmentName}
                  onChange={(e) => setNewDepartmentName(e.target.value)}
                  placeholder="กรอกชื่อฝ่าย เช่น Business Development, AI Research..."
                  className="w-full px-3 py-2 text-sm bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900 transition-colors"
                />
              </div>

              {/* Color Selection: Swatches + Color Input + Hex Code */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-blue-600" />
                    เลือกสีประจำฝ่าย (สำหรับแถบสีบนปฏิทิน)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={newDepartmentColor}
                      onChange={(e) => setNewDepartmentColor(e.target.value)}
                      className="w-7 h-7 p-0 border border-slate-300 rounded cursor-pointer"
                      title="คลิกเพื่อเลือกสีอิสระ"
                    />
                    <input
                      type="text"
                      value={newDepartmentColor}
                      onChange={(e) => setNewDepartmentColor(e.target.value)}
                      placeholder="#2563EB"
                      maxLength={7}
                      className="w-20 px-2 py-1 text-xs font-mono font-bold uppercase rounded border border-slate-300 bg-white text-slate-800"
                    />
                  </div>
                </div>

                {/* Color Palette Chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PRESET_COLOR_PALETTES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewDepartmentColor(color)}
                      style={{ backgroundColor: color }}
                      title={color}
                      className={`w-6 h-6 rounded-full transition-transform hover:scale-110 flex items-center justify-center cursor-pointer shadow-2xs ${
                        newDepartmentColor.toLowerCase() === color.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                          : ''
                      }`}
                    >
                      {newDepartmentColor.toLowerCase() === color.toLowerCase() && (
                        <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={!newDepartmentName.trim()}
                  className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>บันทึกเพิ่มฝ่ายใหม่</span>
                </button>
              </div>
            </form>

            {/* List of Departments with Edit Pencil and Delete Trash */}
            <div className="space-y-2 pt-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                รายการฝ่ายในระบบ (กด <Pencil className="w-3 h-3 inline text-blue-600" /> เพื่อแก้ไข หรือ <Trash2 className="w-3 h-3 inline text-rose-500" /> เพื่อลบ)
              </label>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-[380px] overflow-y-auto">
                {departments.map((dept, idx) => {
                  const isEditing = editingDeptIndex === idx;

                  if (isEditing) {
                    return (
                      <div
                        key={idx}
                        className="p-3 bg-blue-50/50 border-2 border-blue-400 rounded-lg space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-700">
                            แก้ไขข้อมูลฝ่าย #{idx + 1}
                          </span>
                          <span
                            className="text-[11px] px-2 py-0.5 rounded font-bold text-white"
                            style={{ backgroundColor: editDeptColor }}
                          >
                            ตัวอย่างแถบสี
                          </span>
                        </div>

                        {/* Name Input */}
                        <input
                          type="text"
                          value={editDeptName}
                          onChange={(e) => setEditDeptName(e.target.value)}
                          placeholder="ชื่อฝ่าย..."
                          className="w-full px-3 py-1.5 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
                        />

                        {/* Color Selector */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {PRESET_COLOR_PALETTES.slice(0, 8).map((color) => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => setEditDeptColor(color)}
                                style={{ backgroundColor: color }}
                                className={`w-5 h-5 rounded-full shadow-2xs cursor-pointer ${
                                  editDeptColor.toLowerCase() === color.toLowerCase()
                                    ? 'ring-2 ring-offset-1 ring-slate-900'
                                    : ''
                                }`}
                              />
                            ))}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="color"
                              value={editDeptColor}
                              onChange={(e) => setEditDeptColor(e.target.value)}
                              className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer"
                            />
                            <input
                              type="text"
                              value={editDeptColor}
                              onChange={(e) => setEditDeptColor(e.target.value)}
                              maxLength={7}
                              className="w-18 px-1.5 py-0.5 text-xs font-mono font-bold uppercase rounded border border-slate-300 bg-white"
                            />
                          </div>
                        </div>

                        {/* Save & Cancel Actions */}
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleCancelEditDept}
                            className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>ยกเลิก</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditDept(idx)}
                            disabled={!editDeptName.trim()}
                            className="px-3.5 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>บันทึกการแก้ไข</span>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Department Color Pill Badge */}
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs border border-white"
                          style={{ backgroundColor: dept.color || '#2563EB' }}
                          title={`โค้ดสี: ${dept.color || '#2563EB'}`}
                        />
                        <span className="text-xs font-mono text-slate-400 w-5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-semibold text-slate-800 truncate">
                          {dept.name}
                        </span>
                        <span
                          className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded text-slate-500 bg-slate-100 hidden sm:inline"
                        >
                          {dept.color || '#2563EB'}
                        </span>
                      </div>

                      {/* Action Icons: Edit Pencil & Delete Trash */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditDept(dept, idx)}
                          title={`แก้ไขฝ่ายและสี ${dept.name}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDepartment(idx)}
                          title={`ลบฝ่าย ${dept.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="text-xs text-blue-900 bg-blue-50/80 p-3 rounded-xl border border-blue-100 flex items-center gap-2 mt-4 font-medium">
            <Check className="w-4 h-4 text-blue-600 shrink-0" />
            <span>สีและชื่อฝ่ายจะแสดงเป็นแถบหัวปฏิทิน และเป็นสีเส้นขอบตารางนัดหมายตามฝ่ายโดยอัตโนมัติ</span>
          </div>
        </div>

        {/* Section 2: Manage Interviewers with Edit Pencil & Delete */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    ผู้สัมภาษณ์ / คณะกรรมการ (Interviewers)
                  </h3>
                  <span className="text-xs font-semibold text-slate-400">
                    ทั้งหมด {interviewers.length} ท่าน
                  </span>
                </div>
              </div>
            </div>

            {/* Add New Interviewer Form */}
            <form onSubmit={handleAddInterviewer} autoComplete="off" className="space-y-2 p-4 bg-slate-50/70 rounded-xl border border-slate-200/80">
              <label className="block text-xs font-bold text-slate-800">
                เพิ่มรายชื่อผู้สัมภาษณ์ใหม่
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={newInterviewer}
                  onChange={(e) => setNewInterviewer(e.target.value)}
                  placeholder="เช่น คุณกฤษฎา (Managing Director)..."
                  className="flex-1 px-3 py-2 text-sm bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900 transition-colors"
                />
                <button
                  type="submit"
                  disabled={!newInterviewer.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1 shrink-0 shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่ม</span>
                </button>
              </div>
            </form>

            {/* List of Interviewers with Edit Pencil & Delete */}
            <div className="space-y-2 pt-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                รายชื่อผู้สัมภาษณ์ในระบบ (กด <Pencil className="w-3 h-3 inline text-blue-600" /> เพื่อแก้ไข หรือ <Trash2 className="w-3 h-3 inline text-rose-500" /> เพื่อลบ)
              </label>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-[380px] overflow-y-auto">
                {interviewers.map((person, idx) => {
                  const isEditing = editingInterviewerIndex === idx;

                  if (isEditing) {
                    return (
                      <div
                        key={idx}
                        className="p-3 bg-blue-50/50 border-2 border-blue-400 rounded-lg space-y-2"
                      >
                        <span className="text-xs font-bold text-blue-700">
                          แก้ไขชื่อผู้สัมภาษณ์ #{idx + 1}
                        </span>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editInterviewerName}
                            onChange={(e) => setEditInterviewerName(e.target.value)}
                            placeholder="ชื่อผู้สัมภาษณ์..."
                            className="flex-1 px-3 py-1.5 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={handleCancelEditInterviewer}
                            className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                            title="ยกเลิก"
                          >
                            <X className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditInterviewer(idx)}
                            disabled={!editInterviewerName.trim()}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>บันทึก</span>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-mono text-slate-400 w-5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-semibold text-slate-800 truncate">
                          {person}
                        </span>
                      </div>

                      {/* Action Icons: Edit Pencil & Delete Trash */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditInterviewer(person, idx)}
                          title={`แก้ไขชื่อ ${person}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInterviewer(idx)}
                          title={`ลบผู้สัมภาษณ์ ${person}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="text-xs text-blue-900 bg-blue-50/80 p-3 rounded-xl border border-blue-100 flex items-center gap-2 mt-4 font-medium">
            <Check className="w-4 h-4 text-blue-600 shrink-0" />
            <span>สามารถเลือกผู้สัมภาษณ์ได้พร้อมกันหลายท่านในแบบฟอร์มลงตารางนัดหมาย</span>
          </div>
        </div>
      </div>

      {/* Section 3: Job Vacancy Management */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <span>จัดการตำแหน่งที่ว่าง (Job Vacancies)</span>
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 text-xs font-bold rounded-full">
                  {vacancies.length} ตำแหน่ง
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ลงข้อมูลตำแหน่งที่ว่าง กำหนดฝ่าย ตำแหน่ง อัตรา และวันที่เปิดรับ เพื่อติดตามระยะเวลาที่ตำแหน่งว่างและสรุปในแดชบอร์ด
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left Column (ครึ่งซ้าย): แบบฟอร์มบันทึกตำแหน่งว่างใหม่ */}
          <div className="space-y-3">
            <form onSubmit={handleAddVacancy} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/80">
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                <span>บันทึกตำแหน่งว่างใหม่</span>
              </h3>

              <div className="space-y-3">
                {/* Department & Position */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ฝ่ายที่เปิดรับ <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={newVacancyDept}
                      onChange={(e) => setNewVacancyDept(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 cursor-pointer"
                    >
                      {departments.map((dept) => (
                        <option key={dept.name} value={dept.name}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ชื่อตำแหน่ง <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newVacancyPosition}
                      onChange={(e) => setNewVacancyPosition(e.target.value)}
                      placeholder="เช่น ผู้จัดการฝ่ายขาย, HR"
                      className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900"
                    />
                  </div>
                </div>

                {/* Quota & Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      จำนวนอัตรา <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="999"
                      required
                      value={newVacancyQuota}
                      onChange={(e) => setNewVacancyQuota(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ว่างตั้งแต่ / วันเปิดรับ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={newVacancySince}
                      onChange={(e) => setNewVacancySince(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    หมายเหตุ / คุณสมบัติย่อ (เว้นว่างได้)
                  </label>
                  <input
                    type="text"
                    value={newVacancyNotes}
                    onChange={(e) => setNewVacancyNotes(e.target.value)}
                    placeholder="เช่น ด่วนมาก, ประสบการณ์ 1 ปีขึ้นไป"
                    className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900"
                  />
                </div>

                {/* Submit Button */}
                <div className="pt-1">
                  <button
                    type="submit"
                    className="w-full px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-98 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>บันทึกตำแหน่งว่าง</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Right Column (ครึ่งขวา): รายการตำแหน่งที่ว่างทั้งหมด */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
              <span>รายการตำแหน่งที่ว่างทั้งหมด ({vacancies.length})</span>
              <span className="text-slate-400 font-normal lowercase">
                รวม {vacancies.reduce((acc, v) => acc + (Number(v.quota) || 1), 0)} อัตรา
              </span>
            </h3>

            {/* Guide Tip for HR on Open/Close & Days Counting */}
            <div className="p-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-[11px] text-blue-900 leading-relaxed flex items-start gap-2">
              <span className="text-blue-600 font-bold shrink-0 mt-0.5">💡 การนับวัน:</span>
              <div>
                เมื่อมีผู้ผ่านสัมภาษณ์ เจ้าหน้าที่มากด <strong className="text-amber-800 font-bold">"ปิดรับสมัคร"</strong> เพื่อสิ้นสุดและหยุดนับวันสรรหา | หากบุคคลดังกล่าวลาออกหรือต้องการรับใหม่ ให้กด <strong className="text-emerald-800 font-bold">"เปิดรับสมัคร"</strong> ระบบจะเริ่มนับวันใหม่จากวันที่กดเปิดทันที
              </div>
            </div>

            {/* Real-time status feedback banner */}
            {vacancyToast && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all shadow-2xs ${
                  vacancyToast.isClosing
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{vacancyToast.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVacancyToast(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {vacancies.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                ยังไม่มีข้อมูลตำแหน่งว่างในระบบ สามารถบันทึกตำแหน่งที่เปิดรับได้จากแบบฟอร์มด้านซ้าย
              </div>
            ) : (
              <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white shadow-2xs pr-0.5">
                {vacancies.map((vac) => {
                  const isEditing = editingVacancyId === vac.id;
                  const isClosed = vac.status !== 'open';
                  const daysVacant = calculateDaysVacant(
                    vac.vacantSince,
                    isClosed ? (vac.closedAt || vac.updatedAt?.split('T')[0]) : undefined
                  );
                  const deptColor = getDepartmentColor(vac.department, departments);

                  if (isEditing) {
                    return (
                      <div key={vac.id} className="p-4 bg-indigo-50/50 space-y-3">
                        <div className="text-xs font-bold text-indigo-900">แก้ไขข้อมูลตำแหน่งว่าง:</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">ฝ่าย</label>
                            <select
                              value={editVacancyDept}
                              onChange={(e) => setEditVacancyDept(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white rounded-lg border border-slate-300 font-semibold"
                            >
                              {departments.map((d) => (
                                <option key={d.name} value={d.name}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">ตำแหน่ง</label>
                            <input
                              type="text"
                              value={editVacancyPosition}
                              onChange={(e) => setEditVacancyPosition(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white rounded-lg border border-slate-300 font-medium"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">อัตรา</label>
                            <input
                              type="number"
                              min="1"
                              value={editVacancyQuota}
                              onChange={(e) => setEditVacancyQuota(Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-full px-2.5 py-1.5 text-xs bg-white rounded-lg border border-slate-300 font-medium"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">ว่างตั้งแต่เมื่อไหร่</label>
                            <input
                              type="date"
                              value={editVacancySince}
                              onChange={(e) => setEditVacancySince(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white rounded-lg border border-slate-300 font-medium"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-slate-700">สถานะตำแหน่ง:</label>
                            <select
                              value={editVacancyStatus}
                              onChange={(e) => setEditVacancyStatus(e.target.value as 'open' | 'filled')}
                              className="px-2.5 py-1 text-xs bg-white rounded-lg border border-slate-300 font-semibold"
                            >
                              <option value="open">🟢 เปิดรับสมัคร (Open)</option>
                              <option value="filled">✅ ได้คนแล้ว / ปิดรับ (Filled)</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingVacancyId(null)}
                              className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditVacancy(vac.id)}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>บันทึก</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={vac.id}
                      className="p-3.5 sm:p-4 hover:bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                    >
                      {/* Left: Details */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 mt-1 sm:mt-0"
                          style={{ backgroundColor: deptColor }}
                          title={vac.department}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900">
                              {vac.position}
                            </span>
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full border text-white"
                              style={{ backgroundColor: deptColor, borderColor: deptColor }}
                            >
                              {vac.department}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                              {vac.quota} อัตรา
                            </span>
                            {isClosed ? (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
                                ⏹️ ปิดรับสมัครแล้ว
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                                🟢 เปิดรับสมัคร
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              เปิดรับ: <strong className="text-slate-700">{formatThaiDate(vac.vacantSince)}</strong>
                            </span>

                            <span className={`flex items-center gap-1 font-bold px-2 py-0.5 rounded border ${
                              isClosed
                                ? 'text-slate-600 bg-slate-100 border-slate-200'
                                : 'text-indigo-700 bg-indigo-50 border-indigo-100'
                            }`}>
                              <Clock className="w-3 h-3 text-indigo-500" />
                              {isClosed ? `สิ้นสุดการนับวัน: ${daysVacant} วัน` : `ว่างมาแล้ว ${daysVacant} วัน`}
                            </span>

                            {isClosed && vac.closedAt && (
                              <span className="text-[11px] text-amber-700 font-medium">
                                (ปิดรับสมัครเมื่อ: {formatThaiDate(vac.closedAt)})
                              </span>
                            )}

                            {vac.notes && (
                              <span className="text-slate-600 truncate max-w-xs" title={vac.notes}>
                                หมายเหตุ: {vac.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Actions with Open and Close Buttons Side-by-Side */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {/* Paired Status Buttons: เปิดรับสมัคร & ปิดรับสมัคร อยู่คู่กัน */}
                        <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg shadow-2xs">
                          {/* ปุ่มเปิดรับสมัคร */}
                          <button
                            type="button"
                            onClick={() => handleSetVacancyStatus(vac, 'open')}
                            title={
                              vac.status === 'open'
                                ? 'ตำแหน่งนี้กำลังเปิดรับสมัครอยู่ (กำลังนับจำนวนวันว่าง)'
                                : 'คลิกเพื่อเปิดรับสมัครใหม่ (จะเริ่มนับวันใหม่จาก 0 วันตั้งแต่วันนี้)'
                            }
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                              vac.status === 'open'
                                ? 'bg-emerald-600 text-white shadow-2xs cursor-default'
                                : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 active:scale-95'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                vac.status === 'open' ? 'bg-white animate-pulse' : 'bg-slate-400'
                              }`}
                            />
                            <span>เปิดรับสมัคร</span>
                          </button>

                          {/* ปุ่มปิดรับสมัคร */}
                          <button
                            type="button"
                            onClick={() => handleSetVacancyStatus(vac, 'filled')}
                            title={
                              vac.status !== 'open'
                                ? 'ตำแหน่งนี้ปิดรับสมัครแล้ว (สิ้นสุดและหยุดนับวันแล้ว)'
                                : 'คลิกเพื่อปิดรับสมัครเมื่อได้คนแล้ว (จะหยุดการนับวันสรรหา ณ วันนี้)'
                            }
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                              vac.status !== 'open'
                                ? 'bg-amber-600 text-white shadow-2xs cursor-default'
                                : 'text-slate-600 hover:text-amber-700 hover:bg-amber-50 active:scale-95'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                vac.status !== 'open' ? 'bg-white' : 'bg-slate-400'
                              }`}
                            />
                            <span>ปิดรับสมัคร</span>
                          </button>
                        </div>

                        <div className="h-5 w-px bg-slate-200 hidden sm:block" />

                        <button
                          type="button"
                          onClick={() => handleStartEditVacancy(vac)}
                          title="แก้ไขข้อมูลตำแหน่งนี้"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVacancy(vac)}
                          title="ลบตำแหน่งนี้"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Confirm Delete Vacancy (In-app modal to avoid iframe blocking) */}
      {vacancyToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">ยืนยันการลบตำแหน่ง</h4>
                <p className="text-xs text-slate-500">
                  ต้องการลบตำแหน่ง "{vacancyToDelete.position}" ใช่หรือไม่?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVacancyToDelete(null)}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVacancy}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs cursor-pointer"
              >
                ลบตำแหน่ง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Interviewer */}
      {interviewerToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">ยืนยันการลบผู้สัมภาษณ์</h4>
                <p className="text-xs text-slate-500">
                  ต้องการลบรายชื่อ "{interviewerToDelete.name}" ออกจากระบบและ Google Sheets ใช่หรือไม่?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInterviewerToDelete(null)}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteInterviewer}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs cursor-pointer"
              >
                ยืนยันลบรายชื่อ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirm Reset Defaults */}
      {showResetDefaultsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">ยืนยันการรีเซ็ตค่าเริ่มต้น</h4>
                <p className="text-xs text-slate-500">
                  ต้องการรีเซ็ตฝ่ายและผู้สัมภาษณ์กลับเป็นค่าเริ่มต้นและอัปเดตลง Google Sheets ใช่หรือไม่?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetDefaultsModal(false)}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmResetDefaults}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs cursor-pointer"
              >
                ยืนยันรีเซ็ต
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section 4: Data Management & Clear All */}
      {onOpenClearModal && (
        <div className="bg-rose-50/40 rounded-2xl border border-rose-200 shadow-xs p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                จัดการฐานข้อมูล / ลบข้อมูลทั้งหมด
              </h3>
              <p className="text-xs text-slate-600 font-medium">
                เคลียร์ข้อมูลรายการนัดหมายสัมภาษณ์ทั้งหมดออกจาก Google Sheets (ต้องยืนยันรหัสผ่านความปลอดภัย)
              </p>
            </div>
          </div>
          <button
            id="btn-settings-clear-all"
            type="button"
            onClick={onOpenClearModal}
            className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-98 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shadow-xs shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>เคลียร์ข้อมูลทั้งหมด</span>
          </button>
        </div>
      )}
    </div>
  );
};
