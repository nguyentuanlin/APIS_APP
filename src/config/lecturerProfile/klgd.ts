/**
 * Khối lượng giảng dạy (klgd/*) + Phân lịch giảng (phanlichgiang/*) của cổng cán bộ — danh sách CHỈ XEM.
 * Port từ IUNEW-CanBo src/lib/klgd-*.ts, phanlichgiang-tracuu.ts (web cũ ApisCongCanBo/Modules/klgd|phanlichgiang).
 *
 * Quy ước nhóm klgd (theo klgd-common.ts):
 *  - Trang cán bộ  -> TKGG_KLGD/<Action>,  tham số người dùng strNguoiDung_Id.
 *  - Trang qlklgd_* -> TKGG_QLKLGD/<Action>, tham số người dùng strNguoiThucHienId.
 *  - Mọi action là GET thường (không _MH), luôn kèm versionAPI=v1.0 như web.
 * Các ô lọc phụ thuộc nhau trên web (năm học -> bộ môn -> giảng viên) được tách độc lập: ô con
 * dùng đúng lời gọi lúc mở trang của web (năm học / bộ môn rỗng).
 * Mã STAFFID của hệ klgd = id người dùng (trang qlklgd_tonghopkhoiluong_giangvien gửi strStaffId = userId),
 * nên các mục "… của tôi" dùng userId làm strStaffId.
 */
import type { ListFilter, ProcessEntity, ProcessGroup } from './types';

const V = { versionAPI: 'v1.0' };

// ───────────── Bộ lọc dùng chung ─────────────
const NAMHOC_CB: ListFilter = {
  param: 'namHoc',
  label: 'Năm học',
  source: { action: 'TKGG_KLGD/GetcboSchoolYear', idKey: 'NIENHOC', labelKey: 'NIENHOC' },
  defaultFirst: true,
  required: true,
};
const NAMHOC_QL: ListFilter = {
  param: 'namHoc',
  label: 'Năm học',
  source: {
    action: 'TKGG_QLKLGD/GetThongTinNamKyDot',
    query: { strLoaiThoiGian: 'NAMHOC' },
    idKey: 'NAMHOC',
    labelKey: 'NAMHOC',
  },
  defaultFirst: true,
  required: true,
};
const HOCKY_CB: ListFilter = {
  param: 'hocKy',
  label: 'Học kỳ',
  source: { options: [{ id: '1', ten: '1' }, { id: '2', ten: '2' }] },
  defaultFirst: true,
  required: true,
};
const BOMON_CB: ListFilter = {
  param: 'boMon',
  label: 'Bộ môn',
  source: { action: 'TKGG_KLGD/GetBoMonDuocPhanCong', query: { strNamHoc: '' }, idKey: 'ID', labelKey: 'NAME' },
};
const HE_CB: ListFilter = {
  param: 'he',
  label: 'Hệ đào tạo',
  source: { action: 'TKGG_KLGD/GetTRAININGSYSTEMList', idKey: 'ID', labelKey: 'NAME' },
};
const HE_QL: ListFilter = {
  param: 'he',
  label: 'Hệ đào tạo',
  source: { action: 'TKGG_QLKLGD/ListDS_HeDaoTao', idKey: 'ID', labelKey: 'NAME' },
};
const GV_CB: ListFilter = {
  param: 'gv',
  label: 'Giảng viên',
  source: { action: 'TKGG_KLGD/GetListStaff', query: { strNhomMonHocId: '' }, idKey: 'NHANVIENID', labelKey: 'HOTEN' },
  required: true,
};
const GV_QL: ListFilter = {
  param: 'gv',
  label: 'Giảng viên',
  source: {
    action: 'TKGG_QLKLGD/GetDanhSachCanBoNienHoc',
    query: { strNhomMonHocId: '' },
    idKey: 'STAFFID',
    labelKey: 'HOTENMASO',
  },
  required: true,
};

/** Khung chung của mục chỉ xem. */
const ro = (e: Omit<ProcessEntity, 'readOnly' | 'base' | 'fields'>): ProcessEntity => ({
  ...e,
  readOnly: true,
  base: {},
  fields: [],
});

const NOTE_WEB = 'Chỉ xem — cập nhật trên cổng cán bộ web';

