/**
 * Định tuyến chức năng cổng cán bộ (menu LecturerMenuItem) → màn hình của app.
 * Dùng chung cho trang chủ giảng viên và màn danh sách chức năng con.
 * (Menu trái CustomDrawer có bảng riêng, cùng nội dung các mã CCB.* dưới đây.)
 */
import { processGroupForMenuPath } from './lecturerProfileConfig';

/** Mã chức năng đã có màn riêng trên app. */
export const LECTURER_SCREEN_BY_CODE: Record<string, string> = {
  'CCB.TTUC': 'News',
  'CCB.QLD': 'LecturerGradeEntry',
  'CBB.NDDST': 'LecturerGradeEntry',
  'CCB.NDP': 'LecturerGradeEntryByPhach',
  'CCB.IBD': 'LecturerStudentInfo',
  'CCB.KXPK': 'LecturerPhucKhao',
  'CCB.NhapDiem': 'LecturerGradeSubmission',
  'CCB.TKH': 'LecturerSchedule',
  'CCB.LICHGIANG': 'LecturerSchedule',
  'CCB.TKHDM': 'LecturerScheduleAdmin',
  'CCB.TKHDMSV': 'LecturerStudentSchedule',
  'CCB.TKHDMPH': 'LecturerRoomSchedule',
  'CCB.TKHNPH': 'LecturerMultiRoomSchedule',
  'CCB.TKHNPHGV': 'LecturerBusyTracking',
  'CCB.KXN': 'LecturerScheduleApproval',
  'CCB.DTDL': 'LecturerScheduleProcessing',
  'CCB.KLCN': 'LecturerWorkload',
  'CBB.KLCB': 'LecturerWorkload',
  'CCB.LCT': 'LecturerExamGrading',
  'CCB.ND.KHT': 'LecturerGradingProgress',
  'CCB.ND.LHP': 'LecturerGradingProgressByClass',
  'CCB.ND.HP': 'LecturerGradingProgressBySubject',
  'CCB.KS': 'LecturerSurveyResult',
  'CCB.PDN': 'LecturerScoreDistribution',
  'CCB.VB': 'Document',
  'CCB.vbqd': 'Document',
  'CCB.VBQD': 'Document',
  'CCB.NHTL': 'LecturerClassList',
};

export type LecturerMenuLike = {
  ID: string;
  MACHUCNANG: string;
  DUONGDANFILE?: string | null;
};

/** Màn + tham số để mở một chức năng; null nếu app chưa hỗ trợ. */
export function resolveLecturerItem(item: LecturerMenuLike): { screen: string; params?: Record<string, string> } | null {
  const screen = LECTURER_SCREEN_BY_CODE[item.MACHUCNANG];
  if (screen) return { screen };
  const group = processGroupForMenuPath(item.DUONGDANFILE || '');
  if (group) return { screen: 'LecturerProcess', params: { group: group.key, chucNangId: item.ID } };
  return null;
}
