/**
 * Đăng ký vé xe tháng (cổng SV web /congsinhvien/xebus/vethang, IUNEW-SinhVien src/lib/vethang-sv.ts).
 * Legacy: ApisCongSinhVien/Modules/xebus/script/vethang.js. Gọi SV_VeThang_MH
 * (pkg_hososinhvien_vethang, iM "Azz" như web); loại xe = danh mục QLSV.VE.LOAIXE.
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  callMh,
  fetchDanhMuc,
  getUserId,
  listOf,
  saveResultOf,
  toNum,
  toStr,
  SaveResult,
} from './utilityMhClient';

const HOST = API_HOSTS.sinhVien;
const IM = 'Azz';

const A_KH = 'SV_VeThang_MH/DSA4BRIKJAkuICIpFyQVKSAvJgPP';
const F_KH = 'pkg_hososinhvien_vethang.LayDSKeHoachVeThang';
const A_CDK = 'SV_VeThang_MH/DSA4BRIKJAkuICIpHgUoIikXNB4RKSgeAik0IAUK';
const F_CDK = 'pkg_hososinhvien_vethang.LayDSKeHoach_DichVu_Phi_ChuaDK';
const A_DDK = 'SV_VeThang_MH/DSA4BRIQDRIXHgokCS4gIikeFyQeBSAvJgo4';
const F_DDK = 'pkg_hososinhvien_vethang.LayDSQLSV_KeHoach_Ve_DangKy';
const A_SAVE = 'SV_VeThang_MH/FSkkLB4QDRIXHgokCS4gIikeFyQeBSAvJgo4';
const F_SAVE = 'pkg_hososinhvien_vethang.Them_QLSV_KeHoach_Ve_DangKy';
const A_XOA = 'SV_VeThang_MH/GS4gHhANEhceCiQJLiAiKR4XJB4FIC8mCjgP';
const F_XOA = 'pkg_hososinhvien_vethang.Xoa_QLSV_KeHoach_Ve_DangKy';

export type KeHoachVeThang = { id: string; ten: string };
export type LoaiXe = { id: string; ten: string };
export type LoaiVeChuaDK = { loaiVeId: string; loaiVeTen: string; soTien: number; dsThang: string };
export type LoaiVeDaDK = {
  /** ID bản ghi đăng ký (dùng để hủy) */
  id: string;
  loaiVeId: string;
  loaiVeTen: string;
  soTien: number;
  dsThang: string;
  bienSoXe: string;
  loaiXeTen: string;
};

class MonthlyTicketService {
  private loaiXeCache: { data: LoaiXe[]; at: number } | null = null;

  async getKeHoach(): Promise<KeHoachVeThang[]> {
    type R = { ID?: string; TENKEHOACH?: string; TEN?: string };
    const j = await callMh(HOST, A_KH, { iM: IM, func: F_KH });
    return listOf<R>(j)
      .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TENKEHOACH ?? r.TEN) }))
      .filter((x) => x.id);
  }

  /** Danh mục loại xe chung toàn trường — cache 30 phút như web */
  async getLoaiXe(): Promise<LoaiXe[]> {
    if (this.loaiXeCache && Date.now() - this.loaiXeCache.at < 30 * 60 * 1000) return this.loaiXeCache.data;
    const data = await fetchDanhMuc('QLSV.VE.LOAIXE');
    this.loaiXeCache = { data, at: Date.now() };
    return data;
  }

  async getChuaDangKy(keHoachId: string): Promise<LoaiVeChuaDK[]> {
    if (!keHoachId) return [];
    type R = { LOAIVE_ID?: string; LOAIVE_TEN?: string; SOTIEN?: string | number; DSTHANG?: string };
    const j = await callMh(HOST, A_CDK, {
      iM: IM,
      func: F_CDK,
      strTuKhoa: '',
      strQLSV_KeHoach_DichVu_Ve_Id: keHoachId,
    });
    return listOf<R>(j)
      .map((r) => ({
        loaiVeId: toStr(r.LOAIVE_ID),
        loaiVeTen: toStr(r.LOAIVE_TEN),
        soTien: toNum(r.SOTIEN),
        dsThang: toStr(r.DSTHANG),
      }))
      .filter((x) => x.loaiVeId);
  }

  async getDaDangKy(keHoachId: string): Promise<LoaiVeDaDK[]> {
    if (!keHoachId) return [];
    const userId = await getUserId();
    type R = {
      ID?: string;
      LOAIVE_ID?: string;
      LOAIVE_TEN?: string;
      SOTIEN?: string | number;
      DSTHANG?: string;
      BIENSOXE?: string;
      LOAIXE_TEN?: string;
    };
    const j = await callMh(HOST, A_DDK, {
      iM: IM,
      func: F_DDK,
      strQLSV_KeHoach_DichVu_Ve_Id: keHoachId,
      strQLSV_NguoiHoc_Id: userId,
    });
    return listOf<R>(j)
      .map((r) => ({
        id: toStr(r.ID),
        loaiVeId: toStr(r.LOAIVE_ID),
        loaiVeTen: toStr(r.LOAIVE_TEN),
        soTien: toNum(r.SOTIEN),
        dsThang: toStr(r.DSTHANG),
        bienSoXe: toStr(r.BIENSOXE),
        loaiXeTen: toStr(r.LOAIXE_TEN),
      }))
      .filter((x) => x.id);
  }

  /** Đăng ký 1 loại vé — kế hoạch / loại vé / loại xe phải thuộc DS khả dụng (tải lại như web) */
  async dangKy(args: { keHoachId: string; loaiVeId: string; bienSoXe: string; loaiXeId: string }): Promise<SaveResult> {
    const [keHoach, loaiVe, loaiXe] = await Promise.all([
      this.getKeHoach(),
      this.getChuaDangKy(args.keHoachId),
      args.loaiXeId ? this.getLoaiXe() : Promise.resolve([] as LoaiXe[]),
    ]);
    if (!keHoach.some((k) => k.id === args.keHoachId))
      return { success: false, message: 'Kế hoạch vé tháng không hợp lệ' };
    if (!loaiVe.some((v) => v.loaiVeId === args.loaiVeId)) return { success: false, message: 'Loại vé không hợp lệ' };
    if (args.loaiXeId && !loaiXe.some((x) => x.id === args.loaiXeId))
      return { success: false, message: 'Loại xe không hợp lệ' };
    const userId = await getUserId();
    const j = await callMh(HOST, A_SAVE, {
      iM: IM,
      func: F_SAVE,
      strQLSV_KeHoach_DichVu_Ve_Id: args.keHoachId,
      strLoaiVe_Id: args.loaiVeId,
      strBienSoXe: args.bienSoXe,
      strLoaiXe_Id: args.loaiXeId,
      strQLSV_NguoiHoc_Id: userId,
    });
    return saveResultOf(j, 'Đăng ký vé thành công', 'Đăng ký vé không thành công');
  }

  /** Hủy 1 vé đã đăng ký — id phải là vé của chính SV (như web) */
  async huyDangKy(id: string, keHoachId: string): Promise<SaveResult> {
    const own = await this.getDaDangKy(keHoachId);
    if (!id || !own.some((r) => r.id === id)) return { success: false, message: 'Không tìm thấy dữ liệu của bạn' };
    const j = await callMh(HOST, A_XOA, { iM: IM, func: F_XOA, strId: id });
    return saveResultOf(j, 'Hủy vé thành công', 'Hủy vé không thành công');
  }
}

export const monthlyTicketService = new MonthlyTicketService();
export default monthlyTicketService;
