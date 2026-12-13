/**
 * Nhóm 3 — tiện ích chọn tệp + tải tệp lên máy chủ upload của trường + kho tệp SV_Files.
 *
 * Làm giống cổng SV web mới (IUNEW-SinhVien):
 *  - src/lib/image-upload.ts        : chỉ nhận ảnh/PDF/Word/Excel/PowerPoint, ≤ 5MB, đổi tên ngẫu nhiên
 *  - src/lib/profile-minhchung.ts   : uploadToTemp (Handler/up_files_v2.ashx) → copyUpstreamFile
 *                                     (Handler/copyfile.ashx) → SV_Files/ThemMoi; SV_Files/LayDanhSach; SV_Files/Xoa
 *  - src/app/api/profile/upload-avatar/route.ts : Handler/up_file_v2.ashx (ảnh đại diện)
 * Handler upload bắt buộc JWT (ATTT 2026-12) → luôn gửi kèm Bearer.
 *
 * Khác web: app gửi thẳng tệp từ máy lên trường (web đi qua máy chủ Next.js kiểm chữ ký nhị phân);
 * ở app chỉ kiểm đuôi + dung lượng, handler của trường kiểm lại phía máy chủ.
 */
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { API_HOSTS } from '../../config/apiHosts';
import {
  hsCallGet,
  hsCallPostForm,
  hsCleanMessage,
  hsGetToken,
  hsGetUserId,
  hsRows,
  hsStr,
  hsUploadUrl,
} from './hsApiService';

/** Mã ứng dụng cổng sinh viên (MAUNGDUNG) — web dùng user.appCode làm thư mục gốc khi upload */
const APP_CODE = 'ApisCongSinhVien';

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
const ATTACH_EXT = [...IMAGE_EXT, 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];
export const HS_MAX_FILE_BYTES = 5 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  bmp: 'image/bmp',
  webp: 'image/webp',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** Tệp đã chọn trên máy, chưa gửi */
export type HsPickedFile = {
  uri: string;
  /** Tên gốc (hiển thị — TENHIENTHI) */
  name: string;
  size: number;
  ext: string;
  mimeType: string;
};

/** Tệp đã lưu ở kho SV_Files */
export type HsStoredFile = {
  id: string;
  name: string;
  url: string;
};

function extOf(name: string): string {
  return name.includes('.') ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : '';
}

