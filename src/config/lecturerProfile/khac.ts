/**
 * Các trang "khác" của cổng cán bộ — chủ yếu CHỈ XEM (port từ IUNEW-CanBo src/lib/*.ts):
 * luận văn (luanvan-*.ts, congcanbo-duyethoidong.ts), lương (luong-thunhap-khac.ts),
 * hồ sơ quyết định (hoso-quyetdinh-cb.ts), quá trình thông tin (qtthongtin.ts),
 * sự kiện (sukien-*.ts), khảo sát (khaosat-*.ts), phiếu đánh giá (phieu-danhgia*.ts),
 * hoạt động (hoatdong-cthp.ts, hoatdong-duyet1cua.ts), văn bản (vanban.ts).
 *
 * Tên action / func / tham số giữ ĐÚNG như web gửi. Thao tác duyệt / xác nhận chưa có trên app.
 */
import type { DisplayLine, ListFilter, ProcessEntity, ProcessGroup } from './types';

const NOTE_DUYET = 'Duyệt / xác nhận trên cổng cán bộ web.';
const NOTE_WEB = 'Cập nhật trên cổng cán bộ web.';

/** Phần chung của mục chỉ xem. */
const RO = { readOnly: true as const, base: {}, fields: [] };

const v = (filters: Record<string, string>, k: string) => filters[k] || '';

// ───────────────────────── Luận văn ─────────────────────────

/** Kế hoạch bảo vệ (pkg_bv_kehoach.LayDSBV_KeHoach) — giaodetai / duyetdetai / dexuathoidong / duyethoidong. */
const LV_KEHOACH_ALL: ListFilter = {
  param: 'keHoach',
  label: 'Kế hoạch',
  source: {
    action: 'TN_LVLA_BV_KeHoach_MH/DSA4BRIDFx4KJAkuICIp',
    func: 'pkg_bv_kehoach.LayDSBV_KeHoach',
    query: {
      strTuKhoa: '',
      strPhanLoai_Id: '',
      dHieuLuc: -1,
      strDaoTao_ThoiGianDaoTao_Id: '',
      pageIndex: 1,
      pageSize: 100000,
    },
    idKey: 'ID',
    labelKey: 'TEN',
  },
  defaultFirst: true,
  required: true,
};

/** Kế hoạch theo người dùng (pkg_bv_kehoach.LayDSKeHoachTheoNguoiDung) — gvhdxacnhan / khoaphanbien / duyetdexuat / pbxacnhan. */
const LV_KEHOACH_ND: ListFilter = {
  param: 'keHoach',
  label: 'Kế hoạch',
  source: {
    action: 'TN_LVLA_BV_KeHoach_MH/DSA4BRIKJAkuICIpFSkkLg8mNC4oBTQvJgPP',
    func: 'pkg_bv_kehoach.LayDSKeHoachTheoNguoiDung',
    idKey: 'ID',
    labelKey: 'TEN',
  },
  defaultFirst: true,
  required: true,
};

const LV_SV_LINES: DisplayLine[] = [
  { label: 'Mã SV', keys: ['QLSV_NGUOIHOC_MASO'], icon: 'badge' },
  { label: 'Họ đệm', keys: ['QLSV_NGUOIHOC_HODEM'], icon: 'person' },
  { label: 'Tên', keys: ['QLSV_NGUOIHOC_TEN'], icon: 'person-outline' },
  { label: 'Lớp', keys: ['DAOTAO_LOPQUANLY_TEN', 'QLSV_NGUOIHOC_LOP'], icon: 'class' },
  { label: 'Chương trình', keys: ['DAOTAO_CHUONGTRINH_TEN', 'DAOTAO_TOCHUCCHUONGTRINH_TEN'], icon: 'school' },
  { label: 'Khóa', keys: ['DAOTAO_KHOADAOTAO_TEN'], icon: 'event-note' },
  { label: 'Hệ', keys: ['DAOTAO_HEDAOTAO_TEN'], icon: 'category' },
];

