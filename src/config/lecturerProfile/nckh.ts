/**
 * Sản phẩm khoa học (sanphamkhoahoc/*) + phần còn lại của Quá trình công tác (quatrinhcongtac/*)
 * — port từ IUNEW-CanBo src/lib/sanpham-*.ts, hopdong.ts, monhoc-giangday.ts, giamtru-giacanh.ts,
 * dinuocngoai.ts, hoatdong-xahoi.ts, quatrinh-nhiemvuchienluoc.ts.
 *
 * Sản phẩm khoa học: lưu cần bảng thành viên (NCKH_ThanhVien), minh chứng (NCKH_Files), đề tài liên quan,
 * danh mục tạp chí… nên chỉ XEM trên app; thêm/sửa trên cổng cán bộ web.
 * Danh sách lọc theo thành viên = người đăng nhập, tham số giữ đúng như web (kể cả tham số rỗng).
 *
 * Không có nhóm cho sanphamkhoahoc/sangkien (web cũ trang rỗng) và quatrinhcongtac/huongnghiencuuchinh
 * (web cũ chưa hoàn thiện, JS chép từ Khám sức khỏe) — không có API để port.
 */
import type { DisplayLine, ListFilter, ProcessEntity, ProcessGroup } from './types';
import { f } from './types';

const NOTE_SP = 'Thêm / sửa trên cổng cán bộ web (cần bảng thành viên, minh chứng đính kèm).';

/** Năm đánh giá (kế hoạch tính điểm NCKH) — web để trống = tất cả. */
const NAM_DANH_GIA: ListFilter = {
  param: 'namDanhGia',
  label: 'Năm đánh giá',
  source: {
    action: 'NCKH_TinhDiem_KeHoach/LayDanhSach',
    query: { strTuKhoa: '', pageIndex: 1, pageSize: 1000 },
    idKey: 'ID',
    labelKey: ['MOTA', 'TEN'],
  },
};

const XAC_NHAN: DisplayLine[] = [
  { label: 'Xác nhận', keys: ['KETQUAXACNHAN_TEN'], icon: 'verified' },
  { label: 'Nội dung xác nhận', keys: ['KETQUAXACNHAN_NOIDUNG'], icon: 'comment' },
  { label: 'Lý do chưa hoàn thành', keys: ['HOANTHANHNHAPDULIEU_LYDO'], icon: 'error-outline' },
];

/** Khung chung cho mục chỉ xem. */
const ro = (e: Omit<ProcessEntity, 'readOnly' | 'base' | 'fields' | 'note'> & { note?: string }): ProcessEntity => ({
  readOnly: true,
  note: NOTE_SP,
  base: {},
  fields: [],
  ...e,
});

// ───────────────────────── Sản phẩm khoa học ─────────────────────────

const DE_TAI = ro({
  key: 'detai',
  title: 'Đề tài',
  controller: 'NCKH_DeTai',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    iTinhTrang: -1,
    iTrangThai: -1,
    strCanBoNhapDeTai_Id: '',
    strThanhVien_Id: uid,
    strTuKhoaText: '',
    dTuKhoaNumber: -1,
    strNCKH_DeCuong_Id: '',
    strCapQuanLy_Id: '',
    strLinhVucNghienCuu_Id: '',
    strNguonKinhPhi_Id: '',
    strThietKeNghienCuu_Id: '',
    strNCKH_ThanhVien_Id: uid,
    strDonVi_Id_CuaThanhVien_Id: '',
    strLoaiChucDanh_Id: '',
    strLoaiHocVi_Id: '',
    strTinhTrang_Id: '',
    strPhanLoaiDeTai_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['TENDETAITIENGVIET', 'TENDETAITIENGANH', 'MADETAI'],
  periodKeys: [['THOIGIANBATDAU'], ['THOIGIANKETTHUC']],
  lines: [
    { label: 'Mã đề tài', keys: ['MADETAI'], icon: 'tag' },
    { label: 'Tên tiếng Anh', keys: ['TENDETAITIENGANH'], icon: 'translate' },
    { label: 'Cấp quản lý', keys: ['CAPQUANLY_TEN'], icon: 'account-balance' },
    { label: 'Phân loại', keys: ['PHANLOAIDETAI_TEN', 'PHANLOAIDETAI_KHAC'], icon: 'category' },
    { label: 'Lĩnh vực', keys: ['LINHVUCNGHIENCUU_TEN'], icon: 'science' },
    { label: 'Đơn vị chủ trì', keys: ['DONVITOCHUCCODETAI'], icon: 'apartment' },
    { label: 'Đơn vị thực hiện', keys: ['DONVITHUCHIENDETAI'], icon: 'business' },
    { label: 'Số tác giả', keys: ['SOTACGIA_N', 'SOTACGIA'], icon: 'groups' },
    { label: 'Thành viên', keys: ['DSTHANHVIEN_VAITRO'], icon: 'people' },
    ...XAC_NHAN,
  ],
});

