/**
 * Kiểu cấu hình dùng chung cho màn quá trình / danh sách cổng cán bộ (LecturerProcessScreen).
 * Mỗi NHÓM = một trang web cũ (/modules/<module>/html/<trang>.html), gồm một hoặc nhiều MỤC (tab).
 * Mỗi MỤC = một controller có LayDanhSach (+ ThemMoi / CapNhat / Xoa nếu không readOnly).
 */
import type { ComponentProps } from 'react';
import type { MaterialIcons } from '@expo/vector-icons';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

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

/** Bộ lọc ở đầu danh sách (chọn học kỳ / đợt thi / năm …) — giá trị gửi vào LayDanhSach. */
export interface ListFilter {
  /** Tên tham số nhận giá trị (khoá trong object filters truyền vào listQuery). */
  param: string;
  label: string;
  source:
    | { danhMuc: string }
    | {
        /** Action đầy đủ, vd "KHCT_ThoiGianDaoTao/LayDanhSach" (GET) hoặc "..._MH/<mã>" kèm func (_MH). */
        action: string;
        func?: string;
        query?: Record<string, string | number>;
        idKey: string;
        /** Cột hiển thị (cột đầu có giá trị; mảng nhiều cột thì nối bằng " - " nếu joinLabel). */
        labelKey: string | string[];
        joinLabel?: boolean;
      }
    | { options: Array<{ id: string; ten: string }> };
  /** Tự chọn lựa chọn đầu tiên khi mở màn (vd học kỳ mới nhất). */
  defaultFirst?: boolean;
  /** Phải chọn mới tải danh sách. */
  required?: boolean;
  /** Tự chọn lựa chọn có mã (cột MA của danh mục) bằng giá trị này. */
  defaultMa?: string;
  /** Không hiện ô lọc (giá trị cố định chọn theo defaultMa / defaultFirst). */
  hidden?: boolean;
}

export interface ProcessEntity {
  key: string;
  title: string;
  /**
   * Tên controller — action = `${controller}/LayDanhSach` / ThemMoi / CapNhat / Xoa.
   * Máy chủ API chọn theo tiền tố (NS_ → nhansuapi, NCKH_ → nckhapi, L_ → luongapi …).
   */
  controller: string;
  /** Chỉ xem (không có nút thêm / sửa / xoá) — dùng cho dữ liệu phức tạp, cập nhật trên web. */
  readOnly?: boolean;
  /** Ghi chú hiện dưới tiêu đề danh sách (vd "Cập nhật trên cổng cán bộ web"). */
  note?: string;
  /**
   * Tham số GET của LayDanhSach. Mặc định { strNhanSu_HoSoCanBo_Id: userId }.
   * strNguoiThucHien_Id / strChucNang_Id luôn được thêm tự động.
   */
  listQuery?: (userId: string, filters: Record<string, string>) => Record<string, string | number>;
  /** Bộ lọc ở đầu danh sách. Giá trị chọn được truyền vào listQuery(userId, filters). */
  filters?: ListFilter[];
  /** Tham số chứa id cán bộ khi lưu (mặc định strNhanSu_HoSoCanBo_Id; '' = không gửi). */
  ownerParam?: string;
  /** Action lấy danh sách (mặc định LayDanhSach). */
  listAction?: string;
  /** Lấy danh sách qua _MH mã hoá thay cho GET (action đầy đủ + func pkg). listQuery vẫn dùng làm payload. */
  listMh?: { action: string; func: string };
  /** Tham số id khi xoá (mặc định strIds). */
  deleteParam?: string;
  /** Tham số id khi cập nhật (mặc định strId). */
  idParam?: string;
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

export const f = (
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

