import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

// Mã _MH của SV_ThongTin_MH (lấy nguyên từ web IUNEW-SinhVien src/lib/exam-schedule.ts)
const KEY_PERIODS = 'DSA4BRIVKS4oBiggLw0oIikVKSgP'; // LayDSThoiGianLichThi
const KEY_SUBJECTS = 'DSA4BRIJLiIRKSAvDSgiKRUpKAPP'; // LayDSHocPhanLichThi
const KEY_SCHEDULE = 'DSA4BRINKCIpFSkoHgokCS4gIikVKSgP'; // LayDSLichThi_KeHoachThi
const KEY_SCHEDULE_HISTORY = 'DSA4BRINKCIpFSkoHgokCS4gIikVKSgeDSgiKRI0'; // LayDSLichThi_KeHoachThi_LichSu

// Utility function để đợi token sẵn sàng
const waitForToken = async (maxAttempts = 10, delay = 500): Promise<string> => {
  for (let i = 0; i < maxAttempts; i++) {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      return token;
    }
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw new Error('Token không sẵn sàng sau khi đợi');
};

// Types cho exam schedule
export interface ExamScheduleItem {
  IDLICHHOC: string | null;
  NGAYTAO: string | null;
  NGUOITAO_ID: string | null;
  NGAYCAPNHATCUOI: string | null;
  NGUOICAPNHATCUOI_ID: string | null;
  QLSV_NGUOIHOC_ID: string | null;
  DANGKY_LOPHOCPHAN_ID: string | null;
  TENHOCPHAN: string;
  MAHOCPHAN: string;
  IDLOPHOCPHAN: string | null;
  DANGKY_LOPHOCPHAN_TEN: string;
  TENLOPHOCPHAN: string;
  BAIHOC: string | null;
  GIANGVIEN_ID: string | null;
  NGAYBATDAU: string | null;
  NGAYKETTHUC: string | null;
  THU: string;
  THUHOC: string;
  SOTIET: number | null;
  TIETBATDAU: number | null;
  TIETKETTHUC: number | null;
  PHONGHOC_ID: string | null;
  PHONGHOC_TEN: string | null;
  TENPHONGHOC: string | null;
  PHONGHOC_MA: string | null;
  THUOCTINHLOP_ID: string | null;
  THUOCTINH_TEN: string | null;
  GIANGVIEN: string | null;
  BUOIHOC: string | null;
  NGAYHOC: string;
  GIOBATDAU: number;
  PHUTBATDAU: number;
  GIOKETTHUC: number;
  PHUTKETTHUC: number;
  PHANLOAI: string;
  CATHI: string;
  GHICHU: string | null;
  // Thêm cho lịch thi cá nhân
  SOBAODANH?: string;
  LANTHI?: number;
  QLSV_NGUOIHOC_HODEM?: string;
  QLSV_NGUOIHOC_TEN?: string;
  QLSV_NGUOIHOC_MASO?: string;
}

export interface ExamScheduleResponse {
  rsKeHoachThiChung: ExamScheduleItem[];
  rsLichThiCaNhan: ExamScheduleItem[];
}

export interface ExamSubject {
  ID: string;
  /** "MÃ - Tên học phần" */
  TEN: string;
}

export interface SemesterInfo {
  ID: string;
  THOIGIAN: string;
}

class ExamService {
  private examCache: Map<string, { data: ExamScheduleResponse; timestamp: number }> = new Map();
  private semesterCache: { data: SemesterInfo[]; timestamp: number } | null = null;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 phút

  /**
   * Xóa cache lịch thi (gọi khi logout hoặc cần refresh)
   */
  clearCache(): void {
    this.examCache.clear();
    this.semesterCache = null;
  }

  private async getAuthToken(): Promise<string> {
    try {
      let token = await AsyncStorage.getItem('access_token');
      
      if (!token) {
        token = await waitForToken();
      }
      
      return token;
    } catch (error) {
      console.error('[ExamService] ❌ Error getting token:', error);
      throw new Error('Không tìm thấy token xác thực');
    }
  }

  private async getUserId(): Promise<string> {
    try {
      // Lấy user ID từ userData trong AsyncStorage
      const userDataStr = await AsyncStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        if (userData.sub) {
          // Token có format: "ID;hash;timestamp" hoặc chỉ là ID
          const userId = userData.sub.split(';')[0];
          return userId;
        }
      }
      
      // Fallback: parse từ token
      const token = await AsyncStorage.getItem('access_token');
      if (token && token.includes('.')) {
        // JWT token
        const parts = token.split('.');
        if (parts.length >= 2) {
          const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const pad = base64.length % 4;
          const padded = base64 + (pad ? '='.repeat(4 - pad) : '');
          const payloadJson = decodeURIComponent(
            atob(padded)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const payload = JSON.parse(payloadJson);
          const uniqueName = payload.unique_name || payload.sub || payload.userId;
          if (uniqueName) {
            const userId = String(uniqueName).split(';')[0];
            return userId;
          }
        }
      }
      
      throw new Error('Không tìm thấy user ID');
    } catch (error) {
      console.error('[ExamService] ❌ Error getting user ID:', error);
      throw new Error('Không tìm thấy user ID. Vui lòng đăng nhập lại.');
    }
  }

