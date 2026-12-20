/**
 * Nhóm "Thi" của cổng cán bộ (port từ IUNEW-CanBo src/app/(canbo)/congcanbo/{thi,coithi,nhapdiem,thongke}/…
 * và src/lib/thi-*.ts, coithi-*.ts, lichchamthi.ts, phuckhao.ts, duyetchuyendiem.ts, nhapdiem-*.ts …).
 *
 * Toàn bộ là danh sách CHỈ XEM (tra cứu) — phân công / xác nhận / nhập điểm vẫn làm trên web.
 * Action / func / tên tham số giữ ĐÚNG như web gửi. strNguoiThucHien_Id + strChucNang_Id được thêm tự động.
 */
import type { ListFilter, ProcessEntity, ProcessGroup } from './types';

// ───────────────────────── Tiện ích ─────────────────────────
const pad2 = (n: number) => (n < 10 ? `0${n}` : String(n));
/** dd/mm/yyyy của hôm nay lùi `soNgay` ngày. */
const ngayVn = (soNgay = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() - soNgay);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const KHOANG_NGAY: ListFilter = {
  param: 'soNgay',
  label: 'Khoảng thời gian',
  source: {
    options: [
      { id: '90', ten: '90 ngày gần đây' },
      { id: '30', ten: '30 ngày gần đây' },
      { id: '180', ten: '6 tháng gần đây' },
      { id: '365', ten: '1 năm gần đây' },
    ],
  },
  defaultFirst: true,
  required: true,
};
const soNgayOf = (f: Record<string, string>) => Number(f.soNgay) || 90;

const HOC_PHAN = ['DAOTAO_HOCPHAN_TEN'];

// ───────────────────────── Danh mục dùng chung (pkg_thi_phach_chung) ─────────────────────────
/** Thời gian thi (XLHV_TP_Chung_MH / pkg_thi_phach_chung.LayThoiGian). */
const LOC_THOIGIAN_CHUNG: ListFilter = {
  param: 'strDaoTao_ThoiGianDaoTao_Id',
  label: 'Thời gian',
  source: {
    action: 'XLHV_TP_Chung_MH/DSA4FSkuKAYoIC8P',
    func: 'pkg_thi_phach_chung.LayThoiGian',
    idKey: 'ID',
    labelKey: 'THOIGIAN',
  },
  defaultFirst: true,
  required: true,
};

/** Đợt thi (pkg_thi_phach_chung.LayDotThi) — web nạp sẵn với bộ lọc rỗng khi mở trang. */
const locDotThiChung = (coKhoa: boolean): ListFilter => ({
  param: 'strThi_DotThi_Id',
  label: 'Đợt thi',
  source: {
    action: 'XLHV_TP_Chung_MH/DSA4BS41FSko',
    func: 'pkg_thi_phach_chung.LayDotThi',
    query: {
      strHinhThucThi_Id: '',
      strDiem_ThanhPhanDiem_Id: '',
      strDaoTao_ThoiGianDaoTao_Id: '',
      ...(coKhoa ? { strDaoTao_CoCauToChuc_Id: '' } : {}),
    },
    idKey: 'ID',
    labelKey: 'TEN',
  },
  defaultFirst: true,
  required: true,
});

// ───────────────────────── Sổ theo dõi coi thi / chấm thi / chấm túi ─────────────────────────
const P_STD = 'XLHV_TP_PhanCong_SoTheoDoi_MH';
const F_STD = 'PKG_THI_PHANCONG_SOTHEODOI.';

