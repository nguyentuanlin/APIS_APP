/**
 * Nhóm 3 (Thủ tục hành chính + Hồ sơ) — tiện ích gọi API trường dùng chung cho các service
 * oneStopService, certificateRequestService, admissionEvidenceService, profileService, hsUploadService.
 *
 * Bắt chước IUNEW-SinhVien src/lib/menu-fetcher.ts:
 *  - callAzzApi      → hsCallMH   (POST _MH mã hoá AE/AD, Bearer)
 *  - callAzzApiGet   → hsCallGet  (GET thường, Bearer)
 *  - callAzzApiPost  → hsCallPostForm (POST form-urlencoded không mã hoá, Bearer)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

export type HsEnvelope<T> = {
  Success: boolean;
  Message: string;
  Data: T | null;
  Id?: string;
};

const IM = 'AzzSystem';
export const HS_MSG_CONNECT = 'Không kết nối được hệ thống của trường. Vui lòng thử lại sau.';

export async function hsGetToken(): Promise<string> {
  const token = await AsyncStorage.getItem('access_token');
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
  return token;
}

export async function hsGetUserId(): Promise<string> {
  const raw = await AsyncStorage.getItem('userData');
  if (raw) {
    try {
      const u = JSON.parse(raw) as { sub?: string };
      if (u.sub) return u.sub.split(';')[0];
    } catch {
      // bỏ qua, báo lỗi bên dưới
    }
  }
  throw new Error('Không xác định được người dùng, vui lòng đăng nhập lại.');
}

/** Chuỗi an toàn từ giá trị bất kỳ (null/undefined → "") */
export function hsStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  return typeof v === 'string' ? v : String(v);
}

export function hsNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function messageOf(j: { Message?: unknown } | null): string {
  if (!j) return '';
  const m = j.Message;
  if (typeof m === 'string') return m;
  return m == null ? '' : JSON.stringify(m);
}

/**
 * Thông báo của trường đưa ra giao diện: bỏ tiền tố mã lỗi "x||", chặn chuỗi giống lỗi kỹ thuật
 * (ORA-, exception, stack…) — giống upstreamMessage ở web.
 */
