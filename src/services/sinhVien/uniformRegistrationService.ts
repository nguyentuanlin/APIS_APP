/**
 * Đăng ký mua / tham gia đồng phục - bảo hiểm — port cổng SV web IUNEW-SinhVien
 * `src/lib/dongphuc-sv.ts` + route `src/app/api/dongphuc-sv/route.ts`
 * (legacy ApisCongSinhVien/Modules/tinhhinhhocphi/script/dongphuc.js).
 *
 * Mọi hàm gọi TC_DangKyMua_MH (taichinhapi) mã hoá, iM = "Azz" như web.
 */
import { API_HOSTS } from '../../config/apiHosts';
import { callMh, getUserId, parseVnd, toStr as s } from './financeMhClient';

const IM = 'Azz';

const A_DOT = 'TC_DangKyMua_MH/ETMeFQIeCgkeDDQgCSAvJh4FIC8mCjgP';
const F_DOT = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MuaHang_DangKy';
const A_MH_LIST = 'TC_DangKyMua_MH/ETMeFQIeCgkeDAkeBQYeDSA4BRIFIC8mCjgP';
const F_MH_LIST = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MH_DG_LayDSDangKy';
const A_KQ_LIST = 'TC_DangKyMua_MH/ETMeFQIeCgkeDAkeChAeDSA4BRIFIC8mCjgP';
const F_KQ_LIST = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MH_KQ_LayDSDangKy';
const A_THEM_MUA = 'TC_DangKyMua_MH/ETMeFQIeCgkeDAkeChAeFSkkLB4MNCAP';
const F_THEM_MUA = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MH_KQ_Them_Mua';
const A_THEM_KHONGMUA = 'TC_DangKyMua_MH/ETMeFQIeCgkeDAkeChAeFSkkLB4KKS4vJgw0IAPP';
const F_THEM_KHONGMUA = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MH_KQ_Them_KhongMua';
const A_XOA = 'TC_DangKyMua_MH/ETMeFQIeCgkeDAkeChAeGS4g';
const F_XOA = 'PKG_TAICHINH_DANGKYMUA.Pr_TC_KH_MH_KQ_Xoa';

type Row = Record<string, unknown>;

export type SaveResult = { success: boolean; message?: string };

/** Đợt đăng ký (kế hoạch mua) */
export type DotDangKy = { id: string; ten: string; moTa: string; ghiChu: string };

/** Mặt hàng có thể đăng ký trong đợt */
export type MatHang = {
  id: string;
  tenKhoanThu: string;
  khoanThuId: string;
  donGia: string;
  phanLoaiId: string;
};

/** Kết quả đã đăng ký của sinh viên */
export type KetQuaDangKy = {
  id: string;
  tenKhoanThu: string;
  donGia: string;
  soLuong: string;
  soTienPhaiNop: string;
  /** "DANG_KY" | "KHONG_MUA" | … */
  tinhTrangCode: string;
  tinhTrangTen: string;
  lyDoKhongMua: string;
};

/** Tiền dạng chuỗi ("150000" / "150,000") → số (không hợp lệ → 0) */
export const moneyOf = (v: string): number => parseVnd(v) ?? 0;

async function list(action: string, payload: Record<string, unknown>, fallback: string): Promise<Row[]> {
  const j = await callMh<Row[]>(API_HOSTS.taiChinh, action, payload, IM);
  if (!j.Success) throw new Error(s(j.Message).trim() || fallback);
  return Array.isArray(j.Data) ? j.Data : [];
}

class UniformRegistrationService {
  async getDotDangKy(): Promise<DotDangKy[]> {
    const userId = await getUserId();
    const rows = await list(
      A_DOT,
      {
        func: F_DOT,
        strNguoiThuVai_Id: userId,
        strNguoiThucHien_Id: userId,
        strHanhDong_Code: '',
      },
      'Không lấy được danh sách đợt đăng ký.',
    );
    return rows
      .map((r) => ({ id: s(r.ID), ten: s(r.TEN ?? r.TENKEHOACH), moTa: s(r.MOTA), ghiChu: s(r.GHICHU) }))
      .filter((x) => x.id);
  }

  async getMatHang(dotId: string): Promise<MatHang[]> {
    if (!dotId) return [];
    const userId = await getUserId();
    const rows = await list(
      A_MH_LIST,
      {
        func: F_MH_LIST,
        strTaiChinh_KH_MuaHang_Id: dotId,
        strTaiChinh_CacKhoanThu_Id: '',
        strPhanLoaiHangHoa_Id: '',
        dHieuLuc: '',
        strNguoiThucHien_Id: userId,
        strHanhDong_Code: '',
      },
      'Không lấy được danh sách mặt hàng đăng ký.',
    );
    return rows
      .map((r) => ({
        id: s(r.ID),
        tenKhoanThu: s(r.TEN_KHOANTHU),
        khoanThuId: s(r.TAICHINH_CACKHOANTHU_ID),
        donGia: s(r.DONGIA),
        phanLoaiId: s(r.PHANLOAIHANGHOA_ID),
      }))
      .filter((x) => x.id);
  }

