import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

const BASE_URL = API_HOSTS.quanLyTuyenSinh;

// Cache configuration
const CACHE_DURATION = 10 * 60 * 1000; // 10 phút
const CACHE_KEYS = {
  NEWS_LIST: 'cached_news_list',
  NEWS_CATEGORIES: 'cached_news_categories',
};

// IDs theo từng cổng. Web NewLogin / loginVT phân biệt SV vs CB bằng strChung_UngDung_Id
// (UUID của ứng dụng trong bảng Chung_UngDung) và strChucNang_Id (UUID của chức năng "Tin tức"
// trong bảng Chung_ChucNang). Cùng endpoint TS_TinTuc_MH, server tự lọc tin theo 2 trường này.
const PORTAL_IDS = {
  student: {
    ungDungId: '80CF9E16C2D74F46A1ECE73B7C119A8F',
    chucNangTinTucId: '15346B6F33834D7897591527289DB0F8',
  },
  lecturer: {
    ungDungId: 'B0B172E252D24251A5E650D38AC901A2',
    chucNangTinTucId: '2CBC5A21E2184DC191542E8C4F3408FE',
  },
} as const;

const getPortalIds = async (): Promise<{ ungDungId: string; chucNangTinTucId: string }> => {
  try {
    const raw = await AsyncStorage.getItem('userData');
    if (raw) {
      const u = JSON.parse(raw);
      if (u?.userPortal === 'lecturer') return PORTAL_IDS.lecturer;
    }
  } catch {}
  return PORTAL_IDS.student;
};

// Utility function để đợi token sẵn sàng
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

// Types cho API responses
export interface NewsItem {
  ID: string;
  TIEUDE: string;
  MOTA: string | null;
  /** Bản mới của trường có thể không trả nội dung trong danh sách → lấy qua getNewsContent */
  NOIDUNG: string | null;
  NGAYTAO: string;
  NGAYTAO_DD_MM_YYYY: string;
  NGAYTAO_YYYYMMDDHH24MISSFF3: string;
  NGUOITAO_ID: string;
  NGUOITAO_TAIKHOAN: string;
  NGUOITAO_TENDAYDU: string;
  CHUNG_UNGDUNG_ID: string;
  CHUNG_UNGDUNG_TEN: string;
  CHUYENMUC_ID: string | null;
  CHUYENMUC_MA: string | null;
  CHUYENMUC_TEN: string | null;
  DAOTAO_COCAUTOCHUC_ID: string;
  DAOTAO_COCAUTOCHUC_MA: string;
  DAOTAO_COCAUTOCHUC_TEN: string;
  DUONGDANANHHIENTHI: string | null;
  HIEULUC: number;
  NGAYBATDAU: string | null;
  NGAYKETTHUC: string | null;
  TIEUDIEM: number; // 1: Tin tiêu điểm, 0: Tin thường
}

export interface NewsComment {
  ID: string;
  TINTUC_BANGTIN_ID: string;
  NGUOITAO_ID: string;
  NGUOIDUNG_ID: string | null;
  NGUOIDUNG_TAIKHOAN: string | null;
  NGUOIDUNG_TENDAYDU: string | null;
  NOIDUNG: string;
  NGAYTAO: string;
  NGAYTAO_YYYYMMDDHH24MISSFF3: string;
}

/** Tệp đính kèm tin (SV_Files/LayDanhSach như fetchNewsFiles của web) */
export interface NewsFile {
  id: string;
  name: string;
  url: string;
}

export interface NewsCategory {
  ID: string;
  TEN: string;
}

interface ApiResponse<T> {
  Data: T[];
  Message: string;
  Success: boolean;
  Pager: string | null;
  Id: any;
}

interface CachedData<T> {
  data: T;
  timestamp: number;
}

