import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Clock,
  User,
  UserCheck,
  Briefcase,
  Phone,
  Video,
  ExternalLink,
  Pencil,
  Trash2,
  MapPin,
  Users,
} from 'lucide-react';
import { Interview, InterviewStatus, DepartmentItem } from '../types';
import {
  THAI_MONTHS,
  THAI_DAYS_SHORT,
  getMonthCalendarMatrix,
  formatThaiDate,
  timeToMinutes,
  normalizeMeetingUrl,
  isLikelyUrl,
  isDarkColor
} from '../utils/dateUtils';
import { getStatusLabel } from '../utils/exportUtils';
import { getDepartmentColor } from '../data/mockData';

interface CalendarViewProps {
  interviews: Interview[];
  departments: DepartmentItem[];
  onSelectDateToAdd: (dateStr: string) => void;
  onSelectInterview: (interview: Interview) => void;
  onRequestDeleteInterview: (interview: Interview) => void;
  onQuickChangeStatus: (interview: Interview, newStatus: InterviewStatus) => void;
  currentYear: number;
  currentMonth: number; // 0-11
  onChangeMonth: (year: number, month: number) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  interviews,
  departments,
  onSelectDateToAdd,
  onSelectInterview,
  onRequestDeleteInterview,
  onQuickChangeStatus,
  currentYear,
  currentMonth,
  onChangeMonth,
}) => {
  const [selectedDayDetail, setSelectedDayDetail] = useState<string | null>(null);
  const [expandedInterviewId, setExpandedInterviewId] = useState<string | null>(null);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      onChangeMonth(currentYear - 1, 11);
    } else {
      onChangeMonth(currentYear, currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      onChangeMonth(currentYear + 1, 0);
    } else {
      onChangeMonth(currentYear, currentMonth + 1);
    }
  };

  const calendarMatrix = getMonthCalendarMatrix(currentYear, currentMonth, interviews);

  // Interviews on the clicked date
  const dayDetailInterviews = selectedDayDetail
    ? interviews
        .filter((int) => int.date === selectedDayDetail)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
    : [];

  const handleOpenMeeting = (e: React.MouseEvent, urlOrLoc?: string) => {
    e.stopPropagation();
    if (!urlOrLoc) return;
    const finalUrl = normalizeMeetingUrl(urlOrLoc);
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Calendar Header Control Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
            HR Interview Schedule Management
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            ปฏิทินนัดหมายสัมภาษณ์
          </h2>
        </div>

        {/* Month Navigation Control with Current Month Centered Between Left/Right Arrows */}
        <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
          <div className="flex items-center bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
            <button
              id="btn-prev-month"
              onClick={handlePrevMonth}
              title="เดือนก่อนหน้า"
              className="p-2 hover:bg-white hover:text-blue-600 rounded-xl text-slate-700 transition-all hover:shadow-xs cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Current Month & Year Display Centered (B.E. Only) */}
            <div className="px-3 sm:px-5 py-1 flex items-center gap-2 min-w-[190px] sm:min-w-[220px] justify-center text-center select-none">
              <span className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                {THAI_MONTHS[currentMonth]} พ.ศ. {currentYear + 543}
              </span>
            </div>

            <button
              id="btn-next-month"
              onClick={handleNextMonth}
              title="เดือนถัดไป"
              className="p-2 hover:bg-white hover:text-blue-600 rounded-xl text-slate-700 transition-all hover:shadow-xs cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <button
            id="btn-add-interview-header"
            onClick={() => {
              const todayStr = new Date().toISOString().split('T')[0];
              onSelectDateToAdd(todayStr);
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>ลงตารางนัดหมาย</span>
          </button>
        </div>
      </div>

      {/* Department Color Legend Header Bar (แถบสีประจำฝ่าย - ขนาดกะทัดรัด สวยงาม สบายตา) */}
      <div className="bg-white px-4 py-2.5 sm:py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-2 h-2 rounded-full bg-blue-600"></span>
          <span className="text-xs font-bold text-slate-800">
            สีประจำฝ่าย
          </span>
          <span className="text-[10.5px] text-slate-400 font-medium">({departments.length} ฝ่าย)</span>
        </div>

        {/* แถบสีประจำฝ่ายขนาดเล็กกะทัดรัด สวยงาม */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {departments.map((dept) => {
            const color = dept.color || '#2563EB';
            const isDark = isDarkColor(color);
            return (
              <div
                key={dept.name}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all shadow-2xs ${
                  isDark ? 'text-white border-black/20' : 'text-slate-950 border-black/15'
                }`}
                style={{
                  backgroundColor: color,
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />
                <span className="truncate max-w-[130px]">{dept.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Calendar View Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Days of week header */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-700 py-3">
          {THAI_DAYS_SHORT.map((day, idx) => (
            <div
              key={day}
              className={`${idx === 0 ? 'text-red-500' : idx === 6 ? 'text-blue-600' : 'text-slate-700'}`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Day Cells Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 bg-slate-100/50">
          {calendarMatrix.flat().map((dayCell, index) => {
            const isCurrentMonth = dayCell.isCurrentMonth;
            const isSelected = isCurrentMonth && selectedDayDetail === dayCell.date;
            const hasInterviews = isCurrentMonth && dayCell.interviews.length > 0;
            const isPastDate = isCurrentMonth && dayCell.date < todayStr;

            // Inactive / Non-current month empty cell slot
            if (!isCurrentMonth) {
              return (
                <div
                  key={`blank-cell-${index}`}
                  className="min-h-[160px] p-2 bg-slate-50/30 select-none flex flex-col justify-center items-center opacity-30 cursor-default"
                  title="กรุณาเลื่อนเดือนเพื่อดูหรือเพิ่มนัดหมายของเดือนนั้น"
                >
                  {/* Empty placeholder slot with no dates, no + buttons */}
                </div>
              );
            }

            let cellBg = 'bg-white';
            if (dayCell.isToday) {
              cellBg = 'bg-blue-50/30';
            }

            return (
              <div
                key={`${dayCell.date}-${index}`}
                id={`calendar-cell-${dayCell.date}`}
                onClick={() => {
                  if (hasInterviews) {
                    setSelectedDayDetail(dayCell.date);
                  } else {
                    onSelectDateToAdd(dayCell.date);
                  }
                }}
                className={`min-h-[160px] p-2 flex flex-col justify-between transition-all group ${cellBg} ${
                  isSelected ? 'ring-2 ring-blue-600 ring-inset' : ''
                } cursor-pointer hover:bg-blue-50/40`}
              >
                {/* Day Header with Date & Quick Add (+) */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1">
                    <span
                      className={`inline-flex items-center justify-center text-xs font-bold w-6 h-6 rounded-full ${
                        dayCell.isToday
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-800'
                      }`}
                    >
                      {dayCell.dayOfMonth}
                    </span>
                    {dayCell.isToday && (
                      <span className="text-[9px] font-bold text-blue-600 hidden sm:inline">
                        วันนี้
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDateToAdd(dayCell.date);
                    }}
                    title={`เพิ่มนัดสัมภาษณ์วันที่ ${dayCell.dayOfMonth}`}
                    className="p-1 hover:bg-blue-600 hover:text-white text-slate-600 rounded border border-slate-200 transition-all bg-slate-50 group-hover:border-blue-300 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>

                {/* Scheduled Interviews list inside Date cell - Fanned / Cascading Card Deck Style (no scrollbars) */}
                <div className="flex-1 overflow-visible [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pr-0.5 pt-0.5 pb-2">
                  {(() => {
                    const sorted = [...dayCell.interviews].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
                    return sorted.map((item, idx) => {
                      const isExpanded = expandedInterviewId === item.id;
                      const isPrevExpanded = idx > 0 && expandedInterviewId === sorted[idx - 1].id;
                      
                      // Fanned / Overlapping deck margin:
                      // Stack cards overlapping like a card deck. When a card expands, give proper room
                      const deckOverlapClass = idx > 0
                        ? (isExpanded || isPrevExpanded ? 'mt-2' : '-mt-3 sm:-mt-3.5')
                        : '';

                      // Get Department Color for distinct colored card styling (Dynamically maps to latest configured department color)
                      // If date is in the past, drop color shade to #f5f5f5
                      const rawDeptColor = getDepartmentColor(item.department, departments, item.departmentColor);
                      const cardBgColor = isPastDate ? '#f5f5f5' : rawDeptColor;
                      const isDark = isPastDate ? false : isDarkColor(cardBgColor);
                      const hasMeetingLink = item.format === 'online' && Boolean(item.locationOrLink && isLikelyUrl(item.locationOrLink));

                      // Format interviewer list
                      const interviewerDisplay = Array.isArray(item.interviewerNames) && item.interviewerNames.length > 0
                        ? item.interviewerNames.join(', ')
                        : (item.interviewerName || 'HR Team');

                      return (
                        <div
                          key={item.id}
                          id={`interview-card-${item.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            // Clicking the card toggles expand/collapse candidate info (does NOT open edit modal)
                            setExpandedInterviewId((prev) => (prev === item.id ? null : item.id));
                          }}
                          style={{
                            backgroundColor: cardBgColor,
                            zIndex: isExpanded ? 40 : idx + 1,
                          }}
                          className={`relative rounded-xl text-[11px] leading-tight transition-all duration-200 border cursor-pointer select-none ${deckOverlapClass} p-2 space-y-1 shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
                            isExpanded ? 'ring-2 ring-blue-500 shadow-lg !z-40' : 'hover:z-30'
                          } ${
                            isPastDate
                              ? 'text-slate-600 border-slate-300/80 shadow-slate-300/30'
                              : isDark
                              ? 'text-white border-black/25 shadow-black/15'
                              : 'text-slate-950 border-black/20 shadow-black/10'
                          }`}
                        >
                          {/* Line 1 (บนสุด): Department Badge & Action Icons (with Blacklist below icons) */}
                          <div className="flex items-start justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1 pt-0.5">
                              {/* Department Badge */}
                              {item.department ? (
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border truncate max-w-[110px] ${
                                    isPastDate
                                      ? 'bg-[#eeeeee] text-slate-700 border-slate-300 shadow-2xs'
                                      : isDark
                                      ? 'bg-black/35 text-white border-white/30 shadow-2xs'
                                      : 'bg-white/90 text-slate-950 border-black/25 shadow-2xs'
                                  }`}
                                >
                                  {item.department}
                                </span>
                              ) : null}

                              {/* Online Badge if online */}
                              {item.format === 'online' && (
                                <span
                                  title="สัมภาษณ์ออนไลน์"
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 border ${
                                    isPastDate
                                      ? 'bg-[#eeeeee] text-slate-700 border-slate-300'
                                      : isDark
                                      ? 'bg-white/20 text-white border-white/30'
                                      : 'bg-black/10 text-slate-950 border-black/20'
                                  }`}
                                >
                                  <Video className="w-2.5 h-2.5" />
                                  <span className="hidden xs:inline">ออนไลน์</span>
                                </span>
                              )}
                            </div>

                            {/* Right side controls: Action Icons on top + Blacklist badge directly underneath */}
                            <div className="flex flex-col items-end gap-1 shrink-0 ml-1">
                              <div className="flex items-center gap-1">
                                {/* PENCIL ICON BUTTON: Only clicking this opens the Edit Schedule Modal */}
                                <button
                                  type="button"
                                  id={`btn-pencil-edit-${item.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectInterview(item);
                                  }}
                                  title="แก้ไขตารางนัดหมาย"
                                  className={`p-1 rounded transition-colors cursor-pointer ${
                                    isPastDate
                                      ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                                      : isDark
                                      ? 'text-white/90 hover:text-white hover:bg-white/25'
                                      : 'text-slate-900 hover:text-black hover:bg-black/15'
                                  }`}
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  id={`btn-delete-interview-${item.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRequestDeleteInterview(item);
                                  }}
                                  title="ลบนัดหมาย"
                                  className={`p-1 rounded transition-colors cursor-pointer ${
                                    isPastDate
                                      ? 'text-rose-700 hover:text-rose-900 hover:bg-rose-100'
                                      : isDark
                                      ? 'text-white/90 hover:text-rose-200 hover:bg-rose-600/40'
                                      : 'text-rose-900 hover:text-rose-950 hover:bg-rose-500/25'
                                  }`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>

                              {/* Blacklist Badge placed directly under pencil and trash icons */}
                              {item.status === 'blacklist' && (
                                <span
                                  title="ผู้สมัครอยู่ในสถานะแบล็กลิสต์"
                                  className="text-[8px] font-black px-1.5 py-0.5 rounded bg-zinc-950 text-rose-300 border border-rose-600 shadow-2xs whitespace-nowrap animate-pulse"
                                >
                                  ⛔ Blacklist
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Line 2: Candidate Name */}
                          <div className={`flex items-center gap-1.5 min-w-0 font-bold text-[11.5px] ${
                            isPastDate ? 'text-slate-800' : isDark ? 'text-white' : 'text-slate-950'
                          }`}>
                            <User className={`w-3.5 h-3.5 shrink-0 ${
                              isPastDate ? 'text-slate-500' : isDark ? 'text-white/90' : 'text-slate-900'
                            }`} />
                            <span className="truncate">{item.candidateName}</span>
                          </div>

                          {/* Line 3: Position */}
                          <div className={`text-[10.5px] font-medium truncate flex items-center gap-1.5 ${
                            isPastDate ? 'text-slate-600' : isDark ? 'text-white/95' : 'text-slate-900'
                          }`}>
                            <Briefcase className={`w-3 h-3 shrink-0 ${
                              isPastDate ? 'text-slate-500' : isDark ? 'text-white/80' : 'text-slate-800'
                            }`} />
                            <span className="truncate font-semibold">{item.position}</span>
                          </div>

                          {/* Expanded Full Details Content: Visible when user clicks the card (no scrollbars) */}
                          {isExpanded && (
                            <div className="pt-1.5 space-y-1.5 border-t border-slate-300/80 animate-in fade-in duration-150 overflow-visible">
                              {/* Full Interview Time (Blacklist removed from here) */}
                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                <div className={`text-[10.5px] flex items-center gap-1.5 font-sans ${
                                  isPastDate ? 'text-slate-600' : isDark ? 'text-white/90' : 'text-slate-900'
                                }`}>
                                  <Clock className={`w-3 h-3 shrink-0 ${
                                    isPastDate ? 'text-slate-500' : isDark ? 'text-white/80' : 'text-slate-800'
                                  }`} />
                                  <span className="font-medium">{item.startTime} - {item.endTime} น.</span>
                                </div>
                                {/* Only show status tag if NOT blacklist */}
                                {item.status !== 'blacklist' && (
                                  <span className={`text-[9.5px] px-1.5 py-0.5 rounded font-bold border ${
                                    isPastDate
                                      ? 'bg-slate-200 text-slate-700 border-slate-300'
                                      : isDark
                                      ? 'bg-black/40 text-white border-white/20'
                                      : 'bg-white/90 text-slate-900 border-black/20'
                                  }`}>
                                    {getStatusLabel(item.status)}
                                  </span>
                                )}
                              </div>

                              {/* Phone Number */}
                              <div className={`text-[10.5px] flex items-center gap-1.5 font-sans ${
                                isPastDate ? 'text-slate-600' : isDark ? 'text-white/90' : 'text-slate-900'
                              }`}>
                                <Phone className={`w-3 h-3 shrink-0 ${
                                  isPastDate ? 'text-slate-500' : isDark ? 'text-white/80' : 'text-slate-800'
                                }`}>
                                </Phone>
                                <span className="font-medium">{item.phone || '-'}</span>
                              </div>

                              {/* Interviewer(s) */}
                              <div className={`text-[10px] font-medium flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
                                isPastDate
                                  ? 'bg-[#eeeeee] text-slate-700 border-slate-300'
                                  : isDark
                                  ? 'bg-black/30 text-white/95 border-white/20'
                                  : 'bg-white/75 text-slate-950 border-black/20'
                              }`}>
                                <UserCheck className={`w-3 h-3 shrink-0 ${
                                  isPastDate ? 'text-slate-500' : isDark ? 'text-white' : 'text-slate-900'
                                }`} />
                                <span className={`font-normal shrink-0 ${
                                  isPastDate ? 'text-slate-500' : isDark ? 'text-white/80' : 'text-slate-700'
                                }`}>ผู้สัมภาษณ์:</span>
                                <span className="truncate font-bold" title={interviewerDisplay}>
                                  {interviewerDisplay}
                                </span>
                              </div>

                              {/* Location / Meeting Format Info */}
                              <div className="text-[10px] flex items-center gap-1.5">
                                {item.format === 'online' ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Video className="w-3 h-3" /> ออนไลน์
                                    {item.locationOrLink && !hasMeetingLink && (
                                      <span className="font-mono truncate">({item.locationOrLink})</span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    <span className="truncate">{item.locationOrLink || 'ออนไซต์ (สำนักงาน)'}</span>
                                  </span>
                                )}
                              </div>

                              {/* Instant Clickable Join Meeting Button if URL */}
                              {hasMeetingLink && (
                                <div className={`pt-1 border-t ${
                                  isPastDate ? 'border-slate-300/80' : isDark ? 'border-white/25' : 'border-black/20'
                                }`}>
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenMeeting(e, item.locationOrLink)}
                                    title={`กดเข้าประชุมออนไลน์ของ ${item.candidateName}`}
                                    className={`w-full py-1 px-2 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer ${
                                      isPastDate
                                        ? 'bg-slate-700 text-white hover:bg-slate-800'
                                        : isDark
                                        ? 'bg-white text-slate-900 hover:bg-slate-100 hover:shadow-sm'
                                        : 'bg-slate-900 text-white hover:bg-slate-800 hover:shadow-sm'
                                    }`}
                                  >
                                    <Video className="w-3.5 h-3.5" />
                                    <span>เข้าห้องประชุมทันที</span>
                                    <ExternalLink className="w-3 h-3 ml-0.5" />
                                  </button>
                                </div>
                              )}

                              {/* Subtle Collapse indicator */}
                              <div className="pt-0.5 text-center">
                                <span className={`text-[9.5px] font-semibold opacity-75 hover:opacity-100 inline-flex items-center gap-0.5 ${
                                  isPastDate ? 'text-slate-600' : isDark ? 'text-white' : 'text-slate-800'
                                }`}>
                                  <ChevronUp className="w-3 h-3" /> คลิกเพื่อย่อกลับ
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Bottom indicators */}
                {hasInterviews && (
                  <div className="mt-1.5 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 font-semibold">
                    <span>{dayCell.interviews.length} นัดหมาย</span>
                    <span className="text-blue-600 group-hover:underline">ดูรายละเอียด →</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Schedule Modal */}
      {selectedDayDetail && (
        <div className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            id="day-detail-drawer"
            className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] shadow-2xl animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
                  ตารางนัดหมายประจำวัน
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                  {formatThaiDate(selectedDayDetail, true)}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  มีนัดสัมภาษณ์ทั้งหมด {dayDetailInterviews.length} รายการ
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="btn-add-on-selected-day"
                  onClick={() => {
                    const d = selectedDayDetail;
                    setSelectedDayDetail(null);
                    onSelectDateToAdd(d);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มนัดวันนี้</span>
                </button>
                <button
                  onClick={() => setSelectedDayDetail(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* List of Interviews in Day */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50 flex-1">
              {dayDetailInterviews.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-sm">
                  ไม่มีรายการนัดสัมภาษณ์ในวันนี้
                </div>
              ) : (
                dayDetailInterviews.map((item) => {
                  const isDayPast = Boolean(selectedDayDetail && selectedDayDetail < todayStr);
                  const rawDeptColor = getDepartmentColor(item.department, departments, item.departmentColor);
                  const deptColor = isDayPast ? '#94a3b8' : rawDeptColor;

                  let statusTag = 'bg-blue-100 text-blue-800 border-blue-200';
                  if (item.status === 'passed') {
                    statusTag = 'bg-emerald-100 text-emerald-800 border-emerald-200';
                  } else if (item.status === 'comparing') {
                    statusTag = 'bg-amber-100 text-amber-800 border-amber-200';
                  } else if (item.status === 'failed') {
                    statusTag = 'bg-rose-100 text-rose-800 border-rose-200';
                  } else if (item.status === 'blacklist') {
                    statusTag = 'bg-zinc-950 text-rose-300 border-rose-600';
                  } else if (item.status === 'cancelled') {
                    statusTag = 'bg-slate-200 text-slate-700 border-slate-300';
                  }

                  const interviewerDisplay = Array.isArray(item.interviewerNames) && item.interviewerNames.length > 0
                    ? item.interviewerNames.join(', ')
                    : (item.interviewerName || 'HR Team');

                  const hasMeetingLink = item.format === 'online' && Boolean(item.locationOrLink && isLikelyUrl(item.locationOrLink));

                  return (
                    <div
                      key={item.id}
                      style={{
                        borderLeftWidth: '5px',
                        borderLeftColor: deptColor,
                        backgroundColor: isDayPast ? '#f5f5f5' : '#ffffff',
                      }}
                      className={`p-4 rounded-xl border ${
                        isDayPast ? 'border-slate-300/80 shadow-2xs' : 'border-slate-200 shadow-xs'
                      } flex flex-col sm:flex-row sm:items-start justify-between gap-4`}
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.department && (
                              <span
                                className="px-2.5 py-0.5 rounded-lg text-xs font-bold border"
                                style={{
                                  backgroundColor: isDayPast ? '#e2e8f0' : `${rawDeptColor}15`,
                                  borderColor: isDayPast ? '#cbd5e1' : `${rawDeptColor}40`,
                                  color: isDayPast ? '#475569' : rawDeptColor,
                                }}
                              >
                                {item.department}
                              </span>
                            )}
                            <span className={`text-base font-bold ${isDayPast ? 'text-slate-700' : 'text-slate-900'}`}>
                              {item.candidateName}
                            </span>
                            {isDayPast && (
                              <span className="text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                                ผ่านแล้ว
                              </span>
                            )}
                          </div>
                          <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${statusTag}`}>
                            {getStatusLabel(item.status)}
                          </span>
                        </div>

                        <div className="text-xs text-slate-700 font-medium flex items-center gap-1.5 flex-wrap">
                          <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md font-bold text-xs flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                            <span>ตำแหน่ง: {item.position}</span>
                          </span>
                        </div>

                        <div className="text-xs flex items-center gap-3 text-slate-600 flex-wrap">
                          <span className="font-semibold text-slate-800 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            {item.startTime} - {item.endTime} น.
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {item.phone}
                          </span>
                        </div>

                        {/* Interviewer(s) on bottom line after phone */}
                        <div className="text-xs text-slate-800 font-medium flex items-center gap-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span className="text-slate-500">ผู้สัมภาษณ์:</span>
                          <span className="font-bold text-slate-900">{interviewerDisplay}</span>
                        </div>

                        {/* Location / Meeting link details */}
                        <div className="text-xs text-slate-700 flex items-center gap-2 pt-1">
                          {item.format === 'online' ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-medium border border-blue-200">
                                <Video className="w-3 h-3" /> ออนไลน์
                              </span>
                              {hasMeetingLink ? (
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenMeeting(e, item.locationOrLink)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs transition-colors shadow-xs cursor-pointer"
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>คลิกเข้าห้องประชุมทันที</span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              ) : item.locationOrLink ? (
                                <span className="text-slate-600 font-mono text-[11px]">{item.locationOrLink}</span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              <MapPin className="w-3 h-3 text-slate-500" />
                              {item.locationOrLink || 'ออนไซต์ (สำนักงานใหญ่)'}
                            </span>
                          )}
                        </div>

                        {item.notes && (
                          <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-2">
                            <strong>บันทึก:</strong> {item.notes}
                          </div>
                        )}

                        {/* Status Select Switcher */}
                        <div className="pt-2 flex items-center gap-2">
                          <label className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                            เปลี่ยนสถานะ:
                          </label>
                          <select
                            value={item.status}
                            onChange={(e) => onQuickChangeStatus(item, e.target.value as InterviewStatus)}
                            className="bg-white border border-slate-300 rounded-md text-xs py-1.5 px-2.5 font-semibold text-slate-800 cursor-pointer focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="pending">รอดำเนินการ</option>
                            <option value="passed">ผ่านการสัมภาษณ์</option>
                            <option value="comparing">รอเปรียบเทียบ</option>
                            <option value="failed">ไม่ผ่านการสัมภาษณ์</option>
                            <option value="blacklist">แบล็กลิสต์ (Blacklist)</option>
                            <option value="cancelled">ยกเลิก / สละสิทธิ์</option>
                          </select>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="shrink-0 flex items-center gap-2 self-end sm:self-start">
                        <button
                          onClick={() => {
                            setSelectedDayDetail(null);
                            onSelectInterview(item);
                          }}
                          className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedDayDetail(null);
                            onRequestDeleteInterview(item);
                          }}
                          className="px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 text-right">
              <button
                onClick={() => setSelectedDayDetail(null)}
                className="px-5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-all cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
