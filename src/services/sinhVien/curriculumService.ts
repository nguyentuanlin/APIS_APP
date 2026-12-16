import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

// Interfaces
export interface ChuongTrinhItem {
  ID: string;
  QLSV_NGUOIHOC_ID: string;
  QLSV_NGUOIHOC_MASO: string;
  QLSV_NGUOIHOC_HODEM: string;
  QLSV_NGUOIHOC_TEN: string;
  DAOTAO_TOCHUCCHUONGTRINH_ID: string;
  DAOTAO_TOCHUCCHUONGTRINH_MA: string;
  DAOTAO_TOCHUCCHUONGTRINH_TEN: string;
  DAOTAO_LOPQUANLY_ID: string;
  DAOTAO_LOPQUANLY_MA: string;
  DAOTAO_LOPQUANLY_TEN: string;
  TONGSOTINCHIQUYDINH: number;
}

export interface KhoiBatBuocItem {
  ID: string;
  KYHIEU: string;
  TEN: string;
  THUTU: number;
  TONGSOHOCPHAN: number;
  TONGSOTINCHI: number;
  TONGSOTINCHITINHPHI: number;
  DAOTAO_TOCHUCCHUONGTRINH_ID: string;
  DAOTAO_KHOIBATBUOC_CHA_ID: string | null;
}

/** Học phần trong chương trình — cột của pkg_kehoach_thongtin.LayDSKS_DaoTao_HocPhan_CT (giống web) */
export interface HocPhanItem {
  ID: string;
  DAOTAO_HOCPHAN_ID: string;
  DAOTAO_TOCHUCCHUONGTRINH_ID?: string;
  DAOTAO_HOCPHAN_MA: string;
  DAOTAO_HOCPHAN_TEN: string;
  KHOIKIENTHUC?: string;
  /** Số tín học phần */
  HOCTRINHAPDUNGHOCTAP?: string | number;
  /** Số tín học phí */
  HOCTRINHAPDUNGTINHHOCPHI?: string | number;
  /** Điều kiện ràng buộc */
  THONGTINQUANHEHOCPHAN?: string;
  DAOTAO_THOIGIAN_KEHOACH?: string;
  DAOTAO_THOIGIAN_THUCTE?: string;
  LAMONTINHDIEMTHEOCHUONGTRINH?: string;
  PHANCONGPHAMVIDAMNHIEM_TEN?: string;
  THUOCTINHHOCPHAN_TEN?: string;
  THUTU?: string | number;
}

/** Phân bổ số tiết theo loại (LT/TH…) — pkg_kehoach_thongtin.LayDSKS_DaoTao_HocPhan_CT_PB */
export interface PhanBoItem {
  ID?: string;
  DAOTAO_HOCPHAN_CT_ID?: string;
  DAOTAO_HOCPHAN_ID?: string;
  LOAIPHANBO_ID?: string;
  LOAIPHANBO_MA?: string;
  LOAIPHANBO_TEN?: string;
  SOTIET?: string | number;
}

/** Khối tự chọn — pkg_kehoach_thongtin.LayDSKS_DaoTao_KhoiTuChon_Don */
export interface KhoiTuChonItem {
  ID: string;
  TEN: string;
  KYHIEU?: string;
  TONGSOHP?: string | number;
  TONGSOTC?: string | number;
  SOHOCPHANQUYDINH?: string | number;
  SOTINCHIQUYDINH?: string | number;
}