const DE_TAI_SV = ro({
  key: 'detaisinhvien',
  title: 'Đề tài sinh viên',
  controller: 'NCKH_SP_QuanLyDeTaiSinhVien',
  note: 'Thêm / sửa trên cổng cán bộ web (cần chọn sinh viên thực hiện, minh chứng đính kèm).',
  listQuery: (uid) => ({
    strTuKhoa: '',
    strXepLoai_Id: '',
    strNguoiThucHien_Id: '',
    strTinhTrangXacNhan_Id: '',
    strThanhVien_Id: uid,
    pageIndex: 1,
    pageSize: 1000000,
  }),
  titleKeys: ['TENDETAI'],
  lines: [
    { label: 'Năm thực hiện', keys: ['NAMTHUCHIEN'], icon: 'event' },
    { label: 'Năm nghiệm thu', keys: ['NAMNGHIEMTHU'], icon: 'event-available' },
    { label: 'Điểm nghiệm thu', keys: ['DIEMNGHIEMTHU'], icon: 'grade' },
    { label: 'Xếp loại', keys: ['XEPLOAI_TEN'], icon: 'military-tech' },
    { label: 'QĐ phê duyệt', keys: ['QUYETDINHPHEDUYET'], icon: 'description' },
    { label: 'QĐ nghiệm thu', keys: ['QUYETDINHNGHIEMTHU'], icon: 'description' },
    { label: 'Mô tả', keys: ['MOTA'], icon: 'notes' },
    ...XAC_NHAN,
  ],
});

const GIAI_THUONG = ro({
  key: 'giaithuong',
  title: 'Giải thưởng',
  controller: 'NCKH_GiaiThuong',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    strTuKhoa: '',
    iTrangThai: 1,
    strCanBoNhap_Id: '',
    strNCKH_QuanLyDeTai_Id: '',
    strnckh_detai_thanhvien_id: uid,
    strVaiTro_Id: '',
    strDonViCuaThanhVien_Id: '',
    strLoaiHocVi_Id: '',
    strLoaiChucDanh_Id: '',
    strCapKhenThuong_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 1000000,
  }),
  titleKeys: ['NOIDUNGGIAITHUONG'],
  lines: [
    { label: 'Cấp khen thưởng', keys: ['CAPKHENTHUONG_TEN'], icon: 'military-tech' },
    { label: 'Hình thức', keys: ['HINHTHUC'], icon: 'emoji-events' },
    { label: 'Số quyết định', keys: ['SOQUYETDINH'], icon: 'description' },
    { label: 'Năm tặng thưởng', keys: ['NAMTANGTHUONG'], icon: 'event' },
    { label: 'Tháng', keys: ['THANGTANGTHUONG'], icon: 'calendar-today' },
    { label: 'Số người tham gia', keys: ['SONGUOITHAMGIAVAOCONGTRINH_N'], icon: 'groups' },
    ...XAC_NHAN,
  ],
});

/** Giảng dạy / Hướng dẫn sau đại học — cùng NCKH_SP_HuongDan_GiangDay, web lọc phân loại (NCKH.VTHDGD) theo mã GIANGDAY / HUONGDAN. */
const PHAN_LOAI_HDGD: ListFilter = {
  param: 'phanLoai',
  label: 'Phân loại',
  source: { danhMuc: 'NCKH.VTHDGD' },
  required: true,
};

const hdgdQuery = (uid: string, fv: Record<string, string>) => ({
  strTuKhoa: '',
  strThanhVien_Id: uid,
  strPhanLoai_Id: fv.phanLoai || '',
  pageIndex: 1,
  pageSize: 1000000,
});

const GIANG_DAY_SDH = ro({
  key: 'giangdaysaudaihoc',
  title: 'Giảng dạy sau đại học',
  controller: 'NCKH_SP_HuongDan_GiangDay',
  note: 'Thêm / sửa trên cổng cán bộ web (cần bảng giảng viên, minh chứng).',
  filters: [{ ...PHAN_LOAI_HDGD, defaultMa: 'GIANGDAY', hidden: true }],
  listQuery: hdgdQuery,
  titleKeys: ['TENDETAI_GIANGDAY'],
  periodKeys: [['THOIGIANBATDAU'], ['THOIGIANKETTHUC']],
  lines: [
    { label: 'Lớp / nội dung', keys: ['MOTA'], icon: 'class' },
    { label: 'Năm nghiệm thu', keys: ['NAMNGHIEMTHU'], icon: 'event-available' },
    ...XAC_NHAN,
  ],
});