// ───────────── Tổng hợp khối lượng NCKH ─────────────
const NCKH: ProcessEntity = ro({
  key: 'nckh',
  title: 'Khối lượng NCKH',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetDanhSachGiangVienNCKHPVSX',
  filters: [NAMHOC_CB],
  listQuery: (uid, fl) => ({
    ...V,
    strNamHoc: fl.namHoc || '',
    strHocKy: '',
    strBoMonId: '',
    strNguoiDung_Id: uid,
  }),
  titleKeys: ['HOTEN'],
  lines: [
    { label: 'Mã GV', keys: ['MAGIANGVIEN'], icon: 'badge' },
    { label: 'Bộ môn', keys: ['BOMON'], icon: 'account-tree' },
    { label: 'Số tiết NCKH', keys: ['SOTIET'], icon: 'science' },
    { label: 'Số tiết được cộng thêm', keys: ['SOTIETDUOCCONGTHEM'], icon: 'add-circle-outline' },
  ],
});

// ───────────── Phân công giảng dạy (cán bộ) ─────────────
const pcQuery = (withStaff: boolean) => (uid: string, fl: Record<string, string>) => {
  const q: Record<string, string | number> = {
    ...V,
    strBoMonId: fl.boMon || '',
    strHocKy: `${fl.namHoc || ''}_${fl.hocKy || ''}`,
    strHeDaoTaoId: fl.he || '',
    strCoSoDaoTaoId: '',
    strDotHoc: '',
    strAyId: '',
    strNguoiDung_Id: uid,
  };
  if (withStaff) q.strStaffId = '';
  return q;
};
const PC_LINES = [
  { label: 'Giảng viên', keys: ['HOTEN'], icon: 'person' as const },
  { label: 'Mã GV', keys: ['MACONGCHUC'], icon: 'badge' as const },
  { label: 'Số TC', keys: ['DVHT'], icon: 'looks-one' as const },
  { label: 'Học kỳ - đợt', keys: ['HOCKYDOTHOCFULL', 'HOCKY'], icon: 'event-note' as const },
  { label: 'Sĩ số', keys: ['SOSINHVIEN'], icon: 'groups' as const },
  { label: 'Số tiết', keys: ['TONGTIETPHANBO'], icon: 'schedule' as const },
  { label: 'Kiểu lớp', keys: ['LOAILOPHOCPHAN'], icon: 'category' as const },
  { label: 'Bộ môn', keys: ['BOMON'], icon: 'account-tree' as const },
  { label: 'Hệ', keys: ['MAHEDAOTAO'], icon: 'school' as const },
];
const PC_FILTERS = [NAMHOC_CB, HOCKY_CB, { ...BOMON_CB, defaultFirst: true }, HE_CB];
const PC_DA: ProcessEntity = ro({
  key: 'pcda',
  title: 'Đã phân công',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetDanhSachPhanCong',
  filters: PC_FILTERS,
  listQuery: pcQuery(true),
  titleKeys: ['TENLOP'],
  lines: PC_LINES,
});
const PC_CHUA: ProcessEntity = ro({
  key: 'pcchua',
  title: 'Chưa phân công',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetDanhSachLopHocPhan',
  filters: PC_FILTERS,
  listQuery: pcQuery(false),
  titleKeys: ['TENLOP'],
  lines: PC_LINES.filter((l) => l.label !== 'Giảng viên' && l.label !== 'Mã GV'),
});

