import React, { useState, useMemo } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import {
  FileSpreadsheet,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  TrendingUp,
  Users,
  Award,
  Briefcase,
  Phone,
  Video,
  Building,
  Edit2,
  Trash2,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Filter,
  Layers,
  X,
  Calendar,
  BarChart3,
  CalendarDays,
  UserCheck,
  Check,
  AlertTriangle,
  Ban,
} from 'lucide-react';
import { Interview, InterviewStatus, DepartmentItem, JobVacancy } from '../types';
import {
  formatThaiDate,
  formatThaiDateShort,
  normalizeMeetingUrl,
  isDarkColor,
  THAI_MONTHS_SHORT,
  calculateDaysVacant,
  getWeekDays,
} from '../utils/dateUtils';
import { exportToExcel } from '../utils/exportUtils';
import { PRESET_POSITIONS, getDepartmentColor } from '../data/mockData';

interface DashboardViewProps {
  interviews: Interview[];
  departments?: DepartmentItem[];
  vacancies?: JobVacancy[];
  onSelectInterview: (interview: Interview) => void;
  onQuickChangeStatus: (interview: Interview, newStatus: InterviewStatus) => void;
  onRequestDeleteInterview: (interview: Interview) => void;
  onOpenNewModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  interviews,
  departments = [],
  vacancies = [],
  onSelectInterview,
  onQuickChangeStatus,
  onRequestDeleteInterview,
  onOpenNewModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [positionFilter, setPositionFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [dateFilterStart, setDateFilterStart] = useState<string>('');
  const [dateFilterEnd, setDateFilterEnd] = useState<string>('');

  // 1. Year Navigator & Selector State (User Request 6)
  const currentYearNow = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(currentYearNow);

  // Available Years Calculation from Interviews & Vacancies
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>();
    yearSet.add(currentYearNow);
    yearSet.add(currentYearNow - 1);
    yearSet.add(currentYearNow + 1);

    interviews.forEach((item) => {
      if (item.date) {
        const y = parseInt(item.date.split('-')[0], 10);
        if (!isNaN(y) && y > 2000 && y < 2100) yearSet.add(y);
      }
    });

    vacancies.forEach((v) => {
      if (v.vacantSince) {
        const y = parseInt(v.vacantSince.split('-')[0], 10);
        if (!isNaN(y) && y > 2000 && y < 2100) yearSet.add(y);
      }
    });

    return Array.from(yearSet).sort((a, b) => b - a);
  }, [interviews, vacancies, currentYearNow]);

  // Previous / Next Year Handlers
  const handlePrevYear = () => {
    if (selectedYear === 'all') {
      setSelectedYear(currentYearNow - 1);
      return;
    }
    setSelectedYear((prev) => (typeof prev === 'number' ? prev - 1 : currentYearNow - 1));
  };

  const handleNextYear = () => {
    if (selectedYear === 'all') {
      setSelectedYear(currentYearNow + 1);
      return;
    }
    setSelectedYear((prev) => (typeof prev === 'number' ? prev + 1 : currentYearNow + 1));
  };

  // Yearly Filtered Interviews (for Year-based Analytics & KPI Stats)
  const yearlyInterviews = useMemo(() => {
    if (selectedYear === 'all') return interviews;
    return interviews.filter((i) => i.date && i.date.startsWith(String(selectedYear)));
  }, [interviews, selectedYear]);

  // 2. Weekly Schedule Navigator State (User Request 5)
  const [currentWeekRefDate, setCurrentWeekRefDate] = useState<Date>(new Date());

  const handlePrevWeek = () => {
    setCurrentWeekRefDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 7);
      return d;
    });
  };

  const handleNextWeek = () => {
    setCurrentWeekRefDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 7);
      return d;
    });
  };

  const handleTodayWeek = () => {
    setCurrentWeekRefDate(new Date());
  };

  // 7 days of the selected week (Monday -> Sunday)
  const weekDays = useMemo(() => {
    return getWeekDays(currentWeekRefDate);
  }, [currentWeekRefDate]);

  // Weekly Schedule Data per Day
  const weeklyScheduleData = useMemo(() => {
    return weekDays.map((day) => {
      const dayInterviews = interviews.filter((i) => i.date === day.dateStr);
      const passed = dayInterviews.filter((i) => i.status === 'passed').length;
      const comparing = dayInterviews.filter((i) => i.status === 'comparing').length;
      const failed = dayInterviews.filter((i) => i.status === 'failed').length;
      const pending = dayInterviews.filter((i) => i.status === 'pending').length;
      const blacklist = dayInterviews.filter((i) => i.status === 'blacklist').length;
      const cancelled = dayInterviews.filter((i) => i.status === 'cancelled').length;
      const total = dayInterviews.length;

      return {
        ...day,
        total,
        passed,
        comparing,
        failed,
        pending,
        blacklist,
        cancelled,
        interviews: dayInterviews,
      };
    });
  }, [weekDays, interviews]);

  const totalWeekInterviews = useMemo(() => {
    return weeklyScheduleData.reduce((acc, d) => acc + d.total, 0);
  }, [weeklyScheduleData]);

  const weekRangeLabel = useMemo(() => {
    if (weekDays.length < 7) return '';
    const start = weekDays[0];
    const end = weekDays[6];
    const startYearB = parseInt(start.dateStr.split('-')[0], 10) + 543;
    const endYearB = parseInt(end.dateStr.split('-')[0], 10) + 543;
    if (startYearB === endYearB) {
      return `${start.dateNumber} ${start.monthName} - ${end.dateNumber} ${end.monthName} พ.ศ. ${startYearB}`;
    }
    return `${start.dateNumber} ${start.monthName} พ.ศ. ${startYearB} - ${end.dateNumber} ${end.monthName} พ.ศ. ${endYearB}`;
  }, [weekDays]);

  // 3. Vacancy Summary Pipeline Calculation (User Request 4 & Job Vacancy Auto-Fill Logic)
  const vacancySummaryList = useMemo(() => {
    return vacancies.map((vac) => {
      // Find matching interviews for this position & department
      const matchingInterviews = interviews.filter((i) => {
        const matchPos =
          (i.position || '').trim().toLowerCase() === vac.position.trim().toLowerCase();
        const matchDept =
          !i.department ||
          (i.department || '').trim().toLowerCase() === (vac.department || '').trim().toLowerCase();
        return matchPos && matchDept;
      });

      const totalInterviewed = matchingInterviews.length;
      const passedInterviews = matchingInterviews.filter((i) => i.status === 'passed');
      const passed = passedInterviews.length;
      const comparing = matchingInterviews.filter((i) => i.status === 'comparing').length;
      const failed = matchingInterviews.filter((i) => i.status === 'failed').length;
      const pending = matchingInterviews.filter((i) => i.status === 'pending').length;
      const blacklist = matchingInterviews.filter((i) => i.status === 'blacklist').length;
      const cancelled = matchingInterviews.filter((i) => i.status === 'cancelled').length;

      const quota = vac.quota || 1;
      const isClosed = vac.status !== 'open'; // ปิดรับสมัครเมื่อเจ้าหน้าที่กดปิดรับสมัครที่หน้าตั้งค่า
      const hasPassedCandidate = passed >= quota; // มีผู้ผ่านการสัมภาษณ์ครบตามจำนวนอัตรา
      const isCompleted = isClosed; // นับว่าเสร็จสิ้นการสรรหาก็ต่อเมื่อเจ้าหน้าที่กดปิดรับสมัคร

      // การหยุดนับวัน: หยุดนับเมื่อเจ้าหน้าที่กดปิดรับสมัครที่หน้าตั้งค่า (vac.closedAt)
      let endDateForDays: string | undefined = undefined;
      if (isClosed) {
        endDateForDays = vac.closedAt || vac.updatedAt?.split('T')[0];
      }

      const daysVacant = calculateDaysVacant(vac.vacantSince, endDateForDays);
      const deptColor = getDepartmentColor(vac.department, departments);

      return {
        vac,
        deptColor,
        daysVacant,
        totalInterviewed,
        passed,
        comparing,
        failed,
        pending,
        blacklist,
        cancelled,
        quota,
        hasPassedCandidate,
        isClosed,
        isCompleted,
        endDateForDays,
      };
    }).sort((a, b) => {
      if (!a.isCompleted && b.isCompleted) return -1;
      if (a.isCompleted && !b.isCompleted) return 1;
      return b.daysVacant - a.daysVacant;
    });
  }, [vacancies, interviews, departments]);

  // Real-time KPI Stats Calculation (Filtered by Selected Year)
  const stats = useMemo(() => {
    const total = yearlyInterviews.length;
    const passed = yearlyInterviews.filter((i) => i.status === 'passed').length;
    const failed = yearlyInterviews.filter((i) => i.status === 'failed').length;
    const comparing = yearlyInterviews.filter((i) => i.status === 'comparing').length;
    const pending = yearlyInterviews.filter((i) => i.status === 'pending').length;
    const blacklist = yearlyInterviews.filter((i) => i.status === 'blacklist').length;
    const cancelled = yearlyInterviews.filter((i) => i.status === 'cancelled').length;
    const evaluatedTotal = passed + failed + comparing;
    const passRate = evaluatedTotal > 0 ? Math.round((passed / evaluatedTotal) * 100) : 0;
    const averageScore =
      yearlyInterviews.filter((i) => i.score !== undefined).length > 0
        ? Math.round(
            yearlyInterviews
              .filter((i) => i.score !== undefined)
              .reduce((acc, curr) => acc + (curr.score || 0), 0) /
              yearlyInterviews.filter((i) => i.score !== undefined).length
          )
        : 0;

    return { total, passed, failed, comparing, pending, blacklist, cancelled, passRate, averageScore };
  }, [yearlyInterviews]);

  // Department Stats & Breakdown Calculation (Filtered by Selected Year)
  const departmentStats = useMemo(() => {
    const allDeptNamesSet = new Set<string>();
    departments.forEach((d) => allDeptNamesSet.add(d.name));
    yearlyInterviews.forEach((i) => {
      if (i.department) allDeptNamesSet.add(i.department);
    });

    const deptList = Array.from(allDeptNamesSet);

    return deptList.map((deptName) => {
      const deptInterviews = yearlyInterviews.filter(
        (i) => (i.department || '').trim().toLowerCase() === deptName.trim().toLowerCase()
      );
      const total = deptInterviews.length;
      const passed = deptInterviews.filter((i) => i.status === 'passed').length;
      const comparing = deptInterviews.filter((i) => i.status === 'comparing').length;
      const failed = deptInterviews.filter((i) => i.status === 'failed').length;
      const pending = deptInterviews.filter((i) => i.status === 'pending').length;
      const blacklist = deptInterviews.filter((i) => i.status === 'blacklist').length;
      const cancelled = deptInterviews.filter((i) => i.status === 'cancelled').length;
      const evaluated = passed + comparing + failed;
      const passRate = evaluated > 0 ? Math.round((passed / evaluated) * 100) : 0;
      
      const scoredInterviews = deptInterviews.filter((i) => i.score !== undefined);
      const avgScore =
        scoredInterviews.length > 0
          ? Math.round(
              scoredInterviews.reduce((acc, curr) => acc + (curr.score || 0), 0) /
                scoredInterviews.length
            )
          : 0;

      const color = getDepartmentColor(deptName, departments);
      const isDark = isDarkColor(color);

      return {
        name: deptName,
        color,
        isDark,
        total,
        passed,
        comparing,
        failed,
        pending,
        blacklist,
        cancelled,
        passRate,
        avgScore,
      };
    }).sort((a, b) => b.total - a.total);
  }, [yearlyInterviews, departments]);

  // Chart Data 1: Overall Status Breakdown
  const statusPieData = useMemo(() => {
    return [
      { name: 'ผ่านการสัมภาษณ์', value: stats.passed, color: '#10b981' },
      { name: 'รอเปรียบเทียบ', value: stats.comparing, color: '#f59e0b' },
      { name: 'ไม่ผ่าน', value: stats.failed, color: '#f43f5e' },
      { name: 'รอดำเนินการ', value: stats.pending, color: '#3b82f6' },
      { name: 'แบล็กลิสต์ (Blacklist)', value: stats.blacklist, color: '#18181b' },
      { name: 'ยกเลิก / สละสิทธิ์', value: stats.cancelled, color: '#64748b' },
    ].filter((item) => item.value > 0);
  }, [stats]);

  // Chart Data 2: Department Proportions Pie Data
  const departmentPieData = useMemo(() => {
    return departmentStats
      .filter((d) => d.total > 0)
      .map((d) => ({
        name: d.name,
        value: d.total,
        color: d.color,
      }));
  }, [departmentStats]);

  // Chart Data 3: Monthly Breakdown & Trend (สำหรับปีที่เลือก)
  const monthlyData = useMemo(() => {
    const months = THAI_MONTHS_SHORT.map((name, index) => ({
      monthIndex: index,
      monthNum: (index + 1).toString().padStart(2, '0'),
      name,
      total: 0,
      passed: 0,
      comparing: 0,
      failed: 0,
      pending: 0,
      blacklist: 0,
      cancelled: 0,
    }));

    yearlyInterviews.forEach((item) => {
      if (!item.date) return;
      const parts = item.date.split('-');
      if (parts.length >= 2) {
        const mIdx = parseInt(parts[1], 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          months[mIdx].total += 1;
          if (item.status === 'passed') months[mIdx].passed += 1;
          else if (item.status === 'comparing') months[mIdx].comparing += 1;
          else if (item.status === 'failed') months[mIdx].failed += 1;
          else if (item.status === 'pending') months[mIdx].pending += 1;
          else if (item.status === 'blacklist') months[mIdx].blacklist += 1;
          else if (item.status === 'cancelled') months[mIdx].cancelled += 1;
        }
      }
    });

    return months;
  }, [yearlyInterviews]);

  // Chart Data 4: Day-of-Week Scheduled Interviews (รายสัปดาห์ปัจจุบันที่เลือก)
  const dayOfWeekData = useMemo(() => {
    return weeklyScheduleData.map((day) => ({
      key: day.dayOfWeek,
      name: day.dayName,
      shortName: day.shortName,
      dateLabel: `${day.shortName} ${day.dateNumber} ${day.monthName}`,
      color: day.color,
      total: day.total,
      passed: day.passed,
      comparing: day.comparing,
      failed: day.failed,
      pending: day.pending,
      blacklist: day.blacklist,
      cancelled: day.cancelled,
      isToday: day.isToday,
    }));
  }, [weeklyScheduleData]);

  // Chart Data 5: Department Breakdown Stacked Bar Data
  const departmentBarData = useMemo(() => {
    return departmentStats.map((d) => ({
      name: d.name,
      total: d.total,
      passed: d.passed,
      comparing: d.comparing,
      failed: d.failed,
      pending: d.pending,
      blacklist: d.blacklist,
      cancelled: d.cancelled,
      dummyTotal: d.total > 0 ? 0.05 : 0,
      color: d.color,
    }));
  }, [departmentStats]);

  // Filtered Interviews
  const filteredInterviews = useMemo(() => {
    return interviews.filter((item) => {
      // Year Filter (User Request 6)
      if (selectedYear !== 'all' && item.date && !item.date.startsWith(String(selectedYear))) {
        return false;
      }

      // Search
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !searchQuery ||
        item.candidateName.toLowerCase().includes(q) ||
        item.position.toLowerCase().includes(q) ||
        item.phone.includes(q) ||
        (item.department && item.department.toLowerCase().includes(q)) ||
        item.interviewerName.toLowerCase().includes(q);

      // Status
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;

      // Position
      const matchPosition = positionFilter === 'all' || item.position === positionFilter;

      // Department
      const matchDepartment =
        departmentFilter === 'all' ||
        (item.department || '').trim().toLowerCase() === departmentFilter.trim().toLowerCase();

      // Date Range
      const matchStart = !dateFilterStart || item.date >= dateFilterStart;
      const matchEnd = !dateFilterEnd || item.date <= dateFilterEnd;

      return matchSearch && matchStatus && matchPosition && matchDepartment && matchStart && matchEnd;
    });
  }, [interviews, selectedYear, searchQuery, statusFilter, positionFilter, departmentFilter, dateFilterStart, dateFilterEnd]);

  // Export Excel
  const handleExportExcel = () => {
    exportToExcel(filteredInterviews, `สรุปข้อมูลการสัมภาษณ์งาน_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Custom Pie Chart Label with leader line and percentage (User Request)
  const renderPieLeaderLabel = (props: any) => {
    const { cx, cy, midAngle, outerRadius, percent, fill } = props;
    if (!percent || percent < 0.02) return null;

    const RADIAN = Math.PI / 180;
    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const sx = cx + (outerRadius + 3) * cos;
    const sy = cy + (outerRadius + 3) * sin;
    const mx = cx + (outerRadius + 16) * cos;
    const my = cy + (outerRadius + 16) * sin;
    const isRight = cos >= 0;
    const ex = mx + (isRight ? 18 : -18);
    const ey = my;
    const textX = ex + (isRight ? 4 : -4);

    return (
      <g>
        <circle cx={sx} cy={sy} r={2.5} fill={fill || '#64748b'} />
        <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke="#94a3b8" strokeWidth={1.2} fill="none" />
        <text
          x={textX}
          y={ey}
          textAnchor={isRight ? 'start' : 'end'}
          dominantBaseline="central"
          fill="#1e293b"
          fontSize={11}
          fontWeight={700}
        >
          {`${Math.round(percent * 100)}%`}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner & Year Navigator Bar (User Request 6) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
            Executive Summary & Analytics
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2.5 flex-wrap">
            <span>แดชบอร์ดรายงานผลการสัมภาษณ์</span>
            {selectedYear !== 'all' ? (
              <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-200 shadow-2xs">
                ปี ค.ศ. {selectedYear} (พ.ศ. {selectedYear + 543})
              </span>
            ) : (
              <span className="px-3 py-1 bg-slate-100 text-slate-700 text-xs font-bold rounded-full border border-slate-200 shadow-2xs">
                ข้อมูลทุกปี (All Years)
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl font-medium">
            ภาพรวมสถิติการรับสมัคร อัตราการผ่านการคัดเลือก รายงานตำแหน่งงานที่ว่าง และข้อมูลสรุปรายสัปดาห์
          </p>
        </div>

        {/* Right side: Year Selector & Action Export Buttons */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* Year Navigator & Dropdown (User Request 6) */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-2xs">
            <button
              type="button"
              onClick={handlePrevYear}
              title="ปีก่อนหน้า"
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1 px-2">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <select
                value={selectedYear}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedYear(val === 'all' ? 'all' : parseInt(val, 10));
                }}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer py-1"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    พ.ศ. {y + 543}
                  </option>
                ))}
                <option value="all">ทุกปี</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextYear}
              title="ปีถัดไป"
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Action Export Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              id="btn-export-excel"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
              title="ดาวน์โหลดไฟล์ Microsoft Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3 sm:gap-3.5">
        {/* Total */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-slate-500">
            ผู้สมัครทั้งหมด
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-400 font-medium border-t border-slate-100 pt-1.5">
            {selectedYear !== 'all' ? `พ.ศ. ${selectedYear + 543}` : 'ทุกปีในระบบ'}
          </div>
        </div>

        {/* Passed */}
        <div className="bg-emerald-50/40 p-3.5 rounded-2xl border border-emerald-100 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-emerald-700">
            ผ่านสัมภาษณ์
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-emerald-600">
            {stats.passed}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold border-t border-emerald-100 pt-1.5">
            Pass: {stats.passRate}%
          </div>
        </div>

        {/* Comparing */}
        <div className="bg-amber-50/40 p-3.5 rounded-2xl border border-amber-100 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-amber-700">
            รอเปรียบเทียบ
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-amber-600">
            {stats.comparing}
          </div>
          <div className="text-[11px] text-amber-600 font-semibold border-t border-amber-100 pt-1.5">
            Under Review
          </div>
        </div>

        {/* Failed */}
        <div className="bg-rose-50/40 p-3.5 rounded-2xl border border-rose-100 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-rose-700">
            ไม่ผ่านคัดเลือก
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-rose-600">
            {stats.failed}
          </div>
          <div className="text-[11px] text-rose-500 font-medium border-t border-rose-100 pt-1.5">
            Rejected
          </div>
        </div>

        {/* Pending */}
        <div className="bg-blue-50/40 p-3.5 rounded-2xl border border-blue-100 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-blue-700">
            รอดำเนินการ
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-blue-600">
            {stats.pending}
          </div>
          <div className="text-[11px] text-blue-600 font-medium border-t border-blue-100 pt-1.5">
            Upcoming
          </div>
        </div>

        {/* Blacklist */}
        <div className="bg-zinc-900 p-3.5 rounded-2xl border border-zinc-800 text-white shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-zinc-300">
            Blacklist
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-zinc-100">
            {stats.blacklist}
          </div>
          <div className="text-[11px] text-zinc-400 font-medium border-t border-zinc-800 pt-1.5">
            แบล็กลิสต์
          </div>
        </div>

        {/* Cancelled */}
        <div className="bg-slate-100/80 p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-slate-600">
            ยกเลิก/สละสิทธิ์
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-slate-700">
            {stats.cancelled}
          </div>
          <div className="text-[11px] text-slate-500 font-medium border-t border-slate-200 pt-1.5">
            Cancelled
          </div>
        </div>

        {/* Avg Score */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="text-[11px] font-bold text-slate-500">
            คะแนนเฉลี่ย
          </div>
          <div className="my-1.5 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.averageScore > 0 ? stats.averageScore : '-'}
            <span className="text-xs font-normal text-slate-400">/100</span>
          </div>
          <div className="text-[11px] text-slate-400 font-medium border-t border-slate-100 pt-1.5">
            Average Score
          </div>
        </div>
      </div>

      {/* Section 1: กราฟวงกลมภาพรวม 2 วง (พร้อมเส้นโยงแสดงสัดส่วน %) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Overall Status Breakdown Pie Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">Status Overview</span>
              <h3 className="text-base font-bold text-slate-900">
                สัดส่วนสถานะการประเมิน
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                ภาพรวมผลการประเมินทุกฝ่าย ({stats.total} คน) พร้อมแสดง % สัดส่วน
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              รวม {stats.total} คน
            </span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {statusPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="44%"
                    innerRadius={40}
                    outerRadius={68}
                    paddingAngle={3}
                    dataKey="value"
                    label={renderPieLeaderLabel}
                    labelLine={false}
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`status-pie-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any) => [`${value} ท่าน (${stats.total > 0 ? Math.round((Number(value) / stats.total) * 100) : 0}%)`, name]}
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-medium text-center py-10">
                ยังไม่มีข้อมูลสถานะการประเมิน
              </div>
            )}
          </div>
        </div>

        {/* 2. Department Proportions Pie Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">Department Proportions</span>
              <h3 className="text-base font-bold text-slate-900">
                สัดส่วนผู้สมัครแยกตามฝ่าย
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                สัดส่วนปริมาณผู้สมัครแยกตามแต่ละฝ่าย
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {departmentPieData.length} ฝ่าย
            </span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {departmentPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <Pie
                    data={departmentPieData}
                    cx="50%"
                    cy="44%"
                    innerRadius={40}
                    outerRadius={68}
                    paddingAngle={3}
                    dataKey="value"
                    label={renderPieLeaderLabel}
                    labelLine={false}
                  >
                    {departmentPieData.map((entry, index) => (
                      <Cell key={`dept-pie-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any) => [`${value} ท่าน`, 'ผู้สมัคร']}
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-medium text-center py-10">
                ยังไม่มีข้อมูลฝ่าย
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: กราฟแยกตามเดือน (Row 2 - กราฟแท่งแยกตามเดือน & กราฟเส้นแนวโน้มแยกตามเดือน) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Monthly Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">Monthly Schedule</span>
              <h3 className="text-base font-bold text-slate-900">
                จำนวนการสัมภาษณ์แยกตามเดือน
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                ปริมาณผู้เข้าสัมภาษณ์ในแต่ละเดือน (ม.ค. - ธ.ค.)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              12 เดือน
            </span>
          </div>

          <div className="h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 15, right: 10, left: -25, bottom: 15 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 600 }}
                  interval={0}
                  tickMargin={4}
                />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  formatter={(value: any, name: any, item: any) => {
                    const p = item?.payload;
                    return [
                      `${value} ท่าน (ผ่าน: ${p?.passed || 0}, รอเทียบ: ${p?.comparing || 0}, ไม่ผ่าน: ${p?.failed || 0}, รอดำเนินการ: ${p?.pending || 0})`,
                      'จำนวนสัมภาษณ์',
                    ];
                  }}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Bar
                  dataKey="total"
                  name="จำนวนนัดสัมภาษณ์"
                  fill="#3b82f6"
                  barSize={16}
                  radius={[4, 4, 0, 0]}
                >
                  <LabelList
                    dataKey="total"
                    position="top"
                    fill="#1e293b"
                    fontSize={10.5}
                    fontWeight={700}
                    offset={5}
                    formatter={(val: any) => (val > 0 ? `${val}` : '')}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Trend Line Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">Monthly Trends</span>
              <h3 className="text-base font-bold text-slate-900">
                แนวโน้มการสัมภาษณ์แยกตามเดือน
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                เส้นแนวโน้มผู้เข้าสัมภาษณ์และผู้ผ่านการสัมภาษณ์
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              Trend Line
            </span>
          </div>

          <div className="h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthlyData}
                margin={{ top: 15, right: 15, left: -25, bottom: 15 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 600 }}
                  interval={0}
                  tickMargin={4}
                />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px', paddingBottom: '6px' }} />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="นัดสัมภาษณ์ทั้งหมด"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#3b82f6' }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="passed"
                  name="ผ่านการสัมภาษณ์"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#10b981' }}
                />
                <Line
                  type="monotone"
                  dataKey="comparing"
                  name="รอเปรียบเทียบ"
                  stroke="#f59e0b"
                  strokeWidth={1.8}
                  strokeDasharray="3 3"
                  dot={{ r: 2.5, fill: '#f59e0b' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Section 3: นัดสัมภาษณ์แยกตามวัน (ข้อมูลรายสัปดาห์) & การกระจายตัวตามฝ่าย (User Request 5) */}
      <div className="space-y-5">
        {/* Weekly Schedule Analytics Card (Split 50/50 Layout - แบ่งหน้าเป็นครึ่งๆ เพื่อไม่ให้เปลืองพื้นที่) */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
          {/* Header & Week Navigation Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600">
                  Weekly Schedule & Trends
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-200">
                  รวมสัปดาห์นี้: {totalWeekInterviews} นัดหมาย
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">
                สรุปนัดสัมภาษณ์รายสัปดาห์
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                ตารางนัดหมายและการกระจายตัวของผู้เข้าสัมภาษณ์ แสดงผลแบ่งครึ่งซ้าย-ขวาอย่างกระชับ
              </p>
            </div>

            {/* Week Navigator Controller */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-2xs">
                <button
                  type="button"
                  onClick={handlePrevWeek}
                  title="สัปดาห์ก่อนหน้า"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">สัปดาห์ก่อน</span>
                </button>

                <div className="px-3 py-1 text-xs font-bold text-slate-800 border-x border-slate-200 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{weekRangeLabel}</span>
                </div>

                <button
                  type="button"
                  onClick={handleNextWeek}
                  title="สัปดาห์ถัดไป"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
                >
                  <span className="hidden sm:inline">สัปดาห์ถัดไป</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleTodayWeek}
                className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer"
                title="กลับไปสัปดาห์ปัจจุบัน"
              >
                สัปดาห์นี้
              </button>
            </div>
          </div>

          {/* 50/50 Split Screen Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Left Half (ครึ่งซ้าย): กราฟแท่ง 7 วัน & สรุปผลสัมภาษณ์ประจำสัปดาห์ */}
            <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-800">กราฟเปรียบเทียบนัดหมาย 7 วัน</span>
                  </div>
                  <span className="text-[10.5px] font-medium text-slate-500">
                    นัดหมายรวม: {totalWeekInterviews} ท่าน
                  </span>
                </div>

                {/* Bar Chart Representation for the 7 Days */}
                <div className="h-56 w-full mb-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dayOfWeekData}
                      margin={{ top: 15, right: 10, left: -25, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="dateLabel"
                        tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 600 }}
                        interval={0}
                        tickMargin={4}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                      <Tooltip
                        formatter={(value: any, name: any, item: any) => {
                          const p = item?.payload;
                          return [
                            `${value} ท่าน (ผ่าน: ${p?.passed || 0}, รอเทียบ: ${p?.comparing || 0}, ไม่ผ่าน: ${p?.failed || 0}, รอดำเนินการ: ${p?.pending || 0}${p?.blacklist ? `, Blacklist: ${p.blacklist}` : ''})`,
                            p?.name || 'จำนวนสัมภาษณ์',
                          ];
                        }}
                        contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                      />
                      <Bar
                        dataKey="total"
                        name="จำนวนนัดสัมภาษณ์"
                        barSize={24}
                        radius={[6, 6, 0, 0]}
                      >
                        <LabelList
                          dataKey="total"
                          position="top"
                          fill="#1e293b"
                          fontSize={11}
                          fontWeight={700}
                          offset={5}
                          formatter={(val: any) => (val > 0 ? `${val} คน` : '0')}
                        />
                        {dayOfWeekData.map((entry, index) => (
                          <Cell key={`day-cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Status summary tiles for the week */}
              <div className="pt-3 border-t border-slate-200/80 grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
                <div className="p-2 bg-white rounded-lg border border-slate-200/70 shadow-2xs">
                  <div className="text-[10px] text-slate-500 font-semibold">ทั้งหมด</div>
                  <div className="text-base font-bold text-slate-800">{totalWeekInterviews}</div>
                </div>
                <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200/60 shadow-2xs">
                  <div className="text-[10px] text-emerald-700 font-semibold">ผ่าน</div>
                  <div className="text-base font-bold text-emerald-700">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.passed, 0)}
                  </div>
                </div>
                <div className="p-2 bg-amber-50 rounded-lg border border-amber-200/60 shadow-2xs">
                  <div className="text-[10px] text-amber-700 font-semibold">รอเทียบ</div>
                  <div className="text-base font-bold text-amber-700">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.comparing, 0)}
                  </div>
                </div>
                <div className="p-2 bg-rose-50 rounded-lg border border-rose-200/60 shadow-2xs">
                  <div className="text-[10px] text-rose-700 font-semibold">ไม่ผ่าน</div>
                  <div className="text-base font-bold text-rose-700">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.failed, 0)}
                  </div>
                </div>
                <div className="p-2 bg-blue-50 rounded-lg border border-blue-200/60 shadow-2xs">
                  <div className="text-[10px] text-blue-700 font-semibold">รอดำเนินการ</div>
                  <div className="text-base font-bold text-blue-700">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.pending, 0)}
                  </div>
                </div>
                <div className="p-2 bg-zinc-900 text-white rounded-lg border border-zinc-800 shadow-2xs">
                  <div className="text-[10px] text-zinc-300 font-semibold">Blacklist</div>
                  <div className="text-base font-bold text-zinc-100">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.blacklist, 0)}
                  </div>
                </div>
                <div className="p-2 bg-slate-100 rounded-lg border border-slate-200 shadow-2xs">
                  <div className="text-[10px] text-slate-600 font-semibold">ยกเลิก</div>
                  <div className="text-base font-bold text-slate-700">
                    {weeklyScheduleData.reduce((acc, d) => acc + d.cancelled, 0)}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Half (ครึ่งขวา): รายการตารางนัดหมายรายวัน 7 วัน */}
            <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">รายการนัดหมายรายวัน (7 วัน)</span>
                </div>
                <span className="text-[10.5px] font-medium text-slate-500">
                  คลิกเพื่อดู/แก้ไขรายละเอียด
                </span>
              </div>

              {/* Scrollable list of 7 days */}
              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {weeklyScheduleData.map((day) => {
                  return (
                    <div
                      key={day.dateStr}
                      className={`p-2.5 rounded-xl border transition-all ${
                        day.isToday
                          ? 'bg-blue-50/90 border-blue-300 ring-1 ring-blue-400/40 shadow-2xs'
                          : day.total > 0
                          ? 'bg-white border-slate-200 shadow-2xs'
                          : 'bg-white/60 border-slate-100 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: day.color }}
                          />
                          <span className="text-xs font-bold text-slate-800">
                            วัน{day.dayName}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {day.dateNumber} {day.monthName}
                          </span>
                          {day.isToday && (
                            <span className="text-[9.5px] font-bold px-1.5 py-0.2 bg-blue-600 text-white rounded">
                              วันนี้
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">
                            {day.total}{' '}
                            <span className="text-[10px] font-normal text-slate-500">คน</span>
                          </span>
                          {day.total > 0 && (
                            <div className="flex items-center gap-1">
                              {day.passed > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  ผ่าน {day.passed}
                                </span>
                              )}
                              {day.comparing > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  เทียบ {day.comparing}
                                </span>
                              )}
                              {day.failed > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                                  ตก {day.failed}
                                </span>
                              )}
                              {day.pending > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                                  รอ {day.pending}
                                </span>
                              )}
                              {day.blacklist > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800">
                                  BL {day.blacklist}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Candidate Appointments for that Day */}
                      {day.interviews.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-slate-100">
                          {day.interviews.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectInterview(item)}
                              className="text-left p-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 transition-all cursor-pointer group flex items-center justify-between gap-1"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-bold text-slate-800 truncate group-hover:text-blue-600">
                                  {item.time} {item.candidateName}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {item.position}
                                </div>
                              </div>
                              <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 bg-white border border-slate-200 text-slate-600">
                                {item.department || 'ทั่วไป'}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[10.5px] text-slate-400 italic pt-1 text-center">
                          ไม่มีนัดหมาย
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Department Breakdown Stacked Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Department Breakdown
              </span>
              <h3 className="text-base font-bold text-slate-900">
                จำนวนผู้เข้าสัมภาษณ์แยกตามฝ่าย
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                สัดส่วนผลการคัดเลือกแยกตามฝ่าย (ผ่าน, รอเปรียบเทียบ, ไม่ผ่าน, รอดำเนินการ, แบล็กลิสต์, สละสิทธิ์)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 self-start sm:self-auto">
              สรุป {departmentBarData.length} ฝ่าย
            </span>
          </div>

          <div className="h-80 w-full pt-1">
            {departmentBarData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentBarData}
                  margin={{ top: 26, right: 15, left: -20, bottom: 45 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 600 }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={45}
                    tickMargin={5}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    allowDecimals={false}
                    domain={[0, (dataMax: number) => Math.max(dataMax + 2, 4)]}
                  />
                  <Tooltip
                    filterNull={true}
                    formatter={(value: any, name: any) => {
                      if (name === 'dummyTotal' || name === '' || !name) return null;
                      const labels: Record<string, string> = {
                        passed: 'ผ่านการสัมภาษณ์',
                        comparing: 'รอเปรียบเทียบ',
                        failed: 'ไม่ผ่าน',
                        pending: 'รอดำเนินการ',
                        blacklist: 'แบล็กลิสต์',
                        cancelled: 'ยกเลิก / สละสิทธิ์',
                        total: 'รวมทั้งหมด',
                      };
                      return [`${value} ท่าน`, labels[name] || name];
                    }}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    }}
                  />
                  <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px', paddingBottom: '6px' }} />
                  <Bar dataKey="passed" name="ผ่าน" fill="#10b981" stackId="dept" barSize={24} />
                  <Bar dataKey="comparing" name="รอเทียบ" fill="#f59e0b" stackId="dept" barSize={24} />
                  <Bar dataKey="failed" name="ไม่ผ่าน" fill="#f43f5e" stackId="dept" barSize={24} />
                  <Bar dataKey="pending" name="รอดำเนินการ" fill="#3b82f6" stackId="dept" barSize={24} />
                  <Bar dataKey="blacklist" name="แบล็กลิสต์" fill="#18181b" stackId="dept" barSize={24} />
                  <Bar dataKey="cancelled" name="ยกเลิก/สละสิทธิ์" fill="#94a3b8" stackId="dept" radius={[4, 4, 0, 0]} barSize={24} />
                  {/* Top total label on each stacked bar */}
                  <Bar
                    dataKey="dummyTotal"
                    name=""
                    fill="transparent"
                    stroke="none"
                    stackId="dept"
                    legendType="none"
                    tooltipType="none"
                    isAnimationActive={false}
                  >
                    <LabelList
                      dataKey="total"
                      position="top"
                      content={(props: any) => {
                        const { x, y, width, value } = props;
                        if (!value || Number(value) <= 0) return null;
                        return (
                          <text
                            x={Number(x) + Number(width) / 2}
                            y={Number(y) - 6}
                            fill="#0f172a"
                            textAnchor="middle"
                            fontSize={11.5}
                            fontWeight={700}
                          >
                            {value}
                          </text>
                        );
                      }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs font-medium">
                ยังไม่มีข้อมูลฝ่ายที่มีการสัมภาษณ์
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section: สรุปตำแหน่งงานที่ว่าง & ผู้เข้าสัมภาษณ์ (ย้ายมาต่อจากกราฟจำนวนผู้เข้าสัมภาษณ์แยกตามฝ่าย) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Job Vacancy & Pipeline Summary
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                สรุปตำแหน่งงานที่ว่าง & ผู้เข้าสัมภาษณ์
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                รายงานตำแหน่งงานที่เปิดรับ อัตราที่ต้องการ ระยะเวลาที่ตำแหน่งว่าง และสถิติผลสัมภาษณ์ของผู้สมัคร
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <span>ตำแหน่งที่ยังเปิดรับ:</span>
              <span className="font-bold text-blue-600">
                {vacancySummaryList.filter((v) => !v.isCompleted).length} ตำแหน่ง
              </span>
            </div>
            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <span>ได้คนแล้ว / ปิดรับ:</span>
              <span className="font-bold text-emerald-600">
                {vacancySummaryList.filter((v) => v.isCompleted).length} ตำแหน่ง
              </span>
            </div>
            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <span>รวมอัตราที่ต้องการ:</span>
              <span className="font-bold text-indigo-600">
                {vacancies
                  .filter((v) => v.status === 'open')
                  .reduce((acc, v) => acc + (v.quota || 1), 0)}{' '}
                อัตรา
              </span>
            </div>
          </div>
        </div>

        {vacancySummaryList.length > 0 ? (
          <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="py-3 px-4">ฝ่าย / แผนก</th>
                  <th className="py-3 px-4">ตำแหน่งงาน</th>
                  <th className="py-3 px-4 text-center">อัตราที่รับ</th>
                  <th className="py-3 px-4 text-center">สัมภาษณ์ไปแล้ว</th>
                  <th className="py-3 px-4">สถานะผู้สมัครที่สัมภาษณ์</th>
                  <th className="py-3 px-4">ตำแหน่งนี้ว่างมากี่วันแล้ว</th>
                  <th className="py-3 px-4 text-center">สถานะตำแหน่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vacancySummaryList.map((item) => {
                  const vac = item.vac;
                  return (
                    <tr key={vac.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* ฝ่าย */}
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {vac.department ? (
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border"
                            style={{
                              backgroundColor: `${item.deptColor}15`,
                              borderColor: `${item.deptColor}40`,
                              color: item.deptColor,
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full mr-1.5 shrink-0"
                              style={{ backgroundColor: item.deptColor }}
                            />
                            {vac.department}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>

                      {/* ตำแหน่ง */}
                      <td className="py-3.5 px-4 font-bold text-slate-900 text-sm">
                        {vac.position}
                        {vac.notes && (
                          <div className="text-[11px] font-normal text-slate-500 line-clamp-1 mt-0.5">
                            {vac.notes}
                          </div>
                        )}
                      </td>

                      {/* อัตรา */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 bg-blue-50 text-blue-700 rounded-full font-bold text-xs border border-blue-200">
                          {vac.quota || 1} อัตรา
                        </span>
                      </td>

                      {/* สัมภาษณ์ไปแล้วกี่คน */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold ${
                            item.totalInterviewed > 0
                              ? 'bg-slate-100 text-slate-900 border border-slate-200'
                              : 'bg-slate-50 text-slate-400 border border-slate-100'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5 mr-1 text-slate-500" />
                          {item.totalInterviewed} ท่าน
                        </span>
                      </td>

                      {/* สถานะผู้สมัครที่สัมภาษณ์ */}
                      <td className="py-3.5 px-4">
                        {item.totalInterviewed > 0 ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {item.passed > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ผ่าน {item.passed}
                              </span>
                            )}
                            {item.comparing > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                รอเทียบ {item.comparing}
                              </span>
                            )}
                            {item.failed > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                ไม่ผ่าน {item.failed}
                              </span>
                            )}
                            {item.pending > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                รอสัมภาษณ์ {item.pending}
                              </span>
                            )}
                            {item.blacklist > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-zinc-900 text-zinc-100 border border-zinc-800">
                                Blacklist {item.blacklist}
                              </span>
                            )}
                            {item.cancelled > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                                ยกเลิก {item.cancelled}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">
                            ยังไม่มีผู้เข้าสัมภาษณ์
                          </span>
                        )}
                      </td>

                      {/* ตำแหน่งนี้ว่างมากี่วันแล้ว */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          {item.isCompleted ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 shrink-0" />
                              สรรหาเสร็จสิ้น: {item.daysVacant} วัน
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                item.daysVacant >= 30
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : item.daysVacant >= 14
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5 mr-1 shrink-0" />
                              ว่างมาแล้ว {item.daysVacant} วัน
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 font-medium">
                            {item.isClosed
                              ? `(สิ้นสุดการนับวัน ${vac.closedAt ? `ณ วันที่ ${formatThaiDateShort(vac.closedAt)}` : ''})`
                              : `(เริ่มนับตั้งแต่ ${formatThaiDateShort(vac.vacantSince)})`}
                          </span>
                        </div>
                      </td>

                      {/* สถานะตำแหน่ง */}
                      <td className="py-3.5 px-4 text-center">
                        {item.isClosed ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-amber-700 shrink-0" />
                            ปิดรับสมัครแล้ว {item.passed > 0 ? `(ได้คนแล้ว ${item.passed}/${item.quota} อัตรา)` : ''}
                          </span>
                        ) : item.hasPassedCandidate ? (
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs"
                            title="มีผู้ผ่านการสัมภาษณ์แล้ว เจ้าหน้าที่สามารถไปกดปิดรับสมัครที่หน้าตั้งค่าเพื่อหยุดการนับวัน"
                          >
                            <span className="w-2 h-2 rounded-full bg-blue-600 mr-1.5 animate-pulse" />
                            ผ่านแล้ว {item.passed}/{item.quota} (รอ HR กดปิดรับสมัคร)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                            เปิดรับสมัคร
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-10 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <div className="text-sm font-bold text-slate-700">ยังไม่มีข้อมูลตำแหน่งที่ว่างในระบบ</div>
            <p className="text-xs text-slate-500 mt-1">
              คุณสามารถไปลงข้อมูลตำแหน่งที่ว่างได้ที่เมนู "ตั้งค่าระบบ" &gt; "จัดการตำแหน่งที่ว่าง (Job Vacancies)"
            </p>
          </div>
        )}
      </div>

      {/* Filterable Comprehensive Real-time Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Table Toolbar & Filters */}
        <div className="p-5 border-b border-slate-100 bg-slate-50 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">Master Records</span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                รายการสรุปผลการสัมภาษณ์ ({filteredInterviews.length} รายการ)
              </h3>
            </div>

            <button
              id="btn-add-table"
              onClick={onOpenNewModal}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 self-start sm:self-auto shadow-xs"
            >
              + เพิ่มผู้สมัครใหม่
            </button>
          </div>

          {/* Active Department Filter Banner */}
          {departmentFilter !== 'all' && (
            <div className="p-2.5 bg-blue-50 rounded-xl border border-blue-200 flex items-center justify-between text-xs text-blue-900 font-medium">
              <span className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-blue-600" />
                <span>กำลังกรองข้อมูลเฉพาะฝ่าย: <strong>"{departmentFilter}"</strong> (พบ {filteredInterviews.length} รายการ)</span>
              </span>
              <button
                type="button"
                onClick={() => setDepartmentFilter('all')}
                className="text-xs font-bold text-blue-700 hover:text-blue-900 underline cursor-pointer"
              >
                แสดงทุกฝ่าย
              </button>
            </div>
          )}

          {/* Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-200">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ, ตำแหน่ง..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
              />
            </div>

            {/* Department Filter */}
            <div>
              <select
                id="filter-department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              >
                <option value="all">ทุกฝ่าย / แผนก (All)</option>
                {departmentStats.map((dept) => (
                  <option key={dept.name} value={dept.name}>
                    {dept.name} ({dept.total})
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              >
                <option value="all">สถานะทั้งหมด ({yearlyInterviews.length})</option>
                <option value="pending">⏳ รอดำเนินการ ({stats.pending})</option>
                <option value="passed">✅ ผ่านการสัมภาษณ์ ({stats.passed})</option>
                <option value="comparing">⚖️ รอเปรียบเทียบ ({stats.comparing})</option>
                <option value="failed">❌ ไม่ผ่านการสัมภาษณ์ ({stats.failed})</option>
                <option value="blacklist">⛔ แบล็กลิสต์ ({stats.blacklist})</option>
                <option value="cancelled">🚫 ยกเลิก / สละสิทธิ์ ({stats.cancelled})</option>
              </select>
            </div>

            {/* Position Filter */}
            <div>
              <select
                id="filter-position"
                value={positionFilter}
                onChange={(e) => setPositionFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              >
                <option value="all">ทุกตำแหน่งงาน (All)</option>
                {PRESET_POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Start */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 shrink-0">จาก:</span>
              <input
                type="date"
                value={dateFilterStart}
                onChange={(e) => setDateFilterStart(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
              />
            </div>

            {/* Date End */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 shrink-0">ถึง:</span>
              <input
                type="date"
                value={dateFilterEnd}
                onChange={(e) => setDateFilterEnd(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Data Table with Scrollable Container (User Request) */}
        <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="py-3 px-4">วันที่ & เวลา</th>
                <th className="py-3 px-4">ผู้ถูกสัมภาษณ์</th>
                <th className="py-3 px-4">ตำแหน่ง & แผนก</th>
                <th className="py-3 px-4">ผู้สัมภาษณ์</th>
                <th className="py-3 px-4">รูปแบบ & ลิงก์</th>
                <th className="py-3 px-4">สถานะการสัมภาษณ์</th>
                <th className="py-3 px-4">คะแนน</th>
                <th className="py-3 px-4 text-right">จัดการ</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredInterviews.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 text-sm font-medium">
                    ไม่พบข้อมูลนัดหมายที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filteredInterviews.map((item) => {
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Date & Time */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {formatThaiDateShort(item.date)}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 font-medium">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {item.startTime} - {item.endTime} น.
                        </div>
                      </td>

                      {/* Candidate Name & Contact */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{item.candidateName}</div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <a href={`tel:${item.phone}`} className="hover:underline hover:text-blue-600">{item.phone}</a>
                        </div>
                        {item.email && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[160px]">{item.email}</div>
                        )}
                      </td>

                      {/* Position & Department */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{item.position}</div>
                        {item.department ? (
                          <div className="mt-0.5">
                            <span
                              className="inline-block text-[10px] font-bold px-2 py-0.5 rounded border"
                              style={{
                                backgroundColor: `${getDepartmentColor(item.department, departments)}18`,
                                borderColor: `${getDepartmentColor(item.department, departments)}40`,
                                color: getDepartmentColor(item.department, departments),
                              }}
                            >
                              {item.department}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400 uppercase tracking-wider">ทั่วไป</div>
                        )}
                      </td>

                      {/* Interviewer */}
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        <div className="line-clamp-2 max-w-[180px]">{item.interviewerName}</div>
                      </td>

                      {/* Format & Quick Link */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.format === 'online' ? (
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                              <Video className="w-3 h-3" /> ออนไลน์
                            </span>
                            {item.locationOrLink && (
                              <button
                                onClick={() => {
                                  const url = normalizeMeetingUrl(item.locationOrLink || '');
                                  window.open(url, '_blank', 'noopener,noreferrer');
                                }}
                                title="กดเปิดลิงก์ประชุมทันที"
                                className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-100 rounded transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            <Building className="w-3 h-3" /> ออนไซต์
                          </span>
                        )}
                      </td>

                      {/* Admin Instant Status Changer - Full 6 Statuses */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          id={`select-status-${item.id}`}
                          value={item.status}
                          onChange={(e) => onQuickChangeStatus(item, e.target.value as InterviewStatus)}
                          title="เปลี่ยนสถานะการสัมภาษณ์ได้ทันที"
                          className={`px-2.5 py-1.5 text-xs font-bold rounded-xl border shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                            item.status === 'passed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              : item.status === 'comparing'
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                              : item.status === 'failed'
                              ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                              : item.status === 'blacklist'
                              ? 'bg-zinc-900 text-zinc-100 border-zinc-800 hover:bg-zinc-800'
                              : item.status === 'cancelled'
                              ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                              : 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100'
                          }`}
                        >
                          <option value="pending" className="bg-white text-blue-700 font-semibold">⏳ รอดำเนินการ</option>
                          <option value="passed" className="bg-white text-emerald-700 font-semibold">✅ ผ่านการสัมภาษณ์</option>
                          <option value="comparing" className="bg-white text-amber-700 font-semibold">⚖️ รอเปรียบเทียบ</option>
                          <option value="failed" className="bg-white text-rose-700 font-semibold">❌ ไม่ผ่านการสัมภาษณ์</option>
                          <option value="blacklist" className="bg-white text-zinc-900 font-semibold">⛔ แบล็กลิสต์ (Blacklist)</option>
                          <option value="cancelled" className="bg-white text-slate-600 font-semibold">🚫 ยกเลิก / สละสิทธิ์</option>
                        </select>
                      </td>

                      {/* Score */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.score !== undefined ? (
                          <span className="font-bold text-slate-900">{item.score}/100</span>
                        ) : (
                          <span className="text-slate-300 font-medium">-</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            id={`btn-edit-item-${item.id}`}
                            onClick={() => onSelectInterview(item)}
                            title="แก้ไขข้อมูล / ใส่ผลประเมิน"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            id={`btn-delete-item-${item.id}`}
                            onClick={() => onRequestDeleteInterview(item)}
                            title="ลบรายการนี้"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