const HUONG_DAN_SDH = ro({
  key: 'huongdansaudaihoc',
  title: 'Hướng dẫn sau đại học',
  controller: 'NCKH_SP_HuongDan_GiangDay',
  note: 'Thêm / sửa trên cổng cán bộ web (cần bảng giảng viên, học viên, minh chứng).',
  filters: [{ ...PHAN_LOAI_HDGD, defaultMa: 'HUONGDAN', hidden: true }],
  listQuery: hdgdQuery,
  titleKeys: ['TENDETAI_GIANGDAY'],
  periodKeys: [['THOIGIANBATDAU'], ['THOIGIANKETTHUC']],
  lines: [
    { label: 'Học viên', keys: ['MOTA'], icon: 'person' },
    { label: 'Năm nghiệm thu', keys: ['NAMNGHIEMTHU'], icon: 'event-available' },
    ...XAC_NHAN,
  ],
});

const HOI_DONG_XCD = ro({
  key: 'hoidongxetchucdanh',
  title: 'Hội đồng xét chức danh',
  controller: 'NCKH_HoiDongXetChucDanh',
  note: 'Các lần xét chức danh của bạn (chỉ xem).',
  listQuery: (uid) => ({
    strChucDanhDeXuat_Id: '',
    strDoiTuongDeXuat_Id: uid,
    strKetQuaHoiDongCoSo_Id: '',
    strKetQuaHoiDongNghanh_Id: '',
    strKetQuaHoiDongNhaNuoc_Id: '',
    strTuKhoa: '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['CHUCDANHDEXUAT_TEN', 'DOITUONGDEXUAT_TEN'],
  lines: [
    { label: 'Đối tượng', keys: ['DOITUONGDEXUAT_TEN'], icon: 'person' },
    { label: 'Chuyên ngành', keys: ['CHUYENNGANH_TEN'], icon: 'menu-book' },
    { label: 'HĐ cơ sở', keys: ['KETQUAHOIDONGCOSO_TEN'], icon: 'how-to-vote' },
    { label: 'HĐ ngành', keys: ['KETQUAHOIDONGNGANH_TEN'], icon: 'how-to-vote' },
    { label: 'HĐ nhà nước', keys: ['KETQUAHOIDONGNHANUOC_TEN'], icon: 'how-to-vote' },
    { label: 'Người nhập', keys: ['NGUOITHUCHIEN_TENDAYDU'], icon: 'edit' },
    ...XAC_NHAN,
  ],
});

const hnhtEntity = (key: string, title: string): ProcessEntity =>
  ro({
    key,
    title,
    controller: 'NCKH_HoiNghiHoiThao',
    filters: [NAM_DANH_GIA],
    listQuery: (uid, fv) => ({
      strTuKhoa: '',
      dTrangThai: 1,
      strCanBoNhap_Id: '',
      strThuocLinhVucNao_Id: '',
      strNCKH_QuanLyDeTai_Id: '',
      strPhamViHoiNghiHoiThao_Id: '',
      strNCKH_DeTai_ThanhVien_Id: uid,
      strVaitro_Id: '',
      strDonViCuaThanhVien_Id: '',
      strLoaiHocVi_Id: '',
      strLoaiChucDanh_Id: '',
      strTinhTrangXacNhan_Id: '',
      strDonViToChuc_Id: '',
      strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
      strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
      pageIndex: 1,
      pageSize: 500,
    }),
    titleKeys: ['TENBAOCAO', 'TENHOINGHIHOITHAO'],
    lines: [
      { label: 'Hội nghị / hội thảo', keys: ['TENHOINGHIHOITHAO'], icon: 'groups' },
      { label: 'Mã sản phẩm', keys: ['MASANPHAM'], icon: 'tag' },
      { label: 'Đơn vị tổ chức', keys: ['DONVITOCHUC_KHAC'], icon: 'apartment' },
      { label: 'Địa điểm', keys: ['DIADIEM'], icon: 'place' },
      { label: 'Thời gian tổ chức', keys: ['THOIGIANTOCHUC'], icon: 'event' },
      { label: 'Lĩnh vực', keys: ['THUOCLINHVUCNAO_TEN'], icon: 'science' },
      { label: 'Năm báo cáo', keys: ['NAMBAOCAO', 'NAMHOANTHANH'], icon: 'event-available' },
      { label: 'Đại biểu quốc tế', keys: ['SODAIBIEUQUOCTE'], icon: 'public' },
      { label: 'Đại biểu trong nước', keys: ['SODAIBIEUTRONGNUOC'], icon: 'flag' },
      ...XAC_NHAN,
    ],
  });

const KY_YEU = ro({
  key: 'kyyeuhoinghi',
  title: 'Kỷ yếu hội nghị',
  controller: 'NCKH_KyYeu',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strTuKhoa: '',
    iTrangThai: 1,
    strCanBoNhap_Id: '',
    strThuocLinhVucNao_Id: '',
    strNCKH_QuanLyDeTai_Id: '',
    strLoaiKyYeu_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNCKH_DeTai_ThanhVien_Id: uid,
    strVaitro_Id: '',
    strDonViCuaThanhVien_Id: '',
    strLoaiHocVi_Id: '',
    strLoaiChucDanh_Id: '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['TENBAIBAO'],
  lines: [
    { label: 'Kỷ yếu', keys: ['TENTAPCHI'], icon: 'menu-book' },
    { label: 'Mã sản phẩm', keys: ['MASANPHAM'], icon: 'tag' },
    { label: 'ISBN', keys: ['CHISO_ISBN'], icon: 'qr-code' },
    { label: 'Lĩnh vực', keys: ['THUOCLINHVUCNAO'], icon: 'science' },
    { label: 'Năm công bố', keys: ['NAMCONGBO'], icon: 'event' },
    { label: 'Tập / số / trang', keys: ['TAPCUATAPCHI', 'SOTAPCHI', 'TRANGTAPCHI'], icon: 'bookmark' },
    { label: 'Số tác giả', keys: ['SOTACGIA_N'], icon: 'groups' },
    ...XAC_NHAN,
  ],
});

const TAP_CHI_QG = ro({
  key: 'tapchiquocgia',
  title: 'Bài báo tạp chí trong nước',
  controller: 'NCKH_TapChiQuocGia',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strTuKhoa: '',
    iTrangThai: 1,
    strCanBoNhap_Id: '',
    strThuocLinhVucNao_Id: '',
    strNCKH_QuanLyDeTai_Id: '',
    strPhanLoaiTapChi_Id: '',
    strNCKH_DeTai_ThanhVien_Id: uid,
    strVaitro_Id: '',
    strDonViCuaThanhVien_Id: '',
    strLoaiHocVi_Id: '',
    strLoaiChucDanh_Id: '',
    strNCKH_SP_DMTapChiQG_Id: '',
    strLoaiBao_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['TENBAIBAO'],
  lines: [
    { label: 'Tạp chí', keys: ['TENTAPCHI'], icon: 'article' },
    { label: 'Mã sản phẩm', keys: ['MASANPHAM'], icon: 'tag' },
    { label: 'ISSN', keys: ['CHISO_ISSN'], icon: 'qr-code' },
    { label: 'Điểm', keys: ['DIEM_ISSN'], icon: 'grade' },
    { label: 'Lĩnh vực', keys: ['THUOCLINHVUCNAO'], icon: 'science' },
    { label: 'Năm công bố', keys: ['NAMCONGBO'], icon: 'event' },
    { label: 'Tháng công bố', keys: ['THANGCONGBO'], icon: 'calendar-today' },
    { label: 'Tập / số / trang', keys: ['TAPCUATAPCHI', 'SOTAPCHI', 'TRANGTAPCHI'], icon: 'bookmark' },
    { label: 'Số tác giả', keys: ['SOTACGIA_N'], icon: 'groups' },
    { label: 'Thành viên', keys: ['DSTHANHVIEN_VAITRO'], icon: 'people' },
    ...XAC_NHAN,
  ],
});

const TAP_CHI_QT = ro({
  key: 'tapchiquocte',
  title: 'Bài báo tạp chí quốc tế',
  controller: 'NCKH_TapChiQuocTe',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strTuKhoa: '',
    dTrangThai: 1,
    strCanBoNhap_Id: '',
    strNCKH_DeTai_ThanhVien_Id: uid,
    strThuocLinhVucNao_Id: '',
    strNCKH_QuanLyDeTai_Id: '',
    strPhanLoaiTapChi_Id: '',
    strLoaiChucDanh_Id: '',
    strLoaiHocVi_Id: '',
    strDonViCuaThanhVien_Id: '',
    strNCKH_SP_DMTapChiQT_Id: '',
    strVaitro_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['TENBAIBAO'],
  lines: [
    { label: 'Tạp chí', keys: ['TENTAPCHI'], icon: 'public' },
    { label: 'Mã sản phẩm', keys: ['MASANPHAM'], icon: 'tag' },
    { label: 'ISSN', keys: ['CHISO_ISSN'], icon: 'qr-code' },
    { label: 'DOI', keys: ['DOI'], icon: 'link' },
    { label: 'Hệ số IF', keys: ['HESOIF_N'], icon: 'trending-up' },
    { label: 'Lĩnh vực', keys: ['THUOCLINHVUCNAO'], icon: 'science' },
    { label: 'Năm công bố', keys: ['NAMCONGBO'], icon: 'event' },
    { label: 'Tháng công bố', keys: ['THANGCONGBO'], icon: 'calendar-today' },
    { label: 'Tập / số / trang', keys: ['TAPCUATAPCHI', 'SOTAPCHI', 'TRANGTAPCHI'], icon: 'bookmark' },
    { label: 'Số tác giả', keys: ['SOTACGIA_N'], icon: 'groups' },
    { label: 'Thành viên', keys: ['DSTHANHVIEN_VAITRO'], icon: 'people' },
    ...XAC_NHAN,
  ],
});

const SACH = ro({
  key: 'thongtinsach',
  title: 'Sách',
  controller: 'NCKH_Sach',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strTuKhoa: '',
    iTrangThai: 1,
    strCanBoNhap_Id: '',
    strThuocLinhVucNao_Id: '',
    strNCKH_QuanLyDeTai_Id: '',
    strPhanLoaiSach_Id: '',
    strnckh_detai_thanhvien_id: uid,
    strVaiTro_Id: '',
    strLoaiHocVi_Id: '',
    strLoaiChucDanh_Id: '',
    strTinhTrangXacNhan_Id: '',
    strDonViCuaThanhVien_Id: '',
    strLanXuatBan_Id: '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 500,
  }),
  titleKeys: ['TENSACH'],
  lines: [
    { label: 'Loại sách', keys: ['PHANLOAISACH_TEN', 'PHANLOAISACH'], icon: 'category' },
    { label: 'Nhà xuất bản', keys: ['NHAXUATBAN'], icon: 'business' },
    { label: 'ISBN', keys: ['CHISO_ISBN'], icon: 'qr-code' },
    { label: 'Năm xuất bản', keys: ['NAMXUATBAN'], icon: 'event' },
    { label: 'Tháng xuất bản', keys: ['THANGXUATBAN'], icon: 'calendar-today' },
    { label: 'Lĩnh vực', keys: ['THUOCLINHVUCNAO_TEN', 'THUOCLINHVUCNAO'], icon: 'science' },
    { label: 'Số trang tham gia viết', keys: ['SOTRANGTHAMGIAVIET_N'], icon: 'edit-note' },
    { label: 'Tổng số trang', keys: ['SOTRANGSACH_N'], icon: 'auto-stories' },
    { label: 'Số tác giả', keys: ['SOTACGIA_N'], icon: 'groups' },
    { label: 'Thành viên', keys: ['DSTHANHVIEN_VAITRO'], icon: 'people' },
    ...XAC_NHAN,
  ],
});