// ───────────── Tổng hợp khối lượng ─────────────
const KL_TIET_LINES = [
  { label: 'Lý thuyết', keys: ['TIETLYTHUYET_DC'], icon: 'menu-book' as const },
  { label: 'Bài tập', keys: ['TIETBAITAP_DC'], icon: 'edit-note' as const },
  { label: 'Thảo luận', keys: ['TIETTHAOLUAN_DC'], icon: 'forum' as const },
  { label: 'Thí nghiệm', keys: ['TIETTHINGHIEM_DC'], icon: 'science' as const },
  { label: 'Thực hành', keys: ['TIETTHUCHANH_DC'], icon: 'build' as const },
  { label: 'BTL', keys: ['BTL'], icon: 'assignment' as const },
  { label: 'TKMH', keys: ['TKMH'], icon: 'architecture' as const },
  { label: 'Số ngày', keys: ['SONGAY'], icon: 'today' as const },
  { label: 'Thiết kế TN', keys: ['THIETKETN'], icon: 'design-services' as const },
  { label: 'Quy đổi', keys: ['SOTIETQUYDOI'], icon: 'calculate' as const },
];
const KL_CB_LINES = [
  { label: 'Mã HP', keys: ['MAHOCPHAN'], icon: 'tag' as const },
  { label: 'Lớp', keys: ['TENLOP'], icon: 'class' as const },
  { label: 'Số TC', keys: ['DVHT'], icon: 'looks-one' as const },
  { label: 'Kiểu lớp', keys: ['LOAILOPHOCPHAN'], icon: 'category' as const },
  { label: 'Hình thức giảng', keys: ['TENHINHTHUCGIANGDAY'], icon: 'co-present' as const },
  { label: 'Tách theo', keys: ['TACHTHEOSINHVIEN_TIET'], icon: 'call-split' as const },
  { label: 'Sĩ số', keys: ['SOSV'], icon: 'groups' as const },
  { label: 'Hệ', keys: ['HEDAOTAO'], icon: 'school' as const },
  { label: 'Học kỳ', keys: ['HOCKY_DOT'], icon: 'event-note' as const },
  ...KL_TIET_LINES,
];
const KL_QL_LINES = [
  { label: 'Mã HP', keys: ['MAHOCPHAN'], icon: 'tag' as const },
  { label: 'Lớp', keys: ['TENLOP'], icon: 'class' as const },
  { label: 'Số TC', keys: ['HOCTRINH'], icon: 'looks-one' as const },
  { label: 'Cơ sở', keys: ['TENCOSODAOTAO'], icon: 'apartment' as const },
  { label: 'Kiểu lớp', keys: ['TENHINHTHUCHOC'], icon: 'category' as const },
  { label: 'Hình thức giảng', keys: ['TENHINHTHUCGIANGDAY'], icon: 'co-present' as const },
  { label: 'Tách theo', keys: ['TACHTHEOSINHVIEN_TIET'], icon: 'call-split' as const },
  { label: 'Sĩ số', keys: ['SOSV'], icon: 'groups' as const },
  { label: 'Hệ', keys: ['TENHEDAOTAO'], icon: 'school' as const },
  { label: 'Học kỳ - đợt', keys: ['HOCKYDOTHOCFULL'], icon: 'event-note' as const },
  ...KL_TIET_LINES,
];
const TT_GV_LINES = [
  { label: 'Mã GV', keys: ['MACANBO', 'SOHIEUCT'], icon: 'badge' as const },
  { label: 'Học hàm, học vị', keys: ['HOCHAMHOCVI'], icon: 'workspace-premium' as const },
  { label: 'Bộ môn', keys: ['TENBOMON', 'TENBM'], icon: 'account-tree' as const },
  { label: 'Định mức giảng dạy', keys: ['DINHMUCGIANGDAY'], icon: 'flag' as const },
  { label: 'Hoàn thành giảng dạy', keys: ['SOTIETHOANTHANHGIANGDAY'], icon: 'task-alt' as const },
  { label: 'Được cộng thêm', keys: ['SOTIETDUOCCONGTHEM'], icon: 'add-circle-outline' as const },
  { label: 'Số tiết vượt giờ', keys: ['SOTIETVUOT'], icon: 'trending-up' as const },
  { label: 'Định mức NCKH', keys: ['DINHMUCNGHIENCUUKHOAHOC'], icon: 'science' as const },
  { label: 'Hoàn thành NCKH', keys: ['SOTIETHOANTHANHNCKH'], icon: 'task-alt' as const },
  { label: 'Thừa/thiếu NCKH', keys: ['THUATHIEUNCKH'], icon: 'balance' as const },
  { label: 'Tiền vượt giờ', keys: ['TIENVUOTGIO'], icon: 'payments' as const },
  { label: 'Đã thanh toán', keys: ['TIENDATHANHTOAN'], icon: 'paid' as const },
];

