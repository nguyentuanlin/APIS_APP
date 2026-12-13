import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

/**
 * Cổng sinh viên > Đăng ký học > Đăng ký cơ sở đào tạo (/congsinhvien/dangkyhoc/dangkycosodaotao).
 * Đồng bộ IUNEW-SinhVien src/lib/dangkycosodaotao-sv.ts (legacy dangkycosodaotao.js), PKG_CORE_DK_COSO:
 *   DS_KH_NH  → kế hoạch của người học (kèm cờ DA_DANGKY + COSODAOTAO_ID_DACHON)
 *   DS_KHCS   → cơ sở đào tạo thuộc kế hoạch
 *   Them_KQ   → đăng ký mới / đổi cơ sở (cùng 1 hàm)
 *   Xoa_KQ    → hủy lựa chọn
 *   PKG_CORE_NGUOIHOC_01.LayHoSoNguoiHoc_TongQuan → thông tin người học + các id học tập
 * Trước khi ghi, dịch vụ tự nạp lại kế hoạch + cơ sở + hồ sơ để kiểm tra (kế hoạch thuộc người học,
 * còn hạn, cơ sở thuộc kế hoạch) như web.
 */

const API = {
  DS_KH_NH: { action: 'SV_CORE_DK_COSO_MH/BRIeCgkeDwkP', func: 'PKG_CORE_DK_COSO.DS_KH_NH' },
  DS_KHCS: { action: 'SV_CORE_DK_COSO_MH/BRIeCgkCEgPP', func: 'PKG_CORE_DK_COSO.DS_KHCS' },
  THEM_KQ: { action: 'SV_CORE_DK_COSO_MH/FSkkLB4KEAPP', func: 'PKG_CORE_DK_COSO.Them_KQ' },
  XOA_KQ: { action: 'SV_CORE_DK_COSO_MH/GS4gHgoQ', func: 'PKG_CORE_DK_COSO.Xoa_KQ' },
  HOSO_TQ: {
    action: 'SV_NGUOIHOC_01_MH/DSA4CS4SLg8mNC4oCS4iHhUuLyYQNCAv',
    func: 'PKG_CORE_NGUOIHOC_01.LayHoSoNguoiHoc_TongQuan',
  },
} as const;

/** Tên cột trả về — mỗi trường nhiều tên (các proc không thống nhất), giữ như web */
const F = {
  KH_ID: ['ID', 'KEHOACH_ID', 'CORE_DK_COSO_KEHOACH_ID'],
  KH_TEN: ['TENKEHOACH', 'TEN_KEHOACH', 'TEN', 'KEHOACH_TEN'],
  KH_TUNGAY: ['TUNGAY', 'NGAYBATDAU', 'TU_NGAY', 'NGAY_BATDAU'],
  KH_DENNGAY: ['DENNGAY', 'NGAYKETTHUC', 'DEN_NGAY', 'NGAY_KETTHUC'],
  KH_DOITUONG: ['DOITUONG', 'DOITUONG_APDUNG', 'MOTA', 'GHICHU'],
  KH_HIEULUC: ['HIEULUC', 'CONHIEULUC', 'TRANGTHAI', 'DTRANGTHAI'],
  KH_DADANGKY: ['DA_DANGKY', 'DADANGKY'],
  KH_COSO_DACHON: ['COSODAOTAO_ID_DACHON', 'COSO_ID_DACHON'],
  NH_HOTEN: ['FULL_NAME', 'SINHVIEN_TENDAYDU', 'HOTEN', 'HO_TEN', 'TENNGUOIHOC', 'PERSON_NAME'],
  NH_MASO: ['MA_SINHVIEN', 'MA_NGUOIHOC_CHINH', 'STUDY_CODE', 'QLSV_NGUOIHOC_MASO', 'MANGUOIHOC', 'MASO', 'MASINHVIEN', 'MA'],
  NH_LOP: ['LOP_HIENTAI_TEN', 'LOP_HIENTAI_MA', 'LOPQUANLY_TEN', 'LOP_TEN', 'TENLOP', 'LOP', 'DAOTAO_LOPQUANLY_TEN'],
  NH_KHOA: ['KHOA_TEN', 'KHOAQUANLY_TEN', 'DONVI_QUANLY_TEN', 'DONVI_TEN'],
  NH_CTDT: ['NGANH_TEN', 'TENCHUONGTRINH', 'TOCHUCCT_TEN', 'CHUONGTRINH_TEN', 'NGANH', 'DAOTAO_TOCHUCCT_TEN'],
  NH_KHOAHOC: ['TENKHOA', 'MAKHOA', 'KHOA_NAM', 'KHOAHOC_TEN', 'KHOADAOTAO_TEN', 'NIENKHOA', 'TENKHOAHOC', 'KHOAHOC'],
  NH_PERSONSTUDY_ID: ['STUDY_ID', 'CORE_PERSON_STUDY_ID', 'COREPERSONSTUDY_ID', 'PERSON_STUDY_ID'],
  NH_TOCHUCCT_ID: ['DAOTAO_TOCHUCCHUONGTRINH_ID', 'DAOTAO_TOCHUCCT_ID', 'TOCHUCCT_ID'],
  NH_LOPQUANLY_ID: ['LOP_HIENTAI_ID', 'LOP_ID', 'DAOTAO_LOPQUANLY_ID', 'LOPQUANLY_ID'],
  // CS_ID phải là COSODAOTAO_ID — 'ID' trong DS_KHCS là id dòng liên kết kế hoạch–cơ sở
  CS_ID: ['COSODAOTAO_ID', 'COSO_ID', 'CS_ID'],
  CS_TEN: ['COSO_TEN', 'COSODAOTAO_TEN', 'TEN', 'TENCOSO'],
  CS_MA: ['COSO_MA', 'COSODAOTAO_MA', 'MACOSO'],
  CS_DIACHI: ['DIA_CHI', 'DIACHI', 'DIACHI_COSO'],
  CS_CHITIEU: ['SO_LUONG_TOI_DA', 'CHI_TIEU', 'CHITIEU', 'SOLUONG'],
  CS_MOTA: ['GHICHU', 'MO_TA', 'MOTA', 'DIENGIAI'],
  CS_ANH: ['ANH', 'ANHDAIDIEN', 'HINHANH', 'FILEANH'],
  CS_DACHON: ['DADANGKY', 'DACHON', 'ISCHON', 'DALUACHON', 'TRANGTHAIDANGKY'],
  CS_NGAYXACNHAN: ['NGAYXACNHAN', 'THOIGIANXACNHAN', 'NGAY_XACNHAN'],
} as const;