const VAN_BANG = ro({
  key: 'vanbangsangche',
  title: 'Văn bằng sáng chế',
  controller: 'NCKH_VanBangSangChe',
  filters: [NAM_DANH_GIA],
  listQuery: (uid, fv) => ({
    strTuKhoa: '',
    iTrangThai: 1,
    strNCKH_QuanLyDeTai_Id: '',
    strNCKH_DETAI_THANHVIEN_Id: uid,
    strCanboNhap_Id: '',
    strVaitro_Id: '',
    strTinhTrangXacNhan_Id: '',
    strNhanSu_TDKT_KeHoach_Id: fv.namDanhGia || '',
    strNCKH_TinhDiem_KeHoach_Id: fv.namDanhGia || '',
    pageIndex: 1,
    pageSize: 1000000,
  }),
  titleKeys: ['TENVANBANG'],
  lines: [
    { label: 'Mã sản phẩm', keys: ['MASANPHAM'], icon: 'tag' },
    { label: 'Đơn vị cấp', keys: ['DONVICAP'], icon: 'account-balance' },
    { label: 'Nơi cấp', keys: ['NOICAP'], icon: 'place' },
    { label: 'Số quyết định', keys: ['NHANSU_TTQUYETDINH_SOQD'], icon: 'description' },
    { label: 'Ngày quyết định', keys: ['NHANSU_TTQUYETDINH_NGAYQD'], icon: 'event' },
    { label: 'Năm cấp', keys: ['NAMCAPVANBANG'], icon: 'event-available' },
    { label: 'Nội dung', keys: ['NOIDUNGVANBANG'], icon: 'notes' },
    ...XAC_NHAN,
  ],
});

