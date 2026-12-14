import React, { useState } from 'react';
import {
  FileSpreadsheet,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  LogOut,
  Plus,
  Link2,
  Upload,
  AlertCircle,
  Settings2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';

interface GoogleSheetsBarProps {
  needsAuth: boolean;
  isLoggingIn: boolean;
  user: User | null;
  spreadsheetId: string;
  spreadsheetTitle: string;
  isSyncing: boolean;
  isRecoveringLegacy: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  recoveryNotice: string | null;
  hasLocalCachedData: boolean;
  unmigratedCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onCreateNewSheet: () => void;
  onConnectExistingSheet: (inputIdOrUrl: string) => void;
  onDisconnectSheet: () => void;
  onRefreshFromSheet: () => void;
  onUploadLocalCacheToSheet: () => void;
  onRecoverFromFirestore: () => void;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled, label = 'Sign in with Google' }) => (
  <button
    id="btn-google-signin"
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center justify-center gap-2.5 h-10 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] border border-[#747775] rounded-full text-sm font-medium shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-[18px] h-[18px] block shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{disabled ? 'กำลังเข้าสู่ระบบ...' : label}</span>
  </button>
);

export const GoogleSheetsBar: React.FC<GoogleSheetsBarProps> = ({
  needsAuth,
  isLoggingIn,
  user,
  spreadsheetId,
  spreadsheetTitle,
  isSyncing,
  isRecoveringLegacy,
  lastSyncedAt,
  syncError,
  recoveryNotice,
  hasLocalCachedData,
  unmigratedCount,
  onSignIn,
  onSignOut,
  onCreateNewSheet,
  onConnectExistingSheet,
  onDisconnectSheet,
  onRefreshFromSheet,
  onUploadLocalCacheToSheet,
  onRecoverFromFirestore,
}) => {
  const [sheetInput, setSheetInput] = useState('');
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [copiedTeamLink, setCopiedTeamLink] = useState(false);

  const spreadsheetUrl = spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
    : '';

  const handleCopyTeamLink = async () => {
    if (!spreadsheetId) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('sheetId', spreadsheetId);
      await navigator.clipboard.writeText(url.toString());
      setCopiedTeamLink(true);
      setTimeout(() => setCopiedTeamLink(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmitConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetInput.trim()) return;
    onConnectExistingSheet(sheetInput.trim());
    setSheetInput('');
    setShowChangeModal(false);
  };

  // Case 1: Not signed in with Google yet (or token expired)
  if (needsAuth) {
    return (
      <div className="mb-5 bg-white border border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  เชื่อมต่อ Google Sheets เพื่อบันทึกข้อมูลแบบฟรี
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  ฟรี 100% ไม่ต้องผูกบัตรเครดิต
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 font-medium">
                เข้าสู่ระบบด้วยบัญชี Google เพื่อสร้าง อ่าน และบันทึกข้อมูลตารางนัดสัมภาษณ์และคัดกรองผู้สมัครลงใน Google Sheets ของคุณโดยตรง
                {spreadsheetId && (
                  <span className="text-emerald-700 font-bold">
                    {' '}
                    (พบไฟล์ Sheet ที่เชื่อมต่อไว้แล้ว: {spreadsheetTitle || spreadsheetId})
                  </span>
                )}
              </p>
              {syncError && (
                <p className="text-xs text-rose-600 font-semibold mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{syncError}</span>
                </p>
              )}
              {recoveryNotice && (
                <p className="text-xs text-emerald-700 font-semibold mt-1.5 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{recoveryNotice}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRecoverFromFirestore}
              disabled={isRecoveringLegacy}
              className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="ลองดึงข้อมูลเดิมจากฐานข้อมูลเดิม (Firestore) กลับมาแสดง"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRecoveringLegacy ? 'animate-spin' : ''}`} />
              <span>{isRecoveringLegacy ? 'กำลังค้นหาข้อมูลเดิม...' : 'กู้คืนข้อมูลเดิม'}</span>
            </button>
            <GoogleSignInButton onClick={onSignIn} disabled={isLoggingIn} />
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Signed in, but no Google Sheet connected yet
  if (!spreadsheetId) {
    return (
      <div className="mb-5 bg-white border border-emerald-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                เลือกหรือสร้างไฟล์ Google Sheet สำหรับเก็บข้อมูล HR
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                เข้าสู่ระบบแล้ว: <strong className="text-slate-700">{user?.email || 'Google Account'}</strong> • ข้อมูลจะถูกจัดเก็บแยกแท็บในไฟล์เดียวอย่างเป็นระเบียบ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 rounded-lg transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>

        {syncError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        {recoveryNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{recoveryNotice}</span>
            </div>
            <button
              type="button"
              onClick={onRecoverFromFirestore}
              disabled={isRecoveringLegacy}
              className="px-2.5 py-1 bg-white border border-emerald-300 rounded-lg text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer shrink-0 disabled:opacity-50"
            >
              {isRecoveringLegacy ? 'กำลังค้นหา...' : 'ค้นหาจาก Firestore อีกครั้ง'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Option A: Create Brand New Sheet */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                วิธีที่ 1 (แนะนำสำหรับเริ่มต้น)
              </span>
              <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                สร้างไฟล์ Google Sheet ใหม่ให้อัตโนมัติ
              </h4>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                ระบบจะสร้างไฟล์ใน Google Drive ของคุณพร้อมแท็บ <span className="font-semibold">Interviews, Screenings, Vacancies, Departments, Interviewers</span> ให้อัตโนมัติ
              </p>
            </div>
            <button
              id="btn-create-new-sheet"
              type="button"
              onClick={onCreateNewSheet}
              disabled={isSyncing}
              className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{isSyncing ? 'กำลังสร้าง Google Sheet...' : 'สร้าง Google Sheet ใหม่เลย'}</span>
            </button>
          </div>

          {/* Option B: Connect Existing Shared Sheet */}
          <form
            onSubmit={handleSubmitConnect}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                วิธีที่ 2 (สำหรับทีม / มีไฟล์อยู่แล้ว)
              </span>
              <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                เชื่อมต่อกับ Google Sheet ที่มีอยู่แล้ว
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                วางลิงก์ (URL) หรือ Spreadsheet ID ของไฟล์ Google Sheet ที่แชร์ร่วมกันในทีม
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-900"
              />
              <button
                type="submit"
                disabled={isSyncing || !sheetInput.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>เชื่อมต่อ</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Case 3: Signed in & connected to Google Sheet
  return (
    <>
      <div className="mb-4 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                isSyncing ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'
              }`}
            />
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Google Sheets</span>
          </span>

          <a
            href={spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-slate-800 hover:text-emerald-700 inline-flex items-center gap-1 truncate max-w-[220px] sm:max-w-xs underline-offset-2 hover:underline"
            title="เปิดไฟล์ Google Sheet ในแท็บใหม่"
          >
            <span className="truncate">{spreadsheetTitle || spreadsheetId}</span>
            <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
          </a>

          {user?.email && (
            <span className="hidden md:inline-block text-[11px] text-slate-500 font-medium">
              ({user.email})
            </span>
          )}

          {lastSyncedAt && (
            <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
              • ซิงค์ล่าสุด {lastSyncedAt}
            </span>
          )}

          {syncError && (
            <span className="text-[11px] text-rose-600 font-bold flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{syncError}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRefreshFromSheet}
            disabled={isSyncing}
            className="px-2.5 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            title="ดึงข้อมูลล่าสุดจาก Google Sheets"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{isSyncing ? 'กำลังซิงค์...' : 'รีเฟรชข้อมูล'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyTeamLink}
            className="px-2.5 py-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
            title="คัดลอกลิงก์แอปพร้อมรหัสไฟล์ Sheet เพื่อแชร์ให้ทีมใช้งานไฟล์เดียวกัน"
          >
            {copiedTeamLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">คัดลอกลิงก์แล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>แชร์ลิงก์ทีม</span>
              </>
            )}
          </button>

          {hasLocalCachedData && (
            <button
              type="button"
              onClick={onUploadLocalCacheToSheet}
              disabled={isSyncing}
              className="px-2.5 py-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="บันทึกข้อมูลเดิมที่มีอยู่ในเครื่องหรือกู้คืนมาได้ลงใน Google Sheets"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {unmigratedCount > 0
                  ? `บันทึกข้อมูลเดิมลง Sheet (${unmigratedCount})`
                  : 'อัปเดตข้อมูลทั้งหมดลง Sheet'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRecoverFromFirestore}
            disabled={isRecoveringLegacy || isSyncing}
            className="px-2.5 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            title="ค้นหาและกู้คืนข้อมูลเดิมจากฐานข้อมูลเดิม (Firestore)"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRecoveringLegacy ? 'animate-spin text-emerald-600' : ''}`} />
            <span className="hidden xl:inline">
              {isRecoveringLegacy ? 'กำลังกู้คืน...' : 'กู้คืนข้อมูลเดิม'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowChangeModal(true)}
            className="px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
            title="เปลี่ยนไฟล์ Google Sheet หรือสร้างไฟล์ใหม่"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">จัดการ Sheet</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="px-2.5 py-1.5 text-[11px] font-bold text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
            title="ออกจากระบบบัญชี Google"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Prominent banner when previous data exists that has not yet been saved into this Google Sheet */}
      {(unmigratedCount > 0 || recoveryNotice) && (
        <div
          className={`mb-4 rounded-xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            unmigratedCount > 0
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs font-medium">
            {unmigratedCount > 0 ? (
              <Upload className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div>
              {unmigratedCount > 0 ? (
                <span>
                  พบข้อมูลเดิมที่ยังไม่ได้บันทึกลงใน Google Sheet นี้จำนวน{' '}
                  <strong>{unmigratedCount} รายการ</strong> (ข้อมูลทั้งหมดยังแสดงอยู่ครบถ้วนบนหน้าจอ กดปุ่มเพื่อบันทึกลง Sheet ได้เลย)
                </span>
              ) : (
                <span>{recoveryNotice}</span>
              )}
            </div>
          </div>

          {unmigratedCount > 0 && (
            <button
              type="button"
              onClick={onUploadLocalCacheToSheet}
              disabled={isSyncing}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isSyncing ? 'กำลังบันทึกลง Sheet...' : 'บันทึกข้อมูลเดิมลง Sheet เลย'}</span>
            </button>
          )}
        </div>
      )}

      {/* Manage / Switch Google Sheet Modal */}
      {showChangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">จัดการการเชื่อมต่อ Google Sheet</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    ไฟล์ปัจจุบัน: {spreadsheetTitle || spreadsheetId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChangeModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                <div className="text-slate-500 font-semibold">Spreadsheet ID:</div>
                <div className="font-mono text-[11px] text-slate-800 break-all">{spreadsheetId}</div>
              </div>

              <form onSubmit={handleSubmitConnect} className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  เปลี่ยนไปเชื่อมต่อ Google Sheet อื่น (วางลิงก์หรือ ID):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sheetInput}
                    onChange={(e) => setSheetInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={!sheetInput.trim()}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    เชื่อมต่อ
                  </button>
                </div>
              </form>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowChangeModal(false);
                    onCreateNewSheet();
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>สร้าง Sheet ใหม่</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowChangeModal(false);
                    onDisconnectSheet();
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer"
                >
                  ยกเลิกการเชื่อมไฟล์นี้
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
