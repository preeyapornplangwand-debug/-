import React, { useState } from 'react';
import { Lock, AlertTriangle, X, Trash2 } from 'lucide-react';
import { Interview } from '../types';

interface DeleteInterviewModalProps {
  isOpen: boolean;
  interview: Interview | null;
  onClose: () => void;
  onConfirmDelete: (id: string) => Promise<void> | void;
}

export const DeleteInterviewModal: React.FC<DeleteInterviewModalProps> = ({
  isOpen,
  interview,
  onClose,
  onConfirmDelete,
}) => {
  const [step, setStep] = useState<'passcode' | 'confirm'>('passcode');
  const [passcode, setPasscode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !interview) return null;

  const handleClose = () => {
    setPasscode('');
    setErrorMessage('');
    setStep('passcode');
    setIsDeleting(false);
    onClose();
  };

  const handleVerifyPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode.trim() === '6810074') {
      setErrorMessage('');
      setStep('confirm');
    } else {
      setErrorMessage('รหัสผ่านไม่ถูกต้อง');
    }
  };

  const handleExecuteDelete = async () => {
    try {
      setIsDeleting(true);
      await onConfirmDelete(interview.id);
      handleClose();
    } catch (error) {
      console.error('Error deleting interview:', error);
      setIsDeleting(false);
    }
  };

  return (
    <div
      id="modal-delete-interview-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
    >
      <div
        id="modal-delete-interview"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 transition-all scale-100"
      >
        {step === 'passcode' ? (
          <div>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50/70">
              <div className="flex items-center gap-2.5 text-rose-700">
                <div className="p-2 bg-rose-100 rounded-xl">
                  <Lock className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">ยืนยันรหัสผ่านเพื่อลบข้อมูล</h3>
                  <p className="text-xs text-rose-600 font-medium">{interview.candidateName}</p>
                </div>
              </div>
              <button
                id="btn-close-delete-modal"
                onClick={handleClose}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleVerifyPasscode} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  กรุณาใส่รหัสความปลอดภัยเพื่อดำเนินการลบ
                </label>
                <input
                  id="input-delete-single-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  autoFocus
                  autoComplete="off"
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 font-mono tracking-widest text-slate-900"
                />
                {errorMessage && (
                  <p className="text-rose-600 text-xs font-semibold mt-2 animate-in fade-in">
                    {errorMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  id="btn-submit-delete-passcode"
                  className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs"
                >
                  ตรวจสอบรหัส
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div>
            {/* Confirm Step */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50">
              <div className="flex items-center gap-2.5 text-rose-700">
                <div className="p-2 bg-rose-100 rounded-xl">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">ยืนยันลบนัดสัมภาษณ์</h3>
                  <p className="text-xs text-rose-600 font-medium">การกระทำนี้ไม่สามารถย้อนกลับได้</p>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1 text-xs text-slate-700">
                <div>
                  <strong>ผู้สมัคร:</strong> {interview.candidateName}
                </div>
                <div>
                  <strong>ตำแหน่ง:</strong> {interview.position}
                </div>
                <div>
                  <strong>วันที่ & เวลา:</strong> {interview.date} ({interview.startTime} - {interview.endTime} น.)
                </div>
                <div>
                  <strong>ผู้สัมภาษณ์:</strong> {interview.interviewerName}
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                คุณต้องการลบข้อมูลการนัดสัมภาษณ์นี้ออกจากระบบและไฟล์ Google Sheets อย่างถาวรหรือไม่?
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete-single-execute"
                  onClick={handleExecuteDelete}
                  disabled={isDeleting}
                  className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeleting ? 'กำลังลบ...' : 'ตกลง (ลบข้อมูล)'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
