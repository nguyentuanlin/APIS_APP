/**
 * Xin giấy xác nhận (Hệ thống một cửa sinh viên) — /congsinhvien/thutuchanhchinh/xinxacnhan
 * Nguồn: IUNEW-SinhVien src/lib/xinxacnhan-sv.ts (+ route api/xinxacnhan-sv), web cũ xinxacnhan.js (GiayTo).
 * Mã action / func / tên trường lấy nguyên từ web.
 */
import { API_HOST, API_HOSTS } from '../../config/apiHosts';
import {
  hsCallMH,
  hsCleanMessage,
  hsFetchDanhMuc,
  hsGetUserId,
  hsNum,
  hsRows,
  hsStr,
  HS_MSG_CONNECT,
} from './hsApiService';

const H = API_HOSTS.sinhVien;

const A_PHANLOAI = 'SV_HCMC_Chung_MH/DSA4BRIMLjUCNCAeBSAvKQw0Ih4RKSAvDS4gKAPP';
const F_PHANLOAI = 'pkg_hanhchinhmotcua_chung.LayDSMotCua_DanhMuc_PhanLoai';
const A_TINHTRANG = 'SV_DVMC_Chung_MH/DSA4BRIVKC8pFTMgLyYZNA04';
const F_TINHTRANG = 'pkg_dvmc_chung.LayDSTinhTrangXuLy';
const A_DANHMUC = 'SV_MotCua_ThongTin_MH/DSA4BRIMLjUCNCAeBSAvKQw0IgPP';
const F_DANHMUC = 'pkg_hanhchinhmotcua_thongtin.LayDSMotCua_DanhMuc';
const A_CHUAXULY = 'SV_MotCua_ThongTin_MH/DSA4BRIYJDQCIDQCKTQgGTQNOAPP';
const F_CHUAXULY = 'pkg_hanhchinhmotcua_thongtin.LayDSYeuCauChuaXuLy';
const A_THEOTINHTRANG = 'SV_MotCua_ThongTin_MH/DSA4BRIYJDQCIDQVKSQuFSgvKRUzIC8mGTQNOAPP';
const F_THEOTINHTRANG = 'pkg_hanhchinhmotcua_thongtin.LayDSYeuCauTheoTinhTrangXuLy';
const A_MORONG = 'SV_HCMC_Chung_MH/DSA4BRIFIC8pDDQiDC4TLi8m';
const F_MORONG = 'pkg_hanhchinhmotcua_chung.LayDSDanhMucMoRong';
const A_THEM_YC = 'SV_MotCua_ThongTin_MH/FSkkLB4MLjUCNCAeDyY0LigJLiIeGCQ0AiA0';
/** Web cũ: có strId thì chỉ đổi action sang Sua_, `func` vẫn giữ Them_ */
const A_SUA_YC = 'SV_MotCua_ThongTin_MH/EjQgHgwuNQI0IB4PJjQuKAkuIh4YJDQCIDQP';
const F_THEM_YC = 'pkg_hanhchinhmotcua_thongtin.Them_MotCua_NguoiHoc_YeuCau';
const A_XOA_YC = 'SV_MotCua_ThongTin_MH/GS4gHgwuNQI0IB4PJjQuKAkuIh4YJDQCIDQP';
const F_XOA_YC = 'pkg_hanhchinhmotcua_thongtin.Xoa_MotCua_NguoiHoc_YeuCau';
const A_THEM_DULIEU = 'SV_MotCua_ThongTin_MH/FSkkLB4MLjUCNCAeBSAvKQw0Ih4FNA0oJDQP';
const F_THEM_DULIEU = 'pkg_hanhchinhmotcua_thongtin.Them_MotCua_DanhMuc_DuLieu';
const A_DANHGIA = 'SV_HCMC_ThongTin_MH/BSAvKQYoIB4MLjUCNCAeDyY0LigJLiIeGCQ0AiA0';
const F_DANHGIA = 'pkg_hanhchinhmotcua_thongtin.DanhGia_MotCua_NguoiHoc_YeuCau';
const A_TN_LIST = 'SV_HCMC_ThongTin_MH/DSA4BRIMLjUCNCAeDwkeGAIeGQ0eESkgLwkuKAPP';
const F_TN_LIST = 'pkg_hanhchinhmotcua_thongtin.LayDSMotCua_NH_YC_XL_PhanHoi';
const A_TN_ADD = 'SV_HCMC_ThongTin_MH/FSkkLB4MLjUCNCAeDwkeGAIeGQ0eESkgLwkuKAPP';
const F_TN_ADD = 'pkg_hanhchinhmotcua_thongtin.Them_MotCua_NH_YC_XL_PhanHoi';
const A_TN_DEL = 'SV_HCMC_ThongTin_MH/GS4gHgwuNQI0IB4PCR4YAh4ZDR4RKSAvCS4o';
const F_TN_DEL = 'pkg_hanhchinhmotcua_thongtin.Xoa_MotCua_NH_YC_XL_PhanHoi';
const MA_DANHGIA = 'MOTCUA_DANHGIA_CHATLUONG';