const TH_CB_KL: ProcessEntity = ro({
  key: 'khoiluong',
  title: 'Khối lượng',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetKhoiLuongThoiKhoaBieu',
  filters: [NAMHOC_CB, GV_CB, BOMON_CB, HE_CB],
  listQuery: (uid, fl) => ({
    ...V,
    strBoMonId: fl.boMon || '#@',
    strStaffId: fl.gv || '#@',
    strNamHoc: fl.namHoc || '',
    strHeDaoTaoId: fl.he || '',
    strNguoiDung_Id: uid,
  }),
  titleKeys: ['TENMON', 'TENLOP'],
  lines: KL_CB_LINES,
});
const TH_CB_TT: ProcessEntity = ro({
  key: 'thongtin',
  title: 'Thông tin giảng viên',
  controller: 'TKGG_KLGD',
  listAction: 'GetThongTinCanBo',
  filters: [NAMHOC_CB, GV_CB],
  listQuery: (uid, fl) => ({ ...V, strStaffId: fl.gv || '', strNamHoc: fl.namHoc || '', strNguoiDung_Id: uid }),
  titleKeys: ['HOTEN'],
  lines: TT_GV_LINES,
});

const TH_QL_KL: ProcessEntity = ro({
  key: 'khoiluong',
  title: 'Khối lượng',
  note: NOTE_WEB,
  controller: 'TKGG_QLKLGD',
  listAction: 'GetDanhSachPhanCong',
  filters: [GV_QL, HE_QL],
  listQuery: (uid, fl) => ({
    ...V,
    strBoMonId: '',
    strHocKy: '',
    strHeDaoTaoId: fl.he || '',
    strCoSoDaoTaoId: '',
    strStaffId: fl.gv || '',
    strDotHocId: '',
    strKhoaHocId: '',
    strNguoiThucHienId: uid,
  }),
  titleKeys: ['TENHOCPHAN', 'TENLOP'],
  lines: KL_QL_LINES,
});
const TH_QL_TT: ProcessEntity = ro({
  key: 'thongtin',
  title: 'Thông tin giảng viên',
  controller: 'TKGG_QLKLGD',
  listAction: 'GetThongTinCanBo',
  filters: [NAMHOC_QL, GV_QL],
  listQuery: (uid, fl) => ({ ...V, strStaffId: fl.gv || '', strNamHoc: fl.namHoc || '', strNguoiThucHienId: uid }),
  titleKeys: ['HOTEN'],
  lines: TT_GV_LINES,
});

const TH_GV_KL: ProcessEntity = ro({
  key: 'khoiluong',
  title: 'Khối lượng của tôi',
  note: NOTE_WEB,
  controller: 'TKGG_QLKLGD',
  listAction: 'GetDanhSachPhanCong',
  filters: [HE_QL],
  listQuery: (uid, fl) => ({
    ...V,
    strBoMonId: '#@',
    strHocKy: '',
    strHeDaoTaoId: fl.he || '',
    strCoSoDaoTaoId: '',
    strStaffId: uid,
    strDotHocId: '',
    strKhoaHocId: '',
    strNguoiThucHienId: uid,
  }),
  titleKeys: ['TENHOCPHAN', 'TENLOP'],
  lines: KL_QL_LINES,
});
const TH_GV_TT: ProcessEntity = ro({
  key: 'thongtin',
  title: 'Định mức & hoàn thành',
  controller: 'TKGG_QLKLGD',
  listAction: 'GetThongTinCanBo',
  filters: [NAMHOC_QL],
  listQuery: (uid, fl) => ({ ...V, strStaffId: uid, strNamHoc: fl.namHoc || '', strNguoiThucHienId: uid }),
  titleKeys: ['HOTEN'],
  lines: TT_GV_LINES,
});