/** Danh sách đề tài đã giao (GET LVLA_BV_KeHoach/LayDSBV_KH_NG_GiaoDeTai_Duyet). */
function lvDuyet(key: string, title: string, filter: ListFilter, tinhTrangKeys: string[]): ProcessEntity {
  return {
    ...RO,
    key,
    title,
    note: NOTE_DUYET,
    controller: 'LVLA_BV_KeHoach',
    listAction: 'LayDSBV_KH_NG_GiaoDeTai_Duyet',
    filters: [filter],
    listQuery: (userId, filters) => ({ strBV_KeHoach_Id: v(filters, 'keHoach'), strNguoiThucHien_Id: userId }),
    titleKeys: ['BV_KEHOACH_DETAI_TEN', 'QLSV_NGUOIHOC_MASO'],
    lines: [
      ...LV_SV_LINES,
      { label: 'Đề tài (TA)', keys: ['BV_KEHOACH_DETAI_TENTA'], icon: 'translate' },
      { label: 'Số QĐ', keys: ['QLSV_QUYETDINH_SOQD'], icon: 'description' },
      { label: 'Lý do điều chỉnh', keys: ['LYDODIEUCHINH'], icon: 'notes' },
      { label: 'Tình trạng', keys: tinhTrangKeys, icon: 'fact-check' },
    ],
  };
}

/** Người học theo kế hoạch (pkg_bv_kehoach.LayDSBV_Kehoach_NguoiHoc) — giaodetai / duyetdetai. */
function lvNguoiHoc(key: string, title: string, note: string): ProcessEntity {
  return {
    ...RO,
    key,
    title,
    note,
    controller: 'TN_LVLA_BV_KeHoach_MH',
    listMh: {
      action: 'TN_LVLA_BV_KeHoach_MH/DSA4BRIDFx4KJCkuICIpHg8mNC4oCS4i',
      func: 'pkg_bv_kehoach.LayDSBV_Kehoach_NguoiHoc',
    },
    filters: [LV_KEHOACH_ALL],
    listQuery: (userId, filters) => ({
      strTuKhoa: '',
      strBV_KeHoach_Id: v(filters, 'keHoach'),
      strNguoiThucHien_Id: userId,
      pageIndex: 1,
      pageSize: 100000,
    }),
    titleKeys: ['QLSV_NGUOIHOC_MASO'],
    lines: [
      ...LV_SV_LINES.slice(1),
      { label: 'Học phần đăng ký', keys: ['BV_KEHOACH_DETAI_TEN'], icon: 'menu-book' },
      { label: 'Thông tin đề tài', keys: ['THONGTINDETAI'], icon: 'assignment' },
      { label: 'GVHD', keys: ['GVHD'], icon: 'supervisor-account' },
      { label: 'Đã có QĐ giao', keys: ['DACOQDGIAO'], icon: 'description' },
      { label: 'Đã có QĐ bảo vệ', keys: ['DACOQDBAOVE'], icon: 'gavel' },
    ],
  };
}

const LUAN_VAN: ProcessGroup[] = [
  {
    key: 'luanvan/giaodetai',
    title: 'Giao đề tài',
    subtitle: 'Người học và đề tài theo kế hoạch',
    icon: 'assignment',
    color: '#2563EB',
    entities: [lvNguoiHoc('giaodetai', 'Giao đề tài', 'Giao / sửa đề tài trên cổng cán bộ web.')],
  },
  {
    key: 'luanvan/duyetdetai',
    title: 'Duyệt đề tài',
    subtitle: 'Đề tài đã giao theo kế hoạch',
    icon: 'assignment-turned-in',
    color: '#0891B2',
    entities: [lvNguoiHoc('duyetdetai', 'Duyệt đề tài', NOTE_DUYET)],
  },
  {
    key: 'luanvan/gvhdxacnhan',
    title: 'GVHD xác nhận',
    subtitle: 'Đề tài hướng dẫn cần xác nhận',
    icon: 'how-to-reg',
    color: '#7C3AED',
    entities: [lvDuyet('gvhdxacnhan', 'GVHD xác nhận', LV_KEHOACH_ND, ['BV_XACNHAN_HD_TEN'])],
  },
  {
    key: 'luanvan/khoaphanbien',
    title: 'Khoa đề xuất phản biện',
    subtitle: 'Đề tài cần đề xuất phản biện',
    icon: 'rate-review',
    color: '#DB2777',
    entities: [lvDuyet('khoaphanbien', 'Khoa đề xuất phản biện', LV_KEHOACH_ND, ['BV_XACNHAN_HD_TEN'])],
  },
  {
    key: 'luanvan/duyetdexuat',
    title: 'Duyệt đề xuất phản biện',
    subtitle: 'Đề xuất phản biện theo kế hoạch',
    icon: 'fact-check',
    color: '#EA580C',
    entities: [lvDuyet('duyetdexuat', 'Duyệt đề xuất phản biện', LV_KEHOACH_ND, ['BV_XACNHAN_HD_TEN'])],
  },
  {
    key: 'luanvan/pbxacnhan',
    title: 'Phản biện xác nhận',
    subtitle: 'Đề tài phản biện cần xác nhận',
    icon: 'verified',
    color: '#16A34A',
    entities: [lvDuyet('pbxacnhan', 'Phản biện xác nhận', LV_KEHOACH_ND, ['BV_XACNHAN_HD_TEN'])],
  },
  {
    key: 'luanvan/dexuathoidong',
    title: 'Đề xuất hội đồng',
    subtitle: 'Đề tài cần đề xuất hội đồng bảo vệ',
    icon: 'groups',
    color: '#CA8A04',
    entities: [
      {
        ...lvDuyet('dexuathoidong', 'Đề xuất hội đồng', LV_KEHOACH_ALL, ['BV_XACNHAN_GIAODETAI_TEN']),
        note: 'Đề xuất hội đồng trên cổng cán bộ web.',
      },
    ],
  },
  {
    key: 'luanvan/duyethoidong',
    title: 'Duyệt hội đồng',
    subtitle: 'Hội đồng bảo vệ đã đề xuất',
    icon: 'gavel',
    color: '#9333EA',
    entities: [lvDuyet('duyethoidong', 'Duyệt hội đồng', LV_KEHOACH_ALL, ['BV_XACNHAN_GIAODETAI_TEN'])],
  },
];

