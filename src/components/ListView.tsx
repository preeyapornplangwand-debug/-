import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  User,
  Briefcase,
  Phone,
  Mail,
  Video,
  Building,
  Edit2,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ExternalLink
} from 'lucide-react';
import { Interview, InterviewStatus } from '../types';
import { formatThaiDate, timeToMinutes, normalizeMeetingUrl } from '../utils/dateUtils';
import { getStatusBadgeClass } from '../utils/exportUtils';

interface ListViewProps {
  interviews: Interview[];
  onSelectInterview: (interview: Interview) => void;
  onQuickChangeStatus: (interview: Interview, newStatus: InterviewStatus) => void;
  onDeleteInterview: (id: string) => void;
  onOpenNewModal: (date?: string) => void;
}

export const ListView: React.FC<ListViewProps> = ({
  interviews,
  onSelectInterview,
  onQuickChangeStatus,
  onDeleteInterview,
  onOpenNewModal,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  // Group interviews by Date
  const groupedInterviews = useMemo(() => {
    const filtered = interviews.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (search) {
        const q = search.toLowerCase();
        const m1 = item.candidateName.toLowerCase().includes(q);
        const m2 = item.position.toLowerCase().includes(q);
        const m3 = item.phone.includes(q);
        if (!m1 && !m2 && !m3) return false;
      }
      return true;
    });

    // Group by Date string
    const groups: Record<string, Interview[]> = {};
    filtered.forEach((item) => {
      if (!groups[item.date]) {
        groups[item.date] = [];
      }
      groups[item.date].push(item);
    });

    // Sort items within each group by time
    Object.keys(groups).forEach((dateKey) => {
      groups[dateKey].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    });

    // Sort dates
    const sortedDates = Object.keys(groups).sort((a, b) => a.localeCompare(b));

    return { groups, sortedDates, count: filtered.length };
  }, [interviews, filterStatus, search]);

  const handleOpenMeeting = (e: React.MouseEvent, link?: string) => {
    e.stopPropagation();
    if (!link) return;
    const url = normalizeMeetingUrl(link);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          {/* Search box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อผู้สมัคร, ตำแหน่ง, เบอร์โทร..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
            />
          </div>

          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
          >
            <option value="all">สถานะทั้งหมด</option>
            <option value="pending">รอดำเนินการ</option>
            <option value="passed">ผ่านการสัมภาษณ์</option>
            <option value="comparing">รอเปรียบเทียบ</option>
            <option value="failed">ไม่ผ่าน</option>
            <option value="blacklist">แบล็กลิสต์ (Blacklist)</option>
            <option value="cancelled">ยกเลิก / สละสิทธิ์ (Cancelled)</option>
          </select>
        </div>

        <button
          onClick={() => onOpenNewModal()}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มตารางนัดหมาย</span>
        </button>
      </div>

      {/* Date Groups */}
      {groupedInterviews.sortedDates.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400 text-sm font-medium">
          ไม่พบข้อมูลการนัดหมายที่ตรงกับเงื่อนไข
        </div>
      ) : (
        <div className="space-y-6">
          {groupedInterviews.sortedDates.map((dateStr) => {
            const dayInterviews = groupedInterviews.groups[dateStr];
            return (
              <div key={dateStr} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {/* Day Header */}
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {formatThaiDate(dateStr, true)}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {dayInterviews.length} รายการ
                  </span>
                </div>

                {/* Day Items List */}
                <div className="divide-y divide-slate-100">
                  {dayInterviews.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onSelectInterview(item)}
                      className="p-4 hover:bg-slate-50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-20 text-xs font-bold text-slate-700 flex items-center gap-1 shrink-0 pt-0.5">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          <span>{item.startTime} - {item.endTime}</span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                              {item.candidateName}
                            </span>
                            <span className="text-xs text-slate-500 font-medium">
                              ({item.position})
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {item.phone}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3" />
                              ผู้สัมภาษณ์: {item.interviewerName}
                            </span>
                            {item.format === 'online' && item.locationOrLink && (
                              <>
                                <span>•</span>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenMeeting(e, item.locationOrLink)}
                                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200"
                                >
                                  <Video className="w-3 h-3" />
                                  <span>เข้าสู่ห้องประชุมออนไลน์</span>
                                  <ExternalLink className="w-3 h-3 ml-0.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end md:self-center">
                        <span className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${getStatusBadgeClass(item.status)}`}>
                          {item.status === 'passed' && '✓ ผ่าน'}
                          {item.status === 'failed' && '✕ ไม่ผ่าน'}
                          {item.status === 'comparing' && '⟳ รอเทียบ'}
                          {item.status === 'pending' && '⏱ รอดำเนินการ'}
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`คุณต้องการลบนัดหมายของ "${item.candidateName}" หรือไม่?`)) {
                              onDeleteInterview(item.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
