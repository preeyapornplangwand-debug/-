import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Interview } from '../types';
import { formatThaiDate } from './dateUtils';

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'passed':
      return 'ผ่านการสัมภาษณ์';
    case 'failed':
      return 'ไม่ผ่านการสัมภาษณ์';
    case 'comparing':
      return 'รอเปรียบเทียบ';
    case 'pending':
      return 'รอดำเนินการ';
    case 'cancelled':
      return 'ยกเลิก';
    case 'blacklist':
      return 'แบล็กลิสต์ (Blacklist)';
    default:
      return status;
  }
}

export function getStatusBadgeClass(status: string): { bg: string; text: string; border: string; label: string; icon: string } {
  switch (status) {
    case 'passed':
      return {
        bg: 'bg-[#E9FFEF] text-[#14532D]',
        text: 'text-[#14532D]',
        border: 'border-l-2 border-l-[#16a34a] border-y border-r border-[#1A1A1A]/10',
        label: 'ผ่านการสัมภาษณ์',
        icon: '✓'
      };
    case 'failed':
      return {
        bg: 'bg-[#FEF2F2] text-[#991B1B]',
        text: 'text-[#991B1B]',
        border: 'border-l-2 border-l-[#dc2626] border-y border-r border-[#1A1A1A]/10',
        label: 'ไม่ผ่านการสัมภาษณ์',
        icon: '✕'
      };
    case 'comparing':
      return {
        bg: 'bg-[#FFF4E5] text-[#92400E]',
        text: 'text-[#92400E]',
        border: 'border-l-2 border-l-[#d97706] border-y border-r border-[#1A1A1A]/10',
        label: 'รอเปรียบเทียบ',
        icon: '⟳'
      };
    case 'blacklist':
      return {
        bg: 'bg-zinc-900 text-rose-300',
        text: 'text-rose-300',
        border: 'border-l-2 border-l-rose-600 border-y border-r border-zinc-700',
        label: 'แบล็กลิสต์ (Blacklist)',
        icon: '⛔'
      };
    case 'cancelled':
      return {
        bg: 'bg-[#F3F2EE] text-[#1A1A1A]/70',
        text: 'text-[#1A1A1A]/70',
        border: 'border-l-2 border-l-[#1A1A1A]/40 border-y border-r border-[#1A1A1A]/10',
        label: 'ยกเลิก',
        icon: '–'
      };
    case 'pending':
    default:
      return {
        bg: 'bg-[#EFF6FF] text-[#1E40AF]',
        text: 'text-[#1E40AF]',
        border: 'border-l-2 border-l-[#2563eb] border-y border-r border-[#1A1A1A]/10',
        label: 'รอดำเนินการ',
        icon: '⏱'
      };
  }
}

/**
 * Export interviews list to Excel (.xlsx)
 */
export function exportToExcel(interviews: Interview[], filenamePrefix = 'ตารางสัมภาษณ์งาน'): void {
  const data = interviews.map((item, index) => ({
    'ลำดับ': index + 1,
    'วันที่สัมภาษณ์': item.date ? formatThaiDate(item.date) : '-',
    'ช่วงเวลา': `${item.startTime} - ${item.endTime} น.`,
    'ชื่อ-นามสกุลผู้สมัคร': item.candidateName,
    'ตำแหน่งที่สัมภาษณ์': item.position,
    'แผนก/ฝ่าย': item.department || '-',
    'เบอร์โทรติดต่อ': item.phone,
    'อีเมล': item.email || '-',
    'ผู้สัมภาษณ์/คณะกรรมการ': item.interviewerName,
    'รูปแบบ': item.format === 'online' ? 'ออนไลน์ (Online)' : 'ออนไซต์ (On-site)',
    'สถานที่/ลิงก์การประชุม': item.locationOrLink || '-',
    'สถานะการสัมภาษณ์': getStatusLabel(item.status),
    'คะแนนประเมิน': item.score !== undefined ? `${item.score}/100` : '-',
    'บันทึกผล/ข้อเสนอแนะ': item.notes || '-'
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set column widths for readability
  worksheet['!cols'] = [
    { wch: 6 },  // ลำดับ
    { wch: 18 }, // วันที่
    { wch: 16 }, // ช่วงเวลา
    { wch: 24 }, // ชื่อผู้สมัคร
    { wch: 26 }, // ตำแหน่ง
    { wch: 16 }, // แผนก
    { wch: 15 }, // เบอร์โทร
    { wch: 24 }, // อีเมล
    { wch: 28 }, // ผู้สัมภาษณ์
    { wch: 16 }, // รูปแบบ
    { wch: 30 }, // สถานที่/ลิงก์
    { wch: 18 }, // สถานะ
    { wch: 12 }, // คะแนน
    { wch: 35 }  // บันทึกผล
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'ตารางสัมภาษณ์');

  const todayStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `${filenamePrefix}_${todayStr}.xlsx`);
}

/**
 * Export summary table to PDF file
 */
export function exportToPDF(interviews: Interview[], summaryStats?: {
  total: number;
  passed: number;
  failed: number;
  comparing: number;
  pending: number;
  blacklist?: number;
  cancelled?: number;
}): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  // Title
  doc.setFontSize(16);
  doc.text('Interview Schedule & Assessment Report', 14, 15);

  // Subtitle / Date
  doc.setFontSize(10);
  doc.text(`Generated Date: ${new Date().toLocaleDateString('th-TH')} | Total Records: ${interviews.length}`, 14, 22);

  // Summary Metrics Block
  if (summaryStats) {
    const passedPct = summaryStats.total > 0 ? Math.round((summaryStats.passed / summaryStats.total) * 100) : 0;
    doc.setFontSize(9);
    let summaryText = `Summary: Total: ${summaryStats.total} | Passed: ${summaryStats.passed} (${passedPct}%) | Failed: ${summaryStats.failed} | In Review: ${summaryStats.comparing} | Scheduled: ${summaryStats.pending}`;
    if (summaryStats.blacklist) {
      summaryText += ` | Blacklist: ${summaryStats.blacklist}`;
    }
    if (summaryStats.cancelled) {
      summaryText += ` | Cancelled: ${summaryStats.cancelled}`;
    }
    doc.text(summaryText, 14, 28);
  }

  const tableData = interviews.map((item, idx) => [
    idx + 1,
    item.date,
    `${item.startTime}-${item.endTime}`,
    item.candidateName,
    item.position,
    item.phone,
    item.interviewerName,
    item.format === 'online' ? 'Online' : 'Onsite',
    getStatusLabel(item.status),
    item.score ? `${item.score}` : '-'
  ]);

  autoTable(doc, {
    head: [['#', 'Date', 'Time', 'Candidate', 'Position', 'Phone', 'Interviewer', 'Type', 'Status', 'Score']],
    body: tableData,
    startY: summaryStats ? 32 : 26,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    }
  });

  const todayStr = new Date().toISOString().split('T')[0];
  doc.save(`Interview_Report_${todayStr}.pdf`);
}
