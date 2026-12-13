/**
 * Dịch vụ sinh viên > Kiểm tra thông tin cá nhân (người học xác nhận thông tin hồ sơ) —
 * port cổng SV web IUNEW-SinhVien `src/lib/nguoihocxacnhan-sv.ts` + route
 * `src/app/api/nguoihocxacnhan-sv/route.ts`
 * (legacy NewLogin/ApisCongSinhVien/Modules/dicvusinhvien/script/nguoihocxacnhanthanhtoan.js).
 *
 * PKG_CORE_XACNHAN_HOSO qua SV_XacNhan_HoSo_MH (sinhvienapi). Tên cột đọc không phân biệt
 * hoa/thường; khi lưu, strDuLieuXacNhan_Id dựng từ dữ liệu của chính người học (như web).
 */
import { API_HOSTS } from '../../config/apiHosts';
import { callMh, col, getUserId, toStr as s } from './financeMhClient';

const API = {
  KE_HOACH: {
    action: 'SV_XacNhan_HoSo_MH/DSA4BRIeAi4zJB4RJDMyLi8eCgkeGQ8eAzgP',
    func: 'PKG_CORE_XACNHAN_HOSO.LayDS_Core_Person_KH_XN_By',
  },
  THONG_TIN: {
    action: 'SV_XacNhan_HoSo_MH/DSA4BRIeAi4zJB4RJDMyLi8eCgkeFRUeGQ8P',
    func: 'PKG_CORE_XACNHAN_HOSO.LayDS_Core_Person_KH_TT_XN',
  },
  LOAI: {
    action: 'SV_XacNhan_HoSo_MH/DSA4BRIeDS4gKBkgIg8pIC8P',
    func: 'PKG_CORE_XACNHAN_HOSO.LayDS_LoaiXacNhan',
  },
  HANH_DONG: {
    action: 'SV_XacNhan_HoSo_MH/DSA4BRIeCSAvKQUuLyYP',
    func: 'PKG_CORE_XACNHAN_HOSO.LayDS_HanhDong',
  },
  SAVE: {
    action: 'SV_XacNhan_HoSo_MH/FSkkLB4CLjMkHhEkMzIuLx4JLhIuHhkP',
    func: 'PKG_CORE_XACNHAN_HOSO.Them_Core_Person_HoSo_XN',
  },
} as const;

type Row = Record<string, unknown>;

export type KeHoachXN = { id: string; ten: string; tuNgay: string; denNgay: string; moTa: string };

export type ThongTinXN = {
  id: string;
  tenHienThi: string;
  giaTriNguon: string;
  /** Cá nhân xác nhận */
  nhXacNhan: string;
  nhGhiChu: string;
  /** Nhà trường phản hồi */
  ndXacNhan: string;
  ndGhiChu: string;
};

export type LookupXN = { id: string; ten: string };

export type SaveXacNhanResult = {
  success: boolean;
  message?: string;
  saved: number;
  failed: { ten: string; message: string }[];
};

async function list(api: { action: string; func: string }, payload: Record<string, unknown>, fallback: string) {
  const userId = await getUserId();
  const j = await callMh<Row[]>(API_HOSTS.sinhVien, api.action, {
    func: api.func,
    strNguoiThucHien_Id: userId,
    strHanhDong_Code: '',
    ...payload,
  });
  if (!j.Success) throw new Error(s(j.Message).trim() || fallback);
  return Array.isArray(j.Data) ? j.Data : [];
}

const toLookup = (rows: Row[]): LookupXN[] =>
  rows.map((r) => ({ id: col(r, 'ID'), ten: col(r, 'TEN') })).filter((x) => x.id);

class StudentInfoConfirmationService {
  async getKeHoach(): Promise<KeHoachXN[]> {
    const rows = await list(API.KE_HOACH, { strNguoiThuVai_Id: '' }, 'Không tải được danh sách kế hoạch xác nhận.');
    return rows
      .map((r) => ({
        id: col(r, 'ID'),
        ten: col(r, 'TEN'),
        tuNgay: col(r, 'TUNGAY'),
        denNgay: col(r, 'DENNGAY'),
        moTa: col(r, 'MOTA'),
      }))
      .filter((x) => x.id);
  }

  private async getThongTinRaw(keHoachId: string): Promise<Row[]> {
    if (!keHoachId) return [];
    const userId = await getUserId();
    return list(
      API.THONG_TIN,
      { strCORE_PERSON_KH_XN_Id: keHoachId, strCORE_PERSON_Id: userId },
      'Không tải được thông tin xác nhận.',
    );
  }

