import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

// Function để đợi token sẵn sàng
const waitForToken = async (maxAttempts = 10, delay = 500): Promise<string> => {
  for (let i = 0; i < maxAttempts; i++) {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      return token;
    }
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw new Error('Token không sẵn sàng sau khi đợi');
};

// Interface từ API thực tế
export interface DiemKetThucHocPhan {
  ID: string;
  NAMHOC: string; // "2025_2026"
  HOCKY: number;
  DIEM: number;
  DIEMQUYDOI: number | null;
  DIEMCHU: string;
  MAHOCPHAN: string;
  TENHOCPHAN: string;
  SOTINCHI: number;
  LANHOC: number;
  LANTHI: number;
  KETQUA: string; // "Đạt" hoặc "Không đạt"
  GHICHU?: string;
}

export interface DiemTrungBinhChung {
  NAMHOC: string;
  HOCKY: number;
  SOTINCHI: number;
  DIEMTRUNGBINH_HE10: number;
  DIEMTRUNGBINH_HE4: number;
  DIEMTRUNGBINH_TICHLUY_HE10: number;
  DIEMTRUNGBINH_TICHLUY_HE4: number;
}

export interface GradeApiResponse {
  Success: boolean;
  Message: string;
  Data: {
    rsDiemKetThucHocPhan: DiemKetThucHocPhan[];
    rsDiemTrungBinhChung: DiemTrungBinhChung[];
    rsThongTinNguoiHoc: any[];
    rsDiemThanhPhan: any[];
    rsDiemMoiNhat: any[];
    rsHocPhanChuaHoanThanh: any[];
    rsKhoiKienThucBatBuoc: any[];
    rsKhoiKienThucBatBuocHocPhan: any[];
    rsKhoiKienThucTuChonDon: any[];
    rsKhoiKienThucTuChonDonHocPhan: any[];
    rsKhoiKienThucTuChonKep: any[];
    rsKhoiKienThucTuChonKepHocPhan: any[];
    arrThanhPhan: string[];
  };
}

// Interface cho học phần chưa hoàn thành (học lại)
export interface HocPhanChuaHoanThanh {
  ID: string;
  DAOTAO_HOCPHAN_ID: string;
  DAOTAO_HOCPHAN_MA: string;
  DAOTAO_HOCPHAN_TEN: string;
  DAOTAO_HOCPHAN_HOCTRINH: number;
  NAMHOC: string;
  HOCKY: number;
  LANHOC: number;
  LANTHI: number;
  DIEM: number;
  DIEMQUYDOI: number;
  DIEMQUYDOI_TEN: string;
  DANHGIA_MA: string;
  DANHGIA_TEN: string;
  GHICHU: string | null;
  DIEM_DANHSACHHOC_TEN: string;
}

// Interface cho điểm thành phần của 1 học phần (LayDSDiemThanhPhanTheoTKHP)
export interface ComponentScoreItem {
  componentName: string;
  score: string;
  attempt: string;
  examAttempt: string;
}

// Interface cho UI
export interface GradeItem {
  ID?: string;
  STT: number;
  MAHOCPHAN: string;
  TENHOCPHAN: string;
  SOTINCHI: number;
  LANHOC: number;
  LANTHI: number;
  DIEMHE10: number | null;
  DIEMHE4: number | null;
  DIEMCHU: string;
  DANHGIA: string;
  GHICHU: string;
}

export interface SemesterGrade {
  NAMHOC: string;
  HOCKY: number;
  DANHSACHDIEM: GradeItem[];
  TONGSO_TINCHI: number;
  SOTINCHI_TICHLUY: number;
  DIEMTRUNGBINH_HE10: number;
  DIEMTRUNGBINH_HE4: number;
  DIEMTRUNGBINH_TICHLUY_HE10: number;
  DIEMTRUNGBINH_TICHLUY_HE4: number;
}

export interface GradeStatistics {
  TONGSO_TINCHI: number;
  SOTINCHI_TICHLUY: number;
  DIEMTRUNGBINH_HE10: number;
  DIEMTRUNGBINH_HE4: number;
  DIEMTRUNGBINH_TICHLUY_HE10: number;
  DIEMTRUNGBINH_TICHLUY_HE4: number;
}

export interface GradeResponse {
  DANHSACH_HOCKY: SemesterGrade[];
  THONGKE: GradeStatistics;
  HOCPHAN_CHUAHOANTHANH: HocPhanChuaHoanThanh[];
}

// Interface cho Khối kiến thức
export interface KhoiKienThucItem {
  MAKHOI: string;
  TENKHOI: string;
  DAOTAO_HOCPHAN_ID: string;
  DAOTAO_HOCPHAN_MA: string;
  DAOTAO_HOCPHAN_TEN: string;
  DAOTAO_HOCPHAN_HOCTRINH: number;
  DIEM: string | null;
  DIEMQUYDOI: string | null;
  DIEMQUYDOI_MA: string | null;
  DIEMQUYDOI_TEN: string | null;
  DANHGIA_MA: string | null;
  DANHGIA_TEN: string | null;
  KETQUA: number | null;
  HOCPHANTHUA: number;
}

