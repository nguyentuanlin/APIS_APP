import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';
import {
  hsCallMH,
  hsCleanMessage,
  hsFetchDanhMuc,
  hsGetUserId,
  hsRows,
  hsStr,
  hsUploadUrl,
  type HsDanhMucItem,
} from './hsApiService';
import {
  hsAttachFiles,
  hsDeleteFile,
  hsListFiles,
  hsUploadAvatarFile,
  type HsPickedFile,
  type HsStoredFile,
} from './hsUploadService';

// Interface cho thông tin hồ sơ
export interface ProfileInfo {
  ID: string;
  HODEM: string;
  TEN: string;
  MASO: string;
  QLSV_NGUOIHOC_NGAYSINH: string;
  NGAYSINH_NGAY: string;
  NGAYSINH_THANG: string;
  NGAYSINH_NAM: string;
  CMTND_SO: string;
  CMTND_NGAYCAP: string | null;
  CMTND_NOICAP: string | null;
  TTLL_THECANCUOC: string | null;
  GIOITINH_MA: string | null;
  GIOITINH_TEN: string | null;
  DANTOC_MA: string | null;
  DANTOC_TEN: string | null;
  TONGIAO_MA: string | null;
  TONGIAO_TEN: string | null;
  QUOCTICH_MA: string | null;
  QUOCTICH_TEN: string | null;
  NGANH: string;
  MANGANH: string;
  LOP: string;
  KHOADAOTAO: string;
  KHOAQUANLY: string;
  HEDAOTAO: string;
  QLSV_NGUOIHOC_TRANGTHAI: string;
  TTLL_DIENTHOAICANHAN: string | null;
  TTLL_DIENTHOAIGIADINH: string | null;
  TTLL_EMAILCANHAN: string | null;
  DIACHICOQUANCONGTAC: string | null;
  NOIOHIENNAY: string | null;
  HOKHAU_PHUONGXAKHOIXOM: string | null;
  HOKHAU_QUANHUYEN_TEN: string | null;
  HOKHAU_TINHTHANH_TEN: string | null;
  NOISINH_PHUONGXAKHOIXOM: string | null;
  NOISINH_QUANHUYEN_TEN: string | null;
  NOISINH_TINHTHANH_TEN: string | null;
  QUEQUAN_PHUONGXAKHOIXOM: string | null;
  QUEQUAN_QUANHUYEN_TEN: string | null;
  QUEQUAN_TINHTHANH_TEN: string | null;
  ANH: string | null;
  LINKFACEBOOK: string | null;
  TRUONG_PTTH: string | null;
  THANHPHANGIADINH_MA: string | null;
  THANHPHANGIADINH_TEN: string | null;
  DANGDOAN_NGAYVAODOAN: string | null;
  DANGDOAN_NGAYVAODANG: string | null;
  DANGDOAN_NGAYCHINHTHUCVAODANG: string | null;
}

// ===================== Tự nhập hồ sơ (/congsinhvien/profile/tunhaphoso) =====================
// Nguồn: IUNEW-SinhVien src/lib/profile.ts + route api/profile/fields|save|upload-avatar,
// web cũ ApisCongSinhVien/Modules/profile/script/tunhaphoso.js (TuNhapHoSo).

const ACTION_DETAIL_SVCUSTOM = 'SV_Custom/DSA4FSkuLyYVKC8CKSgVKCQ1CS4SLgPP';
const FUNC_DETAIL = 'pkg_hosohocvien.LayThongTinChiTietHoSo';
const ACTION_PLANS = 'SV_KeHoach_MH/DSA4BRIKJAkuICIpDykgMQkuEi4P';
const FUNC_PLANS = 'pkg_hososinhvien_kehoach.LayDSKeHoachNhapHoSo';
const ACTION_TABS = 'SV_KeHoach_MH/DSA4BRIVICMVKS4vJhUoLw8mNC4oCS4i';
const FUNC_TABS = 'pkg_hososinhvien_kehoach.LayDSTabThongTinNguoiHoc';
const ACTION_FIELDS = 'SV_KeHoach_MH/DSA4BRIJLhIuAikuESkkMRIXDykgMQPP';
const FUNC_FIELDS = 'pkg_hososinhvien_kehoach.LayDSHoSoChoPhepSVNhap';
const ACTION_SAVE_FIELD = 'SV_KeHoach_MH/FSkkLB4QDRIXHgokCS4gIikeBTQNKCQ0';
const FUNC_SAVE_FIELD = 'pkg_hososinhvien_kehoach.Them_QLSV_KeHoach_DuLieu';
const ACTION_SAVE_AVATAR = 'SV_HoSoHocVien_MH/EjQgHhANEhceDyY0LigJLiIecAPP';
const FUNC_SAVE_AVATAR = 'pkg_hosohocvien.Sua_QLSV_NguoiHoc_1';
const MA_TINHTHANH = 'CHUN.DMTT';

