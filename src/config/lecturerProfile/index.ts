/**
 * Đăng ký các nhóm mở rộng (ngoài hồ sơ – quá trình cá nhân). Mỗi mảng một file.
 * Khoá nhóm (group.key) = "<module>/<trang>" của web cũ, vd "sanphamkhoahoc/detai",
 * để menu trái mở đúng màn theo DUONGDANFILE.
 */
import type { ProcessGroup } from './types';

export const EXTRA_GROUPS: ProcessGroup[] = [];