export interface KhoiTongHop {
  MAKHOI: string;
  TENKHOI: string;
  TONGSOTINCHICUAKHOI: number;
  SOBATBUOC: number;
  SODATICHLUY: number | null;
  SOTINCHINO: number;
}

export interface KhoiKienThucResponse {
  rsChiTiet: KhoiKienThucItem[];
  rsTongHop: KhoiTongHop[];
}

export interface QuyetDinh {
  LOAIQUYETDINH_ID: string;
  LOAIQUYETDINH_TEN: string;
  SOQUYETDINH: string;
  NGAYQUYETDINH: string;
  NGAYHIEULUC: string;
  NOIDUNG: string;
}

export interface VanBangChungChi {
  ID: string;
  PHANLOAI_ID: string;
  PHANLOAI_TEN: string;
  CHUONGTRINH_TEN: string;
  XEPLOAI_ID: string;
  XEPLOAI_TEN: string;
  SOHIEUBANG: string;
  SOVAOSOCAPBANG: string;
  QLSV_NGUOIHOC_ID: string;
  QLSV_NGUOIHOC_MASO: string;
  QLSV_NGUOIHOC_HODEM: string;
  QLSV_NGUOIHOC_TEN: string;
}

export interface CanhBaoHocVu {
  ID?: string;
  THOIGIAN?: string;
  MUCXULY?: string;
  MUCXULY_TEN?: string;
  CHUONGTRINH?: string;
  CHUONGTRINH_TEN?: string;
  LOP?: string;
  LOP_TEN?: string;
  GHICHU?: string;
  NGAYTAO?: string;
  NAMHOC?: string;
  HOCKY?: string;
}

export interface DiemRenLuyen {
  ID: string;
  QLSV_NGUOIHOC_ID: string;
  QLSV_NGUOIHOC_MASO: string;
  QLSV_NGUOIHOC_TEN: string;
  QLSV_NGUOIHOC_HODEM: string;
  DAOTAO_TOCHUCCHUONGTRINH_ID: string;
  DAOTAO_TOCHUCCHUONGTRINH_MA: string;
  DAOTAO_TOCHUCCHUONGTRINH_TEN: string;
  DAOTAO_LOPQUANLY_ID: string;
  DIEM: number;
  DIEMQUYDOI: number;
  XEPLOAI_ID: string;
  XEPLOAI_MA: string;
  XEPLOAI_TEN: string;
  THOIGIAN?: string;
  THOIGIAN_THUTU?: number;
  DAOTAO_THOIGIANDAOTAO_ID?: string;
}

export interface DiemRenLuyenResponse {
  rsKy: DiemRenLuyen[];
  rsNam: DiemRenLuyen[];
  rsToanKhoa: DiemRenLuyen[];
}

class GradeService {
  private cacheKey = 'grade_data_cache_v2';
  private standardDataCacheKey = 'grade_standard_data_cache';
  private cacheExpiry = 30 * 60 * 1000; // 30 phút
  private componentScoresCache = new Map<string, ComponentScoreItem[]>();
  private gradesInFlight: Promise<GradeResponse> | null = null;

