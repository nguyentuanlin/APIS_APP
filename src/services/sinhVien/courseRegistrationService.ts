import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

// Đăng ký / hủy đăng ký học (đồng bộ cổng SV mới IUNEW-SinhVien, tên hàm mới 02/12/2026)
const DKH_ACTION_DANGKY = 'DKH_DangKyMH/A28OymBAKYlGuRNpI0Dru4WP';
const DKH_ACTION_HUY = 'DKH_DangKyMH/NAqAfAhhJ8TKh796Kk4zSL9P';
const DKH_STRVAL_KEY = 'chaolong';
// Đổi lịch (legacy save_DoiLich) — tên hàm không đổi ở cổng SV mới
const DKH_ACTION_DOILICH = 'DKH_DangKyMH/ThucHienDoiLichDangKyHoc';
// Mã chức năng Đăng ký học mà các hàm đọc của app đang dùng
const CHUCNANG_DKH = '6D01F8288B3146BAA9864693699E6CD0';

function str(v: unknown): string {
  return v === null || v === undefined ? '' : String(v);
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** legacy pick(a, b): a nếu khác null/'' ngược lại b */
function pick(a: unknown, b: unknown): string {
  return a !== null && a !== undefined && a !== '' ? String(a) : str(b);
}

/** legacy ghepGioPhut: '7','0' → '07:00'; cả hai rỗng → '' */
function ghepGioPhut(gio: string, phut: string): string {
  const pad = (x: string) => (x === '' ? '' : x.length < 2 ? `0${x}` : x);
  const g = pad(gio);
  const p = pad(phut);
  if (g === '' && p === '') return '';
  return `${g || '00'}:${p || '00'}`;
}

/** Khóa kiểm tra dữ liệu ngẫu nhiên 32 ký tự hex (web dùng crypto.randomUUID bỏ dấu '-') */
function randomKey(): string {
  let out = '';
  for (let i = 0; i < 32; i++) out += Math.floor(Math.random() * 16).toString(16);
  return out;
}

// Interfaces
export interface RegistrationPlan {
  ID: string;
  TEN: string;
  NGAYBATDAU: string;
  NGAYKETTHUC: string;
  TRANGTHAI: number;
  MOTA?: string;
  MAKEHOACH?: string;
  /** Giờ:phút bắt đầu / kết thúc trong ngày đầu / ngày cuối (rỗng nếu không khai) */
  GIOBATDAU?: string;
  GIOKETTHUC?: string;
  /** THONGTINTHOIGIANRUTHP — thời gian chỉ rút học phần */
  THONGTINRUTHP?: string;
  SOTINCHIDADANGKY?: string;
  SOTINCHITOIDA?: string;
  SOTINCHITOITHIEU?: string;
}

/** Chương trình đào tạo của người học (bước 1 trên web) */
export interface RegProgram {
  ID: string;
  TEN: string;
}

export interface Course {
  ID: string;
  DAOTAO_HOCPHAN_ID: string;
  DAOTAO_HOCPHAN_MA: string;
  DAOTAO_HOCPHAN_TEN: string;
  DAOTAO_HOCPHAN_SOTINCHI: number;
  DADANGKY: number;
}

export interface CourseClass {
  ID: string;
  MALOP: string;
  TENLOP: string;
  GIANGVIEN: string;
  NGAYBATDAU: string;
  NGAYKETTHUC: string;
  THUHOC: string;
  SOLUONGDUKIENHOC: number;
  SOTHUCTEDANGKYHOC: number;
  PHIPHAINOP: number;
  PHIDUOCMIEN: number;
  PHISAUKHITRUMIEN: number;
  THUOCTINHLOP_MA: string;
  THUOCTINHLOP_TEN: string;
  LOPHOCPHANCHINH: number;
  DAOTAO_CHUONGTRINH_ID?: string;
  DANGKY_KEHOACHDANGKY_ID?: string;
  DAOTAO_HOCPHAN_ID?: string;
  MANHOMLOP?: string;
  DAOTAO_TOCHUCCHUONGTRINH_ID?: string;
  THUOCTINHLOP_ID?: string;
  /** Số lớp thuộc cùng nhóm (lớp chính + lớp TH/TL đi kèm) */
  SOLOPTHUOCCUNGNHOM?: number;
}

/** Dòng kết quả đăng ký lớp học phần (PKG_DANGKYHOC_CHUNG6.LayKetQuaDangKyLopHocPhan) */
export interface RegisteredClass {
  ID: string;
  DANGKY_LOPHOCPHAN_ID: string;
  DANGKY_LOPHOCPHAN_TEN: string;
  DANGKY_LOPHOCPHAN_MA?: string;
  DAOTAO_HOCPHAN_ID: string;
  DAOTAO_HOCPHAN_TEN: string;
  DAOTAO_TOCHUCCHUONGTRINH_ID?: string;
  DANGKY_KEHOACHDANGKY_ID?: string;
  THUHOC_TIETHOC?: string;
  MANHOMLOP?: string | null;
  PHISAUKHITRUMIEN?: number | string;
  SOTINCHIDADANGKY?: number | string;
  GIANGVIEN?: string;
  THUOCTINHLOP_ID?: string | null;
  THUOCTINHLOP_TEN?: string;
  LOPHOCPHANCHINH?: number | null;
  SOLUONGDUKIENHOC?: number | string;
  SOTHUCTEDANGKYHOC?: number | string;
  NGAYBATDAU?: string;
  NGAYKETTHUC?: string;
  THUHOC?: string;
}

/** Thuộc tính lớp cần chọn thêm trong nhóm (TH / TL …) */
export interface ClassAttribute {
  ID: string;
  TEN: string;
}

export interface GroupClasses {
  attributes: ClassAttribute[];
  classes: CourseClass[];
}

export interface RegFinanceItem {
  SOTIEN: number | string;
  NOIDUNG: string;
  DAOTAO_THOIGIANDAOTAO: string;
}

export interface RegFinanceExtra {
  DANGKY_LOPHOCPHAN_TEN: string;
  DAOTAO_HOCPHAN_TEN: string;
  DAOTAO_HOCPHAN_MA: string;
  TAICHINH_CACKHOANTHU_TEN: string;
  SOTINCHI: number | string;
  KIEUHOC_TEN: string;
  SOTIEN: number | string;
  PHAMTRAMMIEN: number | string;
  SOTIENDUOCMIEN: number | string;
  SOTIENPHAINOP: number | string;
  DACHUYENKETOAN: boolean;
}

/** Tình trạng tài chính trong đợt đăng ký (pkg_taichinh_thongtin.LayDSTinhTrangTaiChinhDKH) */
export interface RegFinance {
  /** Số dư tài khoản hiện tại (trường Id của phản hồi) */
  balance: number | string;
  /** Tổng phát sinh thêm trong đợt */
  extraSum: number;
  debts: RegFinanceItem[];
  surpluses: RegFinanceItem[];
  extras: RegFinanceExtra[];
}

export interface StudyDay {
  THUHOC: number;
}

export interface Instructor {
  ID: string;
  MASO: string;
  HODEM: string;
  TEN: string;
  ANH?: string;
}

export interface RegistrationResponse {
  Success: boolean;
  Message: string;
  Data?: any;
}

class CourseRegistrationService {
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
          if (payload.sub) {
            const userId = payload.sub.split(';')[0];
            return userId;
          }
        }
      }
      
      throw new Error('No user ID found');
    } catch (error) {
      console.error('[CourseRegistrationService] Error getting user ID:', error);
      throw error;
    }
  }

  // Lấy chương trình đào tạo của sinh viên (động, dùng cho các API yêu cầu chuongTrinhId)
  private async getChuongTrinhId(): Promise<string> {
    try {
      const cached = await AsyncStorage.getItem('cached_student_info');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.data?.DAOTAO_TOCHUCCHUONGTRINH_ID) {
          return parsed.data.DAOTAO_TOCHUCCHUONGTRINH_ID;
        }
      }
      const { scheduleService } = await import('./scheduleService');
      const info = await scheduleService.getStudentInfo();
      return info?.DAOTAO_TOCHUCCHUONGTRINH_ID || '';
    } catch {
      return '';
    }
  }

  /**
   * Gọi API _MH mã hóa (giống callAzzApi của cổng SV mới). Data.B được giải mã bằng iM.
   * Trả nguyên phong bì {Success, Message, Data, Id} — KHÔNG ném lỗi khi Success=false.
   */
  private async callMH<T>(
    host: string,
    action: string,
    payload: Record<string, unknown>,
  ): Promise<{ Success: boolean; Message: string; Data: T | null; Id?: unknown }> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const iM = 'AzzSystem';
    const body = {
      iM,
      strNguoiThucHien_Id: userId,
      strChucNang_Id: CHUCNANG_DKH,
      ...payload,
    };
    const key = action.substring(action.indexOf('/') + 1);
    const response = await fetch(`${host}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
    if (!response.ok) {
      return { Success: false, Message: `Không kết nối được hệ thống đăng ký học (HTTP ${response.status})`, Data: null };
    }
    const j = await response.json().catch(() => null);
    if (!j) return { Success: false, Message: 'Không kết nối được hệ thống đăng ký học', Data: null };
    let data: unknown = j.Data ?? null;
    if (data && typeof data === 'object' && typeof (data as { B?: unknown }).B === 'string') {
      const dec = AD((data as { B: string }).B, iM);
      data = dec ? JSON.parse(dec) : null;
    }
    const msg = typeof j.Message === 'string' ? j.Message : j.Message == null ? '' : JSON.stringify(j.Message);
    return { Success: Boolean(j.Success), Message: msg, Data: data as T | null, Id: j.Id };
  }

  private failMessage(r: { Message: string }, fallback: string): string {
    return (r.Message || '').trim() || fallback;
  }

  /** Bước 1 web: danh sách chương trình đào tạo (PKG_DANGKYHOC_CHUNG1.LayDSChuongTrinh) */
  async getPrograms(): Promise<RegProgram[]> {
    const userId = await this.getUserId();
    const r = await this.callMH<Array<Record<string, unknown>>>(
      API_HOSTS.quanLyTuyenSinh,
      'TS_DKH_CHUNG1_MH/DSA4BRICKTQuLyYVMygvKQPP',
      { func: 'PKG_DANGKYHOC_CHUNG1.LayDSChuongTrinh', strQLSV_NguoiHoc_Id: userId },
    );
    if (!r.Success) throw new Error(this.failMessage(r, 'Không tải được chương trình đào tạo'));
    const rows = Array.isArray(r.Data) ? r.Data : [];
    return rows
      .map((p) => ({ ID: str(p.DAOTAO_TOCHUCCHUONGTRINH_ID), TEN: str(p.DAOTAO_TOCHUCCHUONGTRINH_TEN) }))
      .filter((p) => p.ID);
  }

  // Lấy danh sách kế hoạch đăng ký học
  async getRegistrationPlans(programId?: string): Promise<RegistrationPlan[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const chuongTrinhId = programId || (await this.getChuongTrinhId());

      if (!chuongTrinhId) {
        throw new Error('Không xác định được chương trình đào tạo của sinh viên');
      }

      const encryptionKey = 'DSA4BRIKJAkuICIpBSAvJgo4CS4i';
      const requestBody = {
        func: 'pkg_dangkyhoc_chung2.LayDSKeHoachDangKyHoc',
        iM: 'AzzSystem',
        strDaoTao_ChuongTrinh_Id: chuongTrinhId,
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
      };

      const response = await fetch(`${API_HOSTS.nhanSu}/NS_DKH_CHUNG2_MH/${encryptionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey),
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách kế hoạch đăng ký');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      if (!decryptedData) return [];

      const apiData = JSON.parse(decryptedData);
      const rawList = Array.isArray(apiData) ? apiData : apiData.Data || [];

      return rawList.map((e: any) => ({
        ID: e.ID,
        TEN: e.TENKEHOACH || e.MAKEHOACH || e.TEN || '',
        NGAYBATDAU: e.NGAYBATDAU || '',
        NGAYKETTHUC: e.NGAYKETTHUC || '',
        TRANGTHAI: e.TRANGTHAI ?? 1,
        MOTA: e.MAKEHOACH ? `${e.MAKEHOACH} - ${e.TENKEHOACH || ''}` : e.MOTA || '',
        MAKEHOACH: str(e.MAKEHOACH),
        GIOBATDAU: ghepGioPhut(pick(e.GIODANGKYTRONGNGAYDAU, e.NGAYBATDAU_GIO), pick(e.PHUTDANGKYTRONGNGAYDAU, e.NGAYBATDAU_PHUT)),
        GIOKETTHUC: ghepGioPhut(pick(e.GIOKETTHUCTRONGNGAYCUOI, e.NGAYKETTHUC_GIO), pick(e.PHUTKETTHUCTRONGNGAYCUOI, e.NGAYKETTHUC_PHUT)),
        THONGTINRUTHP: str(e.THONGTINTHOIGIANRUTHP),
        SOTINCHIDADANGKY: str(e.SOTINCHIDADANGKY),
        SOTINCHITOIDA: str(e.SOTINCHITOIDACHUONGTRINH),
        SOTINCHITOITHIEU: str(e.SOTINCHITOITHIEUCHUONGTRINH),
      }));
    } catch (error) {
      console.error('[CourseRegistrationService] Error fetching registration plans:', error);
      throw error;
    }
  }

  // Lấy danh sách học phần đang tổ chức
  async getAvailableCourses(planId: string, programId?: string): Promise<Course[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_dangkyhoc_chung3.LayDSHocPhanDangToChuc',
        iM: 'AzzSystem',
        strDangKy_KeHoachDangKy_Id: planId,
        strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '6D01F8288B3146BAA9864693699E6CD0',
      };

      const encryptionKey = 'DSA4BRIJLiIRKSAvBSAvJhUuAik0IgPP';
      
      const response = await fetch(`${API_HOSTS.xuLyHocVu}/XLHV_DKH_CHUNG3_MH/${encryptionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey)
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách học phần');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      const apiData = JSON.parse(decryptedData);
      
      return Array.isArray(apiData) ? apiData : (apiData.Data || []);
    } catch (error) {
      console.error('[CourseRegistrationService] Error fetching courses:', error);
      throw error;
    }
  }

  // Lấy danh sách lớp học phần
  async getCourseClasses(planId: string, courseId: string, programId?: string): Promise<CourseClass[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_dangkyhoc_chung4.LayDSLopHocPhanDangToChuc',
        iM: 'AzzSystem',
        strDangKy_KeHoachDangKy_Id: planId,
        strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
        strDaoTao_HocPhan_Id: courseId,
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '6D01F8288B3146BAA9864693699E6CD0',
        strThuHoc: '',
        strNhanSu_HoSoNhanSu_v2_Id: '',
        strMaNhomLop: '',
        strThuocTinhLop_Id: '',
        dChiLayCacLopKhongTrung: 0,
        dLaLopHocPhanChinh: 1,
      };

      const encryptionKey = 'DSA4BRINLjEJLiIRKSAvBSAvJhUuAik0IgPP';
      
      const response = await fetch(`${API_HOSTS.totNghiep}/TN_DKH_CHUNG4_MH/${encryptionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey)
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách lớp học');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      const apiData = JSON.parse(decryptedData);
      
      return Array.isArray(apiData.rs) ? apiData.rs : [];
    } catch (error) {
      console.error('[CourseRegistrationService] Error fetching course classes:', error);
      throw error;
    }
  }

  // Lấy thứ học theo học phần
  async getStudyDays(planId: string, courseId: string, programId?: string): Promise<StudyDay[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'PKG_DANGKYHOC_CHUNG6.LayThuHocTheoHocPhan',
        iM: 'AzzSystem',
        strDangKy_KeHoachDangKy_Id: planId,
        strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
        strDaoTao_HocPhan_Id: courseId,
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '6D01F8288B3146BAA9864693699E6CD0',
      };

      const encryptionKey = 'DSA4FSk0CS4iFSkkLgkuIhEpIC8P';
      
      const response = await fetch(`${API_HOSTS.xuLyHocVu}/XLHV_DKH_CHUNG6_MH/${encryptionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey)
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy thứ học');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      const apiData = JSON.parse(decryptedData);
      
      return Array.isArray(apiData) ? apiData : (apiData.Data || []);
    } catch (error) {
      console.error('[CourseRegistrationService] Error fetching study days:', error);
      throw error;
    }
  }

  // Lấy danh sách giảng viên theo học phần
  async getInstructors(planId: string, courseId: string): Promise<Instructor[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'PKG_DANGKYHOC_CHUNG6.LayGiangVienTheoHocPhan',
        iM: 'AzzSystem',
        strDangKy_KeHoachDangKy_Id: planId,
        strDaoTao_ChuongTrinh_Id: await this.getChuongTrinhId(),
        strDaoTao_HocPhan_Id: courseId,
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '6D01F8288B3146BAA9864693699E6CD0',
      };

      const encryptionKey = 'DSA4BiggLyYXKCQvFSkkLgkuIhEpIC8P';
      
      const response = await fetch(`${API_HOSTS.xuLyHocVu}/XLHV_DKH_CHUNG6_MH/${encryptionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey)
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách giảng viên');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      const apiData = JSON.parse(decryptedData);
      
      return Array.isArray(apiData) ? apiData : (apiData.Data || []);
    } catch (error) {
      console.error('[CourseRegistrationService] Error fetching instructors:', error);
      throw error;
    }
  }

  // Đăng ký học phần
  /**
   * Lưu đăng ký / hủy đăng ký — giống cổng SV mới (IUNEW-SinhVien src/lib/registration.ts):
   * POST dangkyhocapi DKH_DangKyMH/<tên mới>, form `strVal` = AE(JSON, "chaolong") + strChucNang_Id,
   * strNguoiThucHien_Id ngoài strVal. Tên hàm cũ DangKyHocTrucTiep / ThucHienHuyDangKyHoc đã bị
   * đổi (tên cũ bị lộ, máy chủ có thể chặn), không dùng nữa.
   */
  private async saveDangKy(action: string, payload: Record<string, unknown>): Promise<RegistrationResponse> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const full = { strNguoiThucHien_Id: userId, strChucNang_Id: '', action, ...payload };
    const form =
      'strVal=' + encodeURIComponent(AE(JSON.stringify(full), DKH_STRVAL_KEY)) +
      '&strChucNang_Id=' +
      '&strNguoiThucHien_Id=' + encodeURIComponent(userId);
    const response = await fetch(`${API_HOSTS.dangKyHoc}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Authorization: `Bearer ${token}`,
      },
      body: form,
    });
    if (!response.ok) {
      return { Success: false, Message: `Không kết nối được hệ thống đăng ký học (HTTP ${response.status})` };
    }
    const j = await response.json().catch(() => null);
    if (!j) return { Success: false, Message: 'Không kết nối được hệ thống đăng ký học' };
    const msg = typeof j.Message === 'string' || j.Message == null ? String(j.Message ?? '') : JSON.stringify(j.Message);
    return { Success: Boolean(j.Success), Message: msg, Data: j.Id ?? null };
  }

  /**
   * Đăng ký lớp học phần. classIds[0] = lớp chính, các id sau = lớp nhóm (TH/TL…) đi kèm.
   * Chương trình / kế hoạch / học phần lấy từ dòng lớp nếu có (như web dùng dòng lớp chính).
   */
  async registerCourse(
    planId: string,
    courseId: string,
    classId: string | string[],
    lop?: Partial<{ DAOTAO_CHUONGTRINH_ID: string; DANGKY_KEHOACHDANGKY_ID: string; DAOTAO_HOCPHAN_ID: string }>,
  ): Promise<RegistrationResponse> {
    try {
      const ids = [...new Set((Array.isArray(classId) ? classId : [classId]).map((x) => String(x || '').trim()).filter(Boolean))];
      if (!courseId || ids.length === 0) return { Success: false, Message: 'Thiếu tham số' };
      const userId = await this.getUserId();
      const chuongTrinhId = lop?.DAOTAO_CHUONGTRINH_ID || (await this.getChuongTrinhId());
      const r = await this.saveDangKy(DKH_ACTION_DANGKY, {
        strThuocTinhLop_Id: '',
        strMaNhomLop: '',
        dLaLopHocPhanChinh: 1,
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: chuongTrinhId,
        strDangKy_KeHoachDangKy_Id: lop?.DANGKY_KEHOACHDANGKY_ID || planId,
        strDaoTao_HocPhan_Id: lop?.DAOTAO_HOCPHAN_ID || courseId,
        strDangKy_LopHocPhan_Ids: ids.join(','),
      });
      if (r.Success && !r.Message) r.Message = 'Đăng ký học phần thành công';
      return r;
    } catch (error) {
      console.error('[CourseRegistrationService] Error registering course:', error);
      return {
        Success: false,
        Message: error instanceof Error ? error.message : 'Lỗi khi đăng ký học phần'
      };
    }
  }

  /**
   * Hủy đăng ký. dangKyLopHocPhanIds = DANGKY_LOPHOCPHAN_ID của dòng kết quả đăng ký; lớp thuộc nhóm
   * (MANHOMLOP) thì truyền đủ các lớp cùng nhóm (như web hủy cả nhóm).
   */
  async unregisterCourse(
    planId: string,
    courseId: string,
    dangKyLopHocPhanIds: string | string[],
    chuongTrinhId?: string,
  ): Promise<RegistrationResponse> {
    try {
      const ids = (Array.isArray(dangKyLopHocPhanIds) ? dangKyLopHocPhanIds : [dangKyLopHocPhanIds]).filter(Boolean);
      if (!courseId || ids.length === 0) return { Success: false, Message: 'Thiếu tham số' };
      const userId = await this.getUserId();
      const r = await this.saveDangKy(DKH_ACTION_HUY, {
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: chuongTrinhId || (await this.getChuongTrinhId()),
        strDangKy_KeHoachDangKy_Id: planId,
        strDaoTao_HocPhan_Id: courseId,
        strDangKy_LopHocPhan_Ids: ids.join(','),
      });
      if (r.Success && !r.Message) r.Message = 'Hủy đăng ký học phần thành công';
      return r;
    } catch (error) {
      console.error('[CourseRegistrationService] Error unregistering course:', error);
      return {
        Success: false,
        Message: error instanceof Error ? error.message : 'Lỗi khi hủy đăng ký học phần'
      };
    }
  }

  /**
   * Lịch tuần theo lớp học phần (PKG_DANGKYHOC_CHUNG7.LayLichTuanTheoLopHocPhan).
   * Lỗi thì ném lỗi để màn hình báo — không hiện dữ liệu giả.
   */
  async getClassSchedule(classId: string): Promise<any[]> {
    const userId = await this.getUserId();
    const r = await this.callMH<any[]>(
      API_HOSTS.quanLyTuyenSinh,
      'TS_DKH_CHUNG7_MH/DSA4DSgiKRU0IC8VKSQuDS4xCS4iESkgLwPP',
      {
        func: 'PKG_DANGKYHOC_CHUNG7.LayLichTuanTheoLopHocPhan',
        strDangKy_LopHocPhan_Id: classId,
        strQLSV_NguoiHoc_Id: userId,
        strKhoaKiemTraDuLieu: randomKey(),
      },
    );
    if (!r.Success) throw new Error(this.failMessage(r, 'Không tải được lịch học'));
    return Array.isArray(r.Data) ? r.Data : [];
  }

  // ====== Kết quả đăng ký / hủy / đổi lịch / nhóm lớp / tài chính (cổng SV mới src/lib/registration.ts) ======

  /** Kết quả đăng ký lớp học phần của kế hoạch (PKG_DANGKYHOC_CHUNG6.LayKetQuaDangKyLopHocPhan) */
  async getRegisteredClasses(planId: string, programId?: string): Promise<RegisteredClass[]> {
    const userId = await this.getUserId();
    const r = await this.callMH<RegisteredClass[]>(
      API_HOSTS.xuLyHocVu,
      'XLHV_DKH_CHUNG6_MH/DSA4CiQ1EDQgBSAvJgo4DS4xCS4iESkgLwPP',
      {
        func: 'PKG_DANGKYHOC_CHUNG6.LayKetQuaDangKyLopHocPhan',
        strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
        strDangKy_KeHoachDangKy_Id: planId,
        strQLSV_NguoiHoc_Id: userId,
      },
    );
    if (!r.Success) {
      throw new Error(this.failMessage(r, 'Không kết nối được hệ thống đăng ký học. Vui lòng thử lại.'));
    }
    return Array.isArray(r.Data) ? r.Data : [];
  }

  /**
   * Lớp nhóm (TH/TL…) đi kèm lớp chính có MANHOMLOP — legacy getList_NhomLopHocPhan:
   *  - attributes = rsThuocTinhLopHocPhan lọc LOPHOCPHANCHINH !== 1 && MANHOMLOP === groupCode
   *  - classes    = rs bỏ các lớp LOPHOCPHANCHINH === 1
   */
  async getGroupClasses(planId: string, courseId: string, groupCode: string, programId?: string): Promise<GroupClasses> {
    if (!courseId || !groupCode) return { attributes: [], classes: [] };
    const userId = await this.getUserId();
    const r = await this.callMH<{
      rs?: CourseClass[];
      rsThuocTinhLopHocPhan?: Array<{ THUOCTINHLOP_ID?: string; THUOCTINHLOP_TEN?: string; LOPHOCPHANCHINH?: unknown; MANHOMLOP?: string | null }>;
    }>(API_HOSTS.dangKyHoc, 'DKH_Chung_MH/DSA4BRINLjEJLiIRKSAvBSAvJhUuAik0IgPP', {
      func: 'pkg_dangkyhoc_chung.LayDSLopHocPhanDangToChuc',
      strThuocTinhLop_Id: '',
      strMaNhomLop: groupCode,
      dLaLopHocPhanChinh: -1,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
      strDangKy_KeHoachDangKy_Id: planId,
      strDaoTao_HocPhan_Id: courseId,
    });
    if (!r.Success) throw new Error(this.failMessage(r, 'Không tải được danh sách nhóm lớp'));
    const d = r.Data && typeof r.Data === 'object' ? r.Data : {};
    const attrs = Array.isArray(d.rsThuocTinhLopHocPhan) ? d.rsThuocTinhLopHocPhan : [];
    const rows = Array.isArray(d.rs) ? d.rs : [];
    return {
      attributes: attrs
        .filter((a) => num(a.LOPHOCPHANCHINH) !== 1 && str(a.MANHOMLOP) === groupCode)
        .map((a) => ({ ID: str(a.THUOCTINHLOP_ID), TEN: str(a.THUOCTINHLOP_TEN) })),
      classes: rows.filter((c) => num(c.LOPHOCPHANCHINH) !== 1),
    };
  }

  /** Các lớp được phép đổi sang (legacy genList_DoiLich: bỏ lớp hiện tại + lớp chính thuộc nhóm) */
  private async changeOptionsFor(row: RegisteredClass): Promise<CourseClass[]> {
    const userId = await this.getUserId();
    const r = await this.callMH<{ rs?: CourseClass[] }>(
      API_HOSTS.quanLyTuyenSinh,
      'TS_DKH_CHUNG7_MH/DSA4BRINLjEJLiIRKSAvBSAvJhUuAik0IgPP',
      {
        func: 'PKG_DANGKYHOC_CHUNG7.LayDSLopHocPhanDangToChuc',
        strThuocTinhLop_Id: row.THUOCTINHLOP_ID ?? null,
        strMaNhomLop: row.MANHOMLOP ?? null,
        dLaLopHocPhanChinh: row.LOPHOCPHANCHINH === null || row.LOPHOCPHANCHINH === undefined ? -1 : row.LOPHOCPHANCHINH,
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: row.DAOTAO_TOCHUCCHUONGTRINH_ID,
        strDangKy_KeHoachDangKy_Id: row.DANGKY_KEHOACHDANGKY_ID,
        strDaoTao_HocPhan_Id: row.DAOTAO_HOCPHAN_ID,
      },
    );
    if (!r.Success) throw new Error(this.failMessage(r, 'Không tải được danh sách lớp'));
    const rs = r.Data && Array.isArray(r.Data.rs) ? r.Data.rs : [];
    return rs.filter(
      (c) =>
        str(c.ID) !== str(row.DANGKY_LOPHOCPHAN_ID) &&
        !(num(c.SOLOPTHUOCCUNGNHOM) > 1 && num(c.LOPHOCPHANCHINH) === 1),
    );
  }

  /** Danh sách lớp để đổi lịch cho dòng đã đăng ký `registeredId` (= ID dòng kết quả đăng ký) */
  async getChangeOptions(planId: string, registeredId: string, programId?: string): Promise<CourseClass[]> {
    const rows = await this.getRegisteredClasses(planId, programId);
    const row = rows.find((x) => str(x.ID) === registeredId);
    if (!row) throw new Error('Không tìm thấy lớp đã đăng ký');
    return this.changeOptionsFor(row);
  }

  /**
   * Hủy đăng ký theo ID dòng kết quả đăng ký (legacy delete_KeHoachDangKy). Lớp thuộc nhóm
   * (MANHOMLOP) → hủy toàn bộ các lớp cùng nhóm. Danh sách được tải lại trước khi hủy.
   */
  async cancelRegistered(planId: string, registeredId: string, programId?: string): Promise<RegistrationResponse> {
    try {
      if (!registeredId) return { Success: false, Message: 'Thiếu tham số' };
      const rows = await this.getRegisteredClasses(planId, programId);
      const temp = rows.find((x) => str(x.ID) === registeredId);
      if (!temp) return { Success: false, Message: 'Không tìm thấy lớp đã đăng ký' };
      const ids = temp.MANHOMLOP
        ? rows.filter((e) => e.MANHOMLOP === temp.MANHOMLOP).map((e) => str(e.DANGKY_LOPHOCPHAN_ID))
        : [str(temp.DANGKY_LOPHOCPHAN_ID)];
      return this.unregisterCourse(
        temp.DANGKY_KEHOACHDANGKY_ID || planId,
        temp.DAOTAO_HOCPHAN_ID,
        ids,
        temp.DAOTAO_TOCHUCCHUONGTRINH_ID || programId,
      );
    } catch (error) {
      return { Success: false, Message: error instanceof Error ? error.message : 'Lỗi khi hủy đăng ký học phần' };
    }
  }

  /**
   * Đổi lịch (legacy save_DoiLich). `registeredId` = ID dòng kết quả đăng ký, `newClassId` = lớp đích
   * (phải nằm trong danh sách đổi lịch lấy lại từ máy chủ).
   */
  async changeClass(
    planId: string,
    registeredId: string,
    newClassId: string,
    programId?: string,
  ): Promise<RegistrationResponse> {
    try {
      if (!registeredId || !newClassId) return { Success: false, Message: 'Thiếu tham số' };
      const rows = await this.getRegisteredClasses(planId, programId);
      const obj = rows.find((x) => str(x.ID) === registeredId);
      if (!obj) return { Success: false, Message: 'Không tìm thấy lớp đã đăng ký' };
      const opts = await this.changeOptionsFor(obj);
      if (!opts.some((c) => str(c.ID) === newClassId)) {
        return { Success: false, Message: 'Lớp học phần không hợp lệ để đổi' };
      }
      const oldId = str(obj.DANGKY_LOPHOCPHAN_ID);
      let cuIds = oldId;
      let moiIds = newClassId;
      if (obj.MANHOMLOP) {
        // Giữ nguyên logic legacy (kể cả push id lớp cũ cho các lớp khác trong nhóm) để payload khớp web
        const arrCu: string[] = [];
        const arrMoi: string[] = [];
        rows
          .filter((e) => e.MANHOMLOP === obj.MANHOMLOP)
          .forEach((e) => {
            arrCu.push(oldId);
            arrMoi.push(str(e.DANGKY_LOPHOCPHAN_ID) === oldId ? newClassId : oldId);
          });
        cuIds = arrCu.join(',');
        moiIds = arrMoi.join(',');
      }
      const userId = await this.getUserId();
      const r = await this.saveDangKy(DKH_ACTION_DOILICH, {
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: obj.DAOTAO_TOCHUCCHUONGTRINH_ID,
        strDangKy_KeHoachDangKy_Id: obj.DANGKY_KEHOACHDANGKY_ID,
        strDaoTao_HocPhan_Id: obj.DAOTAO_HOCPHAN_ID,
        strDangKy_LopHocPhan_Cu_Ids: cuIds,
        strDangKy_LopHocPhan_Moi_Ids: moiIds,
      });
      if (r.Success && !r.Message) r.Message = 'Đổi lịch thành công';
      return r;
    } catch (error) {
      return { Success: false, Message: error instanceof Error ? error.message : 'Lỗi khi đổi lịch' };
    }
  }

  /** Tình trạng tài chính trong đợt đăng ký (số dư + phát sinh thêm) — web sidebar Đăng ký học */
  async getRegFinance(planId: string, programId?: string): Promise<RegFinance> {
    const userId = await this.getUserId();
    type Row = Record<string, unknown>;
    const r = await this.callMH<{ rsConPhaiNopTrongDotDK?: Row[]; rsConPhaiNopHienTai?: Row[]; rsConDuHienTai?: Row[] }>(
      API_HOSTS.taiChinh,
      'TC_ThongTin_MH/DSA4BRIVKC8pFTMgLyYVICgCKSgvKQUKCQPP',
      {
        func: 'pkg_taichinh_thongtin.LayDSTinhTrangTaiChinhDKH',
        strDangKy_KeHoachDangKy_Id: planId,
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: programId || (await this.getChuongTrinhId()),
      },
    );
    if (!r.Success || !r.Data || typeof r.Data !== 'object') {
      throw new Error(this.failMessage(r, 'Chưa có thông tin tài chính trong đợt đăng ký này'));
    }
    const d = r.Data;
    const inPeriod = Array.isArray(d.rsConPhaiNopTrongDotDK) ? d.rsConPhaiNopTrongDotDK : [];
    const mapItem = (e: Row): RegFinanceItem => ({
      SOTIEN: str(e.SOTIEN),
      NOIDUNG: str(e.NOIDUNG),
      DAOTAO_THOIGIANDAOTAO: str(e.DAOTAO_THOIGIANDAOTAO),
    });
    return {
      balance: str(r.Id),
      extraSum: inPeriod.reduce((acc, e) => acc + num(e.SOTIEN), 0),
      debts: (Array.isArray(d.rsConPhaiNopHienTai) ? d.rsConPhaiNopHienTai : []).map(mapItem),
      surpluses: (Array.isArray(d.rsConDuHienTai) ? d.rsConDuHienTai : []).map(mapItem),
      extras: inPeriod.map((e) => ({
        DANGKY_LOPHOCPHAN_TEN: str(e.DANGKY_LOPHOCPHAN_TEN),
        DAOTAO_HOCPHAN_TEN: str(e.DAOTAO_HOCPHAN_TEN),
        DAOTAO_HOCPHAN_MA: str(e.DAOTAO_HOCPHAN_MA),
        TAICHINH_CACKHOANTHU_TEN: str(e.TAICHINH_CACKHOANTHU_TEN),
        SOTINCHI: str(e.SOTINCHI),
        KIEUHOC_TEN: str(e.KIEUHOC_TEN),
        SOTIEN: str(e.SOTIEN),
        PHAMTRAMMIEN: str(e.PHAMTRAMMIEN),
        SOTIENDUOCMIEN: str(e.SOTIENDUOCMIEN),
        SOTIENPHAINOP: str(e.SOTIENPHAINOP),
        DACHUYENKETOAN: Boolean(e.DACHUYENKETOAN),
      })),
    };
  }

  /** Lớp có lớp nhóm đi kèm phải chọn thêm (legacy: SOLOPTHUOCCUNGNHOM > 1, hoặc ≠ 1 mà có mã nhóm) */
  hasGroup(c: Pick<CourseClass, 'SOLOPTHUOCCUNGNHOM' | 'MANHOMLOP'>): boolean {
    const n = num(c.SOLOPTHUOCCUNGNHOM);
    return n > 1 || (n !== 1 && !!c.MANHOMLOP);
  }

  /** Tiền dạng chuỗi/số → '1.500.000 đ'; rỗng → '0 đ' */
  formatMoney(v: unknown): string {
    if (v === '' || v === null || v === undefined || v === 'null') return '0 đ';
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v);
    const neg = n < 0;
    const digits = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${neg ? '-' : ''}${digits} đ`;
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  }

  formatStudyDays(studyDays: string): string {
    const dayMap: { [key: string]: string } = {
      '2': 'T2',
      '3': 'T3',
      '4': 'T4',
      '5': 'T5',
      '6': 'T6',
      '7': 'T7',
      '8': 'CN'
    };

    return studyDays
      .split(',')
      .map(day => dayMap[day.trim()] || day.trim())
      .join(', ');
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    
    try {
      const [day, month, year] = dateString.split('/');
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      
      return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch (error) {
      return dateString;
    }
  }
}

export default new CourseRegistrationService();