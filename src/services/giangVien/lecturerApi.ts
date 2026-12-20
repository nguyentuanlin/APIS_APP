/**
 * Gọi API trường cho các màn cổng cán bộ — dùng ĐÚNG chuỗi action như cổng cán bộ web
 * (IUNEW-CanBo src/lib/menu-fetcher.ts): máy chủ API chọn theo tiền tố action
 * ("NS_QT_ChucVu/LayDanhSach" → /nhansuapi/api, "NCKH_…" → /nckhapi/api, "LVLA_…" → /luanvanluananapi/api …).
 *
 *   apiGet   ↔ callAzzApiGet   (GET query, không mã hoá)
 *   apiPost  ↔ callAzzApiPost  (POST form-urlencoded, không mã hoá)
 *   apiMh    ↔ callAzzApi      (_MH: POST {A: AE(payload, mã)} — phản hồi Data.B giải bằng iM)
 *
 * Mọi hàm tự thêm strNguoiThucHien_Id (userId) và strChucNang_Id (mã chức năng của màn, nếu có),
 * payload truyền vào được ghi đè. Lỗi mạng / HTTP / phiên → ném UtilityApiError (message tiếng Việt).
 */
import { API_HOST } from '../../config/apiHosts';
import {
  callMh,
  getAccessToken,
  getQuery,
  getUserId,
  UtilityApiError,
  MSG_LOAD_FAIL,
  MSG_NETWORK,
  MSG_SESSION,
  type MhEnvelope,
} from '../sinhVien/utilityMhClient';

export { getUserId, UtilityApiError, MSG_LOAD_FAIL };
export type { MhEnvelope };

const API_PREFIX_MAP: Record<string, string> = {
  CM: '/csacmapi/api',
  SYS: '/csacmapi/api',
  CMS: '/cmsapi/api',
  DKH: '/dangkyhocapi/api',
  KHCT: '/kehoachchuongtrinhapi/api',
  KS: '/qlkhaosatapi/api',
  KTX: '/kytucxaapi/api',
  NCKH: '/nckhapi/api',
  NS: '/nhansuapi/api',
  D: '/quanlydiemapi/api',
  SV: '/sinhvienapi/api',
  TC: '/taichinhapi/api',
  TS: '/quanlytuyensinhapi/api',
  TT: '/tintucapi/api',
  TN: '/totnghiepapi/api',
  RL: '/renluyenapi/api',
  XLHV: '/xulyhocvuapi/api',
  NH: '/nhaphocapi/api',
  LVLA: '/luanvanluananapi/api',
  CC: '/chuyencanapi/api',
  HLTL: '/hoclaithilaiapi/api',
  L: '/luongapi/api',
  TP: '/thiphachapi/api',
  TKGG: '/thongkegiogiangapi/api',
  QLTTN: '/quanlythitracnghiemapi/api',
  TTN: '/thitracnghiemapi/api',
  HB: '/hocbongapi/api',
};

/** "NS_QT_ChucVu/LayDanhSach" → { host: "<API_HOST>/nhansuapi/api", path: "NS_QT_ChucVu/LayDanhSach" } */
export function splitAction(action: string): { host: string; path: string } {
  const prefix = action.substring(0, action.indexOf('_'));
  const base = API_PREFIX_MAP[prefix];
  if (!base) throw new UtilityApiError(`Chưa hỗ trợ API "${prefix}" trên app.`);
  return { host: `${API_HOST}${base}`, path: action };
}

type Scalar = string | number | undefined;

async function identity(chucNangId?: string): Promise<Record<string, string>> {
  const userId = await getUserId();
  return { strNguoiThucHien_Id: userId, strChucNang_Id: chucNangId || '' };
}

/** GET — trả envelope thô (Success/Message/Data). */
export async function apiGet<T = unknown>(
  action: string,
  query: Record<string, Scalar>,
  chucNangId?: string,
): Promise<MhEnvelope<T>> {
  const { host, path } = splitAction(action);
  return getQuery<T>(host, path, { ...(await identity(chucNangId)), ...query });
}

/** POST form-urlencoded — trả envelope thô (có thể kèm Id khi thêm mới). */
export async function apiPost<T = unknown>(
  action: string,
  payload: Record<string, Scalar>,
  chucNangId?: string,
): Promise<MhEnvelope<T> & { Id?: string }> {
  const { host, path } = splitAction(action);
  const token = await getAccessToken();
  const full: Record<string, Scalar> = {
    ...(await identity(chucNangId)),
    strChucNangHeThong_Id: chucNangId || '',
    ...payload,
  };
  const body = Object.entries(full)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  let res: Response;
  try {
    res = await fetch(`${host}/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Authorization: `Bearer ${token}`,
      },
      body,
    });
  } catch {
    throw new UtilityApiError(MSG_NETWORK);
  }
  if (res.status === 401 || res.status === 403) throw new UtilityApiError(MSG_SESSION, res.status);
  if (!res.ok) throw new UtilityApiError(`Máy chủ trường trả lỗi (HTTP ${res.status}).`, res.status);
  try {
    return await res.json();
  } catch {
    throw new UtilityApiError('Phản hồi của máy chủ trường không hợp lệ.');
  }
}

/** _MH mã hoá (payload thường có `func: "pkg_x.Ham"`). */
export async function apiMh<T = unknown>(
  action: string,
  payload: Record<string, unknown>,
  chucNangId?: string,
): Promise<MhEnvelope<T>> {
  const { host, path } = splitAction(action);
  return callMh<T>(host, path, { ...(await identity(chucNangId)), ...payload });
}

/** Danh sách từ envelope: Success=false → ném lỗi với thông báo của trường; Data không phải mảng → []. */
export function rowsOf<T = Record<string, unknown>>(j: MhEnvelope<unknown>): T[] {
  if (!j.Success) throw new UtilityApiError(String(j.Message ?? '').trim() || MSG_LOAD_FAIL);
  return Array.isArray(j.Data) ? (j.Data as T[]) : [];
}

/** Kết quả thao tác ghi. */
export function resultOf(j: { Success?: boolean; Message?: unknown }, okMsg: string, failMsg: string) {
  const msg = String(j?.Message ?? '').trim();
  return { success: !!j?.Success, message: msg || (j?.Success ? okMsg : failMsg) };
}

export type Option = { id: string; ten: string; ma?: string };

const dmCache = new Map<string, Promise<Option[]>>();

/** Danh mục CMS_DanhMucThuocTinh theo mã bảng (vd "NS.QUDI"), cache theo phiên chạy app. */
export function danhMuc(maBang: string): Promise<Option[]> {
  const hit = dmCache.get(maBang);
  if (hit) return hit;
  const p = apiGet<Array<{ ID?: string; TEN?: string; MA?: string }>>(
    'CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM',
    { strMaBangDanhMuc: maBang, strTieuChiSapXep: '', dTrangThai: 1 },
  )
    .then((j) =>
      (j.Success && Array.isArray(j.Data) ? j.Data : [])
        .map((r) => ({ id: String(r.ID ?? ''), ten: String(r.TEN ?? ''), ma: String(r.MA ?? '') }))
        .filter((x) => x.id),
    )
    .catch((e) => {
      dmCache.delete(maBang);
      throw e;
    });
  dmCache.set(maBang, p);
  return p;
}