// ───────────────────────── Quá trình công tác (các trang lẻ) ─────────────────────────

const HOP_DONG: ProcessEntity = {
  key: 'hopdong',
  title: 'Hợp đồng lao động',
  controller: 'NS_ThongTinHopDong',
  readOnly: true,
  note: 'Chỉ xem (web cũng chỉ xem).',
  listQuery: (uid) => ({ strNhanSu_HoSoCanBo_Id: uid, strTuKhoa: '', strNguoiThucHien_Id: '' }),
  base: {},
  fields: [],
  titleKeys: ['DIEU1_LOAIHOPDONG_TEN', 'SOHOPDONG'],
  periodKeys: [['NGAYHIEULUCHOPDONG'], ['NGAYHETHIEULUCHOPDONG']],
  lines: [
    { label: 'Số hợp đồng', keys: ['SOHOPDONG'], icon: 'description' },
    { label: 'Đơn vị tuyển dụng', keys: ['DONVITUYENDUNG_TEN'], icon: 'apartment' },
    { label: 'Công việc', keys: ['CONGVIECDAMNHAN'], icon: 'work' },
    { label: 'Ngày đóng BHXH', keys: ['NGAYDONGBHXH'], icon: 'health-and-safety' },
  ],
};

const MON_HOC: ProcessEntity = {
  key: 'monhoc',
  title: 'Môn học đã giảng dạy',
  controller: 'NS_QT_MonHoc',
  base: {},
  fields: [
    f('tenMon', 'Tên môn học', 'text', 'strTenMon', 'TENMON', { required: true }),
    f('maMon', 'Mã môn học', 'text', 'strMaMon', 'MAMON', { required: true, half: true }),
    f('soTC', 'Số tín chỉ / số tiết', 'text', 'dSoTC', 'SOTC', { half: true }),
    f('bacDaoTao', 'Bậc đào tạo', 'select', 'strBacDaoTao_Id', 'BACDAOTAO_ID', { danhMuc: 'KHCT.BACDAOTAO' }),
    f('donVi', 'Đơn vị giảng dạy', 'select', 'strDonViGiangDay_Id', 'DONVIGIANGDAY_ID', { danhMuc: 'COCAU' }),
    f('donViKhac', 'Đơn vị khác', 'text', 'strDonViGiangDay_Khac', 'DONVIGIANGDAY_KHAC'),
    f('namBatDau', 'Năm bắt đầu giảng dạy', 'year', 'strThoiGianBatDau', 'THOIGIANBATDAU', { half: true, placeholder: 'VD: 2020' }),
    f('ngonNgu', 'Ngôn ngữ giảng dạy', 'select', 'strNgonNgu_Id', 'NGONNGU_ID', { danhMuc: 'NS.DMNN', half: true }),
  ],
  titleKeys: ['TENMON'],
  lines: [
    { label: 'Mã môn', keys: ['MAMON'], icon: 'tag' },
    { label: 'Bậc học', keys: ['BACDAOTAO_TEN'], icon: 'school' },
    { label: 'Số TC / tiết', keys: ['SOTC'], icon: 'calculate' },
    { label: 'Đơn vị giảng dạy', keys: ['DONVIGIANGDAY_TEN', 'DONVIGIANGDAY_KHAC'], icon: 'apartment' },
    { label: 'Năm bắt đầu', keys: ['THOIGIANBATDAU'], icon: 'event' },
  ],
};

