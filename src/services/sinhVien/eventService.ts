/**
 * Đăng ký - quản lý sự kiện (cổng SV web /congsinhvien/sukien, IUNEW-SinhVien src/lib/sukien-sv.ts).
 * Legacy: ApisCongSinhVien/Modules/sukien/script/sukien.js. Mọi lời gọi qua SV_SuKien_MH
 * (pkg_hososinhvien_sukien, iM "Azz" như web), riêng DS bản ghi đã đăng ký dùng GET không mã hoá
 * SV_SuKien/LayDSSuKien_KeHoach_DangKy lọc theo người học (như web).
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  callMh,
  fetchSvFiles,
  getQuery,
  getUserId,
  listOf,
  resolveUploadUrl,
  saveResultOf,
  toStr,
  SaveResult,
  UploadedFile,
} from './utilityMhClient';

const HOST = API_HOSTS.sinhVien;
const IM = 'Azz';

const A_KH = 'SV_SuKien_MH/DSA4BRIKJAkuICIpEjQKKCQv';
const F_KH = 'pkg_hososinhvien_sukien.LayDSKeHoachSuKien';
const A_CDK = 'SV_SuKien_MH/DSA4BRISNAooJC8eCS4gNQUuLyYP';
const F_CDK = 'pkg_hososinhvien_sukien.LayDSSuKien_HoatDong';
const A_DTG = 'SV_SuKien_MH/DSA4BRISNAooJC8eCiQJLiAiKR4VKSAsBiggHhIX';
const F_DTG = 'pkg_hososinhvien_sukien.LayDSSuKien_KeHoach_ThamGia_SV';
const A_TG = 'SV_SuKien_MH/DSA4BRISNAooJC8eCS4gNQUuLyYeFSkuKAYoIC8P';
const F_TG = 'pkg_hososinhvien_sukien.LayDSSuKien_HoatDong_ThoiGian';
const A_DG = 'SV_SuKien_MH/DSA4BRISNAooJC8eCS4gNQUuLyYeBSgkLwYoIAPP';
const F_DG = 'pkg_hososinhvien_sukien.LayDSSuKien_HoatDong_DienGia';
const A_SAVE = 'SV_SuKien_MH/FSkkLB4SNAooJC8eCiQJLiAiKR4FIC8mCjgP';
const F_SAVE = 'pkg_hososinhvien_sukien.Them_SuKien_KeHoach_DangKy';
const A_XOA = 'SV_SuKien_MH/GS4gHhI0CigkLx4KJAkuICIpHgUgLyYKOAPP';
const F_XOA = 'pkg_hososinhvien_sukien.Xoa_SuKien_KeHoach_DangKy';
const A_DDK_GET = 'SV_SuKien/LayDSSuKien_KeHoach_DangKy';

export type KeHoachSuKien = { id: string; ten: string };
export type SuKien = { id: string; ten: string; hinhAnhUrl: string };
/** Bản ghi đăng ký của SV — id dùng để hủy */
export type SuKienDaDangKy = { id: string; hoatDongId: string };
export type SuKienDaThamGia = SuKien & { diem: string };
export type ThoiGianSuKien = {
  diaDiem: string;
  tuNgay: string;
  gioBatDau: string;
  phutBatDau: string;
  denNgay: string;
  gioKetThuc: string;
  phutKetThuc: string;
};
export type DienGiaSuKien = { dienGia: string; moTa: string };
export type ChiTietSuKien = {
  thoiGian: ThoiGianSuKien[];
  dienGia: DienGiaSuKien[];
  tuLieu: UploadedFile[];
};

/** "Hội trường A (01/12/2026 8h00 - 01/12/2026 11h30)" như web */
export function formatThoiGian(t: ThoiGianSuKien): string {
  const bd = `${t.gioBatDau || '0'}h${t.phutBatDau || '00'}`;
  const kt = `${t.gioKetThuc || '0'}h${t.phutKetThuc || '00'}`;
  return `${t.diaDiem} (${t.tuNgay} ${bd} - ${t.denNgay} ${kt})`;
}