  private async getAuthToken(): Promise<string> {
    try {
      let token = await AsyncStorage.getItem('access_token');
      
      if (!token) {
        token = await waitForToken();
      }
      
      return token;
    } catch (error) {
      console.error('[GradeService] ❌ Error getting token:', error);
      throw new Error('Không tìm thấy token xác thực');
    }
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
          const uniqueName = payload.unique_name || payload.sub || payload.userId;
          if (uniqueName) {
            const userId = String(uniqueName).split(';')[0];
            return userId;
          }
        }
      }
      
      throw new Error('Không tìm thấy user ID');
    } catch (error) {
      console.error('[GradeService] ❌ Error getting user ID:', error);
      throw new Error('Không tìm thấy user ID. Vui lòng đăng nhập lại.');
    }
  }

  private async getChuongTrinhId(): Promise<string> {
    try {
      const studentInfoStr = await AsyncStorage.getItem('cached_student_info');
      if (studentInfoStr) {
        const cached = JSON.parse(studentInfoStr);
        if (cached.data?.DAOTAO_TOCHUCCHUONGTRINH_ID) {
          return cached.data.DAOTAO_TOCHUCCHUONGTRINH_ID;
        }
      }

      // Cache rỗng -> fetch student info để có chuongTrinhId
      // (Oracle procedure crash ORA-24338 nếu strDaoTao_ChuongTrinh_Id rỗng)
      const { scheduleService } = await import('./scheduleService');
      const info = await scheduleService.getStudentInfo();
      return info?.DAOTAO_TOCHUCCHUONGTRINH_ID || '';
    } catch (error) {
      console.warn('[GradeService] ⚠️ Could not get program ID:', error);
      return '';
    }
  }

  // Load dữ liệu chuẩn từ API để tăng tốc độ
  private async loadStandardData(): Promise<void> {
    try {
      // Kiểm tra cache dữ liệu chuẩn
      const cached = await AsyncStorage.getItem(this.standardDataCacheKey);
      if (cached) {
        const { timestamp } = JSON.parse(cached);
        const now = Date.now();
        
        // Cache dữ liệu chuẩn lâu hơn (24 giờ)
        if (now - timestamp < 24 * 60 * 60 * 1000) {
          // console.log('[GradeService] Using cached standard data');
          return;
        }
      }

      // console.log('[GradeService] Loading standard data...');
      
      const token = await this.getAuthToken();
      
      const response = await fetch(
        `${API_HOSTS.cms}/CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM?strMaBangDanhMuc=CHUN.DMTT&strTieuChiSapXep=&dTrangThai=1`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        
        // Cache dữ liệu chuẩn
        await AsyncStorage.setItem(
          this.standardDataCacheKey,
          JSON.stringify({
            data,
            timestamp: Date.now(),
          })
        );
        
        // console.log('[GradeService] Standard data loaded and cached');
      }
    } catch (error) {
      console.warn('[GradeService] Could not load standard data:', error);
      // Không throw error vì đây chỉ là optimization
    }
  }

  async getGrades(chuongTrinhIdOverride?: string): Promise<GradeResponse> {
    try {
      // Kiểm tra cache trước
      const cached = await this.getCachedData();
      if (cached) {
        return cached;
      }

      // Gộp các request getGrades() đang chạy song song
      if (this.gradesInFlight) {
        return await this.gradesInFlight;
      }

      this.gradesInFlight = (async () => {
        try {
          // Lấy song song token, userId và chuongTrinhId (bỏ qua loadStandardData không dùng để giảm độ trễ)
          const [token, userId, chuongTrinhId] = await Promise.all([
            this.getAuthToken(),
            this.getUserId(),
            chuongTrinhIdOverride
              ? Promise.resolve(chuongTrinhIdOverride)
              : this.getChuongTrinhId(),
          ]);

          const requestBody = {
            func: 'pkg_congthongtin_hssv_thongtin.KetQuaHocTapCaNhan',
            iM: 'AzzSystem',
            strChucNang_Id: '458922CCB7064213A3D94F7511852261',
            strQLSV_NguoiHoc_Id: userId,
            strNguoiThucHien_Id: userId,
            strDaoTao_ChuongTrinh_Id: chuongTrinhId,
          };

          // Tên mới của KetQuaHocTapCaNhan (tên cũ CiQ1EDQgCS4iFSAxAiAPKSAv bị lộ, máy chủ có thể chặn) — như cổng SV mới
          const encryptionKey = 'Fwiwit8SgTXObSGajWbQ3X6P';

          const response = await fetch(`${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`, {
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
            console.error('[GradeService] Response error:', errorText);
            throw new Error(`HTTP error! status: ${response.status}`);
          }

          const temp = await response.json();

          if (!temp.Success) {
            throw new Error(temp.Message || 'Lỗi khi lấy điểm');
          }

          // Giải mã dữ liệu từ response
          const decryptedData = AD(temp.Data.B, requestBody.iM);

          if (!decryptedData) {
            throw new Error('Không thể giải mã dữ liệu điểm');
          }

          const apiData = JSON.parse(decryptedData);

          // Transform dữ liệu từ API sang format UI
          const transformedData = this.transformApiData(apiData);

          // Cache dữ liệu
          await this.cacheData(transformedData);
          return transformedData;
        } finally {
          this.gradesInFlight = null;
        }
      })();

      return await this.gradesInFlight;
    } catch (error) {
      console.error('[GradeService] Error fetching grades:', error);
      throw error;
    }
  }

  private transformApiData(data: any): GradeResponse {
      // Nhóm điểm theo năm học và học kỳ
      const semesterMap = new Map<string, SemesterGrade>();

      const grades = data.rsDiemKetThucHocPhan || [];
      const avgData = data.rsDiemTrungBinhChung || [];

      grades.forEach((item: any) => {
        const key = `${item.NAMHOC}_${item.HOCKY}`;

        if (!semesterMap.has(key)) {
          semesterMap.set(key, {
            NAMHOC: item.NAMHOC,
            HOCKY: item.HOCKY,
            DANHSACHDIEM: [],
            TONGSO_TINCHI: 0,
            SOTINCHI_TICHLUY: 0,
            DIEMTRUNGBINH_HE10: 0,
            DIEMTRUNGBINH_HE4: 0,
            DIEMTRUNGBINH_TICHLUY_HE10: 0,
            DIEMTRUNGBINH_TICHLUY_HE4: 0,
          });
        }

        const semester = semesterMap.get(key)!;

        // Lấy số tín chỉ từ DAOTAO_HOCPHAN_HOCTRINH
        const tinChi = item.DAOTAO_HOCPHAN_HOCTRINH || 0;

        const parsedDiem =
          item.DIEM !== null && item.DIEM !== undefined && String(item.DIEM).trim() !== ''
            ? Number(item.DIEM)
            : null;
        const parsedDiem4 =
          item.DIEMQUYDOI !== null && item.DIEMQUYDOI !== undefined && String(item.DIEMQUYDOI).trim() !== ''
            ? Number(item.DIEMQUYDOI)
            : null;

        semester.DANHSACHDIEM.push({
          ID: item.ID ? String(item.ID) : undefined,
          STT: semester.DANHSACHDIEM.length + 1,
          MAHOCPHAN: item.DAOTAO_HOCPHAN_MA || '',
          TENHOCPHAN: item.DAOTAO_HOCPHAN_TEN || '',
          SOTINCHI: tinChi,
          LANHOC: item.LANHOC || 1,
          LANTHI: item.LANTHI || 1,
          DIEMHE10: parsedDiem !== null && !Number.isNaN(parsedDiem) ? parsedDiem : null,
          DIEMHE4: parsedDiem4 !== null && !Number.isNaN(parsedDiem4) ? parsedDiem4 : null,
          DIEMCHU: item.DIEMQUYDOI_TEN || '-',
          DANHGIA: item.DANHGIA_TEN || '',
          GHICHU: item.GHICHU || '',
        });
      });

      // Filter điểm theo học kỳ - khớp logic web diemhoc.js:326+
      // Điều kiện chung cho per-semester:
      //   DAOTAO_THOIGIANDAOTAO_ID !== null (record của 1 kỳ cụ thể)
      //   THUOCTINHLANTINH === 0
      //   DOTHOC === null
      //   PHAMVITONGHOPDIEM_TEN === 'HOCKY' (cả TRUNGBINHCHUNG lẫn TRUNGBINHTICHLUY đều dùng HOCKY)
      const findSemesterAvg = (
        namHoc: string,
        hocKy: number,
        loai: 'TRUNGBINHCHUNG' | 'TRUNGBINHTICHLUY',
        thangDiem: '10' | '4'
      ) => avgData.find(
        (item: any) =>
          item.DAOTAO_THOIGIANDAOTAO_ID !== null &&
          item.THUOCTINHLANTINH === 0 &&
          item.DOTHOC === null &&
          item.PHAMVITONGHOPDIEM_TEN === 'HOCKY' &&
          item.LOAIDIEMTRUNGBINH_MA === loai &&
          item.THANGDIEM_MA === thangDiem &&
          item.NAMHOC === namHoc &&
          item.DAOTAO_THOIGIANDAOTAO_KY == hocKy
      );

      semesterMap.forEach((semester) => {
        const namHoc = semester.NAMHOC;
        const hocKy = semester.HOCKY;

        const tbcHK_10 = findSemesterAvg(namHoc, hocKy, 'TRUNGBINHCHUNG', '10');
        const tbcHK_4 = findSemesterAvg(namHoc, hocKy, 'TRUNGBINHCHUNG', '4');
        const tlHK_10 = findSemesterAvg(namHoc, hocKy, 'TRUNGBINHTICHLUY', '10');
        const tlHK_4 = findSemesterAvg(namHoc, hocKy, 'TRUNGBINHTICHLUY', '4');

        // Tổng tín chỉ của học kỳ (lấy từ TRUNGBINHCHUNG hệ 10)
        semester.TONGSO_TINCHI = tbcHK_10?.TONGSOTINCHI || 0;
        // Tổng số tín chỉ tích lũy đến hết kỳ (lấy từ TRUNGBINHTICHLUY hệ 10)
        semester.SOTINCHI_TICHLUY = tlHK_10?.TONGSOTINCHI || 0;
        // Điểm TB chung của kỳ
        semester.DIEMTRUNGBINH_HE10 = tbcHK_10?.DIEMTRUNGBINH || 0;
        semester.DIEMTRUNGBINH_HE4 = tbcHK_4?.DIEMTRUNGBINH || 0;
        // Điểm TB tích lũy đến hết kỳ
        semester.DIEMTRUNGBINH_TICHLUY_HE10 = tlHK_10?.DIEMTRUNGBINH || 0;
        semester.DIEMTRUNGBINH_TICHLUY_HE4 = tlHK_4?.DIEMTRUNGBINH || 0;
      });

      // Sắp xếp theo năm học và học kỳ (mới nhất trước)
      const sortedSemesters = Array.from(semesterMap.values()).sort((a, b) => {
        const yearA = parseInt(a.NAMHOC.split('_')[0]);
        const yearB = parseInt(b.NAMHOC.split('_')[0]);
        if (yearA !== yearB) return yearB - yearA;
        return b.HOCKY - a.HOCKY;
      });

      // Filter điểm toàn khóa - khớp logic web diemhoc.js:235-253
      // Record toàn khóa = DAOTAO_THOIGIANDAOTAO_ID === null (không thuộc kỳ cụ thể)
      const findToanKhoa = (
        loai: 'TRUNGBINHCHUNG' | 'TRUNGBINHTICHLUY',
        thangDiem: '10' | '4'
      ) => avgData.find(
        (item: any) =>
          item.DAOTAO_THOIGIANDAOTAO_ID === null &&
          item.THUOCTINHLANTINH === 0 &&
          item.LOAIDIEMTRUNGBINH_MA === loai &&
          item.THANGDIEM_MA === thangDiem
      );

      const toanKhoa_10 = findToanKhoa('TRUNGBINHCHUNG', '10');
      const toanKhoa_4 = findToanKhoa('TRUNGBINHCHUNG', '4');
      const tichLuy_10 = findToanKhoa('TRUNGBINHTICHLUY', '10');
      const tichLuy_4 = findToanKhoa('TRUNGBINHTICHLUY', '4');

      // console.log('[GradeService] Stats from API:', {
      //   mainStats: toanKhoa_4 ? {
      //     TONGSOTINCHI: toanKhoa_4.TONGSOTINCHI,
      //     SOTCDAT: toanKhoa_4.SOTCDAT,
      //   } : null,
      //   toanKhoa_10: toanKhoa_10 ? {
      //     DIEMTRUNGBINH: toanKhoa_10.DIEMTRUNGBINH,
      //   } : null,
      //   toanKhoa_4: toanKhoa_4 ? {
      //     DIEMTRUNGBINH: toanKhoa_4.DIEMTRUNGBINH,
      //   } : null,
      //   tichLuy_10: tichLuy_10 ? {
      //     DIEMTRUNGBINH: tichLuy_10.DIEMTRUNGBINH,
      //     SOTCDAT: tichLuy_10.SOTCDAT,
      //   } : null,
      //   tichLuy_4: tichLuy_4 ? {
      //     DIEMTRUNGBINH: tichLuy_4.DIEMTRUNGBINH,
      //     SOTCDAT: tichLuy_4.SOTCDAT,
      //   } : null,
      // });

      // Transform học phần chưa hoàn thành từ API
      const hocPhanChuaHoanThanh: HocPhanChuaHoanThanh[] = (data.rsHocPhanChuaHoanThanh || []).map((item: any) => ({
        ID: item.ID,
        DAOTAO_HOCPHAN_ID: item.DAOTAO_HOCPHAN_ID,
        DAOTAO_HOCPHAN_MA: item.DAOTAO_HOCPHAN_MA,
        DAOTAO_HOCPHAN_TEN: item.DAOTAO_HOCPHAN_TEN,
        DAOTAO_HOCPHAN_HOCTRINH: item.DAOTAO_HOCPHAN_HOCTRINH,
        NAMHOC: item.NAMHOC,
        HOCKY: item.HOCKY,
        LANHOC: item.LANHOC,
        LANTHI: item.LANTHI,
        DIEM: item.DIEM,
        DIEMQUYDOI: item.DIEMQUYDOI,
        DIEMQUYDOI_TEN: item.DIEMQUYDOI_TEN,
        DANHGIA_MA: item.DANHGIA_MA,
        DANHGIA_TEN: item.DANHGIA_TEN,
        GHICHU: item.GHICHU,
        DIEM_DANHSACHHOC_TEN: item.DIEM_DANHSACHHOC_TEN || '',
      }));

      return {
        DANHSACH_HOCKY: sortedSemesters,
        THONGKE: {
          // Tổng tín chỉ đã đăng ký toàn khóa (web: lblTongTinChi ← TRUNGBINHCHUNG hệ 10 .TONGSOTINCHI)
          TONGSO_TINCHI: toanKhoa_10?.TONGSOTINCHI || 0,
          // Tổng tín chỉ tích lũy toàn khóa (web: lblTichLuy ← TRUNGBINHTICHLUY hệ 10 .TONGSOTINCHI)
          SOTINCHI_TICHLUY: tichLuy_10?.TONGSOTINCHI || 0,
          DIEMTRUNGBINH_HE10: toanKhoa_10?.DIEMTRUNGBINH || 0,
          DIEMTRUNGBINH_HE4: toanKhoa_4?.DIEMTRUNGBINH || 0,
          DIEMTRUNGBINH_TICHLUY_HE10: tichLuy_10?.DIEMTRUNGBINH || 0,
          DIEMTRUNGBINH_TICHLUY_HE4: tichLuy_4?.DIEMTRUNGBINH || 0,
        },
        HOCPHAN_CHUAHOANTHANH: hocPhanChuaHoanThanh,
      };
    }

  async getGradesBySemester(namHoc: string, hocKy: number): Promise<SemesterGrade | null> {
    try {
      const allGrades = await this.getGrades();
      const semester = allGrades.DANHSACH_HOCKY.find(
        (s) => s.NAMHOC === namHoc && s.HOCKY === hocKy
      );
      return semester || null;
    } catch (error) {
      console.error('[GradeService] Error fetching semester grades:', error);
      throw error;
    }
  }

  async refreshGrades(): Promise<GradeResponse> {
    try {
      await this.clearCache();
      this.componentScoresCache.clear();
      await AsyncStorage.removeItem(this.standardDataCacheKey);
      return await this.getGrades();
    } catch (error) {
      throw error;
    }
  }

  // Lấy kết quả tích lũy theo khối
  async getKhoiKienThuc(): Promise<KhoiKienThucResponse> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const chuongTrinhId = await this.getChuongTrinhId();

      const requestBody = {
        func: 'pkg_congthongtin_hssv_thongtin.LayKetQuaTichLuyTheoKhoi',
        iM: 'AzzSystem',
        strChucNang_Id: '458922CCB7064213A3D94F7511852261',
        strQLSV_NguoiHoc_Id: userId,
        strNguoiThucHien_Id: userId,
        strDaoTao_ChuongTrinh_Id: chuongTrinhId,
      };

      const encryptionKey = 'DSA4CiQ1EDQgFSgiKQ00OBUpJC4KKS4o';
      
      const response = await fetch(`${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`, {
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
        throw new Error(temp.Message || 'Lỗi khi lấy khối kiến thức');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);
      
      if (!decryptedData) {
        throw new Error('Không thể giải mã dữ liệu khối kiến thức');
      }

      const apiData = JSON.parse(decryptedData);
      
      return {
        rsChiTiet: apiData.rsChiTiet || [],
        rsTongHop: apiData.rsTongHop || [],
      };
    } catch (error) {
      console.error('[GradeService] Error fetching khoi kien thuc:', error);
      throw error;
    }
  }

  private async getCachedData(): Promise<GradeResponse | null> {
    try {
      const cached = await AsyncStorage.getItem(this.cacheKey);
      if (!cached) return null;

      const { data, timestamp } = JSON.parse(cached);
      const now = Date.now();

      if (now - timestamp > this.cacheExpiry) {
        // console.log('[GradeService] Cache expired');
        await this.clearCache();
        return null;
      }

      return data;
    } catch (error) {
      console.error('[GradeService] Error reading cache:', error);
      return null;
    }
  }

  private async cacheData(data: GradeResponse): Promise<void> {
    try {
      const cacheObject = {
        data,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(this.cacheKey, JSON.stringify(cacheObject));
      // console.log('[GradeService] Data cached successfully');
    } catch (error) {
      console.error('[GradeService] Error caching data:', error);
    }
  }

  private async clearCache(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.cacheKey);
      // console.log('[GradeService] Cache cleared');
    } catch (error) {
      console.error('[GradeService] Error clearing cache:', error);
    }
  }

  // Lấy chi tiết điểm thành phần của 1 dòng điểm tổng kết học phần
  async getComponentScores(tongKetId: string): Promise<ComponentScoreItem[]> {
    if (!tongKetId) return [];
    const cached = this.componentScoresCache.get(tongKetId);
    if (cached) return cached;

    const token = await this.getAuthToken();
    const userId = await this.getUserId();

    const requestBody = {
      func: 'pkg_congthongtin_hssv_thongtin.LayDSDiemThanhPhanTheoTKHP',
      iM: 'AzzSystem',
      strChucNang_Id: '458922CCB7064213A3D94F7511852261',
      strNguoiThucHien_Id: userId,
      strDiem_NguoiHoc_TongKet_Id: tongKetId,
    };

    const encryptionKey = 'DSA4BRIFKCQsFSkgLykRKSAvFSkkLhUKCREP';

    const response = await fetch(`${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        A: AE(JSON.stringify(requestBody), encryptionKey),
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const temp = await response.json();
    if (!temp.Success) {
      throw new Error(temp.Message || 'Không lấy được điểm thành phần');
    }

    let rows: any[] = [];
    if (temp.Data?.B) {
      const decrypted = AD(temp.Data.B, requestBody.iM);
      if (decrypted) {
        const parsed = JSON.parse(decrypted);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.Data) ? parsed.Data : [];
      }
    } else if (Array.isArray(temp.Data)) {
      rows = temp.Data;
    }

    const mapped: ComponentScoreItem[] = rows.map((r: any) => ({
      componentName: String(r.DIEM_THANHPHANDIEM_TEN ?? '').trim() || 'Thành phần',
      score: r.DIEM !== null && r.DIEM !== undefined ? String(r.DIEM) : '-',
      attempt: String(r.LANHOC ?? '1'),
      examAttempt: String(r.LANTHI ?? '1'),
    }));

    this.componentScoresCache.set(tongKetId, mapped);
    return mapped;
  }

  // Helper methods
  formatGrade(grade: number | string | null | undefined): string {
    if (grade === null || grade === undefined || grade === '') {
      return '-';
    }
    if (typeof grade === 'number') {
      return Number.isNaN(grade) ? '-' : grade.toFixed(2);
    }
    const trimmed = grade.toString().trim();
    return trimmed === '' ? '-' : trimmed;
  }

  getAcademicRank(gpa4?: number | null): { label: string; color: string; bg: string } {
    if (gpa4 === null || gpa4 === undefined || Number.isNaN(gpa4) || gpa4 <= 0) {
      return { label: 'Chưa xếp loại', color: '#64748B', bg: '#F1F5F9' };
    }
    if (gpa4 >= 3.6) return { label: 'Xuất sắc', color: '#047857', bg: '#D1FAE5' };
    if (gpa4 >= 3.2) return { label: 'Giỏi', color: '#1D4ED8', bg: '#DBEAFE' };
    if (gpa4 >= 2.5) return { label: 'Khá', color: '#0369A1', bg: '#E0F2FE' };
    if (gpa4 >= 2.0) return { label: 'Trung bình', color: '#B45309', bg: '#FEF3C7' };
    return { label: 'Yếu / Cảnh báo', color: '#B91C1C', bg: '#FEE2E2' };
  }

  getGradeColor(diemChu: string): string {
    switch ((diemChu || '').trim().toUpperCase()) {
      case 'A+':
      case 'A':
        return '#10B981'; // Green
      case 'B+':
      case 'B':
        return '#2563EB'; // Blue
      case 'C+':
      case 'C':
        return '#D97706'; // Amber
      case 'D+':
      case 'D':
        return '#EA580C'; // Orange
      case 'F':
        return '#DC2626'; // Red
      default:
        return '#64748B'; // Slate
    }
  }

  getPassStatus(danhGia: string): { text: string; color: string; passed?: boolean } {
    const raw = (danhGia || '').trim();
    if (!raw) return { text: 'Chưa có', color: '#64748B' };
    const norm = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (
      norm.includes('khong dat') ||
      norm.includes('chua dat') ||
      norm.includes('truot') ||
      norm.includes('hoc lai') ||
      norm.includes('thi lai') ||
      norm.includes('cam thi')
    ) {
      return { text: raw, color: '#DC2626', passed: false };
    }
    if (norm.includes('dat') || norm.includes('hoan thanh') || norm.includes('qua')) {
      return { text: raw, color: '#059669', passed: true };
    }
    return { text: raw, color: '#64748B' };
  }

  // Lấy danh sách quyết định cá nhân
  async getQuyetDinh(): Promise<QuyetDinh[]> {
    try {
      // console.log('[GradeService] Getting quyet dinh...');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      // console.log('[GradeService] User ID:', userId.substring(0, 8) + '...');

      const requestBody = {
        func: 'pkg_congthongtin_hssv_thongtin.LayDSQDCaNhan',
        iM: 'AzzSystem',
        strNguoiDung_Id: userId,
        strChucNang_Id: '458922CCB7064213A3D94F7511852261',
        strNguoiThucHien_Id: userId,
      };

      const encryptionKey = 'DSA4BRIQBQIgDykgLwPP';
      
      // console.log('[GradeService] Calling API...');

      const response = await fetch(
        `${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`,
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

      // console.log('[GradeService] Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GradeService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      // console.log('[GradeService] Response success:', temp.Success);

      if (!temp.Success) {
        console.error('[GradeService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách quyết định');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);

      if (!decryptedData) {
        console.error('[GradeService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      
      // console.log('[GradeService] API Data type:', Array.isArray(apiData) ? 'Array' : 'Object');
      // console.log('[GradeService] Full API Data:', JSON.stringify(apiData, null, 2));
      
      // API trả về trực tiếp array, không phải object có key Data
      const decisions = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      // console.log('[GradeService] Got decisions:', decisions.length, 'items');
      
      return decisions;
    } catch (error) {
      console.error('[GradeService] Error fetching quyet dinh:', error);
      throw error;
    }
  }

  // Lấy danh sách văn bằng - chứng chỉ
  async getVanBangChungChi(): Promise<VanBangChungChi[]> {
    try {
      // console.log('[GradeService] Getting van bang chung chi...');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      // console.log('[GradeService] User ID:', userId.substring(0, 8) + '...');

      const requestBody = {
        func: 'pkg_congthongtin_hssv_thongtin.LayDSTN_KetQua_CongNhan_VB',
        iM: 'AzzSystem',
        strNguoiDung_Id: userId,
        strChucNang_Id: '458922CCB7064213A3D94F7511852261',
        strNguoiThucHien_Id: userId,
      };

      const encryptionKey = 'DSA4BRIVDx4KJDUQNCAeAi4vJg8pIC8eFwMP';
      
      // console.log('[GradeService] Calling API...');

      const response = await fetch(
        `${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`,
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

      // console.log('[GradeService] Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GradeService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      // console.log('[GradeService] Response success:', temp.Success);

      if (!temp.Success) {
        console.error('[GradeService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách văn bằng - chứng chỉ');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);

      if (!decryptedData) {
        console.error('[GradeService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      
      // console.log('[GradeService] API Data type:', Array.isArray(apiData) ? 'Array' : 'Object');
      // console.log('[GradeService] Full API Data:', JSON.stringify(apiData, null, 2));
      
      // API trả về trực tiếp array hoặc object có key Data
      const certificates = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      // console.log('[GradeService] Got certificates:', certificates.length, 'items');
      
      return certificates;
    } catch (error) {
      console.error('[GradeService] Error fetching van bang chung chi:', error);
      throw error;
    }
  }

  // Lấy danh sách cảnh báo học vụ
  async getCanhBaoHocVu(): Promise<CanhBaoHocVu[]> {
    try {
      // console.log('[GradeService] Getting canh bao hoc vu...');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const chuongTrinhId = await this.getChuongTrinhId();
      
      //console.log('[GradeService] User ID:', userId.substring(0, 8) + '...');
     // console.log('[GradeService] ChuongTrinh ID:', chuongTrinhId.substring(0, 8) + '...');

      const requestBody = {
        func: 'pkg_congthongtin_hssv_thongtin.LayDSKetQuaXuLyHocVu',
        iM: 'AzzSystem',
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: chuongTrinhId,
        strChucNang_Id: '458922CCB7064213A3D94F7511852261',
        strNguoiThucHien_Id: userId,
      };

      const encryptionKey = 'DSA4BRIKJDUQNCAZNA04CS4iFzQP';
      
      // console.log('[GradeService] Calling API...');

      const response = await fetch(
        `${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`,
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

      // console.log('[GradeService] Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GradeService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      // console.log('[GradeService] Response success:', temp.Success);

      if (!temp.Success) {
        console.error('[GradeService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách cảnh báo học vụ');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);

      if (!decryptedData) {
        console.error('[GradeService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      
     // console.log('[GradeService] API Data type:', Array.isArray(apiData) ? 'Array' : 'Object');
    //console.log('[GradeService] Full API Data:', JSON.stringify(apiData, null, 2));
      
      // API trả về trực tiếp array hoặc object có key Data
      const warnings = Array.isArray(apiData) ? apiData : (apiData.Data || []);
      console.log('[GradeService] Got warnings:', warnings.length, 'items');
      
      return warnings;
    } catch (error) {
      console.error('[GradeService] Error fetching canh bao hoc vu:', error);
      throw error;
    }
  }

  // Lấy kết quả rèn luyện
  async getDiemRenLuyen(): Promise<DiemRenLuyenResponse> {
    try {
      // console.log('[GradeService] Getting diem ren luyen...');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      // Web (lib/grades.ts fetchConduct) truyền chương trình đang chọn — trước đây app gửi null
      const chuongTrinhId = await this.getChuongTrinhId();

      // console.log('[GradeService] User ID:', userId.substring(0, 8) + '...');

      const requestBody = {
        func: 'pkg_congthongtin_hssv_thongtin.LayKQRenLuyenCaNhan',
        iM: 'AzzSystem',
        strQLSV_NguoiHoc_Id: userId,
        strDaoTao_ChuongTrinh_Id: chuongTrinhId,
        strChucNang_Id: '458922CCB7064213A3D94F7511852261',
        strNguoiThucHien_Id: userId,
      };

      const encryptionKey = 'DSA4ChATJC8NNDgkLwIgDykgLwPP';
      
      // console.log('[GradeService] Calling API...');

      const response = await fetch(
        `${API_HOSTS.sinhVien}/SV_ThongTin_MH/${encryptionKey}`,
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

      // console.log('[GradeService] Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GradeService] Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      // console.log('[GradeService] Response success:', temp.Success);

      if (!temp.Success) {
        console.error('[GradeService] API error:', temp.Message);
        throw new Error(temp.Message || 'Lỗi khi lấy điểm rèn luyện');
      }

      const decryptedData = AD(temp.Data.B, requestBody.iM);

      if (!decryptedData) {
        console.error('[GradeService] Cannot decrypt data');
        throw new Error('Không thể giải mã dữ liệu');
      }

      const apiData = JSON.parse(decryptedData);
      
      //console.log('[GradeService] Full API Data:', JSON.stringify(apiData, null, 2));
      
      // API trả về trực tiếp object với rsKy, rsNam, rsToanKhoa
      const result = {
        rsKy: apiData.rsKy || [],
        rsNam: apiData.rsNam || [],
        rsToanKhoa: apiData.rsToanKhoa || [],
      };
      
      // console.log('[GradeService] Got diem ren luyen:', {
      //   ky: result.rsKy.length,
      //   nam: result.rsNam.length,
      //   toanKhoa: result.rsToanKhoa.length,
      // });
      
      return result;
    } catch (error) {
      console.error('[GradeService] Error fetching diem ren luyen:', error);
      throw error;
    }
  }

  /**
   * Xóa toàn bộ cache điểm (RAM + AsyncStorage) khi đăng xuất hoặc đổi tài khoản
   */
  async clearCache(): Promise<void> {
    try {
      this.componentScoresCache.clear();
      this.gradesInFlight = null;
      await AsyncStorage.multiRemove([
        this.cacheKey,
        'grade_data_cache',
        this.standardDataCacheKey,
      ]);
    } catch (error) {
      console.warn('[GradeService] Could not clear grade cache:', error);
    }
  }
}

export const gradeService = new GradeService();