/** Tên gốc chỉ để hiển thị: bỏ đường dẫn + ký tự lạ, giới hạn độ dài (displayNameOf ở web) */
function displayNameOf(name: string): string {
  const base = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
  // eslint-disable-next-line no-control-regex
  return base.replace(/[<>:"|?*\u0000-\u001f]/g, '_').slice(-200) || 'tep-dinh-kem';
}

function randomName(ext: string): string {
  let s = '';
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return `${s}.${ext}`;
}

/** Kiểm đuôi + dung lượng; trả thông báo lỗi tiếng Việt hoặc null */
export function hsCheckFile(f: HsPickedFile, imagesOnly = false): string | null {
  const allowed = imagesOnly ? IMAGE_EXT : ATTACH_EXT;
  if (!allowed.includes(f.ext)) {
    return imagesOnly
      ? 'Chỉ hỗ trợ ảnh JPG, PNG, GIF, BMP, WEBP'
      : `Tệp "${f.name}" không hợp lệ (chỉ nhận PDF, Word, Excel, PowerPoint, ảnh)`;
  }
  if (!(f.size > 0)) return `Không đọc được dung lượng tệp \"${f.name}\", vui lòng chọn lại.`;
  if (f.size > HS_MAX_FILE_BYTES) {
    return imagesOnly ? 'Ảnh tối đa 5MB' : `Tệp "${f.name}" vượt quá 5MB`;
  }
  return null;
}

/** Chọn tài liệu (PDF/Word/Excel/PowerPoint/ảnh) từ máy — trả [] khi người dùng huỷ */
/**
 * Một số máy không trả dung lượng tệp/ảnh (size 0) → đo lại từ tệp tạm, để giới hạn 5MB vẫn có
 * tác dụng (web từ chối tệp không rõ dung lượng). Đo không được thì để 0 → bước kiểm tra sẽ báo lỗi.
 */
async function napKichThuoc(files: HsPickedFile[]): Promise<HsPickedFile[]> {
  return Promise.all(
    files.map(async (f) => {
      if (f.size > 0) return f;
      try {
        const b = await (await fetch(f.uri)).blob();
        return { ...f, size: b.size || 0 };
      } catch {
        return f;
      }
    }),
  );
}

export async function hsPickDocuments(multiple = true): Promise<HsPickedFile[]> {
  const r = await DocumentPicker.getDocumentAsync({
    type: Object.values(MIME_BY_EXT).filter((v, i, a) => a.indexOf(v) === i),
    multiple,
    copyToCacheDirectory: true,
  });
  if (r.canceled || !r.assets) return [];
  return napKichThuoc(r.assets.map((a) => {
    const name = a.name || a.uri.substring(a.uri.lastIndexOf('/') + 1);
    const ext = extOf(name);
    return {
      uri: a.uri,
      name: displayNameOf(name),
      size: a.size ?? 0,
      ext,
      mimeType: a.mimeType || MIME_BY_EXT[ext] || 'application/octet-stream',
    };
  }));
}

/** Chọn ảnh từ thư viện (hoặc chụp ảnh) — trả [] khi huỷ; ném lỗi tiếng Việt khi bị từ chối quyền */
export async function hsPickImages(
  source: 'library' | 'camera' = 'library',
  multiple = true,
): Promise<HsPickedFile[]> {
  if (source === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Ứng dụng chưa được cấp quyền dùng máy ảnh.');
  } else {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) throw new Error('Ứng dụng chưa được cấp quyền truy cập thư viện ảnh.');
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    allowsMultipleSelection: source === 'library' && multiple,
  };
  const r =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets) return [];
  return napKichThuoc(r.assets.map((a) => {
    const rawName = a.fileName || a.uri.substring(a.uri.lastIndexOf('/') + 1) || 'anh.jpg';
    let ext = extOf(rawName);
    const doiDuoi = !IMAGE_EXT.includes(ext);
    if (doiDuoi) ext = 'jpg';
    const name = displayNameOf(rawName.includes('.') ? rawName : `${rawName}.${ext}`);
    return {
      uri: a.uri,
      name,
      size: a.fileSize ?? 0,
      ext,
      // Ảnh HEIC…: image-picker (quality < 1) xuất JPEG → khai đúng image/jpeg theo đuôi đã đổi
      mimeType: (doiDuoi ? 'image/jpeg' : a.mimeType) || MIME_BY_EXT[ext] || 'image/jpeg',
    };
  }));
}

/** Gửi 1 tệp lên handler upload của trường; trả về tên tệp tạm (dòng đầu, trước dấu phẩy) */
async function postToHandler(url: string, f: HsPickedFile): Promise<string> {
  const token = await hsGetToken();
  const safeName = randomName(f.ext);
  const fd = new FormData();
  // React Native: phần tệp là {uri, name, type}
  fd.append(safeName, { uri: f.uri, name: safeName, type: f.mimeType } as unknown as Blob);
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
  } catch {
    throw new Error('Không kết nối được tới máy chủ tải tệp của trường.');
  }
  const text = (await res.text().catch(() => '')).trim();
  if (!res.ok) throw new Error(`Tải tệp lên thất bại (HTTP ${res.status}).`);
  if (!text || text.includes('Sys_error')) throw new Error('Máy chủ của trường từ chối tệp tải lên.');
  const temp = text.split(',')[0].trim();
  if (!temp) throw new Error('Máy chủ của trường không trả về tên tệp.');
  return temp;
}

/** Handler/up_files_v2.ashx — 1 tệp/lần, thư mục <appCode>/ (folderDoc rỗng khi đăng nhập qua API) */
export async function hsUploadToTemp(f: HsPickedFile): Promise<string> {
  const userId = await hsGetUserId();
  const url = `${API_HOSTS.upload}/Handler/up_files_v2.ashx?outFolderPath=${encodeURIComponent(
    `${APP_CODE}/`,
  )}&userId=${encodeURIComponent(userId)}`;
  return postToHandler(url, f);
}

/**
 * edu.system.copyFile: copyfile.ashx?sourceFile=&strId=&userId= — chuyển tệp tạm sang chỗ lưu
 * chính thức gắn với strId; lỗi → giữ đường dẫn cũ (giống web).
 */
export async function hsCopyFile(sourceFile: string, strId: string): Promise<string> {
  const token = await hsGetToken();
  const userId = await hsGetUserId();
  const url = `${API_HOSTS.upload}/Handler/copyfile.ashx?sourceFile=${encodeURIComponent(
    sourceFile,
  )}&strId=${encodeURIComponent(strId)}&userId=${encodeURIComponent(userId)}`;
  try {
    const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const text = (await res.text()).trim();
    if (!res.ok || !text || text.startsWith('Sys_error')) return sourceFile;
    return text;
  } catch {
    return sourceFile;
  }
}

