import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

/**
 * Tra cứu kết quả đăng ký học > Xác nhận kết quả đăng ký (nút "Xác nhận tất cả" / "Xác nhận" từng môn).
 * Đồng bộ cổng SV mới IUNEW-SinhVien src/lib/tracuu.ts (legacy tracuu.js):
 *  - Loại xác nhận: danh mục DANGKY.XACNHAN.LOAI (GET CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM)
 *  - Trạng thái theo loại: DKH_XacNhan_MH (LayDSHanhDongXacNhan…)
 *  - Lịch sử xác nhận 1 môn: DKH_XacNhan_MH (LayDSDangKy_XacNhan_KetQua)
 *  - Ghi: DKH_XacNhan_MH (Them_DangKy_XacNhan_KetQua) — 1 lần gọi / môn
 * "Mã sản phẩm" xác nhận = ghép id kế hoạch + học phần + người học + kiểu học + thời gian + chương trình
 * của dòng kết quả đăng ký (lấy từ dòng đầu của mỗi môn, như web).
 */

const ACTION_CONFIRM_STATUS = 'DKH_XacNhan_MH/DSA4BRIJIC8pBS4vJhkgIg8pIC8P';
const ACTION_CONFIRM_SAVE = 'DKH_XacNhan_MH/FSkkLB4FIC8mCjgeGSAiDykgLx4KJDUQNCAP';
const ACTION_CONFIRM_LIST = 'DKH_XacNhan_MH/DSA4BRIFIC8mCjgeGSAiDykgLx4KJDUQNCAP';
const CHUCNANG_TRACUU = 'A9CE858670AE453B90BB0A74458EFA34';

export interface ConfirmLookupItem {
  ID: string;
  TEN: string;
}

export interface ConfirmHistoryRow {
  HANHDONG_TEN: string;
  NGUOIXACNHAN_TENDAYDU: string;
  NGAYTAO_DD_MM_YYYY: string;
}

/** Các trường của dòng kết quả đăng ký dùng để ghép mã sản phẩm */
export interface ConfirmSourceRow {
  DANGKY_KEHOACHDANGKY_ID?: string | null;
  DAOTAO_HOCPHAN_ID?: string | null;
  QLSV_NGUOIHOC_ID?: string | null;
  KIEUHOC_ID?: string | null;
  DAOTAO_THOIGIANDAOTAO_ID?: string | null;
  DAOTAO_TOCHUCCHUONGTRINH_ID?: string | null;
}

export interface SaveConfirmResult {
  Success: boolean;
  succeeded: number;
  total: number;
  Message: string;
}

function str(v: unknown): string {
  return v === null || v === undefined ? '' : String(v);
}

class RegistrationConfirmService {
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

