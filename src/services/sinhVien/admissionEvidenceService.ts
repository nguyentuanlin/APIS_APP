/**
 * Minh chứng hồ sơ (nhập học) — /congsinhvien/profile/minhchung
 * Nguồn: IUNEW-SinhVien src/lib/profile-minhchung.ts (+ route api/profile/minhchung, minhchung/save),
 * web cũ ApisCongSinhVien/Modules/profile/script/minhchung.js.
 *  - DS loại hồ sơ: TS_NH_ThongTin_MH LayDSCacHoSoNhapHoc (tiền tố TS → quanlytuyensinhapi)
 *  - Lưu: NhapHoc_ThuHoSo (số tệp = đã lưu + mới) → thành công thì đính kèm từng tệp vào SV_Files
 *    (strDuLieu_Id = ID dòng hồ sơ)
 */
import { API_HOSTS } from '../../config/apiHosts';
import {
  hsCallMH,
  hsCleanMessage,
  hsGetUserId,
  hsRows,
  hsStr,
  hsUploadUrl,
} from './hsApiService';
import {
  hsAttachFiles,
  hsDeleteFile,
  hsListFiles,
  type HsPickedFile,
  type HsStoredFile,
} from './hsUploadService';

const ACTION_LIST = 'TS_NH_ThongTin_MH/DSA4BRICICIJLhIuDykgMQkuIgPP';
const FUNC_LIST = 'pkg_nhaphoc_thongtin.LayDSCacHoSoNhapHoc';
const ACTION_SAVE = 'TS_NH_ThongTin_MH/DykgMQkuIh4VKTQJLhIu';
const FUNC_SAVE = 'pkg_nhaphoc_thongtin.NhapHoc_ThuHoSo';
/** Cùng mã hoá + func với SV_Custom (tự nhập hồ sơ), minh chứng gọi qua SV_HoSoHocVien_MH */
const ACTION_DETAIL = 'SV_HoSoHocVien_MH/DSA4FSkuLyYVKC8CKSgVKCQ1CS4SLgPP';
const FUNC_DETAIL = 'pkg_hosohocvien.LayThongTinChiTietHoSo';

export const FILES_LOAD_ERROR = 'Không tải được danh sách tệp đã nộp. Vui lòng thử lại sau.';

export type EvidenceStudent = {
  fullName: string;
  birthDate: string;
  cmnd: string;
  studentCode: string;
  major: string;
  managingClass: string;
  avatarUrl: string;
};

export type EvidenceRow = {
  /** ID — khoá gắn tệp (strDuLieu_Id) */
  id: string;
  loaiHoSoId: string;
  loaiHoSoTen: string;
  moTa: string;
  files: HsStoredFile[];
};

export type SaveRowResult =
  | { success: false; message: string }
  | { success: true; attached: number; failed: { name: string; message: string }[] };

type UpstreamRow = { ID?: string; LOAIHOSO_ID?: string; LOAIHOSO_TEN?: string; TEN?: string };

class AdmissionEvidenceService {
  async getStudent(): Promise<EvidenceStudent | null> {
    const userId = await hsGetUserId();
    type R = {
      HODEM?: string;
      TEN?: string;
      QLSV_NGUOIHOC_NGAYSINH?: string;
      CMTND_SO?: string;
      MASO?: string;
      NGANH?: string;
      LOP?: string;
      ANHCANHANTUUP?: string | null;
    };
    const r = await hsCallMH<R[]>(API_HOSTS.sinhVien, ACTION_DETAIL, { func: FUNC_DETAIL, strId: userId });
    const d = r.Success ? hsRows<R>(r.Data)[0] : undefined;
    if (!d) return null;
    return {
      fullName: `${hsStr(d.HODEM)} ${hsStr(d.TEN)}`.trim(),
      birthDate: hsStr(d.QLSV_NGUOIHOC_NGAYSINH),
      cmnd: hsStr(d.CMTND_SO),
      studentCode: hsStr(d.MASO),
      major: hsStr(d.NGANH),
      managingClass: hsStr(d.LOP),
      avatarUrl: hsUploadUrl(d.ANHCANHANTUUP),
    };
  }

