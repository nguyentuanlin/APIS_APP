/**
 * Hồ sơ – Quá trình cá nhân của cán bộ/giảng viên (nhansuapi, controller NS_QT_*).
 * Cách gọi giống cổng cán bộ web (IUNEW-CanBo src/lib/quatrinh-*.ts):
 *   - LayDanhSach: GET ?strNhanSu_HoSoCanBo_Id=<userId>
 *   - ThemMoi / CapNhat / Xoa: POST form-urlencoded (không mã hoá)
 *   - Danh mục: GET cmsapi CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM
 *   - Cơ cấu tổ chức + ThietLapQuaTrinhCuoiCung: _MH mã hoá (callMh)
 */
import { API_HOSTS } from '../../config/apiHosts';
import type { ListFilter, ProcessEntity, ProcessField } from '../../config/lecturerProfileConfig';
import { callMh, getQuery, getUserId, UtilityApiError, MSG_LOAD_FAIL } from '../sinhVien/utilityMhClient';
import { apiGet, apiMh, apiPost } from './lecturerApi';

export type ProcessRow = Record<string, unknown> & { ID?: string };
export type DanhMucOption = { id: string; ten: string; ma?: string };
export type SaveResult = { success: boolean; message: string };

const A_DANHMUC = 'CMS_DanhMucThuocTinh/LayDanhSachDuLieuTheoBangDM';
const A_COCAU = 'NS_HoSo_V2_MH/DSA4BSAvKRIgIikVLiAvAy4P';
const F_COCAU = 'pkg_nhansu_hoso_v2.LayDanhSachToanBo';
const A_CUOICUNG = 'NS_QuaTrinh_MH/FSkoJDUNIDEQNCAVMygvKQI0LigCNC8m';
const F_CUOICUNG = 'pkg_nhansu_quatrinh.ThietLapQuaTrinhCuoiCung';

const s = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** Giá trị đầu tiên có nội dung trong các cột. */
export function pick(row: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!row) return '';
  for (const k of keys) {
    const v = s(row[k]).trim();
    if (v) return v;
  }
  return '';
}

function msgOf(j: { Message?: unknown } | null | undefined): string {
  return s(j?.Message).trim();
}

export async function fetchProcessList(
  entity: ProcessEntity,
  chucNangId = '',
  filters: Record<string, string> = {},
): Promise<ProcessRow[]> {
  const userId = await getUserId();
  const query = entity.listQuery ? entity.listQuery(userId, filters) : { strNhanSu_HoSoCanBo_Id: userId, ...filters };
  const j = entity.listMh
    ? await apiMh<ProcessRow[]>(entity.listMh.action, { func: entity.listMh.func, ...query }, chucNangId)
    : await apiGet<ProcessRow[]>(`${entity.controller}/${entity.listAction || 'LayDanhSach'}`, query, chucNangId);
  if (!j.Success) throw new UtilityApiError(msgOf(j) || MSG_LOAD_FAIL);
  const d: unknown = j.Data;
  // Một số API trả { rs: [...] } hoặc object đơn
  if (Array.isArray(d)) return d as ProcessRow[];
  if (d && typeof d === 'object') {
    const inner = Object.values(d as Record<string, unknown>).find(Array.isArray);
    return (inner as ProcessRow[]) || [d as ProcessRow];
  }
  return [];
}

const danhMucCache = new Map<string, Promise<DanhMucOption[]>>();

async function loadDanhMuc(ma: string): Promise<DanhMucOption[]> {
  if (ma === 'COCAU') {
    const j = await callMh<Array<{ ID?: string; TEN?: string }>>(API_HOSTS.nhanSu, A_COCAU, {
      func: F_COCAU,
      dTrangThai: 1,
      strLoaiCoCauToChuc_Id: '',
      strCoCauToChucCha_Id: '',
    });
    const rows = Array.isArray(j.Data) ? j.Data : [];
    return rows.map((r) => ({ id: s(r.ID), ten: s(r.TEN) })).filter((x) => x.id);
  }
  const j = await getQuery<Array<{ ID?: string; TEN?: string; MA?: string }>>(API_HOSTS.cms, A_DANHMUC, {
    strMaBangDanhMuc: ma,
    strTieuChiSapXep: '',
    dTrangThai: 1,
  });
  const rows = j.Success && Array.isArray(j.Data) ? j.Data : [];
  return rows.map((r) => ({ id: s(r.ID), ten: s(r.TEN), ma: s(r.MA) })).filter((x) => x.id);
}

/** Danh mục (cache theo phiên chạy app; lỗi thì không cache để lần sau thử lại). */
export function fetchDanhMuc(ma: string): Promise<DanhMucOption[]> {
  const hit = danhMucCache.get(ma);
  if (hit) return hit;
  const p = loadDanhMuc(ma).catch((e) => {
    danhMucCache.delete(ma);
    throw e;
  });
  danhMucCache.set(ma, p);
  return p;
}

export async function fetchDanhMucForEntity(entity: ProcessEntity): Promise<Record<string, DanhMucOption[]>> {
  const codes = Array.from(new Set(entity.fields.map((x) => x.danhMuc).filter(Boolean) as string[]));
  const out: Record<string, DanhMucOption[]> = {};
  await Promise.all(
    codes.map(async (c) => {
      out[c] = await fetchDanhMuc(c).catch(() => []);
    }),
  );
  return out;
}

