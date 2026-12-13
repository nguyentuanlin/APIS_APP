import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

/**
 * Cổng sinh viên > Đăng ký học > Xác nhận nhập học (chọn cơ sở đào tạo học tập)
 * (/congsinhvien/dangkyhoc/xacnhannhaphoc). Đồng bộ IUNEW-SinhVien src/lib/xacnhannhaphoc-sv.ts
 * (legacy xacnhannhaphoc.js v1.0.0.6), PKG_CORE_NhapHoc_ThuTien:
 *  1. LayDS_KeHoach_TheoNguoiHoc
 *  2. LayDS_CSDT_TheoNguoiHoc_KH
 *  3. LayDS_LichSu_XacNhanCoSo
 *  4. Sua_CoSoNhapHoc (ghi)
 */

const A_KH = 'SV_CORE_NhapHoc_ThuTien_MH/DSA4BRIeCiQJLiAiKR4VKSQuDyY0LigJLiIP';
const F_KH = 'PKG_CORE_NhapHoc_ThuTien.LayDS_KeHoach_TheoNguoiHoc';
const A_CS = 'SV_CORE_NhapHoc_ThuTien_MH/DSA4BRIeAhIFFR4VKSQuDyY0LigJLiIeCgkP';
const F_CS = 'PKG_CORE_NhapHoc_ThuTien.LayDS_CSDT_TheoNguoiHoc_KH';
const A_LS = 'SV_CORE_NhapHoc_ThuTien_MH/DSA4BRIeDSgiKRI0HhkgIg8pIC8CLhIu';
const F_LS = 'PKG_CORE_NhapHoc_ThuTien.LayDS_LichSu_XacNhanCoSo';
const A_SAVE = 'SV_CORE_NhapHoc_ThuTien_MH/EjQgHgIuEi4PKSAxCS4i';
const F_SAVE = 'PKG_CORE_NhapHoc_ThuTien.Sua_CoSoNhapHoc';

export interface AdmissionPlan {
  id: string;
  ten: string;
}

export interface AdmissionCampus {
  id: string;
  ten: string;
}

export interface AdmissionHistoryRow {
  thoiGianThucHien: string;
  nguoiThucHien: string;
  coSoDaoTao: string;
}

export interface AdmissionSaveResult {
  Success: boolean;
  Message: string;
}

function str(v: unknown): string {
  return v === null || v === undefined ? '' : String(v);
}

/** yyyyMMddHHmmss (vd 20261016150847) → dd/MM/yyyy HH:mm:ss; khác mẫu → giữ nguyên */
function formatThoiGian(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(v.trim());
  if (!m) return v;
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}:${m[6]}`;
}

class AdmissionConfirmService {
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
    action: string,
    payload: Record<string, unknown>,
  ): Promise<{ Success: boolean; Message: string; Data: T | null }> {
    const token = await this.getAuthToken();
    const iM = 'AzzSystem';
    const body = { iM, ...payload };
    const key = action.substring(action.indexOf('/') + 1);
    const response = await fetch(`${API_HOSTS.sinhVien}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
    if (!response.ok) {
      return { Success: false, Message: `Không kết nối được máy chủ (HTTP ${response.status})`, Data: null };
    }
    const j = await response.json().catch(() => null);
    if (!j) return { Success: false, Message: 'Không kết nối được máy chủ', Data: null };
    let data: unknown = j.Data ?? null;
    if (data && typeof data === 'object' && typeof (data as { B?: unknown }).B === 'string') {
      const dec = AD((data as { B: string }).B, iM);
      data = dec ? JSON.parse(dec) : null;
    }
    return { Success: Boolean(j.Success), Message: str(j.Message), Data: data as T | null };
  }

  async getPlans(): Promise<AdmissionPlan[]> {
    const userId = await this.getUserId();
    const r = await this.call<Array<Record<string, unknown>>>(A_KH, {
      func: F_KH,
      strCore_Person_Id: userId,
      strNguoiThucHien_Id: userId,
    });
    if (!r.Success) throw new Error(r.Message || 'Không tải được kế hoạch nhập học');
    return (Array.isArray(r.Data) ? r.Data : [])
      .map((x) => ({ id: str(x.ID), ten: str(x.TEN_KEHOACH) }))
      .filter((x) => x.id);
  }

  async getCampuses(keHoachId: string): Promise<AdmissionCampus[]> {
    if (!keHoachId) return [];
    const userId = await this.getUserId();
    const r = await this.call<Array<Record<string, unknown>>>(A_CS, {
      func: F_CS,
      strCore_Person_Id: userId,
      strNh_KeHoach_NhapHoc_Id: keHoachId,
      strNguoiThucHien_Id: userId,
    });
    if (!r.Success) throw new Error(r.Message || 'Không tải được danh sách cơ sở đào tạo');
    return (Array.isArray(r.Data) ? r.Data : [])
      .map((x) => ({ id: str(x.ID), ten: str(x.TEN) }))
      .filter((x) => x.id);
  }

  /** Lịch sử xác nhận — giữ thứ tự máy chủ trả (dòng đầu = bản ghi hiệu lực) */
  async getHistory(keHoachId: string): Promise<AdmissionHistoryRow[]> {
    if (!keHoachId) return [];
    const userId = await this.getUserId();
    const r = await this.call<Array<Record<string, unknown>>>(A_LS, {
      func: F_LS,
      strNh_KeHoach_NhapHoc_Id: keHoachId,
      strCore_Person_Id: userId,
      strNguoiThucHien_Id: userId,
    });
    if (!r.Success) throw new Error(r.Message || 'Không tải được lịch sử xác nhận');
    return (Array.isArray(r.Data) ? r.Data : []).map((x) => ({
      thoiGianThucHien: formatThoiGian(str(x.THOIGIANTHUCHIEN ?? x.ThoiGianThucHien)),
      nguoiThucHien: str(x.NGUOITHUCHIEN ?? x.NguoiThucHien),
      coSoDaoTao: str(x.COSODAOTAO ?? x.CoSoDaoTao),
    }));
  }

  /** Xác nhận cơ sở nhập học (Sua_CoSoNhapHoc). Kế hoạch + cơ sở được đối chiếu lại trước khi ghi. */
  async confirm(keHoachId: string, coSoDaoTaoId: string): Promise<AdmissionSaveResult> {
    try {
      if (!keHoachId) return { Success: false, Message: 'Vui lòng chọn kế hoạch nhập học?' };
      if (!coSoDaoTaoId) return { Success: false, Message: 'Vui lòng chọn cơ sở đào tạo học tập?' };
      const plans = await this.getPlans();
      if (!plans.some((k) => k.id === keHoachId)) {
        return { Success: false, Message: 'Kế hoạch nhập học không hợp lệ' };
      }
      const cs = await this.getCampuses(keHoachId);
      if (!cs.some((c) => c.id === coSoDaoTaoId)) {
        return { Success: false, Message: 'Cơ sở đào tạo không hợp lệ' };
      }
      const userId = await this.getUserId();
      const r = await this.call<unknown>(A_SAVE, {
        func: F_SAVE,
        strNh_KeHoach_NhapHoc_Id: keHoachId,
        strCore_Person_Id: userId,
        strDaoTao_CoSoDaoTao_Id: coSoDaoTaoId,
        strNguoiThucHien_Id: userId,
      });
      return { Success: r.Success, Message: r.Message };
    } catch (e) {
      return { Success: false, Message: e instanceof Error ? e.message : 'Xác nhận nhập học thất bại' };
    }
  }
}

export const admissionConfirmService = new AdmissionConfirmService();
export default admissionConfirmService;
