import React from 'react';
import { StyleProp, TextStyle } from 'react-native';
import { FontAwesome5, FontAwesome6, MaterialIcons } from '@expo/vector-icons';
import { screenForStudentMenu } from '../config/studentRoutes';

export interface MenuIconProps {
  machucnang?: string | null;
  tenanh?: string | null;
  tenchucnang?: string | null;
  duongdanfile?: string | null;
  duongdanhienthi?: string | null;
  screenName?: string | null;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

// Các class modifier của FontAwesome 5/6 KHÔNG phải tên icon
const FA_MODIFIERS = new Set([
  'solid', 'regular', 'light', 'thin', 'duotone', 'brands', 'brand', 'sharp', 'classic',
  'fw', 'ul', 'li', 'border', 'pull-left', 'pull-right',
  'spin', 'spin-reverse', 'spin-pulse', 'pulse', 'beat', 'beat-fade', 'bounce', 'fade', 'flip', 'shake',
  'inverse', 'swap-opacity',
  'rotate-90', 'rotate-180', 'rotate-270', 'rotate-by',
  'flip-horizontal', 'flip-vertical', 'flip-both',
  'stack', 'stack-1x', 'stack-2x',
  '2xs', 'xs', 'sm', 'lg', 'xl', '2xl',
  '1x', '2x', '3x', '4x', '5x', '6x', '7x', '8x', '9x', '10x',
]);

// Map icon FA Pro (DB hay dùng) -> icon FA6 Free tương đương gần nhất (đồng bộ CongSinhVien/src/lib/menu.ts)
const FA_PRO_TO_FREE: Record<string, string> = {
  'book-open-cover': 'book-open',
  'book-open-reader': 'book-open-reader',
  'books': 'book',
  'house-flag': 'landmark',
  'house-blank': 'house',
  'house-building': 'building-columns',
  'school-flag': 'school',
  'building-circle-check': 'building-circle-check',
  'building-user': 'building-user',
  'square-list': 'list',
  'clipboard-list-check': 'clipboard-check',
  'memo-circle-check': 'clipboard-check',
  'ballot-check': 'list-check',
  'badge-check': 'circle-check',
  'file-check': 'file-circle-check',
  'file-edit': 'file-pen',
  'file-certificate': 'award',
  'file-spreadsheet': 'file-excel',
  'calendar-edit': 'calendar-days',
  'calendar-star': 'calendar-check',
  'users-class': 'chalkboard-user',
  'square-poll-vertical': 'chart-simple',
  'pen-square': 'square-pen',
  'pencil-alt': 'pencil',
  'user-edit': 'user-pen',
  'chalkboard-teacher': 'chalkboard-user',
  'concierge-bell': 'bell-concierge',
  'angle-double-right': 'angles-right',
  'map-marker-alt': 'location-dot',
  'ticket-alt': 'ticket',
  'tshirt': 'shirt',
  'university': 'building-columns',
  'money-check-alt': 'money-check-dollar',
  'hand-holding-usd': 'hand-holding-dollar',
  'file-alt': 'file-lines',
  'calendar-alt': 'calendar-days',
  'tasks': 'list-check',
  'home': 'house',
  'edit': 'pen-to-square',
  'cog': 'gear',
  'search': 'magnifying-glass',
  'user-circle': 'circle-user',
  'check-circle': 'circle-check',
  'info-circle': 'circle-info',
};

// Fallback sang MaterialIcons cho các icon FA Pro không có bản Free gần tương đương
const FA_TO_MATERIAL_FALLBACK: Record<string, string> = {
  'pen-square': 'edit-note',
  'user-edit': 'edit-note',
  'pencil-alt': 'edit',
  'users-class': 'how-to-reg',
  'chalkboard-teacher': 'cast-for-education',
  'coins': 'account-balance-wallet',
  'money-bill-wave': 'payments',
  'money-check-alt': 'payments',
  'sack-dollar': 'account-balance-wallet',
  'hand-holding-usd': 'payments',
  'file-invoice-dollar': 'receipt-long',
  'piggy-bank': 'savings',
  'book-reader': 'menu-book',
  'graduation-cap': 'school',
  'user-graduate': 'school',
  'angle-double-right': 'chevron-right',
  'door-open': 'meeting-room',
  'door-closed': 'meeting-room',
  'tasks': 'checklist',
  'clipboard-list': 'assignment',
  'concierge-bell': 'support-agent',
};

// Fallback MaterialIcons theo mã chức năng (khi DB không nhập TENANH hoặc icon không khớp)
const MACHUCNANG_ICON_MAP: Record<string, string> = {
  // Menu chính SV
  'CSV.DASH': 'dashboard',
  'CSV.TTUC': 'article',
  'CSV.PROF': 'person',
  'CSV.GOHT': 'school',
  'CSV.DKH': 'how-to-reg',
  'CSV.TKB': 'event',
  'CSV.TAICHINH': 'account-balance-wallet',
  // Profile submenu
  'CSV.TNHS': 'description',
  'CSV.XHS': 'folder-open',
  'SV.XXN': 'verified',
  // Góc học tập
  'CSV.TCD': 'grade',
  'CSV.DIRL': 'emoji-events',
  'CSV.CTHO': 'menu-book',
  'CSV.DKPC': 'assignment-turned-in',
  'CSV.HXTN': 'workspace-premium',
  'DKCND': 'verified',
  // Đăng ký trực tuyến
  'CSV.DAKY': 'edit-note',
  'CSV.NVON': 'favorite',
  'CSVXEDM': 'visibility',
  'CSV.TCDAKY': 'search',
  'CSVDKDH': 'explore',
  'CSVDKTMT': 'assignment',
  // Thời khóa biểu
  'CSV.LICHH': 'schedule',
  'CSV.LICHT': 'assignment',
  // Tài chính
  'CSV.HP': 'payments',
  'CSV.TTHP': 'payment',
  // Hệ thống một cửa
  'SV.GYC': 'support-agent',
  'CSV.HTMC': 'support-agent',
  // Văn bản
  'CSV.VB': 'folder',
  'CSV.vb': 'folder',
  'CSVVB': 'folder',
  'CSV.vbqd': 'description',
  // Cổng cán bộ
  'CCB.LICHGIANG': 'event-note',
  'CCB.TKH': 'event',
  'CCB.TKHDM': 'event-available',
  'CCB.TKHDMSV': 'groups',
  'CCB.TKHDMPH': 'meeting-room',
  'CCB.TKHNPH': 'meeting-room',
  'CCB.TKHNPHGV': 'co-present',
  'CCB.NHTL': 'people',
  'CCB.KXN': 'fact-check',
  'CCB.DTDL': 'swap-horiz',
  'CCB.KLCN': 'work',
  'CBB.KLCB': 'work',
  'CCB.QLD': 'grade',
  'CCB.NhapDiem': 'edit-note',
  'CBB.NDDST': 'list-alt',
  'CCB.NDP': 'inventory',
  'CCB.NDPK': 'rate-review',
  'CCB.CKT': 'edit',
  'CCB.IBD': 'school',
  'CCB.KXPK': 'visibility',
  'CCB.TK': 'bar-chart',
  'CCB.ND.KHT': 'analytics',
  'CCB.ND.LHP': 'analytics',
  'CCB.ND.HP': 'analytics',
  'CCB.PDN': 'show-chart',
  'CCB.KS': 'rate-review',
  'CCB.TTUC': 'newspaper',
  'CCB.VB': 'folder',
  'CCB.vbqd': 'description',
  'CCB.XT': 'assignment-ind',
  'CCB.LCT': 'event-seat',
};

// Fallback MaterialIcons theo tên màn hình (đủ 34 màn trong studentRoutes.ts)
const SCREEN_ICON_MAP: Record<string, string> = {
  Home: 'dashboard',
  News: 'article',
  Document: 'description',
  Profile: 'person',
  ProfileDetail: 'badge',
  ViewProfile: 'folder-open',
  StudySchedule: 'event',
  ExamSchedule: 'assignment',
  Finance: 'account-balance-wallet',
  OnlinePayment: 'payment',
  GradeLookup: 'grade',
  TrainingScore: 'emoji-events',
  Curriculum: 'menu-book',
  Appeal: 'assignment-turned-in',
  GradeRecognition: 'workspace-premium',
  GradeRecognitionV3: 'workspace-premium',
  GraduationApplication: 'school',
  CourseRegistration: 'edit-note',
  WishlistRegistration: 'favorite',
  StudyOrientation: 'explore',
  ExamRetake: 'assignment',
  RegistrationResult: 'search',
  RegistrationMenu: 'how-to-reg',
  OneStopService: 'support-agent',
  CertificateRequest: 'verified',
  AdmissionEvidence: 'folder-shared',
  TrainingCampusRegistration: 'location-city',
  AdmissionConfirmation: 'fact-check',
  StudentInfoConfirmation: 'badge',
  UniformRegistration: 'checkroom',
  EventRegistration: 'event',
  BusRegistration: 'directions-bus',
  MonthlyTicket: 'confirmation-number',
  ExamSurvey: 'rate-review',
};

// Fallback cuối theo từ khóa tên chức năng (đồng bộ CongSinhVien/src/lib/menu.ts)
const LABEL_ICON_RULES: { match: RegExp; icon: string }[] = [
  { match: /cơ\s*sở\s*đào\s*tạo|cơ\s*sở/i, icon: 'location-city' },
  { match: /nhập\s*học|xác\s*nhận/i, icon: 'fact-check' },
  { match: /kiểm\s*tra\s*thông\s*tin/i, icon: 'badge' },
  { match: /xe\s*bus|vé\s*tháng/i, icon: 'directions-bus' },
  { match: /đồng\s*phục/i, icon: 'checkroom' },
  { match: /sự\s*kiện/i, icon: 'event' },
  { match: /khảo\s*sát/i, icon: 'rate-review' },
  { match: /minh\s*chứng/i, icon: 'folder-shared' },
  { match: /tin\s*tức|thông\s*báo/i, icon: 'article' },
  { match: /hồ\s*sơ|profile/i, icon: 'person' },
  { match: /góc\s*học|học\s*tập/i, icon: 'school' },
  { match: /kết\s*quả|điểm|chương\s*trình/i, icon: 'menu-book' },
  { match: /đăng\s*ký|nguyện\s*vọng|môn\s*học|môn\s*thi/i, icon: 'how-to-reg' },
  { match: /thời\s*khóa|lịch|tkb/i, icon: 'event' },
  { match: /một\s*cửa|thủ\s*tục|hành\s*chính/i, icon: 'support-agent' },
  { match: /tài\s*chính|học\s*phí|thanh\s*toán/i, icon: 'account-balance-wallet' },
  { match: /văn\s*bản|biểu\s*mẫu|tài\s*liệu/i, icon: 'description' },
  { match: /trang\s*chủ|dashboard|tổng\s*quan|home/i, icon: 'dashboard' },
];

type FaStyle = 'solid' | 'regular' | 'brand';

/** Parse tên icon FontAwesome thật từ chuỗi DB TENANH (bỏ qua prefix kiểu fa-light / fa-solid / fa-fw...) */
export function parseFaIcon(tenanh?: string | null): { name: string; preferBrand: boolean } | null {
  if (!tenanh) return null;
  const tokens = String(tenanh).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const preferBrand = tokens.includes('fab') || tokens.includes('fa-brands');
  for (const token of tokens) {
    if (!token.startsWith('fa-')) continue;
    const candidate = token.slice(3);
    if (!candidate || FA_MODIFIERS.has(candidate)) continue;
    return { name: candidate, preferBrand };
  }
  return null;
}

function findAvailableFaStyle(
  iconSet: { hasIcon?: (name: string, style?: string) => boolean },
  name: string,
  preferBrand: boolean,
): FaStyle | null {
  if (typeof iconSet?.hasIcon !== 'function') return null;
  const order: FaStyle[] = preferBrand
    ? ['brand', 'solid', 'regular']
    : ['solid', 'regular', 'brand'];
  for (const style of order) {
    if (iconSet.hasIcon(name, style)) return style;
  }
  return null;
}

const MenuIcon: React.FC<MenuIconProps> = ({
  machucnang,
  tenanh,
  tenchucnang,
  duongdanfile,
  duongdanhienthi,
  screenName,
  size = 24,
  color = '#FFFFFF',
  style,
}) => {
  // 1. Ưu tiên đọc đúng icon FontAwesome từ cột TENANH trong DB
  const parsedFa = parseFaIcon(tenanh);
  if (parsedFa) {
    const mappedFa6 = FA_PRO_TO_FREE[parsedFa.name] || parsedFa.name;
    const fa6Style = findAvailableFaStyle(FontAwesome6, mappedFa6, parsedFa.preferBrand);
    if (fa6Style) {
      return (
        <FontAwesome6
          name={mappedFa6 as any}
          size={Math.max(size - 4, 14)}
          color={color}
          style={style}
          solid={fa6Style === 'solid'}
          brand={fa6Style === 'brand'}
        />
      );
    }

    // Thử tiếp FontAwesome5 (các tên icon FA5 cũ như home, file-alt, calendar-alt...)
    const fa5Style = findAvailableFaStyle(FontAwesome5, parsedFa.name, parsedFa.preferBrand);
    if (fa5Style) {
      return (
        <FontAwesome5
          name={parsedFa.name as any}
          size={Math.max(size - 4, 14)}
          color={color}
          style={style}
          solid={fa5Style === 'solid'}
          brand={fa5Style === 'brand'}
        />
      );
    }

    // Nếu DB cấu hình icon FA Pro không có trong bộ Free -> ánh xạ MaterialIcons tương ứng
    const mappedMi = FA_TO_MATERIAL_FALLBACK[parsedFa.name];
    if (mappedMi) {
      return <MaterialIcons name={mappedMi as any} size={size} color={color} style={style} />;
    }
  }

  // 2. Fallback khi DB để trống TENANH hoặc dùng icon FA Pro lạ:
  //    MACHUCNANG -> screenName -> từ khóa TENCHUCNANG -> 'description' (không bao giờ rơi về chấm tròn 'circle')
  const code = String(machucnang || '').trim();
  const resolvedScreen = screenName || screenForStudentMenu(duongdanfile, duongdanhienthi);
  const label = String(tenchucnang || '').trim();
  const labelMatch = label ? LABEL_ICON_RULES.find((r) => r.match.test(label))?.icon : undefined;

  const fallbackMi =
    (code && MACHUCNANG_ICON_MAP[code]) ||
    (resolvedScreen && SCREEN_ICON_MAP[resolvedScreen]) ||
    labelMatch ||
    'description';

  return <MaterialIcons name={fallbackMi as any} size={size} color={color} style={style} />;
};

export default MenuIcon;
