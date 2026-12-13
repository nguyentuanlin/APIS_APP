/**
 * Công nhận điểm — 2 trang của cổng SV web (IUNEW-SinhVien):
 *  1. /congsinhvien/hoctap/congnhandiem   (src/lib/congnhandiem.ts) → GradeRecognitionScreen
 *     Đăng ký công nhận theo học phần: loại công nhận, cơ sở đào tạo, ngày cấp… + file minh chứng
 *     (SV_Files, khoá "CongNhan" + kế hoạch + mã người học).
 *  2. /congsinhvien/dangkyhoc/congnhandiemv3 (src/lib/credit-recognition.ts) → GradeRecognitionV3Screen
 *     Công nhận từ bảng điểm (học phần đã học ở nơi khác) / từ chứng chỉ (đầu điểm, cấp độ).
 *
 * Mã action _MH lấy nguyên từ web. Mã người học luôn là người đang đăng nhập.
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  htCallMH,
  htCleanMessage,
  htFetchDanhMuc,
  htGetUserId,
  htNum,
  htRows,
  htStr,
  type HtOption,
} from './htApiService';
import {
  htAttachFiles,
  htDeleteFile,
  htListFiles,
  type HtPickedFile,
  type HtStoredFile,
} from './htUploadService';

// ===== Dùng chung 2 trang =====
const ACTION_PLANS = 'SV_CongNhanDiem_MH/DSA4BRIKJAkuICIpAi4vJg8pIC8P';
const ACTION_PROGRAMS = 'DKH_Chung_MH/DSA4BRICKTQuLyYVMygvKQPP';
const ACTION_SUBJECTS = 'SV_CongNhanDiem_MH/DSA4BRICKTQuLyYVMygvKQkuIgPP';
const ACTION_LOCATIONS = 'D_ThongTin_MH/DSA4BRIFKCQsHgIuEi4CLi8mDykgLwUoJCwP';

// ===== Trang v3 (credit-recognition.ts) =====
const ACTION_CERTS = 'SV_CongNhanDiem_MH/DSA4BRIFKCQsHhUpLi8mFSgvHgIpNC8mAiko';
const ACTION_LEVELS = 'SV_CongNhanDiem_MH/DSAYBRIFKCQsHhUVHgICHgIgMQUu';
const ACTION_GRADE_FIELDS = 'SV_CongNhanDiem_MH/DSA4BRIFIDQFKCQsHgICHgIgMQUuHhA0OAUuKAPP';
const ACTION_CERT_INFO = 'SV_CongNhanDiem_MH/DSA4FRUFKCQsHg8mNC4oCS4iHgUoJCweAgIP';
const ACTION_GRADE_VALUES = 'SV_CongNhanDiem_MH/DSA4BiggFTMoDyY0LigJLiIeBSgkLB4CAgPP';
const ACTION_AVAILABLE_SUBJECTS = 'SV_CongNhanDiem_MH/DSA4BRIJLiIRKSAvBTQuIhA0OAUuKBUpJC4CAgPP';
const ACTION_REGISTERED_SUBJECTS = 'SV_CongNhanDiem_MH/DSA4BRIJLiIRKSAvBSAZICIPKSAvFSkkLgIC';
const ACTION_TT_FIELDS = 'SV_CND_ThongTin_MH/DSA4BRIVFQICDC4TLi8m';
const ACTION_RESULTS = 'SV_CongNhanDiem_MH/DSA4BRIKJDUQNCACLi8mDykgLxU0AyAvJgUoJCwP';
const ACTION_TRANSCRIPT_GRADES = 'SV_CongNhanDiem_MH/DSA4BRIFKCQsHg8mNC4oCS4iHgUoJCweAg8eCREP';
const ACTION_TRANSCRIPT_INFO = 'SV_CongNhanDiem_MH/DSA4FRUCLi8mDykgLxU0AyAvJgUoJCwP';
const ACTION_SAVE_CN_HEADER = 'SV_CongNhanDiem_MH/FSkkLB4FKCQsHg8mNC4oCS4iHgUoJCweAg8P';
const ACTION_SAVE_CN_ROW = 'SV_CongNhanDiem_MH/FSkkLB4FKCQsHg8mNC4oCS4iHgUoJCweAg8eCREP';
const ACTION_DELETE_CN_HEADER = 'SV_CongNhanDiem_MH/GS4gHgUoJCweDyY0LigJLiIeBSgkLB4CDwPP';
const ACTION_DELETE_CN_ROW = 'SV_CongNhanDiem_MH/GS4gHgUoJCweDyY0LigJLiIeBSgkLB4CDx4JEQPP';
const ACTION_SAVE_CERT = 'SV_CongNhanDiem_MH/FSkkLB4FKCQsHg8mNC4oCS4iHgUoJCweAgIP';
const ACTION_SAVE_CERT_GRADE = 'SV_CongNhanDiem_MH/FSkkLB4FKCQsHg8JHgUoJCweAgIeBTQNKCQ0';
const ACTION_DELETE_CERT = 'SV_CongNhanDiem_MH/GS4gHgUoJCweDyY0LigJLiIeBSgkLB4CDwPP';
const ACTION_SAVE_INFO_FIELD = 'SV_CND_ThongTin_MH/FSkkLB4FKCQsHgICHhUVHgwuEy4vJh4FNA0oJDQP';

// ===== Trang hoctap/congnhandiem (congnhandiem.ts) =====
const ACTION_REGISTER_ROWS = 'SV_CongNhanDiem_MH/DSA4BRIFIC8mCjgCLi8mDykgLwPP';
const ACTION_DETAIL = 'SV_CongNhanDiem_MH/DSA4FRUFKCQsHg8mNC4oCS4iHgkuIhEpIC8eAiAx';
const ACTION_LOCATIONS_BY_TYPE = 'SV_CongNhanDiem_MH/DSA4BRICLhIuBSAuFSAuFSkkLg0uICgP';
const ACTION_CERT_CATEGORIES = 'SV_CongNhanDiem_MH/DSA4BRINLiAoAgIeAyAvJgUoJCwP';
const ACTION_REC_TYPES_BY_CERT = 'SV_CongNhanDiem_MH/DSA4BRINLiAoAgIeAwUVKSQuESkgLw0uICgP';
const ACTION_SAVE = 'SV_CongNhanDiem_MH/FSkkLB4FKCQsHg8mNC4oCS4iHgkuIhEpIC8eAiAx';
const ACTION_DELETE = 'SV_CongNhanDiem_MH/GS4gHgUoJCweDyY0LigJLiIeCS4iESkgLx4CIDEP';

const GENERIC_ERROR = 'Không lấy được dữ liệu từ hệ thống đào tạo. Vui lòng thử lại sau.';

export type ListResult<T> = { ok: true; items: T[] } | { ok: false; message: string };
export type MutationResult = { success: boolean; message: string };

const sv = (action: string) => [API_HOSTS.sinhVien, action] as const;

type IdName = { ID?: unknown; TEN?: unknown };

function mapIdName(rows: unknown): HtOption[] {
  return htRows<IdName>(rows)
    .map((r) => ({ id: htStr(r.ID), name: htStr(r.TEN) }))
    .filter((r) => r.id);
}

async function callList(action: string, payload: Record<string, unknown>): Promise<ListResult<HtOption>> {
  const r = await htCallMH<IdName[]>(...sv(action), payload);
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, GENERIC_ERROR) };
  return { ok: true, items: mapIdName(r.Data) };
}

// =====================================================================
// Dùng chung
// =====================================================================

export type PlanOption = HtOption & { preselect: boolean };

/** Mục THONGTIN8 = "CHON" (mục cuối thắng), không có thì chỉ chọn khi danh sách có đúng 1 mục */
export function pickInitial(list: { id: string; preselect?: boolean }[]): string {
  const marked = list.filter((x) => x.preselect);
  if (marked.length > 0) return marked[marked.length - 1].id;
  return list.length === 1 ? list[0].id : '';
}

