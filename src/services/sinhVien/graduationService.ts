/**
 * Đăng ký xét - hoãn xét tốt nghiệp — cổng SV web /congsinhvien/hoctap/hoantotnghiep
 * (IUNEW-SinhVien src/lib/graduation.ts + src/app/api/graduation/*).
 *
 *  - Danh sách đợt xét theo chương trình (LayDSKeHoachCaNhan)
 *  - Xác nhận theo kế hoạch (tình trạng + lý do)          → Them_TN_KeHoachDangKy
 *  - Khai chứng chỉ đã có (minh chứng) / sửa / xoá       → Them_TN_NguoiHoc_ChungChi / Xoa_…
 *  - Tự xét tốt nghiệp (xem kết quả + chạy "Xét")         → LayKetQuaTuXetTotNghiep / TinhToan
 * Mã action _MH lấy nguyên từ web. Mã người học luôn là người đang đăng nhập.
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  htCallMH,
  htCleanMessage,
  htFetchDanhMuc,
  htGetUserId,
  htRows,
  htStr,
  type HtOption,
} from './htApiService';

const ACTION_PROGRAMS = 'DKH_Chung_MH/DSA4BRICKTQuLyYVMygvKQPP';
const ACTION_PLANS = 'TN_DangKy_MH/DSA4BRIKJAkuICIpAiAPKSAv';
const ACTION_SAVE_CONFIRM = 'TN_DangKy_MH/FSkkLB4VDx4KJAkuICIpHgUgLyYKOAPP';
const ACTION_SAVE_CERT = 'TN_DangKy_MH/FSkkLB4VDx4PJjQuKAkuIh4JLiIRKSAvHgIgMQPP';
const ACTION_DELETE_CERT = 'TN_DangKy_MH/GS4gHhUPHg8mNC4oCS4iHgkuIhEpIC8eAiAx';
const ACTION_LIST_CERTS = 'TN_DangKy_MH/DSA4BRIVDx4PJjQuKAkuIh4JLiIRKSAvHgIgMQPP';
const ACTION_CERTS_TO_RECOGNIZE = 'TN_DangKy_MH/DSA4BRIRKSAvDS4gKAIpNC8mAiko';
const ACTION_CERT_TYPES = 'SV_CongNhanDiem_MH/DSA4BRINLiAoAgIeAyAvJgUoJCwP';
const ACTION_CERT_SUBTYPES = 'SV_CongNhanDiem_MH/DSA4BRINLiAoAgIeAwUVKSQuESkgLw0uICgP';
const ACTION_LOCATIONS_BY_TYPE = 'SV_CongNhanDiem_MH/DSA4BRICLhIuBSAuFSAuFSkkLg0uICgP';
const ACTION_RUN_SELF_EVAL = 'TN_TinhToan_MH/GSQ1BSgkNAooJC8eFQ8eAgIeBQAeAiAPKSAv';
const ACTION_GET_SELF_EVAL = 'TN_DangKy_MH/DSA4CiQ1EDQgFSkuLyYVKC8FKCQ0CigkLxkkNQPP';

export type ListResult<T> = { ok: true; items: T[] } | { ok: false; message: string };
export type MutationResult = { success: boolean; message: string };
export type { HtOption };

type IdName = { ID?: unknown; TEN?: unknown };
function mapIdName(rows: unknown): HtOption[] {
  return htRows<IdName>(rows)
    .map((d) => ({ id: htStr(d.ID), name: htStr(d.TEN) }))
    .filter((d) => d.id);
}

// ===== Chương trình =====
export async function getGradPrograms(): Promise<ListResult<HtOption>> {
  const userId = await htGetUserId();
  type Row = { DAOTAO_TOCHUCCHUONGTRINH_ID?: unknown; DAOTAO_TOCHUCCHUONGTRINH_TEN?: unknown };
  const r = await htCallMH<Row[]>(API_HOSTS.dangKyHoc, ACTION_PROGRAMS, { strQLSV_NguoiHoc_Id: userId });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách chương trình.') };
  return {
    ok: true,
    items: htRows<Row>(r.Data)
      .map((p) => ({ id: htStr(p.DAOTAO_TOCHUCCHUONGTRINH_ID), name: htStr(p.DAOTAO_TOCHUCCHUONGTRINH_TEN) }))
      .filter((p) => p.id),
  };
}

// ===== Đợt xét =====
export type GradPlan = {
  id: string;
  name: string;
  categoryName: string;
  registrationStatus: string;
  feedback: string;
};

export async function getGradPlans(programId: string): Promise<ListResult<GradPlan>> {
  type Row = { ID?: unknown; TEN?: unknown; PHANLOAI_TEN?: unknown; TINHTRANGDANGKY?: unknown; PHANHOI?: unknown };
  const r = await htCallMH<Row[]>(API_HOSTS.totNghiep, ACTION_PLANS, { strDaoTao_ChuongTrinh_Id: programId });
  if (!r.Success) {
    return {
      ok: false,
      message: htCleanMessage(r.Message, 'Không tải được danh sách đợt xét tốt nghiệp. Vui lòng thử lại.'),
    };
  }
  return {
    ok: true,
    items: htRows<Row>(r.Data).map((p) => ({
      id: htStr(p.ID),
      name: htStr(p.TEN),
      categoryName: htStr(p.PHANLOAI_TEN),
      registrationStatus: htStr(p.TINHTRANGDANGKY),
      feedback: htStr(p.PHANHOI),
    })),
  };
}

// ===== Danh mục =====
/** TN.KEHOACH.DANGKY.TINHTRANG — giá trị là MA (như web) */
export async function getConfirmStatuses(): Promise<HtOption[]> {
  return (await htFetchDanhMuc('TN.KEHOACH.DANGKY.TINHTRANG', 'MA')) ?? [];
}