  private async callMH<T>(
    action: string,
    payload: Record<string, unknown>,
  ): Promise<{ Success: boolean; Message: string; Data: T | null }> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const iM = 'AzzSystem';
    const body = { iM, strNguoiThucHien_Id: userId, strChucNang_Id: CHUCNANG_TRACUU, ...payload };
    const key = action.substring(action.indexOf('/') + 1);
    const response = await fetch(`${API_HOSTS.dangKyHoc}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
    if (!response.ok) {
      return { Success: false, Message: `Không kết nối được hệ thống (HTTP ${response.status})`, Data: null };
    }
    const j = await response.json().catch(() => null);
    if (!j) return { Success: false, Message: 'Không kết nối được hệ thống', Data: null };
    let data: unknown = j.Data ?? null;
    if (data && typeof data === 'object' && typeof (data as { B?: unknown }).B === 'string') {
      const dec = AD((data as { B: string }).B, iM);
      data = dec ? JSON.parse(dec) : null;
    }
    return { Success: Boolean(j.Success), Message: str(j.Message), Data: data as T | null };
  }

  /** Mã sản phẩm xác nhận của 1 dòng kết quả đăng ký (giống web makeConfirmProductId) */
  makeProductId(r: ConfirmSourceRow): string {
    return `${str(r.DANGKY_KEHOACHDANGKY_ID)}${str(r.DAOTAO_HOCPHAN_ID)}${str(r.QLSV_NGUOIHOC_ID)}${str(
      r.KIEUHOC_ID,
    )}${str(r.DAOTAO_THOIGIANDAOTAO_ID)}${str(r.DAOTAO_TOCHUCCHUONGTRINH_ID)}`;
  }

  /** Loại xác nhận (danh mục DANGKY.XACNHAN.LOAI) */
  async getConfirmTypes(): Promise<ConfirmLookupItem[]> {
    const token = await this.getAuthToken();
    const url = `${API_HOSTS.cms}/CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM?strMaBangDanhMuc=DANGKY.XACNHAN.LOAI&strTieuChiSapXep=&dTrangThai=1`;
    const response = await fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`Không tải được loại xác nhận (HTTP ${response.status})`);
    const j = await response.json().catch(() => null);
    if (!j?.Success) throw new Error(str(j?.Message) || 'Không tải được loại xác nhận');
    const rows: Array<Record<string, unknown>> = Array.isArray(j.Data) ? j.Data : [];
    return rows.map((r) => ({ ID: str(r.ID), TEN: str(r.TEN) })).filter((r) => r.ID);
  }

  /** Trạng thái xác nhận theo loại */
  async getConfirmStatuses(typeId: string): Promise<ConfirmLookupItem[]> {
    if (!typeId) return [];
    const r = await this.callMH<Array<Record<string, unknown>>>(ACTION_CONFIRM_STATUS, {
      strLoaiXacNhan_Id: typeId,
    });
    if (!r.Success) throw new Error(r.Message || 'Không tải được trạng thái xác nhận');
    return (Array.isArray(r.Data) ? r.Data : [])
      .map((x) => ({ ID: str(x.ID), TEN: str(x.TEN) }))
      .filter((x) => x.ID);
  }

  /** Lịch sử xác nhận của 1 môn (mã sản phẩm) */
  async getConfirmHistory(productId: string, typeId: string): Promise<ConfirmHistoryRow[]> {
    if (!productId) return [];
    const r = await this.callMH<Array<Record<string, unknown>>>(ACTION_CONFIRM_LIST, {
      strTuKhoa: '',
      strDuLieuXacNhan: productId,
      strLoaiXacNhan_Id: typeId,
      strNguoiXacNhan_Id: '',
      strHanhDong_Id: '',
      pageIndex: 1,
      pageSize: 100000,
    });
    if (!r.Success) throw new Error(r.Message || 'Không tải được lịch sử xác nhận');
    return (Array.isArray(r.Data) ? r.Data : []).map((x) => ({
      HANHDONG_TEN: str(x.HANHDONG_TEN),
      NGUOIXACNHAN_TENDAYDU: str(x.NGUOIXACNHAN_TENDAYDU),
      NGAYTAO_DD_MM_YYYY: str(x.NGAYTAO_DD_MM_YYYY),
    }));
  }

  /**
   * Ghi xác nhận cho nhiều môn (mỗi mã sản phẩm 1 lần gọi). Mã sản phẩm phải ghép từ chính kết quả
   * đăng ký vừa tải của người học (màn hình truyền vào) — không nhận chuỗi tự gõ.
   */
  async saveConfirms(args: {
    productIds: string[];
    typeId: string;
    statusId: string;
    description?: string;
  }): Promise<SaveConfirmResult> {
    const productIds = [...new Set(args.productIds.filter(Boolean))];
    const total = productIds.length;
    if (!args.typeId || !args.statusId || total === 0) {
      return { Success: false, succeeded: 0, total, Message: 'Thiếu tham số' };
    }
    const userId = await this.getUserId();
    let succeeded = 0;
    let firstError = '';
    for (const pid of productIds) {
      try {
        const r = await this.callMH<unknown>(ACTION_CONFIRM_SAVE, {
          strSanPham_Id: pid,
          strNguoiXacnhan_Id: userId,
          strNoiDung: args.description ?? '',
          strTinhTrang_Id: args.statusId,
          strLoaiXacNhan_Id: args.typeId,
          strHanhDong_Id: args.statusId,
          strDuLieuXacNhan: pid,
        });
        if (r.Success) succeeded++;
        else if (!firstError) firstError = r.Message;
      } catch (e) {
        if (!firstError) firstError = e instanceof Error ? e.message : 'Xác nhận thất bại';
      }
    }
    return { Success: succeeded > 0, succeeded, total, Message: firstError };
  }
}

export const registrationConfirmService = new RegistrationConfirmService();
export default registrationConfirmService;
