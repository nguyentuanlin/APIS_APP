/**
 * Đăng ký các nhóm mở rộng (ngoài hồ sơ – quá trình cá nhân). Mỗi mảng một file.
 * Khoá nhóm (group.key) = "<module>/<trang>" của web cũ, vd "sanphamkhoahoc/detai",
 * để menu mở đúng màn theo DUONGDANFILE.
 */
import type { ProcessGroup } from './types';
import { NCKH_GROUPS } from './nckh';
import { THI_GROUPS } from './thi';
import { KHAC_GROUPS } from './khac';
import { KLGD_GROUPS } from './klgd';

export const EXTRA_GROUPS: ProcessGroup[] = [...NCKH_GROUPS, ...THI_GROUPS, ...KHAC_GROUPS, ...KLGD_GROUPS];