export type ActionResult = { success: boolean; message: string };
export type PhanLoaiItem = { id: string; ten: string };
export type DanhGiaLevel = { id: string; ma: string; ten: string };
export type TinhTrangTab = { id: string; ten: string; count: number | null };
export type DichVuItem = { id: string; ma: string; ten: string; imageUrl: string };

export type TinNhanItem = {
  id: string;
  account: string;
  fullName: string;
  content: string;
  date: string;
  /** Người viết tin đầu tiên (sinh viên) → "sv", còn lại "gv" */
  side: 'sv' | 'gv';
};

export type ChoXuLyItem = {
  id: string;
  danhMucId: string;
  danhMucTen: string;
  soTien: number | null;
  ngay: string;
  nhanXet: string;
};

export type DaXuLyItem = {
  id: string;
  requestId: string;
  danhMucTen: string;
  soTien: number | null;
  ngay: string;
  nhanXet: string;
  ratingMa: string;
};

export type TruongThongTin = { id: string; ten: string; value: string };
export type FormInfo = { showNhanXet: boolean; fields: TruongThongTin[] };

export type Overview = {
  tinhTrang: TinhTrangTab[];
  dichVu: DichVuItem[];
  dichVuError?: string;
  choXuLy: ChoXuLyItem[];
  choXuLyError?: string;
  /** Thông báo lỗi đầu tiên (nếu có lệnh lỗi) */
  message?: string;
};

type UpstreamDanhMuc = {
  ID?: string;
  MA?: string;
  TEN?: string;
  MOTCUA_DANHMUC_TENANH?: string;
  HIENTHICHONHAPNHANXET?: string | number;
  DUONGDANFILE?: string;
};

type UpstreamYeuCau = {
  ID?: string;
  MOTCUA_DANHMUC_ID?: string;
  MOTCUA_DANHMUC_TEN?: string;
  MOTCUA_NGUOIHOC_YEUCAU_ID?: string;
  SOTIEN?: string | number;
  NGAYTAO_DD_MM_YYYY?: string;
  NGAYXULY_DD_MM_YYYY_HHMMSS?: string;
  NHANXET?: string;
  DANHGIACHATLUONG_MA?: string | number;
};

type Raw<T> = { success: boolean; message: string; rows: T[] };

/** Legacy `if (aData.SOTIEN)` — giá trị "truthy" mới hiện Số tiền */
const soTienOf = (v: unknown): number | null => (v ? hsNum(v) : null);

/**
 * Ảnh thẻ dịch vụ: tuyệt đối → giữ; bắt đầu "/" → máy chủ trường; còn lại → thư mục cổng sinh viên
 * cũ (/congthongtin), giống serviceImageUrl ở web.
 */
function serviceImageUrl(raw: unknown): string {
  const v = hsStr(raw).trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('//')) return `https:${v}`;
  if (v.startsWith('/')) return `${API_HOST}${v}`;
  return `${API_HOST}/congthongtin/${v}`;
}

class CertificateRequestService {
  private async raw<T>(action: string, payload: Record<string, unknown>): Promise<Raw<T>> {
    const r = await hsCallMH<T[]>(H, action, payload);
    if (!r.Success) return { success: false, message: hsCleanMessage(r.Message, HS_MSG_CONNECT), rows: [] };
    return { success: true, message: '', rows: hsRows<T>(r.Data) };
  }

  /** Ô "Chọn phân loại"; dòng THONGTIN8 = "CHON" cuối cùng được chọn sẵn */
  async getPhanLoai(): Promise<{ items: PhanLoaiItem[]; defaultId: string }> {
    const userId = await hsGetUserId();
    type R = { ID?: string; TEN?: string; THONGTIN8?: string };
    const r = await this.raw<R>(A_PHANLOAI, { func: F_PHANLOAI, strQLSV_NguoiHoc_Id: userId });
    if (!r.success) throw new Error(r.message);
    const items = r.rows.map((x) => ({ id: hsStr(x.ID), ten: hsStr(x.TEN) })).filter((x) => x.id);
    const def = [...r.rows].reverse().find((x) => x.THONGTIN8 === 'CHON');
    return { items, defaultId: def ? hsStr(def.ID) : '' };
  }

