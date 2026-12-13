/**
 * Hệ thống một cửa — /congsinhvien/thutuchanhchinh/yeucau
 * Nguồn: IUNEW-SinhVien src/lib/service-request.ts (+ route api/service-request/*),
 * phần biểu mẫu động (cấu trúc yêu cầu) theo web cũ NewLogin
 * ApisCongSinhVien/Modules/thutuchanhchinh/script/yeucau.js (getList_CauTruc / getList_KetQua / save_KetQua)
 * — web mới chưa làm phần này ("Cấu trúc biểu mẫu động đang được phát triển").
 * Mã action lấy nguyên từ web / web cũ / controller SV_DVMC_*_MH (Apis.SinhVien.API).
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  hsCallMH,
  hsCleanMessage,
  hsFetchDanhMuc,
  hsGetUserId,
  hsHtmlToText,
  hsNum,
  hsRows,
  hsStr,
  hsUploadUrl,
  type HsDanhMucItem,
} from './hsApiService';
import { hsListFiles, type HsStoredFile } from './hsUploadService';

const H = API_HOSTS.sinhVien;

const ACTION_PROGRAMS = 'SV_ThongTin_MH/DSA4FSkuLyYVKC8CKTQuLyYVMygvKQkuIgPP';
const ACTION_REQUEST_TYPES = 'SV_DVMC_Chung_MH/DSA4BRIYJDQCIDQVKSQuESkgLBco';
const ACTION_REQUEST_DESC = 'SV_DVMC_ThongTin_MH/DSA4FRUFFwwCHhgkNAI0HgwuFSAP';
const ACTION_SUMMARY = 'SV_DVMC_YeuCau_MH/DSA4FRUVLi8mCS4xBRcMAh4YJDQCIDQeDykgLwPP';
const ACTION_STATUS_LIST = 'SV_DVMC_YeuCau_MH/DSA4BRIFFwwCHhgkNAIgNB4PKSAv';
/** pkg_dvmc_yeucau.Them_DVMC_YeuCau_Nhan (dHanhDong 0 = tạo nháp, 1 = gửi) */
const ACTION_CREATE = 'SV_DVMC_YeuCau_MH/FSkkLB4FFwwCHhgkNAIgNB4PKSAv';
const ACTION_DELETE = 'SV_DVMC_YeuCau_MH/GS4gHgUXDAIeGCQ0AiA0Hg8pIC8P';
const ACTION_RATING_LIST = 'SV_DVMC_Chung_MH/DSA4BRIFIC8pBiggFSkkLhEpICwXKAPP';
const ACTION_RATING_SAVE = 'SV_DVMC_ThongTin_MH/FSkkLB4FFwwCHgUgLykGKCAeGAIeBTQNKCQ0';
const ACTION_COMMENT_SAVE = 'SV_DVMC_YeuCau_MH/EjQgHhgKKCQvHgUXDAIeGCQ0AiA0Hg8pIC8P';
/** pkg_dvmc_chung.LayDSCauTruc_YeuCau (web cũ getList_CauTruc) */
const ACTION_FORM_STRUCT = 'SV_DVMC_Chung_MH/DSA4BRICIDQVMzQiHhgkNAIgNAPP';
/** pkg_dvmc_thongtin.LayTTDVMC_CauTruc_YC_DuLieu (web cũ getList_KetQua) */
const ACTION_FORM_VALUE = 'SV_DVMC_ThongTin_MH/DSA4FRUFFwwCHgIgNBUzNCIeGAIeBTQNKCQ0';
/**
 * pkg_dvmc_thongtin.Them_DVMC_CauTruc_YC_DuLieu — mã lấy từ controller SV_DVMC_ThongTin_MHController.cs
 * (web cũ save_KetQua gửi nhầm mã của hàm Lay… nên thực tế không lưu được).
 */
const ACTION_FORM_SAVE = 'SV_DVMC_ThongTin_MH/FSkkLB4FFwwCHgIgNBUzNCIeGAIeBTQNKCQ0';

export type SrProgram = { id: string; name: string };
export type RequestType = { id: string; name: string; successMessage: string };
export type RequestDesc = {
  title: string;
  description: string;
  imageUrl: string;
  formUrl: string;
  receiveAddress: string;
};
export type SrSummary = {
  totalSent: number;
  totalProcessed: number;
  totalProcessing: number;
  totalNeedSupplement: number;
};
export type SrCategory =
  | 'TongSoYeuCauDaGui'
  | 'TongSoYeuCauDaDuocXuLy'
  | 'TongSoYeuCauDangXuLy'
  | 'TongSoYeuCauCanHoanThien';