const soTheoDoi = (
  loai: 'coithi' | 'chamthi' | 'chamtui',
  title: string,
  listCode: string,
  listFunc: string,
  tgCode: string,
  tgFunc: string,
): ProcessEntity => ({
  key: loai,
  title,
  controller: P_STD,
  readOnly: true,
  note: 'Phân công / báo cáo thực hiện trên cổng cán bộ web',
  listMh: { action: `${P_STD}/${listCode}`, func: `${F_STD}${listFunc}` },
  filters: [
    {
      param: 'strDaoTao_ThoiGianDaoTao_Id',
      label: 'Thời gian',
      source: { action: `${P_STD}/${tgCode}`, func: `${F_STD}${tgFunc}`, idKey: 'ID', labelKey: 'THOIGIAN' },
      defaultFirst: true,
      required: true,
    },
  ],
  listQuery: (_u, f) => ({
    strTuKhoa: '',
    strDaoTao_ThoiGianDaoTao_Id: f.strDaoTao_ThoiGianDaoTao_Id || '',
    strThi_DotThi_Id: '',
    ...(loai === 'chamtui' ? { strThi_DotPhach_Id: '' } : {}),
    strDaoTao_HocPhan_Id: '',
    strGVDuocPhanCoiThi_Id: '',
    strGVThucHienPhanCoiThi_Id: '',
    strThi_HinhThucThi_Id: '',
    strTKB_PhongThi_Id: '',
    strNgayThi: '',
  }),
  base: {},
  fields: [],
  titleKeys: HOC_PHAN,
  periodKeys: [['NGAYTHI'], []],
  lines: [
    { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
    ...(loai === 'chamtui'
      ? [
          { label: 'Đợt phách', keys: ['THI_DOTPHACH_TEN'], icon: 'layers' as const },
          { label: 'Túi bài', keys: ['THI_TUIBAI_TEN'], icon: 'inventory-2' as const },
        ]
      : [{ label: 'Danh sách thi', keys: ['THI_DANHSACHTHI_TEN'], icon: 'list-alt' as const }]),
    { label: 'Ca thi', keys: ['THI_CATHI_TEN'], icon: 'schedule' },
    { label: 'Phòng', keys: ['TKB_PHONGHOC_TEN'], icon: 'meeting-room' },
    { label: 'Hình thức', keys: ['THI_HINHTHUCTHI_TEN'], icon: 'category' },
    { label: 'Số SV', keys: ['SOSV'], icon: 'groups' },
    { label: 'Đợt thi', keys: ['THI_DOTTHI_TEN'], icon: 'event-note' },
    { label: 'Mã CB thực hiện', keys: ['GIANGVIENCOITHI_MA'], icon: 'badge' },
    { label: 'Mã CB được phân', keys: ['GIANGVIENPHANCOITHI_MA'], icon: 'person' },
  ],
});

// ───────────────────────── Danh sách thi cần phân công ─────────────────────────
const dsThiPhanCong = (key: string, title: string, coKhoa: boolean, cotNhanSu: string): ProcessEntity => ({
  key,
  title,
  controller: 'XLHV_TP_PhanCong_MH',
  readOnly: true,
  note: 'Phân công cán bộ thực hiện trên cổng cán bộ web',
  listMh: {
    action: 'XLHV_TP_PhanCong_MH/DSA4BRIVKSgVKSQuBS41FSko',
    func: 'pkg_thi_phancong.LayDSThiTheoDotThi',
  },
  filters: [locDotThiChung(coKhoa)],
  listQuery: (_u, f) => ({
    strTuKhoa: '',
    dLocKhongHoanThanhNhapDiem: '0',
    strThi_DotThi_Id: f.strThi_DotThi_Id || '',
    strDaoTao_HocPhan_Id: '',
    ...(coKhoa ? { strDaoTao_CoCauToChuc_Id: '' } : {}),
    strTuNgay: '',
    strDenNgay: '',
  }),
  base: {},
  fields: [],
  titleKeys: HOC_PHAN,
  periodKeys: [['NGAYTHI'], []],
  lines: [
    { label: 'Danh sách thi', keys: ['MADANHSACHTHI'], icon: 'list-alt' },
    { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
    { label: 'Lớp', keys: ['DSLOP'], icon: 'class' },
    { label: 'Ca thi', keys: ['THI_CATHI_TEN'], icon: 'schedule' },
    { label: 'Phòng', keys: ['TKB_PHONGTHI_TEN'], icon: 'meeting-room' },
    { label: 'Số SV', keys: ['SOSV', 'SOSVTHEODST'], icon: 'groups' },
    { label: 'Ngày nhận bài', keys: ['NGAYNHANBAI'], icon: 'event-available' },
    { label: 'Cán bộ đã phân', keys: [cotNhanSu], icon: 'how-to-reg' },
  ],
});

// ───────────────────────── Phòng thi trắc nghiệm (QLTTN) ─────────────────────────
const PHONG_THI_LINES = [
  { label: 'Học phần', keys: ['COURSENAME'], icon: 'menu-book' as const },
  { label: 'Giờ thi', keys: ['GIOTHI'], icon: 'schedule' as const },
  { label: 'Đợt thi', keys: ['TENDOTTHI'], icon: 'event-note' as const },
  { label: 'Đơn vị', keys: ['TENDONVI'], icon: 'apartment' as const },
  { label: 'Số thí sinh', keys: ['SOLUONGTHISINH'], icon: 'groups' as const },
];

const LOC_DOTTHI_QLTTN: ListFilter = {
  param: 'strDotThi_Id',
  label: 'Đợt thi',
  source: { action: 'QLTTN_QuanLyThi/LayDS_DotThi', query: { strStatus: '1' }, idKey: 'ID', labelKey: 'NAME' },
  defaultFirst: true,
  required: true,
};

// ═════════════════════════════════════ NHÓM ═════════════════════════════════════
export const THI_GROUPS: ProcessGroup[] = [
  // ── thi/xemlichcoithi ──
  {
    key: 'thi/xemlichcoithi',
    title: 'Lịch coi thi',
    subtitle: 'Lịch phân công coi thi của tôi',
    icon: 'event',
    color: '#1565C0',
    entities: [
      {
        key: 'lichcoithi',
        title: 'Lịch coi thi',
        controller: 'NS_ThongTinCanBo_MH',
        readOnly: true,
        note: 'Lịch phân công coi thi mới (chưa thi)',
        listMh: {
          action: 'NS_ThongTinCanBo_MH/DSA4BRIKJDUQNCACLigVKSgP',
          func: 'pkg_congthongtincanbo.LayDSKetQuaCoiThi',
        },
        listQuery: () => ({}),
        base: {},
        fields: [],
        titleKeys: HOC_PHAN,
        periodKeys: [['NGAYTHI'], []],
        lines: [
          { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
          { label: 'Ca thi', keys: ['CATHI_TEN'], icon: 'schedule' },
          { label: 'Phòng', keys: ['PHONGTHI_TEN'], icon: 'meeting-room' },
          { label: 'Hình thức', keys: ['HINHTHUCTHI_TEN'], icon: 'category' },
          { label: 'Kỳ, đợt', keys: ['THOIGIAN'], icon: 'event-note' },
          { label: 'Ghi chú', keys: ['GHICHU'], icon: 'notes' },
        ],
      },
    ],
  },

  // ── thi/coithi ──
  {
    key: 'thi/coithi',
    title: 'Sổ theo dõi coi thi',
    subtitle: 'Phân công coi thi theo kỳ',
    icon: 'fact-check',
    color: '#2E7D32',
    entities: [
      soTheoDoi(
        'coithi',
        'Sổ theo dõi coi thi',
        'DSA4BRISLhUpJC4FLigCLigVKSgP',
        'LayDSSoTheoDoiCoiThi',
        'DSA4BRIVKS4oBiggLwIuKBUpKAPP',
        'LayDSThoiGianCoiThi',
      ),
    ],
  },

  // ── thi/chamthi ──
  {
    key: 'thi/chamthi',
    title: 'Sổ theo dõi chấm thi',
    subtitle: 'Phân công chấm thi theo danh sách thi',
    icon: 'rate-review',
    color: '#6A1B9A',
    entities: [
      soTheoDoi(
        'chamthi',
        'Sổ theo dõi chấm thi',
        'DSA4BRISLhUpJC4FLigCKSAsFSko',
        'LayDSSoTheoDoiChamThi',
        'DSA4BRIVKS4oBiggLwIpICwVKSgP',
        'LayDSThoiGianChamThi',
      ),
    ],
  },

  // ── thi/chamtui ──
  {
    key: 'thi/chamtui',
    title: 'Sổ theo dõi chấm túi',
    subtitle: 'Phân công chấm thi theo túi bài',
    icon: 'inventory-2',
    color: '#AD1457',
    entities: [
      soTheoDoi(
        'chamtui',
        'Sổ theo dõi chấm túi',
        'DSA4BRISLhUpJC4FLigCKSAsFSkoFTQo',
        'LayDSSoTheoDoiChamThiTui',
        'DSA4BRIVKS4oBiggLwIpICwVKSgVNCgP',
        'LayDSThoiGianChamThiTui',
      ),
    ],
  },

  // ── thi/phancoithi ──
  {
    key: 'thi/phancoithi',
    title: 'Phân coi thi',
    subtitle: 'Danh sách thi và cán bộ coi thi đã phân',
    icon: 'assignment-ind',
    color: '#00838F',
    entities: [dsThiPhanCong('phancoithi', 'Danh sách thi', true, 'DSNHANSUCOITHI')],
  },

  // ── thi/phanchamthi ──
  {
    key: 'thi/phanchamthi',
    title: 'Phân chấm thi',
    subtitle: 'Danh sách thi và cán bộ chấm thi đã phân',
    icon: 'assignment',
    color: '#4527A0',
    entities: [dsThiPhanCong('phanchamthi', 'Danh sách thi', true, 'DSNHANSUCHAMTHI')],
  },

  // ── thi/sotheodoiphancoithi (web nạp PhanChamThi.js: bộ chấm thi, không gửi khoa) ──
  {
    key: 'thi/sotheodoiphancoithi',
    title: 'Sổ theo dõi phân coi thi',
    subtitle: 'Danh sách thi và cán bộ chấm đã phân',
    icon: 'menu-book',
    color: '#558B2F',
    entities: [dsThiPhanCong('sotheodoi', 'Danh sách thi', false, 'DSNHANSUCHAMTHI')],
  },

  // ── thi/phanchamtui ──
  {
    key: 'thi/phanchamtui',
    title: 'Phân chấm túi',
    subtitle: 'Túi bài theo đợt phách và cán bộ chấm đã phân',
    icon: 'all-inbox',
    color: '#C62828',
    entities: [
      {
        key: 'phanchamtui',
        title: 'Túi bài',
        controller: 'XLHV_TP_PhanCong_MH',
        readOnly: true,
        note: 'Phân chấm túi thực hiện trên cổng cán bộ web',
        listMh: {
          action: 'XLHV_TP_PhanCong_MH/DSA4BRIVNCgVKSQuBS41ESkgIikP',
          func: 'pkg_thi_phancong.LayDSTuiTheoDotPhach',
        },
        filters: [
          {
            param: 'strThi_DotPhach_Id',
            label: 'Đợt phách',
            source: {
              action: 'XLHV_TP_Chung_MH/DSA4BS41FSAuESkgIikP',
              func: 'pkg_thi_phach_chung.LayDotTaoPhach',
              query: { strDotThi_Id: '', strDaoTao_HocPhan_Id: '' },
              idKey: 'ID',
              labelKey: 'TEN',
            },
            defaultFirst: true,
            required: true,
          },
        ],
        listQuery: (_u, f) => ({
          strThi_DotPhach_Id: f.strThi_DotPhach_Id || '',
          strDaoTao_CoCauToChuc_Id: '',
        }),
        base: {},
        fields: [],
        titleKeys: ['TEN'],
        lines: [
          { label: 'Số bài', keys: ['SOBAI'], icon: 'description' },
          { label: 'Lớp', keys: ['DSLOP'], icon: 'class' },
          { label: 'Ngày nhận bài', keys: ['NGAYNHANBAI'], icon: 'event-available' },
          { label: 'Cán bộ chấm', keys: ['DSNHANSUCHAMTHI'], icon: 'how-to-reg' },
        ],
      },
    ],
  },

  // ── thi/phanphuckhao ──
  {
    key: 'thi/phanphuckhao',
    title: 'Phân chấm phúc khảo',
    subtitle: 'Đơn phúc khảo và cán bộ chấm phúc khảo',
    icon: 'gavel',
    color: '#EF6C00',
    entities: [
      {
        key: 'phanphuckhao',
        title: 'Đơn phúc khảo',
        controller: 'XLHV_TP_PhucKhao_MH',
        readOnly: true,
        note: 'Duyệt / phân chấm phúc khảo thực hiện trên cổng cán bộ web',
        listMh: {
          action: 'XLHV_TP_PhucKhao_MH/DSA4BRIVKSgRKTQiCikgLgPP',
          func: 'pkg_thi_phach_phuckhao.LayDSThiPhucKhao',
        },
        filters: [
          {
            param: 'strDaoTao_ThoiGianDaoTao_Id',
            label: 'Thời gian',
            source: {
              action: 'XLHV_TP_PhucKhao_MH/DSA4FSkuKAYoIC8VKSQuBS41FSko',
              func: 'PKG_THI_PHACH_PHUCKHAO.LayThoiGianTheoDotThi',
              idKey: 'ID',
              labelKey: 'THOIGIAN',
            },
            defaultFirst: true,
            required: true,
          },
          { param: 'strTinhTrang_Duyet_Id', label: 'Kết quả duyệt', source: { danhMuc: 'THI.PHUCKHAO.TINHTRANG' } },
        ],
        listQuery: (_u, f) => ({
          strDaoTao_ThoiGianDaoTao_Id: f.strDaoTao_ThoiGianDaoTao_Id || '',
          strDaoTao_HocPhan_Id: '',
          strNgayHetHanDangKy: '',
          strNgayHetHanNopPhi: '',
          strTinhTrangNopPhi: '-1',
          strTinhTrang_Duyet_Id: f.strTinhTrang_Duyet_Id || '',
          dChuaCoTrangThaiDuyetNao: 0,
        }),
        base: {},
        fields: [],
        titleKeys: HOC_PHAN,
        periodKeys: [['NGAYTHI'], []],
        lines: [
          { label: 'Sinh viên', keys: ['QLSV_NGUOIHOC_MASO'], icon: 'person' },
          { label: 'Tên', keys: ['QLSV_NGUOIHOC_TEN'], icon: 'badge' },
          { label: 'Túi / phách', keys: ['TUI', 'SOPHACH'], icon: 'inventory-2' },
          { label: 'Điểm', keys: ['DIEM'], icon: 'grade' },
          { label: 'Kết quả duyệt', keys: ['TINHTRANG_TEN'], icon: 'fact-check' },
          { label: 'Sau phúc khảo', keys: ['KETQUAPHUCKHAO'], icon: 'rate-review' },
          { label: 'CB chấm PK', keys: ['DSNHANSUCHAMTHIPK'], icon: 'how-to-reg' },
          { label: 'Nộp phí', keys: ['TINHTRANGNOPPHI'], icon: 'payments' },
        ],
      },
    ],
  },

  // ── thi/phuckhaokhoa (UTT: AICREATE_PK_VPK) ──
  {
    key: 'thi/phuckhaokhoa',
    title: 'Phúc khảo của khoa',
    subtitle: 'Đơn phúc khảo được giao cho khoa',
    icon: 'assignment-return',
    color: '#5D4037',
    entities: [
      {
        key: 'phuckhaokhoa',
        title: 'Phiếu giao phúc khảo',
        controller: 'XLHV_AICreate_PhucKhaoVPK_MH',
        readOnly: true,
        note: 'Trả kết quả thực hiện trên cổng cán bộ web',
        listMh: {
          action: 'XLHV_AICreate_PhucKhaoVPK_MH/DSA4BRIGKCAu',
          func: 'AICREATE_PK_VPK.LayDSGiao',
        },
        listQuery: () => ({ strCheDo: 'VPK', strTrangThai: '', strTuKhoa: '' }),
        base: {},
        fields: [],
        titleKeys: ['MAPHIEU', 'DONVI_TEN'],
        periodKeys: [['NGAYTAO'], []],
        lines: [
          { label: 'Đơn vị', keys: ['DONVI_TEN'], icon: 'apartment' },
          { label: 'Số đơn', keys: ['SODON'], icon: 'description' },
          { label: 'Đã có điểm', keys: ['SOCODIEM'], icon: 'grade' },
          { label: 'Hạn chấm', keys: ['HANCHAM'], icon: 'schedule' },
          { label: 'Hạn nhập điểm', keys: ['HANNHAPDIEM'], icon: 'event-busy' },
          { label: 'Trạng thái', keys: ['TRANGTHAI'], icon: 'flag' },
          { label: 'Người giao', keys: ['NGUOITAO_TEN'], icon: 'person' },
        ],
      },
    ],
  },

  // ── thi/canhbaosaipham ──
  {
    key: 'thi/canhbaosaipham',
    title: 'Cảnh báo sai phạm',
    subtitle: 'Biên bản giám sát phòng coi thi, hạn nhập điểm',
    icon: 'warning',
    color: '#D84315',
    entities: [
      {
        key: 'bienban',
        title: 'Phòng tôi coi thi',
        controller: 'NS_AICreate_GiamSatGV_MH',
        readOnly: true,
        listMh: {
          action: 'NS_AICreate_GiamSatGV_MH/DSA4BRICIC8pAyAuAi4oFSko',
          func: 'AICREATE_GIAMSAT_GV.LayDSCanhBaoCoiThi',
        },
        filters: [
          KHOANG_NGAY,
          {
            param: 'dChiBatThuong',
            label: 'Phòng',
            source: {
              options: [
                { id: '1', ten: 'Chỉ phòng bất thường / vi phạm' },
                { id: '0', ten: 'Tất cả phòng' },
              ],
            },
            defaultFirst: true,
            required: true,
          },
        ],
        listQuery: (_u, f) => ({
          strTuNgay: ngayVn(soNgayOf(f)),
          strDenNgay: ngayVn(0),
          dChiBatThuong: f.dChiBatThuong === '0' ? 0 : 1,
        }),
        base: {},
        fields: [],
        titleKeys: ['TENHOCPHAN'],
        periodKeys: [['NGAYTHI'], []],
        lines: [
          { label: 'Mã HP', keys: ['MAHOCPHAN'], icon: 'tag' },
          { label: 'Ca thi', keys: ['TENCATHI'], icon: 'schedule' },
          { label: 'Phòng', keys: ['TENPHONGHOC'], icon: 'meeting-room' },
          { label: 'Đợt thi', keys: ['TENDOTTHI'], icon: 'event-note' },
          { label: 'Tình trạng phòng', keys: ['TINHTRANGPHONG'], icon: 'flag' },
          { label: 'Vi phạm của tôi', keys: ['VIPHAMCUATOI'], icon: 'report' },
          { label: 'Vi phạm SV', keys: ['VIPHAMSV'], icon: 'warning' },
          { label: 'Giám sát', keys: ['CANBOGIAMSAT_TEN'], icon: 'visibility' },
          { label: 'Ghi chú', keys: ['GHICHU'], icon: 'notes' },
        ],
      },
      {
        key: 'nhapdiem',
        title: 'Hạn nhập điểm',
        controller: 'NS_AICreate_GiamSatGV_MH',
        readOnly: true,
        note: 'Lớp / danh sách thi được phân công nhập điểm và hạn nhập',
        listMh: {
          action: 'NS_AICreate_GiamSatGV_MH/DSA4BRIPKSAxBSgkLAw0Li8P',
          func: 'AICREATE_GIAMSAT_GV.LayDSNhapDiemMuon',
        },
        filters: [KHOANG_NGAY],
        listQuery: (_u, f) => ({ strTuNgay: ngayVn(soNgayOf(f)), strDenNgay: '' }),
        base: {},
        fields: [],
        titleKeys: ['TENHOCPHAN'],
        periodKeys: [['HANNHAPDIEM'], []],
        lines: [
          { label: 'Mã HP', keys: ['MAHOCPHAN'], icon: 'tag' },
          { label: 'Danh sách', keys: ['TENDANHSACH'], icon: 'list-alt' },
          { label: 'Loại điểm', keys: ['TENLOAIDIEM', 'LOAIDIEM'], icon: 'category' },
          { label: 'Ngày hoàn thành', keys: ['NGAYHOANTHANH'], icon: 'event-available' },
          { label: 'Số ngày muộn', keys: ['SONGAYMUON'], icon: 'timer' },
          { label: 'Trạng thái', keys: ['TRANGTHAI'], icon: 'flag' },
        ],
      },
    ],
  },

  // ── thi/baocao ──
  {
    key: 'thi/baocao',
    title: 'Báo cáo thi',
    subtitle: 'Danh sách đợt thi theo thời gian',
    icon: 'bar-chart',
    color: '#283593',
    entities: [
      {
        key: 'dotthi',
        title: 'Đợt thi',
        controller: 'XLHV_TP_Chung_MH',
        readOnly: true,
        note: 'Xuất báo cáo / xác nhận hoàn thành thực hiện trên cổng cán bộ web',
        listMh: { action: 'XLHV_TP_Chung_MH/DSA4BS41FSko', func: 'pkg_thi_phach_chung.LayDotThi' },
        filters: [LOC_THOIGIAN_CHUNG],
        listQuery: (_u, f) => ({
          strHinhThucThi_Id: '',
          strDiem_ThanhPhanDiem_Id: '',
          strDaoTao_ThoiGianDaoTao_Id: f.strDaoTao_ThoiGianDaoTao_Id || '',
          dLanThi: '-1',
        }),
        base: {},
        fields: [],
        titleKeys: ['TEN'],
        periodKeys: [['NGAYBATDAU'], ['NGAYKETTHUC']],
        lines: [{ label: 'Đợt học', keys: ['DOTHOC'], icon: 'event-note' }],
      },
    ],
  },

  // ── coithi/coithi (Giám sát thi trắc nghiệm) ──
  {
    key: 'coithi/coithi',
    title: 'Giám sát thi',
    subtitle: 'Phòng thi trắc nghiệm được giao coi',
    icon: 'monitor',
    color: '#0277BD',
    entities: [
      {
        key: 'phongthi',
        title: 'Phòng thi',
        controller: 'QLTTN_QuanLyThi',
        listAction: 'LayDS_PhongThiCanBo_GST',
        readOnly: true,
        note: 'Mở / đóng phòng, xử lý thí sinh thực hiện trên cổng cán bộ web',
        filters: [
          LOC_DOTTHI_QLTTN,
          {
            param: 'strTrangThaiPhongThi',
            label: 'Trạng thái phòng',
            source: {
              options: [
                { id: '1', ten: 'Đang mở' },
                { id: '0', ten: 'Đang đóng' },
              ],
            },
          },
        ],
        listQuery: (userId, f) => ({
          versionAPI: 'v1.0',
          strDonVi_Id: '',
          strDotThi_Id: f.strDotThi_Id || '',
          strTrangThaiPhongThi: f.strTrangThaiPhongThi || '',
          strStatus: '1',
          strTuNgay: '',
          strDenNgay: '',
          strTuKhoa: '',
          strNguoiDung_Id: userId,
          PageNumber: 1,
          ItemPerPage: 100000,
        }),
        base: {},
        fields: [],
        titleKeys: ['ROOMNAME'],
        periodKeys: [['EXAMDATE'], []],
        lines: [...PHONG_THI_LINES, { label: 'Trạng thái (1 = mở)', keys: ['OPENSTATUS'], icon: 'lock-open' }],
      },
    ],
  },

  // ── coithi/chamthituluan ──
  {
    key: 'coithi/chamthituluan',
    title: 'Chấm thi tự luận',
    subtitle: 'Phòng thi có phần tự luận cần chấm',
    icon: 'edit-note',
    color: '#00695C',
    entities: [
      {
        key: 'phongthi',
        title: 'Phòng thi',
        controller: 'QLTTN_QuanLyThi',
        listAction: 'LayDS_PhongThi_ChamThi',
        readOnly: true,
        note: 'Chấm bài tự luận thực hiện trên cổng cán bộ web',
        filters: [LOC_DOTTHI_QLTTN],
        listQuery: (userId, f) => ({
          versionAPI: 'v1.0',
          strDonVi_Id: '',
          strDotThi_Id: f.strDotThi_Id || '',
          strTrangThaiPhongThi: '0',
          strStatus: '1',
          strTuNgay: '',
          strDenNgay: '',
          strTuKhoa: '',
          strNguoiDung_Id: userId,
          PageNumber: 1,
          ItemPerPage: 100000,
        }),
        base: {},
        fields: [],
        titleKeys: ['ROOMNAME'],
        periodKeys: [['EXAMDATE'], []],
        lines: PHONG_THI_LINES,
      },
    ],
  },

  // ── coithi/duyetdiemthitracnghiem ──
  {
    key: 'coithi/duyetdiemthitracnghiem',
    title: 'Phê duyệt điểm thi trắc nghiệm',
    subtitle: 'Phòng thi theo mức phê duyệt',
    icon: 'verified',
    color: '#1B5E20',
    entities: [
      {
        key: 'phongthi',
        title: 'Phòng thi',
        controller: 'QLTTN_QuanLyThi',
        listAction: 'LayDS_PhongThi_MucPheDuyet',
        readOnly: true,
        note: 'Duyệt / trả lại thực hiện trên cổng cán bộ web',
        filters: [
          {
            param: 'strMucPheDuyet',
            label: 'Mức phê duyệt',
            source: {
              options: [
                { id: 'GVCOITHICONGNHAN', ten: 'Phòng thi đã xong' },
                { id: 'KHAOTHICONGNHAN', ten: 'Phòng thi khảo thí duyệt' },
                { id: 'GIAOVUCONGNHAN', ten: 'Giáo vụ duyệt' },
                { id: 'DAOTAOCONGNHAN', ten: 'Phòng thi đào tạo duyệt' },
                { id: 'DIEMDADUOCCONGNHAN', ten: 'Phòng thi đã chốt điểm' },
              ],
            },
            defaultFirst: true,
            required: true,
          },
          {
            param: 'strDotThi_Id',
            label: 'Đợt thi',
            source: {
              action: 'QLTTN_QuanLyThi/LayDS_DoThiByHocKy',
              query: { strStatus: '1', strHocKy: '' },
              idKey: 'ID',
              labelKey: 'NAME',
            },
          },
        ],
        listQuery: (userId, f) => ({
          versionAPI: 'v1.0',
          strDonVi_Id: '',
          strHocKy: '',
          strDotThi_Id: f.strDotThi_Id || '',
          strMucPheDuyet: f.strMucPheDuyet || 'GVCOITHICONGNHAN',
          strStatus: '',
          strTuNgay: '',
          strDenNgay: '',
          strTuKhoa: '',
          strNguoiDung_Id: userId,
          PageNumber: 1,
          ItemPerPage: 100000,
        }),
        base: {},
        fields: [],
        titleKeys: ['ROOMNAME'],
        periodKeys: [['EXAMDATE'], []],
        lines: PHONG_THI_LINES,
      },
    ],
  },

  // ── nhapdiem/lichchamthi ──
  {
    key: 'nhapdiem/lichchamthi',
    title: 'Lịch chấm thi',
    subtitle: 'Túi bài được phân công chấm',
    icon: 'schedule',
    color: '#7B1FA2',
    entities: [
      {
        key: 'lichchamthi',
        title: 'Lịch chấm thi',
        controller: 'NS_ThongTinCanBo',
        listAction: 'LayDSKetQuaChamThi',
        readOnly: true,
        note: 'Chấm theo túi bài; xác nhận tình trạng chấm trên cổng cán bộ web',
        listQuery: () => ({}),
        base: {},
        fields: [],
        titleKeys: HOC_PHAN,
        periodKeys: [['NGAYBATDAUCHAM'], ['NGAYHOANTHANHCHAM']],
        lines: [
          { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
          { label: 'Túi bài / DS thi', keys: ['THI_TUIBAI_TEN', 'DANHSACHTHI_TEN'], icon: 'inventory-2' },
          { label: 'Số bài', keys: ['SOBAI'], icon: 'description' },
          { label: 'Ngày nhận bài', keys: ['NGAYNHANBAI'], icon: 'event-available' },
          { label: 'Đợt thi', keys: ['TENDOTTHI'], icon: 'event-note' },
          { label: 'Cán bộ chấm', keys: ['CANBOCHAMTHI_HOTEN'], icon: 'person' },
          { label: 'Ghi chú', keys: ['GHICHU'], icon: 'notes' },
        ],
      },
    ],
  },

  // ── nhapdiem/phuckhao (Khoa xem phúc khảo) ──
  {
    key: 'nhapdiem/phuckhao',
    title: 'Khoa xem phúc khảo',
    subtitle: 'Kết quả phúc khảo theo thời gian',
    icon: 'find-in-page',
    color: '#F9A825',
    entities: [
      {
        key: 'phuckhao',
        title: 'Phúc khảo',
        controller: 'XLHV_TP_PhucKhao_MH',
        readOnly: true,
        listMh: {
          action: 'XLHV_TP_PhucKhao_MH/DSA4BRIVKSgRKTQiCikgLg8pIDEFKCQs',
          func: 'PKG_THI_PHACH_PHUCKHAO.LayDSThiPhucKhaoNhapDiem',
        },
        filters: [
          {
            param: 'strDaoTao_ThoiGianDaoTao_Id',
            label: 'Thời gian',
            source: {
              action: 'XLHV_TP_PhucKhao_MH/DSA4FSkuKAYoIC8VKSQuBS41FSko',
              func: 'PKG_THI_PHACH_PHUCKHAO.LayThoiGianTheoDotThi',
              idKey: 'ID',
              labelKey: ['THOIGIAN', 'TEN'],
            },
            defaultFirst: true,
          },
        ],
        listQuery: (_u, f) => ({
          strDaoTao_ThoiGianDaoTao_Id: f.strDaoTao_ThoiGianDaoTao_Id || '',
          strDaoTao_HocPhan_Id: '',
        }),
        base: {},
        fields: [],
        titleKeys: HOC_PHAN,
        periodKeys: [['NGAYTHI'], []],
        lines: [
          { label: 'Sinh viên', keys: ['QLSV_NGUOIHOC_MASO'], icon: 'person' },
          { label: 'Tên', keys: ['QLSV_NGUOIHOC_TEN'], icon: 'badge' },
          { label: 'Thành phần', keys: ['DIEM_THANHPHANDIEM_TEN'], icon: 'category' },
          { label: 'Điểm ban đầu', keys: ['DIEM'], icon: 'grade' },
          { label: 'Sau phúc khảo', keys: ['KETQUAPHUCKHAO'], icon: 'rate-review' },
          { label: 'Kết quả duyệt', keys: ['TINHTRANG_TEN'], icon: 'fact-check' },
          { label: 'Ngày đăng ký', keys: ['NGAYDANGKYPHUCKHAO'], icon: 'event' },
        ],
      },
    ],
  },

  // ── nhapdiem/duyetchuyendiem ──
  {
    key: 'nhapdiem/duyetchuyendiem',
    title: 'Duyệt chuyển điểm',
    subtitle: 'Hồ sơ xin công nhận điểm / chứng chỉ',
    icon: 'swap-horiz',
    color: '#3949AB',
    entities: (
      [
        ['bangdiem', 'Theo bảng điểm', 'LayDSDiem_NH_CN_So_DiemKhoaCM'],
        ['chungchi', 'Theo chứng chỉ', 'LayDSDiem_NH_CN_So_CCKhoaCM'],
      ] as const
    ).map(
      ([key, title, action]): ProcessEntity => ({
        key,
        title,
        controller: 'SV_CND_ThongTin',
        listAction: action,
        readOnly: true,
        note: 'Xác nhận công nhận thực hiện trên cổng cán bộ web',
        filters: [
          {
            param: 'strDiem_KeHoachCongNhan_Id',
            label: 'Kế hoạch',
            source: { action: 'SV_CND_ThongTin/LayDSKeHoachTheoNhanSu', idKey: 'ID', labelKey: 'TENKEHOACH' },
            defaultFirst: true,
            required: true,
          },
        ],
        listQuery: (_u, f) => ({
          strTuKhoa: '',
          ...(key === 'chungchi'
            ? { strLoaiCC_Id: '', strTenChungChi_Id: '', strCapDo_Id: '' }
            : {}),
          strDiem_KeHoachCongNhan_Id: f.strDiem_KeHoachCongNhan_Id || '',
          ...(key === 'bangdiem' ? { strDaoTao_HocPhan_Id: '' } : {}),
          strDaoTao_KhoaQuanLy_Id: '',
          strDaoTao_HeDaoTao_Id: '',
          strDaoTao_KhoaDaoTao_Id: '',
          strDaoTao_ChuongTrinh_Id: '',
          strDaoTao_LopQuanLy_Id: '',
          pageIndex: 1,
          pageSize: 5000,
        }),
        base: {},
        fields: [],
        titleKeys: ['QLSV_NGUOIHOC_HOTEN'],
        lines: [
          { label: 'Mã SV', keys: ['QLSV_NGUOIHOC_MASO'], icon: 'badge' },
          { label: 'Mã công nhận', keys: ['MACONGNHAN'], icon: 'tag' },
          { label: 'Chương trình', keys: ['DAOTAO_CHUONGTRINH_TEN'], icon: 'school' },
          key === 'chungchi'
            ? { label: 'Loại chứng chỉ', keys: ['PHANLOAICC_TEN'], icon: 'workspace-premium' }
            : { label: 'HP xin công nhận', keys: ['HOCPHANCNTHEODIEMKHOACM'], icon: 'menu-book' },
          { label: 'Đã xác nhận', keys: ['DAXACNHAN'], icon: 'fact-check' },
          { label: 'Ngày tạo', keys: ['NGAYTAO_DD_MM_YYYY_HHMMSS'], icon: 'event' },
        ],
      }),
    ),
  },

  // ── thongke/nhapdiemlichthi ──
  {
    key: 'thongke/nhapdiemlichthi',
    title: 'Tiến độ nhập điểm theo lịch thi',
    subtitle: 'Tỷ lệ hoàn thành điểm theo danh sách thi',
    icon: 'insights',
    color: '#00897B',
    entities: [
      {
        key: 'lichthi',
        title: 'Danh sách thi',
        controller: 'TP_Chung',
        listAction: 'LayDSThiTheoDotThi',
        readOnly: true,
        filters: [
          {
            param: 'strThi_DotThi_Id',
            label: 'Đợt thi',
            source: {
              action: 'TP_Chung/LayDotThi',
              query: { strHinhThucThi_Id: '', strDiem_ThanhPhanDiem_Id: '', strDaoTao_ThoiGianDaoTao_Id: '' },
              idKey: 'ID',
              labelKey: 'TEN',
            },
            defaultFirst: true,
            required: true,
          },
        ],
        listQuery: (_u, f) => ({
          strTuKhoa: '',
          dLocKhongHoanThanhNhapDiem: '0',
          strThi_DotThi_Id: f.strThi_DotThi_Id || '',
          strDaoTao_HocPhan_Id: '',
        }),
        base: {},
        fields: [],
        titleKeys: HOC_PHAN,
        periodKeys: [['NGAYTHI'], []],
        lines: [
          { label: 'Mã HP', keys: ['DAOTAO_HOCPHAN_MA'], icon: 'tag' },
          { label: 'Ca thi', keys: ['THI_CATHI_TEN'], icon: 'schedule' },
          { label: 'Hình thức', keys: ['HINHTHUCTHI_TEN'], icon: 'category' },
          { label: 'Số SV', keys: ['SOSV'], icon: 'groups' },
          { label: 'Đơn vị phụ trách', keys: ['DONVIPHUTRACHHOCPHAN_TEN'], icon: 'apartment' },
          { label: 'Hoàn thành TKHP', keys: ['TYLEHOANTHANHTKHP'], icon: 'pie-chart' },
          { label: 'Công thức điểm', keys: ['DSCONGTHUCDIEM'], icon: 'functions' },
        ],
      },
    ],
  },

  // ── thongke/nhapdiemlophocphan + thongke/nhapdiemhocphan ──
  ...(
    [
      ['thongke/nhapdiemlophocphan', 'Tiến độ nhập điểm lớp học phần', 'Tỷ lệ hoàn thành điểm theo lớp HP', 'LayDSLopHocPhanTatCa', '#6D4C41'],
      ['thongke/nhapdiemhocphan', 'Tiến độ nhập điểm học phần', 'Tỷ lệ hoàn thành điểm theo học phần', 'LayDSHocPhanTheoKeHoach2', '#455A64'],
    ] as const
  ).map(
    ([key, title, subtitle, action, color]): ProcessGroup => ({
      key,
      title,
      subtitle,
      icon: 'bar-chart',
      color,
      entities: [
        {
          key: action === 'LayDSLopHocPhanTatCa' ? 'lophocphan' : 'hocphan',
          title: action === 'LayDSLopHocPhanTatCa' ? 'Lớp học phần' : 'Học phần',
          controller: 'TP_ToChucThi',
          listAction: action,
          readOnly: true,
          filters: [
            {
              param: 'strDangKy_KeHoachDangKy_Id',
              label: 'Kế hoạch đăng ký',
              source: {
                action: 'XLHV_TP_ToChucThi_MH/DSA4BRIFIC8mCjgeCiQJLiAiKQUgLyYKOAPP',
                func: 'PKG_THI_TOCHUCTHI.LayDSDangKy_KeHoachDangKy',
                query: { strTuKhoa: '', strDaoTao_ThoiGianDaoTao_Id: '', pageIndex: 1, pageSize: 10000 },
                idKey: 'ID',
                labelKey: 'TENKEHOACH',
              },
              defaultFirst: true,
              required: true,
            },
          ],
          listQuery: (_u, f) => ({
            strTuKhoa: '',
            strDangKy_KeHoachDangKy_Id: f.strDangKy_KeHoachDangKy_Id || '',
            strDaoTao_KhoaQuanLy_Id: '',
            strDaoTao_HocPhan_Id: '',
            strThi_DotThi_Id: '',
          }),
          base: {},
          fields: [],
          titleKeys: action === 'LayDSLopHocPhanTatCa' ? ['TENLOP', 'MALOP'] : ['TEN'],
          lines:
            action === 'LayDSLopHocPhanTatCa'
              ? [
                  { label: 'Mã lớp', keys: ['MALOP'], icon: 'tag' },
                  { label: 'Số TC', keys: ['DAOTAO_HOCPHAN_SOTIN'], icon: 'looks-one' },
                  { label: 'Số SV', keys: ['SOSV'], icon: 'groups' },
                  { label: 'Giảng viên', keys: ['DSGIANGVIEN'], icon: 'person' },
                  { label: 'Hạn nộp điểm', keys: ['HANNOPDIEM'], icon: 'event-busy' },
                  { label: 'Hoàn thành TKHP', keys: ['TYLEHOANTHANHTKHP'], icon: 'pie-chart' },
                  { label: 'Đơn vị phụ trách', keys: ['DONVIPHUTRACHHOCPHAN_TEN'], icon: 'apartment' },
                ]
              : [
                  { label: 'Mã HP', keys: ['MA'], icon: 'tag' },
                  { label: 'Số TC', keys: ['HOCTRINH'], icon: 'looks-one' },
                  { label: 'Số SV', keys: ['SOSV'], icon: 'groups' },
                  { label: 'Hoàn thành TKHP', keys: ['TYLEHOANTHANHTKHP'], icon: 'pie-chart' },
                  { label: 'Đơn vị phụ trách', keys: ['DONVIPHUTRACHHOCPHAN_TEN'], icon: 'apartment' },
                ],
        },
      ],
    }),
  ),

  // ── thongke/giangduong (lọc theo chính cán bộ đăng nhập) ──
  {
    key: 'thongke/giangduong',
    title: 'Giảng đường',
    subtitle: 'Số tiết giảng theo giai đoạn',
    icon: 'meeting-room',
    color: '#8E24AA',
    entities: [
      {
        key: 'giangduong',
        title: 'Lịch giảng giảng đường',
        controller: 'NS_TKB_GiangDuongTrucTuyen_MH',
        readOnly: true,
        note: 'Chỉ hiện của bạn; thống kê theo đơn vị xem trên web',
        listMh: {
          action: 'NS_TKB_GiangDuongTrucTuyen_MH/DSA4BRINKCIpBiggLyYVKSQuBiggKAUuIC8P',
          func: 'pkg_tkb_giangduongtructuyen.LayDSLichGiangTheoGiaiDoan',
        },
        filters: [KHOANG_NGAY],
        listQuery: (userId, f) => ({
          strDaoTao_HeDaoTao_Id: '',
          strDaoTao_CoCauToChuc_Id: '',
          strGiangVien_Id: userId,
          strTuNgay: ngayVn(soNgayOf(f)),
          strDenNgay: ngayVn(0),
        }),
        base: {},
        fields: [],
        titleKeys: ['DAOTAO_LOPHOCPHAN_TEN', 'GIANGVIEN_HOTEN'],
        periodKeys: [['NGAYHOC'], []],
        lines: [
          { label: 'Giảng đường', keys: ['GIANGDUONG_TEN'], icon: 'meeting-room' },
          { label: 'Tiết', keys: ['TIETBATDAU'], icon: 'schedule' },
          { label: 'Đến tiết', keys: ['TIETKETTHUC'], icon: 'schedule' },
          { label: 'Số tiết', keys: ['SOTIET', 'TONGSOTIET'], icon: 'timer' },
          { label: 'Đơn vị', keys: ['DAOTAO_COCAUTOCHUC_TEN'], icon: 'apartment' },
        ],
      },
    ],
  },
];
