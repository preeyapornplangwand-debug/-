import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import { User } from 'firebase/auth';
import { Navbar } from './components/Navbar';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { ScreeningView } from './components/ScreeningView';
import { ScreeningDashboardView } from './components/ScreeningDashboardView';
import { SettingsView } from './components/SettingsView';
import { InterviewModal } from './components/InterviewModal';
import { ClearDataModal } from './components/ClearDataModal';
import { DeleteInterviewModal } from './components/DeleteInterviewModal';
import { GoogleSheetsBar } from './components/GoogleSheetsBar';
import { SheetConfirmModal, SheetConfirmConfig } from './components/SheetConfirmModal';
import { Interview, InterviewStatus, DepartmentItem, JobVacancy, ApplicantScreening } from './types';
import { PRESET_DEPARTMENTS_WITH_COLOR, PRESET_INTERVIEWERS } from './data/mockData';
import {
  saveInterviewToCloud,
  deleteInterviewFromCloud,
  saveSettingsToCloud,
  saveDepartmentsToCloud,
  saveInterviewersToCloud,
  saveVacanciesToCloud,
  clearAllInterviewsFromCloud,
  getLocalCachedInterviews,
  getLocalCachedSettings,
  getLocalCachedVacancies,
  setLocalCachedInterviews,
  setLocalCachedSettings,
  setLocalCachedVacancies,
} from './services/interviewService';
import {
  saveScreeningToCloud,
  deleteScreeningFromCloud,
  getLocalCachedScreenings,
  setLocalCachedScreenings,
} from './services/screeningService';
import {
  findLinkedInterviewForScreening,
  findLinkedScreeningForInterview,
} from './utils/screeningLinkUtils';
import {
  initAuth,
  googleSignIn,
  getAccessToken,
  clearAccessToken,
  logout,
} from './lib/googleAuth';
import {
  getSavedSpreadsheetId,
  getSavedSpreadsheetTitle,
  setSavedSpreadsheetInfo,
  extractSpreadsheetId,
  createNewHrSpreadsheet,
  loadAllDataFromSheet,
  seedAllDataToSheet,
  SheetsAuthExpiredError,
  SheetsQuotaExceededError,
  isSheetsQuotaCoolingDown,
  getQuotaCooldownSecondsLeft,
} from './services/googleSheetsService';
import {
  recoverLegacyFirestoreData,
  saveLegacyBackupSnapshot,
  saveExactSettingsToLegacyBackup,
  removeIdsFromLegacyBackup,
  loadLegacyBackupSnapshot,
  mergeHrDatasets,
  deriveSettingsFromInterviews,
  areDepartmentsDefaultPreset,
  areInterviewersDefaultPreset,
  HrDataset,
} from './services/firestoreRecoveryService';
import { getStatusLabel } from './utils/exportUtils';

function applyDerivedSettings(dataset: HrDataset): HrDataset {
  const derived = deriveSettingsFromInterviews(
    dataset.interviews,
    dataset.departments,
    dataset.interviewers
  );
  if (!derived.changed) return dataset;
  return {
    ...dataset,
    departments: derived.departments,
    interviewers: derived.interviewers,
  };
}

function buildInitialMergedDataset(): HrDataset {
  const initialSettings = getLocalCachedSettings();
  const localCurrent: HrDataset = {
    interviews: getLocalCachedInterviews(),
    screenings: getLocalCachedScreenings(),
    vacancies: getLocalCachedVacancies(),
    departments:
      initialSettings?.departments && initialSettings.departments.length > 0
        ? initialSettings.departments
        : PRESET_DEPARTMENTS_WITH_COLOR,
    interviewers:
      initialSettings?.interviewers && initialSettings.interviewers.length > 0
        ? initialSettings.interviewers
        : PRESET_INTERVIEWERS,
  };
  const backup = loadLegacyBackupSnapshot();
  const merged = applyDerivedSettings(mergeHrDatasets(localCurrent, backup));
  if (
    merged.interviews.length > 0 ||
    merged.screenings.length > 0 ||
    merged.vacancies.length > 0 ||
    !areDepartmentsDefaultPreset(merged.departments) ||
    !areInterviewersDefaultPreset(merged.interviewers)
  ) {
    saveLegacyBackupSnapshot(merged);
  }
  return merged;
}

function countMissingInTarget(source: HrDataset, target: HrDataset): number {
  const targetIntIds = new Set(target.interviews.map((i) => i.id));
  const targetScrIds = new Set(target.screenings.map((s) => s.id));
  const targetVacIds = new Set(target.vacancies.map((v) => v.id));

  let missing = 0;
  for (const i of source.interviews) {
    if (i.id && !targetIntIds.has(i.id)) missing++;
  }
  for (const s of source.screenings) {
    if (s.id && !targetScrIds.has(s.id)) missing++;
  }
  for (const v of source.vacancies) {
    if (v.id && !targetVacIds.has(v.id)) missing++;
  }

  // Detect custom departments missing from target (e.g. target is empty or default preset)
  const targetDeptKeys = new Set(
    target.departments.map((d) => (d.name || '').trim().toLowerCase()).filter(Boolean)
  );
  if (!areDepartmentsDefaultPreset(source.departments)) {
    if (target.departments.length === 0 || areDepartmentsDefaultPreset(target.departments)) {
      missing += source.departments.length;
    } else {
      for (const d of source.departments) {
        const key = (d.name || '').trim().toLowerCase();
        if (key && !targetDeptKeys.has(key)) missing++;
      }
    }
  }

  // Detect custom interviewers missing from target
  const targetIvSet = new Set(
    target.interviewers.map((n) => (n || '').trim()).filter(Boolean)
  );
  if (!areInterviewersDefaultPreset(source.interviewers)) {
    if (target.interviewers.length === 0 || areInterviewersDefaultPreset(target.interviewers)) {
      missing += source.interviewers.length;
    } else {
      for (const name of source.interviewers) {
        const clean = (name || '').trim();
        if (clean && !targetIvSet.has(clean)) missing++;
      }
    }
  }

  return missing;
}