type Row = Record<string, unknown>;

export interface CampusPlan {
  id: string;
  ten: string;
  tuNgay: string;
  denNgay: string;
  doiTuong: string;
  /** Cờ hiệu lực và chưa quá ngày kết thúc */
  conHan: boolean;
  /** Id cơ sở người học đang đăng ký trong kế hoạch này ('' = chưa) */
  coSoDaChonId: string;
}

export interface Campus {
  id: string;
  ten: string;
  ma: string;
  diaChi: string;
  chiTieu: string;
  moTa: string;
  anh: string;
  daChon: boolean;
  ngayXacNhan: string;
}

export interface CampusStudent {
  hoTen: string;
  maSo: string;
  lop: string;
  khoa: string;
  chuongTrinh: string;
  khoaHoc: string;
}

export interface CampusSaveResult {
  Success: boolean;
  Message: string;
}

function pick(obj: Row | null | undefined, keys: readonly string[], def = ''): string {
  if (!obj) return def;
  const ok = (v: unknown) => v !== undefined && v !== null && v !== '';
  for (const k of keys) if (ok(obj[k])) return String(obj[k]);
  const lower: Row = {};
  for (const [k, v] of Object.entries(obj)) lower[k.toLowerCase()] = v;
  for (const k of keys) {
    const v = lower[k.toLowerCase()];
    if (ok(v)) return String(v);
  }
  return def;
}

function isTrue(v: unknown): boolean {
  const s = String(v ?? '').trim().toUpperCase();
  return s === '1' || s === 'Y' || s === 'TRUE' || s === 'X';
}

function dateStr(v: string): string {
  return v.includes('T') ? v.split('T')[0] : v;
}

/** Ngày kết thúc >= hôm nay (dd/MM/yyyy hoặc yyyy-MM-dd). Không đọc được → coi như còn hạn. */
function conHan(denNgay: string): boolean {
  const s = dateStr(denNgay);
  if (!s) return true;
  let d: Date | null = null;
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) d = new Date(+m[3], +m[2] - 1, +m[1]);
  else {
    m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
  }
  if (!d || isNaN(d.getTime())) return true;
  d.setHours(23, 59, 59, 999);
  return d.getTime() >= Date.now();
}