  /**
   * Gọi SV_ThongTin_MH (mã = XOR tên hàm, lấy nguyên từ web src/lib/exam-schedule.ts).
   * Trước đây app gọi GET không mã hoá SV_ThongTin/LayDSThoiGianLichThi (kèm userId bọc trong
   * dấu nháy "…") và SV_ThongTin/LayDSLichThi_KeHoachThi — web đã chuyển hết sang _MH.
   */
  private async callMh<T>(key: string, payload: Record<string, unknown>): Promise<T | null> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const iM = 'AzzSystem';
    const body = { iM, strNguoiThucHien_Id: userId, strChucNang_Id: '', ...payload };
    const response = await fetch(`${API_HOSTS.sinhVien}/SV_ThongTin_MH/${key}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
    if (!response.ok) {
      throw new Error(
        response.status === 401 || response.status === 403
          ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
          : `Máy chủ trường trả lỗi (HTTP ${response.status})`,
      );
    }
    const result = await response.json();
    if (!result?.Success) throw new Error(result?.Message || 'Không lấy được dữ liệu lịch thi');
    const data = result.Data;
    if (data && typeof data === 'object' && typeof data.B === 'string') {
      const decoded = AD(data.B, iM);
      return decoded ? (JSON.parse(decoded) as T) : null;
    }
    return (data ?? null) as T | null;
  }

  /**
   * Lấy danh sách học kỳ có lịch thi (LayDSThoiGianLichThi)
   */
  async getSemesters(): Promise<SemesterInfo[]> {
    try {
      const data = await this.callMh<SemesterInfo[]>(KEY_PERIODS, {});
      return Array.isArray(data) ? data.filter((p) => p && p.ID) : [];
    } catch (error) {
      console.error('[ExamService] ❌ Error fetching semesters:', error);
      throw error;
    }
  }

  /**
   * Học phần có lịch thi trong học kỳ (LayDSHocPhanLichThi) — ô lọc "Học phần" của web.
   */
  async getExamSubjects(semesterId: string): Promise<ExamSubject[]> {
    type R = { ID?: string; DAOTAO_HOCPHAN_TEN?: string; DAOTAO_HOCPHAN_MA?: string };
    const data = await this.callMh<R[]>(KEY_SUBJECTS, {
      strDaoTao_ThoiGianDaoTao_Id: semesterId,
      strTHI_DotThi_Id: '',
      strDiem_ThanhPhanDiem_Id: '',
    });
    return (Array.isArray(data) ? data : [])
      .map((r) => {
        const code = String(r.DAOTAO_HOCPHAN_MA ?? '');
        const name = String(r.DAOTAO_HOCPHAN_TEN ?? '');
        return { ID: String(r.ID ?? ''), TEN: code ? `${code} - ${name}` : name };
      })
      .filter((r) => r.ID);
  }

  /**
   * Lấy lịch thi theo học kỳ (LayDSLichThi_KeHoachThi; history = true → LayDSLichThi_KeHoachThi_LichSu
   * như nút "Xem lịch sử" của web). subjectId rỗng = mọi học phần.
   */
  async getExamSchedule(semesterId: string, subjectId = '', history = false): Promise<ExamScheduleResponse> {
    try {
      const userId = await this.getUserId();
      const data = await this.callMh<Partial<ExamScheduleResponse>>(history ? KEY_SCHEDULE_HISTORY : KEY_SCHEDULE, {
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ThoiGianDaoTao_Id: semesterId,
        strDaoTao_HocPhan_Id: subjectId,
      });
      return {
        rsKeHoachThiChung: Array.isArray(data?.rsKeHoachThiChung) ? data!.rsKeHoachThiChung! : [],
        rsLichThiCaNhan: Array.isArray(data?.rsLichThiCaNhan) ? data!.rsLichThiCaNhan! : [],
      };
    } catch (error) {
      console.error('[ExamService] ❌ Error fetching exam schedule:', error);
      throw error;
    }
  }

  /**
   * Web cũ trả mã SV kèm tình trạng dự thi: "BKL220103 - Vắng thi có phép" → tách tình trạng.
   */
  getExamStatus(exam: ExamScheduleItem): string {
    const raw = String(exam.QLSV_NGUOIHOC_MASO ?? '').trim();
    const m = raw.match(/^(.*?)\s+-\s*(.*)$/);
    return m ? m[2].trim() : '';
  }

  /** "Trắc nghiệm+ Tự luận./." → "Trắc nghiệm + Tự luận" (như cleanForm của web) */
  cleanExamForm(v: string | null | undefined): string {
    return String(v ?? '')
      .replace(/(\s*\.\/\.?)+\s*$/, '')
      .replace(/\s*\+\s*/g, ' + ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /**
   * Format thời gian hiển thị
   */
  formatTime(hour: number, minute: number): string {
    const h = Math.floor(hour).toString().padStart(2, '0');
    const m = Math.floor(minute).toString().padStart(2, '0');
    return `${h}:${m}`;
  }

  /**
   * Format thời gian buổi thi
   */
  formatExamTime(exam: ExamScheduleItem): string {
    const startTime = this.formatTime(exam.GIOBATDAU, exam.PHUTBATDAU);
    const endTime = this.formatTime(exam.GIOKETTHUC, exam.PHUTKETTHUC);
    return `${startTime} - ${endTime}`;
  }

  /**
   * Format ngày thi
   */
  formatExamDate(dateString: string): string {
    // Input: "09/04/2026"
    // Output: "09/04/2026"
    return dateString;
  }

  /**
   * Kiểm tra xem ca thi đã qua chưa (tính theo giờ kết thúc ca thi trong ngày, không đánh dấu nhầm lịch hôm nay là đã thi)
   */
  isExamPassed(exam: ExamScheduleItem): boolean {
    const examDate = this.parseExamDate(exam.NGAYHOC);
    if (isNaN(examDate.getTime())) return false;
    const endHour = exam.GIOKETTHUC ?? 23;
    const endMinute = exam.PHUTKETTHUC ?? 59;
    examDate.setHours(endHour, endMinute, 59, 999);
    return examDate < new Date();
  }

  /**
   * Kiểm tra xem thi sắp diễn ra (từ hôm nay đến 7 ngày tới)
   */
  isExamUpcoming(exam: ExamScheduleItem): boolean {
    if (this.isExamPassed(exam)) return false;
    const examDate = this.parseExamDate(exam.NGAYHOC);
    if (isNaN(examDate.getTime())) return false;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysLater = new Date(todayStart);
    sevenDaysLater.setDate(todayStart.getDate() + 7);
    sevenDaysLater.setHours(23, 59, 59, 999);
    return examDate >= todayStart && examDate <= sevenDaysLater;
  }

  /** Số ngày còn lại tới ngày thi (0 = hôm nay, < 0 = đã qua) */
  daysUntilExam(dateString: string): number | null {
    const examDate = this.parseExamDate(dateString);
    if (isNaN(examDate.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((examDate.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  }

  /**
   * Parse ngày thi từ string
   */
  private parseExamDate(dateString: string): Date {
    // Input: "09/04/2026"
    const [day, month, year] = String(dateString || '').split('/').map(Number);
    return new Date(year, month - 1, day);
  }

  /**
   * Sắp xếp lịch thi theo ngày (không mutate mảng gốc)
   */
  sortExamsByDate(exams: ExamScheduleItem[]): ExamScheduleItem[] {
    return [...exams].sort((a, b) => {
      const dateA = this.parseExamDate(a.NGAYHOC);
      const dateB = this.parseExamDate(b.NGAYHOC);
      
      if (dateA.getTime() !== dateB.getTime()) {
        return dateA.getTime() - dateB.getTime();
      }
      
      // Nếu cùng ngày, sắp xếp theo giờ
      const timeA = a.GIOBATDAU * 60 + a.PHUTBATDAU;
      const timeB = b.GIOBATDAU * 60 + b.PHUTBATDAU;
      return timeA - timeB;
    });
  }

  /**
   * Nhóm lịch thi theo ngày
   */
  groupExamsByDate(exams: ExamScheduleItem[]): Record<string, ExamScheduleItem[]> {
    return exams.reduce((groups, exam) => {
      const date = exam.NGAYHOC;
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(exam);
      return groups;
    }, {} as Record<string, ExamScheduleItem[]>);
  }

  /**
   * Lấy học kỳ hiện tại (học kỳ gần nhất)
   */
  getCurrentSemester(semesters: SemesterInfo[]): SemesterInfo | null {
    if (semesters.length === 0) return null;
    
    // Sắp xếp theo thời gian giảm dần và lấy cái đầu tiên
    const sorted = semesters.sort((a, b) => {
      // Parse THOIGIAN format: "2025_2026_2"
      const [yearA1, yearA2, semA] = a.THOIGIAN.split('_').map(Number);
      const [yearB1, yearB2, semB] = b.THOIGIAN.split('_').map(Number);
      
      if (yearA1 !== yearB1) return yearB1 - yearA1;
      if (yearA2 !== yearB2) return yearB2 - yearA2;
      return semB - semA;
    });
    
    return sorted[0];
  }

  /**
   * Format tên học kỳ hiển thị
   */
  formatSemesterName(semester: SemesterInfo): string {
    // Input: "2025_2026_2"
    // Output: "HK2 2025-2026"
    const [year1, year2, sem] = semester.THOIGIAN.split('_');
    return `HK${sem} ${year1}-${year2}`;
  }
}

export const examService = new ExamService();