// ───────────── Thanh toán giảng dạy ─────────────
const TT_DS: ProcessEntity = ro({
  key: 'thanhtoan',
  title: 'Tiền vượt giờ',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetTienThanhThoanVuotGio',
  filters: [NAMHOC_CB, BOMON_CB],
  listQuery: (uid, fl) => ({
    ...V,
    NhomMonHocID: fl.boMon || '',
    strNamHoc: fl.namHoc || '',
    PageNumber: 1,
    ItemPerPage: 100000,
    strNguoiDung_Id: uid,
  }),
  titleKeys: ['HOTEN'],
  lines: [
    { label: 'Bộ môn', keys: ['TENBM'], icon: 'account-tree' },
    { label: 'Tổng tiền vượt giờ', keys: ['TONGTIENVUOTGIO'], icon: 'payments' },
    { label: 'Tổng đã thanh toán', keys: ['TONGTIENDATHANHTOAN'], icon: 'paid' },
    { label: 'Tổng còn lại', keys: ['TONGTIENCONLAI'], icon: 'account-balance-wallet' },
    { label: 'Vượt giờ ĐHCQ', keys: ['TIENVUOTGIODHCQ'], icon: 'school' },
    { label: 'Đã TT ĐHCQ', keys: ['TIENDATHANHTOANDHCQ'], icon: 'paid' },
    { label: 'Vượt giờ ĐHTC', keys: ['TIENVUOTGIODHTC'], icon: 'school' },
    { label: 'Đã TT ĐHTC', keys: ['TIENDATHANHTOANDHTC'], icon: 'paid' },
    { label: 'Vượt giờ cao học', keys: ['TIENVUOTGIOCAOHOC'], icon: 'school' },
    { label: 'Đã TT cao học', keys: ['TIENDATHANHTOANCAOHOC'], icon: 'paid' },
    { label: 'Vượt giờ TT HTQT', keys: ['TIENVUOTGIOTTHTQT'], icon: 'public' },
    { label: 'Đã TT HTQT', keys: ['TIENDATHANHTOANTTHTQT'], icon: 'paid' },
    { label: 'Nội dung', keys: ['NOIDUNG'], icon: 'notes' },
  ],
});
const TT_CUATOI: ProcessEntity = ro({
  key: 'quatrinh',
  title: 'Quá trình thanh toán của tôi',
  controller: 'TKGG_QLKLGD',
  listAction: 'GetThongTinQuaTrinhThanhToan',
  filters: [NAMHOC_CB],
  listQuery: (uid, fl) => ({ ...V, strStaffId: uid, strNamHoc: fl.namHoc || '', strNguoiDung_Id: uid }),
  titleKeys: ['NOIDUNG', 'MAHEDAOTAO'],
  periodKeys: [['NGAYTHANHTOAN'], []],
  lines: [
    { label: 'Số tiền', keys: ['SOTIEN'], icon: 'payments' },
    { label: 'Hệ', keys: ['MAHEDAOTAO'], icon: 'school' },
    { label: 'Năm học', keys: ['NAMHOC'], icon: 'event' },
  ],
});

// ───────────── Định mức – miễn giảm (theo giảng viên) ─────────────
type Mode = 'canbo' | 'ql';
const CTRL: Record<Mode, string> = { canbo: 'TKGG_KLGD', ql: 'TKGG_QLKLGD' };
const userParam = (mode: Mode, uid: string): Record<string, string> =>
  mode === 'canbo' ? { strNguoiDung_Id: uid } : { strNguoiThucHienId: uid };

const dmmgEntities = (mode: Mode): ProcessEntity[] => {
  const nam = mode === 'canbo' ? NAMHOC_CB : NAMHOC_QL;
  const caNhan = (key: string, title: string, action: string, lines: ProcessEntity['lines'], titleKeys: string[]) =>
    ro({
      key,
      title,
      controller: CTRL[mode],
      listAction: action,
      filters: [nam],
      listQuery: (uid, fl) => ({ ...V, strNamHoc: fl.namHoc || '', strStaffId: uid, ...userParam(mode, uid) }),
      titleKeys,
      periodKeys: [['NGAYTHANGBATDAU'], ['NGAYTHANGKETTHUC']],
      lines,
    });
  return [
    ro({
      key: 'thongtin',
      title: 'Định mức – miễn giảm',
      note: NOTE_WEB,
      controller: CTRL[mode],
      listAction: 'GetThongTinDinhMucMienGiam',
      filters: mode === 'canbo' ? [nam, BOMON_CB] : [nam],
      listQuery: (uid, fl) => ({
        ...V,
        strNamHoc: fl.namHoc || '',
        NhomMonHocID: fl.boMon || '',
        ...userParam(mode, uid),
      }),
      titleKeys: ['HOTEN'],
      lines: [
        { label: 'Mã', keys: ['MA'], icon: 'badge' },
        { label: 'Học hàm, học vị', keys: ['HOCHAMHOCVI'], icon: 'workspace-premium' },
        { label: 'Bộ môn', keys: ['TENBM'], icon: 'account-tree' },
        {
          label: 'Định mức giảng dạy',
          keys: mode === 'canbo' ? ['DMGD_THUCTE'] : ['DINHMUCGIANGDAY'],
          icon: 'flag',
        },
        {
          label: 'Định mức NCKH',
          keys: mode === 'canbo' ? ['DMNCKH_THUCTE'] : ['DINHMUCNGHIENCUUKHOAHOC'],
          icon: 'science',
        },
        { label: 'Định mức', keys: ['DINHMUC'], icon: 'rule' },
        { label: 'Miễn giảm', keys: ['MIENGIAM'], icon: 'percent' },
        { label: 'Đơn giá thực tế', keys: ['DONGIA_THUCTE'], icon: 'payments' },
        { label: 'Đơn giá', keys: ['DONGIA'], icon: 'sell' },
      ],
    }),
    caNhan('dinhmuc', 'Định mức của tôi', 'GetDinhMucGV', [
      { label: 'Mã', keys: ['MADM'], icon: 'tag' },
      { label: 'Định mức giảng dạy', keys: ['DMGD'], icon: 'flag' },
      { label: 'Định mức NCKH', keys: ['DMNCKH'], icon: 'science' },
    ], ['TENDM', 'MADM']),
    caNhan('miengiam', 'Miễn giảm của tôi', 'GetMienGiamGV', [
      { label: 'Mã', keys: ['MAMG'], icon: 'tag' },
      { label: 'Miễn giảm giảng dạy', keys: ['MGGD'], icon: 'percent' },
      { label: 'Miễn giảm NCKH', keys: ['MGNCKH'], icon: 'percent' },
    ], ['TENMG', 'MAMG']),
    caNhan('dongia', 'Đơn giá của tôi', 'GetQuaTrinhDonGia', [
      { label: 'Đơn giá', keys: ['DONGIA'], icon: 'payments' },
    ], ['LOAIGIANGVIEN']),
  ];
};

