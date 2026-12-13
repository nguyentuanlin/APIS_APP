/**
 * Đăng ký xe bus dài hạn (cổng SV web /congsinhvien/xebus, IUNEW-SinhVien src/lib/xebus-sv.ts).
 * Legacy: ApisCongSinhVien/Modules/xebus/script/xebus.js. Gọi SV_XeBus_MH
 * (pkg_hososinhvien_xebus, iM "Azz" như web).
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  callMh,
  listOf,
  resolveUploadUrl,
  saveResultOf,
  toNum,
  toStr,
  SaveResult,
  UtilityApiError,
  MSG_LOAD_FAIL,
  MhEnvelope,
} from './utilityMhClient';

const HOST = API_HOSTS.sinhVien;
const IM = 'Azz';

const A_KH = 'SV_XeBus_MH/DSA4BRIKJAkuICIpHgUoIikXNB4ZJAM0MgPP';
const F_KH = 'pkg_hososinhvien_xebus.LayDSKeHoach_DichVu_XeBus';
const A_THANG = 'SV_XeBus_MH/DSA4BRIVKSAvJgUgLyYKOBUpJC4KJAkuICIp';
const F_THANG = 'pkg_hososinhvien_xebus.LayDSThangDangKyTheoKeHoach';
const A_TUYEN = 'SV_XeBus_MH/DSA4BRIQDRIXHhkkAzQyHhU0OCQvGSQeCgkP';
const F_TUYEN = 'pkg_hososinhvien_xebus.LayDSQLSV_XeBus_TuyenXe_KH';
const A_CANHAN = 'SV_XeBus_MH/DSA4BRIKJAkuICIpHhkkAzQyHgUgLyYKOAPP';
const F_CANHAN = 'pkg_hososinhvien_xebus.LayDSKeHoach_XeBus_DangKy';
const A_SAVE_FORM = 'SV_XeBus_MH/FSkkLB4KJAkuICIpHhkkAzQyHgUgLyYKOAPP';
const F_SAVE_FORM = 'pkg_hososinhvien_xebus.Them_KeHoach_XeBus_DangKy';
const A_ADD_THANG = 'SV_XeBus_MH/FSkkLB4ZJAM0Mh4VKSAvJgUgLyYKOAPP';
const F_ADD_THANG = 'pkg_hososinhvien_xebus.Them_XeBus_ThangDangKy';
const A_DEL_THANG = 'SV_XeBus_MH/GS4gHhkkAzQyHhUpIC8mBSAvJgo4';
const F_DEL_THANG = 'pkg_hososinhvien_xebus.Xoa_XeBus_ThangDangKy';
const A_ADD_TUYEN = 'SV_XeBus_MH/FSkkLB4ZJAM0Mh4VNDgkLwUgLyYKOAPP';
const F_ADD_TUYEN = 'pkg_hososinhvien_xebus.Them_XeBus_TuyenDangKy';
const A_DEL_TUYEN = 'SV_XeBus_MH/GS4gHhkkAzQyHhU0OCQvBSAvJgo4';
const F_DEL_TUYEN = 'pkg_hososinhvien_xebus.Xoa_XeBus_TuyenDangKy';
const A_HUY = 'SV_XeBus_MH/CTQ4BSAvJgo4';
const F_HUY = 'pkg_hososinhvien_xebus.HuyDangKy';

export type KeHoachXeBus = { id: string; ten: string };
/** key = "thang-nam" */
export type ThangDangKy = { thang: number; nam: number; key: string };
export type ThangDangKyResult = { months: ThangDangKy[]; registeredMap: Record<string, string> };
export type TuyenXe = { id: string; ten: string; moTa: string };
export type TuyenXeResult = { routes: TuyenXe[]; registeredMap: Record<string, string> };
export type DangKyCaNhanXeBus = {
  id: string;
  dienThoai: string;
  diaChi: string;
  anhCaNhan: string;
  anhCaNhanUrl: string;
};

const KH_INVALID = 'Kế hoạch xe bus không hợp lệ';
const NOT_YOURS = 'Không tìm thấy dữ liệu của bạn';