const GIAM_TRU: ProcessEntity = {
  key: 'giamtru',
  title: 'Người phụ thuộc (giảm trừ gia cảnh)',
  controller: 'L_GiamTruGiaCanh',
  readOnly: true,
  note: 'Thêm trên cổng cán bộ web (cần chọn quốc gia / tỉnh / huyện / xã nơi đăng ký khai sinh).',
  listMh: {
    action: 'NS_Luong_ThongTin_MH/DSA4BRIPKSAvEjQeDTQuLyYeBiggLBUzNAYC',
    func: 'pkg_luong_thongtin.LayDSNhanSu_Luong_GiamTruGC',
  },
  listQuery: (uid) => ({
    strNhanSu_HoSoCanBo_Id: uid,
    strNguoiTao_Id: '',
    strTuKhoa: '',
    pageIndex: 1,
    pageSize: 10000,
  }),
  base: {},
  fields: [],
  titleKeys: ['HOTEN'],
  periodKeys: [['TUNAM'], ['DENNAM']],
  lines: [
    { label: 'Quan hệ', keys: ['QUANHE_TEN'], icon: 'family-restroom' },
    { label: 'Năm sinh', keys: ['NAMSINH'], icon: 'cake' },
    { label: 'MST người phụ thuộc', keys: ['MASOTHUENGUOIPHUTHUOC'], icon: 'receipt-long' },
    { label: 'CCCD / CMND / hộ chiếu', keys: ['THECANCUOC', 'CMTND', 'HOCHIEU'], icon: 'badge' },
    { label: 'Quốc tịch', keys: ['QUOCTICH_TEN'], icon: 'public' },
    { label: 'Giấy khai sinh số', keys: ['GIAYKHAISINH_SO'], icon: 'description' },
    { label: 'Nơi đăng ký khai sinh', keys: ['GIAYKHAISINH_TINHTHANH_TEN', 'GIAYKHAISINH_QUOCGIA_TEN'], icon: 'place' },
    { label: 'Từ tháng', keys: ['TUTHANG'], icon: 'event' },
    { label: 'Đến tháng', keys: ['DENTHANG'], icon: 'event-busy' },
  ],
};