// ───────────────────────── Lương ─────────────────────────

const NAM_NAY = new Date().getFullYear();
const NAM_OPTIONS = Array.from({ length: 11 }, (_, i) => {
  const y = String(NAM_NAY - i);
  return { id: y, ten: y };
});

const LUONG_NAM: ListFilter = { param: 'nam', label: 'Năm', source: { options: NAM_OPTIONS } };

const LUONG: ProcessGroup[] = [
  {
    key: 'luong/luongvathunhapkhac',
    title: 'Lương và thu nhập khác',
    subtitle: 'Khoản được nhận khác, kết quả lương',
    icon: 'account-balance-wallet',
    color: '#059669',
    entities: [
      {
        ...RO,
        key: 'duocnhankhac',
        title: 'Thu nhập khác',
        controller: 'NS_Luong_ThongTin_MH',
        listMh: {
          action: 'NS_Luong_ThongTin_MH/DSA4BRIPKSAvEjQeDTQuLyYeBTQuIg8pIC8P',
          func: 'pkg_luong_thongtin.LayDSNhanSu_Luong_DuocNhan',
        },
        filters: [LUONG_NAM],
        listQuery: (userId, filters) => ({
          strTuKhoa: '',
          strDaoTao_CoCauToChuc_Id: '',
          strNgayPhatSinh_TuNgay: '',
          strNgayPhatSinh_DenNgay: '',
          strNhanSu_HoSoCanBo_Id: userId,
          strNam: v(filters, 'nam'),
          dLaCanBoNgoaiTruong: '-1',
          strNguoiTao_Id: '',
          pageIndex: 1,
          pageSize: 1000000,
          strNguoiThucHien_Id: userId,
        }),
        titleKeys: ['LOAIKHOAN_TEN', 'MOTA'],
        lines: [
          { label: 'Số tiền', keys: ['SOTIEN'], icon: 'payments' },
          { label: 'Thuế TNCN', keys: ['THUETNCN'], icon: 'receipt' },
          { label: 'Ngày phát sinh', keys: ['NGAYPHATSINH'], icon: 'event' },
          { label: 'Chứng từ', keys: ['CHUNGTU'], icon: 'description' },
          { label: 'Mô tả', keys: ['MOTA'], icon: 'notes' },
          { label: 'Đơn vị', keys: ['DAOTAO_COCAUTOCHUC_TEN'], icon: 'apartment' },
        ],
      },
      {
        ...RO,
        key: 'ketqualuong',
        title: 'Kết quả lương',
        controller: 'L_KetQuaLuong',
        filters: [LUONG_NAM],
        listQuery: (userId, filters) => ({
          strDaoTao_CoCauToChuc_Id: '',
          strNhanSu_HoSoCanBo_Id: userId,
          dThang: '-1',
          dNam: v(filters, 'nam') || '-1',
          strNguoiThucHien_Id: userId,
        }),
        titleKeys: ['MOTA', 'CHUNGTU'],
        lines: [
          { label: 'Tháng', keys: ['THANG'], icon: 'calendar-today' },
          { label: 'Năm', keys: ['NAM'], icon: 'event' },
          { label: 'Số tiền', keys: ['SOTIEN'], icon: 'payments' },
          { label: 'Thuế TNCN', keys: ['THUETNCN'], icon: 'receipt' },
          { label: 'Ngày phát sinh', keys: ['NGAYPHATSINH'], icon: 'event-available' },
          { label: 'Chứng từ', keys: ['CHUNGTU'], icon: 'description' },
        ],
      },
    ],
  },
];