export type SelfProfileStudent = {
  fullName: string;
  birthDate: string;
  cmnd: string;
  studentCode: string;
  major: string;
  managingClass: string;
  avatarUrl: string;
};

export type ProfilePlan = {
  id: string;
  label: string;
  /** XACNHANTHONGTIN != 0 → ghi vào THONGTINXACMINH; = 0 → sinh viên tự nhập (TRUONGTHONGTIN_GIATRI) */
  confirmationEnabled: boolean;
};

export type ProfileTab = { id: string; name: string };

export type ProfileFieldType = 'TEXT' | 'NUMBER' | 'DATE' | 'LIST' | 'FILE' | 'TINH' | 'HUYEN' | 'XA';

export type ProfileField = {
  id: string;
  tabId: string;
  group: string;
  /** NHOM — ghép bộ TINH/HUYEN/XA */
  nhom: string;
  label: string;
  required: boolean;
  /** KIEUDULIEU gốc (viết hoa) — "" khi không có (web cũ không vẽ ô) */
  rawType: string;
  type: ProfileFieldType;
  length?: number;
  /** DORONG → ô nhiều dòng */
  height?: number;
  editable: boolean;
  value: string;
  confirmedValue: string;
  confirmationStatus: string;
  listCode: string;
  /** THONGTIN5 — id ô LIST con */
  childFieldId: string;
  /** THONGTIN3 — id ô LIST lọc theo tỉnh */
  linkFieldId: string;
};

export type { HsDanhMucItem as ProfileDanhMucItem };

export type SaveFieldResult = { id: string; label: string; success: boolean; message: string };

const FIELD_TYPES: ProfileFieldType[] = ['TEXT', 'NUMBER', 'DATE', 'LIST', 'FILE', 'TINH', 'HUYEN', 'XA'];

