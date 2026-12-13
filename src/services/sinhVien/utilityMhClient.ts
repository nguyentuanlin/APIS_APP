/**
 * Tiện ích gọi API trường dùng chung cho nhóm Tiện ích (sự kiện, xe bus, vé tháng) — bắt chước
 * callAzzApi / callAzzApiGet của cổng SV web (IUNEW-SinhVien src/lib/menu-fetcher.ts) nhưng gọi
 * thẳng máy chủ trường từ app.
 *
 * - callMh: POST `${host}/<Controller_MH>/<mã>` body JSON `{ A: AE(payload, <mã>) }`,
 *   phản hồi Data.B giải bằng iM.
 * - getQuery: GET có query (SV_SuKien/LayDSSuKien_KeHoach_DangKy, SV_Files, CM_DanhMucDuLieu…).
 * - uploadImage: tải ảnh lên Handler/up_file_v2.ashx của trường (như route upload-avatar của web).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';
import { API_HOST, API_HOSTS } from '../../config/apiHosts';

export type MhEnvelope<T> = {
  Success: boolean;
  Message?: string;
  Data?: T | null;
};

export type SaveResult = { success: boolean; message: string };

export class UtilityApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export const MSG_NETWORK = 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.';
export const MSG_SESSION = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
export const MSG_LOAD_FAIL = 'Không lấy được dữ liệu từ hệ thống của trường.';

export async function getAccessToken(): Promise<string> {
  const token = await AsyncStorage.getItem('access_token');
  if (!token) throw new UtilityApiError(MSG_SESSION, 401);
  return token;
}

/** userId = phần đầu của sub trong userData (như getUserId của các service khác). */
export async function getUserId(): Promise<string> {
  const raw = await AsyncStorage.getItem('userData');
  if (raw) {
    try {
      const u = JSON.parse(raw) as { sub?: string };
      if (u.sub) return u.sub.split(';')[0];
    } catch {
      // bỏ qua, báo lỗi phiên bên dưới
    }
  }
  throw new UtilityApiError(MSG_SESSION, 401);
}

function httpError(status: number): UtilityApiError {
  if (status === 401 || status === 403) return new UtilityApiError(MSG_SESSION, status);
  return new UtilityApiError(`Máy chủ trường trả lỗi (HTTP ${status}). Vui lòng thử lại sau.`, status);
}

async function doFetch(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new UtilityApiError(MSG_NETWORK);
  }
  if (!res.ok) throw httpError(res.status);
  return res;
}

async function readJson<T>(res: Response): Promise<MhEnvelope<T>> {
  try {
    return (await res.json()) as MhEnvelope<T>;
  } catch {
    throw new UtilityApiError('Phản hồi của máy chủ trường không hợp lệ.');
  }
}

/**
 * Gọi API _MH mã hoá. `action` = "Controller_MH/<mã>" (lấy nguyên chuỗi mã từ web).
 * Payload mặc định có iM, strNguoiThucHien_Id, strChucNang_Id (rỗng như web) — payload ghi đè.
 * Lỗi mạng / HTTP → ném UtilityApiError; Success=false → trả envelope để nơi gọi tự xử lý.
 */