const DI_NUOC_NGOAI: ProcessEntity = {
  key: 'dinuocngoai',
  title: 'Đi nước ngoài',
  controller: 'NS_QT_CongTacNuocNgoai',
  note: 'Quyết định kèm theo cập nhật trên cổng cán bộ web.',
  base: { strThongTinDinhKem: '', iTrangThai: 1, iThuTu: '' },
  fields: [
    f('tuNam', 'Từ năm', 'year', 'strTuNam', 'TUNAM', { required: true, half: true, placeholder: 'VD: 2020' }),
    f('denNam', 'Đến năm', 'year', 'strDenNam', 'DENNAM', { half: true, placeholder: 'VD: 2021' }),
    f('tenNuoc', 'Đi nước', 'text', 'strTenNuoc', 'TENNUOC'),
    f('mucDich', 'Mục đích', 'multiline', 'strMucDich', 'MUCDICH'),
    f('toChuc', 'Tên tổ chức / cá nhân mời', 'text', 'strTenToChucSangLamViec', 'TENTOCHUCSANGLAMVIEC'),
    f('ketQua', 'Sản phẩm / kết quả đạt được', 'multiline', 'strKetQuaDatDuoc', 'KETQUADATDUOC'),
  ],
  titleKeys: ['TENNUOC', 'MUCDICH'],
  periodKeys: [['TUNAM'], ['DENNAM']],
  lines: [
    { label: 'Mục đích', keys: ['MUCDICH'], icon: 'flag' },
    { label: 'Tổ chức / cá nhân mời', keys: ['TENTOCHUCSANGLAMVIEC'], icon: 'handshake' },
    { label: 'Kết quả', keys: ['KETQUADATDUOC'], icon: 'emoji-events' },
  ],
};

const HOAT_DONG_XH: ProcessEntity = {
  key: 'hoatdongxahoi',
  title: 'Hiệp hội, tổ chức khoa học',
  controller: 'NS_QT_HoatDongXaHoi',
  base: {},
  fields: [
    f('thamGia', 'Hiệp hội, tổ chức khoa học', 'multiline', 'strThongTinThamGia', 'THONGTINTHAMGIA', { required: true }),
    f('vaiTro', 'Vai trò', 'text', 'strVaiTro_Khac', 'VAITRO_KHAC', { required: true }),
    f('namBatDau', 'Năm bắt đầu', 'year', 'strThoiGianBatDau', 'THOIGIANBATDAU', { required: true, placeholder: 'VD: 2020' }),
  ],
  titleKeys: ['THONGTINTHAMGIA'],
  lines: [
    { label: 'Vai trò', keys: ['VAITRO_KHAC'], icon: 'badge' },
    { label: 'Năm bắt đầu', keys: ['THOIGIANBATDAU'], icon: 'event' },
  ],
};

const NHIEM_VU_CL: ProcessEntity = {
  key: 'nhiemvuchienluoc',
  title: 'Nhiệm vụ chiến lược',
  controller: 'NS_QT_NhiemVuChienLuoc',
  base: {},
  fields: [
    f('nhiemVu', 'Nhiệm vụ', 'select', 'strNhiemVu_Id', 'NHIEMVU_ID', { danhMuc: 'NS.NHIEMVUCHIENLUOC', required: true }),
    f('thamGia', 'Thông tin tham gia', 'multiline', 'strThongTinThamGia', 'THONGTINTHAMGIA'),
    f('namBatDau', 'Năm bắt đầu', 'year', 'strThoiGianBatDau', 'THOIGIANBATDAU', { placeholder: 'VD: 2020' }),
  ],
  titleKeys: ['NHIEMVU_TEN'],
  lines: [
    { label: 'Thông tin tham gia', keys: ['THONGTINTHAMGIA'], icon: 'notes' },
    { label: 'Năm bắt đầu', keys: ['THOIGIANBATDAU'], icon: 'event' },
  ],
};