export function formValuesFromRow(entity: ProcessEntity, row: ProcessRow | null): Record<string, string> {
  const v: Record<string, string> = {};
  for (const fld of entity.fields) v[fld.key] = row ? pick(row, fld.rowKeys) : '';
  return v;
}

const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function validateForm(entity: ProcessEntity, values: Record<string, string>): Record<string, string> {
  const errs: Record<string, string> = {};
  for (const fld of entity.fields) {
    const val = (values[fld.key] || '').trim();
    if (fld.required && !val) {
      errs[fld.key] = `${fld.label} không được để trống`;
      continue;
    }
    if (!val) continue;
    if (fld.type === 'date') {
      const m = DATE_RE.exec(val);
      const d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
      if (!m || !d || d.getDate() !== +m[1] || d.getMonth() !== +m[2] - 1) errs[fld.key] = 'Ngày không hợp lệ (dd/mm/yyyy)';
    } else if (fld.type === 'year') {
      if (!/^\d{4}$/.test(val)) errs[fld.key] = 'Năm gồm 4 chữ số';
    } else if (fld.type === 'number') {
      if (!/^-?\d+([.,]\d+)?$/.test(val)) errs[fld.key] = 'Phải là số';
    }
  }
  const dates = entity.fields.filter((x) => x.type === 'date');
  const from = dates.find((x) => /^(tuNgay|batDau)$/.test(x.key));
  const to = dates.find((x) => /^(denNgay|ketThuc)$/.test(x.key));
  if (from && to && !errs[from.key] && !errs[to.key]) {
    const a = DATE_RE.exec(values[from.key] || '');
    const b = DATE_RE.exec(values[to.key] || '');
    if (a && b && `${b[3]}${b[2]}${b[1]}` < `${a[3]}${a[2]}${a[1]}`) {
      errs[to.key] = `${to.label} phải sau ${from.label.toLowerCase()}`;
    }
  }
  return errs;
}

function payloadOf(fields: ProcessField[], values: Record<string, string>): Record<string, string> {
  const p: Record<string, string> = {};
  for (const fld of fields) {
    let val = (values[fld.key] || '').trim();
    if (fld.type === 'number') val = val.replace(',', '.');
    for (const param of fld.params) p[param] = val;
  }
  return p;
}

export async function saveProcess(
  entity: ProcessEntity,
  id: string | null,
  values: Record<string, string>,
  chucNangId = '',
): Promise<SaveResult> {
  const userId = await getUserId();
  const action = `${entity.controller}/${id ? 'CapNhat' : 'ThemMoi'}`;
  const owner = entity.ownerParam === undefined ? 'strNhanSu_HoSoCanBo_Id' : entity.ownerParam;
  const j = await apiPost(action, {
    ...entity.base,
    ...payloadOf(entity.fields, values),
    [entity.idParam || 'strId']: id || '',
    ...(owner ? { [owner]: userId } : {}),
    strNguoiThucHien_Id: userId,
  }, chucNangId);
  if (j.Success && !id && entity.maBangCuoiCung) {
    // Web cũ: thêm mới xong gọi ThietLapQuaTrinhCuoiCung để đánh dấu quá trình hiện tại
    await callMh(API_HOSTS.nhanSu, A_CUOICUNG, {
      func: F_CUOICUNG,
      strMaQuaTrinhThongTin: entity.maBangCuoiCung,
      strChucNang_Id: chucNangId,
    }).catch(() => null);
  }
  return {
    success: !!j.Success,
    message: msgOf(j) || (j.Success ? (id ? 'Đã cập nhật.' : 'Đã thêm mới.') : 'Lưu không thành công.'),
  };
}

export async function deleteProcess(entity: ProcessEntity, id: string, chucNangId = ''): Promise<SaveResult> {
  const userId = await getUserId();
  const j = await apiPost(`${entity.controller}/Xoa`, {
    [entity.deleteParam || 'strIds']: id,
    strNguoiThucHien_Id: userId,
  }, chucNangId);
  return { success: !!j.Success, message: msgOf(j) || (j.Success ? 'Đã xoá.' : 'Xoá không thành công.') };
}

/** Lựa chọn cho một bộ lọc đầu danh sách. */
export async function fetchFilterOptions(filter: ListFilter, chucNangId = ''): Promise<DanhMucOption[]> {
  const src = filter.source;
  if ('options' in src) return src.options;
  if ('danhMuc' in src) return fetchDanhMuc(src.danhMuc);
  const j = src.func
    ? await apiMh<Record<string, unknown>[]>(src.action, { func: src.func, ...(src.query || {}) }, chucNangId)
    : await apiGet<Record<string, unknown>[]>(src.action, src.query || {}, chucNangId);
  if (!j.Success) throw new UtilityApiError(msgOf(j) || MSG_LOAD_FAIL);
  const rows = Array.isArray(j.Data) ? j.Data : [];
  const keys = Array.isArray(src.labelKey) ? src.labelKey : [src.labelKey];
  return rows
    .map((r) => ({
      id: s(r[src.idKey]),
      ten: src.joinLabel ? keys.map((k) => s(r[k]).trim()).filter(Boolean).join(' - ') : pick(r, keys),
    }))
    .filter((x) => x.id);
}