  async getKetQua(dotId: string): Promise<KetQuaDangKy[]> {
    if (!dotId) return [];
    const userId = await getUserId();
    const rows = await list(
      A_KQ_LIST,
      {
        func: F_KQ_LIST,
        strTaiChinh_KH_MuaHang_Id: dotId,
        strQLSV_NguoiHoc_Id: userId,
        strTaiChinh_CacKhoanThu_Id: '',
        strTinhTrangDangKy_Code: '',
        dHieuLuc: '',
        strNguoiThucHien_Id: userId,
        strHanhDong_Code: '',
      },
      'Không lấy được kết quả đã đăng ký.',
    );
    return rows
      .map((r) => ({
        id: s(r.ID),
        tenKhoanThu: s(r.TEN_KHOANTHU),
        donGia: s(r.DONGIA),
        soLuong: s(r.SOLUONG),
        soTienPhaiNop: s(r.SOTIENPHAINOP),
        tinhTrangCode: s(r.TINHTRANGDANGKY_CODE),
        tinhTrangTen: s(r.TINHTRANGDANGKY_TEN),
        lyDoKhongMua: s(r.LYDOKHONGMUA),
      }))
      .filter((x) => x.id);
  }

  /** Đợt phải nằm trong DS đợt của người học, mặt hàng phải thuộc đợt (đơn giá lấy từ máy chủ). */
  private async findMatHang(dotId: string, khoanThuId: string, matHangId?: string): Promise<MatHang | string> {
    const [dots, matHang] = await Promise.all([this.getDotDangKy(), this.getMatHang(dotId)]);
    if (!dots.some((d) => d.id === dotId)) return 'Đợt đăng ký không hợp lệ';
    const row = matHang.find((m) => m.khoanThuId === khoanThuId && (!matHangId || m.id === matHangId));
    return row ?? 'Mặt hàng không hợp lệ';
  }

  /** Pr_TC_KH_MH_KQ_Them_Mua (API GHI — phát sinh khoản phải nộp) */
  async xacNhanMua(args: { dotId: string; khoanThuId: string; matHangId?: string; soLuong: number }): Promise<SaveResult> {
    if (!Number.isInteger(args.soLuong) || args.soLuong < 1) return { success: false, message: 'Số lượng không hợp lệ' };
    const mh = await this.findMatHang(args.dotId, args.khoanThuId, args.matHangId);
    if (typeof mh === 'string') return { success: false, message: mh };
    const userId = await getUserId();
    const j = await callMh(
      API_HOSTS.taiChinh,
      A_THEM_MUA,
      {
        func: F_THEM_MUA,
        strTaiChinh_KH_MuaHang_Id: args.dotId,
        strQLSV_NguoiHoc_Id: userId,
        strTaiChinh_CacKhoanThu_Id: args.khoanThuId,
        dSoLuong: args.soLuong,
        dDonGia: moneyOf(mh.donGia) || 0,
        strGhiChu: '',
        strNguoiThucHien_Id: userId,
        strHanhDong_Code: '',
      },
      IM,
    );
    return { success: !!j.Success, message: j.Message };
  }

  /** Pr_TC_KH_MH_KQ_Them_KhongMua (API GHI) */
  async xacNhanKhongMua(args: {
    dotId: string;
    khoanThuId: string;
    lyDo: string;
    minhChung: string;
  }): Promise<SaveResult> {
    if (!args.lyDo.trim()) return { success: false, message: 'Vui lòng nhập lý do' };
    const mh = await this.findMatHang(args.dotId, args.khoanThuId);
    if (typeof mh === 'string') return { success: false, message: mh };
    const userId = await getUserId();
    const j = await callMh(
      API_HOSTS.taiChinh,
      A_THEM_KHONGMUA,
      {
        func: F_THEM_KHONGMUA,
        strTaiChinh_KH_MuaHang_Id: args.dotId,
        strQLSV_NguoiHoc_Id: userId,
        strTaiChinh_CacKhoanThu_Id: args.khoanThuId,
        strLyDoKhongMua: args.lyDo,
        strMinhChung: args.minhChung,
        strGhiChu: '',
        strNguoiThucHien_Id: userId,
        strHanhDong_Code: '',
      },
      IM,
    );
    return { success: !!j.Success, message: j.Message };
  }

  /** Pr_TC_KH_MH_KQ_Xoa (API GHI) — chỉ huỷ bản ghi kết quả của chính người học */
  async huyDangKy(id: string, dotId: string): Promise<SaveResult> {
    const own = await this.getKetQua(dotId);
    if (!id || !own.some((r) => r.id === id)) return { success: false, message: 'Không tìm thấy dữ liệu của bạn' };
    const userId = await getUserId();
    const j = await callMh(
      API_HOSTS.taiChinh,
      A_XOA,
      { func: F_XOA, strId: id, strNguoiThucHien_Id: userId, strHanhDong_Code: '' },
      IM,
    );
    return { success: !!j.Success, message: j.Message };
  }
}

export const uniformRegistrationService = new UniformRegistrationService();
export default uniformRegistrationService;
