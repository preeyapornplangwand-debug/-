import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, X, Lock, Trash2 } from 'lucide-react';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: () => Promise<void>;
  totalCount?: number;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear,
  totalCount = 0,
}) => {
  const [passcode, setPasscode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isDeleting) return;
    setPasscode('');
    setErrorMessage('');
    setIsDeleting(false);
    onClose();
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode.trim() !== '6810074') {
      setErrorMessage('รหัสผ่านความปลอดภัยไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }

    try {
      setIsDeleting(true);
      setErrorMessage('');
      await onConfirmClear();
      handleClose();
    } catch (error) {
      console.error('Error clearing all data:', error);
      setErrorMessage('เกิดข้อผิดพลาดในการลบข้อมูล กรุณาลองใหม่อีกครั้ง');
      setIsDeleting(false);
    }
  };

  return (
    <div
      id="modal-clear-all-data-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
      onClick={handleClose}
    >
      <div
        id="modal-clear-all-data"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-rose-200 transition-all scale-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-100 bg-rose-50/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">ยืนยันการเคลียร์ข้อมูลทั้งหมด</h3>
              <p className="text-xs text-rose-600 font-medium">การลบข้อมูลนี้มีผลถาวรและไม่สามารถย้อนกลับได้</p>
            </div>
          </div>
          <button
            id="btn-close-clear-modal"
            type="button"
            onClick={handleClose}
            disabled={isDeleting}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirmSubmit} className="p-6 space-y-4">
          {/* Confirmation Warning Notice */}
          <div className="flex items-start gap-3 p-3.5 bg-rose-50/90 rounded-xl border border-rose-200 text-rose-950 text-xs leading-relaxed">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-900 mb-1 text-sm">
                คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลทั้งหมด?
              </p>
              <p className="text-rose-800">
                ข้อมูลการนัดหมายสัมภาษณ์ทั้งหมดในระบบ {totalCount > 0 ? `(ทั้งหมด ${totalCount} รายการ)` : ''} จะถูกลบออกจากแท็บ Interviews ใน Google Sheets อย่างถาวร
              </p>
            </div>
          </div>

          {/* Admin Security Passcode */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>กรุณากรอกรหัสผ่านผู้ดูแลระบบ (Admin Passcode) เพื่อยืนยัน:</span>
            </label>
            <input
              id="input-clear-passcode"
              type="password"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder="กรอกรหัสผ่านเพื่อยืนยันการลบ..."
              autoFocus
              disabled={isDeleting}
              autoComplete="off"
              className="w-full px-4 py-2.5 text-sm bg-slate-50 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 font-mono tracking-widest text-slate-900 disabled:opacity-50"
            />
            {errorMessage && (
              <p id="error-clear-passcode" className="text-xs text-rose-600 font-semibold mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </p>
            )}
          </div>

          {/* Modal Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              id="btn-cancel-clear-all"
              type="button"
              onClick={handleClose}
              disabled={isDeleting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              id="btn-confirm-clear-all"
              type="submit"
              disabled={isDeleting}
              className="px-5 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>กำลังลบข้อมูลทั้งหมด...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ยืนยันลบข้อมูลทั้งหมด</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