// ───────────────────────── Hồ sơ ─────────────────────────

const HO_SO: ProcessGroup[] = [
  {
    key: 'hoso/quyetdinh',
    title: 'Quyết định',
    subtitle: 'Quyết định có tên cán bộ',
    icon: 'gavel',
    color: '#B45309',
    entities: [
      {
        ...RO,
        key: 'quyetdinh',
        title: 'Quyết định',
        controller: 'NS_ThongTinQuyetDinh',
        filters: [{ param: 'loaiQd', label: 'Loại quyết định', source: { danhMuc: 'NS.QUDI' } }],
        listQuery: (userId, filters) => ({
          strNgayHieuLuc_Tu: '',
          strNgayHieuLuc_Den: '',
          strLoaiQuyetDinh_Id: v(filters, 'loaiQd'),
          strTuKhoa: '',
          iTrangThai: 1,
          pageIndex: 1,
          pageSize: 1000000,
          strThanhVien_Id: userId,
        }),
        titleKeys: ['THONGTINQUYETDINH', 'SOQUYETDINH'],
        periodKeys: [['NGAYHIEULUC'], ['NGAYHETHIEULUC']],
        lines: [
          { label: 'Số QĐ', keys: ['SOQUYETDINH'], icon: 'description' },
          { label: 'Ngày QĐ', keys: ['NGAYQUYETDINH'], icon: 'event' },
          { label: 'Loại', keys: ['LOAIQUYETDINH', 'LOAIQUYETDINH_TEN'], icon: 'category' },
          { label: 'Người ký', keys: ['NGUOIKYQUYETDINH'], icon: 'draw' },
          { label: 'Cán bộ nhập', keys: ['CANBONHAP_TENDAYDU'], icon: 'person' },
        ],
      },
    ],
  },
  {
    key: 'hoso/qtthongtin',
    title: 'Quá trình thông tin',
    subtitle: 'Biến động đơn vị, chức vụ, trình độ',
    icon: 'history',
    color: '#4F46E5',
    entities: [
      {
        ...RO,
        key: 'qtthongtin',
        title: 'Quá trình thông tin',
        note: NOTE_WEB,
        controller: 'NS_HoatDong_ThongTin',
        listQuery: (userId) => ({ strNhanSu_HoSoCanBo_Id: userId, strHoatDongNhanSu_Id: '' }),
        titleKeys: ['HOATDONGNHANSU_TEN', 'MOTA'],
        periodKeys: [['TUNGAY'], ['DENNGAY']],
        lines: [
          { label: 'Nội dung', keys: ['MOTA'], icon: 'notes' },
          { label: 'Đơn vị mới', keys: ['DONVI_CCTC_BIENDONG_TEN', 'DONVI_CCTC_BIENDONG'], icon: 'apartment' },
          { label: 'Chức vụ mới', keys: ['CHUCVU_BIENDONG_TEN', 'CHUCVU_BIENDONG'], icon: 'badge' },
          { label: 'Bằng cấp mới', keys: ['BANGCAP_BIENDONG_TEN', 'BANGCAP_BIENDONG'], icon: 'workspace-premium' },
          { label: 'Chức danh mới', keys: ['CHUCDANH_BIENDONG_TEN', 'CHUCDANH_BIENDONG'], icon: 'school' },
          { label: 'Số QĐ', keys: ['DSSOQUYETDINH'], icon: 'description' },
        ],
      },
    ],
  },
];

// ───────────────────────── Sự kiện ─────────────────────────

const SK_KEHOACH: ListFilter = {
  param: 'keHoach',
  label: 'Kế hoạch',
  source: {
    action: 'SV_SuKien/LayDSQLSV_SuKien_KeHoach',
    query: { strTuKhoa: '' },
    idKey: 'ID',
    labelKey: 'TENKEHOACH',
  },
  defaultFirst: true,
  required: true,
};

