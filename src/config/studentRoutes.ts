/**
 * Menu cổng sinh viên → màn hình app, theo ĐƯỜNG DẪN TRANG (DUONGDANFILE) giống cổng SV web mới
 * (IUNEW-SinhVien src/lib/menu.ts parseFilePath + src/lib/student-routes.ts). Dùng khi MACHUCNANG
 * của trường không có trong bảng mã của CustomDrawer — mỗi trường đặt mã chức năng khác nhau,
 * còn đường dẫn trang thì giống nhau.
 */

/** Route web (bỏ tiền tố /congsinhvien) → tên màn trong App.tsx */
const ROUTE_TO_SCREEN: Readonly<Record<string, string>> = {
  '': 'Home',
  dashboard: 'Home',
  tintuc: 'News',
  'tintuc/vanban': 'Document',
  'profile/hoso': 'Profile',
  'thoikhoabieu/lichhoc': 'StudySchedule',
  'thoikhoabieu/lichthi': 'ExamSchedule',
  tinhhinhhocphi: 'Finance',
  thanhtoanonline: 'OnlinePayment',
  'hoctap/diemhoc': 'GradeLookup',
  'hoctap/diemrenluyen': 'TrainingScore',
  'hoctap/chuontrinhhoc': 'Curriculum',
  'hoctap/chuongtrinhhoc': 'Curriculum',
  'hoctap/phuckhao': 'Appeal',
  'hoctap/congnhandiem': 'GradeRecognition',
  'hoctap/hoantotnghiep': 'GraduationApplication',
  'dangkyhoc/dangky': 'CourseRegistration',
  'dangkyhoc/congnhandiemv3': 'GradeRecognitionV3',
  'dangkyhoc/nguyenvong': 'WishlistRegistration',
  'dangkyhoc/dinhhuong': 'StudyOrientation',
  'dangkyhoc/thilai': 'ExamRetake',
  'thutuchanhchinh/yeucau': 'OneStopService',
  'thutuchanhchinh/xinxacnhan': 'CertificateRequest',
  'profile/minhchung': 'AdmissionEvidence',
  'profile/tunhaphoso': 'ProfileDetail',
  'dangkyhoc/tracuu': 'RegistrationResult',
  'dangkyhoc/dangkycosodaotao': 'TrainingCampusRegistration',
  'dangkyhoc/xacnhannhaphoc': 'AdmissionConfirmation',
  'dicvusinhvien/nguoihocxacnhanthanhtoan': 'StudentInfoConfirmation',
  'tinhhinhhocphi/dongphuc': 'UniformRegistration',
  sukien: 'EventRegistration',
  xebus: 'BusRegistration',
  'xebus/vethang': 'MonthlyTicket',
  khaosatthi: 'ExamSurvey',
};

/** Tên file web cũ khác tên trang nhưng cùng nội dung (student-routes.ts ROUTE_ALIASES) */
const ROUTE_ALIASES: Readonly<Record<string, string>> = {
  'profile/hosocanhan': 'profile/hoso',
  'dangkyhoc/dongphuc': 'tinhhinhhocphi/dongphuc',
};

/** Mục "Xem kết quả đăng ký NV" dùng chung file nguyenvong.html, nhận theo DUONGDANHIENTHI #xemnv */
const SPECIAL_HASH: Readonly<Record<string, string>> = {
  xemnv: 'dangkyhoc/xemnv',
};

function parseFilePath(file: string | null | undefined): { section: string; page: string } | null {
  if (!file) return null;
  const patterns = [
    /\/?modules\/([a-z0-9_-]+)\/html\/([a-z0-9_-]+)\.html?/i,
    /\/?modules\/([a-z0-9_-]+)\/([a-z0-9_-]+)\.html?/i,
    /^\/?([a-z0-9_-]+)\/([a-z0-9_-]+)\.html?$/i,
  ];
  for (const p of patterns) {
    const m = String(file).match(p);
    if (m) return { section: m[1].toLowerCase(), page: m[2].toLowerCase() };
  }
  return null;
}

/** Route web tương ứng một mục menu (vd "hoctap/diemhoc"), null nếu không suy ra được */
export function studentRouteOf(duongDanFile?: string | null, duongDanHienThi?: string | null): string | null {
  const hash = String(duongDanHienThi ?? '').trim().replace(/^#/, '').toLowerCase();
  if (SPECIAL_HASH[hash]) return SPECIAL_HASH[hash];
  const p = parseFilePath(duongDanFile);
  if (!p) return null;
  const r = p.section === p.page ? p.section : `${p.section}/${p.page}`;
  return ROUTE_ALIASES[r] ?? r;
}

/** Trang dùng chung màn với trang khác nhưng ở chế độ riêng (tham số điều hướng) */
const ROUTE_PARAMS: Readonly<Record<string, { screen: string; params: Record<string, unknown> }>> = {
  'dangkyhoc/xemnv': { screen: 'WishlistRegistration', params: { viewOnly: true } },
};

/** Như screenForStudentMenu nhưng kèm tham số điều hướng (nếu trang cần) */
export function targetForStudentMenu(
  duongDanFile?: string | null,
  duongDanHienThi?: string | null,
): { screen: string; params?: Record<string, unknown> } | null {
  const r = studentRouteOf(duongDanFile, duongDanHienThi);
  if (r == null) return null;
  if (ROUTE_PARAMS[r]) return ROUTE_PARAMS[r];
  const screen = ROUTE_TO_SCREEN[r];
  return screen ? { screen } : null;
}

/** Màn app cho một mục menu theo đường dẫn trang, null = app chưa có màn này */
export function screenForStudentMenu(duongDanFile?: string | null, duongDanHienThi?: string | null): string | null {
  const r = studentRouteOf(duongDanFile, duongDanHienThi);
  return r == null ? null : ROUTE_TO_SCREEN[r] ?? null;
}