// ───────────── Danh mục định mức / miễn giảm ─────────────
const danhMuc = (mode: Mode, kind: 'dinhmuc' | 'miengiam'): ProcessEntity =>
  ro({
    key: kind,
    title: kind === 'dinhmuc' ? 'Danh mục định mức' : 'Danh mục miễn giảm',
    note: NOTE_WEB,
    controller: CTRL[mode],
    listAction: kind === 'dinhmuc' ? 'GetDanhsachDinhMuc' : 'GetDanhsachMienGiam',
    filters: [mode === 'canbo' ? NAMHOC_CB : NAMHOC_QL],
    listQuery: (uid, fl) => ({ ...V, strNamHoc: fl.namHoc || '', ...userParam(mode, uid) }),
    titleKeys: ['NAME', 'CODE'],
    lines:
      kind === 'dinhmuc'
        ? [
            { label: 'Mã', keys: ['CODE'], icon: 'tag' },
            { label: 'Định mức giảng dạy', keys: ['DMGIANGDAY'], icon: 'flag' },
            { label: 'Định mức NCKH', keys: ['DMNCKH'], icon: 'science' },
            { label: 'Khác', keys: ['KHAC'], icon: 'more-horiz' },
          ]
        : [
            { label: 'Mã', keys: ['CODE'], icon: 'tag' },
            { label: 'Miễn giảm giảng dạy', keys: ['MIENGIAMGD'], icon: 'percent' },
            { label: 'Kiểu (giảng dạy)', keys: ['KIEUMIENGIAMGIANGDAY'], icon: 'category' },
            { label: 'Miễn giảm NCKH', keys: ['MIENGIAMNCKH'], icon: 'percent' },
            { label: 'Kiểu (NCKH)', keys: ['KIEUMIENGIAMNCKH'], icon: 'category' },
          ],
  });

// ───────────── Đơn vị – giảng viên ─────────────
const DONVI_GV: ProcessEntity = ro({
  key: 'giangvien',
  title: 'Giảng viên của đơn vị',
  note: NOTE_WEB,
  controller: 'TKGG_KLGD',
  listAction: 'GetListStaff',
  filters: [{ ...BOMON_CB, label: 'Đơn vị', defaultFirst: true, required: true }],
  listQuery: (_uid, fl) => ({ strNhomMonHocId: fl.boMon || '' }),
  titleKeys: ['HOTEN', 'TEN'],
  lines: [
    { label: 'Mã', keys: ['MA'], icon: 'badge' },
    { label: 'Hình thức giảng dạy', keys: ['TENHINHTHUCGIANGDAY'], icon: 'co-present' },
  ],
});

