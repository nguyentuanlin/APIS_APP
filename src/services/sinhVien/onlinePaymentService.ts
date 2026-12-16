/**
 * Thanh toán trực tuyến (học phí) — port của cổng SV web IUNEW-SinhVien
 * `src/lib/online-payment.ts` + `src/lib/qr-info.ts` + route `src/app/api/online-payment/*`
 * (legacy NewLogin/ApisCongSinhVien/Modules/thanhtoanonline/script/thanhtoanonline.js bản 11/2026).
 *
 * Luồng:
 *  1. Ngân hàng: TC_Public PKG_THANHTOAN_GACHNO.LayNganHang (máy chủ chưa có TC_Public → danh mục
 *     CM_DanhMucDuLieu VNPAY.NGANHANG như web cũ của CMC).
 *  2. Vấn tin: TC_ThanhToan_MH pkg_thanhtoan.LayThongTinTaiChinh (theo ngân hàng).
 *  3. Ngân hàng QR (BIDV, VCB, VTB…): TC_TCThanhToan/XacNhanThanhToanDonHang → mã giao dịch →
 *     CTT_<NH>Payment/VanTinQRCode → ảnh QR (base64); kiểm tra gạch nợ
 *     TC_TCThanhToan/KiemTraGachNoTheoDonHang.
 *     Ngân hàng khác (VNPAY): CTT_ThongTinKetNoi/KetNoiVNPAY → URL cổng thanh toán.
 *  4. Nộp trước: TC_ThanhToan_NopTruoc_MH (LayDSKhoanNopTruoc / Them / Xoa) và chi tiết khoản
 *     (LayChiTietNoiDungThanhToan).
 *
 * QUAN TRỌNG — giữ kết quả vấn tin: một số trường (Đông Á) mỗi lần gọi LayThongTinTaiChinh TẠO
 * ĐƠN HÀNG + ID CHI TIẾT MỚI. Nếu bước tạo QR gọi lại vấn tin thì id đang hiện không còn khớp
 * → "Khoản thanh toán không hợp lệ". Vì vậy kết quả vấn tin được lưu trong bộ nhớ (theo tài khoản
 * + ngân hàng, 30 phút, giữ 5 lần gần nhất) và các bước sau dùng lại bản đã lưu (vanTinForCheck),
 * giống web.
 */
import { API_HOST, API_HOSTS } from '../../config/apiHosts';
import {
  callMh,
  getQuery,
  getUserId,
  type MhEnvelope,
  postForm,
  toFlag as flag,
  toNum as num,
  toStr as s,
} from './financeMhClient';

/**
 * Trường dùng danh mục ngân hàng VNPAY.NGANHANG + bảng đổi mã đầy đủ thay TC_Public (web: cờ
 * paymentLegacyBanks trong school-profile.ts, hiện chỉ CMC). Không đoán bằng mã HTTP được vì CMC
 * đã có TC_Public trên taichinhapi nhưng DB chưa dùng mã ngân hàng mới.
 * Bật bằng EXPO_PUBLIC_PAYMENT_LEGACY_BANKS=1, hoặc tự nhận theo tên miền CMC.
 */