// ───────────────────────── Nhóm ─────────────────────────

const sp = (
  page: string,
  title: string,
  subtitle: string,
  icon: ProcessGroup['icon'],
  color: string,
  entity: ProcessEntity,
): ProcessGroup => ({ key: `sanphamkhoahoc/${page}`, title, subtitle, icon, color, entities: [entity] });

const qt = (
  page: string,
  title: string,
  subtitle: string,
  icon: ProcessGroup['icon'],
  color: string,
  entity: ProcessEntity,
): ProcessGroup => ({ key: `quatrinhcongtac/${page}`, title, subtitle, icon, color, entities: [entity] });

export const NCKH_GROUPS: ProcessGroup[] = [
  sp('detai', 'Đề tài khoa học', 'Đề tài bạn là thành viên', 'science', '#2563EB', DE_TAI),
  sp('detaisinhvien', 'Đề tài sinh viên', 'Đề tài NCKH sinh viên bạn tham gia', 'school', '#0891B2', DE_TAI_SV),
  sp('giaithuong', 'Giải thưởng', 'Giải thưởng khoa học', 'emoji-events', '#D97706', GIAI_THUONG),
  sp('giangdaysaudaihoc', 'Giảng dạy sau đại học', 'Học phần giảng dạy sau đại học', 'co-present', '#7C3AED', GIANG_DAY_SDH),
  sp('hoidongxetchucdanh', 'Hội đồng xét chức danh', 'Kết quả xét chức danh', 'how-to-vote', '#BE185D', HOI_DONG_XCD),
  sp('hoinghihoithao', 'Hội nghị / Hội thảo', 'Báo cáo tại hội nghị, hội thảo', 'groups', '#059669', hnhtEntity('hoinghihoithao', 'Hội nghị / Hội thảo')),
  sp('hoithaoquocte', 'Hội thảo quốc tế', 'Báo cáo tại hội thảo quốc tế', 'public', '#0D9488', hnhtEntity('hoithaoquocte', 'Hội thảo quốc tế')),
  sp('huongdansaudaihoc', 'Hướng dẫn sau đại học', 'Hướng dẫn học viên cao học, NCS', 'supervisor-account', '#9333EA', HUONG_DAN_SDH),
  sp('kyyeuhoinghi', 'Kỷ yếu hội nghị', 'Bài đăng kỷ yếu hội nghị', 'library-books', '#EA580C', KY_YEU),
  sp('tapchiquocgia', 'Tạp chí trong nước', 'Bài báo tạp chí quốc gia', 'article', '#4F46E5', TAP_CHI_QG),
  sp('tapchiquocte', 'Tạp chí quốc tế', 'Bài báo tạp chí quốc tế', 'language', '#0284C7', TAP_CHI_QT),
  sp('thongtinsach', 'Sách', 'Sách, giáo trình đã xuất bản', 'menu-book', '#B45309', SACH),
  sp('vanbangsangche', 'Văn bằng sáng chế', 'Bằng sáng chế, giải pháp hữu ích', 'lightbulb', '#CA8A04', VAN_BANG),
  qt('cachinhthuchopdong', 'Hợp đồng lao động', 'Các hình thức hợp đồng', 'assignment', '#475569', HOP_DONG),
  qt('cacmonhocdagiangday', 'Môn học đã giảng dạy', 'Các môn học đã giảng dạy', 'class', '#16A34A', MON_HOC),
  qt('danhsachgiamtrugiacanh', 'Giảm trừ gia cảnh', 'Người phụ thuộc đăng ký giảm trừ', 'family-restroom', '#DB2777', GIAM_TRU),
  qt('dinuocngoai', 'Đi nước ngoài', 'Quá trình công tác nước ngoài', 'flight', '#0EA5E9', DI_NUOC_NGOAI),
  qt('hoatdongxahoi_giangday', 'Hoạt động xã hội', 'Hiệp hội, tổ chức khoa học tham gia', 'volunteer-activism', '#E11D48', HOAT_DONG_XH),
  qt('nhiemvuchienluoc', 'Nhiệm vụ chiến lược', 'Nhiệm vụ chiến lược tham gia', 'flag', '#7C2D12', NHIEM_VU_CL),
];