  /** Mức đánh giá (sao) — danh mục MOTCUA_DANHGIA_CHATLUONG */
  async getDanhGiaLevels(): Promise<DanhGiaLevel[]> {
    const r = await hsFetchDanhMuc(MA_DANHGIA);
    return (r.Data ?? []).map((x) => ({ id: x.id, ma: x.ma, ten: x.ten }));
  }

  private async rawDanhMuc(phanLoaiId: string): Promise<Raw<UpstreamDanhMuc>> {
    const userId = await hsGetUserId();
    const r = await this.raw<UpstreamDanhMuc>(A_DANHMUC, {
      func: F_DANHMUC,
      strQLSV_NguoiHoc_Id: userId,
      strPhanLoai_Id: phanLoaiId,
    });
    return { ...r, rows: r.rows.filter((x) => hsStr(x.ID)) };
  }

  private async rawChoXuLy(phanLoaiId: string): Promise<Raw<UpstreamYeuCau>> {
    const userId = await hsGetUserId();
    const r = await this.raw<UpstreamYeuCau>(A_CHUAXULY, {
      func: F_CHUAXULY,
      strQLSV_NguoiHoc_Id: userId,
      strPhanLoai_Id: phanLoaiId,
    });
    return { ...r, rows: r.rows.filter((x) => hsStr(x.ID)) };
  }

  private async rawTheoTinhTrang(phanLoaiId: string, tinhTrangId: string): Promise<Raw<UpstreamYeuCau>> {
    const userId = await hsGetUserId();
    const r = await this.raw<UpstreamYeuCau>(A_THEOTINHTRANG, {
      func: F_THEOTINHTRANG,
      strQLSV_NguoiHoc_Id: userId,
      strPhanLoai_Id: phanLoaiId,
      strTinhTrangXuLy_Id: tinhTrangId,
    });
    return { ...r, rows: r.rows.filter((x) => hsStr(x.ID)) };
  }

  /** Dịch vụ `danhMucId` trong danh sách của chính người học (theo phân loại; không thấy → thử không lọc) */
  private async findDanhMuc(phanLoaiId: string, danhMucId: string): Promise<UpstreamDanhMuc | null> {
    if (!danhMucId) return null;
    const first = await this.rawDanhMuc(phanLoaiId);
    const hit = first.rows.find((x) => hsStr(x.ID) === danhMucId);
    if (hit || !phanLoaiId) return hit ?? null;
    const all = await this.rawDanhMuc('');
    return all.rows.find((x) => hsStr(x.ID) === danhMucId) ?? null;
  }

  /** Như web cũ init / đổi phân loại: các tab tình trạng (kèm số lượng), dịch vụ, thông tin đã gửi */
  async getOverview(phanLoaiId: string): Promise<Overview> {
    const userId = await hsGetUserId();
    type T = { ID?: string; TEN?: string };
    const [tt, dm, cxl] = await Promise.all([
      this.raw<T>(A_TINHTRANG, { func: F_TINHTRANG, strQLSV_NguoiHoc_Id: userId, strPhanLoai_Id: phanLoaiId }),
      this.rawDanhMuc(phanLoaiId),
      this.rawChoXuLy(phanLoaiId),
    ]);
    const tabs = tt.rows.map((x) => ({ id: hsStr(x.ID), ten: hsStr(x.TEN) })).filter((x) => x.id);
    const tinhTrang: TinhTrangTab[] = await Promise.all(
      tabs.map(async (t) => {
        const r = await this.rawTheoTinhTrang(phanLoaiId, t.id);
        return { ...t, count: r.success ? r.rows.length : null };
      }),
    );
    const errors = [tt, dm, cxl].filter((x) => !x.success).map((x) => x.message || HS_MSG_CONNECT);
    return {
      tinhTrang,
      dichVu: dm.rows.map((x) => ({
        id: hsStr(x.ID),
        ma: hsStr(x.MA),
        ten: hsStr(x.TEN),
        imageUrl: serviceImageUrl(x.MOTCUA_DANHMUC_TENANH),
      })),
      dichVuError: dm.success ? undefined : dm.message || HS_MSG_CONNECT,
      choXuLy: cxl.rows.map((x) => ({
        id: hsStr(x.ID),
        danhMucId: hsStr(x.MOTCUA_DANHMUC_ID),
        danhMucTen: hsStr(x.MOTCUA_DANHMUC_TEN),
        soTien: soTienOf(x.SOTIEN),
        ngay: hsStr(x.NGAYTAO_DD_MM_YYYY),
        nhanXet: hsStr(x.NHANXET),
      })),
      choXuLyError: cxl.success ? undefined : cxl.message || HS_MSG_CONNECT,
      message: errors[0],
    };
  }

