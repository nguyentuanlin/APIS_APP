/**
 * Tiện ích gọi API trường dùng chung cho nhóm Tài chính (thanh toán online, đồng phục,
 * người học xác nhận) — bắt chước callAzzApi / callAzzApiGet / callAzzApiPost của cổng SV web
 * (IUNEW-SinhVien src/lib/menu-fetcher.ts), nhưng gọi thẳng máy chủ trường từ app.
 *
 * - callMh: POST `${host}/<Controller_MH>/<mã>` body JSON `{ A: AE(payload, <mã>) }`,
 *   phản hồi Data.B giải bằng iM (như các service khác của app).
 * - postForm: POST x-www-form-urlencoded không mã hoá (XacNhanThanhToanDonHang, VanTinQRCode…).
 * - getQuery: GET có query (KiemTraGachNoTheoDonHang, KetNoiVNPAY, CM_DanhMucDuLieu…).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AE, AD } from '../../../crypto';

export type MhEnvelope<T> = {
  Success: boolean;
  Message?: string;
  Data?: T | null;
};

export class FinanceApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export const MSG_NETWORK = 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.';
export const MSG_SESSION = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';

export async function getAccessToken(): Promise<string> {
  const token = await AsyncStorage.getItem('access_token');
  if (!token) throw new FinanceApiError(MSG_SESSION, 401);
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
  throw new FinanceApiError(MSG_SESSION, 401);
}

function httpError(status: number): FinanceApiError {
  if (status === 401 || status === 403) return new FinanceApiError(MSG_SESSION, status);
  return new FinanceApiError(`Máy chủ trường trả lỗi (HTTP ${status}). Vui lòng thử lại sau.`, status);
}

async function doFetch(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new FinanceApiError(MSG_NETWORK);
  }
  if (!res.ok) throw httpError(res.status);
  return res;
}

async function readJson<T>(res: Response): Promise<MhEnvelope<T>> {
  try {
    return (await res.json()) as MhEnvelope<T>;
  } catch {
    throw new FinanceApiError('Phản hồi của máy chủ trường không hợp lệ.');
  }
}

/**
 * Gọi API _MH mã hoá. `action` = "Controller_MH/<mã>" (lấy nguyên chuỗi mã từ web).
 * Data.B (nếu có) được giải bằng iM rồi JSON.parse; không có B thì trả Data như cũ.
 * Lỗi mạng / HTTP → ném FinanceApiError; Success=false → trả envelope để nơi gọi tự xử lý.
 */
export async function callMh<T = unknown>(
  host: string,
  action: string,
  payload: Record<string, unknown>,
  iM = 'AzzSystem',
): Promise<MhEnvelope<T>> {
  const token = await getAccessToken();
  const userId = await getUserId();
  const key = action.substring(action.indexOf('/') + 1);
  const full: Record<string, unknown> = {
    iM,
    strNguoiThucHien_Id: userId,
    ...payload,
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
      throw new FinanceApiError('Không giải mã được dữ liệu máy chủ trả về.');
    }
  }
  return { Success: json.Success, Message: json.Message, Data: json.Data as T | null | undefined };
}

/** POST form thường (không mã hoá iM) — như callAzzApiPost của web. */
export async function postForm<T = unknown>(
  host: string,
  action: string,
  payload: Record<string, string | number | undefined>,
): Promise<MhEnvelope<T>> {
  const token = await getAccessToken();
  const body = Object.entries(payload)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  const res = await doFetch(`${host}/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json, text/javascript, */*; q=0.01',
      Authorization: `Bearer ${token}`,
    },
    body,
  });
  return readJson<T>(res);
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

/** Thông báo lỗi để hiện cho sinh viên: Error → message, còn lại câu dự phòng. */
export function errorText(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}

/** Ép giá trị bất kỳ về chuỗi (null/undefined → ""). */
export const toStr = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** Số hữu hạn, không phải số → 0 (như toNum của web). */
export const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Tiền dạng chuỗi "150000" / "150,000" / "150.000" → số; không hợp lệ → null (parseVND web). */
export const parseVnd = (v: unknown): number | null => {
  const cleaned = toStr(v).replace(/[\s.,]/g, '');
  if (!cleaned || !/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
};

/** Cờ "1" / 1 / "true" → true (như toFlag của web). */
export const toFlag = (v: unknown): boolean => {
  const x = toStr(v).trim();
  return x === '1' || x.toLowerCase() === 'true';
};

/** Đọc cột không phân biệt hoa/thường (Oracle trả tên cột HOA). */
export function col(r: Record<string, unknown>, key: string): string {
  const direct = r[key];
  if (direct !== undefined && direct !== null) return String(direct);
  const k = key.toLowerCase();
  for (const [name, v] of Object.entries(r)) {
    if (name.toLowerCase() === k && v !== undefined && v !== null) return String(v);
  }
  return '';
}

/** 1500000 → "1.500.000" */
export const formatMoney = (n: number | string | undefined | null): string => {
  const v = toNum(n);
  return Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};