/** Chứng chỉ cần công nhận (LayDSPhanLoaiChungChi) */
export async function getCertsToRecognize(): Promise<HtOption[]> {
  const r = await htCallMH<IdName[]>(API_HOSTS.totNghiep, ACTION_CERTS_TO_RECOGNIZE, {});
  return r.Success ? mapIdName(r.Data) : [];
}

/** Loại chứng chỉ (LayDSLoaiCC_BangDiem) */
export async function getGradCertTypes(): Promise<HtOption[]> {
  const r = await htCallMH<IdName[]>(API_HOSTS.sinhVien, ACTION_CERT_TYPES, {});
  return r.Success ? mapIdName(r.Data) : [];
}

/** Loại công nhận theo loại chứng chỉ (LayDSLoaiCC_BDTheoPhanLoai) */
export async function getCertSubtypes(certTypeId: string): Promise<ListResult<HtOption>> {
  const r = await htCallMH<IdName[]>(API_HOSTS.sinhVien, ACTION_CERT_SUBTYPES, { strLoaiCC_BD_Id: certTypeId });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách loại công nhận.') };
  return { ok: true, items: mapIdName(r.Data) };
}

/** Cơ sở đào tạo theo loại công nhận (LayDSCoSoDaoTaoTheoLoai) */
export async function getLocationsByType(recogTypeId: string): Promise<ListResult<HtOption>> {
  const r = await htCallMH<IdName[]>(API_HOSTS.sinhVien, ACTION_LOCATIONS_BY_TYPE, { strLoaiCongNhan_Id: recogTypeId });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách cơ sở đào tạo.') };
  return { ok: true, items: mapIdName(r.Data) };
}

// ===== Xác nhận theo kế hoạch =====
export async function saveGradConfirm(
  planId: string,
  programId: string,
  statusId: string,
  description: string,
): Promise<MutationResult> {
  if (!planId) return { success: false, message: 'Thiếu tham số' };
  const userId = await htGetUserId();
  const r = await htCallMH(API_HOSTS.totNghiep, ACTION_SAVE_CONFIRM, {
    strTN_KeHoach_Id: planId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: programId,
    strTinhTrang_Id: statusId,
    strMoTa: description,
  });
  return r.Success
    ? { success: true, message: 'Lưu thành công' }
    : { success: false, message: htCleanMessage(r.Message, 'Lưu thất bại. Vui lòng thử lại.') };
}

// ===== Chứng chỉ đã có (minh chứng) =====
export type EvidenceCert = {
  id: string;
  categoryName: string;
  certInfoId: string;
  recognitionTypeId: string;
  certTypeId: string;
  score: string;
  locationName: string;
  locationId: string;
  issueDate: string;
  expiryDate: string;
  note: string;
};

type UpstreamCert = {
  ID?: unknown;
  PHANLOAI_ID?: unknown;
  PHANLOAI_TEN?: unknown;
  THONGTINHOCPHAN_CHUNGCHI_ID?: unknown;
  LOAICONGNHAN_ID?: unknown;
  DIEM?: unknown;
  DIEM_COSODAOTAOCNDIEM_TEN?: unknown;
  DIEM_COSODAOTAOCONGNHANDIEM_ID?: unknown;
  NGAYCAP?: unknown;
  NGAYHETHAN?: unknown;
  GHICHU?: unknown;
};