class ProfileService {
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
      console.error('[ProfileService] Error getting user ID:', error);
      throw error;
    }
  }

  // Lấy thông tin chi tiết hồ sơ
  async getProfileInfo(): Promise<ProfileInfo> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_hosohocvien.LayThongTinChiTietHoSo',
        iM: 'AzzSystem',
        strId: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '00C591A472C84BB89FB00F18B70C108B',
      };

      const encryptionKey = 'DSA4FSkuLyYVKC8CKSgVKCQ1CS4SLgPP';
      
      const response = await fetch(`${API_HOSTS.sinhVien}/SV_Custom/${encryptionKey}`, {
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
        const errorText = await response.text();
        console.error('[ProfileService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        console.error('[ProfileService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy thông tin hồ sơ');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        console.error('[ProfileService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      const profileData = Array.isArray(apiData) ? apiData[0] : apiData;
      
      // console.log('[ProfileService] Profile data loaded successfully');
      
      return profileData;
    } catch (error) {
      console.error('[ProfileService] Error fetching profile info:', error);
      throw error;
    }
  }
  // ===================== Tự nhập hồ sơ =====================

  /** Thông tin đầu trang (SV_Custom LayThongTinChiTietHoSo) */
  async getSelfProfileStudent(): Promise<SelfProfileStudent | null> {
    const userId = await hsGetUserId();
    type R = {
      HODEM?: string;
      TEN?: string;
      QLSV_NGUOIHOC_NGAYSINH?: string;
      CMTND_SO?: string;
      MASO?: string;
      NGANH?: string;
      LOP?: string;
      ANHCANHANTUUP?: string | null;
    };
    const r = await hsCallMH<R[]>(API_HOSTS.sinhVien, ACTION_DETAIL_SVCUSTOM, { func: FUNC_DETAIL, strId: userId });
    const d = r.Success ? hsRows<R>(r.Data)[0] : undefined;
    if (!d) return null;
    return {
      fullName: `${hsStr(d.HODEM)} ${hsStr(d.TEN)}`.trim(),
      birthDate: hsStr(d.QLSV_NGUOIHOC_NGAYSINH),
      cmnd: hsStr(d.CMTND_SO),
      studentCode: hsStr(d.MASO),
      major: hsStr(d.NGANH),
      managingClass: hsStr(d.LOP),
      avatarUrl: hsUploadUrl(d.ANHCANHANTUUP),
    };
  }

  /** Kế hoạch nhập hồ sơ */
  async getProfilePlans(): Promise<ProfilePlan[]> {
    const userId = await hsGetUserId();
    type R = { ID?: string; MOTA?: string; XACNHANTHONGTIN?: number | string };
    const r = await hsCallMH<R[]>(API_HOSTS.sinhVien, ACTION_PLANS, { func: FUNC_PLANS, strQLSV_NguoiHoc_Id: userId });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được kế hoạch nhập hồ sơ.'));
    return hsRows<R>(r.Data)
      .map((p) => ({
        id: hsStr(p.ID),
        label: hsStr(p.MOTA),
        confirmationEnabled: hsStr(p.XACNHANTHONGTIN ?? '0') !== '0',
      }))
      .filter((p) => p.id);
  }

  /** Nhóm thông tin (tab) + trường thông tin của kế hoạch */
  async getProfilePlanData(planId: string): Promise<{ tabs: ProfileTab[]; fields: ProfileField[] }> {
    const userId = await hsGetUserId();
    const payload = {
      strQLSV_KeHoach_NguoiHoc_Id: planId,
      strQLSV_NguoiHoc_Id: userId,
      strHanhDong_Id: '',
    };
    type T = { ID?: string; TAB_THONGTIN_TEN?: string };
    type F = {
      ID?: string;
      TAB_THONGTIN_ID?: string;
      THUOCNHOM?: string;
      NHOM?: string;
      TEN?: string;
      BATBUOC?: number | string;
      KIEUDULIEU?: string;
      DODAI?: number | string;
      DORONG?: number | string;
      DUOCSUA?: number | string;
      TRUONGTHONGTIN_GIATRI?: string;
      THONGTINXACMINH?: string;
      KETQUAXACNHAN_TEN?: string;
      MABANGDANHMUC?: string;
      THONGTIN3?: string | null;
      THONGTIN5?: string | null;
    };
    const [t, f] = await Promise.all([
      hsCallMH<T[]>(API_HOSTS.sinhVien, ACTION_TABS, { func: FUNC_TABS, ...payload }),
      hsCallMH<F[]>(API_HOSTS.sinhVien, ACTION_FIELDS, { func: FUNC_FIELDS, ...payload }),
    ]);
    if (!t.Success || !f.Success) {
      throw new Error(hsCleanMessage(!t.Success ? t.Message : f.Message, 'Không tải được dữ liệu hồ sơ'));
    }
    const tabs = hsRows<T>(t.Data)
      .map((x) => ({ id: hsStr(x.ID), name: hsStr(x.TAB_THONGTIN_TEN) }))
      .filter((x) => x.id);
    const fields = hsRows<F>(f.Data)
      .filter((x) => hsStr(x.ID))
      .map((x) => {
        const raw = hsStr(x.KIEUDULIEU).toUpperCase();
        const dorong = Number(x.DORONG);
        const dodai = Number(x.DODAI);
        return {
          id: hsStr(x.ID),
          tabId: hsStr(x.TAB_THONGTIN_ID),
          group: hsStr(x.THUOCNHOM),
          nhom: hsStr(x.NHOM),
          label: hsStr(x.TEN),
          required: hsStr(x.BATBUOC) === '1',
          rawType: raw,
          type: (FIELD_TYPES as string[]).includes(raw) ? (raw as ProfileFieldType) : 'TEXT',
          length: x.DODAI && Number.isFinite(dodai) && dodai > 0 ? dodai : undefined,
          height: x.DORONG && Number.isFinite(dorong) && dorong > 0 ? dorong : undefined,
          // Web cũ: DUOCSUA === 0 → chỉ đọc
          editable: !(x.DUOCSUA === 0 || x.DUOCSUA === '0'),
          value: hsStr(x.TRUONGTHONGTIN_GIATRI),
          confirmedValue: hsStr(x.THONGTINXACMINH),
          confirmationStatus: hsStr(x.KETQUAXACNHAN_TEN),
          listCode: hsStr(x.MABANGDANHMUC),
          childFieldId: hsStr(x.THONGTIN5),
          linkFieldId: hsStr(x.THONGTIN3),
        };
      });
    return { tabs, fields };
  }

  /** Danh mục cho ô LIST (theo MABANGDANHMUC) */
  async getProfileCatalog(code: string): Promise<HsDanhMucItem[]> {
    const r = await hsFetchDanhMuc(code);
    return r.Data ?? [];
  }

  /** Tỉnh / huyện / xã (CHUN.DMTT, quan hệ cha-con theo QUANHECHA_ID) */
  async getTinhThanh(): Promise<HsDanhMucItem[]> {
    const r = await hsFetchDanhMuc(MA_TINHTHANH);
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không tải được danh mục tỉnh/thành.'));
    return r.Data ?? [];
  }

  /**
   * Lưu 1 trường (web cũ save_TuNhapHoSo): kế hoạch tự nhập → strTruongThongTin_GiaTri = giá trị mới,
   * strThongTinXacMinh giữ nguyên; ngược lại strThongTinXacMinh = giá trị mới. Ô chỉ đọc (TEXT/NUMBER/DATE)
   * giữ giá trị gốc như route save của web.
   */
  async saveProfileField(
    planId: string,
    field: ProfileField,
    value: string,
    isSelfInput: boolean,
  ): Promise<SaveFieldResult> {
    const userId = await hsGetUserId();
    let v = value;
    if (!field.editable && (field.rawType === 'TEXT' || field.rawType === 'NUMBER' || field.rawType === 'DATE')) {
      v = isSelfInput ? field.value : field.confirmedValue;
    }
    const r = await hsCallMH<unknown>(API_HOSTS.sinhVien, ACTION_SAVE_FIELD, {
      func: FUNC_SAVE_FIELD,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: '',
      strQLSV_KeHoach_NguoiHoc_Id: planId,
      strTruongThongTin_Id: field.id,
      strTruongThongTin_GiaTri: isSelfInput ? v : field.value,
      strThongTinXacMinh: isSelfInput ? field.confirmedValue : v,
    });
    return {
      id: field.id,
      label: field.label,
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Lỗi kết nối'),
    };
  }

  /** Tệp của trường FILE — web cũ lưu ở SV_Files với strDuLieu_Id = userId + id trường */
  async getProfileFieldFiles(fieldId: string): Promise<HsStoredFile[] | null> {
    const userId = await hsGetUserId();
    return hsListFiles(`${userId}${fieldId}`);
  }

  async attachProfileFieldFiles(
    fieldId: string,
    files: HsPickedFile[],
  ): Promise<{ attached: number; failed: { name: string; message: string }[] }> {
    const userId = await hsGetUserId();
    return hsAttachFiles(`${userId}${fieldId}`, files);
  }

  async deleteProfileFieldFile(fileId: string): Promise<{ success: boolean; message: string }> {
    return hsDeleteFile(fileId);
  }

  /** Ảnh đại diện: upload (up_file_v2.ashx) → Sua_QLSV_NguoiHoc_1 {strAnh}; trả URL ảnh mới */
  async uploadAvatar(file: HsPickedFile): Promise<{ success: boolean; url: string; message: string }> {
    const userId = await hsGetUserId();
    const path = await hsUploadAvatarFile(file);
    const r = await hsCallMH<unknown>(API_HOSTS.sinhVien, ACTION_SAVE_AVATAR, {
      func: FUNC_SAVE_AVATAR,
      strQLSV_NguoiHoc_Id: userId,
      strAnh: path,
    });
    return {
      success: r.Success,
      url: hsUploadUrl(path),
      message: r.Success ? 'Đã lưu ảnh đại diện' : hsCleanMessage(r.Message, 'Lưu ảnh đại diện thất bại'),
    };
  }
}

export default new ProfileService();
