import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

/**
 * Phúc khảo — theo web IUNEW-SinhVien `src/lib/reexam.ts` (/congsinhvien/hoctap/phuckhao).
 * Controller XLHV_TP_PhucKhao_MH (xulyhocvuapi), package pkg_thi_phach_phuckhao.
 */
const CONTROLLER = 'XLHV_TP_PhucKhao_MH';
const KEY_PERIODS = 'DSA4FSkuKAYoIC8P'; // LayThoiGian
const KEY_EXAMS = 'DSA4BRIVKSgRKTQiCikgLgIgDykgLwPP'; // LayDSThiPhucKhaoCaNhan
const KEY_HISTORY = 'DSA4BRINKCIpEjQRKTQiCikgLgPP'; // LayDSLichSuPhucKhao
const KEY_REGISTER = 'BSAvJgo4ESk0IgopIC4P'; // DangKyPhucKhao
const KEY_CANCEL = 'CTQ4BSAvJgo4ESk0IgopIC4P'; // HuyDangKyPhucKhao
const CHUC_NANG_ID = '3FC6DBD3CF2441FDBD35B08B0E46984E';
const IM = 'AzzSystem';

// Interfaces
export interface ThoiGianItem {
  ID: string;
  THOIGIAN: string;
}

/** Một dòng thi (túi bài) có thể phúc khảo — đúng tên cột LayDSThiPhucKhaoCaNhan */
export interface PhucKhaoItem {
  ID: string;
  QLSV_NGUOIHOC_MASO?: string;
  SOBAODANH?: string;
  DAOTAO_HOCPHAN_MA?: string;
  DAOTAO_HOCPHAN_TEN?: string;
  DIEM_THANHPHANDIEM_TEN?: string;
  HINHTHUCTHI_TEN?: string;
  NGAYTHI?: string;
  CATHI_TEN?: string;
  PHONGTHI_TEN?: string;
  DIEM?: string | number;
  /** Ngày xác nhận hoàn thành điểm thi = ngày mở đăng ký phúc khảo */
  NGAYXACNHANHOANTHANHDIEMTHI?: string;
  NGAYDANGKYPHUCKHAO?: string;
  NGAYHETHANDANGKYPHUCKHAO?: string;
  NGAYHETHANNOPPHIPHUCKHAO?: string;
  PHIPHUCKHAO?: string | number;
  TINHTRANGNOPPHI?: string;
  TINHTRANG_TEN?: string;
  KETQUAPHUCKHAO?: string | number;
  KETQUAPHUCKHAO1?: string | number;
  HUONGDANSUDUNG?: string;
}

export interface LichSuPhucKhaoItem {
  NGAYTHUCHIEN_DD_MM_YYYY?: string;
  HANHDONG?: string;
  DAOTAO_HOCPHAN_TEN?: string;
  DAOTAO_HOCPHAN_MA?: string;
  DIEM_THANHPHANDIEM_TEN?: string;
  HINHTHUCTHI_TEN?: string;
  NGAYTHI?: string;
  CATHI_TEN?: string;
  PHONGTHI_TEN?: string;
}

export interface SaveResult {
  success: boolean;
  message: string;
}