export default function App() {
  const initialDatasetRef = useRef<HrDataset | null>(null);
  if (!initialDatasetRef.current) {
    initialDatasetRef.current = buildInitialMergedDataset();
  }
  const initData = initialDatasetRef.current;

  const [interviews, setInterviews] = useState<Interview[]>(initData.interviews);
  const [departments, setDepartments] = useState<DepartmentItem[]>(initData.departments);
  const [interviewers, setInterviewers] = useState<string[]>(initData.interviewers);
  const [vacancies, setVacancies] = useState<JobVacancy[]>(initData.vacancies);
  const [screenings, setScreenings] = useState<ApplicantScreening[]>(initData.screenings);

  // Google Auth & Google Sheets connection state
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [spreadsheetId, setSpreadsheetId] = useState<string>(() => getSavedSpreadsheetId());
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string>(() =>
    getSavedSpreadsheetTitle()
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isRecoveringLegacy, setIsRecoveringLegacy] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [unmigratedCount, setUnmigratedCount] = useState<number>(0);

  // Explicit confirmation dialog state for mutating Google Sheets operations
  const [sheetConfirm, setSheetConfirm] = useState<SheetConfirmConfig | null>(null);
  const [isConfirmProcessing, setIsConfirmProcessing] = useState<boolean>(false);
  const confirmCancelRef = useRef<(() => void) | null>(null);
  const hasAttemptedAuthFirestoreRecoveryRef = useRef<boolean>(false);
  const refreshInFlightRef = useRef<boolean>(false);
  const lastAutoLoadedSheetRef = useRef<string>('');
  const lastSheetSnapshotRef = useRef<{ sheetId: string; data: HrDataset } | null>(null);
  const latestDepartmentsRef = useRef<DepartmentItem[]>(departments);
  const latestInterviewersRef = useRef<string[]>(interviewers);

  latestDepartmentsRef.current = departments;
  latestInterviewersRef.current = interviewers;

  const [activeTab, setActiveTab] = useState<
    'calendar' | 'dashboard' | 'screening' | 'screening-dashboard' | 'settings'
  >('calendar');
  const [searchQuery, setSearchQuery] = useState('');

  // Calendar Year & Month state
  const today = new Date();
  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth());

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [interviewToDelete, setInterviewToDelete] = useState<Interview | null>(null);
  const [selectedDateForModal, setSelectedDateForModal] = useState<string | undefined>(undefined);
  const [interviewToEdit, setInterviewToEdit] = useState<Interview | null>(null);
  const [prefillCandidate, setPrefillCandidate] = useState<{
    screeningId?: string;
    candidateName?: string;
    position?: string;
    phone?: string;
    email?: string;
  } | null>(null);

  const isSheetReady = !needsAuth && Boolean(spreadsheetId) && Boolean(getAccessToken());

  const requestSheetConfirmation = useCallback(
    (
      config: Omit<SheetConfirmConfig, 'onConfirm'>
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        confirmCancelRef.current = () => {
          confirmCancelRef.current = null;
          setSheetConfirm(null);
          resolve(false);
        };
        setSheetConfirm({
          ...config,
          onConfirm: () => {
            confirmCancelRef.current = null;
            setSheetConfirm(null);
            resolve(true);
          },
        });
      });
    },
    []
  );

  const handleSheetError = useCallback((err: unknown) => {
    if (err instanceof SheetsAuthExpiredError) {
      clearAccessToken();
      setNeedsAuth(true);
      setSyncError('เซสชัน Google หมดอายุ กรุณากด Sign in with Google ใหม่อีกครั้ง');
      return;
    }
    const rawMsg = err instanceof Error ? err.message : '';
    if (
      err instanceof SheetsQuotaExceededError ||
      rawMsg.toLowerCase().includes('quota exceeded') ||
      rawMsg.includes('429')
    ) {
      const secs = getQuotaCooldownSecondsLeft() || 60;
      console.warn(`Google Sheets API quota cooldown (${secs}s):`, rawMsg);
      setSyncError(
        `เรียกข้อมูล Google Sheets ถี่เกินโควต้าต่อนาทีชั่วคราว กรุณารอประมาณ ${secs} วินาที แล้วกดลองใหม่อีกครั้ง (ข้อมูลบนหน้าจอยังใช้งานได้ปกติ)`
      );
      return;
    }
    console.error('Google Sheets sync error:', err);
    setSyncError(rawMsg || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets');
  }, []);

  const applyDatasetToStateAndCache = useCallback((dataset: HrDataset) => {
    setInterviews(dataset.interviews);
    setLocalCachedInterviews(dataset.interviews);

    setScreenings(dataset.screenings);
    setLocalCachedScreenings(dataset.screenings);

    setVacancies(dataset.vacancies);
    setLocalCachedVacancies(dataset.vacancies);

    const nextDepts =
      dataset.departments.length > 0 ? dataset.departments : PRESET_DEPARTMENTS_WITH_COLOR;
    const nextInterviewers =
      dataset.interviewers.length > 0 ? dataset.interviewers : PRESET_INTERVIEWERS;

    setDepartments(nextDepts);
    setInterviewers(nextInterviewers);
    setLocalCachedSettings(nextDepts, nextInterviewers);

    saveLegacyBackupSnapshot({
      interviews: dataset.interviews,
      screenings: dataset.screenings,
      vacancies: dataset.vacancies,
      departments: nextDepts,
      interviewers: nextInterviewers,
    });
  }, []);

  const handleRecoverFromLegacyFirestore = useCallback(
    async (silent = false) => {
      setIsRecoveringLegacy(true);
      if (!silent) {
        setSyncError(null);
      }

      try {
        const result = await recoverLegacyFirestoreData();
        const backup = loadLegacyBackupSnapshot();
        const currentDataset: HrDataset = {
          interviews,
          screenings,
          vacancies,
          departments,
          interviewers,
        };

        const combinedLocalAndBackup = mergeHrDatasets(currentDataset, backup);
        const mergedAll = applyDerivedSettings(
          result.foundCount > 0 ||
            result.data.departments.length > 0 ||
            result.data.interviewers.length > 0
            ? mergeHrDatasets(result.data, combinedLocalAndBackup)
            : combinedLocalAndBackup
        );

        const addedFromRecovery = countMissingInTarget(mergedAll, currentDataset);

        if (result.foundCount > 0 || addedFromRecovery > 0) {
          applyDatasetToStateAndCache(mergedAll);
          const totalCount =
            mergedAll.interviews.length +
            mergedAll.screenings.length +
            mergedAll.vacancies.length +
            (!areDepartmentsDefaultPreset(mergedAll.departments) ? 1 : 0) +
            (!areInterviewersDefaultPreset(mergedAll.interviewers) ? 1 : 0);
          setRecoveryNotice(
            `กู้คืนข้อมูลเดิมสำเร็จ (นัดสัมภาษณ์ ${mergedAll.interviews.length} รายการ, คัดกรอง ${mergedAll.screenings.length} รายการ, ตำแหน่งว่าง ${mergedAll.vacancies.length} รายการ, ฝ่าย ${mergedAll.departments.length} ฝ่าย, ผู้สัมภาษณ์ ${mergedAll.interviewers.length} ท่าน)`
          );
          if (spreadsheetId) {
            setUnmigratedCount((prev) => Math.max(prev, totalCount));
          }
        } else if (!silent) {
          if (result.errorMessage) {
            setRecoveryNotice(
              `${result.errorMessage} (ข้อมูลที่แคชไว้ในเครื่องยังคงแสดงอยู่ครบ ${
                currentDataset.interviews.length + currentDataset.screenings.length
              } รายการ)`
            );
          } else {
            setRecoveryNotice('ไม่พบข้อมูลเพิ่มเติมในฐานข้อมูลเดิม (Firestore)');
          }
        }
      } finally {
        setIsRecoveringLegacy(false);
      }
    },
    [
      interviews,
      screenings,
      vacancies,
      departments,
      interviewers,
      spreadsheetId,
      applyDatasetToStateAndCache,
    ]
  );

  const refreshFromSheet = useCallback(
    async (targetSheetId?: string) => {
      const token = getAccessToken();
      const id = targetSheetId || spreadsheetId;
      if (!token || !id || refreshInFlightRef.current) return;

      refreshInFlightRef.current = true;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const loaded = await loadAllDataFromSheet(token, id);
        setSpreadsheetId(loaded.metadata.spreadsheetId);
        setSpreadsheetTitle(loaded.metadata.title);
        setSavedSpreadsheetInfo(loaded.metadata.spreadsheetId, loaded.metadata.title);

        const sheetDataset: HrDataset = applyDerivedSettings({
          interviews: loaded.interviews,
          screenings: loaded.screenings,
          vacancies: loaded.vacancies,
          departments:
            loaded.departments.length > 0
              ? loaded.departments
              : PRESET_DEPARTMENTS_WITH_COLOR,
          interviewers:
            loaded.interviewers.length > 0 ? loaded.interviewers : PRESET_INTERVIEWERS,
        });
        lastSheetSnapshotRef.current = {
          sheetId: loaded.metadata.spreadsheetId,
          data: sheetDataset,
        };

        // Never wipe out existing local/recovered records or custom settings/vacancies if the Sheet is still empty or missing legacy items
        const backupDataset = loadLegacyBackupSnapshot();
        const localSettings = getLocalCachedSettings();
        const currentDataset: HrDataset = {
          interviews: getLocalCachedInterviews(),
          screenings: getLocalCachedScreenings(),
          vacancies: getLocalCachedVacancies(),
          departments:
            localSettings?.departments && localSettings.departments.length > 0
              ? localSettings.departments
              : latestDepartmentsRef.current,
          interviewers:
            localSettings?.interviewers && localSettings.interviewers.length > 0
              ? localSettings.interviewers
              : latestInterviewersRef.current,
        };
        const preservedSource = applyDerivedSettings(
          mergeHrDatasets(currentDataset, backupDataset)
        );
        const missingInSheet = countMissingInTarget(preservedSource, sheetDataset);

        if (missingInSheet > 0) {
          const mergedVisible = applyDerivedSettings(
            mergeHrDatasets(sheetDataset, preservedSource)
          );
          applyDatasetToStateAndCache(mergedVisible);
          setUnmigratedCount(missingInSheet);
        } else {
          applyDatasetToStateAndCache(sheetDataset);
          setUnmigratedCount(0);
        }

        const nowTime = new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncedAt(nowTime);
      } catch (err) {
        handleSheetError(err);
      } finally {
        refreshInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [spreadsheetId, applyDatasetToStateAndCache, handleSheetError]
  );

  // Initialize Firebase Auth listener (token stays strictly in memory)
  useEffect(() => {
    const unsubscribe = initAuth(
      (authUser) => {
        setUser(authUser);
        setNeedsAuth(false);
      },
      (authUser) => {
        setUser(authUser);
        setNeedsAuth(true);
        lastAutoLoadedSheetRef.current = '';
      }
    );
    return () => unsubscribe();
  }, []);

  // Attempt one-time silent legacy Firestore recovery on mount
  useEffect(() => {
    handleRecoverFromLegacyFirestore(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-load sheet data ONCE per authenticated spreadsheetId (never in a render loop)
  useEffect(() => {
    if (needsAuth || !spreadsheetId || !getAccessToken()) return;
    if (isSheetsQuotaCoolingDown()) return;
    if (lastAutoLoadedSheetRef.current === spreadsheetId) return;
    lastAutoLoadedSheetRef.current = spreadsheetId;
    refreshFromSheet(spreadsheetId);
  }, [needsAuth, spreadsheetId, refreshFromSheet]);

  // Periodic background read refresh (every 3 min when tab visible & not cooling down)
  useEffect(() => {
    if (needsAuth || !spreadsheetId) return;
    const timer = setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        getAccessToken() &&
        !isSheetsQuotaCoolingDown()
      ) {
        refreshFromSheet(spreadsheetId);
      }
    }, 180000);
    return () => clearInterval(timer);
  }, [needsAuth, spreadsheetId, refreshFromSheet]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setSyncError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        if (!hasAttemptedAuthFirestoreRecoveryRef.current) {
          hasAttemptedAuthFirestoreRecoveryRef.current = true;
          await handleRecoverFromLegacyFirestore(true);
        }
      }
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? `ไม่สามารถเข้าสู่ระบบ Google ได้: ${err.message}`
          : 'ไม่สามารถเข้าสู่ระบบ Google ได้'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setSyncError(null);
  };

  const handleCreateNewSheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      const meta = await createNewHrSpreadsheet(token);
      setSpreadsheetId(meta.spreadsheetId);
      setSpreadsheetTitle(meta.title);
      setSavedSpreadsheetInfo(meta.spreadsheetId, meta.title);

      const backup = loadLegacyBackupSnapshot();
      const mergedForNewSheet = mergeHrDatasets(
        { interviews, screenings, vacancies, departments, interviewers },
        backup
      );

      const hasExistingLocal =
        mergedForNewSheet.interviews.length > 0 ||
        mergedForNewSheet.screenings.length > 0 ||
        mergedForNewSheet.vacancies.length > 0;

      if (hasExistingLocal) {
        setIsSyncing(false);
        const confirmed = await requestSheetConfirmation({
          title: 'นำเข้าข้อมูลเดิมลง Google Sheet ใหม่',
          description:
            'สร้างไฟล์ Google Sheet ใหม่เรียบร้อยแล้ว พบข้อมูลเดิมที่กู้คืน/บันทึกไว้ ต้องการนำเข้าข้อมูลเดิมทั้งหมดลงไฟล์ใหม่นี้เลยหรือไม่?',
          details: [
            `ไฟล์ใหม่: ${meta.title}`,
            `นัดสัมภาษณ์ ${mergedForNewSheet.interviews.length} รายการ, คัดกรอง ${mergedForNewSheet.screenings.length} รายการ, ตำแหน่งว่าง ${mergedForNewSheet.vacancies.length} รายการ`,
          ],
          confirmLabel: 'นำเข้าข้อมูลเดิมเลย',
          variant: 'primary',
        });

        if (confirmed) {
          setIsSyncing(true);
          applyDatasetToStateAndCache(mergedForNewSheet);
          await seedAllDataToSheet(token, meta.spreadsheetId, mergedForNewSheet);
          setUnmigratedCount(0);
          setRecoveryNotice('บันทึกข้อมูลเดิมทั้งหมดลงใน Google Sheet ใหม่เรียบร้อยแล้ว');
        } else {
          // Still initialize default department & interviewer presets in the brand new sheet
          await seedAllDataToSheet(token, meta.spreadsheetId, {
            interviews: [],
            screenings: [],
            vacancies: [],
            departments,
            interviewers,
          });
          setUnmigratedCount(
            mergedForNewSheet.interviews.length +
              mergedForNewSheet.screenings.length +
              mergedForNewSheet.vacancies.length
          );
        }
      } else {
        // Brand new empty app -> seed initial department & interviewer presets
        await seedAllDataToSheet(token, meta.spreadsheetId, {
          interviews: [],
          screenings: [],
          vacancies: [],
          departments,
          interviewers,
        });
        setUnmigratedCount(0);
      }

      const nowTime = new Date().toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncedAt(nowTime);
    } catch (err) {
      handleSheetError(err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectExistingSheet = async (inputIdOrUrl: string) => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    const extractedId = extractSpreadsheetId(inputIdOrUrl);
    if (!extractedId || extractedId.length < 10) {
      setSyncError('ลิงก์หรือ Spreadsheet ID ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }

    const confirmed = await requestSheetConfirmation({
      title: 'เชื่อมต่อไฟล์ Google Sheet',
      description:
        'ระบบจะเชื่อมต่อกับไฟล์ Google Sheet ที่ระบุ และสร้างแท็บข้อมูล HR (Interviews, Screenings, Vacancies, Departments, Interviewers) เพิ่มให้หากยังไม่มี จากนั้นจะโหลดและผสานข้อมูลให้ครบถ้วน',
      details: [`Spreadsheet ID: ${extractedId}`],
      confirmLabel: 'ยืนยันเชื่อมต่อ',
      variant: 'primary',
    });

    if (!confirmed) return;

    setSpreadsheetId(extractedId);
    setSavedSpreadsheetInfo(extractedId);
    await refreshFromSheet(extractedId);
  };

  const handleDisconnectSheet = () => {
    setSpreadsheetId('');
    setSpreadsheetTitle('');
    setSavedSpreadsheetInfo('', '');
    setLastSyncedAt(null);
    setUnmigratedCount(0);
  };

  const handleUploadLocalCacheToSheet = async () => {
    const token = getAccessToken();
    if (!token || !spreadsheetId) {
      setNeedsAuth(true);
      return;
    }

    setSyncError(null);

    const backup = loadLegacyBackupSnapshot();
    const currentAndBackup = applyDerivedSettings(
      mergeHrDatasets(
        { interviews, screenings, vacancies, departments, interviewers },
        backup
      )
    );

    let mergedToWrite: HrDataset = currentAndBackup;

    // Reuse cached sheet snapshot if available (0 extra read calls), or fetch once if not cooling down
    if (lastSheetSnapshotRef.current?.sheetId === spreadsheetId) {
      mergedToWrite = applyDerivedSettings(
        mergeHrDatasets(currentAndBackup, lastSheetSnapshotRef.current.data)
      );
    } else if (!isSheetsQuotaCoolingDown()) {
      setIsSyncing(true);
      try {
        const latestSheet = await loadAllDataFromSheet(token, spreadsheetId);
        const loadedData: HrDataset = {
          interviews: latestSheet.interviews,
          screenings: latestSheet.screenings,
          vacancies: latestSheet.vacancies,
          departments: latestSheet.departments,
          interviewers: latestSheet.interviewers,
        };
        lastSheetSnapshotRef.current = { sheetId: spreadsheetId, data: loadedData };
        mergedToWrite = applyDerivedSettings(mergeHrDatasets(currentAndBackup, loadedData));
      } catch (err) {
        if (err instanceof SheetsQuotaExceededError) {
          // Proceed with local/recovered dataset instead of blocking upload when read quota is cooling down
          console.warn('Skipping pre-upload sheet read due to read quota cooldown.');
        } else {
          setIsSyncing(false);
          handleSheetError(err);
          return;
        }
      }
      setIsSyncing(false);
    }

    const confirmed = await requestSheetConfirmation({
      title: 'บันทึกข้อมูลเดิมทั้งหมดลง Google Sheets',
      description:
        'ระบบจะรวมข้อมูลที่มีอยู่ใน Google Sheet ปัจจุบันเข้ากับข้อมูลเดิมที่กู้คืนได้ทั้งหมด (ไม่ลบข้อมูลที่มีอยู่เดิมใน Sheet) และบันทึกลงในแท็บทั้ง 5 แท็บให้ครบถ้วน',
      details: [
        `ไฟล์ปลายทาง: ${spreadsheetTitle || spreadsheetId}`,
        `รวมทั้งหมด: นัดสัมภาษณ์ ${mergedToWrite.interviews.length} รายการ, คัดกรอง ${mergedToWrite.screenings.length} รายการ, ตำแหน่งว่าง ${mergedToWrite.vacancies.length} รายการ`,
      ],
      confirmLabel: 'ยืนยันบันทึกลง Sheet',
      variant: 'amber',
    });

    if (!confirmed) return;

    setIsSyncing(true);
    setSyncError(null);
    try {
      applyDatasetToStateAndCache(mergedToWrite);
      await seedAllDataToSheet(token, spreadsheetId, mergedToWrite);
      setUnmigratedCount(0);
      setRecoveryNotice(
        `บันทึกข้อมูลทั้งหมดลง Google Sheet เรียบร้อยแล้ว (นัดสัมภาษณ์ ${mergedToWrite.interviews.length} รายการ, คัดกรอง ${mergedToWrite.screenings.length} รายการ)`
      );
      const nowTime = new Date().toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncedAt(nowTime);
    } catch (err) {
      handleSheetError(err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Open modal for new interview
  const handleOpenNewModal = (dateStr?: string) => {
    setSelectedDateForModal(dateStr || new Date().toISOString().split('T')[0]);
    setInterviewToEdit(null);
    setPrefillCandidate(null);
    setIsModalOpen(true);
  };

  // Open modal to edit existing interview
  const handleSelectInterview = (interview: Interview) => {
    setInterviewToEdit(interview);
    setPrefillCandidate(null);
    setSelectedDateForModal(interview.date);
    setIsModalOpen(true);
  };

  // Jump directly to Calendar month for a given date
  const handleJumpToCalendar = (dateStr: string) => {
    if (dateStr) {
      const parts = dateStr.split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y) && !isNaN(m) && m >= 0 && m <= 11) {
          setCurrentYear(y);
          setCurrentMonth(m);
        }
      }
    }
    setActiveTab('calendar');
  };

  // Save (Create or Update) Applicant Screening & sync linked Interview if edited
  const handleSaveScreening = async (screening: ApplicantScreening, isEdit: boolean) => {
    const linkedInterview = isEdit
      ? findLinkedInterviewForScreening(screening, interviews, screenings)
      : undefined;

    const screeningToSave: ApplicantScreening =
      linkedInterview && screening.interviewId !== linkedInterview.id
        ? { ...screening, interviewId: linkedInterview.id }
        : screening;

    if (isEdit && isSheetReady) {
      const details = [
        `ผู้สมัคร: ${screeningToSave.candidateName}`,
        `ตำแหน่ง: ${screeningToSave.position}`,
      ];
      if (linkedInterview) {
        details.push('จะอัปเดตข้อมูลที่ตรงกันในแท็บ Interviews (หน้าปฏิทิน) โดยอัตโนมัติ');
      }
      const confirmed = await requestSheetConfirmation({
        title: 'ยืนยันแก้ไขข้อมูลคัดกรองใน Google Sheets',
        description: `ต้องการบันทึกการเปลี่ยนแปลงข้อมูลของ "${screeningToSave.candidateName}" ลงในแท็บ Screenings ใช่หรือไม่?`,
        details,
        confirmLabel: 'บันทึกการแก้ไข',
        variant: 'primary',
      });
      if (!confirmed) {
        throw new Error('CANCELLED_BY_USER');
      }
    }

    setScreenings((prev) => {
      const idx = prev.findIndex((s) => s.id === screeningToSave.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = screeningToSave;
        return next;
      }
      return [screeningToSave, ...prev];
    });

    try {
      setIsSyncing(true);
      await saveScreeningToCloud(screeningToSave, isEdit);

      if (linkedInterview) {
        const nextName = screeningToSave.candidateName;
        const nextPos = screeningToSave.position;
        const nextPhone = screeningToSave.phone || '';
        const nextEmail = screeningToSave.email || '';

        if (
          linkedInterview.candidateName !== nextName ||
          linkedInterview.position !== nextPos ||
          (linkedInterview.phone || '') !== nextPhone ||
          (linkedInterview.email || '') !== nextEmail ||
          linkedInterview.screeningId !== screeningToSave.id
        ) {
          const updatedInterview: Interview = {
            ...linkedInterview,
            candidateName: nextName,
            position: nextPos,
            phone: nextPhone,
            email: nextEmail,
            screeningId: screeningToSave.id,
            updatedAt: new Date().toISOString(),
          };

          setInterviews((prev) =>
            prev.map((i) => (i.id === updatedInterview.id ? updatedInterview : i))
          );

          await saveInterviewToCloud(updatedInterview);
        }
      }

      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      } else {
        saveLegacyBackupSnapshot({ screenings: [screeningToSave] });
      }
    } catch (err) {
      handleSheetError(err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Delete Applicant Screening & unlink any linked Interview
  const handleDeleteScreening = async (id: string) => {
    setScreenings((prev) => prev.filter((s) => s.id !== id));
    removeIdsFromLegacyBackup({ screeningIds: [id] });

    try {
      setIsSyncing(true);
      await deleteScreeningFromCloud(id);

      const linkedInterviews = interviews.filter((i) => i.screeningId === id);
      for (const item of linkedInterviews) {
        const unlinked: Interview = {
          ...item,
          screeningId: '',
          updatedAt: new Date().toISOString(),
        };
        setInterviews((prev) => prev.map((i) => (i.id === unlinked.id ? unlinked : i)));
        await saveInterviewToCloud(unlinked);
      }

      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (err) {
      handleSheetError(err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Schedule interview directly from passed screening candidate (or edit existing linked one)
  const handleScheduleFromScreening = (screening: ApplicantScreening) => {
    const existingLinked = findLinkedInterviewForScreening(screening, interviews, screenings);
    if (existingLinked) {
      handleSelectInterview(existingLinked);
      return;
    }

    setInterviewToEdit(null);
    setSelectedDateForModal(new Date().toISOString().split('T')[0]);
    setPrefillCandidate({
      screeningId: screening.id,
      candidateName: screening.candidateName,
      position: screening.position,
      phone: screening.phone,
      email: screening.email,
    });
    setIsModalOpen(true);
  };

  // Save (Create or Update) Interview with Google Sheets Sync & Screening Sync
  const handleSaveInterview = async (interview: Interview) => {
    const isExistingInterview = interviews.some((i) => i.id === interview.id);
    const linkedScreening = findLinkedScreeningForInterview(interview, screenings, interviews);
    const interviewToSave: Interview = linkedScreening
      ? { ...interview, screeningId: linkedScreening.id }
      : interview;

    if ((isExistingInterview || linkedScreening) && isSheetReady) {
      const details = [
        `ผู้สมัคร: ${interviewToSave.candidateName}`,
        `วันที่: ${interviewToSave.date} (${interviewToSave.startTime} - ${interviewToSave.endTime} น.)`,
      ];
      if (linkedScreening) {
        details.push('จะเชื่อมโยง/อัปเดตสถานะเป็น "ลงตารางนัดแล้ว" ในแท็บ Screenings อัตโนมัติ');
      }

      const confirmed = await requestSheetConfirmation({
        title: isExistingInterview
          ? 'ยืนยันบันทึกการแก้ไขนัดสัมภาษณ์ใน Google Sheets'
          : 'ยืนยันลงตารางนัดและอัปเดตสถานะคัดกรอง',
        description: isExistingInterview
          ? `ต้องการอัปเดตข้อมูลนัดสัมภาษณ์ของ "${interviewToSave.candidateName}" ในแท็บ Interviews ใช่หรือไม่?`
          : `ต้องการบันทึกนัดสัมภาษณ์ของ "${interviewToSave.candidateName}" และเปลี่ยนสถานะในแท็บ Screenings เป็น "ลงตารางนัดแล้ว" ใช่หรือไม่?`,
        details,
        confirmLabel: 'ยืนยันบันทึก',
        variant: 'primary',
      });

      if (!confirmed) return;
    }

    setIsModalOpen(false);

    // Instant optimistic local state update
    setInterviews((prev) => {
      const idx = prev.findIndex((i) => i.id === interviewToSave.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = interviewToSave;
        return next;
      }
      return [...prev, interviewToSave];
    });

    try {
      setIsSyncing(true);
      await saveInterviewToCloud(interviewToSave);

      if (linkedScreening) {
        const nextName = interviewToSave.candidateName || linkedScreening.candidateName;
        const nextPos = interviewToSave.position || linkedScreening.position;
        const nextPhone = interviewToSave.phone ?? linkedScreening.phone;
        const nextEmail = interviewToSave.email ?? linkedScreening.email;

        if (
          linkedScreening.interviewId !== interviewToSave.id ||
          linkedScreening.candidateName !== nextName ||
          linkedScreening.position !== nextPos ||
          (linkedScreening.phone || '') !== nextPhone ||
          (linkedScreening.email || '') !== nextEmail
        ) {
          const updatedScreening: ApplicantScreening = {
            ...linkedScreening,
            candidateName: nextName,
            position: nextPos,
            phone: nextPhone,
            email: nextEmail,
            interviewId: interviewToSave.id,
            updatedAt: new Date().toISOString(),
          };

          setScreenings((prev) =>
            prev.map((s) => (s.id === updatedScreening.id ? updatedScreening : s))
          );

          await saveScreeningToCloud(updatedScreening, true);
        }
      }

      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      } else {
        saveLegacyBackupSnapshot({ interviews: [interviewToSave] });
      }

      if (interviewToSave.status === 'passed') {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
        });
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Trigger password-protected delete flow for single interview
  const handleRequestDeleteInterview = (interview: Interview) => {
    setIsModalOpen(false);
    setInterviewToDelete(interview);
  };

  // Execute Delete Interview & unlink from screening so status reverts to "นัดสัมภาษณ์"
  const handleExecuteDeleteInterview = async (id: string) => {
    const deletedInterview = interviews.find((i) => i.id === id);

    setInterviews((prev) => prev.filter((i) => i.id !== id));
    removeIdsFromLegacyBackup({ interviewIds: [id] });
    setInterviewToDelete(null);

    try {
      setIsSyncing(true);
      await deleteInterviewFromCloud(id);

      const linkedScreenings = screenings.filter(
        (s) =>
          s.interviewId === id ||
          (deletedInterview?.screeningId && s.id === deletedInterview.screeningId)
      );
      for (const scr of linkedScreenings) {
        const unlinked: ApplicantScreening = {
          ...scr,
          interviewId: '',
          updatedAt: new Date().toISOString(),
        };
        setScreenings((prev) => prev.map((s) => (s.id === unlinked.id ? unlinked : s)));
        await saveScreeningToCloud(unlinked, true);
      }

      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Quick Change Status with explicit confirmation when synced to Google Sheets
  const handleQuickChangeStatus = async (interview: Interview, newStatus: InterviewStatus) => {
    if (interview.status === newStatus) return;

    if (isSheetReady) {
      const confirmed = await requestSheetConfirmation({
        title: 'ยืนยันเปลี่ยนสถานะสัมภาษณ์ใน Google Sheets',
        description: `ต้องการเปลี่ยนสถานะของ "${interview.candidateName}" เป็น "${getStatusLabel(newStatus)}" และอัปเดตลงแท็บ Interviews ใช่หรือไม่?`,
        details: [
          `สถานะเดิม: ${getStatusLabel(interview.status)}`,
          `สถานะใหม่: ${getStatusLabel(newStatus)}`,
        ],
        confirmLabel: 'ยืนยันเปลี่ยนสถานะ',
        variant: 'primary',
      });
      if (!confirmed) return;
    }

    const updated: Interview = {
      ...interview,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    setInterviews((prev) => prev.map((item) => (item.id === interview.id ? updated : item)));

    try {
      setIsSyncing(true);
      await saveInterviewToCloud(updated);
      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }

      if (newStatus === 'passed') {
        confetti({
          particleCount: 50,
          spread: 50,
          origin: { y: 0.7 },
        });
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync Departments to Google Sheets
  const handleUpdateDepartments = async (newDepts: DepartmentItem[]) => {
    const prevSnapshot = departments;
    if (isSheetReady) {
      const confirmed = await requestSheetConfirmation({
        title: 'อัปเดตข้อมูลฝ่ายใน Google Sheets',
        description:
          'ต้องการบันทึกรายการแผนก/ฝ่ายที่เปลี่ยนแปลงลงในแท็บ Departments ของ Google Sheets ใช่หรือไม่?',
        details: [`จำนวนทั้งหมด ${newDepts.length} ฝ่าย`],
        confirmLabel: 'บันทึกข้อมูลฝ่าย',
        variant: 'primary',
      });
      if (!confirmed) {
        setDepartments(prevSnapshot);
        return;
      }
    }

    try {
      setIsSyncing(true);
      saveExactSettingsToLegacyBackup(newDepts, undefined);
      await saveDepartmentsToCloud(newDepts);
      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync Interviewers to Google Sheets
  const handleUpdateInterviewers = async (newInterviewers: string[]) => {
    const prevSnapshot = interviewers;
    if (isSheetReady) {
      const confirmed = await requestSheetConfirmation({
        title: 'อัปเดตรายชื่อผู้สัมภาษณ์ใน Google Sheets',
        description:
          'ต้องการบันทึกรายชื่อผู้สัมภาษณ์ที่เปลี่ยนแปลงลงในแท็บ Interviewers ของ Google Sheets ใช่หรือไม่?',
        details: [`จำนวนทั้งหมด ${newInterviewers.length} ท่าน`],
        confirmLabel: 'บันทึกรายชื่อ',
        variant: 'primary',
      });
      if (!confirmed) {
        setInterviewers(prevSnapshot);
        return;
      }
    }

    try {
      setIsSyncing(true);
      saveExactSettingsToLegacyBackup(undefined, newInterviewers);
      await saveInterviewersToCloud(newInterviewers);
      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync Job Vacancies to Google Sheets
  const handleUpdateVacancies = async (newVacancies: JobVacancy[]) => {
    const prevSnapshot = vacancies;
    if (isSheetReady) {
      const confirmed = await requestSheetConfirmation({
        title: 'อัปเดตตำแหน่งงานว่างใน Google Sheets',
        description:
          'ต้องการบันทึกรายการตำแหน่งงานว่างลงในแท็บ Vacancies ของ Google Sheets ใช่หรือไม่?',
        details: [`จำนวนทั้งหมด ${newVacancies.length} รายการ`],
        confirmLabel: 'บันทึกตำแหน่งงาน',
        variant: 'primary',
      });
      if (!confirmed) {
        setVacancies(prevSnapshot);
        return;
      }
    }

    const newVacIds = new Set(newVacancies.map((v) => v.id));
    const removedVacIds = prevSnapshot
      .filter((v) => v.id && !newVacIds.has(v.id))
      .map((v) => v.id);
    if (removedVacIds.length > 0) {
      removeIdsFromLegacyBackup({ vacancyIds: removedVacIds });
    }
    if (newVacancies.length > 0) {
      saveLegacyBackupSnapshot({ vacancies: newVacancies });
    }

    try {
      setVacancies(newVacancies);
      setIsSyncing(true);
      await saveVacanciesToCloud(newVacancies);
      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Clear all interview data from Google Sheets
  const handleConfirmClearAllData = async () => {
    try {
      setIsSyncing(true);
      await clearAllInterviewsFromCloud();
      setInterviews([]);
      removeIdsFromLegacyBackup({ clearAllInterviews: true });

      const linkedScreenings = screenings.filter((s) => Boolean(s.interviewId));
      for (const scr of linkedScreenings) {
        const unlinked: ApplicantScreening = {
          ...scr,
          interviewId: '',
          updatedAt: new Date().toISOString(),
        };
        setScreenings((prev) => prev.map((s) => (s.id === unlinked.id ? unlinked : s)));
        await saveScreeningToCloud(unlinked, true);
      }

      if (isSheetReady) {
        setLastSyncedAt(
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch (e) {
      handleSheetError(e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Month navigation
  const handleChangeMonth = (year: number, month: number) => {
    setCurrentYear(year);
    setCurrentMonth(month);
  };

  // Search filter
  const displayedInterviews = searchQuery
    ? interviews.filter((item) => {
        const q = searchQuery.toLowerCase();
        const interviewerStr = Array.isArray(item.interviewerNames)
          ? item.interviewerNames.join(' ').toLowerCase()
          : (item.interviewerName || '').toLowerCase();
        return (
          item.candidateName.toLowerCase().includes(q) ||
          item.position.toLowerCase().includes(q) ||
          item.phone.includes(q) ||
          interviewerStr.includes(q) ||
          (item.department && item.department.toLowerCase().includes(q))
        );
      })
    : interviews;

  const hasLocalCachedData =
    interviews.length > 0 || screenings.length > 0 || vacancies.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Header / Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isSheetConnected={isSheetReady}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[98%] 2xl:max-w-[96%] mx-auto px-2 sm:px-4 lg:px-6 py-5">
        {/* Google Sheets Auth & Connection Bar */}
        <GoogleSheetsBar
          needsAuth={needsAuth}
          isLoggingIn={isLoggingIn}
          user={user}
          spreadsheetId={spreadsheetId}
          spreadsheetTitle={spreadsheetTitle}
          isSyncing={isSyncing}
          isRecoveringLegacy={isRecoveringLegacy}
          lastSyncedAt={lastSyncedAt}
          syncError={syncError}
          recoveryNotice={recoveryNotice}
          hasLocalCachedData={hasLocalCachedData}
          unmigratedCount={unmigratedCount}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onCreateNewSheet={handleCreateNewSheet}
          onConnectExistingSheet={handleConnectExistingSheet}
          onDisconnectSheet={handleDisconnectSheet}
          onRefreshFromSheet={() => refreshFromSheet()}
          onUploadLocalCacheToSheet={handleUploadLocalCacheToSheet}
          onRecoverFromFirestore={() => handleRecoverFromLegacyFirestore(false)}
        />

        {searchQuery && (
          <div className="mb-5 p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-950 font-medium shadow-xs">
            <span className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600">
                ผลการค้นหา:
              </span>
              <span>
                กำลังค้นหา <strong>"{searchQuery}"</strong> • พบ {displayedInterviews.length} รายการ
              </span>
            </span>
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs font-bold text-blue-700 hover:text-blue-900 underline transition-colors cursor-pointer"
            >
              ล้างการค้นหา
            </button>
          </div>
        )}

        {/* Tab 1: Monthly Calendar */}
        {activeTab === 'calendar' && (
          <CalendarView
            interviews={displayedInterviews}
            departments={departments}
            onSelectDateToAdd={handleOpenNewModal}
            onSelectInterview={handleSelectInterview}
            onRequestDeleteInterview={handleRequestDeleteInterview}
            onQuickChangeStatus={handleQuickChangeStatus}
            currentYear={currentYear}
            currentMonth={currentMonth}
            onChangeMonth={handleChangeMonth}
          />
        )}

        {/* Tab 2: Dashboard Analytics & Table */}
        {activeTab === 'dashboard' && (
          <DashboardView
            interviews={interviews}
            departments={departments}
            vacancies={vacancies}
            onSelectInterview={handleSelectInterview}
            onQuickChangeStatus={handleQuickChangeStatus}
            onRequestDeleteInterview={handleRequestDeleteInterview}
            onOpenNewModal={() => handleOpenNewModal()}
          />
        )}

        {/* Tab 3: Applicant Screening */}
        {activeTab === 'screening' && (
          <ScreeningView
            screenings={screenings}
            interviews={interviews}
            vacancies={vacancies}
            onSaveScreening={handleSaveScreening}
            onDeleteScreening={handleDeleteScreening}
            onScheduleInterview={handleScheduleFromScreening}
            onSelectScheduledInterview={handleSelectInterview}
            onJumpToCalendar={handleJumpToCalendar}
            globalSearchQuery={searchQuery}
          />
        )}

        {/* Tab 4: Applicant Screening Dashboard & Charts */}
        {activeTab === 'screening-dashboard' && (
          <ScreeningDashboardView
            screenings={screenings}
            onGoToScreening={() => setActiveTab('screening')}
          />
        )}

        {/* Tab 5: Settings (Departments, Interviewers & Job Vacancies configuration) */}
        {activeTab === 'settings' && (
          <SettingsView
            departments={departments}
            setDepartments={setDepartments}
            interviewers={interviewers}
            setInterviewers={setInterviewers}
            vacancies={vacancies}
            onUpdateVacancies={handleUpdateVacancies}
            onUpdateDepartments={handleUpdateDepartments}
            onUpdateInterviewers={handleUpdateInterviewers}
            onResetDefaultsSettings={async () => {
              setDepartments(PRESET_DEPARTMENTS_WITH_COLOR);
              setInterviewers(PRESET_INTERVIEWERS);
              try {
                setIsSyncing(true);
                await saveSettingsToCloud(PRESET_DEPARTMENTS_WITH_COLOR, PRESET_INTERVIEWERS);
                if (isSheetReady) {
                  setLastSyncedAt(
                    new Date().toLocaleTimeString('th-TH', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  );
                }
              } catch (e) {
                handleSheetError(e);
              } finally {
                setIsSyncing(false);
              }
            }}
            onOpenClearModal={() => setIsClearModalOpen(true)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 mt-auto text-center text-xs text-slate-500 no-print">
        <div className="max-w-[98%] 2xl:max-w-[96%] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-slate-800">
            HR Interview Scheduler & Analytics System
          </span>
          <span className="text-xs text-slate-500">
            ระบบปฏิทินนัดหมายสัมภาษณ์งาน & คัดกรองผู้สมัคร • บันทึกข้อมูลฟรีบน Google Sheets • กำหนดสีประจำฝ่าย • รองรับผู้สัมภาษณ์หลายท่าน
          </span>
        </div>
      </footer>

      {/* Add / Edit Interview Modal */}
      {isModalOpen && (
        <InterviewModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setPrefillCandidate(null);
          }}
          onSave={handleSaveInterview}
          onRequestDelete={handleRequestDeleteInterview}
          initialDate={selectedDateForModal}
          interviewToEdit={interviewToEdit}
          prefillCandidate={prefillCandidate}
          existingInterviews={interviews}
          departments={departments}
          interviewers={interviewers}
        />
      )}

      {/* Single Interview Delete Modal with Password Check */}
      <DeleteInterviewModal
        isOpen={Boolean(interviewToDelete)}
        interview={interviewToDelete}
        onClose={() => setInterviewToDelete(null)}
        onConfirmDelete={handleExecuteDeleteInterview}
      />

      {/* Clear All Data Modal with Confirmation & Security Passcode */}
      <ClearDataModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onConfirmClear={handleConfirmClearAllData}
        totalCount={interviews.length}
      />

      {/* Explicit Confirmation Modal for Google Sheets Mutations */}
      <SheetConfirmModal
        config={sheetConfirm}
        isProcessing={isConfirmProcessing}
        onCancel={() => {
          setIsConfirmProcessing(false);
          if (confirmCancelRef.current) {
            confirmCancelRef.current();
          } else {
            setSheetConfirm(null);
          }
        }}
      />
    </div>
  );
}
