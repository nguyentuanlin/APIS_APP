import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

// Interfaces
export interface KeHoachItem {
  ID: string;
  MA: string;
  TEN: string;
  TUNGAY: string;
  DENNGAY: string;
  DAOTAO_THOIGIANDAOTAO_ID: string;
  DAOTAO_THOIGIANDAOTAO_NAM: number;
  DAOTAO_THOIGIANDAOTAO_KY: number;
}

/** File minh chứng (SV_Files/LayDanhSach) — đã tính sẵn tên hiển thị + đường dẫn đầy đủ như web */
export interface FileItem {
  ID: string;
  TEN: string;
  DUONGDAN: string;
}

/** Một dòng phiếu đánh giá (LayDSDRL_CauTrucHienThi + giá trị LayDSKetQua) — như DrlRow của web */
export interface DrlRow {
  /** THANHPHAN_ID */
  id: string;
  name: string;
  /** Có tiêu chí con → dòng tiêu đề nhóm */
  isGroup: boolean;
  /** NHAPTRUCTIEP — SV được nhập điểm tự đánh giá */
  editable: boolean;
  /** THANHPHAN_GIATRI đã lưu */
  value: string;
  /** DRL_KEHOACH_ID của dòng (dùng làm khóa file minh chứng) */
  planId: string;
}

export interface DrlStudentInfo {
  fullName: string;
  semester: string;
  studentCode: string;
  className: string;
  cohort: string;
  faculty: string;
  birthDate: string;
  schoolYear: string;
}

export interface DrlForm {
  rows: DrlRow[];
  info: DrlStudentInfo | null;
  /** File minh chứng theo THANHPHAN_ID */
  files: Record<string, FileItem[]>;
  /** LayDSKetQua lỗi → cảnh báo (ô tự đánh giá để trống KHÔNG có nghĩa là chưa đánh giá) */
  resultWarning: string;
}

export interface DrlSaveResult {
  success: boolean;
  succeeded: number;
  total: number;
  message: string;
}

type DrlEnvelope = { Success?: boolean; Message?: string; Data?: unknown };

const DRL_CONTROLLER = 'XLHV_RL_TinhToan_MH';
const KEY_STRUCTURE = 'DSA4BRIFEw0eAiA0FTM0IgkoJC8VKSgP'; // pkg_diemrenluyen_tinhtoan.LayDSDRL_CauTrucHienThi
const KEY_RESULTS = 'DSA4BRIKJDUQNCAP'; // pkg_diemrenluyen_tinhtoan.LayDSKetQua
const KEY_SAVE = 'FSkkLB4FEw0eAiA0FTM0IgkoJC8VKSgeCiQ1EDQg'; // pkg_diemrenluyen_tinhtoan.Them_DRL_CauTrucHienThi_KetQua
const DRL_CHUC_NANG_ID = 'DAC468818D094C01A36A5FD220EF40BB';
const MAX_VALUE_LENGTH = 50;
const GENERIC_ERROR = 'Không lấy được dữ liệu từ hệ thống đào tạo. Vui lòng thử lại sau.';
const RESULTS_ERROR =
  'Không lấy được kết quả tự đánh giá đã lưu và thông tin sinh viên. Vui lòng tải lại trước khi cập nhật, tránh ghi đè điểm đã nhập';

type Raw = Record<string, unknown>;
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** Lỗi nghiệp vụ (Success=false) — bỏ mã lỗi "x.y||" phía trước như web */
function upstreamMessage(m: unknown, fallback: string): string {
  let t = str(m);
  if (t.includes('||')) t = t.slice(t.lastIndexOf('||') + 2);
  t = t.trim();
  return t || fallback;
}