/** LayDSKeHoachCongNhan */
export async function getPlans(): Promise<ListResult<PlanOption>> {
  const userId = await htGetUserId();
  const r = await htCallMH<Array<{ ID?: unknown; TEN?: unknown; THONGTIN8?: unknown }>>(...sv(ACTION_PLANS), {
    strNguoiThucHien_Id: userId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, GENERIC_ERROR) };
  return {
    ok: true,
    items: htRows<{ ID?: unknown; TEN?: unknown; THONGTIN8?: unknown }>(r.Data)
      .map((p) => ({ id: htStr(p.ID), name: htStr(p.TEN), preselect: htStr(p.THONGTIN8) === 'CHON' }))
      .filter((p) => p.id),
  };
}

/** pkg_dangkyhoc_chung.LayDSChuongTrinh (DKH_Chung_MH) */
export async function getPrograms(): Promise<ListResult<PlanOption>> {
  const userId = await htGetUserId();
  type Row = { DAOTAO_TOCHUCCHUONGTRINH_ID?: unknown; DAOTAO_TOCHUCCHUONGTRINH_TEN?: unknown; THONGTIN8?: unknown };
  const r = await htCallMH<Row[]>(API_HOSTS.dangKyHoc, ACTION_PROGRAMS, { strQLSV_NguoiHoc_Id: userId });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, GENERIC_ERROR) };
  return {
    ok: true,
    items: htRows<Row>(r.Data)
      .map((p) => ({
        id: htStr(p.DAOTAO_TOCHUCCHUONGTRINH_ID),
        name: htStr(p.DAOTAO_TOCHUCCHUONGTRINH_TEN),
        preselect: htStr(p.THONGTIN8) === 'CHON',
      }))
      .filter((p) => p.id),
  };
}

export type RecognitionSubject = {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  credits: string;
  currentResult: string;
  newResult: string;
  statusName: string;
  hasStatus: boolean;
  /** DADANGKYCONGNHAN (trang hoctap/congnhandiem — phép thử truthy như web cũ) */
  registered: boolean;
  /** TINHTRANG_TEN ("Hết hiệu lực" thì coi như chưa đăng ký) */
  tinhTrangTen: string;
};

type UpstreamSubject = {
  ID?: unknown;
  DAOTAO_HOCPHAN_ID?: unknown;
  DAOTAO_HOCPHAN_MA?: unknown;
  DAOTAO_HOCPHAN_TEN?: unknown;
  HOCTRINHAPDUNGHOCTAP?: unknown;
  KETQUA?: unknown;
  KETQUAMOI?: unknown;
  TINHTRANGCONGNHAN?: unknown;
  TINHTRANGCONGNHAN_TEN?: unknown;
  DADANGKYCONGNHAN?: unknown;
  TINHTRANG_TEN?: unknown;
};