class CurriculumService {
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
          const uid = payload.unique_name || payload.sub || payload.userId;
          if (uid) {
            const userId = String(uid).split(';')[0];
            return userId;
          }
        }
      }
      
      throw new Error('No user ID found');
    } catch (error) {
      console.error('[CurriculumService] Error getting user ID:', error);
      throw error;
    }
  }

  // Lấy danh sách chương trình
  async getChuongTrinhList(): Promise<ChuongTrinhItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_dangkyhoc_chung.LayDSChuongTrinh',
        iM: 'AzzSystem',
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '447511AE19614853B3F46E8F6027E4E8',
      };

      const encryptionKey = 'DSA4BRICKTQuLyYVMygvKQPP';
      
      const response = await fetch(`${API_HOSTS.dangKyHoc}/DKH_Chung_MH/${encryptionKey}`, {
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
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách chương trình');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      const chuongTrinhList = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      
      // console.log('[CurriculumService] Chuong trinh list:', chuongTrinhList.length);
      
      return chuongTrinhList;
    } catch (error) {
      console.error('[CurriculumService] Error fetching chuong trinh:', error);
      throw error;
    }
  }

  // Lấy danh sách khối bắt buộc
  async getKhoiBatBuocList(toChucCTId: string): Promise<KhoiBatBuocItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      const requestBody = {
        func: 'pkg_kehoach_thongtin.LayDSKS_DaoTao_KhoiBatBuoc',
        iM: 'AzzSystem',
        strTuKhoa: '',
        strDaoTao_KhoiBatBuoc_Cha_Id: '',
        strDaoTao_ToChucCT_Id: toChucCTId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '447511AE19614853B3F46E8F6027E4E8',
        pageIndex: 1,
        pageSize: 100000,
      };

      const encryptionKey = 'DSA4BRIKEh4FIC4VIC4eCikuKAMgNQM0LiIP';
      
      const response = await fetch(`${API_HOSTS.keHoachChuongTrinh}/KHCT_ThongTin_MH/${encryptionKey}`, {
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
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách khối bắt buộc');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      const khoiList = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      
      // console.log('[CurriculumService] Khoi bat buoc list:', khoiList.length);
      if (khoiList.length > 0) {
        // console.log('[CurriculumService] Sample khoi:', JSON.stringify(khoiList[0], null, 2));
      }
      
      return khoiList;
    } catch (error) {
      console.error('[CurriculumService] Error fetching khoi bat buoc:', error);
      throw error;
    }
  }

  // Lấy danh sách học phần
  async getHocPhanList(toChucCTId: string): Promise<HocPhanItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();

      // Web: ACTION_SUBJECTS (src/lib/programs.ts fetchProgramSubjects). Trước đây app gọi nhầm
      // mã ...CFR4RAwPP (= DS phân bổ số tiết) với tham số sai → ra dòng phân bổ, không ra học phần.
      const requestBody = {
        func: 'pkg_kehoach_thongtin.LayDSKS_DaoTao_HocPhan_CT',
        iM: 'AzzSystem',
        strTuKhoa: '',
        strDaoTao_ThoiGian_KH_Id: '',
        strDaoTao_ThoiGian_TT_Id: '',
        strThuocTinhHocPhan_Id: '',
        strPhanCongPhamViDamNhiem_Id: '',
        strDaoTao_HocPhan_Id: '',
        strDaoTao_ChuongTrinh_Id: toChucCTId,
        strNguoiThucHien_Id: userId,
        strChucNang_Id: '447511AE19614853B3F46E8F6027E4E8',
        pageIndex: 1,
        pageSize: 100000000,
      };

      const encryptionKey = 'DSA4BRIKEh4FIC4VIC4eCS4iESkgLx4CFQPP';
      
      const response = await fetch(`${API_HOSTS.keHoachChuongTrinh}/KHCT_ThongTin_MH/${encryptionKey}`, {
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
      
      if (!decryptedData) {
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      const hocPhanList = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      
      // console.log('[CurriculumService] Hoc phan list:', hocPhanList.length);
      if (hocPhanList.length > 0) {
        // console.log('[CurriculumService] Sample hoc phan:', JSON.stringify(hocPhanList[0], null, 2));
      }
      
      return hocPhanList;
    } catch (error) {
      console.error('[CurriculumService] Error fetching hoc phan:', error);
      throw error;
    }
  }

  /** Gọi 1 hàm KHCT_ThongTin_MH, trả mảng đã giải mã */
  private async callKhctList<T>(
    encryptionKey: string,
    payload: Record<string, unknown>,
    errorMessage: string,
  ): Promise<T[]> {
    const token = await this.getAuthToken();
    const userId = await this.getUserId();
    const requestBody = {
      iM: 'AzzSystem',
      strNguoiThucHien_Id: userId,
      strChucNang_Id: '447511AE19614853B3F46E8F6027E4E8',
      ...payload,
    };
    const response = await fetch(`${API_HOSTS.keHoachChuongTrinh}/KHCT_ThongTin_MH/${encryptionKey}`, {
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
      throw new Error(temp.Message || errorMessage);
    }
    const decryptedData = AD(temp.Data.B, requestBody.iM);
    if (!decryptedData) {
      throw new Error('Không thể giải mã dữ liệu');
    }
    const apiData = JSON.parse(decryptedData);
    return Array.isArray(apiData) ? apiData : (apiData.Data || []);
  }

  // Phân bổ số tiết theo loại cho toàn chương trình (web: fetchAllAllocations)
  async getPhanBoList(toChucCTId: string, hocPhanId = ''): Promise<PhanBoItem[]> {
    try {
      return await this.callKhctList<PhanBoItem>(
        'DSA4BRIKEh4FIC4VIC4eCS4iESkgLx4CFR4RAwPP',
        {
          func: 'pkg_kehoach_thongtin.LayDSKS_DaoTao_HocPhan_CT_PB',
          strTuKhoa: '',
          strDaoTao_HocPhan_Id: hocPhanId,
          strDaoTao_ToChucCT_Id: toChucCTId,
          strLoaiPhanBo_Id: '',
          pageIndex: 1,
          pageSize: 10000000,
        },
        'Lỗi khi lấy phân bổ số tiết',
      );
    } catch (error) {
      console.error('[CurriculumService] Error fetching phan bo:', error);
      throw error;
    }
  }

  // Khối tự chọn (web: fetchOptionalBlocks)
  async getKhoiTuChonList(toChucCTId: string): Promise<KhoiTuChonItem[]> {
    try {
      return await this.callKhctList<KhoiTuChonItem>(
        'DSA4BRIKEh4FIC4VIC4eCikuKBU0AikuLx4FLi8P',
        {
          func: 'pkg_kehoach_thongtin.LayDSKS_DaoTao_KhoiTuChon_Don',
          strTuKhoa: '',
          strDaoTao_KTuChon_Don_Cha_Id: '',
          strDaoTao_ToChucCT_Id: toChucCTId,
          strLoaiLuaChon_Id: '',
          pageIndex: 1,
          pageSize: 100000,
        },
        'Lỗi khi lấy danh sách khối tự chọn',
      );
    } catch (error) {
      console.error('[CurriculumService] Error fetching khoi tu chon:', error);
      throw error;
    }
  }
}

export default new CurriculumService();
