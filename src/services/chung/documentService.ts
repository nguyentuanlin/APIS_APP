import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS, API_HOST } from '../../config/apiHosts';

export interface VanBanItem {
  ID: string;
  TENVANBAN: string;
  SOHIEU?: string;
  NGAYBANHANH?: string;
}

export interface VanBanFile {
  ID?: string;
  FILEMINHCHUNG?: string;
  DUONGDAN?: string;
  TENHIENTHI?: string;
  TEN?: string;
}

class DocumentService {
  private async getAuthToken(): Promise<string> {
    const token = await AsyncStorage.getItem('access_token');
    if (!token) throw new Error('No authentication token');
    return token;
  }

  private async getUserId(): Promise<string> {
    const userDataStr = await AsyncStorage.getItem('userData');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      if (userData.sub) return userData.sub.split(';')[0];
    }
    throw new Error('No user ID');
  }

  async getVanBanList(): Promise<VanBanItem[]> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const encryptionKey = 'DSA4BRIVKC8VNCIeFyAvAyAv';
    const requestBody = {
      func: 'pkg_tintuc.LayDSTinTuc_VanBan',
      iM: 'AzzSystem',
      strNguoiThucHien_Id: userId,
      strChucNang_Id: '',
      strLoaiVanBan_Id: '',
    };
    // TS_TinTuc_MH: tiền tố TS → quanlytuyensinhapi (như actionToUrl của web)
    const response = await fetch(
      `${API_HOSTS.quanLyTuyenSinh}/TS_TinTuc_MH/${encryptionKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), encryptionKey),
        }),
      }
    );
    if (!response.ok) {
      throw new Error(
        response.status === 401 || response.status === 403
          ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
          : `Máy chủ trường trả lỗi (HTTP ${response.status})`
      );
    }
    const temp = await response.json();
    if (!temp.Success) throw new Error(temp.Message || 'Không lấy được danh sách văn bản');
    // Data có thể đã mã hoá (Data.B) hoặc là mảng thường
    if (Array.isArray(temp.Data)) return temp.Data;
    if (!temp.Data?.B) return [];
    const decrypted = AD(temp.Data.B, requestBody.iM);
    if (!decrypted) return [];
    const apiData = JSON.parse(decrypted);
    return Array.isArray(apiData) ? apiData : apiData.Data || [];
  }

  /**
   * Tệp đính kèm đầu tiên của văn bản — GET TT_Files/LayDanhSach (tiền tố TT → tintucapi như web;
   * trước đây gọi nhầm quanlytuyensinhapi → 404). Đường dẫn = FILEMINHCHUNG || DUONGDAN, ghép gốc upload.
   */
  async getFile(vanBanId: string): Promise<{ url: string; name: string } | null> {
    try {
      const token = await this.getAuthToken();
      const url = `${API_HOST}/tintucapi/api/TT_Files/LayDanhSach?strDuLieu_Id=${encodeURIComponent(vanBanId)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return null;
      const json = await response.json();
      if (!json.Success) return null;
      const files: VanBanFile[] = Array.isArray(json.Data) ? json.Data : [];
      if (files.length === 0) return null;
      const f = files[0];
      const raw = String(f.FILEMINHCHUNG || f.DUONGDAN || '').trim();
      if (!raw) return null;
      const fileUrl = /^https?:\/\//i.test(raw) ? raw : `${API_HOSTS.upload}/${raw.replace(/^\/+/, '')}`;
      return { url: fileUrl, name: f.TENHIENTHI || raw.split('/').pop() || '' };
    } catch (e) {
      console.warn('[Document] getFile error:', e);
      return null;
    }
  }

  async getFileUrl(vanBanId: string): Promise<string | null> {
    return (await this.getFile(vanBanId))?.url ?? null;
  }
}

export const documentService = new DocumentService();
export default documentService;