/** Envelope dạng { rs, rsKetQuaCaNhan } — Success=false → ném lỗi */
function envOf<T>(j: MhEnvelope<unknown>): T | null {
  if (!j.Success) throw new UtilityApiError(toStr(j.Message).trim() || MSG_LOAD_FAIL);
  if (!j.Data || Array.isArray(j.Data) || typeof j.Data !== 'object') return null;
  return j.Data as T;
}

class BusService {
  async getKeHoach(): Promise<KeHoachXeBus[]> {
    type R = { ID?: string; TENKEHOACH?: string; TEN?: string };
    const j = await callMh(HOST, A_KH, { iM: IM, func: F_KH });
    return listOf<R>(j)
      .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TENKEHOACH ?? r.TEN) }))
      .filter((x) => x.id);
  }

  async getThang(keHoachId: string): Promise<ThangDangKyResult> {
    if (!keHoachId) return { months: [], registeredMap: {} };
    type Env = {
      rs?: Array<{ THANG?: number | string; NAM?: number | string }>;
      rsKetQuaCaNhan?: Array<{ ID?: string; THANG?: number | string; NAM?: number | string }>;
    };
    const env = envOf<Env>(
      await callMh(HOST, A_THANG, { iM: IM, func: F_THANG, strQLSV_KeHoach_XeBus_Id: keHoachId }),
    );
    if (!env) return { months: [], registeredMap: {} };
    const months = (env.rs ?? [])
      .map((r) => {
        const thang = toNum(r.THANG);
        const nam = toNum(r.NAM);
        return { thang, nam, key: `${thang}-${nam}` };
      })
      .filter((x) => x.thang > 0 && x.nam > 0);
    const registeredMap: Record<string, string> = {};
    (env.rsKetQuaCaNhan ?? []).forEach((r) => {
      const thang = toNum(r.THANG);
      const nam = toNum(r.NAM);
      if (thang > 0 && nam > 0 && r.ID) registeredMap[`${thang}-${nam}`] = toStr(r.ID);
    });
    return { months, registeredMap };
  }

  async getTuyen(keHoachId: string): Promise<TuyenXeResult> {
    if (!keHoachId) return { routes: [], registeredMap: {} };
    type Env = {
      rs?: Array<{ ID?: string; TEN?: string; MOTA?: string }>;
      rsKetQuaCaNhan?: Array<{ ID?: string; QLSV_XEBUS_TUYENXE_ID?: string }>;
    };
    const env = envOf<Env>(
      await callMh(HOST, A_TUYEN, { iM: IM, func: F_TUYEN, strQLSV_KeHoach_XeBus_Id: keHoachId }),
    );
    if (!env) return { routes: [], registeredMap: {} };
    const routes = (env.rs ?? [])
      .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TEN), moTa: toStr(r.MOTA) }))
      .filter((x) => x.id);
    const registeredMap: Record<string, string> = {};
    (env.rsKetQuaCaNhan ?? []).forEach((r) => {
      const tuyenId = toStr(r.QLSV_XEBUS_TUYENXE_ID);
      if (tuyenId && r.ID) registeredMap[tuyenId] = toStr(r.ID);
    });
    return { routes, registeredMap };
  }

  async getCaNhan(keHoachId: string): Promise<DangKyCaNhanXeBus | null> {
    if (!keHoachId) return null;
    type R = { ID?: string; DIENTHOAILIENHE?: string; NOINOPDONVANHANTHE?: string; ANHCANHAN?: string };
    const rows = listOf<R>(
      await callMh(HOST, A_CANHAN, { iM: IM, func: F_CANHAN, strQLSV_KeHoach_XeBus_Id: keHoachId }),
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    const anh = toStr(r.ANHCANHAN);
    return {
      id: toStr(r.ID),
      dienThoai: toStr(r.DIENTHOAILIENHE),
      diaChi: toStr(r.NOINOPDONVANHANTHE),
      anhCaNhan: anh,
      anhCaNhanUrl: resolveUploadUrl(anh),
    };
  }

  private async isOwnKeHoach(keHoachId: string): Promise<boolean> {
    if (!keHoachId) return false;
    return (await this.getKeHoach()).some((k) => k.id === keHoachId);
  }

  /** Lưu thông tin liên hệ + ảnh (Them_KeHoach_XeBus_DangKy) */
  async saveForm(args: { keHoachId: string; dienThoai: string; diaChi: string; anhCaNhan: string }): Promise<SaveResult> {
    if (!(await this.isOwnKeHoach(args.keHoachId))) return { success: false, message: KH_INVALID };
    const j = await callMh(HOST, A_SAVE_FORM, {
      iM: IM,
      func: F_SAVE_FORM,
      strQLSV_KeHoach_XeBus_Id: args.keHoachId,
      strAnhCaNhan: args.anhCaNhan,
      strDienThoaiLienHe: args.dienThoai,
      strNoiNopDonVaNhanThe: args.diaChi,
    });
    return saveResultOf(j, 'Đã lưu thông tin', 'Lưu thông tin không thành công');
  }

  async addThang(keHoachId: string, thang: number, nam: number): Promise<SaveResult> {
    const { months } = await this.getThang(keHoachId);
    if (!months.some((m) => m.thang === thang && m.nam === nam))
      return { success: false, message: 'Tháng đăng ký không hợp lệ' };
    const j = await callMh(HOST, A_ADD_THANG, {
      iM: IM,
      func: F_ADD_THANG,
      strQLSV_KeHoach_XeBus_Id: keHoachId,
      dThang: thang,
      dNam: nam,
    });
    return saveResultOf(j, 'Đã đăng ký tháng', 'Đăng ký tháng không thành công');
  }

  async deleteThang(keHoachId: string, thang: number, nam: number): Promise<SaveResult> {
    const { registeredMap } = await this.getThang(keHoachId);
    if (!registeredMap[`${thang}-${nam}`]) return { success: false, message: NOT_YOURS };
    const j = await callMh(HOST, A_DEL_THANG, {
      iM: IM,
      func: F_DEL_THANG,
      strQLSV_KeHoach_XeBus_Id: keHoachId,
      dThang: thang,
      dNam: nam,
    });
    return saveResultOf(j, 'Đã hủy tháng', 'Hủy tháng không thành công');
  }

  async addTuyen(keHoachId: string, tuyenXeId: string): Promise<SaveResult> {
    const { routes } = await this.getTuyen(keHoachId);
    if (!routes.some((r) => r.id === tuyenXeId)) return { success: false, message: 'Tuyến xe không hợp lệ' };
    const j = await callMh(HOST, A_ADD_TUYEN, {
      iM: IM,
      func: F_ADD_TUYEN,
      strQLSV_KeHoach_XeBus_Id: keHoachId,
      strQLSV_XeBus_TuyenXe_Id: tuyenXeId,
    });
    return saveResultOf(j, 'Đã đăng ký tuyến', 'Đăng ký tuyến không thành công');
  }

  async deleteTuyen(keHoachId: string, tuyenXeId: string): Promise<SaveResult> {
    const { registeredMap } = await this.getTuyen(keHoachId);
    if (!registeredMap[tuyenXeId]) return { success: false, message: NOT_YOURS };
    const j = await callMh(HOST, A_DEL_TUYEN, {
      iM: IM,
      func: F_DEL_TUYEN,
      strQLSV_KeHoach_XeBus_Id: keHoachId,
      strQLSV_XeBus_TuyenXe_Id: tuyenXeId,
    });
    return saveResultOf(j, 'Đã hủy tuyến', 'Hủy tuyến không thành công');
  }

  /** Hủy toàn bộ đăng ký xe bus của kế hoạch (HuyDangKy) */
  async huyDangKy(keHoachId: string): Promise<SaveResult> {
    if (!(await this.isOwnKeHoach(keHoachId))) return { success: false, message: KH_INVALID };
    const j = await callMh(HOST, A_HUY, {
      iM: IM,
      func: F_HUY,
      strQLSV_KeHoach_XeBus_Id: keHoachId,
      strAnhCaNhan: '',
      strDienThoaiLienHe: '',
      strNoiNopDonVaNhanThe: '',
    });
    return saveResultOf(j, 'Đã hủy đăng ký', 'Hủy đăng ký không thành công');
  }
}

export const busService = new BusService();
export default busService;