function skHoatDong(key: string, title: string): ProcessEntity {
  return {
    ...RO,
    key,
    title,
    note: NOTE_WEB,
    controller: 'SV_SuKien',
    listAction: 'LayDSQLSV_SuKien_HoatDong',
    filters: [SK_KEHOACH],
    listQuery: (userId, filters) => ({
      strTuKhoa: '',
      strQLSV_SuKien_KeHoach_Id: v(filters, 'keHoach'),
      strNguoiThucHien_Id: userId,
    }),
    titleKeys: ['TEN', 'MA'],
    lines: [
      { label: 'Mã', keys: ['MA'], icon: 'tag' },
      { label: 'Phân loại', keys: ['PHANLOAI_TEN'], icon: 'category' },
      { label: 'Trọng số', keys: ['TRONGSOTINHDIEM'], icon: 'star' },
    ],
  };
}

const SU_KIEN: ProcessGroup[] = [
  {
    key: 'sukien/kehoach',
    title: 'Kế hoạch sự kiện',
    subtitle: 'Danh sách kế hoạch sự kiện',
    icon: 'event-note',
    color: '#0D9488',
    entities: [
      {
        ...RO,
        key: 'kehoach',
        title: 'Kế hoạch sự kiện',
        note: NOTE_WEB,
        controller: 'SV_SuKien',
        listAction: 'LayDSQLSV_SuKien_KeHoach',
        listQuery: (userId) => ({ strTuKhoa: '', strNguoiThucHien_Id: userId }),
        titleKeys: ['TENKEHOACH'],
        periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
        lines: [
          { label: 'Hiệu lực', keys: ['HIEULUC'], icon: 'check-circle' },
          { label: 'Người tạo', keys: ['NGUOITAO_TEN'], icon: 'person' },
        ],
      },
    ],
  },
  {
    key: 'sukien/sukien',
    title: 'Sự kiện - hoạt động',
    subtitle: 'Hoạt động theo kế hoạch',
    icon: 'campaign',
    color: '#E11D48',
    entities: [skHoatDong('sukien', 'Sự kiện - hoạt động')],
  },
  {
    key: 'sukien/theodoi',
    title: 'Theo dõi sự kiện',
    subtitle: 'Hoạt động theo kế hoạch',
    icon: 'visibility',
    color: '#0284C7',
    entities: [skHoatDong('theodoi', 'Theo dõi sự kiện - hoạt động')],
  },
];

// ───────────────────────── Khảo sát ─────────────────────────

const KHAO_SAT: ProcessGroup[] = [
  {
    key: 'khaosat/kehoach',
    title: 'Kế hoạch khảo sát',
    subtitle: 'Kế hoạch và số phiếu',
    icon: 'poll',
    color: '#65A30D',
    entities: [
      {
        ...RO,
        key: 'kehoach',
        title: 'Kế hoạch khảo sát',
        note: NOTE_WEB,
        controller: 'TS_KS_ThongTin_MH',
        listMh: {
          action: 'TS_KS_ThongTin_MH/DSA4BRIKEh4KJAkuICIpCikgLhIgNQPP',
          func: 'khaosat_thongtin.LayDSKS_KeHoachKhaoSat',
        },
        listQuery: (userId) => ({ strTuKhoa: '', strNguoiThucHien_Id: userId, pageIndex: 1, pageSize: 100000 }),
        titleKeys: ['TENKEHOACH'],
        periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
        lines: [
          { label: 'Phiếu mẫu', keys: ['KS_PHIEUKHAOSAT_MAU_TEN'], icon: 'description' },
          { label: 'Năm học', keys: ['NAMHOC'], icon: 'event' },
          { label: 'Học kỳ', keys: ['HOCKY'], icon: 'event-note' },
          { label: 'Đợt', keys: ['DOTHOC'], icon: 'tag' },
          { label: 'Số phiếu gửi', keys: ['TONGSOPHIEUGUI'], icon: 'send' },
          { label: 'Đã thực hiện', keys: ['TONGSOPHIEUDATHUCHIEN'], icon: 'task-alt' },
          { label: 'Nội dung', keys: ['NOIDUNGKEHOACH'], icon: 'notes' },
        ],
      },
    ],
  },
  {
    key: 'khaosat/phieu',
    title: 'Phiếu khảo sát',
    subtitle: 'Phiếu mẫu khảo sát',
    icon: 'quiz',
    color: '#C2410C',
    entities: [
      {
        ...RO,
        key: 'phieu',
        title: 'Phiếu khảo sát',
        note: NOTE_WEB,
        controller: 'TS_KS_ThongTin_MH',
        listMh: {
          action: 'TS_KS_ThongTin_MH/DSA4BRIRKSgkNB4MIDQeDyY0LigFNC8m',
          func: 'khaosat_thongtin.LayDSPhieu_Mau_NguoiDung',
        },
        listQuery: (userId) => ({ strNguoiThucHien_Id: userId }),
        titleKeys: ['TENPHIEU', 'MAPHIEU'],
        lines: [
          { label: 'Mã phiếu', keys: ['MAPHIEU'], icon: 'tag' },
          { label: 'Loại phiếu', keys: ['LOAIPHIEU_TEN'], icon: 'category' },
          { label: 'Mô tả', keys: ['MOTA'], icon: 'notes' },
        ],
      },
    ],
  },
];