  private async baseRows(): Promise<Omit<EvidenceRow, 'files'>[]> {
    const userId = await hsGetUserId();
    const r = await hsCallMH<UpstreamRow[]>(API_HOSTS.quanLyTuyenSinh, ACTION_LIST, {
      func: FUNC_LIST,
      strQLSV_NguoiHoc_TTTS_Id: userId,
    });
    // Web cũ: hiện data.Message của trường khi Success=false (vd "Chưa có kế hoạch nhập học")
    if (!r.Success) {
      throw new Error(hsCleanMessage(r.Message, 'Không tải được danh sách hồ sơ. Vui lòng thử lại sau.'));
    }
    return hsRows<UpstreamRow>(r.Data)
      .map((x) => ({
        id: hsStr(x.ID),
        loaiHoSoId: hsStr(x.LOAIHOSO_ID),
        loaiHoSoTen: hsStr(x.LOAIHOSO_TEN),
        moTa: hsStr(x.TEN),
      }))
      .filter((x) => x.id);
  }

  /**
   * DS loại hồ sơ + tệp đã nộp. Lỗi lấy DS tệp của bất kỳ dòng nào → báo lỗi cả danh sách (không
   * hiện ô trống giả khiến sinh viên tưởng chưa nộp) — giống web.
   */
  async getRows(): Promise<EvidenceRow[]> {
    const base = await this.baseRows();
    const out: EvidenceRow[] = [];
    // Tối đa 4 request DS tệp đồng thời
    for (let i = 0; i < base.length; i += 4) {
      const chunk = base.slice(i, i + 4);
      const files = await Promise.all(chunk.map((r) => hsListFiles(r.id)));
      for (let k = 0; k < chunk.length; k++) {
        const f = files[k];
        if (!f) throw new Error(FILES_LOAD_ERROR);
        out.push({ ...chunk[k], files: f });
      }
    }
    return out;
  }

  /**
   * Lưu minh chứng cho 1 loại hồ sơ: số tệp đã lưu lấy lại từ máy chủ (không tin dữ liệu đang hiện),
   * NhapHoc_ThuHoSo {strLoaiHoSo_Ids, strLoaiHoSo_SoLuong_s} → đính kèm từng tệp mới.
   */
  async saveRow(rowId: string, pending: HsPickedFile[]): Promise<SaveRowResult> {
    const userId = await hsGetUserId();
    const base = await this.baseRows();
    const row = base.find((r) => r.id === rowId);
    if (!row) return { success: false, message: 'Loại hồ sơ không hợp lệ' };
    const current = await hsListFiles(row.id);
    if (!current) return { success: false, message: FILES_LOAD_ERROR };
    const count = current.length + pending.length;
    if (count === 0) return { success: false, message: 'Chưa có tệp minh chứng để lưu' };
    const r = await hsCallMH<unknown>(API_HOSTS.quanLyTuyenSinh, ACTION_SAVE, {
      func: FUNC_SAVE,
      strQLSV_NguoiHoc_TTTS_Id: userId,
      strLoaiHoSo_Ids: row.loaiHoSoId,
      strLoaiHoSo_SoLuong_s: String(count),
    });
    if (!r.Success) return { success: false, message: hsCleanMessage(r.Message, 'Lưu hồ sơ thất bại') };
    const res = await hsAttachFiles(row.id, pending);
    return { success: true, attached: res.attached, failed: res.failed };
  }

  async deleteFile(fileId: string): Promise<{ success: boolean; message: string }> {
    return hsDeleteFile(fileId);
  }
}

export const admissionEvidenceService = new AdmissionEvidenceService();
export default admissionEvidenceService;