function imgUrl(file: string): string {
  if (!file) return '';
  if (/^(https?:)?\/\//i.test(file) || file.startsWith('data:')) return file;
  return `${API_HOSTS.upload}/${file.replace(/^\/+/, '')}`;
}

function mapPlan(r: Row): CampusPlan {
  const denNgay = dateStr(pick(r, F.KH_DENNGAY));
  return {
    id: pick(r, F.KH_ID),
    ten: pick(r, F.KH_TEN, 'Kế hoạch đăng ký cơ sở đào tạo'),
    tuNgay: dateStr(pick(r, F.KH_TUNGAY)),
    denNgay,
    doiTuong: pick(r, F.KH_DOITUONG),
    conHan: isTrue(pick(r, F.KH_HIEULUC, '1')) && conHan(denNgay),
    coSoDaChonId: isTrue(pick(r, F.KH_DADANGKY, '0')) ? pick(r, F.KH_COSO_DACHON) : '',
  };
}

function mapCampus(r: Row): Campus {
  return {
    id: pick(r, F.CS_ID),
    ten: pick(r, F.CS_TEN, '-'),
    ma: pick(r, F.CS_MA),
    diaChi: pick(r, F.CS_DIACHI),
    chiTieu: pick(r, F.CS_CHITIEU),
    moTa: pick(r, F.CS_MOTA),
    anh: imgUrl(pick(r, F.CS_ANH)),
    daChon: isTrue(pick(r, F.CS_DACHON, '0')),
    ngayXacNhan: pick(r, F.CS_NGAYXACNHAN),
  };
}

class TrainingCampusService {
  private async getAuthToken(): Promise<string> {
    const token = await AsyncStorage.getItem('access_token');
    if (!token) throw new Error('Phiên đăng nhập đã hết, vui lòng đăng nhập lại');
    return token;
  }

  private async getUserId(): Promise<string> {
    const userDataStr = await AsyncStorage.getItem('userData');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      if (userData.sub) return String(userData.sub).split(';')[0];
    }
    throw new Error('Không xác định được người dùng');
  }

  private async call<T>(
    api: { action: string; func: string },
    payload: Record<string, unknown>,
  ): Promise<{ ok: true; data: T | null } | { ok: false; message: string }> {
    const token = await this.getAuthToken();
    const iM = 'AzzSystem';
    const body = { iM, func: api.func, ...payload };
    const key = api.action.substring(api.action.indexOf('/') + 1);
    const response = await fetch(`${API_HOSTS.sinhVien}/${api.action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
    if (!response.ok) return { ok: false, message: `Không kết nối được máy chủ (HTTP ${response.status})` };
    const j = await response.json().catch(() => null);
    if (!j) return { ok: false, message: 'Không kết nối được máy chủ' };
    if (!j.Success) return { ok: false, message: String(j.Message || 'Thao tác thất bại') };
    let data: unknown = j.Data ?? null;
    if (data && typeof data === 'object' && typeof (data as { B?: unknown }).B === 'string') {
      const dec = AD((data as { B: string }).B, iM);
      data = dec ? JSON.parse(dec) : null;
    }
    return { ok: true, data: data as T | null };
  }

  private async plansRaw(): Promise<Row[]> {
    const userId = await this.getUserId();
    const r = await this.call<Row[]>(API.DS_KH_NH, {
      strNguoiThucHien_Id: userId,
      strCore_Person_Id: userId,
    });
    if (!r.ok) throw new Error(r.message);
    return Array.isArray(r.data) ? r.data : [];
  }

  private async campusesRaw(keHoachId: string): Promise<Row[]> {
    const userId = await this.getUserId();
    const r = await this.call<Row[]>(API.DS_KHCS, {
      strKeHoach_Id: keHoachId,
      strCoSoDaoTao_Id: '',
      dHieuLuc: 1,
      strNguoiThucHien_Id: userId,
    });
    if (!r.ok) throw new Error(r.message);
    return Array.isArray(r.data) ? r.data : [];
  }

  /** Hồ sơ người học: QHHT chính (ngành/khóa/STUDY_ID) + rsThongTinCoBan đè lên khi trùng tên cột */
  private async studentRaw(): Promise<Row> {
    const userId = await this.getUserId();
    const r = await this.call<Row>(API.HOSO_TQ, {
      strCorePerson_Id: userId,
      strCorePersonStudy_Id: '',
      strNguoiThucHien_Id: userId,
      strHanhDong_Code: '',
    });
    if (!r.ok || !r.data || typeof r.data !== 'object') return {};
    const d = r.data;
    const tt = (d.rsThongTinCoBan ?? d.ThongTinCoBan ?? []) as Row[];
    const qh = (d.rsDanhSachQHHT ?? d.DanhSachQHHT ?? []) as Row[];
    const qhChinh = qh.find((x) => isTrue(x.IS_PRIMARY)) ?? qh[0] ?? {};
    return { ...qhChinh, ...(tt[0] ?? {}) };
  }

  async getPlans(): Promise<CampusPlan[]> {
    return (await this.plansRaw()).map(mapPlan).filter((x) => x.id);
  }

  async getCampuses(keHoachId: string): Promise<Campus[]> {
    if (!keHoachId) return [];
    return (await this.campusesRaw(keHoachId)).map(mapCampus).filter((x) => x.id);
  }

  async getStudent(): Promise<CampusStudent> {
    const r = await this.studentRaw();
    const hoTen = pick(r, F.NH_HOTEN) || `${pick(r, ['HODEM'])} ${pick(r, ['TEN'])}`.trim();
    return {
      hoTen,
      maSo: pick(r, F.NH_MASO),
      lop: pick(r, F.NH_LOP),
      khoa: pick(r, F.NH_KHOA),
      chuongTrinh: pick(r, F.NH_CTDT),
      khoaHoc: pick(r, F.NH_KHOAHOC),
    };
  }

  private async requirePlan(keHoachId: string): Promise<{ ok: true; row: Row; kh: CampusPlan } | { ok: false; message: string }> {
    if (!keHoachId) return { ok: false, message: 'Thiếu kế hoạch đăng ký' };
    const row = (await this.plansRaw()).find((r) => pick(r, F.KH_ID) === keHoachId);
    if (!row) return { ok: false, message: 'Bạn không thuộc kế hoạch đăng ký này' };
    const kh = mapPlan(row);
    if (!kh.conHan) return { ok: false, message: 'Kế hoạch đăng ký đã hết hạn' };
    return { ok: true, row, kh };
  }

  /** Đăng ký mới hoặc đổi cơ sở (PKG_CORE_DK_COSO.Them_KQ) */
  async register(keHoachId: string, coSoId: string): Promise<CampusSaveResult> {
    try {
      if (!coSoId) return { Success: false, Message: 'Vui lòng chọn cơ sở đào tạo' };
      const chk = await this.requirePlan(keHoachId);
      if (!chk.ok) return { Success: false, Message: chk.message };
      const [coSoRows, hoSo] = await Promise.all([this.campusesRaw(keHoachId), this.studentRaw()]);
      if (!coSoRows.some((r) => pick(r, F.CS_ID) === coSoId)) {
        return { Success: false, Message: 'Cơ sở đào tạo không thuộc kế hoạch' };
      }
      // Web gộp hồ sơ rồi dòng kế hoạch (kế hoạch mang các id học tập) — kế hoạch đè lên
      const nh: Row = { ...hoSo, ...chk.row };
      const userId = await this.getUserId();
      const r = await this.call<unknown>(API.THEM_KQ, {
        strKeHoach_Id: keHoachId,
        strCorePerson_Id: userId,
        strCorePersonStudy_Id: pick(nh, F.NH_PERSONSTUDY_ID),
        strMaNguoiHoc: pick(nh, F.NH_MASO),
        strCoSoDaoTao_Id: coSoId,
        strDaoTao_ToChucCT_Id: pick(nh, F.NH_TOCHUCCT_ID),
        strDaoTao_LopQuanLy_Id: pick(nh, F.NH_LOPQUANLY_ID),
        strNgayXacNhan: '',
        strNguoiThucHien_Id: userId,
        strGhiChu: '',
      });
      return r.ok ? { Success: true, Message: '' } : { Success: false, Message: r.message };
    } catch (e) {
      return { Success: false, Message: e instanceof Error ? e.message : 'Đăng ký không thành công' };
    }
  }

  /** Hủy lựa chọn cơ sở (PKG_CORE_DK_COSO.Xoa_KQ) */
  async cancel(keHoachId: string): Promise<CampusSaveResult> {
    try {
      const chk = await this.requirePlan(keHoachId);
      if (!chk.ok) return { Success: false, Message: chk.message };
      if (!chk.kh.coSoDaChonId) return { Success: false, Message: 'Bạn chưa đăng ký cơ sở đào tạo' };
      const userId = await this.getUserId();
      const r = await this.call<unknown>(API.XOA_KQ, {
        strNguoiThucHien_Id: userId,
        strCorePerson_Id: userId,
      });
      return r.ok ? { Success: true, Message: '' } : { Success: false, Message: r.message };
    } catch (e) {
      return { Success: false, Message: e instanceof Error ? e.message : 'Hủy không thành công' };
    }
  }
}

export const trainingCampusService = new TrainingCampusService();
export default trainingCampusService;