export async function getEvidenceCerts(planId: string): Promise<ListResult<EvidenceCert>> {
  if (!planId) return { ok: true, items: [] };
  const userId = await htGetUserId();
  const r = await htCallMH<{ rs?: UpstreamCert[] }>(API_HOSTS.totNghiep, ACTION_LIST_CERTS, {
    strTN_KeHoach_Id: planId,
    strQLSV_NguoiHoc_Id: userId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách chứng chỉ.') };
  const d = (r.Data && typeof r.Data === 'object' ? r.Data : {}) as { rs?: UpstreamCert[] };
  return {
    ok: true,
    items: htRows<UpstreamCert>(d.rs).map((x) => ({
      id: htStr(x.ID),
      categoryName: htStr(x.PHANLOAI_TEN),
      certInfoId: htStr(x.THONGTINHOCPHAN_CHUNGCHI_ID),
      recognitionTypeId: htStr(x.LOAICONGNHAN_ID),
      certTypeId: htStr(x.PHANLOAI_ID),
      score: htStr(x.DIEM),
      locationName: htStr(x.DIEM_COSODAOTAOCNDIEM_TEN),
      locationId: htStr(x.DIEM_COSODAOTAOCONGNHANDIEM_ID),
      issueDate: htStr(x.NGAYCAP),
      expiryDate: htStr(x.NGAYHETHAN),
      note: htStr(x.GHICHU),
    })),
  };
}

export type EvidenceCertInput = {
  id?: string;
  /** PhanLoai_Id (chứng chỉ cần công nhận) */
  certToRecognizeId: string;
  /** THONGTINHOCPHAN_CHUNGCHI_ID (loại chứng chỉ) */
  certInfoId: string;
  recognitionTypeId: string;
  locationId: string;
  score: string;
  issueDate: string;
  expiryDate: string;
  note: string;
};

export async function saveEvidenceCert(planId: string, input: EvidenceCertInput): Promise<MutationResult> {
  if (!planId) return { success: false, message: 'Thiếu tham số' };
  const userId = await htGetUserId();
  const r = await htCallMH(API_HOSTS.totNghiep, ACTION_SAVE_CERT, {
    strId: input.id ?? '',
    strTN_KeHoach_Id: planId,
    strLoaiCongNhan_Id: input.recognitionTypeId,
    strQLSV_NguoiHoc_Id: userId,
    strPhanLoai_Id: input.certToRecognizeId,
    strDiem_CoSoCongNhan_Id: input.locationId,
    strGhiChu: input.note,
    strNgayHetHan: input.expiryDate,
    strNgayCap: input.issueDate,
    strDiem: input.score,
    strThongTinHocPhan_ChungChi: input.certInfoId,
  });
  return r.Success
    ? { success: true, message: input.id ? 'Cập nhật thành công' : 'Thêm mới thành công' }
    : { success: false, message: htCleanMessage(r.Message, 'Lưu thất bại. Vui lòng thử lại.') };
}

export async function deleteEvidenceCert(certId: string): Promise<MutationResult> {
  if (!certId) return { success: false, message: 'Thiếu ID' };
  const r = await htCallMH(API_HOSTS.totNghiep, ACTION_DELETE_CERT, { strId: certId });
  return r.Success
    ? { success: true, message: 'Xóa thành công' }
    : { success: false, message: htCleanMessage(r.Message, 'Xóa thất bại. Vui lòng thử lại.') };
}

// ===== Tự xét tốt nghiệp =====
export type SelfEvalData = {
  condition: string;
  result: string;
  criteria: { name: string; result: string }[];
};

export async function getSelfEval(planId: string): Promise<{ ok: true; data: SelfEvalData } | { ok: false; message: string }> {
  const userId = await htGetUserId();
  type Crit = { TEN?: unknown; KETQUA?: unknown };
  type Ev = { DIEUKIEN?: unknown; KETQUA?: unknown };
  const r = await htCallMH<{ rs?: Ev[]; rsTieuChi?: Crit[] }>(API_HOSTS.totNghiep, ACTION_GET_SELF_EVAL, {
    strTN_KeHoach_Id: planId,
    strQLSV_NguoiHoc_Id: userId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được kết quả tự xét tốt nghiệp.') };
  const d = (r.Data && typeof r.Data === 'object' ? r.Data : {}) as { rs?: Ev[]; rsTieuChi?: Crit[] };
  const first = htRows<Ev>(d.rs)[0];
  return {
    ok: true,
    data: {
      condition: htStr(first?.DIEUKIEN),
      result: htStr(first?.KETQUA),
      criteria: htRows<Crit>(d.rsTieuChi).map((c) => ({ name: htStr(c.TEN), result: htStr(c.KETQUA) })),
    },
  };
}

/** Nút "Xét": pkg tính toán xét điều kiện tốt nghiệp cho chính người học */
export async function runSelfEval(planId: string): Promise<MutationResult> {
  if (!planId) return { success: false, message: 'Thiếu tham số' };
  const userId = await htGetUserId();
  const r = await htCallMH(API_HOSTS.totNghiep, ACTION_RUN_SELF_EVAL, {
    strQLSV_NguoiHoc_Id: userId,
    strTN_KeHoach_Id: planId,
  });
  return r.Success
    ? { success: true, message: 'Thực hiện xong' }
    : { success: false, message: htCleanMessage(r.Message, 'Xét thất bại. Vui lòng thử lại.') };
}

/**
 * Kết quả / phản hồi xét tốt nghiệp có phải "đạt" không (để tô xanh) — isPassResult của web:
 * cụm phủ định ("Không đạt", "Chưa thoả", "quá hạn"…) kiểm trước.
 */
export function isPassResult(text: string | null | undefined): boolean {
  const t = (text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return false;
  if (/\b(khong|chua|truot)\b|\bqua han\b/.test(t)) return false;
  return /\b(dat|thoa|qua)\b|\bdu dieu kien\b/.test(t);
}