  /** Nội dung 1 tab tình trạng xử lý */
  async getTheoTinhTrang(phanLoaiId: string, tinhTrangId: string): Promise<DaXuLyItem[]> {
    const r = await this.rawTheoTinhTrang(phanLoaiId, tinhTrangId);
    if (!r.success) throw new Error(r.message);
    return r.rows.map((x) => ({
      id: hsStr(x.ID),
      requestId: hsStr(x.MOTCUA_NGUOIHOC_YEUCAU_ID),
      danhMucTen: hsStr(x.MOTCUA_DANHMUC_TEN),
      soTien: soTienOf(x.SOTIEN),
      ngay: hsStr(x.NGAYXULY_DD_MM_YYYY_HHMMSS),
      nhanXet: hsStr(x.NHANXET),
      ratingMa: hsStr(x.DANHGIACHATLUONG_MA),
    }));
  }

  /** Các ô nhập của dịch vụ (LayDSDanhMucMoRong) + có hiện ô "Nội dung" không */
  async getFormInfo(phanLoaiId: string, danhMucId: string): Promise<FormInfo> {
    const dm = await this.findDanhMuc(phanLoaiId, danhMucId);
    if (!dm) throw new Error('Không tìm thấy dịch vụ');
    const fields = await this.rawTruongThongTin(dm);
    if (!fields.success) throw new Error(fields.message);
    return { showNhanXet: hsStr(dm.HIENTHICHONHAPNHANXET) === '1', fields: fields.rows };
  }

  private async rawTruongThongTin(dm: UpstreamDanhMuc): Promise<Raw<TruongThongTin>> {
    const userId = await hsGetUserId();
    type R = { ID?: string; TEN?: string; TRUONGTHONGTIN_GIATRI?: string };
    const payload: Record<string, unknown> = {
      func: F_MORONG,
      strQLSV_NguoiHoc_Id: userId,
      strMotCua_DanhMuc_Id: hsStr(dm.ID),
    };
    // Web cũ gửi nguyên DUONGDANFILE (thiếu → JSON bỏ trường)
    if (dm.DUONGDANFILE !== undefined) payload.strDuongDanFile = dm.DUONGDANFILE;
    const r = await this.raw<R>(A_MORONG, payload);
    return {
      ...r,
      rows: r.rows
        .map((x) => ({ id: hsStr(x.ID), ten: hsStr(x.TEN), value: hsStr(x.TRUONGTHONGTIN_GIATRI) }))
        .filter((x) => x.id),
    };
  }

  /**
   * "Gửi thông tin": Them_ (mới) / Sua_ (sửa thông tin đã gửi) MotCua_NguoiHoc_YeuCau, rồi
   * Them_MotCua_DanhMuc_DuLieu cho từng ô.
   */
  async saveYeuCau(input: {
    phanLoaiId: string;
    danhMucId: string;
    requestId: string;
    nhanXet: string;
    fields: { id: string; value: string }[];
  }): Promise<ActionResult & { isNew: boolean; fieldErrors: number }> {
    const userId = await hsGetUserId();
    let danhMucId = input.danhMucId;
    if (input.requestId) {
      const own = await this.rawChoXuLy(input.phanLoaiId);
      const row = own.rows.find((x) => hsStr(x.ID) === input.requestId);
      if (!row) {
        return {
          success: false,
          isNew: false,
          fieldErrors: 0,
          message: own.success ? 'Không tìm thấy dữ liệu của bạn' : own.message,
        };
      }
      danhMucId = hsStr(row.MOTCUA_DANHMUC_ID) || danhMucId;
    }
    const dm = await this.findDanhMuc(input.phanLoaiId, danhMucId);
    if (!dm) return { success: false, isNew: false, fieldErrors: 0, message: 'Dịch vụ không hợp lệ' };

    const isNew = !input.requestId;
    const r = await hsCallMH<unknown>(H, isNew ? A_THEM_YC : A_SUA_YC, {
      func: F_THEM_YC,
      strId: input.requestId,
      strQLSV_NguoiHoc_Id: userId,
      dSoLuong: '',
      strMoTa: '',
      strNhanXet: input.nhanXet,
      strDanhGiaChatLuong_Id: '',
      strSoDienThoaiNguoiNhan: '',
      strDiaChiNguoiNhan: '',
      strEmailNguoiNhan: '',
      strMotCua_DanhMuc_Id: hsStr(dm.ID),
    });
    if (!r.Success) {
      return {
        success: false,
        isNew,
        fieldErrors: 0,
        message: hsCleanMessage(r.Message, 'Gửi thông tin không thành công.'),
      };
    }
    const yeuCauId = isNew ? hsStr(r.Id) : input.requestId;
    let fieldErrors = 0;
    let firstMsg = '';
    for (const f of input.fields) {
      const x = await hsCallMH<unknown>(H, A_THEM_DULIEU, {
        func: F_THEM_DULIEU,
        type: 'POST',
        strId: '',
        strQLSV_NguoiHoc_Id: userId,
        strTruongThongTin_Id: f.id,
        strTruongThongTin_GiaTri: f.value,
        strMotCua_DanhMuc_Id: hsStr(dm.ID),
        strMotCua_NguoiHoc_YeuCau_Id: yeuCauId,
      });
      if (!x.Success) {
        fieldErrors++;
        if (!firstMsg) firstMsg = hsCleanMessage(x.Message, '');
      }
    }
    return { success: true, isNew, fieldErrors, message: firstMsg };
  }