// ───────────────────────── Đánh giá người lao động ─────────────────────────

const DG_DIEM_LINES: DisplayLine[] = [
  { label: 'Tổng điểm', keys: ['TONGDIEM'], icon: 'star' },
  { label: 'Điểm viết sách', keys: ['DIEMVIETSACH'], icon: 'menu-book' },
  { label: 'Điểm đề tài', keys: ['DIEMDETAI'], icon: 'science' },
  { label: 'Điểm bài báo trong nước', keys: ['DIEMBAIBAOTRONGNUOC'], icon: 'article' },
  { label: 'Điểm bài báo quốc tế', keys: ['DIEMBAIBAOQUOCTE'], icon: 'public' },
  { label: 'Điểm văn bằng sáng chế', keys: ['DIEMVANBANGSANGCHE'], icon: 'lightbulb' },
  { label: 'Số giờ coi thi', keys: ['SOGIOCOITHI'], icon: 'schedule' },
  { label: 'Điểm coi thi', keys: ['DIEMCOITHI'], icon: 'grading' },
  { label: 'Điểm công đoàn', keys: ['DIEMCONGDOAN'], icon: 'groups' },
  { label: 'Điểm họp', keys: ['DIEMHOP'], icon: 'event' },
  { label: 'Thành tích đột xuất', keys: ['DIEMTHANHTICHDOTXUAT'], icon: 'emoji-events' },
  { label: 'Sáng kiến cải tiến', keys: ['TENSANGKIENCAITIEN'], icon: 'tips-and-updates' },
  { label: 'Số QĐ sáng kiến', keys: ['SOQUYETDINHSANGKIEN'], icon: 'description' },
];

function phieuDG(key: string, title: string, controller: string, extra: DisplayLine[]): ProcessEntity {
  return {
    ...RO,
    key,
    title,
    note: 'Nhập / sửa phiếu trên cổng cán bộ web.',
    controller,
    listAction: 'LayChiTiet',
    // Web cũ: strNhanSu_TDKT_KeHoach_Id rỗng — máy chủ tự lấy kế hoạch hiện hành
    listQuery: (userId) => ({ strNhanSu_HoSoCanBo_Id: userId, strNhanSu_TDKT_KeHoach_Id: '' }),
    titleKeys: ['XEPLOAI', 'TONGDIEM'],
    lines: [...extra, ...DG_DIEM_LINES],
  };
}

const DANH_GIA: ProcessGroup[] = [
  {
    key: 'dgplnguoilaodong/phieudanhgia',
    title: 'Phiếu đánh giá giảng viên',
    subtitle: 'Đánh giá, phân loại người lao động',
    icon: 'assessment',
    color: '#0F766E',
    entities: [
      phieuDG('phieudanhgia', 'Phiếu đánh giá', 'NS_TDKT_GiangVien', [
        { label: 'Số giờ chuẩn', keys: ['SOGIOCHUAN'], icon: 'schedule' },
        { label: 'Số giờ miễn giảm', keys: ['SOGIOMIENGIAM'], icon: 'remove-circle-outline' },
        { label: 'Giờ định mức GD-NCKH', keys: ['SOGIODINHMUCGIANGDAYNCKH'], icon: 'timer' },
        { label: 'Giờ giảng ĐH', keys: ['SOGIOGIANGDAYDAIHOC'], icon: 'school' },
        { label: 'Giờ giảng sau ĐH', keys: ['SOGIOGIANGDAYSAUDAIHOC'], icon: 'school' },
        { label: 'Giờ hướng dẫn sau ĐH', keys: ['SOGIOHUONGDANSAUDAIHOC'], icon: 'supervisor-account' },
      ]),
    ],
  },
  {
    key: 'dgplnguoilaodong/phieudanhgiacanbo',
    title: 'Phiếu đánh giá cán bộ',
    subtitle: 'Đánh giá, phân loại cán bộ',
    icon: 'grading',
    color: '#BE123C',
    entities: [
      phieuDG('phieudanhgiacanbo', 'Phiếu đánh giá cán bộ', 'NS_TDKT_CanBo', [
        { label: 'Chuyên môn TC1', keys: ['DIEMCHUYENMON_TC1'], icon: 'looks-one' },
        { label: 'Chuyên môn TC2', keys: ['DIEMCHUYENMON_TC2'], icon: 'looks-two' },
        { label: 'Chuyên môn TC3', keys: ['DIEMCHUYENMON_TC3'], icon: 'looks-3' },
        { label: 'Chuyên môn TC4', keys: ['DIEMCHUYENMON_TC4'], icon: 'looks-4' },
        { label: 'Chuyên môn TC5', keys: ['DIEMCHUYENMON_TC5'], icon: 'looks-5' },
        { label: 'Chuyên môn TC6', keys: ['DIEMCHUYENMON_TC6'], icon: 'looks-6' },
        { label: 'Chuyên môn TC7', keys: ['DIEMCHUYENMON_TC7'], icon: 'filter-7' },
      ]),
    ],
  },
];