type UpstreamFile = {
  ID?: string;
  TENHIENTHI?: string | null;
  FILEMINHCHUNG?: string | null;
  DUONGDAN?: string | null;
};

/**
 * SV_Files/LayDanhSach {strDuLieu_Id} — tệp đã lưu gắn với một dữ liệu.
 * Lỗi → null (KHÔNG coi là "chưa có tệp").
 */
export async function hsListFiles(duLieuId: string): Promise<HsStoredFile[] | null> {
  const userId = await hsGetUserId();
  const r = await hsCallGet<UpstreamFile[]>(API_HOSTS.sinhVien, 'SV_Files/LayDanhSach', {
    strDuLieu_Id: duLieuId,
    strChucNang_Id: '',
    strNguoiThucHien_Id: userId,
  });
  if (!r.Success) return null;
  if (r.Data == null) return [];
  if (!Array.isArray(r.Data)) return null;
  const out: HsStoredFile[] = [];
  for (const f of hsRows<UpstreamFile>(r.Data)) {
    const path = hsStr(f.FILEMINHCHUNG) || hsStr(f.DUONGDAN);
    const url = hsUploadUrl(path);
    if (!f.ID || !url) continue;
    const name = hsStr(f.TENHIENTHI) || path;
    out.push({ id: hsStr(f.ID), name: name.substring(name.lastIndexOf('/') + 1), url });
  }
  return out;
}

/** Lưu 1 tệp vào kho: upload tạm → copyfile (strId = duLieuId) → SV_Files/ThemMoi */
export async function hsAttachFile(
  duLieuId: string,
  f: HsPickedFile,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const bad = hsCheckFile(f);
  if (bad) return { ok: false, message: bad };
  let temp: string;
  try {
    temp = await hsUploadToTemp(f);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Không tải được tệp lên máy chủ của trường' };
  }
  const userId = await hsGetUserId();
  const finalPath = await hsCopyFile(temp, duLieuId);
  const r = await hsCallPostForm(API_HOSTS.sinhVien, 'SV_Files/ThemMoi', {
    strDuLieu_Id: duLieuId,
    strTenHienThi: f.name,
    strThongTinMinhChung: '',
    strFileMinhChung: finalPath,
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
    // Web cũ gửi keyVals: [{strKey: file, strVal: tên hiển thị}] (jQuery tuần tự hoá)
    'keyVals[0][strKey]': finalPath,
    'keyVals[0][strVal]': f.name,
  });
  if (r.Success) return { ok: true };
  return { ok: false, message: hsCleanMessage(r.Message, `Không lưu được tệp "${f.name}"`) };
}

/** Lưu lần lượt nhiều tệp (tuần tự để không dồn lên máy chủ upload) */
export async function hsAttachFiles(
  duLieuId: string,
  files: HsPickedFile[],
): Promise<{ attached: number; failed: { name: string; message: string }[] }> {
  const failed: { name: string; message: string }[] = [];
  let attached = 0;
  for (const f of files) {
    const r = await hsAttachFile(duLieuId, f);
    if (r.ok) attached++;
    else failed.push({ name: f.name, message: r.message });
  }
  return { attached, failed };
}

/** SV_Files/Xoa {strIds} */
export async function hsDeleteFile(fileId: string): Promise<{ success: boolean; message: string }> {
  const userId = await hsGetUserId();
  const r = await hsCallPostForm(API_HOSTS.sinhVien, 'SV_Files/Xoa', {
    strIds: fileId,
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
  });
  return {
    success: r.Success,
    message: r.Success ? '' : hsCleanMessage(r.Message, 'Xoá tệp không thành công'),
  };
}

/**
 * Ảnh đại diện: Handler/up_file_v2.ashx?iWidth=336&iHeight=448&outFolderPath=<appCode>/ → đường dẫn
 * (tệp tạm "unsave_" thì copyfile với strId = userId), giống route upload-avatar của web.
 */
export async function hsUploadAvatarFile(f: HsPickedFile): Promise<string> {
  const bad = hsCheckFile(f, true);
  if (bad) throw new Error(bad);
  const userId = await hsGetUserId();
  const url = `${API_HOSTS.upload}/Handler/up_file_v2.ashx?iWidth=336&iHeight=448&outFolderPath=${encodeURIComponent(
    `${APP_CODE}/`,
  )}&userId=${encodeURIComponent(userId)}`;
  const temp = await postToHandler(url, f);
  if (!temp.includes('unsave_')) return temp;
  return hsCopyFile(temp, userId);
}