  /** Xoá thông tin đã gửi (chỉ thẻ trong "Thông tin đã gửi" của chính SV) */
  async deleteYeuCau(phanLoaiId: string, requestId: string): Promise<ActionResult> {
    const own = await this.rawChoXuLy(phanLoaiId);
    if (!own.rows.some((x) => hsStr(x.ID) === requestId)) {
      return { success: false, message: own.success ? 'Không tìm thấy dữ liệu của bạn' : own.message };
    }
    const r = await hsCallMH<unknown>(H, A_XOA_YC, { func: F_XOA_YC, strIds: requestId });
    return { success: r.Success, message: r.Success ? '' : hsCleanMessage(r.Message, 'Xóa dữ liệu không thành công.') };
  }

  /** Chấm sao: mức = danh mục có MA = số sao */
  async saveDanhGia(requestId: string, levelId: string): Promise<ActionResult> {
    const r = await hsCallMH<unknown>(H, A_DANHGIA, {
      func: F_DANHGIA,
      strId: requestId,
      strDanhGiaChatLuong_Id: levelId,
      strNhanXet: '',
    });
    return { success: r.Success, message: r.Success ? '' : hsCleanMessage(r.Message, 'Lưu đánh giá không thành công.') };
  }

  // ===================== Trao đổi =====================

  async getTinNhan(threadId: string): Promise<TinNhanItem[]> {
    type R = {
      ID?: string;
      NGUOITAO_ID?: string;
      NGUOITAO_TAIKHOAN?: string;
      NGUOITAO_TENDAYDU?: string;
      NOIDUNG?: string;
      NGAYTAO_DD_MM_YYYY?: string;
    };
    const r = await this.raw<R>(A_TN_LIST, { func: F_TN_LIST, strMotCua_NH_YC_XuLy_Id: threadId });
    if (!r.success) throw new Error(r.message);
    const first = r.rows.length ? hsStr(r.rows[0].NGUOITAO_ID) : '';
    return r.rows
      .filter((x) => hsStr(x.ID))
      .map((x) => ({
        id: hsStr(x.ID),
        account: hsStr(x.NGUOITAO_TAIKHOAN),
        fullName: hsStr(x.NGUOITAO_TENDAYDU),
        content: hsStr(x.NOIDUNG),
        date: hsStr(x.NGAYTAO_DD_MM_YYYY),
        side: hsStr(x.NGUOITAO_ID) === first ? ('sv' as const) : ('gv' as const),
      }));
  }

  async addTinNhan(threadId: string, content: string): Promise<ActionResult> {
    const r = await hsCallMH<unknown>(H, A_TN_ADD, {
      func: F_TN_ADD,
      strMotCua_NH_YC_XuLy_Id: threadId,
      strNoiDung: content,
    });
    return { success: r.Success, message: r.Success ? '' : hsCleanMessage(r.Message, 'Gửi trao đổi không thành công.') };
  }

  async deleteTinNhan(messageId: string): Promise<ActionResult> {
    const r = await hsCallMH<unknown>(H, A_TN_DEL, { func: F_TN_DEL, strId: messageId });
    return { success: r.Success, message: r.Success ? '' : hsCleanMessage(r.Message, 'Xóa dữ liệu không thành công.') };
  }
}

export const certificateRequestService = new CertificateRequestService();
export default certificateRequestService;
