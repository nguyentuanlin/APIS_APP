/**
 * Nhóm 4 (Học tập) — tiện ích gọi API trường dùng chung cho gradeRecognitionService,
 * graduationService, examSurveyService, htUploadService.
 *
 * Bắt chước IUNEW-SinhVien src/lib/menu-fetcher.ts:
 *  - callAzzApi      → htCallMH       (POST _MH mã hoá AE/AD, Bearer)
 *  - callAzzApiGet   → htCallGet      (GET thường, Bearer)
 *  - callAzzApiPost  → htCallPostForm (POST form-urlencoded không mã hoá, Bearer)
 * Tiền tố controller → host theo API_PREFIX_MAP của web: SV_ → sinhVien, DKH_ → dangKyHoc,
 * D_ → quanLyDiem, TN_ → totNghiep, TP_ → thiPhach, CMS_ → cms.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOSTS } from '../../config/apiHosts';

export type HtEnvelope<T> = {
  Success: boolean;
  Message: string;
  Data: T | null;
  Id?: string;
};

const IM = 'AzzSystem';
export const HT_MSG_CONNECT = 'Không kết nối được hệ thống của trường. Vui lòng thử lại sau.';

export async function htGetToken(): Promise<string> {
  const token = await AsyncStorage.getItem('access_token');
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
  return token;
}

export async function htGetUserId(): Promise<string> {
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
export function htStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  return typeof v === 'string' ? v : String(v);
}

export function htNum(v: unknown): number {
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
export function htCleanMessage(raw: string, fallback: string): string {
  let m = raw || '';
  if (m.includes('||')) m = m.slice(m.lastIndexOf('||') + 2);
  m = m.replace(/^[\s:]+/, '').trim();
  if (!m || m.length > 300 || /[\r\n]/.test(m)) return fallback;
  if (/ORA-\d|exception|stack ?trace|sys_error|\bat [\w.$]+\(|token|<\/?\w+[\s>]/i.test(m)) return fallback;
  return m;
}

/** POST `${host}/<Controller_MH>/<mã>` body {A: AE(payload, mã)}; giải mã Data.B bằng iM */
export async function htCallMH<T>(
  host: string,
  action: string,
  payload: Record<string, unknown>,
): Promise<HtEnvelope<T>> {
  const token = await htGetToken();
  const userId = await htGetUserId();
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
    return { Success: false, Message: HT_MSG_CONNECT, Data: null };
  }
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown; Id?: unknown }
    | null;
  if (!j) {
    return {
      Success: false,
      Message: res.ok ? HT_MSG_CONNECT : `${HT_MSG_CONNECT} (HTTP ${res.status})`,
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
    Id: j.Id == null ? undefined : htStr(j.Id),
  };
}

function toQuery(query: Record<string, string | number | undefined>): string {
  return Object.entries(query)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

/** GET `${host}/<action>?query` (không mã hoá) */
export async function htCallGet<T>(
  host: string,
  action: string,
  query: Record<string, string | number | undefined>,
): Promise<HtEnvelope<T>> {
  const token = await htGetToken();
  const qs = toQuery(query);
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
    return { Success: false, Message: HT_MSG_CONNECT, Data: null };
  }
  if (!res.ok) return { Success: false, Message: `${HT_MSG_CONNECT} (HTTP ${res.status})`, Data: null };
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown }
    | null;
  if (!j) return { Success: false, Message: HT_MSG_CONNECT, Data: null };
  return { Success: Boolean(j.Success), Message: messageOf(j), Data: (j.Data ?? null) as T | null };
}

/** POST form-urlencoded không mã hoá (SV_Files/ThemMoi, SV_Files/Xoa…) */
export async function htCallPostForm<T>(
  host: string,
  action: string,
  payload: Record<string, string | number | undefined>,
): Promise<HtEnvelope<T>> {
  const token = await htGetToken();
  let res: Response;
  try {
    res = await fetch(`${host}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Authorization: `Bearer ${token}`,
      },
      body: toQuery(payload),
    });
  } catch {
    return { Success: false, Message: HT_MSG_CONNECT, Data: null };
  }
  if (!res.ok) return { Success: false, Message: `${HT_MSG_CONNECT} (HTTP ${res.status})`, Data: null };
  const j = (await res.json().catch(() => null)) as
    | { Success?: boolean; Message?: unknown; Data?: unknown; Id?: unknown }
    | null;
  if (!j) return { Success: false, Message: HT_MSG_CONNECT, Data: null };
  return {
    Success: Boolean(j.Success),
    Message: messageOf(j),
    Data: (j.Data ?? null) as T | null,
    Id: j.Id == null ? undefined : htStr(j.Id),
  };
}

/** Mảng dòng từ Data (Data là mảng, hoặc {Data: [...]}) */
export function htRows<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { Data?: unknown }).Data)) {
    return (data as { Data: T[] }).Data;
  }
  return [];
}

/** Đường dẫn file trên máy chủ upload của trường (rootPathUpload + "/" + path) */
export function htUploadUrl(path?: string | null): string {
  const p = htStr(path).trim();
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  return `${API_HOSTS.upload.replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;
}

export type HtOption = { id: string; name: string };

/**
 * Danh mục dùng chung (CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM, GET).
 * `idField` = cột làm giá trị (web dùng MA cho DIEM.CHUNGCHI.PHANLOAI / TN.KEHOACH.DANGKY.TINHTRANG,
 * ID cho DIEM.CONGNHAN.LOAI). Lỗi → null (không coi là danh sách rỗng).
 */
export async function htFetchDanhMuc(
  maBang: string,
  idField: 'ID' | 'MA',
): Promise<HtOption[] | null> {
  const r = await htCallGet<Array<{ ID?: unknown; MA?: unknown; TEN?: unknown }>>(
    API_HOSTS.cms,
    'CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM',
    { strMaBangDanhMuc: maBang, strTieuChiSapXep: '', dTrangThai: 1 },
  );
  if (!r.Success) return null;
  return htRows<{ ID?: unknown; MA?: unknown; TEN?: unknown }>(r.Data)
    .map((d) => ({ id: htStr(d[idField]), name: htStr(d.TEN) }))
    .filter((d) => d.id);
}

/** Ngày dd/mm/yyyy hợp lệ (rỗng = hợp lệ — web cũ không bắt buộc) */
export function htIsValidDmy(v: string): boolean {
  const t = v.trim();
  if (!t) return true;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (!m) return false;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}
