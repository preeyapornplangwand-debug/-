import React from 'react';
import { Calendar, LayoutDashboard, UserCheck, BarChart3, Settings, Search } from 'lucide-react';

interface NavbarProps {
  activeTab: 'calendar' | 'dashboard' | 'screening' | 'screening-dashboard' | 'settings';
  setActiveTab: (tab: 'calendar' | 'dashboard' | 'screening' | 'screening-dashboard' | 'settings') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isSheetConnected?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  isSheetConnected = false,
}) => {
  const getTabClassName = (isActive: boolean) =>
    `flex items-center gap-1.5 px-2.5 xl:px-3 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
      isActive
        ? 'bg-blue-600 text-white shadow-sm'
        : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-[98%] 2xl:max-w-[96%] mx-auto px-3 sm:px-6">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between py-2.5 lg:py-0 lg:h-18 gap-3">
          {/* Logo & Title */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-lg text-white shadow-sm">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-none">
                  HR Interview Scheduler
                </h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                    isSheetConnected
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSheetConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  ></span>
                  {isSheetConnected ? 'Google Sheets Sync' : 'Local / รอเชื่อมต่อ Sheet'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden 2xl:block mt-0.5">
                ตารางนัดสัมภาษณ์งาน & คัดกรองผู้สมัคร (บันทึกฟรีบน Google Sheets)
              </p>
            </div>
          </div>

          {/* Center Tabs (Calendar, Dashboard, Screening, Screening Dashboard, Settings) */}
          <nav className="order-3 lg:order-2 w-full lg:w-auto flex flex-wrap items-center justify-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              id="tab-calendar"
              onClick={() => setActiveTab('calendar')}
              className={getTabClassName(activeTab === 'calendar')}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>ปฏิทิน</span>
            </button>

            <button
              id="tab-dashboard"
              onClick={() => setActiveTab('dashboard')}
              className={getTabClassName(activeTab === 'dashboard')}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>แดชบอร์ด</span>
            </button>

            <button
              id="tab-screening"
              onClick={() => setActiveTab('screening')}
              className={getTabClassName(activeTab === 'screening')}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>คัดกรองประวัติผู้สมัคร</span>
            </button>

            <button
              id="tab-screening-dashboard"
              onClick={() => setActiveTab('screening-dashboard')}
              className={getTabClassName(activeTab === 'screening-dashboard')}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>แดชบอร์ดคัดกรองประวัติผู้สมัคร</span>
            </button>

            <button
              id="tab-settings"
              onClick={() => setActiveTab('settings')}
              className={getTabClassName(activeTab === 'settings')}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>ตั้งค่า</span>
            </button>
          </nav>

          {/* Right Action Bar */}
          <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
            {/* Quick Search */}
            <div className="relative w-44 sm:w-52 lg:w-48 xl:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
                placeholder="ค้นหาชื่อ, ตำแหน่ง, เบอร์..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
