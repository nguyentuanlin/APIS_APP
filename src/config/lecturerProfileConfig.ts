/**
 * Cấu hình các mục "Hồ sơ – Quá trình" của cổng cán bộ (port từ IUNEW-CanBo src/lib/quatrinh-*.ts,
 * quanhe-giadinh.ts, khenthuong-kyluat.ts, danhhieu-hocham.ts, nghi-thaisan.ts).
 *
 * Mỗi NHÓM (group) ứng với một trang web cũ (vd /modules/quatrinhcongtac/html/quatrinhcongtac.html),
 * gồm một hoặc nhiều MỤC (entity) — mỗi mục là một bảng NS_QT_* có LayDanhSach / ThemMoi / CapNhat / Xoa.
 *
 * Tham số gửi lên giữ ĐÚNG như web (kể cả các tham số rỗng), để procedure Oracle không đổi.
 */
import type { ComponentProps } from 'react';
import type { MaterialIcons } from '@expo/vector-icons';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

export type FieldType = 'text' | 'multiline' | 'date' | 'year' | 'number' | 'select';

export interface ProcessField {
  key: string;
  label: string;
  type: FieldType;
  /** Tham số API nhận giá trị của ô (một ô có thể đổ vào nhiều tham số như web). */
  params: string[];
  /** Cột của dòng danh sách dùng để điền sẵn khi sửa (lấy cột đầu tiên có giá trị). */
  rowKeys: string[];
  required?: boolean;
  /** Mã bảng danh mục (CMS_DanhMucThuocTinh) hoặc 'COCAU' = cơ cấu tổ chức. */
  danhMuc?: string;
  placeholder?: string;
  /** Ô chiếm nửa hàng (đặt 2 ô cạnh nhau). */
  half?: boolean;
}

export interface DisplayLine {
  label: string;
  keys: string[];
  icon?: IconName;
}

export interface ProcessEntity {
  key: string;
  title: string;
  /** Tên controller NS_QT_* — action = `${controller}/LayDanhSach` … */
  controller: string;
  /** Mã bảng cho pkg_nhansu_quatrinh.ThietLapQuaTrinhCuoiCung sau khi thêm mới (nếu web có gọi). */
  maBangCuoiCung?: string;
  /** Tham số cố định gửi kèm khi lưu. */
  base: Record<string, string | number>;
  fields: ProcessField[];
  /** Cột làm tiêu đề thẻ (cột đầu có giá trị). */
  titleKeys: string[];
  /** Khoảng thời gian hiển thị ở góc thẻ: [từ, đến]. */
  periodKeys?: [string[], string[]];
  lines: DisplayLine[];
}

export interface ProcessGroup {
  key: string;
  title: string;
  subtitle: string;
  icon: IconName;
  color: string;
  entities: ProcessEntity[];
}

const QD_EMPTY = { strThongTinDinhKem: '' };

const f = (
  key: string,
  label: string,
  type: FieldType,
  params: string | string[],
  rowKeys: string | string[],
  extra: Partial<ProcessField> = {},
): ProcessField => ({
  key,
  label,
  type,
  params: Array.isArray(params) ? params : [params],
  rowKeys: Array.isArray(rowKeys) ? rowKeys : [rowKeys],
  ...extra,
});

const SOQD = ['SOQUYETDINH', 'NHANSU_TTQUYETDINH_SOQD'];
const NGAYQD = ['NGAYQUYETDINH', 'NGAYKYQUYETDINH', 'NHANSU_TTQUYETDINH_NGAYQD'];