export async function callMh<T = unknown>(
  host: string,
  action: string,
  payload: Record<string, unknown>,
): Promise<MhEnvelope<T>> {
  const token = await getAccessToken();
  const userId = await getUserId();
  const key = action.substring(action.indexOf('/') + 1);
  const iM = typeof payload.iM === 'string' && payload.iM ? payload.iM : 'AzzSystem';
  const full: Record<string, unknown> = {
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
    ...payload,
    iM,
  };
  const res = await doFetch(`${host}/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ A: AE(JSON.stringify(full), key) }),
  });
  const json = await readJson<unknown>(res);
  const data = json.Data as { B?: unknown } | null | undefined;
  if (data && typeof data === 'object' && typeof data.B === 'string') {
    try {
      const decoded = AD(data.B, iM);
      return { Success: json.Success, Message: json.Message, Data: decoded ? (JSON.parse(decoded) as T) : null };
    } catch {
      throw new UtilityApiError('Không giải mã được dữ liệu máy chủ trả về.');
    }
  }
  return { Success: json.Success, Message: json.Message, Data: json.Data as T | null | undefined };
}

/** GET có query — như callAzzApiGet của web. */
export async function getQuery<T = unknown>(
  host: string,
  action: string,
  query: Record<string, string | number | undefined>,
): Promise<MhEnvelope<T>> {
  const token = await getAccessToken();
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  const res = await doFetch(`${host}/${action}${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json, text/javascript, */*; q=0.01',
      Authorization: `Bearer ${token}`,
    },
  });
  return readJson<T>(res);
}

/** Danh sách từ envelope: Success=false → ném lỗi (thông báo của trường), Data không phải mảng → []. */
export function listOf<T>(j: MhEnvelope<unknown>): T[] {
  if (!j.Success) throw new UtilityApiError(toStr(j.Message).trim() || MSG_LOAD_FAIL);
  return Array.isArray(j.Data) ? (j.Data as T[]) : [];
}

/** Kết quả thao tác ghi: Success + Message của trường. */
export function saveResultOf(j: MhEnvelope<unknown>, okMsg: string, failMsg: string): SaveResult {
  const msg = toStr(j.Message).trim();
  return j.Success ? { success: true, message: msg || okMsg } : { success: false, message: msg || failMsg };
}

/** Đường dẫn tệp tương đối của trường → URL đầy đủ (gốc upload = `${API_HOST}/upload` như web). */
export function resolveUploadUrl(path: string): string {
  const p = toStr(path).trim();
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  return `${API_HOSTS.upload}/${p.replace(/^\/+/, '')}`;
}

export type UploadedFile = { id: string; name: string; url: string };

/**
 * Tư liệu đính kèm theo id dữ liệu — GET SV_Files/LayDanhSach?strDuLieu_Id=… (như
 * fetchTuLieuSuKien / fetchNewsFiles của web). Lỗi → [].
 */
export async function fetchSvFiles(duLieuId: string): Promise<UploadedFile[]> {
  if (!duLieuId) return [];
  try {
    type F = { ID?: string; TENHIENTHI?: string; DUONGDAN?: string };
    const j = await getQuery<F[]>(API_HOSTS.sinhVien, 'SV_Files/LayDanhSach', { strDuLieu_Id: duLieuId });
    if (!j.Success || !Array.isArray(j.Data)) return [];
    return j.Data.map((f) => ({
      id: toStr(f.ID),
      name: toStr(f.TENHIENTHI) || 'File đính kèm',
      url: resolveUploadUrl(toStr(f.DUONGDAN)),
    })).filter((f) => f.url);
  } catch {
    return [];
  }
}

/** Danh mục chung CM_DanhMucDuLieu/LayDanhSach?strMaBangDanhMuc=… (host csacmapi như web). */
export async function fetchDanhMuc(maBang: string): Promise<{ id: string; ten: string }[]> {
  type R = { ID?: string; TEN?: string };
  const j = await getQuery<R[]>(`${API_HOST}/csacmapi/api`, 'CM_DanhMucDuLieu/LayDanhSach', {
    strMaBangDanhMuc: maBang,
  });
  return listOf<R>(j)
    .map((r) => ({ id: toStr(r.ID), ten: toStr(r.TEN) }))
    .filter((x) => x.id);
}

const IMAGE_EXT_RE = /\.(jpe?g|png|gif|bmp|webp)$/i;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Tải ảnh lên Handler/up_file_v2.ashx của trường (web: /api/xebus-sv/upload-avatar →
 * `${rootPathUpload}/Handler/up_file_v2.ashx?iWidth=336&iHeight=448&outFolderPath=...`).
 * Trả về đường dẫn tương đối máy chủ trả (lưu vào strAnhCaNhan) + URL xem trước.
 */
export async function uploadImage(file: {
  uri: string;
  name?: string | null;
  mimeType?: string | null;
  size?: number | null;
}): Promise<{ path: string; url: string }> {
  const ext = (toStr(file.name).match(IMAGE_EXT_RE)?.[0] || '.jpg').toLowerCase();
  if (file.size && file.size > IMAGE_MAX_BYTES) throw new UtilityApiError('Ảnh tối đa 5MB');
  if (file.mimeType && !file.mimeType.startsWith('image/'))
    throw new UtilityApiError('Chỉ chấp nhận ảnh JPG, PNG, GIF, BMP, WEBP');
  const token = await getAccessToken();
  // Tên tệp an toàn (web đổi tên trước khi gửi, không tin tên gốc)
  const safeName = `anh_${Date.now()}${ext}`;
  const type = file.mimeType || (ext === '.png' ? 'image/png' : 'image/jpeg');
  const form = new FormData();
  form.append(safeName, { uri: file.uri, name: safeName, type } as unknown as Blob);
  // Web dùng appCode/folderAvatar của phiên; app không có 2 giá trị này → thư mục mặc định của web
  const outFolderPath = 'Avatar/';
  const url = `${API_HOSTS.upload}/Handler/up_file_v2.ashx?iWidth=336&iHeight=448&outFolderPath=${encodeURIComponent(outFolderPath)}`;
  const res = await doFetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const text = (await res.text()).trim();
  if (!text || text.includes('Sys_error:') || text.startsWith('<')) {
    throw new UtilityApiError('Tải ảnh lên không thành công');
  }
  return { path: text, url: resolveUploadUrl(text) };
}

/** Thông báo lỗi để hiện cho sinh viên: Error → message, còn lại câu dự phòng. */
export function errorText(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}

/** Ép giá trị bất kỳ về chuỗi (null/undefined → ""). */
export const toStr = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** Số hữu hạn, không phải số → 0. */
export const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** 1500000 → "1.500.000" */
export const formatMoney = (n: number | string | undefined | null): string =>
  Math.round(toNum(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
