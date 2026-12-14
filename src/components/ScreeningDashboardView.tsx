import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  XCircle,
  Users,
  Globe,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  UserCheck,
  Briefcase,
  TrendingUp,
  Send,
  Clock,
  UserX,
} from 'lucide-react';
import { ApplicantScreening, DepartmentForwardStatus } from '../types';
import { THAI_MONTHS, THAI_MONTHS_SHORT, formatThaiDate } from '../utils/dateUtils';

interface ScreeningDashboardViewProps {
  screenings: ApplicantScreening[];
  onGoToScreening?: () => void;
}

const CHANNEL_COLORS = [
  '#2563eb', // Blue
  '#8b5cf6', // Purple
  '#06b6d4', // Cyan
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#10b981', // Emerald
  '#6366f1', // Indigo
  '#f97316', // Orange
  '#14b8a6', // Teal
  '#64748b', // Slate
];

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

export const ScreeningDashboardView: React.FC<ScreeningDashboardViewProps> = ({
  screenings,
  onGoToScreening,
}) => {
  const currentYearNow = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(currentYearNow);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [summaryTableTab, setSummaryTableTab] = useState<'channel' | 'position' | 'dept'>('channel');

  // Available years from screening records
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYearNow, currentYearNow - 1, currentYearNow + 1]);
    screenings.forEach((s) => {
      if (s.screeningDate) {
        const y = parseInt(s.screeningDate.split('-')[0], 10);
        if (!isNaN(y) && y > 2000 && y < 2100) yearSet.add(y);
      }
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [screenings, currentYearNow]);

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

  // Records filtered by selectedYear (for Monthly chart)
  const yearlyScreenings = useMemo(() => {
    if (selectedYear === 'all') return screenings;
    return screenings.filter(
      (s) => s.screeningDate && s.screeningDate.startsWith(String(selectedYear))
    );
  }, [screenings, selectedYear]);

  // Records filtered by selectedYear AND selectedMonth (for KPIs, Pies, Channel, Position)
  const filteredScreenings = useMemo(() => {
    if (selectedMonth === 'all') return yearlyScreenings;
    const monthStr = String(selectedMonth + 1).padStart(2, '0');
    return yearlyScreenings.filter((s) => {
      if (!s.screeningDate) return false;
      const parts = s.screeningDate.split('-');
      return parts[1] === monthStr;
    });
  }, [yearlyScreenings, selectedMonth]);

  // Core KPI Stats
  const stats = useMemo(() => {
    const total = filteredScreenings.length;
    const passed = filteredScreenings.filter((s) => s.status === 'passed').length;
    const failed = filteredScreenings.filter((s) => s.status === 'failed').length;
    const sent = filteredScreenings.filter((s) => normalizeSentToDept(s.sentToDept) === 'sent').length;
    const sentNotInterested = filteredScreenings.filter(
      (s) => normalizeSentToDept(s.sentToDept) === 'sent_not_interested'
    ).length;
    const notSent = total - sent - sentNotInterested;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const failRate = total > 0 ? 100 - passRate : 0;
    const sentRate = total > 0 ? Math.round((sent / total) * 100) : 0;
    const sentNotInterestedRate = total > 0 ? Math.round((sentNotInterested / total) * 100) : 0;
    const notSentRate = total > 0 ? Math.max(0, 100 - sentRate - sentNotInterestedRate) : 0;
    return {
      total,
      passed,
      failed,
      sent,
      sentNotInterested,
      notSent,
      passRate,
      failRate,
      sentRate,
      sentNotInterestedRate,
      notSentRate,
    };
  }, [filteredScreenings]);

  // Status Donut Data
  const statusPieData = useMemo(() => {
    return [
      { name: 'ผ่านการคัดกรอง', value: stats.passed, color: '#10b981' },
      { name: 'ไม่ผ่านการคัดกรอง', value: stats.failed, color: '#f43f5e' },
    ].filter((item) => item.value > 0);
  }, [stats]);

  // Department Forwarding Status Donut Data
  const deptForwardPieData = useMemo(() => {
    return [
      { name: 'ส่งให้ฝ่ายพิจารณาแล้ว', value: stats.sent, color: '#6366f1' },
      { name: 'ส่งแล้วไม่สนใจนัดสัมภาษณ์', value: stats.sentNotInterested, color: '#64748b' },
      { name: 'ยังไม่ส่งฝ่ายพิจารณา', value: stats.notSent, color: '#f59e0b' },
    ].filter((item) => item.value > 0);
  }, [stats]);

  // Channel Analytics
  const channelStats = useMemo(() => {
    const map = new Map<string, { name: string; total: number; passed: number; failed: number }>();

    filteredScreenings.forEach((item) => {
      const chName = (item.channel || '').trim() || 'ไม่ระบุช่องทาง';
      const current = map.get(chName) || { name: chName, total: 0, passed: 0, failed: 0 };
      current.total += 1;
      if (item.status === 'passed') current.passed += 1;
      else current.failed += 1;
      map.set(chName, current);
    });

    return Array.from(map.values())
      .map((item, idx) => ({
        ...item,
        passRate: item.total > 0 ? Math.round((item.passed / item.total) * 100) : 0,
        color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredScreenings]);

  const channelPieData = useMemo(() => {
    return channelStats.map((ch) => ({
      name: ch.name,
      value: ch.total,
      color: ch.color,
    }));
  }, [channelStats]);

  // Top Channel
  const topChannel = channelStats.length > 0 ? channelStats[0] : null;

  // Position Analytics
  const positionStats = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        total: number;
        passed: number;
        failed: number;
        sent: number;
        sentNotInterested: number;
        notSent: number;
      }
    >();

    filteredScreenings.forEach((item) => {
      const posName = (item.position || '').trim() || 'ไม่ระบุตำแหน่ง';
      const current = map.get(posName) || {
        name: posName,
        total: 0,
        passed: 0,
        failed: 0,
        sent: 0,
        sentNotInterested: 0,
        notSent: 0,
      };
      current.total += 1;
      if (item.status === 'passed') current.passed += 1;
      else current.failed += 1;

      const deptStatus = normalizeSentToDept(item.sentToDept);
      if (deptStatus === 'sent') current.sent += 1;
      else if (deptStatus === 'sent_not_interested') current.sentNotInterested += 1;
      else current.notSent += 1;

      map.set(posName, current);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        passRate: item.total > 0 ? Math.round((item.passed / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredScreenings]);

  // Top 10 positions for horizontal bar chart
  const topPositionsChartData = useMemo(() => {
    return positionStats.slice(0, 10).map((p) => ({
      ...p,
      shortName: p.name.length > 24 ? `${p.name.slice(0, 22)}...` : p.name,
    }));
  }, [positionStats]);

  // Monthly Trend Data (Jan - Dec for selectedYear)
  const monthlyData = useMemo(() => {
    const months = THAI_MONTHS_SHORT.map((name, idx) => ({
      monthIndex: idx,
      name,
      total: 0,
      passed: 0,
      failed: 0,
      sent: 0,
      sentNotInterested: 0,
      notSent: 0,
    }));

    yearlyScreenings.forEach((item) => {
      if (!item.screeningDate) return;
      const parts = item.screeningDate.split('-');
      if (parts.length >= 2) {
        const mIdx = parseInt(parts[1], 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          months[mIdx].total += 1;
          if (item.status === 'passed') months[mIdx].passed += 1;
          else months[mIdx].failed += 1;

          const deptStatus = normalizeSentToDept(item.sentToDept);
          if (deptStatus === 'sent') months[mIdx].sent += 1;
          else if (deptStatus === 'sent_not_interested') months[mIdx].sentNotInterested += 1;
          else months[mIdx].notSent += 1;
        }
      }
    });

    return months;
  }, [yearlyScreenings]);

  // Custom Pie Chart Leader Label (same visual style as DashboardView)
  const renderPieLeaderLabel = (props: any) => {
    const { cx, cy, midAngle, outerRadius, percent, fill } = props;
    if (!percent || percent < 0.02) return null;

    const RADIAN = Math.PI / 180;
    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const sx = cx + (outerRadius + 3) * cos;
    const sy = cy + (outerRadius + 3) * sin;
    const mx = cx + (outerRadius + 15) * cos;
    const my = cy + (outerRadius + 15) * sin;
    const isRight = cos >= 0;
    const ex = mx + (isRight ? 16 : -16);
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

  const handleExportExcel = () => {
    const rows = filteredScreenings.map((item, idx) => ({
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
      'ผู้บันทึก': item.recordedBy || '-',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'สรุปคัดกรองผู้สมัคร');
    const todayStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `screening-dashboard-${todayStr}.xlsx`);
  };

  const periodLabel = useMemo(() => {
    const yearTxt = selectedYear === 'all' ? 'ทุกปี' : `พ.ศ. ${selectedYear + 543}`;
    const monthTxt = selectedMonth === 'all' ? 'ทุกเดือน' : THAI_MONTHS[selectedMonth];
    return `${monthTxt} • ${yearTxt}`;
  }, [selectedYear, selectedMonth]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-blue-600 block">
            Applicant Screening Analytics & Charts
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2.5 flex-wrap">
            <span>แดชบอร์ดคัดกรองประวัติผู้สมัคร</span>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-200 shadow-2xs">
              {periodLabel}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl font-medium">
            สรุปข้อมูลการคัดกรองประวัติผู้สมัครเป็นกราฟ วิเคราะห์อัตราผ่านเกณฑ์ แยกตามช่องทางการรับสมัคร ตำแหน่งงาน และแนวโน้มรายเดือน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Year Navigator */}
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

          {/* Month Filter */}
          <select
            value={selectedMonth}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedMonth(val === 'all' ? 'all' : parseInt(val, 10));
            }}
            className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">ทุกเดือน (ทั้งปี)</option>
            {THAI_MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>

          {onGoToScreening && (
            <button
              type="button"
              onClick={onGoToScreening}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>เพิ่ม/จัดการคัดกรอง</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            title="ส่งออกข้อมูลเป็น Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Screened */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">คัดกรองประวัติทั้งหมด</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-slate-900">
            {stats.total} <span className="text-sm font-medium text-slate-400">คน</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium border-t border-slate-100 pt-2">
            ส่งแล้ว {stats.sent} • ไม่สนใจ {stats.sentNotInterested} • ยังไม่ส่ง {stats.notSent}
          </div>
        </div>

        {/* Passed */}
        <div className="bg-emerald-50/50 p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800">ผ่านการคัดกรอง</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-emerald-700">
            {stats.passed} <span className="text-sm font-medium text-emerald-600/80">คน</span>
          </div>
          <div className="text-[11px] text-emerald-700 font-bold border-t border-emerald-200/70 pt-2">
            อัตราการผ่าน: {stats.passRate}% ของผู้สมัครทั้งหมด
          </div>
        </div>

        {/* Failed */}
        <div className="bg-rose-50/50 p-4 sm:p-5 rounded-2xl border border-rose-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-800">ไม่ผ่านการคัดกรอง</span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <XCircle className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-rose-700">
            {stats.failed} <span className="text-sm font-medium text-rose-600/80">คน</span>
          </div>
          <div className="text-[11px] text-rose-700 font-bold border-t border-rose-200/70 pt-2">
            สัดส่วนไม่ผ่าน: {stats.failRate}% ของผู้สมัครทั้งหมด
          </div>
        </div>

        {/* Top Channel */}
        <div className="bg-indigo-50/40 p-4 sm:p-5 rounded-2xl border border-indigo-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-800">ช่องทางสมัครอันดับ 1</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Globe className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-xl sm:text-2xl font-bold text-indigo-900 truncate">
            {topChannel ? topChannel.name : '-'}
          </div>
          <div className="text-[11px] text-indigo-700 font-semibold border-t border-indigo-200/70 pt-2">
            {topChannel
              ? `${topChannel.total} คน (ผ่าน ${topChannel.passed} คน • ${topChannel.passRate}%)`
              : 'ยังไม่มีข้อมูลช่องทาง'}
          </div>
        </div>
      </div>

      {/* Department Forwarding Status KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Sent to Department */}
        <div className="bg-indigo-50/50 p-4 sm:p-5 rounded-2xl border border-indigo-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-900">ส่งให้ฝ่ายพิจารณาแล้ว</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Send className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-indigo-700">
            {stats.sent} <span className="text-sm font-medium text-indigo-600/80">คน</span>
          </div>
          <div className="text-[11px] text-indigo-700 font-bold border-t border-indigo-200/70 pt-2">
            คิดเป็น {stats.sentRate}% ของผู้สมัครทั้งหมด
          </div>
        </div>

        {/* Sent - Not Interested in Interview */}
        <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-300/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">ส่งแล้วไม่สนใจนัดสัมภาษณ์</span>
            <div className="w-9 h-9 rounded-xl bg-slate-200/80 text-slate-700 flex items-center justify-center">
              <UserX className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-slate-800">
            {stats.sentNotInterested}{' '}
            <span className="text-sm font-medium text-slate-500">คน</span>
          </div>
          <div className="text-[11px] text-slate-600 font-bold border-t border-slate-200 pt-2">
            คิดเป็น {stats.sentNotInterestedRate}% ของผู้สมัครทั้งหมด
          </div>
        </div>

        {/* Not Sent Yet */}
        <div className="bg-amber-50/60 p-4 sm:p-5 rounded-2xl border border-amber-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900">ยังไม่ส่งฝ่ายพิจารณา</span>
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="my-2 text-3xl font-bold text-amber-700">
            {stats.notSent} <span className="text-sm font-medium text-amber-600/80">คน</span>
          </div>
          <div className="text-[11px] text-amber-800 font-bold border-t border-amber-200/70 pt-2">
            คิดเป็น {stats.notSentRate}% ของผู้สมัครทั้งหมด
          </div>
        </div>
      </div>

      {/* Charts Row 1: Pie Charts (Status Breakdown & Channel Breakdown) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Screening Status Donut Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Screening Result Ratio
              </span>
              <h3 className="text-base font-bold text-slate-900">
                สัดส่วนผลการคัดกรองประวัติผู้สมัคร
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                เปรียบเทียบจำนวนผู้ผ่านและไม่ผ่านการคัดกรอง ({stats.total} คน)
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              ผ่าน {stats.passRate}%
            </span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {statusPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={44}
                    outerRadius={74}
                    paddingAngle={4}
                    dataKey="value"
                    label={renderPieLeaderLabel}
                    labelLine={false}
                  >
                    {statusPieData.map((entry, idx) => (
                      <Cell key={`scr-status-cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `${value} คน (${
                        stats.total > 0 ? Math.round((Number(value) / stats.total) * 100) : 0
                      }%)`,
                      name,
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '12px', fontWeight: 600 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-medium text-center py-10">
                ยังไม่มีข้อมูลการคัดกรองในช่วงเวลาที่เลือก
              </div>
            )}
          </div>
        </div>

        {/* 2. Channel Proportions Donut Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Application Channels
              </span>
              <h3 className="text-base font-bold text-slate-900">
                สัดส่วนผู้สมัครแยกตามช่องทางที่สมัคร
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                แหล่งที่มาของเรซูเม่ผู้สมัครทั้งหมด ({channelStats.length} ช่องทาง)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {channelStats.length} ช่องทาง
            </span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {channelPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <Pie
                    data={channelPieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={44}
                    outerRadius={74}
                    paddingAngle={3}
                    dataKey="value"
                    label={renderPieLeaderLabel}
                    labelLine={false}
                  >
                    {channelPieData.map((entry, idx) => (
                      <Cell key={`scr-ch-cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `${value} คน (${
                        stats.total > 0 ? Math.round((Number(value) / stats.total) * 100) : 0
                      }%)`,
                      name,
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', fontWeight: 600 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-medium text-center py-10">
                ยังไม่มีข้อมูลช่องทางที่สมัคร
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Monthly Trend Bar Chart & Channel Pass/Fail Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 3. Monthly Screening Trend (Stacked Bar) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Monthly Screening Volume
              </span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>กราฟจำนวนการคัดกรองรายเดือน</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                แยกยอดผ่านการคัดกรอง และไม่ผ่านการคัดกรองในแต่ละเดือน (ม.ค. - ธ.ค.)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {selectedYear === 'all' ? 'ทุกปี' : `พ.ศ. ${selectedYear + 543}`}
            </span>
          </div>

          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 18, right: 12, left: -20, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 10.5, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  formatter={(value: any, name: any) => [`${value} คน`, name]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '11.5px', fontWeight: 600 }}
                />
                <Bar
                  dataKey="passed"
                  name="ผ่านการคัดกรอง"
                  stackId="a"
                  fill="#10b981"
                  barSize={18}
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="failed"
                  name="ไม่ผ่านการคัดกรอง"
                  stackId="a"
                  fill="#f43f5e"
                  barSize={18}
                  radius={[4, 4, 0, 0]}
                >
                  <LabelList
                    dataKey="total"
                    position="top"
                    fill="#1e293b"
                    fontSize={10.5}
                    fontWeight={700}
                    formatter={(val: any) => (val > 0 ? `${val}` : '')}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Channel Pass vs Fail Stacked Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Channel Effectiveness
              </span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <span>กราฟเปรียบเทียบผลคัดกรองตามช่องทาง</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                เปรียบเทียบผู้สมัครที่ผ่านและไม่ผ่านจากแต่ละช่องทาง
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {channelStats.length} ช่องทาง
            </span>
          </div>

          <div className="h-72 w-full pt-2">
            {channelStats.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={channelStats.slice(0, 8)}
                  margin={{ top: 18, right: 12, left: -20, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10.5, fill: '#334155', fontWeight: 600 }}
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 10.5, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip
                    formatter={(value: any, name: any) => [`${value} คน`, name]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={28}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11.5px', fontWeight: 600 }}
                  />
                  <Bar
                    dataKey="passed"
                    name="ผ่านการคัดกรอง"
                    stackId="ch"
                    fill="#10b981"
                    barSize={24}
                  />
                  <Bar
                    dataKey="failed"
                    name="ไม่ผ่านการคัดกรอง"
                    stackId="ch"
                    fill="#f43f5e"
                    barSize={24}
                    radius={[4, 4, 0, 0]}
                  >
                    <LabelList
                      dataKey="total"
                      position="top"
                      fill="#1e293b"
                      fontSize={10.5}
                      fontWeight={700}
                      formatter={(val: any) => (val > 0 ? `${val}` : '')}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs font-medium">
                ยังไม่มีข้อมูลเปรียบเทียบช่องทาง
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row: Department Forwarding Status (Donut + Monthly Trend) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Department Forwarding Status Donut Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-600 block">
                Department Forwarding Status
              </span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-indigo-600" />
                <span>สัดส่วนสถานะการส่งฝ่ายพิจารณา</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                เปรียบเทียบส่งฝ่ายแล้ว ส่งแล้วไม่สนใจนัดสัมภาษณ์ และยังไม่ส่ง ({stats.total} คน)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 whitespace-nowrap">
              ไม่สนใจ {stats.sentNotInterestedRate}%
            </span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {deptForwardPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <Pie
                    data={deptForwardPieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={44}
                    outerRadius={74}
                    paddingAngle={4}
                    dataKey="value"
                    label={renderPieLeaderLabel}
                    labelLine={false}
                  >
                    {deptForwardPieData.map((entry, idx) => (
                      <Cell key={`scr-dept-cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `${value} คน (${
                        stats.total > 0 ? Math.round((Number(value) / stats.total) * 100) : 0
                      }%)`,
                      name,
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11.5px', fontWeight: 600 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-medium text-center py-10">
                ยังไม่มีข้อมูลสถานะการส่งฝ่ายพิจารณาในช่วงเวลาที่เลือก
              </div>
            )}
          </div>
        </div>

        {/* Monthly Department Forwarding Status Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-600 block">
                Monthly Forwarding Breakdown
              </span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                <span>กราฟสถานะส่งฝ่ายพิจารณารายเดือน</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                สรุปยอดส่งให้ฝ่ายแล้ว ส่งแล้วไม่สนใจนัดสัมภาษณ์ และยังไม่ส่ง (ม.ค. - ธ.ค.)
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {selectedYear === 'all' ? 'ทุกปี' : `พ.ศ. ${selectedYear + 543}`}
            </span>
          </div>

          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 18, right: 12, left: -20, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 10.5, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  formatter={(value: any, name: any) => [`${value} คน`, name]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '11px', fontWeight: 600 }}
                />
                <Bar
                  dataKey="sent"
                  name="ส่งให้ฝ่ายพิจารณาแล้ว"
                  stackId="dept"
                  fill="#6366f1"
                  barSize={18}
                />
                <Bar
                  dataKey="sentNotInterested"
                  name="ส่งแล้วไม่สนใจนัดสัมภาษณ์"
                  stackId="dept"
                  fill="#64748b"
                  barSize={18}
                />
                <Bar
                  dataKey="notSent"
                  name="ยังไม่ส่งฝ่ายพิจารณา"
                  stackId="dept"
                  fill="#f59e0b"
                  barSize={18}
                  radius={[4, 4, 0, 0]}
                >
                  <LabelList
                    dataKey="total"
                    position="top"
                    fill="#1e293b"
                    fontSize={10.5}
                    fontWeight={700}
                    formatter={(val: any) => (val > 0 ? `${val}` : '')}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Top Positions Horizontal Bar Chart & Detailed Breakdown Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Horizontal Bar Chart by Position */}
        <div className="lg:col-span-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Positions Breakdown
              </span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-blue-600" />
                <span>กราฟสรุปผู้สมัครแยกตามตำแหน่ง (Top 10)</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                ตำแหน่งงานที่มีผู้สมัครถูกคัดกรองมากที่สุด
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {positionStats.length} ตำแหน่ง
            </span>
          </div>

          <div className="h-80 w-full">
            {topPositionsChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topPositionsChartData}
                  layout="vertical"
                  margin={{ top: 8, right: 32, left: 10, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 10.5, fill: '#64748b' }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={145}
                    tick={{ fontSize: 11, fill: '#1e293b', fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => [`${value} คน`, name]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={28}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11.5px', fontWeight: 600 }}
                  />
                  <Bar dataKey="passed" name="ผ่านการคัดกรอง" stackId="pos" fill="#10b981" barSize={16} />
                  <Bar
                    dataKey="failed"
                    name="ไม่ผ่านการคัดกรอง"
                    stackId="pos"
                    fill="#f43f5e"
                    barSize={16}
                    radius={[0, 4, 4, 0]}
                  >
                    <LabelList
                      dataKey="total"
                      position="right"
                      fill="#1e293b"
                      fontSize={10.5}
                      fontWeight={700}
                      formatter={(val: any) => (val > 0 ? `${val}` : '')}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs font-medium">
                ยังไม่มีข้อมูลตำแหน่งที่สมัคร
              </div>
            )}
          </div>
        </div>

        {/* Summary Breakdown Table (Channel / Position toggle) */}
        <div className="lg:col-span-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 block">
                Detailed Summary Table
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {summaryTableTab === 'dept'
                  ? 'ตารางสรุปสถานะส่งฝ่ายพิจารณาตามตำแหน่ง'
                  : 'ตารางสรุปอัตราผ่านการคัดกรอง'}
              </h3>
            </div>

            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 flex-wrap">
              <button
                type="button"
                onClick={() => setSummaryTableTab('channel')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  summaryTableTab === 'channel'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แยกตามช่องทาง
              </button>
              <button
                type="button"
                onClick={() => setSummaryTableTab('position')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  summaryTableTab === 'position'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แยกตามตำแหน่ง
              </button>
              <button
                type="button"
                onClick={() => setSummaryTableTab('dept')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  summaryTableTab === 'dept'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สถานะส่งฝ่าย
              </button>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            {(summaryTableTab === 'channel' ? channelStats : positionStats).length === 0 ? (
              <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-medium">
                ยังไม่มีข้อมูลสรุปในช่วงเวลาที่เลือก
              </div>
            ) : summaryTableTab === 'dept' ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-3">ตำแหน่งที่สมัคร</th>
                    <th className="py-2.5 px-2.5 text-center">ทั้งหมด</th>
                    <th className="py-2.5 px-2.5 text-center text-indigo-700">ส่งฝ่ายแล้ว</th>
                    <th className="py-2.5 px-2.5 text-center text-slate-700">ไม่สนใจนัด</th>
                    <th className="py-2.5 px-2.5 text-center text-amber-700">ยังไม่ส่ง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {positionStats.map((row) => (
                    <tr key={row.name} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-bold text-slate-800">{row.name}</td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-slate-900">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-indigo-600">
                        {row.sent}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-slate-700">
                        {row.sentNotInterested}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-amber-600">
                        {row.notSent}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-3">
                      {summaryTableTab === 'channel' ? 'ช่องทางที่สมัคร' : 'ตำแหน่งที่สมัคร'}
                    </th>
                    <th className="py-2.5 px-2.5 text-center">ทั้งหมด</th>
                    <th className="py-2.5 px-2.5 text-center text-emerald-700">ผ่าน</th>
                    <th className="py-2.5 px-2.5 text-center text-rose-700">ไม่ผ่าน</th>
                    <th className="py-2.5 px-3 w-36">อัตราผ่าน (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(summaryTableTab === 'channel' ? channelStats : positionStats).map((row) => (
                    <tr key={row.name} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-bold text-slate-800">{row.name}</td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-slate-900">{row.total}</td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-emerald-600">{row.passed}</td>
                      <td className="py-2.5 px-2.5 text-center font-bold text-rose-600">{row.failed}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all"
                              style={{ width: `${row.passRate}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-700 w-9 text-right">
                            {row.passRate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