interface Envelope {
  Success?: boolean;
  Message?: string;
  Data?: unknown;
}

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** "24/09/2025 18:57:31" | "02/10/2025" → ms. endOfDay: chỉ có ngày thì tính tới hết ngày */
export function parseVNDate(v: string | undefined, endOfDay = false): number | null {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(v ?? '');
  if (!m) return null;
  const timed = m[4] !== undefined;
  const d = new Date(
    Number(m[3]),
    Number(m[2]) - 1,
    Number(m[1]),
    timed ? Number(m[4]) : endOfDay ? 23 : 0,
    timed ? Number(m[5]) : endOfDay ? 59 : 0,
    timed ? Number(m[6] ?? 0) : endOfDay ? 59 : 0,
  );
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export type PhucKhaoPhase = 'result' | 'registered' | 'expired' | 'open' | 'upcoming' | 'unknown';

/** Trạng thái hiển thị như web (đăng ký/hủy vẫn do hệ thống trường kiểm tra) */
export function phaseOf(r: PhucKhaoItem, now = Date.now()): PhucKhaoPhase {
  if (str(r.KETQUAPHUCKHAO).trim()) return 'result';
  if (r.NGAYDANGKYPHUCKHAO) return 'registered';
  const open = parseVNDate(r.NGAYXACNHANHOANTHANHDIEMTHI);
  const end = parseVNDate(r.NGAYHETHANDANGKYPHUCKHAO, true);
  if (end !== null && now > end) return 'expired';
  if (open === null) return end === null ? 'unknown' : 'upcoming';
  if (now < open) return 'upcoming';
  return 'open';
}

/** Còn được đăng ký: chưa đăng ký, chưa hết hạn, chưa có kết quả (giống registerAllowed của web) */
export function canRegister(r: PhucKhaoItem, now = Date.now()): boolean {
  const phase = phaseOf(r, now);
  return !r.NGAYDANGKYPHUCKHAO && phase !== 'expired' && phase !== 'result';
}

/** Được hủy: đã đăng ký và chưa nộp phí (giống web) */
export function canCancel(r: PhucKhaoItem): boolean {
  return Boolean(r.NGAYDANGKYPHUCKHAO) && !r.TINHTRANGNOPPHI;
}

class AppealService {
  private async getAuthToken(): Promise<string> {
    const token = await AsyncStorage.getItem('access_token');
    if (!token) {
      throw new Error('No authentication token found');
    }
    return token;
  }

  private async getUserId(): Promise<string> {
    try {
      const userDataStr = await AsyncStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        if (userData.sub) {
          const userId = userData.sub.split(';')[0];
          return userId;
        }
      }

      const token = await AsyncStorage.getItem('access_token');
      if (token && token.includes('.')) {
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
          const uid = payload.unique_name || payload.sub || payload.userId;
          if (uid) {
            const userId = String(uid).split(';')[0];
            return userId;
          }
        }
      }

      throw new Error('No user ID found');
    } catch (error) {
      console.error('[AppealService] Error getting user ID:', error);
      throw error;
    }
  }

  /** Gọi 1 hàm _MH: trả envelope, Data.B (nếu có) đã giải mã */
  private async callMH(key: string, payload: Record<string, unknown>): Promise<Envelope> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const requestBody = {
      iM: IM,
      strNguoiThucHien_Id: userId,
      strChucNang_Id: CHUC_NANG_ID,
      ...payload,
    };
    const response = await fetch(`${API_HOSTS.xuLyHocVu}/${CONTROLLER}/${key}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const temp = (await response.json()) as Envelope;
    const data = temp.Data as { B?: unknown } | null | undefined;
    if (data && typeof data === 'object' && typeof data.B === 'string') {
      const decrypted = AD(data.B, IM);
      if (!decrypted) throw new Error('Không thể giải mã dữ liệu');
      temp.Data = JSON.parse(decrypted);
    }
    return temp;
  }

  private toList<T>(data: unknown): T[] {
    if (Array.isArray(data)) return data as T[];
    const inner = (data as { Data?: unknown } | null)?.Data;
    return Array.isArray(inner) ? (inner as T[]) : [];
  }

  // Lấy danh sách thời gian (học kỳ) — pkg_thi_phach_phuckhao.LayThoiGian
  async getThoiGianList(): Promise<ThoiGianItem[]> {
    try {
      const userId = await this.getUserId();
      const temp = await this.callMH(KEY_PERIODS, {
        func: 'pkg_thi_phach_phuckhao.LayThoiGian',
        strQLSV_NguoiHoc_Id: userId,
      });
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách thời gian');
      }
      return this.toList<ThoiGianItem>(temp.Data).filter((p) => p && p.ID);
    } catch (error) {
      console.error('[AppealService] Error fetching thoi gian:', error);
      throw error;
    }
  }

  // Lấy danh sách phúc khảo cá nhân — pkg_thi_phach_phuckhao.LayDSThiPhucKhaoCaNhan
  async getPhucKhaoList(thoiGianId: string | null = null): Promise<PhucKhaoItem[]> {
    try {
      const userId = await this.getUserId();
      const temp = await this.callMH(KEY_EXAMS, {
        func: 'pkg_thi_phach_phuckhao.LayDSThiPhucKhaoCaNhan',
        strDaoTao_ThoiGianDaoTao_Id: thoiGianId ?? '',
        strQLSV_NguoiHoc_Id: userId,
      });
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách phúc khảo');
      }
      return this.toList<PhucKhaoItem>(temp.Data);
    } catch (error) {
      console.error('[AppealService] Error fetching phuc khao:', error);
      throw error;
    }
  }

  /** Dòng thi phải nằm trong DS phúc khảo của chính người học ở học kỳ đã chọn (như web) */
  private async isOwnExam(thoiGianId: string, examId: string): Promise<boolean> {
    const rows = await this.getPhucKhaoList(thoiGianId);
    return rows.some((r) => r.ID === examId);
  }

  // Lịch sử đăng ký/hủy phúc khảo theo túi bài — pkg_thi_phach_phuckhao.LayDSLichSuPhucKhao
  async getLichSu(examId: string, thoiGianId: string): Promise<LichSuPhucKhaoItem[]> {
    if (!examId) return [];
    if (!(await this.isOwnExam(thoiGianId, examId))) return [];
    const temp = await this.callMH(KEY_HISTORY, {
      strThi_DanhSachThi_TuiBai_Id: examId,
    });
    if (!temp.Success) {
      throw new Error(temp.Message || 'Không tải được lịch sử đăng ký phúc khảo.');
    }
    const d = temp.Data as { rsKetQuaDangKy?: unknown } | null;
    return Array.isArray(d?.rsKetQuaDangKy) ? (d!.rsKetQuaDangKy as LichSuPhucKhaoItem[]) : [];
  }

  // Đăng ký phúc khảo — pkg_thi_phach_phuckhao.DangKyPhucKhao (GHI)
  async dangKy(examId: string, lyDo: string, thoiGianId: string): Promise<SaveResult> {
    return this.save('register', examId, lyDo, thoiGianId);
  }

  // Hủy đăng ký phúc khảo — pkg_thi_phach_phuckhao.HuyDangKyPhucKhao (GHI)
  async huyDangKy(examId: string, lyDo: string, thoiGianId: string): Promise<SaveResult> {
    return this.save('cancel', examId, lyDo, thoiGianId);
  }

  private async save(
    action: 'register' | 'cancel',
    examId: string,
    lyDo: string,
    thoiGianId: string,
  ): Promise<SaveResult> {
    const isCancel = action === 'cancel';
    const fail = isCancel ? 'Hủy thất bại. Vui lòng thử lại.' : 'Đăng ký thất bại. Vui lòng thử lại.';
    try {
      if (!examId) return { success: false, message: 'Thiếu tham số' };
      if (!(await this.isOwnExam(thoiGianId, examId))) {
        return { success: false, message: 'Không tìm thấy dữ liệu của bạn' };
      }
      const userId = await this.getUserId();
      const temp = isCancel
        ? await this.callMH(KEY_CANCEL, {
            strThi_DanhSachThi_TuiBai_Id: examId,
            strNguoiHuyDangKy_Id: userId,
            strLyDoHuyDangKy: lyDo,
          })
        : await this.callMH(KEY_REGISTER, {
            strThi_DanhSachThi_TuiBai_Id: examId,
            strNguoiDangKy_Id: userId,
            strLyDoDangKy: lyDo,
          });
      if (!temp.Success) return { success: false, message: str(temp.Message) || fail };
      return {
        success: true,
        message: isCancel ? 'Hủy đăng ký thành công' : 'Đăng ký phúc khảo thành công',
      };
    } catch (error) {
      console.error('[AppealService] Error saving phuc khao:', error);
      return { success: false, message: fail };
    }
  }
}

export default new AppealService();