function usesLegacyBanks(): boolean {
  const f = String(process.env.EXPO_PUBLIC_PAYMENT_LEGACY_BANKS ?? '').trim();
  if (f === '1' || f.toLowerCase() === 'true') return true;
  if (f === '0' || f.toLowerCase() === 'false') return false;
  return /(^|\.)cmcu\.edu\.vn$/i.test(API_HOST.replace(/^https?:\/\//, '').replace(/[:/].*$/, ''));
}

const HOST_CTT = `${API_HOST}/thanhtoantructuyen/api`;
const HOST_CM = `${API_HOST}/csacmapi/api`;

const ACTION_VAN_TIN = 'TC_ThanhToan_MH/DSA4FSkuLyYVKC8VICgCKSgvKQPP';
const FUNC_VAN_TIN = 'pkg_thanhtoan.LayThongTinTaiChinh';
const ACTION_NGAN_HANG = 'TC_Public/DSA4DyYgLwkgLyYP';
const FUNC_NGAN_HANG = 'PKG_THANHTOAN_GACHNO.LayNganHang';
const ACTION_DANHMUC_DULIEU = 'CM_DanhMucDuLieu/LayDanhSach';
const ACTION_KETNOI_VNPAY = 'CTT_ThongTinKetNoi/KetNoiVNPAY';
const ACTION_NOPTRUOC_LIST = 'TC_ThanhToan_NopTruoc_MH/DSA4BRIKKS4gLw8uMRUzNC4i';
const ACTION_NOPTRUOC_THEM = 'TC_ThanhToan_NopTruoc_MH/FSkkLB4VICgCKSgvKR4RKSAoDy4xHg8uMRUzNC4i';
const ACTION_NOPTRUOC_XOA = 'TC_ThanhToan_NopTruoc_MH/GS4gHg8uMRUzNC4iHgUuLwkgLyYeAikoFSgkNQPP';
const ACTION_CONFIRM_DONHANG = 'TC_TCThanhToan/XacNhanThanhToanDonHang';
const ACTION_CHECK_GACHNO = 'TC_TCThanhToan/KiemTraGachNoTheoDonHang';
const ACTION_CHITIET_THANHTOAN = 'TC_ThanhToan_NopTruoc_MH/DSA4AikoFSgkNQ8uKAU0LyYVKSAvKRUuIC8P';

const FUNC_NOPTRUOC_LIST = 'PKG_THANHTOAN_NOPTRUOC.LayDSKhoanNopTruoc';
const FUNC_NOPTRUOC_THEM = 'PKG_THANHTOAN_NOPTRUOC.Them_TaiChinh_PhaiNop_NopTruoc';
const FUNC_NOPTRUOC_XOA = 'PKG_THANHTOAN_NOPTRUOC.Xoa_NopTruoc_DonHang_ChiTiet';
const FUNC_CHITIET_THANHTOAN = 'PKG_THANHTOAN_NOPTRUOC.LayChiTietNoiDungThanhToan';

const MSG_GATEWAY_ERROR = 'Không kết nối được cổng thanh toán. Vui lòng thử lại sau.';
export const MSG_CHON_CHI_TIET = 'Vui lòng chọn ít nhất một nội dung để thanh toán.';
export const MSG_CHON_KHOAN = 'Vui lòng chọn khoản cần thanh toán';
export const MSG_CHON_NGAN_HANG = 'Vui lòng chọn ngân hàng để thanh toán';

type Row = Record<string, unknown>;

// ================== Kiểu dữ liệu ==================
export type Bank = {
  /** MA — giá trị chọn & vnp_TmnCode */
  code: string;
  /** THONGTIN1 — tên hiển thị */
  name: string;
  /** THONGTIN2 — serviceId */
  serviceId: string;
};

export type PaymentStudent = {
  fullName: string;
  studentCode: string;
  birthday: string;
  className: string;
  major: string;
  course: string;
};

export type PaymentItem = {
  id: string;
  content: string;
  originalContent: string;
  amount: number;
  note: string;
  /** BATBUOC=1 → luôn chọn, không bỏ được */
  required: boolean;
  /** DUOCSUASOTIENCHITIET=1 → được sửa số tiền */
  editable: boolean;
};

export type PaymentVanTin = {
  student: PaymentStudent | null;
  items: PaymentItem[];
};

export type KhoanNopTruoc = { id: string; name: string };

export type PaymentDetail = {
  id: string;
  hocPhanName: string;
  hocPhanCode: string;
  kieuHoc: string;
  lopHocPhan: string;
  loaiKhoan: string;
  amount: number;
  soTinChi: string;
  thoiGian: string;
};

export type SelectedItem = { id: string; amount?: number | string };

export type QRInfoItem = { noiDung: string; soTien: number };

/** Khung thông tin cạnh mã QR — legacy genHTML_QRInfo (web src/lib/qr-info.ts) */
export type QRInfo = {
  code: string;
  hoTen: string;
  maSinhVien: string;
  lop: string;
  truong: string;
  items: QRInfoItem[];
  tongTien: number;
};

export type QRInitInput =
  | { mode: 'bulk'; bankCode: string; items: SelectedItem[] }
  | {
      mode: 'chitiet';
      bankCode: string;
      parentId: string;
      childIds: string[];
      /** các khoản đang chọn ở bảng chính (lấy NOIDUNG dự phòng) */
      checkedIds: string[];
    };

export type QRInitResult = {
  success: boolean;
  message?: string;
  /** Mã giao dịch (mã đơn hàng tổng hợp) — dùng để kiểm tra gạch nợ */
  code?: string;
  /** Ảnh QR base64 (PNG) hoặc chuỗi VietQR tuỳ ngân hàng */
  qrData?: string;
  soTien?: number;
  studentCode?: string;
  hoTen?: string;
  info?: QRInfo;
};

export type SaveResult = { success: boolean; message?: string };

// ================== Tiện ích ==================
/** Legacy edu.system.change_alias */
export function changeAlias(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a')
    .replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e')
    .replace(/ì|í|ị|ỉ|ĩ/g, 'i')
    .replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o')
    .replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u')
    .replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/!|@|%|\^|\*|\(|\)|\+|=|<|>|\?|\/|,|\.|:|;|'|"|&|#|\[|\]|~|\$|_|`|-|{|}|\||\\/g, ' ')
    .replace(/ + /g, ' ')
    .trim();
}

/** Lỗi kỹ thuật (ORA-, PLS-, tên package…) → câu chung; thông báo nghiệp vụ giữ nguyên. */
function friendlyUpstreamMessage(step: string, raw: unknown): string | undefined {
  const m = s(raw).trim().replace(/^[\d.]+\|\|\s*/, '');
  if (!m) return undefined;
  if (/\b(ORA|PLS)-\d{4,5}\b|must be declared|Exception|\bpkg_/i.test(m)) {
    console.warn(`[payment] ${step}: ${m.slice(0, 300)}`);
    return 'Hệ thống thanh toán của trường đang gặp sự cố. Vui lòng thử lại sau hoặc liên hệ phòng Tài chính.';
  }
  if (/ma ngan hang khong chinh xac/i.test(m)) {
    return 'Ngân hàng thanh toán trực tuyến chưa được trường cấu hình. Vui lòng liên hệ phòng Tài chính.';
  }
  return m;
}

function gatewayFailure(step: string, upstreamMessage: unknown): string {
  const m = s(upstreamMessage).trim();
  console.warn(`[payment] ${step} thất bại${m ? `: ${m.slice(0, 200)}` : ''}`);
  return friendlyUpstreamMessage(step, m) || MSG_GATEWAY_ERROR;
}

/** Ngân hàng trả mã lỗi khi tạo QR → "Ngân hàng báo lỗi (mã 123): <mô tả>". */
function bankErrorMessage(code: unknown, desc?: unknown): string {
  const c = s(code).trim();
  const d = s(desc).trim();
  const head = c ? `Ngân hàng báo lỗi (mã ${c})` : 'Ngân hàng báo lỗi';
  return d ? `${head}: ${d}` : `${head}. Vui lòng thử lại sau.`;
}

/** NEW legacy getList_tblThanhToan: mã ngân hàng → strMaNganHang (bản 11/2026) */
export function mapMaNganHang(bankCode: string): string {
  switch (bankCode) {
    case 'VCB':
      return 'VCB_ONLINE';
    case 'BIDV':
      return 'BIDV_ONLINE';
    case 'SHB':
      return 'SHB';
    case 'VTB':
      return 'VTB_ONLINE';
    case 'VIB':
      return 'VIB_ONLINE';
    default:
      return 'VNPAY';
  }
}

/** Bảng đổi mã đầy đủ của web cũ CMC (dùng khi máy chủ chưa có TC_Public LayNganHang). */
export function mapMaNganHangFull(bankCode: string): string {
  switch (bankCode) {
    case 'VCB':
      return 'VCB_ONLINE';
    case 'BIDV':
    case 'BIDV2':
      return 'BIDV_ONLINE';
    case 'SHB':
      return 'SHB';
    case 'VTB2':
    case 'VTB':
      return 'VTB_ONLINE';
    case 'VIB':
      return 'VIB_ONLINE';
    case 'VP':
      return 'VP_ONLINE';
    case 'AGRI':
      return 'AGRI_ONLINE';
    default:
      return 'VNPAY';
  }
}

/** Dùng Set tránh khớp nhầm substring (vd "B" / "V" / "VT" trong chuỗi ghép) */
const QR_BANK_SET = new Set(['BIDV', 'SHB', 'VTB', 'VIB', 'VTB2', 'VCB', 'BIDV2', 'VP', 'AGRI']);
export function isQRBank(bankCode: string): boolean {
  return !!bankCode && QR_BANK_SET.has(bankCode.trim().toUpperCase());
}

/** requestId cho VietinBank (web dùng randomUUID của Node) */
function uuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Giờ Việt Nam (UTC+7) như legacy dùng giờ trình duyệt */
function vnNowParts() {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    year: d.getUTCFullYear(),
    month: p(d.getUTCMonth() + 1),
    day: p(d.getUTCDate()),
    hour: p(d.getUTCHours()),
    minute: p(d.getUTCMinutes()),
    second: p(d.getUTCSeconds()),
  };
}

const VTB_SIGNATURE =
  'JcJg4S7qF8G3B9OlJQoZsGx8dtyPDmsYKNub6hCZFh51tnnRG+1Up/R0mtmGWoOxsqGTdIWSdGwiqxrOvsRPH62Elz9JAYDT1RHphlemrmxcy+4YWihPYOEGIhn8kfCq+LiMKatort3xPDT6G4DTsVmnY29MyIkA/vgDe8br39v7kN6n7URuMWJzsEiO4xjmPk8ZUmobkTJrkxPgLAX+K9MTZ9xCg2iQNj3QInG/fzEo/3J+VhlN4uGl3wdgaaUontRc40GfqGFtyuS+gPsH84kyeMF8L3FRKyQ1WnqyhLsuM4hY2dd1H3g7kWghzXOPhrkYLUxQEB0gS0m8Sh3FNA==';

/** web src/lib/qr-info.ts buildQRInfo */
function buildQRInfo(args: {
  code: string;
  rs: Row | undefined;
  sv: Row | undefined;
  chiTiet: { row: Row; soTien: number }[];
  tongTien: number;
}): QRInfo {
  const rs = args.rs ?? {};
  const sv = args.sv ?? {};
  return {
    code: args.code,
    hoTen: (s(rs.HOVATEN) || s(sv.HOVATEN)).toUpperCase(),
    maSinhVien: s(rs.MASINHVIEN) || s(sv.MASINHVIEN),
    lop: s(sv.LOP),
    truong: s(sv.TENTRUONG) || s(sv.TRUONG) || s(rs.TENTRUONG) || s(rs.TRUONG),
    items: args.chiTiet.map(({ row, soTien }) => ({
      noiDung: s(row.NOIDUNGGOC) || s(row.NOIDUNG),
      soTien,
    })),
    tongTien: args.tongTien,
  };
}

// ================== Dịch vụ ==================
type UpstreamBank = { MA?: string; THONGTIN1?: string; THONGTIN2?: string; HESO1?: string | number };
type UpstreamVanTin = { rsSinhVien?: Row[]; rsChiTiet?: Row[]; rs?: Row[] };
type VanTinCacheEntry = { at: number; data: UpstreamVanTin };

const VANTIN_TTL_MS = 30 * 60 * 1000;
const VANTIN_KEEP = 5;

class OnlinePaymentService {
  /** Kết quả vấn tin đã lưu theo `${userId}|${bankCode}` (mới nhất trước) */
  private vanTinCache = new Map<string, VanTinCacheEntry[]>();
  /** Danh sách ngân hàng đã tải (đối chiếu mã ngân hàng khi tạo QR / kết nối) */
  private banks: Bank[] = [];
  /** true khi máy chủ chưa có TC_Public LayNganHang → dùng danh mục + bảng đổi mã cũ (CMC) */
  private legacyBanks = false;

  private toBanks(data: UpstreamBank[]): Bank[] {
    const list = [...data];
    if (list.length && list[0].HESO1) list.sort((a, b) => Number(a.HESO1) - Number(b.HESO1));
    return list
      .map((r) => ({ code: s(r.MA), name: s(r.THONGTIN1), serviceId: s(r.THONGTIN2) }))
      .filter((b) => b.code);
  }

  /** Legacy getList_drpNganHang (bản 11/2026). Ném lỗi kèm câu tiếng Việt nếu không tải được. */
  async getBanks(): Promise<Bank[]> {
    const userId = await getUserId();
    let j: MhEnvelope<UpstreamBank[]>;
    if (usesLegacyBanks()) {
      // Trường cấu hình bản cũ (CMC — như paymentLegacyBanks ở school-profile.ts của web)
      j = await getQuery<UpstreamBank[]>(HOST_CM, ACTION_DANHMUC_DULIEU, {
        versionAPI: 'v1.0',
        strMaBangDanhMuc: 'VNPAY.NGANHANG',
      });
      this.legacyBanks = true;
    } else try {
      j = await callMh<UpstreamBank[]>(API_HOSTS.taiChinh, ACTION_NGAN_HANG, {
        func: FUNC_NGAN_HANG,
        strThongTinNguoiHoc: userId,
        strNguoiThucHien_Id: userId,
      });
      this.legacyBanks = false;
    } catch (e) {
      // Máy chủ bản cũ (chưa có TC_Public) → danh mục VNPAY.NGANHANG như web cũ CMC
      if ((e as { status?: number })?.status !== 404) throw e;
      j = await getQuery<UpstreamBank[]>(HOST_CM, ACTION_DANHMUC_DULIEU, {
        versionAPI: 'v1.0',
        strMaBangDanhMuc: 'VNPAY.NGANHANG',
      });
      this.legacyBanks = true;
    }
    if (!j?.Success || !Array.isArray(j.Data)) {
      throw new Error(
        friendlyUpstreamMessage('banks', j?.Message) || 'Không tải được danh sách ngân hàng thanh toán.',
      );
    }
    this.banks = this.toBanks(j.Data);
    return this.banks;
  }

  private findBank(bankCode: string): Bank | null {
    if (!bankCode) return null;
    return this.banks.find((b) => b.code === bankCode) ?? null;
  }

  private async vanTinKey(bankCode: string): Promise<string> {
    return `${await getUserId()}|${bankCode}`;
  }

  private async rememberVanTin(bankCode: string, data: UpstreamVanTin) {
    const key = await this.vanTinKey(bankCode);
    const now = Date.now();
    const list = (this.vanTinCache.get(key) ?? []).filter((v) => now - v.at < VANTIN_TTL_MS);
    list.unshift({ at: now, data });
    this.vanTinCache.set(key, list.slice(0, VANTIN_KEEP));
  }

  private async fetchVanTinRaw(
    bankCode: string,
  ): Promise<{ ok: boolean; message?: string; data: UpstreamVanTin }> {
    const userId = await getUserId();
    const j = await callMh<UpstreamVanTin>(API_HOSTS.taiChinh, ACTION_VAN_TIN, {
      func: FUNC_VAN_TIN,
      strMaSinhVien: userId,
      strMaNganHang: this.legacyBanks ? mapMaNganHangFull(bankCode) : mapMaNganHang(bankCode),
    });
    if (!j.Success || !j.Data || typeof j.Data !== 'object') {
      return { ok: false, message: friendlyUpstreamMessage('van-tin', j.Message), data: {} };
    }
    return { ok: true, data: j.Data };
  }

  /**
   * Vấn tin để KIỂM TRA khoản đang chọn: dùng lần vấn tin đã lưu (mới nhất trước) có đủ các id;
   * không có mới vấn tin lại. KHÔNG gọi lại vấn tin khi bản đã lưu còn dùng được (Đông Á).
   */
  private async vanTinForCheck(
    bankCode: string,
    ids: string[] = [],
  ): Promise<{ ok: boolean; message?: string; data: UpstreamVanTin }> {
    const now = Date.now();
    const want = ids.map((x) => s(x)).filter(Boolean);
    const key = await this.vanTinKey(bankCode);
    for (const c of this.vanTinCache.get(key) ?? []) {
      if (now - c.at >= VANTIN_TTL_MS) continue;
      const own = new Set((c.data.rsChiTiet ?? []).map((r) => s(r.ID)));
      if (want.every((id) => own.has(id))) return { ok: true, data: c.data };
    }
    const r = await this.fetchVanTinRaw(bankCode);
    if (r.ok) await this.rememberVanTin(bankCode, r.data);
    return r;
  }

  /** Legacy getList_tblThanhToan (mở màn / đổi ngân hàng / sau khi lưu, thanh toán xong). */
  async getVanTin(bankCode: string): Promise<{ success: boolean; message?: string; data: PaymentVanTin }> {
    const r = await this.fetchVanTinRaw(bankCode);
    if (r.ok) await this.rememberVanTin(bankCode, r.data);
    const sv = Array.isArray(r.data.rsSinhVien) ? r.data.rsSinhVien[0] : undefined;
    return {
      success: r.ok,
      message: r.message,
      data: {
        student: sv
          ? {
              fullName: s(sv.HOVATEN),
              studentCode: s(sv.MASINHVIEN),
              birthday: s(sv.NGAYSINH),
              className: s(sv.LOP),
              major: s(sv.NGANH),
              course: s(sv.KHOADAOTAO),
            }
          : null,
        items: (r.data.rsChiTiet ?? []).map((row) => ({
          id: s(row.ID),
          content: s(row.NOIDUNG),
          originalContent: s(row.NOIDUNGGOC),
          amount: num(row.SOTIEN),
          note: s(row.GHICHU),
          required: flag(row.BATBUOC),
          editable: num(row.DUOCSUASOTIENCHITIET) === 1,
        })),
      },
    };
  }

  // ---------- Nộp trước ----------
  async getKhoanNopTruoc(): Promise<KhoanNopTruoc[]> {
    const j = await callMh<Row[]>(API_HOSTS.taiChinh, ACTION_NOPTRUOC_LIST, { func: FUNC_NOPTRUOC_LIST });
    if (!j.Success || !Array.isArray(j.Data)) return [];
    return j.Data.map((r) => ({ id: s(r.ID), name: s(r.TEN) })).filter((k) => k.id);
  }

  /** PKG_THANHTOAN_NOPTRUOC.Them_TaiChinh_PhaiNop_NopTruoc (API GHI) */
  async saveKhoanNopTruoc(
    bankCode: string,
    khoanThuId: string,
    amount: number,
    content: string,
  ): Promise<SaveResult> {
    if (!khoanThuId) return { success: false, message: 'Vui lòng chọn khoản nộp trước.' };
    if (!Number.isFinite(amount) || amount <= 0) return { success: false, message: 'Số tiền không hợp lệ.' };
    const khoan = await this.getKhoanNopTruoc();
    if (!khoan.some((k) => k.id === khoanThuId)) {
      return { success: false, message: 'Khoản nộp trước không hợp lệ.' };
    }
    // Legacy: me.dtVanTin.rsSinhVien[0] (ID + DAOTAO_TOCHUCCHUONGTRINH_ID)
    const vt = await this.vanTinForCheck(bankCode);
    const sv = vt.data.rsSinhVien?.[0];
    if (!vt.ok || !sv || !s(sv.ID)) return { success: false, message: 'Không xác định được sinh viên.' };
    const j = await callMh(API_HOSTS.taiChinh, ACTION_NOPTRUOC_THEM, {
      func: FUNC_NOPTRUOC_THEM,
      strQLSV_NguoiHoc_Id: s(sv.ID),
      strDaoTao_ChuongTrinh_Id: s(sv.DAOTAO_TOCHUCCHUONGTRINH_ID),
      dSoTien: amount,
      strNoiDung: content,
      strTaiChinh_CacKhoanThu_Id: khoanThuId,
    });
    return { success: !!j.Success, message: friendlyUpstreamMessage('nop-truoc', j.Message) };
  }

  /** PKG_THANHTOAN_NOPTRUOC.Xoa_NopTruoc_DonHang_ChiTiet cho từng id (API GHI) */
  async deleteKhoanNopTruoc(bankCode: string, ids: string[]): Promise<SaveResult> {
    if (ids.length === 0) return { success: false, message: 'Vui lòng chọn đối tượng cần xóa' };
    const vt = await this.vanTinForCheck(bankCode, ids);
    const own = new Set((vt.data.rsChiTiet ?? []).map((r) => s(r.ID)));
    if (ids.some((id) => !own.has(id))) return { success: false, message: 'Khoản cần xóa không hợp lệ.' };
    const results = await Promise.all(
      ids.map((id) =>
        callMh(API_HOSTS.taiChinh, ACTION_NOPTRUOC_XOA, {
          func: FUNC_NOPTRUOC_XOA,
          strDonHang_ChiTiet_Id: id,
        }).catch((e: unknown) => ({ Success: false, Message: (e as Error)?.message })),
      ),
    );
    const failed = results.filter((r) => !r.Success);
    return {
      success: failed.length === 0,
      message: failed
        .map((f) => friendlyUpstreamMessage('xoa-nop-truoc', f.Message))
        .filter(Boolean)
        .join('; '),
    };
  }

  // ---------- Chi tiết khoản ----------
  private async fetchChiTietRaw(donHangChiTietId: string): Promise<Row[] | null> {
    const j = await callMh<Row[]>(API_HOSTS.taiChinh, ACTION_CHITIET_THANHTOAN, {
      func: FUNC_CHITIET_THANHTOAN,
      strTT_DonHang_ChiTiet_Id: donHangChiTietId,
    });
    if (!j.Success) return null;
    return Array.isArray(j.Data) ? j.Data : [];
  }

  async getChiTiet(
    bankCode: string,
    donHangChiTietId: string,
  ): Promise<{ success: boolean; message?: string; items: PaymentDetail[] }> {
    const vt = await this.vanTinForCheck(bankCode, [donHangChiTietId]);
    if (!(vt.data.rsChiTiet ?? []).some((r) => s(r.ID) === donHangChiTietId)) {
      return { success: false, message: 'Khoản không hợp lệ.', items: [] };
    }
    const rows = await this.fetchChiTietRaw(donHangChiTietId);
    if (!rows) return { success: false, message: 'Không tải được chi tiết.', items: [] };
    return {
      success: true,
      items: rows.map((r) => ({
        id: s(r.ID),
        hocPhanName: s(r.DAOTAO_HOCPHAN_TEN),
        hocPhanCode: s(r.DAOTAO_HOCPHAN_MA),
        kieuHoc: s(r.KIEUHOC_TEN),
        lopHocPhan: s(r.DANGKY_LOPHOCPHAN_TEN),
        loaiKhoan: s(r.TAICHINH_CACKHOANTHU_TEN),
        amount: num(r.SOTIEN),
        soTinChi: s(r.SOTINCHI),
        thoiGian: s(r.THOIGIAN),
      })),
    };
  }

  // ---------- Chọn khoản (kiểm tra như web) ----------
  private resolveSelection(
    d: UpstreamVanTin,
    selected: SelectedItem[],
  ): { ok: true; ids: string[]; amounts: number[]; rows: Row[] } | { ok: false; message: string } {
    const rows = d.rsChiTiet ?? [];
    const byId = new Map(rows.map((r) => [s(r.ID), r]));
    const seen = new Set<string>();
    const ids: string[] = [];
    const amounts: number[] = [];
    const picked: Row[] = [];
    for (const it of selected) {
      const id = s(it?.id);
      if (!id || seen.has(id)) continue;
      const row = byId.get(id);
      if (!row) return { ok: false, message: 'Khoản thanh toán không hợp lệ.' };
      seen.add(id);
      let amount = num(row.SOTIEN);
      if (num(row.DUOCSUASOTIENCHITIET) === 1) {
        const cleaned = s(it.amount).replace(/[\s,]/g, '');
        const a = cleaned ? parseFloat(cleaned) : NaN;
        if (!Number.isFinite(a) || a < 0) return { ok: false, message: 'Số tiền không hợp lệ.' };
        amount = Math.trunc(a);
      }
      ids.push(id);
      amounts.push(amount);
      picked.push(row);
    }
    for (const r of rows) {
      if (flag(r.BATBUOC) && !seen.has(s(r.ID))) {
        return { ok: false, message: 'Khoản bắt buộc phải được chọn.' };
      }
    }
    if (ids.length === 0) return { ok: false, message: MSG_CHON_KHOAN };
    return { ok: true, ids, amounts, rows: picked };
  }

  // ---------- VNPAY / ngân hàng chuyển trang ----------
  /** CTT_ThongTinKetNoi/KetNoiVNPAY → URL cổng thanh toán (mở bằng trình duyệt). */
  async connectVNPAY(
    bankCode: string,
    selected: SelectedItem[],
  ): Promise<{ success: boolean; message?: string; url?: string }> {
    const bank = this.findBank(bankCode);
    if (!bank) return { success: false, message: MSG_CHON_NGAN_HANG };
    const vt = await this.vanTinForCheck(bank.code, selected.map((it) => s(it?.id)));
    if (!vt.ok) return { success: false, message: vt.message || 'Không lấy được thông tin thanh toán.' };
    const sel = this.resolveSelection(vt.data, selected);
    if (!sel.ok) return { success: false, message: sel.message };

    const userId = await getUserId();
    const maSinhVien = s(vt.data.rsSinhVien?.[0]?.MASINHVIEN);
    const r0 = vt.data.rs?.[0] ?? {};
    const donHangChiTietIds = sel.ids.join('|');
    const j = await getQuery<string>(HOST_CTT, ACTION_KETNOI_VNPAY, {
      versionAPI: 'v1.0',
      DonHangChiTietIds: donHangChiTietIds,
      SoTiens: sel.amounts.join('|'),
      // Legacy: NoiDungs = MASV + "_" + bank + "_" + ids
      NoiDungs: `${maSinhVien}_${bank.code}_${donHangChiTietIds}`,
      vnp_TmnCode: bank.code,
      MaDonHang_Gui_NganHang: s(r0.MADONHANG_GUI_NGANHANG),
      CreatedDate: s(r0.NGAYTAODONHANG),
      strNguoiThucHien_Id: userId,
    });
    if (!j.Success) return { success: false, message: gatewayFailure('KetNoiVNPAY', j.Message) };
    const url = s(j.Data);
    if (!/^https?:\/\//i.test(url)) return { success: false, message: MSG_GATEWAY_ERROR };
    return { success: true, url };
  }

  // ---------- QR ----------
  /**
   * XacNhanThanhToanDonHang (tạo mã giao dịch — API GHI) + CTT_<NH>Payment/VanTinQRCode.
   * Dữ liệu khoản / số tiền / sinh viên lấy từ kết quả vấn tin ĐÃ LƯU (không vấn tin lại).
   */
  async initQR(input: QRInitInput): Promise<QRInitResult> {
    const bank = this.findBank(input.bankCode);
    if (!bank) return { success: false, message: MSG_CHON_NGAN_HANG };
    const vt = await this.vanTinForCheck(
      bank.code,
      input.mode === 'bulk' ? input.items.map((it) => s(it?.id)) : [s(input.parentId)],
    );
    if (!vt.ok) return { success: false, message: vt.message || 'Không lấy được thông tin thanh toán.' };
    const chiTiet = vt.data.rsChiTiet ?? [];
    const ownIds = new Set(chiTiet.map((r) => s(r.ID)));

    let confirmId: string;
    let dTongTien = 0;
    let firstCheckedId = '';
    let qrChiTiet: { row: Row; soTien: number }[] = [];

    if (input.mode === 'bulk') {
      if (!isQRBank(bank.code)) return { success: false, message: 'Ngân hàng không hỗ trợ thanh toán QR.' };
      const sel = this.resolveSelection(vt.data, input.items);
      if (!sel.ok) return { success: false, message: sel.message };
      // Legacy save_ThanhToanDonHang: "id#sotien" nối bằng ","
      confirmId = sel.ids.map((id, i) => `${id}#${sel.amounts[i]}`).join(',');
      dTongTien = sel.amounts.reduce((a, b) => a + b, 0);
      firstCheckedId = sel.ids[0];
      qrChiTiet = sel.rows.map((row, i) => ({ row, soTien: sel.amounts[i] }));
    } else {
      const parentId = s(input.parentId);
      if (!ownIds.has(parentId)) return { success: false, message: 'Khoản thanh toán không hợp lệ.' };
      const childIds = Array.from(new Set((input.childIds ?? []).map(s))).filter(Boolean);
      if (childIds.length === 0) return { success: false, message: MSG_CHON_CHI_TIET };
      const rows = await this.fetchChiTietRaw(parentId);
      if (!rows) return { success: false, message: 'Không tải được chi tiết.' };
      const byId = new Map(rows.map((r) => [s(r.ID), r]));
      for (const id of childIds) {
        const r = byId.get(id);
        if (!r) return { success: false, message: 'Chi tiết khoản không hợp lệ.' };
        dTongTien += num(r.SOTIEN);
      }
      // Legacy save_ThanhToanChiTiet: parent#tong#child1,child2
      confirmId = `${parentId}#${dTongTien}#${childIds.join(',')}`;
      const checked = (input.checkedIds ?? []).map(s).filter((id) => ownIds.has(id));
      firstCheckedId = checked[0] ?? parentId;
    }

    const userId = await getUserId();

    // Bước 1: XacNhanThanhToanDonHang → mã giao dịch
    const c = await postForm<string>(API_HOSTS.taiChinh, ACTION_CONFIRM_DONHANG, {
      type: 'POST',
      strThanhToan_DonHang_CT_Id: confirmId,
      strNguoiThucHien_Id: userId,
    });
    if (!c.Success) return { success: false, message: gatewayFailure('XacNhanThanhToanDonHang', c.Message) };
    const code = s(c.Data);

    // Bước 2: VanTinQRCode — dữ liệu từ dtVanTin.rs[0]
    const r0 = vt.data.rs?.[0] ?? {};
    const strMaSinhVien = s(r0.MASINHVIEN);
    const strHoTen = s(r0.HOVATEN);
    const strTkAo = s(r0.TKAO);
    let strNoiDung = s(r0.NOIDUNG);
    if (!strNoiDung) strNoiDung = s(chiTiet.find((r) => s(r.ID) === firstCheckedId)?.NOIDUNG);
    strNoiDung = changeAlias(strNoiDung);
    const strNoiDung2 = `${strMaSinhVien} ${changeAlias(strHoTen)}`;
    let strName = bank.code;
    if (strName.includes('_')) strName = strName.split('_')[0];
    const serviceId = bank.serviceId;
    const t = vnNowParts();

    let strVal: Record<string, unknown>;
    switch (strName) {
      case 'BIDV':
        strVal = {
          serviceId,
          code,
          name: `${strMaSinhVien} ${strHoTen}`,
          amount: String(dTongTien),
          description: strNoiDung.replace(/_/g, ' '),
        };
        break;
      case 'VTB':
        strVal = {
          requestId: uuidV4(),
          providerId: 'DHLAMNGHIEP',
          merchantId: '0500465853',
          clientDt: `${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}:${t.second}.632Z`,
          channel: 'internal',
          version: '0.0.1',
          language: 'en',
          clientIP: '',
          signature: VTB_SIGNATURE,
          data: {
            merchantName: 'DHLAMNGHIEP',
            terminalId: 'TDHLAMNGHIEP',
            productId: '',
            orderId: code,
            amount: `${dTongTien}`,
            payMethod: 'QR',
            transactionDate: `${t.year + 1}${t.month}${t.day}${t.hour}${t.minute}${t.second}`,
            currencyCode: 'VND',
            remark: strNoiDung,
            transTime: `${t.year}${t.month}${t.day}${t.hour}${t.minute}${t.second}`,
            imageSize: '200',
          },
        };
        break;
      case 'VTB2':
        strVal = {
          requestId: uuidV4(),
          providerId: '',
          merchantId: '',
          clientDt: `${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}:${t.second}.632Z`,
          channel: 'internal',
          version: '0.0.1',
          language: 'en',
          clientIP: '',
          signature: VTB_SIGNATURE,
          data: {
            accountNumber: `${serviceId}${code}`,
            amount: `${dTongTien}`,
            storeLabel: code,
            referenceLabel: code,
            customerLabel: code,
            msgId: code,
            purposeOfTrans: strNoiDung2.substring(0, 70),
            terminalLabel: '1',
          },
        };
        break;
      default:
        strVal = {
          strMaSinhVien,
          strHoVaTen: strHoTen,
          strMaDonHang: code,
          strNoiDung,
          strNoiDung2,
          strTaiKhoanAo: strTkAo,
          strSoTien: String(dTongTien),
        };
    }

    const q = await postForm<unknown>(HOST_CTT, `CTT_${strName}Payment/VanTinQRCode`, {
      type: 'POST',
      strKey: '',
      strVal: JSON.stringify(strVal),
      strNguoiThucHien_Id: userId,
    });
    if (!q.Success) return { success: false, message: gatewayFailure(`${strName} VanTinQRCode`, q.Message) };

    let qr = '';
    try {
      const raw = q.Data;
      switch (strName) {
        case 'BIDV': {
          const obj = JSON.parse(s(raw)) as {
            errorCode?: string;
            errorDesc?: string;
            vietQRImage?: string;
            msg?: { header?: { errorCode?: string; errorDesc?: string }; body?: { vietQRImage?: string } };
          };
          if (obj.errorCode) {
            if (obj.errorCode !== '000') {
              return { success: false, message: bankErrorMessage(obj.errorCode, obj.errorDesc) };
            }
            qr = s(obj.vietQRImage);
          } else {
            if (obj.msg?.header?.errorCode !== '000') {
              return {
                success: false,
                message: bankErrorMessage(obj.msg?.header?.errorCode, obj.msg?.header?.errorDesc),
              };
            }
            qr = s(obj.msg?.body?.vietQRImage);
          }
          break;
        }
        case 'VTB': {
          const obj = JSON.parse(s(raw)) as {
            status?: { statusCode?: string; statusDesc?: string };
            data?: { qrData?: string };
          };
          if (obj.status?.statusCode !== '00') {
            return { success: false, message: bankErrorMessage(obj.status?.statusCode, obj.status?.statusDesc) };
          }
          qr = s(obj.data?.qrData);
          break;
        }
        case 'VTB2':
          qr = s(raw);
          break;
        case 'VIB': {
          const obj = JSON.parse(s(raw)) as { Result?: { STATUSCODE?: string; DATA?: { qrImage?: string } } };
          if (obj.Result?.STATUSCODE !== '000000') {
            return { success: false, message: bankErrorMessage(obj.Result?.STATUSCODE) };
          }
          qr = s(obj.Result?.DATA?.qrImage);
          break;
        }
        default:
          qr = s(raw);
      }
    } catch {
      return { success: false, message: 'Không lấy được mã QR' };
    }
    if (!qr) return { success: false, message: 'Không lấy được mã QR' };

    return {
      success: true,
      code,
      qrData: qr,
      soTien: dTongTien,
      studentCode: strMaSinhVien,
      hoTen: strHoTen,
      info: buildQRInfo({
        code,
        rs: vt.data.rs?.[0],
        sv: vt.data.rsSinhVien?.[0],
        chiTiet: qrChiTiet,
        tongTien: dTongTien,
      }),
    };
  }

  /** TC_TCThanhToan/KiemTraGachNoTheoDonHang — có dòng trả về = đã gạch nợ. */
  async checkGachNo(maDonHangTongHop: string): Promise<{ success: boolean; paid: boolean; message?: string }> {
    if (!maDonHangTongHop) return { success: false, paid: false };
    const userId = await getUserId();
    const j = await getQuery<unknown[]>(API_HOSTS.taiChinh, ACTION_CHECK_GACHNO, {
      strMaDonHangTongHop: maDonHangTongHop,
      strNguoiThucHien_Id: userId,
    });
    if (!j.Success) return { success: false, paid: false, message: j.Message };
    return { success: true, paid: Array.isArray(j.Data) && j.Data.length > 0 };
  }

  /** Xoá kết quả vấn tin đã lưu (đăng xuất / đổi tài khoản). */
  clearCache() {
    this.vanTinCache.clear();
    this.banks = [];
  }
}

export const onlinePaymentService = new OnlinePaymentService();
export default onlinePaymentService;