class EventService {
  async getKeHoach(): Promise<KeHoachSuKien[]> {
    type R = { ID?: string; TENKEHOACH?: string; TEN?: string };
    const j = await callMh(HOST, A_KH, { iM: IM, func: F_KH });
    return listOf<R>(j)
      .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TENKEHOACH ?? r.TEN) }))
      .filter((x) => x.id);
  }

  /** DS sự kiện (hoạt động) khả dụng của kế hoạch */
  async getSuKien(keHoachId: string): Promise<SuKien[]> {
    if (!keHoachId) return [];
    type R = { ID?: string; TEN?: string; HINHANHSUKIEN?: string };
    const j = await callMh(HOST, A_CDK, { iM: IM, func: F_CDK, strQLSV_SuKien_KeHoach_Id: keHoachId });
    return listOf<R>(j)
      .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TEN), hinhAnhUrl: resolveUploadUrl(toStr(r.HINHANHSUKIEN)) }))
      .filter((x) => x.id);
  }

  /** Bản ghi đăng ký của chính SV trong kế hoạch */
  async getDaDangKy(keHoachId: string): Promise<SuKienDaDangKy[]> {
    if (!keHoachId) return [];
    const userId = await getUserId();
    type R = { ID?: string; QLSV_SUKIEN_HOATDONG_ID?: string };
    const j = await getQuery<R[]>(HOST, A_DDK_GET, {
      strTuKhoa: '',
      strQLSV_SuKien_KeHoach_Id: keHoachId,
      strQLSV_SuKien_HoatDong_Id: '',
      strQLSV_NguoiHoc_Id: userId,
      strNguoiThucHien_Id: userId,
    });
    return listOf<R>(j)
      .map((r) => ({ id: toStr(r.ID), hoatDongId: toStr(r.QLSV_SUKIEN_HOATDONG_ID) }))
      .filter((x) => x.id && x.hoatDongId);
  }

  async getDaThamGia(keHoachId: string): Promise<SuKienDaThamGia[]> {
    if (!keHoachId) return [];
    const userId = await getUserId();
    type R = { ID?: string; TEN?: string; HINHANHSUKIEN?: string; DIEM?: string | number };
    const j = await callMh(HOST, A_DTG, {
      iM: IM,
      func: F_DTG,
      strTuKhoa: '',
      strQLSV_SuKien_KeHoach_Id: keHoachId,
      strQLSV_NguoiHoc_Id: userId,
    });
    return listOf<R>(j)
      .map((r) => ({
        id: toStr(r.ID),
        ten: toStr(r.TEN),
        hinhAnhUrl: resolveUploadUrl(toStr(r.HINHANHSUKIEN)),
        diem: toStr(r.DIEM),
      }))
      .filter((x) => x.id);
  }

  /** Thời gian + diễn giả + tư liệu của 1 sự kiện; lỗi từng phần → [] (web hiện "—") */
  async getChiTiet(hoatDongId: string): Promise<ChiTietSuKien> {
    const safe = async <T,>(p: Promise<T[]>): Promise<T[]> => {
      try {
        return await p;
      } catch {
        return [];
      }
    };
    const [thoiGian, dienGia, tuLieu] = await Promise.all([
      safe(this.getThoiGian(hoatDongId)),
      safe(this.getDienGia(hoatDongId)),
      fetchSvFiles(hoatDongId),
    ]);
    return { thoiGian, dienGia, tuLieu };
  }

  private async getThoiGian(hoatDongId: string): Promise<ThoiGianSuKien[]> {
    type R = Partial<Record<'DIADIEM' | 'TUNGAY' | 'GIOBATDAU' | 'PHUTBATDAU' | 'DENNGAY' | 'GIOKETTHUC' | 'PHUTKETTHUC', string | number>>;
    const j = await callMh(HOST, A_TG, {
      iM: IM,
      func: F_TG,
      strTuKhoa: '',
      strQLSV_SuKien_HoatDong_Id: hoatDongId,
    });
    return listOf<R>(j).map((r) => ({
      diaDiem: toStr(r.DIADIEM),
      tuNgay: toStr(r.TUNGAY),
      gioBatDau: toStr(r.GIOBATDAU),
      phutBatDau: toStr(r.PHUTBATDAU),
      denNgay: toStr(r.DENNGAY),
      gioKetThuc: toStr(r.GIOKETTHUC),
      phutKetThuc: toStr(r.PHUTKETTHUC),
    }));
  }

  private async getDienGia(hoatDongId: string): Promise<DienGiaSuKien[]> {
    type R = { DIENGIA?: string; MOTA?: string };
    const j = await callMh(HOST, A_DG, {
      iM: IM,
      func: F_DG,
      strTuKhoa: '',
      strQLSV_SuKien_HoatDong_Id: hoatDongId,
    });
    return listOf<R>(j).map((r) => ({ dienGia: toStr(r.DIENGIA), moTa: toStr(r.MOTA) }));
  }

  /** Đăng ký 1 sự kiện — kế hoạch + sự kiện phải nằm trong DS khả dụng (tải lại như web) */
  async dangKy(keHoachId: string, hoatDongId: string): Promise<SaveResult> {
    const [keHoach, suKien] = await Promise.all([this.getKeHoach(), this.getSuKien(keHoachId)]);
    if (!keHoach.some((k) => k.id === keHoachId)) return { success: false, message: 'Kế hoạch sự kiện không hợp lệ' };
    if (!suKien.some((h) => h.id === hoatDongId)) return { success: false, message: 'Sự kiện không hợp lệ' };
    const userId = await getUserId();
    const j = await callMh(HOST, A_SAVE, {
      iM: IM,
      func: F_SAVE,
      strQLSV_SuKien_KeHoach_Id: keHoachId,
      strQLSV_SuKien_HoatDong_Id: hoatDongId,
      strQLSV_NguoiHoc_Id: userId,
    });
    return saveResultOf(j, 'Đăng ký sự kiện thành công', 'Đăng ký sự kiện không thành công');
  }

  /** Hủy 1 bản ghi đăng ký — id phải là bản ghi của chính SV (như web) */
  async huyDangKy(id: string, keHoachId: string): Promise<SaveResult> {
    const own = await this.getDaDangKy(keHoachId);
    if (!id || !own.some((r) => r.id === id)) return { success: false, message: 'Không tìm thấy dữ liệu của bạn' };
    const j = await callMh(HOST, A_XOA, { iM: IM, func: F_XOA, strId: id });
    return saveResultOf(j, 'Hủy đăng ký thành công', 'Hủy đăng ký không thành công');
  }
}

export const eventService = new EventService();
export default eventService;