export type SrStatusItem = {
  id: string;
  requestTypeId: string;
  requestTypeName: string;
  requestCode: string;
  sentAt: string;
  processingStatus: string;
  expectedCompletion: string;
  amount: number;
  ratingId: string;
  comment: string;
};

export type LookupItem = { id: string; name: string };
export type ActionResult = { success: boolean; message: string };

/** Một ô nhập trong biểu mẫu động: token @ID-KIEU-MADANHMUC-BATBUOC-…-…-RONG@ */
export type SrFormField = {
  id: string;
  type: 'TEXT' | 'LIST';
  listCode: string;
  required: boolean;
  /** Giá trị đang lưu trên máy chủ */
  value: string;
  options: HsDanhMucItem[];
};

/** Đoạn biểu mẫu: chữ hoặc ô nhập, theo đúng thứ tự trong NOIDUNG */
export type SrFormPart = { kind: 'text'; text: string } | { kind: 'field'; fieldId: string };

export type SrForm = { parts: SrFormPart[]; fields: SrFormField[] };

const MSG_FAIL = 'Không lấy được dữ liệu. Vui lòng thử lại sau.';

class OneStopService {
  /** Chương trình học (combo "Chương trình học") */
  async getPrograms(): Promise<SrProgram[]> {
    const userId = await hsGetUserId();
    type R = { DAOTAO_TOCHUCCHUONGTRINH_ID?: string; DAOTAO_CHUONGTRINH_TEN?: string };
    const r = await hsCallMH<R[]>(H, ACTION_PROGRAMS, { strQLSV_NguoiHoc_Id: userId });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được chương trình học.'));
    return hsRows<R>(r.Data)
      .map((p) => ({ id: hsStr(p.DAOTAO_TOCHUCCHUONGTRINH_ID), name: hsStr(p.DAOTAO_CHUONGTRINH_TEN) }))
      .filter((p) => p.id);
  }

  /** Dịch vụ cần đăng ký (pkg_dvmc_chung.LayDSYeuCauTheoPhamVi) */
  async getRequestTypes(programId: string): Promise<RequestType[]> {
    const userId = await hsGetUserId();
    type R = { ID?: string; TEN?: string; THONGBAOKHIDANGKYTHANHCONG?: string };
    const r = await hsCallMH<R[]>(H, ACTION_REQUEST_TYPES, {
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
    });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được danh sách dịch vụ.'));
    return hsRows<R>(r.Data)
      .map((x) => ({
        id: hsStr(x.ID),
        name: hsStr(x.TEN),
        successMessage: hsStr(x.THONGBAOKHIDANGKYTHANHCONG),
      }))
      .filter((x) => x.id);
  }

  /** Mô tả dịch vụ (pkg_dvmc_thongtin.LayTTDVMC_YeuCu_MoTa) */
  async getRequestDesc(requestTypeId: string): Promise<RequestDesc | null> {
    if (!requestTypeId) return null;
    type R = {
      TIEUDE?: string;
      MOTA?: string;
      HINHANHMINHHOA?: string;
      DUONGDANMAUDON?: string;
      DIACHITRAYEUCAU?: string;
    };
    const r = await hsCallMH<R[]>(H, ACTION_REQUEST_DESC, { strYeuCau_Id: requestTypeId });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được mô tả dịch vụ.'));
    const d = hsRows<R>(r.Data)[0];
    if (!d) return null;
    // Web cũ: DUONGDANMAUDON có thể nhiều tệp cách nhau dấu phẩy → lấy tệp đầu
    const form = hsStr(d.DUONGDANMAUDON).split(',')[0].trim();
    return {
      title: hsStr(d.TIEUDE),
      description: hsHtmlToText(hsStr(d.MOTA)),
      imageUrl: hsUploadUrl(d.HINHANHMINHHOA),
      formUrl: hsUploadUrl(form),
      receiveAddress: hsStr(d.DIACHITRAYEUCAU),
    };
  }

  /** Tệp mẫu đính kèm của dịch vụ (web cũ viewFiles("txtFileDindKem", id dịch vụ, "SV_Files")) */
  async getSampleFiles(requestTypeId: string): Promise<HsStoredFile[]> {
    if (!requestTypeId) return [];
    return (await hsListFiles(requestTypeId)) ?? [];
  }