// ───────────── Đơn giá / hệ số lớp đông (quản lý) ─────────────
const DONGIA: ProcessEntity = ro({
  key: 'dongia',
  title: 'Đơn giá giảng dạy',
  note: NOTE_WEB,
  controller: 'TKGG_QLKLGD',
  listAction: 'GetDonGia',
  filters: [NAMHOC_QL],
  listQuery: (uid, fl) => ({ ...V, strNamHoc: fl.namHoc || '', strNguoiThucHienId: uid }),
  titleKeys: ['LOAIGIANGVIEN', 'CODE'],
  lines: [
    { label: 'Mã', keys: ['CODE'], icon: 'tag' },
    { label: 'Đơn giá', keys: ['DONGIA'], icon: 'payments' },
    { label: 'Hình thức giảng', keys: ['TENHINHTHUCGIANGDAY'], icon: 'co-present' },
    { label: 'Học hàm', keys: ['HOCHAM'], icon: 'workspace-premium' },
    { label: 'Học vị', keys: ['HOCVI'], icon: 'school' },
  ],
});
const HESO_LOPDONG: ProcessEntity = ro({
  key: 'hesolopdong',
  title: 'Hệ số lớp đông',
  note: NOTE_WEB,
  controller: 'TKGG_QLKLGD',
  listAction: 'GetHeSoLopDong',
  filters: [NAMHOC_QL],
  listQuery: (uid, fl) => ({ ...V, strNamHoc: fl.namHoc || '', strNguoiThucHienId: uid }),
  titleKeys: ['HESO'],
  lines: [
    { label: 'Hệ số', keys: ['HESO'], icon: 'calculate' },
    { label: 'Sĩ số từ', keys: ['TU'], icon: 'south-east' },
    { label: 'Sĩ số đến', keys: ['DEN'], icon: 'north-east' },
  ],
});