/** yyyy-mm-dd → dd/mm/yyyy (trường nhận dạng datepicker cũ); dạng khác giữ nguyên */
const toUpstreamDate = (v?: string): string => {
  const s = (v ?? '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
};

/** Data của phản hồi _MH: mã hoá (Data.B) hoặc mảng thường */
const decodeList = <T,>(data: unknown, iM: string, errMsg: string): T[] => {
  if (Array.isArray(data)) return data as T[];
  const b = data && typeof data === 'object' ? (data as { B?: unknown }).B : undefined;
  if (typeof b !== 'string') return [];
  const decoded = AD(b, iM);
  if (!decoded) throw new Error(errMsg);
  const parsed = JSON.parse(decoded);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
};

class NewsService {
  private newsCache: CachedData<NewsItem[]> | null = null;
  private categoriesCache: CachedData<NewsCategory[]> | null = null;

  private async getAuthToken(): Promise<string> {
    try {
      let token = await AsyncStorage.getItem('access_token');
      
      if (!token) {
        token = await waitForToken();
      }
      
      return token;
    } catch (error) {
      console.error('[NewsService] ❌ Error getting token:', error);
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
      console.error('[NewsService] ❌ Error getting user ID:', error);
      throw new Error('Không tìm thấy user ID. Vui lòng đăng nhập lại.');
    }
  }

  /**
   * Kiểm tra cache có hợp lệ không
   */
  private isCacheValid<T>(cachedData: CachedData<T> | null): boolean {
    if (!cachedData) return false;
    return Date.now() - cachedData.timestamp < CACHE_DURATION;
  }

  /**
   * Lưu cache vào AsyncStorage
   */
  private async saveCacheToStorage<T>(key: string, data: T): Promise<void> {
    try {
      const cachedData: CachedData<T> = {
        data,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(key, JSON.stringify(cachedData));
    } catch (error) {
      console.warn('[NewsService] ⚠️ Failed to save cache:', error);
    }
  }

  /**
   * Lấy cache từ AsyncStorage
   */
  private async getCacheFromStorage<T>(key: string): Promise<CachedData<T> | null> {
    try {
      const cached = await AsyncStorage.getItem(key);
      if (!cached) return null;
      
      const cachedData: CachedData<T> = JSON.parse(cached);
      return this.isCacheValid(cachedData) ? cachedData : null;
    } catch (error) {
      console.warn('[NewsService] ⚠️ Failed to get cache:', error);
      return null;
    }
  }

  /**
   * Lấy danh sách tin tức
   */
  async getNewsList(params?: {
    keyword?: string;
    fromDate?: string;
    toDate?: string;
    categoryId?: string;
    departmentId?: string;
    isImportant?: number; // 1: Tin quan trọng, -1: Tất cả
    isActive?: number; // 1: Hiệu lực, -1: Tất cả
    pageIndex?: number;
    pageSize?: number;
    forceRefresh?: boolean;
  }): Promise<NewsItem[]> {
    try {
      const hasFilters = !!(
        params &&
        (params.keyword ||
          params.fromDate ||
          params.toDate ||
          params.categoryId ||
          params.departmentId ||
          params.isImportant !== undefined ||
          params.isActive !== undefined ||
          params.pageIndex !== undefined ||
          params.pageSize !== undefined)
      );

      // Kiểm tra cache nếu không có filter và không ép tải lại
      if (!hasFilters && !params?.forceRefresh) {
        if (this.newsCache && this.isCacheValid(this.newsCache)) {
          return this.newsCache.data;
        }

        const storageCache = await this.getCacheFromStorage<NewsItem[]>(CACHE_KEYS.NEWS_LIST);
        if (storageCache) {
          this.newsCache = storageCache;
          return storageCache.data;
        }
      }

      // console.log('[NewsService] 🌐 Fetching news list from API');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      // console.log('[NewsService] 🔑 Token:', token ? 'exists' : 'missing');
      // console.log('[NewsService] 👤 User ID:', userId);
      
      const ids = await getPortalIds();
      const requestBody = {
        func: 'pkg_tintuc.LayDSTinTuc_BangTin_NguoiDung',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strChung_UngDung_Id: ids.ungDungId,
        strTuKhoa: params?.keyword || '',
        // Trường nhận dd/mm/yyyy (web đổi từ yyyy-mm-dd)
        strTuNgay: toUpstreamDate(params?.fromDate),
        strDenNgay: toUpstreamDate(params?.toDate),
        strChuyenMuc_Id: params?.categoryId || '',
        strDaoTao_CoCauToChuc_Id: params?.departmentId || '',
        dTinQuanTrong: params?.isImportant ?? -1,
        dHieuLuc: params?.isActive ?? 1,
        pageIndex: params?.pageIndex || 1,
        pageSize: params?.pageSize || 10000,
      };
      
      // console.log('[NewsService] 📦 Request body:', requestBody);
      
      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/DSA4BRIVKC8VNCIeAyAvJhUoLx4PJjQuKAU0LyYP`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), 'DSA4BRIVKC8VNCIeAyAvJhUoLx4PJjQuKAU0LyYP')
        }),
      });

      // console.log('[NewsService] 📡 Response status:', response.status);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      // console.log('[NewsService] 📥 Response success:', temp.Success);
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách tin tức');
      }

      const newsData = decodeList<NewsItem>(temp.Data, requestBody.iM, 'Không thể giải mã dữ liệu tin tức');
      // console.log('[NewsService] ✅ News data parsed:', newsData.length, 'items');
      
      // Lưu vào cache nếu không có filter
      if (!hasFilters) {
        this.newsCache = {
          data: newsData,
          timestamp: Date.now(),
        };
        await this.saveCacheToStorage(CACHE_KEYS.NEWS_LIST, newsData);
      }

      return newsData;
    } catch (error) {
      console.error('[NewsService] ❌ Error fetching news list:', error);
      throw error;
    }
  }

  /**
   * Lấy danh sách đơn vị cung cấp nguồn (categories/departments)
   */
  async getNewsCategories(forceRefresh = false): Promise<NewsCategory[]> {
    try {
      if (!forceRefresh) {
        if (this.categoriesCache && this.isCacheValid(this.categoriesCache)) {
          return this.categoriesCache.data;
        }

        const storageCache = await this.getCacheFromStorage<NewsCategory[]>(CACHE_KEYS.NEWS_CATEGORIES);
        if (storageCache) {
          this.categoriesCache = storageCache;
          return storageCache.data;
        }
      }

      // console.log('[NewsService] 🌐 Fetching categories from API');
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      const ids = await getPortalIds();
      const requestBody = {
        func: 'pkg_tintuc.LayDSDonViCungCapNguon',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strQLSV_NguoiHoc_Id: userId,
      };
      
      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/DSA4BRIFLi8XKAI0LyYCIDEPJjQuLwPP`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), 'DSA4BRIFLi8XKAI0LyYCIDEPJjQuLwPP')
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách đơn vị');
      }

      const categoriesData = decodeList<NewsCategory>(temp.Data, requestBody.iM, 'Không thể giải mã dữ liệu đơn vị');
      
      this.categoriesCache = {
        data: categoriesData,
        timestamp: Date.now(),
      };
      await this.saveCacheToStorage(CACHE_KEYS.NEWS_CATEGORIES, categoriesData);

      return categoriesData;
    } catch (error) {
      console.error('[NewsService] ❌ Error fetching categories:', error);
      throw error;
    }
  }

  /**
   * Lấy chi tiết tin tức theo ID
   */
  async getNewsDetail(newsId: string): Promise<NewsItem | null> {
    try {
      // Tìm trong cache trước
      if (this.newsCache && this.isCacheValid(this.newsCache)) {
        const news = this.newsCache.data.find(item => item.ID === newsId);
        if (news) return news;
      }

      // Nếu không có trong cache, lấy toàn bộ danh sách
      const newsList = await this.getNewsList();
      return newsList.find(item => item.ID === newsId) || null;
    } catch (error) {
      console.error('[NewsService] ❌ Error fetching news detail:', error);
      throw error;
    }
  }

  /**
   * Nội dung đầy đủ của 1 tin — pkg_tintuc.LayTinTuc_BangTin_ChiTiet (web fetchNewsDetail: bản mới
   * của trường lấy nội dung tin theo chi tiết, danh sách chỉ để hiển thị). Lỗi → null (dùng NOIDUNG
   * trong danh sách làm dự phòng như web).
   */
  async getNewsContent(newsId: string): Promise<string | null> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const ids = await getPortalIds();
      const key = 'DSA4FSgvFTQiHgMgLyYVKC8eAikoFSgkNQPP';
      const requestBody = {
        func: 'pkg_tintuc.LayTinTuc_BangTin_ChiTiet',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTinTuc_BangTin_Id: newsId,
      };
      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
      });
      if (!response.ok) return null;
      const temp = await response.json();
      if (!temp.Success || !temp.Data) return null;
      const raw =
        typeof temp.Data.B === 'string' ? JSON.parse(AD(temp.Data.B, requestBody.iM) || 'null') : temp.Data;
      const d = (Array.isArray(raw) ? raw[0] : raw) as Partial<NewsItem> | null;
      return d?.NOIDUNG ?? null;
    } catch (error) {
      console.warn('[NewsService] ⚠️ Error fetching news content:', error);
      return null;
    }
  }

  /**
   * Tệp đính kèm của tin — GET sinhvienapi SV_Files/LayDanhSach?strDuLieu_Id=<id tin> (như web).
   */
  async getNewsFiles(newsId: string): Promise<NewsFile[]> {
    try {
      const token = await this.getAuthToken();
      const url = `${API_HOSTS.sinhVien}/SV_Files/LayDanhSach?strDuLieu_Id=${encodeURIComponent(newsId)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return [];
      const json = await response.json();
      if (!json?.Success || !Array.isArray(json.Data)) return [];
      return (json.Data as Array<{ ID?: string; TENHIENTHI?: string; DUONGDAN?: string }>)
        .map((f) => ({
          id: String(f.ID ?? ''),
          name: f.TENHIENTHI || 'File đính kèm',
          url: f.DUONGDAN ? this.getImageUrl(f.DUONGDAN) || '' : '',
        }))
        .filter((f) => f.url);
    } catch (error) {
      console.warn('[NewsService] ⚠️ Error fetching news files:', error);
      return [];
    }
  }

  /**
   * Lọc tin tiêu điểm
   */
  async getFeaturedNews(): Promise<NewsItem[]> {
    try {
      const newsList = await this.getNewsList();
      return newsList.filter(item => item.TIEUDIEM === 1);
    } catch (error) {
      console.error('[NewsService] ❌ Error fetching featured news:', error);
      throw error;
    }
  }

  /**
   * Format ngày tháng
   */
  formatDate(dateString: string): string {
    // Input: "20240916133711" hoặc "16/09/2024"
    if (dateString.includes('/')) {
      return dateString;
    }
    
    const year = dateString.substring(0, 4);
    const month = dateString.substring(4, 6);
    const day = dateString.substring(6, 8);
    return `${day}/${month}/${year}`;
  }

  /**
   * Format thời gian tương đối (vd: "2 ngày trước")
   */
  getRelativeTime(dateString: string): string {
    try {
      let date: Date;
      
      if (dateString.includes('/')) {
        const [day, month, year] = dateString.split('/');
        date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      } else {
        const year = parseInt(dateString.substring(0, 4));
        const month = parseInt(dateString.substring(4, 6)) - 1;
        const day = parseInt(dateString.substring(6, 8));
        date = new Date(year, month, day);
      }

      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays === 0) return 'Hôm nay';
      if (diffDays === 1) return 'Hôm qua';
      if (diffDays < 7) return `${diffDays} ngày trước`;
      if (diffDays < 30) return `${Math.floor(diffDays / 7)} tuần trước`;
      if (diffDays < 365) return `${Math.floor(diffDays / 30)} tháng trước`;
      return `${Math.floor(diffDays / 365)} năm trước`;
    } catch (error) {
      return dateString;
    }
  }

  /**
   * Lấy URL ảnh đầy đủ
   */
  getImageUrl(imagePath: string | null): string | null {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    
    // API trả về path dạng: "ApisTinTuc/Avatar/unsave_xxx.jpg" (có thể có "/" đầu)
    return `${API_HOSTS.upload}/${imagePath.replace(/^\/+/, '')}`;
  }

  /**
   * Lấy danh sách bình luận của tin tức
   */
  async getNewsComments(newsId: string): Promise<NewsComment[]> {
    try {
      // console.log('[NewsService] 💬 getNewsComments called for newsId:', newsId);
      
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      // console.log('[NewsService] 🔑 Token:', token ? 'exists' : 'missing');
      // console.log('[NewsService] 👤 User ID:', userId);
      
      const ids = await getPortalIds();
      const requestBody = {
        func: 'pkg_tintuc.LayDSTinTuc_BangTin_BinhLuan',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTinTuc_BangTin_Id: newsId,
        strNguoiDung_Id: '',
        strTuKhoa: '',
        pageIndex: 1,
        pageSize: 100000,
      };
      
      // console.log('[NewsService] 📦 Request body:', requestBody);
      
      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/DSA4BRIVKC8VNCIeAyAvJhUoLx4DKC8pDTQgLwPP`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), 'DSA4BRIVKC8VNCIeAyAvJhUoLx4DKC8pDTQgLwPP')
        }),
      });

      // console.log('[NewsService] 📡 Response status:', response.status);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      // console.log('[NewsService] 📥 Response success:', temp.Success);
      
      if (!temp.Success) {
        throw new Error(temp.Message || 'Lỗi khi lấy danh sách bình luận');
      }

      const commentsData = decodeList<NewsComment>(temp.Data, requestBody.iM, 'Không thể giải mã dữ liệu bình luận');
      // console.log('[NewsService] ✅ Comments data parsed:', commentsData.length, 'items');
      
      return commentsData;
    } catch (error) {
      console.error('[NewsService] ❌ Error fetching comments:', error);
      throw error;
    }
  }

  /**
   * Thêm lượt xem cho tin tức
   */
  async addNewsView(newsId: string): Promise<void> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      
      const ids = await getPortalIds();
      const requestBody = {
        func: 'pkg_tintuc.Them_TinTuc_BangTin_LuotXem',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTinTuc_BangTin_Id: newsId,
        strDiaChiMayTram: '',
        strTenThietBi: '',
        strThoiGianMayTram: '',
        strTrinhDuyetSuDungTruyCap: '',
      };
      
      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/FSkkLB4VKC8VNCIeAyAvJhUoLx4NNC41GSQs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          A: AE(JSON.stringify(requestBody), 'FSkkLB4VKC8VNCIeAyAvJhUoLx4NNC41GSQs')
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const temp = await response.json();
      
      if (!temp.Success) {
        console.warn('[NewsService] ⚠️ Failed to add view:', temp.Message);
      }
    } catch (error) {
      console.warn('[NewsService] ⚠️ Error adding view (non-critical):', error);
      // Không throw error vì đây không phải chức năng quan trọng
    }
  }

  /**
   * Gửi bình luận cho tin tức (pkg_tintuc.Them_TinTuc_BangTin_BinhLuan)
   */
  async postNewsComment(newsId: string, content: string): Promise<{ success: boolean; message?: string }> {
    try {
      const trimmed = content.trim();
      if (!trimmed) return { success: false, message: 'Vui lòng nhập nội dung bình luận' };

      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const ids = await getPortalIds();
      const key = 'FSkkLB4VKC8VNCIeAyAvJhUoLx4DKC8pDTQgLwPP';

      const requestBody = {
        func: 'pkg_tintuc.Them_TinTuc_BangTin_BinhLuan',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTinTuc_BangTin_Id: newsId,
        strNguoiDung_Id: '',
        strNoiDung: trimmed,
      };

      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
      });

      if (!response.ok) {
        return { success: false, message: `Lỗi kết nối (${response.status})` };
      }

      const temp = await response.json();
      return {
        success: !!temp.Success,
        message: temp.Message || undefined,
      };
    } catch (error: any) {
      console.warn('[NewsService] ⚠️ Error posting comment:', error);
      return { success: false, message: error?.message || 'Không gửi được bình luận' };
    }
  }

  /**
   * Lưu đánh dấu tin tức (pkg_tintuc.Them_TinTuc_BangTin_LuuTru)
   */
  async saveNewsBookmark(newsId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const ids = await getPortalIds();
      const key = 'FSkkLB4VKC8VNCIeAyAvJhUoLx4NNDQVMzQP';

      const requestBody = {
        func: 'pkg_tintuc.Them_TinTuc_BangTin_LuuTru',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTinTuc_BangTin_Id: newsId,
        strNguoiDung_Id: userId,
      };

      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
      });

      if (!response.ok) {
        return { success: false, message: `Lỗi kết nối (${response.status})` };
      }

      const temp = await response.json();
      return {
        success: !!temp.Success,
        message: temp.Message || undefined,
      };
    } catch (error: any) {
      console.warn('[NewsService] ⚠️ Error saving bookmark:', error);
      return { success: false, message: error?.message || 'Không lưu được đánh dấu' };
    }
  }

  /**
   * Lấy danh sách tin đã đánh dấu (pkg_tintuc.LayDSTinTuc_BangTin_LuuTru)
   */
  async getBookmarkedNews(): Promise<NewsItem[]> {
    try {
      const token = await this.getAuthToken();
      const userId = await this.getUserId();
      const ids = await getPortalIds();
      const key = 'DSA4BRIVKC8VNCIeAyAvJhUoLx4NNDQVMzQP';

      const requestBody = {
        func: 'pkg_tintuc.LayDSTinTuc_BangTin_LuuTru',
        iM: 'AzzSystem',
        strChucNang_Id: ids.chucNangTinTucId,
        strNguoiThucHien_Id: userId,
        strTuKhoa: '',
        strTinTuc_BangTin_Id: '',
        strNguoiDung_Id: userId,
        pageIndex: 1,
        pageSize: 200,
      };

      const response = await fetch(`${BASE_URL}/TS_TinTuc_MH/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ A: AE(JSON.stringify(requestBody), key) }),
      });

      if (!response.ok) return [];
      const temp = await response.json();
      if (!temp.Success) return [];

      const raw = decodeList<any>(temp.Data, requestBody.iM, 'Không thể giải mã tin đã lưu');
      return raw
        .map((item) => ({
          ...item,
          ID: String(item.TINTUC_BANGTIN_ID || item.ID || ''),
          NGAYTAO_DD_MM_YYYY: item.NGAYTAO_DD_MM_YYYY || item.NGAYBATDAU || '',
        }))
        .filter((item) => !!item.ID);
    } catch (error) {
      console.warn('[NewsService] ⚠️ Error fetching bookmarked news:', error);
      return [];
    }
  }

  /**
   * Decode HTML entities
   */
  decodeHtmlEntities(text: string): string {
    const entities: Record<string, string> = {
      '&nbsp;': ' ',
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'",
      '&apos;': "'",
      '&ldquo;': '"',
      '&rdquo;': '"',
      '&lsquo;': '\u2018',
      '&rsquo;': '\u2019',
      '&ndash;': '–',
      '&mdash;': '—',
      '&hellip;': '…',
      '&aacute;': 'á',
      '&Aacute;': 'Á',
      '&agrave;': 'à',
      '&Agrave;': 'À',
      '&atilde;': 'ã',
      '&Atilde;': 'Ã',
      '&acirc;': 'â',
      '&Acirc;': 'Â',
      '&eacute;': 'é',
      '&Eacute;': 'É',
      '&egrave;': 'è',
      '&Egrave;': 'È',
      '&ecirc;': 'ê',
      '&Ecirc;': 'Ê',
      '&iacute;': 'í',
      '&Iacute;': 'Í',
      '&igrave;': 'ì',
      '&Igrave;': 'Ì',
      '&ocirc;': 'ô',
      '&Ocirc;': 'Ô',
      '&oacute;': 'ó',
      '&Oacute;': 'Ó',
      '&ograve;': 'ò',
      '&Ograve;': 'Ò',
      '&otilde;': 'õ',
      '&Otilde;': 'Õ',
      '&uacute;': 'ú',
      '&Uacute;': 'Ú',
      '&ugrave;': 'ù',
      '&Ugrave;': 'Ù',
      '&yacute;': 'ý',
      '&Yacute;': 'Ý',
      '&dagger;': '†',
      '&Dagger;': '‡',
      '&bull;': '•',
      '&deg;': '°',
      '&copy;': '©',
      '&reg;': '®',
      '&trade;': '™',
      '&euro;': '€',
      '&pound;': '£',
      '&yen;': '¥',
      '&cent;': '¢',
      '&sect;': '§',
      '&para;': '¶',
      '&middot;': '·',
      '&times;': '×',
      '&divide;': '÷',
      '&plusmn;': '±',
      '&frac14;': '¼',
      '&frac12;': '½',
      '&frac34;': '¾',
    };

    let decoded = text;
    
    // Replace known entities
    Object.keys(entities).forEach(entity => {
      const regex = new RegExp(entity, 'g');
      decoded = decoded.replace(regex, entities[entity]);
    });
    
    // Replace numeric entities (&#xxx; and &#xHHH;)
    decoded = decoded.replace(/&#(\d+);/g, (match, dec) => {
      return String.fromCharCode(dec);
    });
    
    decoded = decoded.replace(/&#x([0-9A-Fa-f]+);/g, (match, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    });
    
    return decoded;
  }

  /**
   * Strip HTML tags và decode entities gọn gàng theo đoạn văn / gạch đầu dòng
   */
  stripHtmlAndDecode(html: string | null | undefined): string {
    if (!html) return '';
    let text = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|tr)>/gi, '\n\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/li>/gi, '')
      .replace(/<[^>]*>/g, '');

    text = this.decodeHtmlEntities(text);

    // Chuẩn hóa khoảng trắng và dòng trống
    text = text
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return text;
  }

  /**
   * Trích xuất các liên kết (URL) nhúng trong nội dung HTML của bản tin
   */
  extractLinks(html: string | null | undefined): { label: string; url: string }[] {
    if (!html) return [];
    const results: { label: string; url: string }[] = [];
    const seen = new Set<string>();
    const anchorRe = /<a\s+[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = anchorRe.exec(html)) !== null) {
      const url = m[1].trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const label = this.stripHtmlAndDecode(m[2]) || url;
      results.push({ label, url });
    }
    return results;
  }

  /**
   * Xóa cache
   */
  async clearCache(): Promise<void> {
    try {
      this.newsCache = null;
      this.categoriesCache = null;

      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => 
        key === CACHE_KEYS.NEWS_LIST || 
        key === CACHE_KEYS.NEWS_CATEGORIES
      );
      
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
    } catch (error) {
      console.warn('[NewsService] ⚠️ Failed to clear cache:', error);
    }
  }
}

export const newsService = new NewsService();