class ConfirmationService {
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
      console.error('[ConfirmationService] Error getting user ID:', error);
      throw error;
    }
  }

  // Lấy danh sách kế hoạch
  async getKeHoachList(): Promise<KeHoachItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_diemrenluyen_tinhtoan.LayDSKeHoach',
        iM: 'AzzSystem',
        strNguoiThucHien_Id: userId,
        strChucNang_Id: 'DAC468818D094C01A36A5FD220EF40BB',
      };

      const encryptionKey = 'DSA4BRIKJAkuICIp';
      
      const response = await fetch(`${API_HOSTS.xuLyHocVu}/XLHV_RL_TinhToan_MH/${encryptionKey}`, {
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
        console.error('[ConfirmationService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        console.error('[ConfirmationService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách kế hoạch');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        console.error('[ConfirmationService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      const keHoachList = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      
      // console.log('[ConfirmationService] Ke hoach list:', keHoachList.length);
      
      return keHoachList;
    } catch (error) {
      console.error('[ConfirmationService] Error fetching ke hoach:', error);
      throw error;
    }
  }

  // Kiểm tra hoàn thành
  async kiemTraHoanThanh(): Promise<boolean> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'khaosat_kehoach.KiemTraHoanThanh',
        iM: 'AzzSystem',
        strNguoiThucHien_Id: userId,
        strDoiTuongId: userId,
        strMaChucNang: 'LOGIN',
        strChucNang_Id: 'DAC468818D094C01A36A5FD220EF40BB',
      };

      const encryptionKey = 'CigkLBUzIAkuIC8VKSAvKQPP';
      
      const response = await fetch(`${API_HOSTS.tuyenSinh}/TS_KS_KeHoach_MH/${encryptionKey}`, {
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
        return false;
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        return false;
      }

      return decryptedData === '1';
    } catch (error) {
      console.error('[ConfirmationService] Error checking completion:', error);
      return false;
    }
  }

  /** Gọi 1 hàm XLHV_RL_TinhToan_MH: trả envelope, Data.B (nếu có) đã giải mã; lỗi mạng → null */
  private async callDrl(key: string, payload: Record<string, unknown>): Promise<DrlEnvelope | null> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const requestBody = {
        iM: 'AzzSystem',
        strNguoiThucHien_Id: userId,
        strChucNang_Id: DRL_CHUC_NANG_ID,
        ...payload,
      };
      const response = await fetch(`${API_HOSTS.xuLyHocVu}/${DRL_CONTROLLER}/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
      });
      if (!response.ok) return null;
      const temp = (await response.json()) as DrlEnvelope;
      const data = temp?.Data as { B?: unknown } | null | undefined;
      if (data && typeof data === 'object' && typeof data.B === 'string') {
        const decrypted = AD(data.B, requestBody.iM);
        if (!decrypted) return null;
        temp.Data = JSON.parse(decrypted);
      }
      return temp;
    } catch (error) {
      console.error('[ConfirmationService] DRL call error:', error);
      return null;
    }
  }

  /**
   * Phiếu tự đánh giá rèn luyện của 1 kế hoạch (web: fetchDrlForm) — cấu trúc tiêu chí
   * (LayDSDRL_CauTrucHienThi) + điểm đã lưu và thông tin SV (LayDSKetQua) + file minh chứng.
   */
  async getDrlForm(keHoachId: string): Promise<DrlForm> {
    if (!keHoachId) throw new Error('Vui lòng chọn kế hoạch');
    const [structure, results] = await Promise.all([
      this.callDrl(KEY_STRUCTURE, {
        func: 'pkg_diemrenluyen_tinhtoan.LayDSDRL_CauTrucHienThi',
        strDRL_KeHoach_Id: keHoachId,
      }),
      this.callDrl(KEY_RESULTS, {
        func: 'pkg_diemrenluyen_tinhtoan.LayDSKetQua',
        strDRL_KeHoach_Id: keHoachId,
      }),
    ]);
    if (!structure) throw new Error(GENERIC_ERROR);
    if (!structure.Success) throw new Error(upstreamMessage(structure.Message, GENERIC_ERROR));
    const raw: Raw[] = Array.isArray(structure.Data) ? (structure.Data as Raw[]) : [];
    // Dòng là tiêu đề nhóm khi có dòng khác nhận nó làm THANHPHAN_CHA_ID
    const parentIds = new Set(raw.map((r) => r.THANHPHAN_CHA_ID));

    const values = new Map<string, string>();
    let info: DrlStudentInfo | null = null;
    let resultWarning = '';
    if (!results || !results.Success) {
      const detail = results ? upstreamMessage(results.Message, '') : '';
      resultWarning = detail ? `${RESULTS_ERROR} (lỗi: ${detail})` : RESULTS_ERROR;
    } else if (results.Data && typeof results.Data === 'object') {
      const d = results.Data as { rs?: Raw[]; rsThongTin?: Raw[] };
      for (const r of d.rs ?? []) values.set(str(r.THANHPHAN_ID), str(r.THANHPHAN_GIATRI));
      const t = d.rsThongTin?.[0];
      if (t) {
        info = {
          fullName: `${str(t.HODEM)} ${str(t.TEN)}`.trim(),
          semester: str(t.DAOTAO_THOIGIANDAOTAO_KY),
          studentCode: str(t.MASO),
          className: str(t.DAOTAO_LOPQUANLY_TEN),
          cohort: str(t.DAOTAO_KHOADAOTAO_TEN),
          faculty: str(t.DAOTAO_KHOAQUANLY_TEN),
          birthDate: str(t.QLSV_NGUOIHOC_NGAYSINH),
          schoolYear: str(t.DAOTAO_THOIGIANDAOTAO_NAM),
        };
      }
    }

    const rows: DrlRow[] = raw.map((r) => {
      const isGroup = parentIds.has(r.THANHPHAN_ID);
      return {
        id: str(r.THANHPHAN_ID),
        name: str(r.THANHPHAN_TEN),
        isGroup,
        editable: !isGroup && Boolean(r.NHAPTRUCTIEP),
        value: isGroup ? '' : (values.get(str(r.THANHPHAN_ID)) ?? ''),
        // Ghép chuỗi y như JS web cũ (kể cả khi thiếu) để đọc được file đã nộp
        planId: String(r.DRL_KEHOACH_ID),
      };
    });

    // File minh chứng từng tiêu chí: khóa = userId + DRL_KEHOACH_ID + THANHPHAN_ID (như web)
    const files: Record<string, FileItem[]> = {};
    const leaves = rows.filter((r) => !r.isGroup && r.id);
    for (let i = 0; i < leaves.length; i += 6) {
      const chunk = leaves.slice(i, i + 6);
      const lists = await Promise.all(chunk.map((r) => this.getFilesList(r.planId, r.id)));
      chunk.forEach((r, j) => {
        if (lists[j].length > 0) files[r.id] = lists[j];
      });
    }
    return { rows, info, files, resultWarning };
  }

  /**
   * Lưu điểm SV tự đánh giá (web: saveDrlScores) — Them_DRL_CauTrucHienThi_KetQua cho từng ô đã đổi.
   * Chỉ nhận tiêu chí NHAPTRUCTIEP của kế hoạch thuộc người học (tải lại cấu trúc để đối chiếu).
   */
  async saveDrlScores(keHoachId: string, items: { id: string; value: string }[]): Promise<DrlSaveResult> {
    const fail = (message: string): DrlSaveResult => ({ success: false, succeeded: 0, total: 0, message });
    if (items.length === 0) return fail('Không có thay đổi để lưu');
    if (items.some((i) => i.value.length > MAX_VALUE_LENGTH)) {
      return fail(`Mỗi ô điểm tối đa ${MAX_VALUE_LENGTH} ký tự`);
    }
    const plans = await this.getKeHoachList().catch(() => null);
    if (!plans) return fail(GENERIC_ERROR);
    if (!plans.some((p) => p.ID === keHoachId)) return fail('Kế hoạch không hợp lệ');
    const structure = await this.callDrl(KEY_STRUCTURE, {
      func: 'pkg_diemrenluyen_tinhtoan.LayDSDRL_CauTrucHienThi',
      strDRL_KeHoach_Id: keHoachId,
    });
    if (!structure) return fail(GENERIC_ERROR);
    if (!structure.Success) return fail(upstreamMessage(structure.Message, GENERIC_ERROR));
    const raw: Raw[] = Array.isArray(structure.Data) ? (structure.Data as Raw[]) : [];
    const parentIds = new Set(raw.map((r) => r.THANHPHAN_CHA_ID));
    const editable = new Set(
      raw
        .filter((r) => !parentIds.has(r.THANHPHAN_ID) && Boolean(r.NHAPTRUCTIEP))
        .map((r) => str(r.THANHPHAN_ID)),
    );
    const byId = new Map<string, string>();
    for (const it of items) if (editable.has(it.id)) byId.set(it.id, it.value);
    if (byId.size === 0) return fail('Tiêu chí không hợp lệ');

    const userId = await this.getUserId();
    let succeeded = 0;
    let firstError = '';
    for (const [id, value] of byId) {
      const j = await this.callDrl(KEY_SAVE, {
        func: 'pkg_diemrenluyen_tinhtoan.Them_DRL_CauTrucHienThi_KetQua',
        strThanhPhan_Id: id,
        strThanhPhan_GiaTri: value,
        strPhamViApDung_Id: userId,
        strDRL_KeHoach_Id: keHoachId,
      });
      if (j?.Success) succeeded++;
      else if (!firstError) firstError = j ? upstreamMessage(j.Message, 'Lưu thất bại') : GENERIC_ERROR;
    }
    return { success: true, succeeded, total: byId.size, message: firstError };
  }

  /** File minh chứng của 1 tiêu chí (SV_Files/LayDanhSach, GET không mã hóa) */
  async getFilesList(keHoachId: string, thanhPhanId: string): Promise<FileItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      // Khóa dữ liệu = userId + DRL_KEHOACH_ID + THANHPHAN_ID (web cũ edu.system.userId + aData.DRL_KEHOACH_ID + aData.THANHPHAN_ID)
      const dataId = `${userId}${keHoachId}${thanhPhanId}`;

      const response = await fetch(
        `${API_HOSTS.sinhVien}/SV_Files/LayDanhSach?` +
        `action=SV_Files/LayDanhSach&` +
        `strDuLieu_Id=${encodeURIComponent(dataId)}&` +
        `strChucNang_Id=DAC468818D094C01A36A5FD220EF40BB&` +
        `strNguoiThucHien_Id=${userId}&` +
        `_=${Date.now()}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.Success) {
        return [];
      }

      const list: Raw[] = Array.isArray(data.Data) ? data.Data : [];
      // Bỏ bản ghi không có FILEMINHCHUNG; tên = TENHIENTHI hoặc phần sau "/" cuối của đường dẫn
      return list.flatMap((f) => {
        const path = str(f.FILEMINHCHUNG);
        if (!path) return [];
        const rawName = str(f.TENHIENTHI) || path;
        return [
          {
            ID: str(f.ID),
            TEN: rawName.substring(rawName.lastIndexOf('/') + 1) || 'File minh chứng',
            DUONGDAN: /^https?:\/\//i.test(path) ? path : `${API_HOSTS.upload}/${path.replace(/^\/+/, '')}`,
          },
        ];
      });
    } catch (error) {
      console.error('[ConfirmationService] Error fetching files:', error);
      return [];
    }
  }
}

export default new ConfirmationService();