// ───────────────────────── Quá trình công tác ─────────────────────────
const CONG_TAC: ProcessEntity = {
  key: 'congtac',
  title: 'Quá trình công tác',
  controller: 'NS_QT_TieuSuBanThan_TruocTD',
  maBangCuoiCung: 'NHANSU_QT_TSTT',
  base: { iTrangThai: 1, iThuTu: 1 },
  fields: [
    f('tuNgay', 'Từ ngày', 'date', 'strTuNgay', 'TUNGAY', { required: true, half: true }),
    f('denNgay', 'Đến ngày', 'date', 'strDenNgay', 'DENNGAY', { half: true }),
    f('donVi', 'Đơn vị công tác', 'select', 'strDonViCongTac_Id', 'DONVICONGTAC_ID', { danhMuc: 'COCAU' }),
    f('chucVu', 'Chức vụ', 'select', 'strChucVu_Id', 'CHUCVU_ID', { danhMuc: 'NS.DMCV' }),
    f('chucDanh', 'Chức danh nghề nghiệp', 'select', 'strChucDanhNgheNghiep_Id', 'CHUCDANHNGHENGHIEP_ID', { danhMuc: 'NS.CDNN' }),
    f('loaiGV', 'Loại giảng viên', 'select', 'strLoaiGiangVien_Id', 'LOAIGIANGVIEN_ID', { danhMuc: 'NS.LGV0' }),
    f('moTa', 'Mô tả công việc', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['DONVICONGTAC_TEN', 'MOTA'],
  periodKeys: [['TUNGAY'], ['DENNGAY']],
  lines: [
    { label: 'Chức vụ', keys: ['CHUCVU_TEN'], icon: 'badge' },
    { label: 'Chức danh', keys: ['CHUCDANHNGHENGHIEP_TEN'], icon: 'workspace-premium' },
    { label: 'Loại GV', keys: ['LOAIGIANGVIEN_TEN'], icon: 'school' },
    { label: 'Mô tả', keys: ['MOTA'], icon: 'notes' },
  ],
};

// ───────────────────────── Quá trình đào tạo (6 mục) ─────────────────────────
const DAO_TAO: ProcessEntity = {
  key: 'daotao',
  title: 'Đào tạo',
  controller: 'NS_QT_DaoTao',
  maBangCuoiCung: 'NHANSU_QT_DATO',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: '', strNhanSu_ThongTinQD_Id: '' },
  fields: [
    f('noiDaoTao', 'Nơi đào tạo', 'text', 'strNoiDaoTao', 'NOIDAOTAO', { required: true }),
    f('nganh', 'Ngành đào tạo', 'text', 'strNganhDaoTao', 'NGANHDAOTAO', { required: true }),
    f('tuNgay', 'Ngày bắt đầu', 'date', 'strNgayBatDau', 'NGAYBATDAU', { half: true }),
    f('denNgay', 'Ngày kết thúc', 'date', 'strNgayKetThuc', 'NGAYKETTHUC', { half: true }),
    f('hinhThuc', 'Hình thức đào tạo', 'select', 'strHinhThucDaoTao_Id', 'HINHTHUCDAOTAO_ID', { danhMuc: 'QLCB.HTDT' }),
    f('bangCap', 'Văn bằng / chứng chỉ', 'select', 'strBangCapChungChi_Id', 'BANGCAPCHUNGCHI_ID', { danhMuc: 'NS.DMHV' }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
    f('bvCoSo', 'Ngày bảo vệ cơ sở', 'date', 'strNgayBaoVeCoSo', 'NGAYBAOVECOSO', { half: true }),
    f('bvChinhThuc', 'Ngày bảo vệ chính thức', 'date', 'strNgayBaoVeChinhThuc', 'NGAYBAOVECHINHTHUC', { half: true }),
  ],
  titleKeys: ['NGANHDAOTAO', 'NOIDAOTAO'],
  periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
  lines: [
    { label: 'Nơi đào tạo', keys: ['NOIDAOTAO'], icon: 'apartment' },
    { label: 'Văn bằng', keys: ['BANGCAPCHUNGCHI_TEN'], icon: 'workspace-premium' },
    { label: 'Số QĐ', keys: SOQD, icon: 'description' },
  ],
};

const BOI_DUONG: ProcessEntity = {
  key: 'boiduong',
  title: 'Bồi dưỡng',
  controller: 'NS_QT_BoiDuong',
  maBangCuoiCung: 'NHANSU_QT_BODU',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: '', strNhanSu_ThongTinQD_Id: '', strBangCapChungChi_Id: '' },
  fields: [
    f('noiDung', 'Nội dung bồi dưỡng', 'multiline', 'strNoiDungBoiDuong', 'NOIDUNGBOIDUONG', { required: true }),
    f('diaDiem', 'Địa điểm', 'text', 'strDiaDiemBoiDuong', 'DIADIEMBOIDUONG', { required: true }),
    f('tuNgay', 'Ngày bắt đầu', 'date', 'strNgayBatDau', 'NGAYBATDAU', { half: true }),
    f('denNgay', 'Ngày kết thúc', 'date', 'strNgayKetThuc', 'NGAYKETTHUC', { half: true }),
    f('hinhThuc', 'Hình thức', 'select', 'strHinhThucDaoTao_Id', 'HINHTHUCDAOTAO_ID', { danhMuc: 'QLCB.HTDT' }),
    f('hinhThucKhac', 'Hình thức khác', 'text', 'strHinhThucDaoTao_Khac', 'HINHTHUCDAOTAO_KHAC'),
    f('ketQua', 'Kết quả đạt được', 'text', 'strKetQuaDatDuoc', 'KETQUADATDUOC'),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
  ],
  titleKeys: ['NOIDUNGBOIDUONG'],
  periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
  lines: [
    { label: 'Địa điểm', keys: ['DIADIEMBOIDUONG'], icon: 'place' },
    { label: 'Kết quả', keys: ['KETQUADATDUOC'], icon: 'emoji-events' },
  ],
};

const HOC_VI: ProcessEntity = {
  key: 'hocvi',
  title: 'Học vị',
  controller: 'NS_QT_HocVi',
  maBangCuoiCung: 'NHANSU_QT_HOCVI',
  base: { iTrangThai: 1, iThuTu: '' },
  fields: [
    f('hocVi', 'Học vị', 'select', 'strHocVi_Id', 'HOCVI_ID', { danhMuc: 'NS.DMHV', required: true }),
    f('chuyenNganh', 'Chuyên ngành', 'select', 'strChuyenNganh_Id', 'CHUYENNGANH_ID', { danhMuc: 'QLCB.CNDT', required: true }),
    f('nam', 'Năm nhận', 'year', 'strNamNhanHocVi', 'NAMNHANHOCVI', { half: true }),
    f('noi', 'Nơi nhận', 'text', 'strNoiNhanHocVi', 'NOINHANHOCVI', { half: true }),
    f('moTa', 'Mô tả', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['HOCVI_TEN'],
  lines: [
    { label: 'Chuyên ngành', keys: ['CHUYENNGANH_TEN'], icon: 'menu-book' },
    { label: 'Năm nhận', keys: ['NAMNHANHOCVI'], icon: 'event' },
    { label: 'Nơi nhận', keys: ['NOINHANHOCVI'], icon: 'place' },
  ],
};

const LY_LUAN: ProcessEntity = {
  key: 'lyluan',
  title: 'Lý luận chính trị',
  controller: 'NS_QT_TrinhDoLyLuan',
  maBangCuoiCung: 'NHANSU_QT_TDLL',
  base: { iTrangThai: 1, iThuTu: 1 },
  fields: [
    f('trinhDo', 'Trình độ', 'select', 'strTrinhDoLyLuan_Id', 'TRINHDOLYLUAN_ID', { danhMuc: 'NS.TDCT', required: true }),
    f('nam', 'Năm công nhận', 'year', 'strNamCongNhan', 'NAMCONGNHAN'),
    f('moTa', 'Mô tả', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['TRINHDOLYLUAN_TEN'],
  lines: [{ label: 'Năm công nhận', keys: ['NAMCONGNHAN'], icon: 'event' }],
};

const TIN_HOC: ProcessEntity = {
  key: 'tinhoc',
  title: 'Tin học',
  controller: 'NS_QT_TrinhDoTinHoc',
  maBangCuoiCung: 'NHANSU_QT_TDTH',
  base: { iTrangThai: 1, iThuTu: '' },
  fields: [
    f('trinhDo', 'Trình độ', 'select', 'strTrinhDoTinHoc_Id', 'TRINHDOTINHOC_ID', { danhMuc: 'NS.TDTH', required: true }),
    f('khac', 'Trình độ khác', 'text', 'strTrinhDoTinHoc_Khac', 'TRINHDOTINHOC_KHAC'),
    f('thoiHan', 'Thời hạn', 'text', 'strMoTa', ['THOIHAN', 'MOTA']),
  ],
  titleKeys: ['TRINHDOTINHOC_TEN', 'TRINHDOTINHOC_KHAC'],
  lines: [{ label: 'Thời hạn', keys: ['THOIHAN', 'MOTA'], icon: 'schedule' }],
};

const NGOAI_NGU: ProcessEntity = {
  key: 'ngoaingu',
  title: 'Ngoại ngữ',
  controller: 'NS_QT_TrinhDoNgoaiNgu',
  maBangCuoiCung: 'NHANSU_QT_TDNN',
  base: { iTrangThai: 1, iThuTu: '' },
  fields: [
    f('ngonNgu', 'Ngôn ngữ', 'select', 'strNgonNgu_Id', 'NGONNGU_ID', { danhMuc: 'NS.DMNN', required: true, half: true }),
    f('trinhDo', 'Trình độ', 'select', 'strTrinhDoNgoaiNgu_Id', 'TRINHDONGOAINGU_ID', { danhMuc: 'NS.TDNN', required: true, half: true }),
    f('diem', 'Điểm tổng', 'number', 'strDiemSo', 'DIEMSO', { half: true }),
    f('nghe', 'Nghe', 'number', 'strDiem_KyNangNghe', 'DIEM_KYNANGNGHE', { half: true }),
    f('noi', 'Nói', 'number', 'strDiem_KyNangNoi', 'DIEM_KYNANGNOI', { half: true }),
    f('doc', 'Đọc', 'number', 'strDiem_KyNangDoc', 'DIEM_KYNANGDOC', { half: true }),
    f('viet', 'Viết', 'number', 'strDiem_KyNangViet', 'DIEM_KYNANGVIET', { half: true }),
    f('moTa', 'Mô tả', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['NGONNGU_TEN'],
  lines: [
    { label: 'Trình độ', keys: ['TRINHDONGOAINGU_TEN'], icon: 'translate' },
    { label: 'Điểm', keys: ['DIEMSO'], icon: 'grade' },
  ],
};

// ───────────────────────── Chức vụ ─────────────────────────
const CHUC_VU: ProcessEntity = {
  key: 'chucvu',
  title: 'Quá trình chức vụ',
  controller: 'NS_QT_ChucVu',
  maBangCuoiCung: 'NHANSU_QT_CHUVU',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: 0, strNhanSu_ThongTinQD_Id: '', strChucVu_Cu_Id: '', strDaoTao_CoCauToChuc_Cu_Id: '' },
  fields: [
    f('chucVu', 'Chức vụ', 'select', 'strChucVu_Id', 'CHUCVU_ID', { danhMuc: 'NS.DMCV', required: true }),
    f('donVi', 'Đơn vị', 'select', 'strDaoTao_CoCauToChuc_Id', 'DAOTAO_COCAUTOCHUC_ID', { danhMuc: 'COCAU' }),
    f('loaiQD', 'Loại quyết định', 'select', 'strLoaiQuyetDinh_Id', 'LOAIQUYETDINH_ID', { danhMuc: 'NS.QUDI' }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
    f('batDau', 'Ngày bắt đầu', 'date', ['strNgayHieuLuc', 'strNgayBatDauApDung'], ['NGAYBATDAUAPDUNG', 'NGAYHIEULUC', 'NHANSU_TTQUYETDINH_NGAYHL'], { half: true }),
    f('ketThuc', 'Kết thúc nhiệm kỳ', 'date', 'strNgayKetThucNhiemKy', 'NGAYKETTHUCNHIEMKY', { half: true }),
    f('heSo', 'Hệ số phụ cấp', 'number', 'dHeSo', 'HESO'),
    f('ghiChu', 'Ghi chú', 'multiline', 'strGhiChu', 'GHICHU'),
  ],
  titleKeys: ['CHUCVU_TEN'],
  periodKeys: [['NGAYBATDAUAPDUNG', 'NGAYHIEULUC'], ['NGAYKETTHUCNHIEMKY']],
  lines: [
    { label: 'Đơn vị', keys: ['DAOTAO_COCAUTOCHUC_TEN'], icon: 'apartment' },
    { label: 'Số QĐ', keys: SOQD, icon: 'description' },
    { label: 'Hệ số', keys: ['HESO'], icon: 'calculate' },
  ],
};

// ───────────────────────── Sức khỏe ─────────────────────────
const SUC_KHOE: ProcessEntity = {
  key: 'suckhoe',
  title: 'Khám sức khỏe',
  controller: 'NS_QT_KhamSucKhoe',
  maBangCuoiCung: 'NHANSU_QT_KHAMSK',
  base: { iTrangThai: 1, iThuTu: '', strNhomMau_Id: '' },
  fields: [
    f('ngay', 'Ngày kiểm tra', 'date', 'strNgayKiemTra', 'NGAYKIEMTRA', { required: true }),
    f('diaChi', 'Nơi khám', 'text', 'strDiaChi', 'DIACHI'),
    f('chieuCao', 'Chiều cao (cm)', 'number', 'strChieuCao', 'CHIEUCAO', { half: true }),
    f('canNang', 'Cân nặng (kg)', 'number', 'strCanNang', 'CANNANG', { half: true }),
    f('nhomMau', 'Nhóm máu', 'text', 'strNhomMau_Khac', 'NHOMMAU_KHAC'),
    f('moTa', 'Tình trạng sức khỏe', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['MOTA', 'DIACHI'],
  periodKeys: [['NGAYKIEMTRA'], []],
  lines: [
    { label: 'Nơi khám', keys: ['DIACHI'], icon: 'local-hospital' },
    { label: 'Chiều cao', keys: ['CHIEUCAO'], icon: 'height' },
    { label: 'Cân nặng', keys: ['CANNANG'], icon: 'monitor-weight' },
    { label: 'Nhóm máu', keys: ['NHOMMAU_KHAC'], icon: 'bloodtype' },
  ],
};

// ───────────────────────── Quan hệ gia đình (3 mục) ─────────────────────────
const QH_BASE = {
  iTrangThai: 1,
  iThuTu: '',
  strNgaySinh: '',
  strThangSinh: '',
  strChucDanh: '',
  strChucVu: '',
  strHocTap: '',
  strCongViecHienTai_Id: '',
  strThanhVienCacToChucCT_XH: '',
};

const QH_FIELDS = (diaChiParam: 'strNoiO' | 'strQueQuan'): ProcessField[] => [
  f('quanHe', 'Quan hệ', 'select', 'strNhanSu_QuanHe_Id', ['NHANSU_QUANHE_ID', 'QUANHE_ID'], { danhMuc: 'NS.QHGD', required: true }),
  f('hoDem', 'Họ đệm', 'text', 'strHoDem', 'HODEM', { half: true, required: true }),
  f('ten', 'Tên', 'text', 'strTen', ['TEN', 'TEN1'], { half: true, required: true }),
  f('namSinh', 'Năm sinh', 'year', 'strNamSinh', 'NAMSINH', { half: true }),
  f('ngheNghiep', 'Nghề nghiệp', 'text', 'strNgheNghiep', 'NGHENGHIEP', { half: true }),
  f('donVi', 'Đơn vị công tác', 'text', 'strDonViCongTac', 'DONVICONGTAC'),
  f('quocGia', 'Quốc gia', 'select', 'strQuocGia_Id', 'QUOCGIA_ID', { danhMuc: 'CHUN.CHLU' }),
  f('noiO', 'Địa chỉ', 'text', diaChiParam, diaChiParam === 'strNoiO' ? ['NOIO'] : ['QUEQUAN', 'NOIO']),
  f('moTa', 'Ghi chú', 'multiline', 'strMoTa', 'MOTA'),
];

const QH_LINES: DisplayLine[] = [
  { label: 'Năm sinh', keys: ['NAMSINH'], icon: 'cake' },
  { label: 'Nghề nghiệp', keys: ['NGHENGHIEP'], icon: 'work' },
  { label: 'Đơn vị', keys: ['DONVICONGTAC'], icon: 'apartment' },
  { label: 'Địa chỉ', keys: ['NOIO', 'QUEQUAN'], icon: 'home' },
];

const THAN_TOC: ProcessEntity = {
  key: 'thantoc',
  title: 'Bản thân',
  controller: 'NS_QT_QuanHeThanToc',
  base: { ...QH_BASE, strQueQuan: '' },
  fields: QH_FIELDS('strNoiO'),
  titleKeys: ['HOVATEN', 'TEN'],
  lines: [{ label: 'Quan hệ', keys: ['QUANHE_TEN'], icon: 'family-restroom' }, ...QH_LINES],
};

const VO_CHONG: ProcessEntity = {
  key: 'vochong',
  title: 'Bên vợ / chồng',
  controller: 'NS_QT_QuanHeVoChong',
  base: { ...QH_BASE, strNoiO: '' },
  fields: QH_FIELDS('strQueQuan'),
  titleKeys: ['HOVATEN', 'TEN'],
  lines: [{ label: 'Quan hệ', keys: ['QUANHE_TEN'], icon: 'family-restroom' }, ...QH_LINES],
};

const NUOC_NGOAI: ProcessEntity = {
  key: 'tnnn',
  title: 'Thân nhân ở nước ngoài',
  controller: 'NS_QT_ThanNhanNuocNgoai',
  base: { iTrangThai: 1, iThuTu: '', strCongViecHienTai_Id: '' },
  fields: [
    f('quanHe', 'Quan hệ', 'select', 'strQuanHe_Id', ['QUANHE_ID', 'NHANSU_QUANHE_ID'], { danhMuc: 'NS.QHGD', required: true }),
    f('hoTen', 'Họ và tên', 'text', 'strHoVaTen', 'HOVATEN', { required: true }),
    f('namSinh', 'Năm sinh', 'year', 'strNamSinh', 'NAMSINH', { half: true }),
    f('ngheNghiep', 'Nghề nghiệp', 'text', 'strNgheNghiep', 'NGHENGHIEP', { half: true }),
    f('nuoc', 'Nước định cư', 'text', 'strNuocDinhCu', 'NUOCDINHCU', { half: true }),
    f('namDinhCu', 'Năm định cư', 'year', 'strNamDinhCu', 'NAMDINHCU', { half: true }),
    f('quocTich', 'Quốc tịch', 'text', 'strQuocTich', 'QUOCTICH'),
    f('moTa', 'Ghi chú', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['HOVATEN'],
  lines: [
    { label: 'Quan hệ', keys: ['QUANHE_TEN'], icon: 'family-restroom' },
    { label: 'Nước định cư', keys: ['NUOCDINHCU'], icon: 'public' },
    { label: 'Quốc tịch', keys: ['QUOCTICH'], icon: 'flag' },
  ],
};

// ───────────────────────── Khen thưởng / kỷ luật ─────────────────────────
const KHEN_THUONG: ProcessEntity = {
  key: 'khenthuong',
  title: 'Khen thưởng',
  controller: 'NS_QT_KhenThuong',
  maBangCuoiCung: 'NHANSU_QT_KHTT',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: '', strNguoiKyQuyetDinh: '', strThongTinQuyetDinh: '', strNhanSu_ThongTinQD_Id: '' },
  fields: [
    f('hinhThuc', 'Hình thức khen thưởng', 'select', 'strHinhThucKhenThuong_Id', 'HINHTHUCKHENTHUONG_ID', { danhMuc: 'NS.HINHTHUCKHENTHUONG', required: true }),
    f('hinhThucKhac', 'Hình thức khác', 'text', 'strHinhThucKhenThuong', 'HINHTHUCKHENTHUONG'),
    f('cap', 'Cấp khen thưởng', 'select', 'strCapKhenThuong_Id', 'CAPKHENTHUONG_ID', { danhMuc: 'NCKH.LKT' }),
    f('coQuan', 'Cơ quan khen thưởng', 'text', 'strCoQuanKhenThuong', 'COQUANKHENTHUONG'),
    f('thanhTich', 'Thành tích', 'multiline', 'strThanhTichKhenThuong_Khac', 'THANHTICHKHENTHUONG_KHAC'),
    f('loaiQD', 'Loại quyết định', 'select', 'strLoaiQuyetDinh_Id', 'LOAIQUYETDINH_ID', { danhMuc: 'NS.QUDI' }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
    f('hieuLuc', 'Ngày hiệu lực', 'date', 'strNgayHieuLuc', 'NHANSU_TTQUYETDINH_NGAYHL', { half: true }),
    f('apDung', 'Ngày áp dụng', 'date', 'strNgayApDung', 'NHANSU_TTQUYETDINH_NGAYAD', { half: true }),
  ],
  titleKeys: ['HINHTHUCKHENTHUONG_TEN', 'HINHTHUCKHENTHUONG'],
  periodKeys: [['NHANSU_TTQUYETDINH_NGAYQD'], []],
  lines: [
    { label: 'Cấp', keys: ['CAPKHENTHUONG_TEN'], icon: 'military-tech' },
    { label: 'Cơ quan', keys: ['COQUANKHENTHUONG'], icon: 'account-balance' },
    { label: 'Thành tích', keys: ['THANHTICHKHENTHUONG_KHAC'], icon: 'emoji-events' },
    { label: 'Số QĐ', keys: SOQD, icon: 'description' },
  ],
};

const KY_LUAT: ProcessEntity = {
  key: 'kyluat',
  title: 'Kỷ luật',
  controller: 'NS_QT_KyLuat',
  maBangCuoiCung: 'NHANSU_QT_KYLU',
  base: {
    ...QD_EMPTY,
    iTrangThai: 1,
    iThuTu: 0,
    strNguoiKyQuyetDinh: '',
    strNgayHieuLuc: '',
    strThongTinQuyetDinh: '',
    strLoaiQuyetDinh_Id: '',
    strNgayHetHieuLuc: '',
    strNamKyLuat: '',
    strNhanSu_ThongTinQD_Id: '',
  },
  fields: [
    f('hinhThuc', 'Hình thức kỷ luật', 'select', 'strHinhThucKyLuat_Id', 'HINHTHUCKYLUAT_ID', { danhMuc: 'NS.HINHTHUCKYLUAT', required: true }),
    f('hinhThucKhac', 'Hình thức khác', 'text', 'strHinhThucKyLuat', 'HINHTHUCKYLUAT'),
    f('coQuan', 'Cơ quan quyết định', 'text', 'strCoQuanKyLuat', 'COQUANKYLUAT'),
    f('lyDo', 'Lý do', 'multiline', 'strLyDo', 'LYDO'),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
  ],
  titleKeys: ['HINHTHUCKYLUAT_TEN', 'HINHTHUCKYLUAT'],
  periodKeys: [['NHANSU_TTQUYETDINH_NGAYQD'], []],
  lines: [
    { label: 'Cơ quan', keys: ['COQUANKYLUAT'], icon: 'account-balance' },
    { label: 'Lý do', keys: ['LYDO'], icon: 'report' },
    { label: 'Số QĐ', keys: SOQD, icon: 'description' },
  ],
};

// ───────────────────────── Học hàm / danh hiệu ─────────────────────────
const HOC_HAM: ProcessEntity = {
  key: 'hocham',
  title: 'Học hàm',
  controller: 'NS_QT_ChucDanh',
  maBangCuoiCung: 'NHANSU_QT_CHUCDANH',
  base: {
    iTrangThai: 1,
    iThuTu: '',
    strNhanSu_ThongTinQD_Id: '',
    strSoQuyetDinh: '',
    strNgayQuyetDinh: '',
    strQuyetDinhBoNhiem: '',
    strNguoiKyQuyetDinh: '',
    strNgayHieuLuc: '',
    strQuyetDinhCongNhanDatChuan: '',
    strLoaiQuyetDinh_Id: '',
    strNgayHetHieuLuc: '',
  },
  fields: [
    f('chucDanh', 'Học hàm', 'select', 'strChucDanh_Id', 'CHUCDANH_ID', { danhMuc: 'NS.LOCD', required: true }),
    f('chuyenNganh', 'Chuyên ngành', 'text', 'strChuyenNganh', 'CHUYENNGANH'),
    f('nam', 'Năm phong', 'year', 'strNamPhongChucDanh', 'NAMPHONGCHUCDANH', { half: true }),
    f('thoiHan', 'Thời hạn', 'text', 'strThoiHan', 'THOIHAN', { half: true }),
    f('noi', 'Nơi phong', 'text', ['strNoiPhongChucDanh', 'strThongTinQuyetDinh'], 'NOIPHONGCHUCDANH'),
    f('moTa', 'Mô tả', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['CHUCDANH_TEN'],
  lines: [
    { label: 'Chuyên ngành', keys: ['CHUYENNGANH'], icon: 'menu-book' },
    { label: 'Năm phong', keys: ['NAMPHONGCHUCDANH'], icon: 'event' },
    { label: 'Nơi phong', keys: ['NOIPHONGCHUCDANH'], icon: 'place' },
  ],
};

const DANH_HIEU: ProcessEntity = {
  key: 'danhhieu',
  title: 'Danh hiệu',
  controller: 'NS_QT_DanhHieu',
  maBangCuoiCung: 'NHANSU_QT_DANHHIEU',
  base: {
    iTrangThai: 1,
    iThuTu: '',
    strNhanSu_ThongTinQD_Id: '',
    strNguoiKyQuyetDinh: '',
    strNgayHieuLuc: '',
    strThongTinQuyetDinh: '',
    strLoaiQuyetDinh_Id: '',
    strNgayHetHieuLuc: '',
  },
  fields: [
    f('danhHieu', 'Danh hiệu', 'select', 'strDanhHieu_Id', 'DANHHIEU_ID', { danhMuc: 'NS.LODH', required: true }),
    f('nam', 'Năm phong', 'year', 'strNamPhong', 'NAMPHONG', { half: true }),
    f('noi', 'Nơi phong', 'text', 'strNoiPhong', 'NOIPHONG', { half: true }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true }),
    f('ngayQD', 'Ngày ký quyết định', 'date', 'strNgayQuyetDinh', NGAYQD, { half: true }),
    f('moTa', 'Mô tả', 'multiline', 'strMoTa', 'MOTA'),
  ],
  titleKeys: ['DANHHIEU_TEN'],
  lines: [
    { label: 'Năm phong', keys: ['NAMPHONG'], icon: 'event' },
    { label: 'Nơi phong', keys: ['NOIPHONG'], icon: 'place' },
    { label: 'Số QĐ', keys: SOQD, icon: 'description' },
  ],
};

// ───────────────────────── Nghỉ thai sản ─────────────────────────
const THAI_SAN: ProcessEntity = {
  key: 'thaisan',
  title: 'Nghỉ thai sản',
  controller: 'NS_QT_ThaiSan',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: 0, strNhanSu_ThongTinQD_Id: '' },
  fields: [
    f('loaiQD', 'Loại quyết định', 'select', 'strLoaiQuyetDinh_Id', 'LOAIQUYETDINH_ID', { danhMuc: 'NS.QUDI', required: true }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', SOQD, { half: true, required: true }),
    f('ngayQD', 'Ngày quyết định', 'date', ['strNgayQuyetDinh', 'strNgayKyQuyetDinh'], NGAYQD, { half: true, required: true }),
    f('batDau', 'Bắt đầu nghỉ', 'date', ['strNgayHieuLuc', 'strThoiGianBatDauNghi'], ['THOIGIANBATDAUNGHI', 'NHANSU_TTQUYETDINH_NGAYHL'], { half: true, required: true }),
    f('ketThuc', 'Kết thúc', 'date', 'strNgayKetThuc', ['NGAYKETTHUC', 'NHANSU_TTQUYETDINH_NGAYHHL'], { half: true }),
    f('apDung', 'Ngày áp dụng', 'date', 'strNgayApDung', 'NHANSU_TTQUYETDINH_NGAYAD'),
  ],
  titleKeys: ['SOQUYETDINH', 'NHANSU_TTQUYETDINH_SOQD'],
  periodKeys: [['THOIGIANBATDAUNGHI', 'NHANSU_TTQUYETDINH_NGAYHL'], ['NGAYKETTHUC', 'NHANSU_TTQUYETDINH_NGAYHHL']],
  lines: [{ label: 'Ngày QĐ', keys: NGAYQD, icon: 'event' }],
};

// ───────────────────────── Quá trình lương ─────────────────────────
const LUONG: ProcessEntity = {
  key: 'luong',
  title: 'Quá trình lương',
  controller: 'NS_QT_Luong',
  base: { ...QD_EMPTY, iTrangThai: 1, iThuTu: '' },
  fields: [
    f('nhomNgach', 'Nhóm ngạch', 'select', 'strNhomNgach_Id', 'NHOMNGACH_ID', { danhMuc: 'NS.NHNG' }),
    f('ngach', 'Ngạch', 'select', 'strNgach_Id', 'NGACH_ID', { danhMuc: 'NS.NGLU', required: true }),
    f('bac', 'Bậc', 'text', 'strBac', 'BAC', { half: true }),
    f('heSo', 'Hệ số lương', 'number', 'strHeSoLuong', 'HESOLUONG', { half: true }),
    f('phanTram', '% hưởng', 'number', 'strPhanTramHuong', 'PHANTRAMHUONG', { half: true }),
    f('ngayHuong', 'Ngày hưởng', 'date', 'strNgayHuong', 'NGAYHUONG', { half: true }),
    f('batDau', 'Bắt đầu hưởng', 'date', 'strNgayBatDauHuong', 'NGAYBATDAUHUONG', { half: true }),
    f('mocNang', 'Mốc nâng bậc lần sau', 'date', 'strMocNangBacLuongLanSau', 'MOCNANGBACLUONGLANSAU', { half: true }),
    f('xetTang', 'Ngày xét tăng lương dự kiến', 'date', 'strNgayXetTangLuongDuKien', 'NGAYXETTANGLUONGDUKIEN'),
    f('loaiQD', 'Loại quyết định', 'select', 'strLoaiQuyetDinh_Id', 'LOAIQUYETDINH_ID', { danhMuc: 'NS.QUDI' }),
    f('soQD', 'Số quyết định', 'text', 'strSoQuyetDinh', 'SOQUYETDINH', { half: true }),
    f('ngayQD', 'Ngày ký QĐ', 'date', 'strNgayKyQuyetDinh', 'NGAYKYQUYETDINH', { half: true }),
    f('lyDo', 'Lý do', 'multiline', 'strLyDo', 'LYDO'),
  ],
  titleKeys: ['NGACH_TEN', 'NGACH_MA'],
  periodKeys: [['NGAYHUONG', 'NGAYBATDAUHUONG'], []],
  lines: [
    { label: 'Bậc', keys: ['BAC'], icon: 'stairs' },
    { label: 'Hệ số', keys: ['HESOLUONG'], icon: 'calculate' },
    { label: '% hưởng', keys: ['PHANTRAMHUONG'], icon: 'percent' },
    { label: 'Nâng bậc lần sau', keys: ['MOCNANGBACLUONGLANSAU'], icon: 'trending-up' },
  ],
};

export const PROCESS_GROUPS: ProcessGroup[] = [
  { key: 'quatrinhcongtac', title: 'Quá trình công tác', subtitle: 'Các nơi, vị trí đã công tác', icon: 'work-history', color: '#2563EB', entities: [CONG_TAC] },
  { key: 'quatrinhdaotao', title: 'Đào tạo – Bồi dưỡng', subtitle: 'Văn bằng, học vị, ngoại ngữ, tin học', icon: 'school', color: '#7C3AED', entities: [DAO_TAO, BOI_DUONG, HOC_VI, LY_LUAN, TIN_HOC, NGOAI_NGU] },
  { key: 'quatrinhchucvu', title: 'Quá trình chức vụ', subtitle: 'Bổ nhiệm, nhiệm kỳ', icon: 'badge', color: '#0EA5E9', entities: [CHUC_VU] },
  { key: 'quatrinhluong', title: 'Quá trình lương', subtitle: 'Ngạch, bậc, hệ số lương', icon: 'payments', color: '#059669', entities: [LUONG] },
  { key: 'danhhieuhocham', title: 'Học hàm – Danh hiệu', subtitle: 'GS, PGS, NGND, NGƯT…', icon: 'workspace-premium', color: '#D97706', entities: [HOC_HAM, DANH_HIEU] },
  { key: 'khenthuongkyluat', title: 'Khen thưởng – Kỷ luật', subtitle: 'Quyết định khen thưởng, kỷ luật', icon: 'emoji-events', color: '#DC2626', entities: [KHEN_THUONG, KY_LUAT] },
  { key: 'quanhegiadinh', title: 'Quan hệ gia đình', subtitle: 'Bản thân, vợ/chồng, thân nhân', icon: 'family-restroom', color: '#DB2777', entities: [THAN_TOC, VO_CHONG, NUOC_NGOAI] },
  { key: 'quatrinhsuckhoe', title: 'Sức khỏe', subtitle: 'Các lần khám sức khỏe', icon: 'favorite', color: '#E11D48', entities: [SUC_KHOE] },
  { key: 'nghithaisan', title: 'Nghỉ thai sản', subtitle: 'Quyết định nghỉ thai sản', icon: 'child-friendly', color: '#9333EA', entities: [THAI_SAN] },
];

export const findProcessGroup = (key?: string | null): ProcessGroup | undefined =>
  PROCESS_GROUPS.find((g) => g.key === key);

/**
 * Tìm nhóm theo đường dẫn file của menu (DUONGDANFILE) — vd
 * "/modules/quatrinhcongtac/html/quatrinhcongtac.html", "/modules/luong/html/quatrinhluong.html".
 */
export function processGroupForMenuPath(duongDanFile?: string | null): ProcessGroup | undefined {
  const p = (duongDanFile || '').toLowerCase();
  const m = /\/([a-z0-9_]+)\.html?(\?|#|$)/.exec(p);
  const page = m?.[1];
  if (!page) return undefined;
  return findProcessGroup(page);
}
