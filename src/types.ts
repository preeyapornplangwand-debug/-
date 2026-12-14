export type InterviewStatus = 'pending' | 'passed' | 'failed' | 'comparing' | 'cancelled' | 'blacklist';

export type InterviewFormat = 'online' | 'onsite';

export type ScreeningStatus = 'passed' | 'failed';

export type DepartmentForwardStatus = 'not_sent' | 'sent' | 'sent_not_interested';

export interface ApplicantScreening {
  id: string;
  candidateName: string; // ชื่อ-นามสกุล
  position: string; // ตำแหน่งที่สมัคร
  channel: string; // ช่องทางที่สมัคร
  phone: string; // เบอร์โทร
  email: string; // อีเมล
  status: ScreeningStatus; // ผ่านการคัดกรอง | ไม่ผ่านการคัดกรอง
  comment: string; // คอมเม้น / หมายเหตุ
  screeningDate: string; // YYYY-MM-DD (วันที่คัดกรอง)
  sentToDept?: DepartmentForwardStatus; // สถานะการส่งให้ฝ่ายพิจารณา ('not_sent' | 'sent' | 'sent_not_interested')
  recordedBy?: string; // ผู้บันทึกข้อมูล
  interviewId?: string; // ID ตารางนัดสัมภาษณ์ที่เชื่อมโยงกัน
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface DepartmentItem {
  id?: string;
  name: string;
  color: string; // Hex color code (e.g. '#2563eb')
}

export interface JobVacancy {
  id: string;
  department: string;
  position: string;
  quota: number; // จำนวนอัตราที่ต้องการ
  headcount?: number; // รองรับ headcount เดิม
  status: 'open' | 'filled' | 'cancelled'; // สถานะตำแหน่งงาน
  vacantSince: string; // วันที่ตำแหน่งว่าง (YYYY-MM-DD)
  closedAt?: string; // วันที่ปิดรับสมัครหรือได้คนแล้ว (YYYY-MM-DD)
  createdAt: string; // วันที่บันทึกข้อมูล (YYYY-MM-DD หรือ ISO)
  updatedAt?: string; // วันที่อัปเดตข้อมูลล่าสุด
  notes?: string; // หมายเหตุเพิ่มเติม
}

export interface Interview {
  id: string;
  candidateName: string; // ชื่อ-นามสกุลผู้ถูกสัมภาษณ์ / ผู้สมัคร
  interviewerName: string; // ชื่อผู้สัมภาษณ์ / คณะกรรมการ (comma separated or primary)
  interviewerNames?: string[]; // รายชื่อผู้สัมภาษณ์ทั้งหมด (รองรับมากกว่า 1 คน)
  position: string; // ตำแหน่งที่สัมภาษณ์
  department?: string; // แผนก / ฝ่าย
  departmentColor?: string; // สีประจำฝ่าย
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  phone: string; // เบอร์โทรติดต่อ
  email?: string; // อีเมล
  format: InterviewFormat; // รูปแบบการสัมภาษณ์
  locationOrLink?: string; // ห้องสัมภาษณ์ หรือ ลิงก์ออนไลน์
  status: InterviewStatus; // สถานะการสัมภาษณ์
  score?: number; // คะแนนประเมิน (0-100)
  notes?: string; // บันทึกข้อเสนอแนะ / สรุปผล
  screeningId?: string; // ID ข้อมูลคัดกรองผู้สมัครที่เชื่อมโยงกัน
  createdAt: string;
  updatedAt: string;
}

export interface ConflictInfo {
  hasConflict: boolean;
  conflictingInterviews: Interview[];
  message?: string;
}

export interface FilterState {
  searchQuery: string;
  status: string;
  position: string;
  format: string;
  department: string;
  startDate: string;
  endDate: string;
}