// ───────────────────────── Hoạt động ─────────────────────────

const pad2 = (n: number) => String(n).padStart(2, '0');
/** dd/mm/yyyy của hôm nay lùi `soNgay` ngày (web cũ gửi ngày dạng dd/mm/yyyy). */
function ngayDmy(soNgay = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - soNgay);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

const HOAT_DONG: ProcessGroup[] = [
  {
    key: 'hoatdong/cthp',
    title: 'Chương trình học phần',
    subtitle: 'Chương trình đào tạo theo hệ',
    icon: 'library-books',
    color: '#1D4ED8',
    entities: [
      {
        ...RO,
        key: 'cthp',
        title: 'Chương trình đào tạo',
        controller: 'KHCT_ToChucChuongTrinh',
        filters: [
          {
            param: 'he',
            label: 'Hệ đào tạo',
            source: {
              action: 'KHCT_ThongTin_MH/DSA4BRIFIC4VIC4eCSQFIC4VIC4P',
              func: 'pkg_kehoach_thongtin.LayDSDaoTao_HeDaoTao',
              query: {
                strDAOTAO_HinhThucDaoTao_Id: '',
                strDaoTao_BacDaoTao_Id: '',
                strTuKhoa: '',
                pageIndex: 1,
                pageSize: 1000000,
              },
              idKey: 'ID',
              labelKey: 'TENHEDAOTAO',
            },
            defaultFirst: true,
            required: true,
          },
        ],
        listQuery: (userId, filters) => ({
          strTuKhoa: '',
          strDaoTao_KhoaDaoTao_Id: '',
          strDaoTao_N_CN_Id: '',
          strDaoTao_KhoaQuanLy_Id: '',
          strDaoTao_HeDaoTao_Id: v(filters, 'he'),
          strDaoTao_ToChucCT_Cha_Id: '',
          strNguoiThucHien_Id: userId,
          pageIndex: 1,
          pageSize: 240000,
        }),
        titleKeys: ['TENCHUONGTRINH', 'MACHUONGTRINH'],
        lines: [
          { label: 'Mã', keys: ['MACHUONGTRINH'], icon: 'tag' },
          { label: 'Khóa', keys: ['DAOTAO_KHOADAOTAO_TEN'], icon: 'event-note' },
          { label: 'Ngành', keys: ['DAOTAO_N_CN_TEN'], icon: 'school' },
          { label: 'Khoa quản lý', keys: ['DAOTAO_KHOAQUANLY_TEN'], icon: 'apartment' },
          { label: 'TC quy định', keys: ['TONGSOTINCHIQUYDINH'], icon: 'functions' },
          { label: 'TC theo khối', keys: ['TONGSOTINCHITHEOKHOIKT'], icon: 'view-module' },
          { label: 'Đang học', keys: ['SODANGHOC'], icon: 'person' },
          { label: 'Tổng SV', keys: ['TONGSOSV'], icon: 'groups' },
        ],
      },
    ],
  },
  {
    key: 'hoatdong/duyet1cua',
    title: 'Xử lý yêu cầu',
    subtitle: 'Yêu cầu một cửa của sinh viên',
    icon: 'support-agent',
    color: '#9D174D',
    entities: [
      {
        ...RO,
        key: 'duyet1cua',
        title: 'Yêu cầu một cửa',
        note: 'Xử lý / chuyển yêu cầu trên cổng cán bộ web.',
        controller: 'SV_DVMC_TiepNhan_XuLy_MH',
        listMh: {
          action: 'SV_DVMC_TiepNhan_XuLy_MH/DSA4BRIFFwwCHhgkNAIgNB4PKSAvHhk0DTgP',
          func: 'pkg_dvmc_tiepnhan_xuly.LayDSDVMC_YeuCau_Nhan_XuLy',
        },
        filters: [
          {
            param: 'khoang',
            label: 'Thời gian',
            source: {
              options: [
                { id: '0', ten: 'Hôm nay' },
                { id: '7', ten: '7 ngày qua' },
                { id: '30', ten: '30 ngày qua' },
                { id: '365', ten: '1 năm qua' },
              ],
            },
            defaultFirst: true,
            required: true,
          },
          {
            param: 'phanLoai',
            label: 'Tình trạng',
            source: {
              options: [
                { id: 'ChoXuLy', ten: 'Chờ xử lý' },
                { id: 'DaHoanThanh', ten: 'Đã hoàn thành' },
                { id: 'TraLai', ten: 'Trả lại' },
              ],
            },
          },
          {
            param: 'yeuCau',
            label: 'Loại yêu cầu',
            source: {
              action: 'SV_DVMC_TiepNhan_XuLy_MH/DSA4BRINLiAoGCQ0AiA0',
              func: 'pkg_dvmc_tiepnhan_xuly.LayDSLoaiYeuCau',
              idKey: 'ID',
              labelKey: 'TEN',
            },
          },
        ],
        listQuery: (userId, filters) => {
          const phanLoai = v(filters, 'phanLoai');
          return {
            strTuKhoa: '',
            // Web cũ: phân loại rỗng thì bỏ hẳn tham số (= toàn bộ)
            ...(phanLoai ? { strPhanLoai: phanLoai } : {}),
            strTuNgay: ngayDmy(Number(v(filters, 'khoang') || 0)),
            strDenNgay: ngayDmy(0),
            strYeuCau_Id: v(filters, 'yeuCau'),
            strNguoiThucHien_Id: userId,
          };
        },
        titleKeys: ['YEUCAU_TEN', 'MAYEUCAU'],
        lines: [
          { label: 'Mã yêu cầu', keys: ['MAYEUCAU'], icon: 'tag' },
          { label: 'Mã SV', keys: ['QLSV_NGUOIHOC_MASO'], icon: 'badge' },
          { label: 'Họ đệm', keys: ['QLSV_NGUOIHOC_HODEM'], icon: 'person' },
          { label: 'Tên', keys: ['QLSV_NGUOIHOC_TEN'], icon: 'person-outline' },
          { label: 'Thời gian đăng ký', keys: ['NGAYTAO_DD_MM_YYYY_HHMMSS'], icon: 'event' },
          { label: 'Kết quả xử lý', keys: ['TINHTRANGXULY_TEN'], icon: 'fact-check' },
          { label: 'Người xử lý', keys: ['NGUOIXULY_TENDAYDU'], icon: 'support-agent' },
          { label: 'Thời gian xử lý', keys: ['NGAYXULY_DD_MM_YYYY_HHMMSS'], icon: 'event-available' },
          { label: 'Phí', keys: ['PHI'], icon: 'payments' },
          { label: 'Ghi chú', keys: ['GHICHU'], icon: 'notes' },
          { label: 'Đánh giá', keys: ['DANHGIA_TEN'], icon: 'star' },
          { label: 'Ý kiến khác', keys: ['YKIENKHAC'], icon: 'comment' },
        ],
      },
    ],
  },
];

// ───────────────────────── Văn bản ─────────────────────────

const TIN_TUC: ProcessGroup[] = [
  {
    key: 'tintuc/vanban',
    title: 'Văn bản, quy định, biểu mẫu',
    subtitle: 'Văn bản ban hành',
    icon: 'folder-open',
    color: '#475569',
    entities: [
      {
        ...RO,
        key: 'vanban',
        title: 'Văn bản',
        controller: 'SV_ThongTin',
        listAction: 'LayDSTinTuc_VanBan',
        listQuery: (userId) => ({ strNguoiThucHien_Id: userId, strLoaiVanBan_Id: '' }),
        titleKeys: ['TENVANBAN'],
        lines: [
          { label: 'Số hiệu', keys: ['SOHIEU'], icon: 'tag' },
          { label: 'Ngày ban hành', keys: ['NGAYBANHANH'], icon: 'event' },
        ],
      },
    ],
  },
];

export const KHAC_GROUPS: ProcessGroup[] = [
  ...LUAN_VAN,
  ...LUONG,
  ...HO_SO,
  ...SU_KIEN,
  ...KHAO_SAT,
  ...DANH_GIA,
  ...HOAT_DONG,
  ...TIN_TUC,
];