export function hsCleanMessage(raw: string, fallback: string): string {
  let m = raw || '';
  if (m.includes('||')) m = m.slice(m.lastIndexOf('||') + 2);
  m = m.replace(/^[\s:]+/, '').trim();
  if (!m || m.length > 300 || /[\r\n]/.test(m)) return fallback;
  if (/ORA-\d|exception|stack ?trace|sys_error|\bat [\w.$]+\(|token|<\/?\w+[\s>]/i.test(m)) return fallback;
  return m;
}

/** POST `${host}/<Controller_MH>/<mã>` body {A: AE(payload, mã)}; giải mã Data.B bằng iM */
export async function hsCallMH<T>(
  host: string,
  action: string,
  payload: Record<string, unknown>,
): Promise<HsEnvelope<T>> {
  const token = await hsGetToken();
  const userId = await hsGetUserId();
  const body = {
    iM: IM,
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
    ...payload,
  };
  const key = action.substring(action.indexOf('/') + 1);
  let res: Response;
  try {
    res = await fetch(`${host}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ A: AE(JSON.stringify(body), key) }),
    });
  } catch {
    return { Success: false, Message: HS_MSG_CONNECT, Data: null };
  }
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown; Id?: unknown }
    | null;
  if (!j) {
    return {
      Success: false,
      Message: res.ok ? HS_MSG_CONNECT : `${HS_MSG_CONNECT} (HTTP ${res.status})`,
      Data: null,
    };
  }
  let data: unknown = j.Data ?? null;
  if (data && typeof data === 'object' && typeof (data as { B?: unknown }).B === 'string') {
    try {
      const dec = AD((data as { B: string }).B, IM);
      data = dec ? JSON.parse(dec) : null;
    } catch {
      data = null;
    }
  }
  return {
    Success: Boolean(j.Success) && res.ok,
    Message: messageOf(j),
    Data: data as T | null,
    Id: j.Id == null ? undefined : hsStr(j.Id),
  };
}

/** GET `${host}/<action>?query` (không mã hoá) */
export async function hsCallGet<T>(
  host: string,
  action: string,
  query: Record<string, string | number | undefined>,
): Promise<HsEnvelope<T>> {
  const token = await hsGetToken();
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  let res: Response;
  try {
    res = await fetch(`${host}/${action}${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return { Success: false, Message: HS_MSG_CONNECT, Data: null };
  }
  if (!res.ok) return { Success: false, Message: `${HS_MSG_CONNECT} (HTTP ${res.status})`, Data: null };
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown }
    | null;
  if (!j) return { Success: false, Message: HS_MSG_CONNECT, Data: null };
  return { Success: Boolean(j.Success), Message: messageOf(j), Data: (j.Data ?? null) as T | null };
}

/** POST form-urlencoded không mã hoá (SV_Files/ThemMoi, SV_Files/Xoa…) */
export async function hsCallPostForm<T>(
  host: string,
  action: string,
  payload: Record<string, string | number | undefined>,
): Promise<HsEnvelope<T>> {
  const token = await hsGetToken();
  const body = Object.entries(payload)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  let res: Response;
  try {
    res = await fetch(`${host}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Authorization: `Bearer ${token}`,
      },
      body,
    });
  } catch {
    return { Success: false, Message: HS_MSG_CONNECT, Data: null };
  }
  if (!res.ok) return { Success: false, Message: `${HS_MSG_CONNECT} (HTTP ${res.status})`, Data: null };
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown; Id?: unknown }
    | null;
  if (!j) return { Success: false, Message: HS_MSG_CONNECT, Data: null };
  return {
    Success: Boolean(j.Success),
    Message: messageOf(j),
    Data: (j.Data ?? null) as T | null,
    Id: j.Id == null ? undefined : hsStr(j.Id),
  };
}

/** Mảng dòng từ Data (Data là mảng, hoặc {Data: [...]}) */
export function hsRows<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { Data?: unknown }).Data)) {
    return (data as { Data: T[] }).Data;
  }
  return [];
}

/** Đường dẫn file trên máy chủ upload của trường (rootPathUpload + "/" + path) */
export function hsUploadUrl(path?: string | null): string {
  const p = hsStr(path).trim();
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  return `${API_HOSTS.upload.replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;
}

/** HTML do trường soạn (mô tả dịch vụ…) → văn bản thuần để hiện trong <Text> */
export function hsHtmlToText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Danh mục dữ liệu chung (edu.system.loadToCombo_DanhMucDuLieu) — GET CMS_DanhMucThuocTinh */
export type HsDanhMucItem = {
  id: string;
  ten: string;
  ma: string;
  parentId: string | null;
  macDinh: boolean;
  tenDanhMuc: string;
};

export async function hsFetchDanhMuc(ma: string): Promise<HsEnvelope<HsDanhMucItem[]>> {
  const userId = await hsGetUserId();
  type R = {
    ID?: string;
    TEN?: string;
    MA?: string;
    QUANHECHA_ID?: string | null;
    THONGTIN8?: string | null;
    CHUNG_TENDANHMUC_TEN?: string | null;
  };
  const r = await hsCallGet<R[]>(API_HOSTS.cms, 'CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM', {
    strMaBangDanhMuc: ma,
    strTieuChiSapXep: '',
    dTrangThai: 1,
    strChucNang_Id: '',
    strNguoiThucHien_Id: userId,
  });
  if (!r.Success) return { Success: false, Message: r.Message, Data: null };
  const items = hsRows<R>(r.Data)
    .map((d) => ({
      id: hsStr(d.ID),
      ten: hsStr(d.TEN),
      ma: hsStr(d.MA),
      parentId: d.QUANHECHA_ID ? hsStr(d.QUANHECHA_ID) : null,
      macDinh: d.THONGTIN8 === 'CHON',
      tenDanhMuc: hsStr(d.CHUNG_TENDANHMUC_TEN),
    }))
    .filter((x) => x.id);
  return { Success: true, Message: '', Data: items };
}