// ───────────── Phân lịch giảng / Tra cứu lịch giảng: danh sách lớp học phần ─────────────
const lopHocPhan = (): ProcessEntity =>
  ro({
    key: 'lophocphan',
    title: 'Lớp học phần',
    note: 'Chỉ xem — phân lịch giảng trên cổng cán bộ web',
    controller: 'KHCT_LichGiang',
    listAction: 'LayDSLopHocPhan',
    filters: [
      {
        param: 'thoiGian',
        label: 'Thời gian đào tạo',
        source: {
          action: 'KHCT_LichGiang/LayDSThoiGian',
          idKey: 'ID',
          labelKey: ['DAOTAO_THOIGIANDAOTAO', 'TEN'],
        },
        defaultFirst: true,
        required: true,
      },
    ],
    listQuery: (_uid, fl) => ({
      strDaoTao_HeDaoTao_Id: '',
      strDaoTao_ThoiGianDaoTao_Id: fl.thoiGian || '',
      strDaoTao_HocPhan_Id: '',
      strDaoTao_CoCauToChuc_Id: '',
    }),
    titleKeys: ['TENLOPHOCPHAN', 'DAOTAO_HOCPHAN_TEN'],
    periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
    lines: [
      { label: 'Học phần', keys: ['DAOTAO_HOCPHAN_TEN'], icon: 'menu-book' },
      { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
      { label: 'Số TC', keys: ['DAOTAO_HOCPHAN_SOTC'], icon: 'looks-one' },
      { label: 'Số sinh viên', keys: ['SOSINHVIEN'], icon: 'groups' },
      { label: 'Xác nhận', keys: ['KETQUAXACNHAN_TEN'], icon: 'fact-check' },
    ],
  });

// ───────────── Nhóm ─────────────
export const KLGD_GROUPS: ProcessGroup[] = [
  {
    key: 'klgd/khoiluongnckh',
    title: 'Khối lượng NCKH',
    subtitle: 'Số tiết NCKH và số tiết được cộng thêm theo năm học',
    icon: 'science',
    color: '#0E7490',
    entities: [NCKH],
  },
  {
    key: 'klgd/phanconggiangday',
    title: 'Phân công giảng dạy',
    subtitle: 'Lớp đã / chưa phân công theo năm học, học kỳ, bộ môn',
    icon: 'assignment-ind',
    color: '#4F46E5',
    entities: [PC_DA, PC_CHUA],
  },
  {
    key: 'klgd/tonghopkhoiluong',
    title: 'Tổng hợp khối lượng',
    subtitle: 'Khối lượng giảng dạy theo giảng viên, năm học',
    icon: 'table-chart',
    color: '#2563EB',
    entities: [TH_CB_KL, TH_CB_TT],
  },
  {
    key: 'klgd/qlklgd_tonghopkhoiluong',
    title: 'Tổng hợp khối lượng (quản lý)',
    subtitle: 'Khối lượng giảng dạy theo giảng viên',
    icon: 'table-chart',
    color: '#1D4ED8',
    entities: [TH_QL_KL, TH_QL_TT],
  },
  {
    key: 'klgd/qlklgd_tonghopkhoiluong_giangvien',
    title: 'Khối lượng giảng dạy của tôi',
    subtitle: 'Khối lượng, định mức và số tiết hoàn thành',
    icon: 'calculate',
    color: '#7C3AED',
    entities: [TH_GV_KL, TH_GV_TT],
  },
  {
    key: 'klgd/thanhtoangiangday',
    title: 'Thanh toán giảng dạy',
    subtitle: 'Tiền vượt giờ, đã thanh toán, còn lại',
    icon: 'payments',
    color: '#059669',
    entities: [TT_DS, TT_CUATOI],
  },
  {
    key: 'klgd/dinhmucmiengiam',
    title: 'Định mức – miễn giảm',
    subtitle: 'Định mức, miễn giảm, đơn giá của giảng viên',
    icon: 'percent',
    color: '#D97706',
    entities: dmmgEntities('canbo'),
  },
  {
    key: 'klgd/qlklgd_dinhmucmiengiam',
    title: 'Định mức – miễn giảm (quản lý)',
    subtitle: 'Định mức, miễn giảm, đơn giá của giảng viên',
    icon: 'percent',
    color: '#B45309',
    entities: dmmgEntities('ql'),
  },
  {
    key: 'klgd/danhmucdinhmuc',
    title: 'Danh mục định mức',
    subtitle: 'Định mức giảng dạy / NCKH theo năm học',
    icon: 'rule',
    color: '#0891B2',
    entities: [danhMuc('canbo', 'dinhmuc')],
  },
  {
    key: 'klgd/qlklgd_danhmucdinhmuc',
    title: 'Danh mục định mức (quản lý)',
    subtitle: 'Định mức giảng dạy / NCKH theo năm học',
    icon: 'rule',
    color: '#0369A1',
    entities: [danhMuc('ql', 'dinhmuc')],
  },
  {
    key: 'klgd/danhmucmiengiam',
    title: 'Danh mục miễn giảm',
    subtitle: 'Miễn giảm giảng dạy / NCKH theo năm học',
    icon: 'discount',
    color: '#DB2777',
    entities: [danhMuc('canbo', 'miengiam')],
  },
  {
    key: 'klgd/qlklgd_danhmucmiengiam',
    title: 'Danh mục miễn giảm (quản lý)',
    subtitle: 'Miễn giảm giảng dạy / NCKH theo năm học',
    icon: 'discount',
    color: '#BE185D',
    entities: [danhMuc('ql', 'miengiam')],
  },
  {
    key: 'klgd/donvigiangvien',
    title: 'Đơn vị – giảng viên',
    subtitle: 'Giảng viên thuộc đơn vị tính khối lượng',
    icon: 'account-tree',
    color: '#65A30D',
    entities: [DONVI_GV],
  },
  {
    key: 'klgd/qlklgd_dongia',
    title: 'Đơn giá giảng dạy',
    subtitle: 'Đơn giá theo loại giảng viên, năm học',
    icon: 'sell',
    color: '#16A34A',
    entities: [DONGIA],
  },
  {
    key: 'klgd/qlklgd_hesolopdong',
    title: 'Hệ số lớp đông',
    subtitle: 'Hệ số theo sĩ số lớp, năm học',
    icon: 'groups',
    color: '#9333EA',
    entities: [HESO_LOPDONG],
  },
  {
    key: 'phanlichgiang/phanlichgiang',
    title: 'Phân lịch giảng',
    subtitle: 'Lớp học phần theo thời gian đào tạo',
    icon: 'event-note',
    color: '#EA580C',
    entities: [lopHocPhan()],
  },
  {
    key: 'phanlichgiang/tracuulichgiang',
    title: 'Tra cứu lịch giảng',
    subtitle: 'Lớp học phần theo thời gian đào tạo',
    icon: 'manage-search',
    color: '#C2410C',
    entities: [lopHocPhan()],
  },
];