/**
 * LayDSChuongTrinhHoc. `planId = null` → không gửi strDiem_KeHoachCongNhan_Id (đúng payload của
 * trang hoctap/congnhandiem); trang v3 gửi kèm kế hoạch.
 */
export async function getSubjects(
  programId: string,
  planId: string | null,
): Promise<ListResult<RecognitionSubject>> {
  if (!programId) return { ok: false, message: 'Vui lòng chọn chương trình' };
  const r = await htCallMH<UpstreamSubject[]>(...sv(ACTION_SUBJECTS), {
    strDaoTao_ChuongTrinh_Id: programId,
    ...(planId === null ? {} : { strDiem_KeHoachCongNhan_Id: planId }),
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách học phần.') };
  return {
    ok: true,
    items: htRows<UpstreamSubject>(r.Data).map((x) => ({
      id: htStr(x.ID),
      subjectId: htStr(x.DAOTAO_HOCPHAN_ID),
      subjectCode: htStr(x.DAOTAO_HOCPHAN_MA),
      subjectName: htStr(x.DAOTAO_HOCPHAN_TEN),
      credits: htStr(x.HOCTRINHAPDUNGHOCTAP),
      currentResult: htStr(x.KETQUA),
      newResult: htStr(x.KETQUAMOI),
      statusName: htStr(x.TINHTRANGCONGNHAN_TEN),
      hasStatus: Boolean(x.TINHTRANGCONGNHAN),
      registered: Boolean(x.DADANGKYCONGNHAN),
      tinhTrangTen: htStr(x.TINHTRANG_TEN),
    })),
  };
}

/** pkg_diem_thongtin.LayDSDiem_CoSoCongNhanDiem (D_ThongTin_MH) — danh mục cơ sở đào tạo/nơi cấp */
export async function getLocations(): Promise<HtOption[]> {
  const r = await htCallMH<IdName[]>(API_HOSTS.quanLyDiem, ACTION_LOCATIONS, {
    strTuKhoa: '',
    strPhanLoai_Id: '',
    pageIndex: 1,
    pageSize: 1000000,
  });
  return r.Success ? mapIdName(r.Data) : [];
}

// =====================================================================
// Trang v3 — Công nhận từ chứng chỉ
// =====================================================================

/** Danh mục DIEM.CHUNGCHI.PHANLOAI — giá trị là MA (web gửi strPhanLoaiCC_Id = MA) */
export async function getCertTypes(): Promise<HtOption[]> {
  return (await htFetchDanhMuc('DIEM.CHUNGCHI.PHANLOAI', 'MA')) ?? [];
}

export async function getCertificates(certTypeId: string): Promise<ListResult<HtOption>> {
  const r = await htCallMH<Array<{ ID?: unknown; TENCHUNGCHI?: unknown }>>(...sv(ACTION_CERTS), {
    strPhanLoaiCC_Id: certTypeId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách chứng chỉ.') };
  return {
    ok: true,
    items: htRows<{ ID?: unknown; TENCHUNGCHI?: unknown }>(r.Data)
      .map((c) => ({ id: htStr(c.ID), name: htStr(c.TENCHUNGCHI) }))
      .filter((c) => c.id),
  };
}

export async function getLevels(certTypeId: string, certId: string): Promise<ListResult<HtOption>> {
  const r = await htCallMH<Array<{ ID?: unknown; TENCAPDO?: unknown }>>(...sv(ACTION_LEVELS), {
    strPhanLoaiCC_Id: certTypeId,
    strDiem_ThongTin_ChungChi_Id: certId,
    strDaoTao_HocPhan_Id: '',
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được danh sách cấp độ chứng chỉ.') };
  return {
    ok: true,
    items: htRows<{ ID?: unknown; TENCAPDO?: unknown }>(r.Data)
      .map((l) => ({ id: htStr(l.ID), name: htStr(l.TENCAPDO) }))
      .filter((l) => l.id),
  };
}

export type GradeField = { id: string; componentId: string; componentName: string; scaleName: string };
export type GradeValue = { componentId: string; score: string; note: string };
export type CertInfo = { locationId: string; issueDate: string; expiryDate: string };
export type CertSubject = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  credits: string;
  scoreCongNhan: string;
};
export type InfoField = { id: string; name: string; required: boolean; dataType: string; value: string };
export type CertTabData = {
  fields: GradeField[];
  values: GradeValue[];
  info: CertInfo | null;
  available: CertSubject[];
  registered: CertSubject[];
  infoFields: InfoField[];
};

type UpstreamCertSubject = {
  DAOTAO_HOCPHAN_ID?: unknown;
  DAOTAO_HOCPHAN_MA?: unknown;
  DAOTAO_HOCPHAN_TEN?: unknown;
  DAOTAO_HOCPHAN_SOTIN?: unknown;
  DIEMCONGNHAN?: unknown;
};

function mapCertSubject(r: UpstreamCertSubject): CertSubject {
  return {
    subjectId: htStr(r.DAOTAO_HOCPHAN_ID),
    subjectCode: htStr(r.DAOTAO_HOCPHAN_MA),
    subjectName: htStr(r.DAOTAO_HOCPHAN_TEN),
    credits: htStr(r.DAOTAO_HOCPHAN_SOTIN),
    scoreCongNhan: htStr(r.DIEMCONGNHAN),
  };
}

async function getGradeFields(levelId: string): Promise<GradeField[]> {
  type Row = { ID?: unknown; DIEM_THANHPHANDIEM_ID?: unknown; DIEM_THANHPHANDIEM_TEN?: unknown; THANGDIEM_TEN?: unknown };
  const r = await htCallMH<Row[]>(...sv(ACTION_GRADE_FIELDS), { strDiem_ThongTin_CC_CapDo_Id: levelId });
  if (!r.Success) return [];
  return htRows<Row>(r.Data).map((x) => ({
    id: htStr(x.ID),
    componentId: htStr(x.DIEM_THANHPHANDIEM_ID),
    componentName: htStr(x.DIEM_THANHPHANDIEM_TEN),
    scaleName: htStr(x.THANGDIEM_TEN),
  }));
}

async function getInfoFields(planId: string, certId: string, userId: string): Promise<InfoField[]> {
  type Row = { ID?: unknown; TEN?: unknown; BATBUOC?: unknown; KIEUDULIEU?: unknown; TRUONGTHONGTIN_GIATRI?: unknown };
  const r = await htCallMH<Row[]>(API_HOSTS.sinhVien, ACTION_TT_FIELDS, {
    strDiem_KeHoachCongNhan_Id: planId,
    strDiem_ThongTin_ChungChi_Id: certId,
    strQLSV_NguoiHoc_Id: userId,
  });
  if (!r.Success) return [];
  return htRows<Row>(r.Data).map((x) => ({
    id: htStr(x.ID),
    name: htStr(x.TEN),
    required: Number(x.BATBUOC) === 1,
    dataType: htStr(x.KIEUDULIEU),
    value: htStr(x.TRUONGTHONGTIN_GIATRI),
  }));
}

/** Tab chứng chỉ: đầu điểm + điểm đã lưu + thông tin cấp + HP được xét / đã chọn + trường TT mở rộng */
export async function getCertTabData(
  planId: string,
  programId: string,
  certId: string,
  levelId: string,
): Promise<{ ok: true; data: CertTabData } | { ok: false; message: string }> {
  if (!levelId) return { ok: false, message: 'Thiếu cấp độ chứng chỉ' };
  const userId = await htGetUserId();
  const scope = {
    strDiem_TT_CC_CapDo_Id: levelId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: programId,
    strDiem_KeHoachCongNhan_Id: planId,
  };
  type InfoRow = { DIEM_COSODAOTAOCONGNHANDIEM_ID?: unknown; NGAYCAP?: unknown; NGAYHETHAN?: unknown };
  const [fields, infoRes, availRes, regRes, infoFields] = await Promise.all([
    getGradeFields(levelId),
    htCallMH<InfoRow[]>(...sv(ACTION_CERT_INFO), scope),
    htCallMH<UpstreamCertSubject[]>(...sv(ACTION_AVAILABLE_SUBJECTS), scope),
    htCallMH<UpstreamCertSubject[]>(...sv(ACTION_REGISTERED_SUBJECTS), scope),
    getInfoFields(planId, certId, userId),
  ]);
  if (!availRes.Success && !regRes.Success) {
    return { ok: false, message: htCleanMessage(availRes.Message, 'Không tải được thông tin chứng chỉ.') };
  }
  const infoRow = infoRes.Success ? htRows<InfoRow>(infoRes.Data)[0] : undefined;
  type ValRow = { DIEM_THANHPHANDIEM_ID?: unknown; DIEM?: unknown; GHICHU?: unknown };
  const values = (
    await Promise.all(
      fields.map(async (f) => {
        const r = await htCallMH<ValRow[]>(...sv(ACTION_GRADE_VALUES), {
          strQLSV_NguoiHoc_Id: userId,
          strDiem_KeHoachCongNhan_Id: planId,
          strDiem_ThongTin_CC_CapDo_Id: levelId,
          strDiem_ThanhPhanDiem_Id: f.componentId,
        });
        if (!r.Success) return [] as GradeValue[];
        return htRows<ValRow>(r.Data).map((v) => ({
          componentId: htStr(v.DIEM_THANHPHANDIEM_ID),
          score: htStr(v.DIEM),
          note: htStr(v.GHICHU),
        }));
      }),
    )
  ).flat();
  return {
    ok: true,
    data: {
      fields,
      values,
      info: infoRow
        ? {
            locationId: htStr(infoRow.DIEM_COSODAOTAOCONGNHANDIEM_ID),
            issueDate: htStr(infoRow.NGAYCAP),
            expiryDate: htStr(infoRow.NGAYHETHAN),
          }
        : null,
      available: availRes.Success ? htRows<UpstreamCertSubject>(availRes.Data).map(mapCertSubject) : [],
      registered: regRes.Success ? htRows<UpstreamCertSubject>(regRes.Data).map(mapCertSubject) : [],
      infoFields,
    },
  };
}

export type SaveCertificateInput = {
  planId: string;
  programId: string;
  certId: string;
  levelId: string;
  locationId: string;
  issueDate: string;
  expiryDate: string;
  grades: GradeValue[];
  infoFields: { fieldId: string; value: string }[];
};

export type SaveCertificateResult =
  | { success: false; message: string }
  | { success: true; savedGrades: number; totalGrades: number; savedFields: number; totalFields: number };

/** "Lưu thông tin": Them_Diem_NguoiHoc_Diem_CN (strLoai CC) → từng đầu điểm → từng trường TT */
export async function saveCertificate(a: SaveCertificateInput): Promise<SaveCertificateResult> {
  if (!a.levelId) return { success: false, message: 'Thiếu cấp độ chứng chỉ' };
  const userId = await htGetUserId();
  const header = await htCallMH(...sv(ACTION_SAVE_CERT), {
    strLoai: 'CC',
    strDiem_TT_CC_CapDo_Id: a.levelId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: a.programId,
    strDiem_KeHoachCongNhan_Id: a.planId,
    strDaoTao_HocPhan_Id: '',
    strNgayCap: a.issueDate,
    strNoiCap_Id: a.locationId,
    strNgayHetHan: a.expiryDate,
  });
  if (!header.Success) return { success: false, message: htCleanMessage(header.Message, 'Lưu thất bại') };

  let savedGrades = 0;
  for (const g of a.grades) {
    if (!g.componentId || !g.score.trim()) continue;
    const r = await htCallMH(...sv(ACTION_SAVE_CERT_GRADE), {
      strDiem_TT_CC_CapDo_Id: a.levelId,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: a.programId,
      strDiem_KeHoachCongNhan_Id: a.planId,
      strNoiCap_Id: a.locationId,
      strDiem_ThanhPhanDiem_Id: g.componentId,
      dDiem: g.score,
    });
    if (r.Success) savedGrades++;
  }
  let savedFields = 0;
  for (const f of a.infoFields) {
    if (!f.fieldId) continue;
    const r = await htCallMH(API_HOSTS.sinhVien, ACTION_SAVE_INFO_FIELD, {
      strDiem_KeHoachCongNhan_Id: a.planId,
      strDiem_ThongTin_ChungChi_Id: a.certId,
      strQLSV_NguoiHoc_Id: userId,
      strTruongThongTin_Id: f.fieldId,
      strTruongThongTin_GiaTri: f.value,
    });
    if (r.Success) savedFields++;
  }
  return {
    success: true,
    savedGrades,
    totalGrades: a.grades.length,
    savedFields,
    totalFields: a.infoFields.length,
  };
}

export type BulkResult =
  | { success: false; message: string }
  | { success: true; succeeded: number; total: number; message: string };

/**
 * "Xác nhận" (đăng ký) / "Hủy xác nhận" học phần công nhận từ chứng chỉ — gọi lần lượt từng học phần
 * (đăng ký: Them_Diem_NguoiHoc_Diem_CN strLoai CC; huỷ: Xoa_Diem_NguoiHoc_Diem_CN strLoai CC).
 */
export async function registerSubjectsFromCert(
  action: 'register' | 'unregister',
  a: {
    planId: string;
    programId: string;
    levelId: string;
    subjectIds: string[];
    locationId: string;
    issueDate: string;
    expiryDate: string;
  },
): Promise<BulkResult> {
  if (!a.levelId || a.subjectIds.length === 0) {
    return { success: false, message: 'Thiếu cấp độ hoặc danh sách học phần' };
  }
  const userId = await htGetUserId();
  let succeeded = 0;
  let firstError = '';
  for (const subjectId of a.subjectIds) {
    const r = await htCallMH(...sv(action === 'register' ? ACTION_SAVE_CN_HEADER : ACTION_DELETE_CERT), {
      strLoai: 'CC',
      strDiem_TT_CC_CapDo_Id: a.levelId,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: a.programId,
      strDiem_KeHoachCongNhan_Id: a.planId,
      strDaoTao_HocPhan_Id: subjectId,
      strNgayCap: a.issueDate,
      strNoiCap_Id: a.locationId,
      strNgayHetHan: a.expiryDate,
    });
    if (r.Success) succeeded++;
    else if (!firstError) firstError = htCleanMessage(r.Message, '');
  }
  return { success: true, succeeded, total: a.subjectIds.length, message: firstError };
}

// =====================================================================
// Trang v3 — Công nhận từ bảng điểm
// =====================================================================

export type TranscriptGrade = {
  id: string;
  subjectName: string;
  credits: string;
  score: string;
  recognizedScore: string;
};

/** Học phần đã học ở nơi khác dùng để công nhận cho 1 học phần + cơ sở đào tạo đã chọn */
export async function getTranscript(
  planId: string,
  programId: string,
  subjectId: string,
): Promise<{ ok: true; grades: TranscriptGrade[]; locationId: string } | { ok: false; message: string }> {
  if (!subjectId) return { ok: false, message: 'Thiếu học phần' };
  const userId = await htGetUserId();
  const scope = {
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: programId,
    strDiem_KeHoachCongNhan_Id: planId,
    strDaoTao_HocPhan_Id: subjectId,
  };
  type G = { ID?: unknown; TENHOCPHAN?: unknown; SOTINCHI?: unknown; DIEM?: unknown; DIEMCONGNHAN?: unknown };
  const [g, info] = await Promise.all([
    htCallMH<G[]>(...sv(ACTION_TRANSCRIPT_GRADES), scope),
    htCallMH<Array<{ DIEM_COSODAOTAOCONGNHANDIEM_ID?: unknown }>>(...sv(ACTION_TRANSCRIPT_INFO), scope),
  ]);
  if (!g.Success) return { ok: false, message: htCleanMessage(g.Message, 'Không tải được danh sách học phần đã học.') };
  return {
    ok: true,
    grades: htRows<G>(g.Data).map((x) => ({
      id: htStr(x.ID),
      subjectName: htStr(x.TENHOCPHAN),
      credits: htStr(x.SOTINCHI),
      score: htStr(x.DIEM),
      recognizedScore: htStr(x.DIEMCONGNHAN),
    })),
    locationId: info.Success
      ? htStr(htRows<{ DIEM_COSODAOTAOCONGNHANDIEM_ID?: unknown }>(info.Data)[0]?.DIEM_COSODAOTAOCONGNHANDIEM_ID)
      : '',
  };
}

export type TranscriptRowInput = { subjectName: string; credits: string; score: string };

/**
 * "Lưu": Them_Diem_NguoiHoc_Diem_CN (strLoai DIEM, nơi cấp) → lấy Id trả về → Them_..._CN_HP từng dòng
 * (strThangDiem_Id = Id). Giống route transcript-save của web.
 */
export async function saveTranscript(
  planId: string,
  programId: string,
  subjectId: string,
  locationId: string,
  rows: TranscriptRowInput[],
): Promise<{ success: true; savedCount: number; totalRows: number } | { success: false; message: string }> {
  if (!programId || !subjectId) return { success: false, message: 'Thiếu chương trình hoặc học phần' };
  const userId = await htGetUserId();
  const header = await htCallMH(...sv(ACTION_SAVE_CN_HEADER), {
    strLoai: 'DIEM',
    strDiem_TT_CC_CapDo_Id: '',
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: programId,
    strDiem_KeHoachCongNhan_Id: planId,
    strDaoTao_HocPhan_Id: subjectId,
    strNgayCap: '',
    strNoiCap_Id: locationId,
    strNgayHetHan: '',
  });
  if (!header.Success) return { success: false, message: htCleanMessage(header.Message, 'Lưu thất bại') };
  const headerId = header.Id ?? '';
  let savedCount = 0;
  for (const row of rows) {
    if (!row.subjectName.trim()) continue;
    const r = await htCallMH(...sv(ACTION_SAVE_CN_ROW), {
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strDiem_KeHoachCongNhan_Id: planId,
      strDaoTao_HocPhan_Id: subjectId,
      strThangDiem_Id: headerId,
      strTenHocPhan: row.subjectName,
      dSoTinChi: row.credits,
      dDiem: row.score,
    });
    if (r.Success) savedCount++;
  }
  return { success: true, savedCount, totalRows: rows.length };
}

/** Xoá 1 dòng học phần đã học (Xoa_Diem_NguoiHoc_Diem_CN_HP {strId}) */
export async function deleteTranscriptRow(rowId: string): Promise<MutationResult> {
  if (!rowId) return { success: false, message: 'Thiếu ID' };
  const r = await htCallMH(...sv(ACTION_DELETE_CN_ROW), { strId: rowId });
  return r.Success
    ? { success: true, message: '' }
    : { success: false, message: htCleanMessage(r.Message, 'Xóa dòng không thành công.') };
}

/** "Hủy kết quả": Xoa_Diem_NguoiHoc_Diem_CN strLoai DIEM, strDiem_TT_CC_CapDo_Id = ID dòng học phần */
export async function cancelTranscript(a: {
  subjectCongNhanId: string;
  planId: string;
  programId: string;
  subjectId: string;
  locationId: string;
}): Promise<MutationResult> {
  if (!a.subjectCongNhanId) return { success: false, message: 'Thiếu ID' };
  const userId = await htGetUserId();
  const r = await htCallMH(...sv(ACTION_DELETE_CN_HEADER), {
    strLoai: 'DIEM',
    strDiem_TT_CC_CapDo_Id: a.subjectCongNhanId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: a.programId,
    strDiem_KeHoachCongNhan_Id: a.planId,
    strDaoTao_HocPhan_Id: a.subjectId,
    strNgayCap: '',
    strNoiCap_Id: a.locationId,
    strNgayHetHan: '',
  });
  return r.Success
    ? { success: true, message: 'Hủy thành công' }
    : { success: false, message: htCleanMessage(r.Message, 'Hủy không thành công.') };
}

export type RecognitionResultRow = {
  subjectCode: string;
  subjectName: string;
  credits: string;
  recognizedScore: string;
  recognitionInfo: string;
  fee: number;
  facultyConfirm: string;
  trainingConfirm: string;
};

export type RecognitionResults = {
  fromTranscript: RecognitionResultRow[];
  fromCertificate: RecognitionResultRow[];
  totalFeeTranscript: number;
  totalFeeCertificate: number;
};

type UpstreamResult = {
  DAOTAO_HOCPHAN_MA?: unknown;
  DAOTAO_HOCPHAN_TEN?: unknown;
  DAOTAO_HOCPHAN_SOTIN?: unknown;
  DIEMCONGNHAN?: unknown;
  THONGTINCONGNHAN?: unknown;
  PHICONGNHAN?: unknown;
  KHOAXACNHAN?: unknown;
  DAOTAOXACNHAN?: unknown;
};

function mapResult(r: UpstreamResult): RecognitionResultRow {
  return {
    subjectCode: htStr(r.DAOTAO_HOCPHAN_MA),
    subjectName: htStr(r.DAOTAO_HOCPHAN_TEN),
    credits: htStr(r.DAOTAO_HOCPHAN_SOTIN),
    recognizedScore: htStr(r.DIEMCONGNHAN),
    recognitionInfo: htStr(r.THONGTINCONGNHAN),
    fee: htNum(r.PHICONGNHAN),
    facultyConfirm: htStr(r.KHOAXACNHAN),
    trainingConfirm: htStr(r.DAOTAOXACNHAN),
  };
}

/** "Xem kết quả": LayDSKetQuaCongNhanTheoBangDiem → {rsBangDiem, rsCC} */
export async function getResults(
  planId: string,
  programId: string,
): Promise<{ ok: true; data: RecognitionResults } | { ok: false; message: string }> {
  const userId = await htGetUserId();
  const r = await htCallMH<{ rsBangDiem?: UpstreamResult[]; rsCC?: UpstreamResult[] }>(...sv(ACTION_RESULTS), {
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_ChuongTrinh_Id: programId,
    strDiem_KeHoachCongNhan_Id: planId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, 'Không tải được kết quả công nhận điểm.') };
  const d = (r.Data && typeof r.Data === 'object' ? r.Data : {}) as {
    rsBangDiem?: UpstreamResult[];
    rsCC?: UpstreamResult[];
  };
  const fromTranscript = htRows<UpstreamResult>(d.rsBangDiem).map(mapResult);
  const fromCertificate = htRows<UpstreamResult>(d.rsCC).map(mapResult);
  return {
    ok: true,
    data: {
      fromTranscript,
      fromCertificate,
      totalFeeTranscript: fromTranscript.reduce((s, x) => s + x.fee, 0),
      totalFeeCertificate: fromCertificate.reduce((s, x) => s + x.fee, 0),
    },
  };
}

// =====================================================================
// Trang hoctap/congnhandiem
// =====================================================================

/** LayDSLoaiCC_BangDiem → "Chọn loại chứng chỉ" */
export async function getCertCategories(): Promise<HtOption[]> {
  const r = await callList(ACTION_CERT_CATEGORIES, {});
  return r.ok ? r.items : [];
}

/** Danh mục DIEM.CONGNHAN.LOAI — loại công nhận ban đầu (giá trị = ID) */
export async function getRecognitionTypesDM(): Promise<HtOption[]> {
  return (await htFetchDanhMuc('DIEM.CONGNHAN.LOAI', 'ID')) ?? [];
}

/** LayDSLoaiCC_BDTheoPhanLoai → loại công nhận theo loại chứng chỉ */
export function getRecognitionTypesByCert(certCategoryId: string): Promise<ListResult<HtOption>> {
  return callList(ACTION_REC_TYPES_BY_CERT, { strLoaiCC_BD_Id: certCategoryId });
}

/** LayDSCoSoDaoTaoTheoLoai → cơ sở đào tạo theo loại công nhận */
export function getLocationsByType(recognitionTypeId: string): Promise<ListResult<HtOption>> {
  return callList(ACTION_LOCATIONS_BY_TYPE, { strLoaiCongNhan_Id: recognitionTypeId });
}

export type CnRegisterRow = { id: string; code: string; name: string };

/** LayDSDangKyCongNhan các học phần đã tích (ID = DAOTAO_HOCPHAN_ID) */
export async function getRegisterRows(subjectIds: string[]): Promise<ListResult<CnRegisterRow>> {
  const ids = subjectIds.filter(Boolean);
  if (ids.length === 0) return { ok: false, message: 'Vui lòng chọn học phần?' };
  type Row = { ID?: unknown; MA?: unknown; TEN?: unknown };
  const r = await htCallMH<Row[]>(...sv(ACTION_REGISTER_ROWS), { strDaoTao_HocPhan_Id: ids.join(',') });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, GENERIC_ERROR) };
  return {
    ok: true,
    items: htRows<Row>(r.Data)
      .map((x) => ({ id: htStr(x.ID), code: htStr(x.MA), name: htStr(x.TEN) }))
      .filter((x) => x.id),
  };
}

/** Các trường nhập của 1 đăng ký công nhận */
export type CnForm = {
  recognitionTypeId: string;
  locationId: string;
  issueDate: string;
  expiryDate: string;
  result: string;
  subjectInfo: string;
  credits: string;
  trainingSystem: string;
  note: string;
};

export const EMPTY_CN_FORM: CnForm = {
  recognitionTypeId: '',
  locationId: '',
  issueDate: '',
  expiryDate: '',
  result: '',
  subjectInfo: '',
  credits: '',
  trainingSystem: '',
  note: '',
};

export type CnDetail = CnForm & { id: string; certCategoryId: string };

type UpstreamDetail = {
  ID?: unknown;
  LOAICC_BANGDIEM_ID?: unknown;
  LOAICONGNHAN_ID?: unknown;
  DIEM_COSODAOTAOCONGNHANDIEM_ID?: unknown;
  DIEM?: unknown;
  NGAYCAP?: unknown;
  NGAYHETHAN?: unknown;
  GHICHU?: unknown;
  HEDAOTAO?: unknown;
  SOTINCHI?: unknown;
  THONGTINHOCPHAN_CHUNGCHI?: unknown;
};

/** LayTTDiem_NguoiHoc_HocPhan_Cap — đăng ký hiện có của 1 học phần (null = chưa có) */
export async function getCnDetail(
  planId: string,
  subjectId: string,
): Promise<{ ok: true; detail: CnDetail | null } | { ok: false; message: string }> {
  if (!planId) return { ok: false, message: 'Bạn cần chọn kế hoạch' };
  const userId = await htGetUserId();
  const r = await htCallMH<UpstreamDetail[]>(...sv(ACTION_DETAIL), {
    strDiem_KeHoachCongNhan_Id: planId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_HocPhan_Id: subjectId,
  });
  if (!r.Success) return { ok: false, message: htCleanMessage(r.Message, GENERIC_ERROR) };
  const d = htRows<UpstreamDetail>(r.Data)[0];
  if (!d) return { ok: true, detail: null };
  return {
    ok: true,
    detail: {
      id: htStr(d.ID),
      certCategoryId: htStr(d.LOAICC_BANGDIEM_ID),
      recognitionTypeId: htStr(d.LOAICONGNHAN_ID),
      locationId: htStr(d.DIEM_COSODAOTAOCONGNHANDIEM_ID),
      result: htStr(d.DIEM),
      issueDate: htStr(d.NGAYCAP),
      expiryDate: htStr(d.NGAYHETHAN),
      note: htStr(d.GHICHU),
      trainingSystem: htStr(d.HEDAOTAO),
      credits: htStr(d.SOTINCHI),
      subjectInfo: htStr(d.THONGTINHOCPHAN_CHUNGCHI),
    },
  };
}

/** Them_Diem_NguoiHoc_HocPhan_Cap — strId null = không gửi (đăng ký hàng loạt như web cũ) */
async function saveOne(
  planId: string,
  subjectId: string,
  f: CnForm,
  strId: string | null,
): Promise<MutationResult> {
  const userId = await htGetUserId();
  const r = await htCallMH(...sv(ACTION_SAVE), {
    ...(strId === null ? {} : { strId }),
    strDiem_KeHoachCongNhan_Id: planId,
    strLoaiCongNhan_Id: f.recognitionTypeId,
    strQLSV_NguoiHoc_Id: userId,
    strDaoTao_HocPhan_Id: subjectId,
    strDiem_CoSoCongNhan_Id: f.locationId,
    strGhiChu: f.note,
    strNgayHetHan: f.expiryDate,
    strNgayCap: f.issueDate,
    strDiem: f.result,
    strThongTinHocPhan_ChungChi: f.subjectInfo,
    strHeDaoTao: f.trainingSystem,
    dSoTinChi: f.credits,
  });
  return r.Success
    ? { success: true, message: '' }
    : { success: false, message: htCleanMessage(r.Message, 'Lưu không thành công') };
}

/** Nút "Đăng ký" vùng đăng ký: lưu lần lượt từng dòng (save_DSCongNhanDiem) */
export async function saveCnRegistrations(
  planId: string,
  rows: Array<{ subjectId: string; form: CnForm }>,
): Promise<BulkResult> {
  if (!planId) return { success: false, message: 'Bạn cần chọn kế hoạch' };
  if (rows.length === 0) return { success: false, message: 'Vui lòng chọn học phần?' };
  let succeeded = 0;
  let firstError = '';
  for (const row of rows) {
    const r = await saveOne(planId, row.subjectId, row.form, null);
    if (r.success) succeeded++;
    else if (!firstError) firstError = r.message;
  }
  return { success: true, succeeded, total: rows.length, message: firstError };
}

/** Nút "Lưu" hộp chi tiết: strId = ID bản ghi đang có (tra lại), chưa có thì "" (thêm mới) */
export async function saveCnDetail(
  planId: string,
  subjectId: string,
  form: CnForm,
): Promise<MutationResult> {
  const cur = await getCnDetail(planId, subjectId);
  if (!cur.ok) return { success: false, message: cur.message };
  const strId = cur.detail?.id ?? '';
  const r = await saveOne(planId, subjectId, form, strId);
  if (!r.success) return r;
  return { success: true, message: strId ? 'Cập nhật thành công!' : 'Thêm mới thành công!' };
}

/** Nút "Xóa" hộp chi tiết: Xoa_Diem_NguoiHoc_HocPhan_Cap {strIds = ID bản ghi tra lại} */
export async function deleteCnDetail(planId: string, subjectId: string): Promise<MutationResult> {
  const cur = await getCnDetail(planId, subjectId);
  if (!cur.ok) return { success: false, message: cur.message };
  if (!cur.detail?.id) return { success: false, message: 'Không tìm thấy dữ liệu của bạn' };
  const r = await htCallMH(...sv(ACTION_DELETE), { strIds: cur.detail.id });
  return r.Success
    ? { success: true, message: 'Xóa dữ liệu thành công!' }
    : { success: false, message: htCleanMessage(r.Message, 'Xóa không thành công') };
}

// ----- File minh chứng (SV_Files, khoá "CongNhan" + kế hoạch + mã người học) -----

async function cnFileDataId(planId: string): Promise<string> {
  return `CongNhan${planId}${await htGetUserId()}`;
}

export async function getCnFiles(planId: string): Promise<ListResult<HtStoredFile>> {
  if (!planId) return { ok: false, message: 'Bạn cần chọn kế hoạch' };
  const files = await htListFiles(await cnFileDataId(planId));
  if (!files) return { ok: false, message: 'Không tải được danh sách file minh chứng. Vui lòng thử lại sau.' };
  return { ok: true, items: files };
}

export async function uploadCnFiles(
  planId: string,
  files: HtPickedFile[],
): Promise<{ saved: number; total: number; problems: string[] }> {
  if (files.length === 0) return { saved: 0, total: 0, problems: [] };
  return htAttachFiles(await cnFileDataId(planId), files);
}

export function deleteCnFile(fileId: string): Promise<MutationResult> {
  return htDeleteFile(fileId);
}

export type { HtOption, HtPickedFile, HtStoredFile };