  async getThongTin(keHoachId: string): Promise<ThongTinXN[]> {
    return (await this.getThongTinRaw(keHoachId))
      .map((r) => ({
        id: col(r, 'ID'),
        tenHienThi: col(r, 'TENHIENTHI'),
        giaTriNguon: col(r, 'GIATRIDULIEUNGUON'),
        nhXacNhan: col(r, 'CORE_PS_HS_XN_HANHDONG_NH_TEN'),
        nhGhiChu: col(r, 'CORE_PS_HS_XN_HANHDONG_NH_MOTA'),
        ndXacNhan: col(r, 'CORE_PS_HS_XN_HANHDONG_ND_TEN'),
        ndGhiChu: col(r, 'CORE_PS_HS_XN_HANHDONG_ND_MOTA'),
      }))
      .filter((x) => x.id);
  }

  async getLoaiXacNhan(): Promise<LookupXN[]> {
    const userId = await getUserId();
    return toLookup(await list(API.LOAI, { strCORE_PERSON_Id: userId }, 'Không tải được danh mục xác nhận.'));
  }

  async getHanhDong(loaiXacNhanId: string): Promise<LookupXN[]> {
    const userId = await getUserId();
    return toLookup(
      await list(
        API.HANH_DONG,
        { strCORE_PERSON_Id: userId, strLoaiXacNhan_Id: loaiXacNhanId },
        'Không tải được danh sách hành động xác nhận.',
      ),
    );
  }

  /** PKG_CORE_XACNHAN_HOSO.Them_Core_Person_HoSo_XN — mỗi dòng một lần gọi, tuần tự (API GHI) */
  async save(args: {
    keHoachId: string;
    rowIds: string[];
    loaiXacNhanId: string;
    hanhDongId: string;
    ghiChu: string;
  }): Promise<SaveXacNhanResult> {
    const fail = (message: string): SaveXacNhanResult => ({ success: false, message, saved: 0, failed: [] });
    if (!args.loaiXacNhanId) return fail('Vui lòng chọn loại xác nhận');
    if (!args.hanhDongId) return fail('Vui lòng chọn hành động xác nhận');
    if (args.rowIds.length === 0) return fail('Vui lòng chọn ít nhất 1 dòng để xác nhận');

    // Kế hoạch / loại / hành động phải thuộc danh sách được phép của người học
    const [keHoach, loai, hanhDong, rows] = await Promise.all([
      this.getKeHoach(),
      this.getLoaiXacNhan(),
      this.getHanhDong(args.loaiXacNhanId),
      this.getThongTinRaw(args.keHoachId),
    ]);
    if (!keHoach.some((k) => k.id === args.keHoachId)) return fail('Kế hoạch xác nhận không hợp lệ');
    if (!loai.some((l) => l.id === args.loaiXacNhanId)) return fail('Loại xác nhận không hợp lệ');
    if (!hanhDong.some((h) => h.id === args.hanhDongId)) return fail('Hành động xác nhận không hợp lệ');

    const wanted = new Set(args.rowIds);
    const selected = rows.filter((r) => wanted.has(col(r, 'ID')));
    if (selected.length === 0) return fail('Không tìm thấy thông tin cần xác nhận');

    const userId = await getUserId();
    let saved = 0;
    const failed: { ten: string; message: string }[] = [];
    for (const r of selected) {
      // DuLieuXacNhan_Id = CORE_PERSON_ID + CORE_PERSON_KEHOACH_XACNHAN_ID
      //                  + BANGDULIEUNGUON + TRUONGDULIEUNGUON + (DIEUKIENLOC || '#')
      const duLieuXacNhanId =
        col(r, 'CORE_PERSON_ID') +
        col(r, 'CORE_PERSON_KEHOACH_XACNHAN_ID') +
        col(r, 'BANGDULIEUNGUON') +
        col(r, 'TRUONGDULIEUNGUON') +
        (col(r, 'DIEUKIENLOC') || '#');
      try {
        const j = await callMh(API_HOSTS.sinhVien, API.SAVE.action, {
          func: API.SAVE.func,
          strDuLieuXacNhan_Id: duLieuXacNhanId,
          strLoaiXacNhan_Id: args.loaiXacNhanId,
          strDuLieuXacNhan: col(r, 'GIATRIDULIEUNGUON'),
          strHanhDong_NguoiHoc_Id: args.hanhDongId,
          strHanhDong_NguoiDuyet_Id: '',
          strThongTin_NguoiHocNhap: args.ghiChu,
          strThongTin_NguoiDuyetNhap: '',
          strNguoiThucHien_Id: userId,
          strHanhDong_Code: '',
        });
        if (j.Success) saved++;
        else failed.push({ ten: col(r, 'TENHIENTHI'), message: s(j.Message) || 'Không xác nhận được' });
      } catch (e) {
        failed.push({ ten: col(r, 'TENHIENTHI'), message: (e as Error)?.message || 'Không kết nối được máy chủ' });
      }
    }
    return {
      success: failed.length === 0,
      saved,
      failed,
      message: failed.length ? `Có ${failed.length} dòng xác nhận không thành công` : undefined,
    };
  }
}

export const studentInfoConfirmationService = new StudentInfoConfirmationService();
export default studentInfoConfirmationService;