  async getSummary(programId: string): Promise<SrSummary> {
    const userId = await hsGetUserId();
    type R = {
      TONGSOYEUCAUDAGUI?: string | number;
      TONGSOYEUCAUDADUOCXULY?: string | number;
      TONGSOYEUCAUDANGXULY?: string | number;
      TONGSOYEUCAUCANHOANTHIEN?: string | number;
    };
    const r = await hsCallMH<R[]>(H, ACTION_SUMMARY, {
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
    });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được số liệu tổng hợp.'));
    const d = hsRows<R>(r.Data)[0] ?? {};
    return {
      totalSent: hsNum(d.TONGSOYEUCAUDAGUI),
      totalProcessed: hsNum(d.TONGSOYEUCAUDADUOCXULY),
      totalProcessing: hsNum(d.TONGSOYEUCAUDANGXULY),
      totalNeedSupplement: hsNum(d.TONGSOYEUCAUCANHOANTHIEN),
    };
  }

  /** Danh sách yêu cầu theo nhóm trạng thái */
  async getStatusList(programId: string, category: SrCategory): Promise<SrStatusItem[]> {
    const userId = await hsGetUserId();
    type R = {
      ID?: string;
      YEUCAU_ID?: string;
      MAYEUCAU?: string;
      YEUCAU_TEN?: string;
      NGAYTAO_DD_MM_YYYY_HHMMSS?: string;
      TINHTRANGXULY_THOIGIAN?: string;
      THOIGIANHOANTHANHDUKIEN?: string;
      SOTIEN?: string | number;
      DANHGIAHAILONG_ID?: string;
      YKIENKHAC?: string;
    };
    const r = await hsCallMH<R[]>(H, ACTION_STATUS_LIST, {
      strPhanLoaiYeuCau: category,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
    });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được danh sách yêu cầu.'));
    return hsRows<R>(r.Data)
      .map((x) => ({
        id: hsStr(x.ID),
        requestTypeId: hsStr(x.YEUCAU_ID),
        requestTypeName: hsStr(x.YEUCAU_TEN),
        requestCode: hsStr(x.MAYEUCAU),
        sentAt: hsStr(x.NGAYTAO_DD_MM_YYYY_HHMMSS),
        processingStatus: hsStr(x.TINHTRANGXULY_THOIGIAN),
        expectedCompletion: hsStr(x.THOIGIANHOANTHANHDUKIEN),
        amount: hsNum(x.SOTIEN),
        ratingId: hsStr(x.DANHGIAHAILONG_ID),
        comment: hsStr(x.YKIENKHAC),
      }))
      .filter((x) => x.id);
  }

  /** Mức đánh giá hài lòng (pkg_dvmc_chung.LayDSDanhGiaTheoPhamVi) */
  async getRatingOptions(): Promise<LookupItem[]> {
    const userId = await hsGetUserId();
    type R = { ID?: string; TEN?: string };
    const r = await hsCallMH<R[]>(H, ACTION_RATING_LIST, { strQLSV_NguoiHoc_Id: userId });
    if (!r.Success) return [];
    return hsRows<R>(r.Data)
      .map((x) => ({ id: hsStr(x.ID), name: hsStr(x.TEN) }))
      .filter((x) => x.id);
  }

  /** Tạo nháp (dHanhDong = 0) → trả ID yêu cầu */
  async createDraft(
    programId: string,
    requestTypeId: string,
  ): Promise<ActionResult & { id: string }> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_CREATE, {
      strId: '',
      dHanhDong: 0,
      strDiaChiNhanMongMuon: '',
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strYeuCau_Id: requestTypeId,
    });
    return {
      success: r.Success && !!r.Id,
      id: hsStr(r.Id),
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Không thể tạo yêu cầu'),
    };
  }

  /** Gửi yêu cầu (dHanhDong = 1) */
  async submit(
    programId: string,
    requestTypeId: string,
    requestId: string,
    address: string,
  ): Promise<ActionResult> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_CREATE, {
      strId: requestId,
      dHanhDong: 1,
      strDiaChiNhanMongMuon: address,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strYeuCau_Id: requestTypeId,
    });
    return {
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Gửi yêu cầu không thành công'),
    };
  }

  /** Huỷ (xoá) yêu cầu nháp */
  async deleteRequest(
    programId: string,
    requestTypeId: string,
    requestId: string,
  ): Promise<ActionResult> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_DELETE, {
      strId: requestId,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strYeuCau_Id: requestTypeId,
    });
    return {
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Hủy yêu cầu không thành công'),
    };
  }

  async saveRating(requestId: string, ratingId: string): Promise<ActionResult> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_RATING_SAVE, {
      strId: requestId,
      strDanhGiaHaiLong_Id: ratingId,
      strQLSV_NguoiHoc_Id: userId,
    });
    return {
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Lưu đánh giá không thành công'),
    };
  }

  async saveComment(requestId: string, comment: string): Promise<ActionResult> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_COMMENT_SAVE, {
      strId: requestId,
      strYKienKhac: comment,
      strQLSV_NguoiHoc_Id: userId,
    });
    return {
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, 'Lưu ý kiến không thành công'),
    };
  }

  // ===================== Biểu mẫu động (cấu trúc yêu cầu) =====================

  private async getFieldValue(
    programId: string,
    requestTypeId: string,
    requestId: string,
    fieldId: string,
  ): Promise<string> {
    const userId = await hsGetUserId();
    type R = { TRUONGTHONGTIN_GIATRI?: string };
    const r = await hsCallMH<R[]>(H, ACTION_FORM_VALUE, {
      strYeuCau_Id: requestTypeId,
      strTruongThongTin_Id: fieldId,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strDVMC_YeuCau_Nhan_Id: requestId,
    });
    if (!r.Success) return '';
    const rows = hsRows<R>(r.Data);
    // Web cũ: forEach → giá trị của dòng cuối cùng thắng
    return rows.length ? hsStr(rows[rows.length - 1].TRUONGTHONGTIN_GIATRI) : '';
  }

  /**
   * Cấu trúc biểu mẫu của dịch vụ (rsCauTrucYeuCau[].NOIDUNG — HTML có chèn token
   * @ID-KIEU-MADANHMUC-BATBUOC-x-x-RONG@) + giá trị đã lưu của từng ô.
   */
  async getForm(programId: string, requestTypeId: string, requestId: string): Promise<SrForm> {
    const userId = await hsGetUserId();
    type R = { NOIDUNG?: string };
    const r = await hsCallMH<{ rsCauTrucYeuCau?: R[] } | R[]>(H, ACTION_FORM_STRUCT, {
      strYeuCau_Id: requestTypeId,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
    });
    if (!r.Success) throw new Error(hsCleanMessage(r.Message, 'Không lấy được biểu mẫu của dịch vụ.'));
    const data = r.Data;
    const rows: R[] = Array.isArray(data)
      ? data
      : data && Array.isArray(data.rsCauTrucYeuCau)
        ? data.rsCauTrucYeuCau
        : [];

    const parts: SrFormPart[] = [];
    const fields: SrFormField[] = [];
    const seen = new Set<string>();
    const TOKEN = /@([^@\s<>]+)@/g;
    for (const row of rows) {
      const html = hsStr(row.NOIDUNG);
      let last = 0;
      let m: RegExpExecArray | null;
      TOKEN.lastIndex = 0;
      while ((m = TOKEN.exec(html)) !== null) {
        const arr = m[1].split('-');
        const type = (arr[1] || '').toUpperCase();
        if (!arr[0] || (type !== 'TEXT' && type !== 'LIST')) continue;
        const before = hsHtmlToText(html.substring(last, m.index));
        if (before) parts.push({ kind: 'text', text: before });
        last = m.index + m[0].length;
        if (seen.has(arr[0])) continue;
        seen.add(arr[0]);
        parts.push({ kind: 'field', fieldId: arr[0] });
        fields.push({
          id: arr[0],
          type: type as 'TEXT' | 'LIST',
          listCode: arr[2] || '',
          required: arr[3] === '1',
          value: '',
          options: [],
        });
      }
      const rest = hsHtmlToText(html.substring(last));
      if (rest) parts.push({ kind: 'text', text: rest });
    }

    // Giá trị đã lưu + danh mục cho ô LIST (tuần tự theo nhóm nhỏ để không dồn request)
    const catalogCache = new Map<string, HsDanhMucItem[]>();
    for (const f of fields) {
      f.value = await this.getFieldValue(programId, requestTypeId, requestId, f.id);
      if (f.type === 'LIST' && f.listCode) {
        if (!catalogCache.has(f.listCode)) {
          const dm = await hsFetchDanhMuc(f.listCode);
          catalogCache.set(f.listCode, dm.Data ?? []);
        }
        f.options = catalogCache.get(f.listCode) ?? [];
      }
    }
    return { parts, fields };
  }

  /** Lưu giá trị 1 ô biểu mẫu (pkg_dvmc_thongtin.Them_DVMC_CauTruc_YC_DuLieu) */
  async saveFormValue(
    programId: string,
    requestTypeId: string,
    requestId: string,
    fieldId: string,
    value: string,
  ): Promise<ActionResult> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<unknown>(H, ACTION_FORM_SAVE, {
      strYeuCau_Id: requestTypeId,
      strTruongThongTin_Id: fieldId,
      strTruongThongTin_GiaTri: value,
      strQLSV_NguoiHoc_Id: userId,
      strDaoTao_ChuongTrinh_Id: programId,
      strDVMC_YeuCau_Nhan_Id: requestId,
    });
    return {
      success: r.Success,
      message: r.Success ? '' : hsCleanMessage(r.Message, MSG_FAIL),
    };
  }
}

export const oneStopService = new OneStopService();
export default oneStopService;
