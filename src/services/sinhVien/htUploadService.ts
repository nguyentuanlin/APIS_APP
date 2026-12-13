/**
 * Nhóm 4 (Học tập) — chọn tệp minh chứng + tải lên máy chủ upload của trường + kho tệp SV_Files.
 *
 * Làm giống cổng SV web mới (IUNEW-SinhVien):
 *  - src/lib/image-upload.ts (checkAttachmentUpload): PDF/Word/Excel/PowerPoint/ảnh, ≤ 5MB, đổi tên ngẫu nhiên
 *  - src/lib/congnhandiem.ts (attachOne / loadFiles / deleteCnFile):
 *      Handler/up_files_v2.ashx (tệp tạm) → Handler/copyfile.ashx (strId = khoá dữ liệu)
 *      → SV_Files/ThemMoi {strDuLieu_Id, strTenHienThi, strFileMinhChung, keyVals}
 *      SV_Files/LayDanhSach (GET) · SV_Files/Xoa
 * Handler upload bắt buộc JWT (ATTT 2026-12) → luôn gửi kèm Bearer.
 *
 * Khác web: app gửi thẳng tệp từ máy lên trường (web đi qua máy chủ Next.js kiểm chữ ký nhị phân);
 * ở app chỉ kiểm đuôi + dung lượng, handler của trường kiểm lại phía máy chủ.
 */
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { API_HOSTS } from '../../config/apiHosts';
import {
  htCallGet,
  htCallPostForm,
  htCleanMessage,
  htGetToken,
  htGetUserId,
  htRows,
  htStr,
  htUploadUrl,
} from './htApiService';

/** Mã ứng dụng cổng sinh viên — web dùng user.appCode làm thư mục gốc khi upload */
const APP_CODE = 'ApisCongSinhVien';

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
const ATTACH_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', ...IMAGE_EXT];
export const HT_MAX_FILE_BYTES = 5 * 1024 * 1024;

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
export type HtPickedFile = {
  uri: string;
  /** Tên gốc (hiển thị — TENHIENTHI) */
  name: string;
  size: number;
  ext: string;
  mimeType: string;
};

/** Tệp đã lưu ở kho SV_Files */
export type HtStoredFile = { id: string; name: string; url: string };

function extOf(name: string): string {
  return name.includes('.') ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : '';
}

/** Tên hiển thị theo tên gốc — bỏ phần thư mục + ký tự điều khiển (displayNameOf ở web) */
function displayNameOf(name: string): string {
  const base = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
  // eslint-disable-next-line no-control-regex
  return base.replace(/[\u0000-\u001f<>"]/g, '').trim().slice(0, 200) || 'minhchung';
}

function randomName(ext: string): string {
  let s = '';
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return `${s}.${ext}`;
}

/** Kiểm đuôi + dung lượng; trả thông báo lỗi tiếng Việt hoặc null */
export function htCheckFile(f: HtPickedFile): string | null {
  if (!ATTACH_EXT.includes(f.ext)) {
    return `File "${f.name}" không hợp lệ! (chỉ nhận PDF, Word, Excel, PowerPoint, ảnh)`;
  }
  if (!(f.size > 0)) return `Không đọc được dung lượng tệp \"${f.name}\", vui lòng chọn lại.`;
  if (f.size > HT_MAX_FILE_BYTES) return `File "${f.name}" vượt quá 5MB`;
  return null;
}

/** Chọn tài liệu (PDF/Word/Excel/PowerPoint/ảnh) từ máy — trả [] khi người dùng huỷ */
/**
 * Một số máy không trả dung lượng tệp/ảnh (size 0) → đo lại từ tệp tạm, để giới hạn 5MB vẫn có
 * tác dụng (web từ chối tệp không rõ dung lượng). Đo không được thì để 0 → bước kiểm tra sẽ báo lỗi.
 */
async function napKichThuoc(files: HtPickedFile[]): Promise<HtPickedFile[]> {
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

export async function htPickDocuments(multiple = true): Promise<HtPickedFile[]> {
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

/** Chọn ảnh (thư viện hoặc chụp) — trả [] khi huỷ; ném lỗi tiếng Việt khi bị từ chối quyền */
export async function htPickImages(source: 'library' | 'camera' = 'library'): Promise<HtPickedFile[]> {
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
    allowsMultipleSelection: source === 'library',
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

/** Handler/up_files_v2.ashx — 1 tệp/lần; trả tên tệp tạm (phần trước dấu phẩy) */
async function uploadToTemp(f: HtPickedFile): Promise<string> {
  const token = await htGetToken();
  const userId = await htGetUserId();
  const safeName = randomName(f.ext);
  const url = `${API_HOSTS.upload}/Handler/up_files_v2.ashx?outFolderPath=${encodeURIComponent(
    `${APP_CODE}/`,
  )}&userId=${encodeURIComponent(userId)}`;
  const fd = new FormData();
  // React Native: phần tệp là {uri, name, type}
  fd.append(safeName, { uri: f.uri, name: safeName, type: f.mimeType } as unknown as Blob);
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  } catch {
    throw new Error('Không kết nối được tới máy chủ lưu file');
  }
  const text = (await res.text().catch(() => '')).trim();
  if (!res.ok || !text || text.includes('Sys_error')) {
    throw new Error(`Tải file "${f.name}" lên máy chủ thất bại`);
  }
  const temp = text.split(',')[0].trim();
  if (!temp) throw new Error(`Tải file "${f.name}" lên máy chủ thất bại`);
  return temp;
}

/** copyfile.ashx?sourceFile=&strId=&userId= — lỗi thì giữ đường dẫn tạm (giống web) */
async function copyFile(sourceFile: string, strId: string): Promise<string> {
  const token = await htGetToken();
  const userId = await htGetUserId();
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

type UpstreamFile = { ID?: unknown; TENHIENTHI?: unknown; FILEMINHCHUNG?: unknown };

/** SV_Files/LayDanhSach {strDuLieu_Id} — lỗi → null (KHÔNG coi là "chưa có file") */
export async function htListFiles(duLieuId: string): Promise<HtStoredFile[] | null> {
  const userId = await htGetUserId();
  const r = await htCallGet<UpstreamFile[]>(API_HOSTS.sinhVien, 'SV_Files/LayDanhSach', {
    strDuLieu_Id: duLieuId,
    strChucNang_Id: '',
    strNguoiThucHien_Id: userId,
  });
  if (!r.Success) return null;
  if (r.Data == null) return [];
  if (!Array.isArray(r.Data)) return null;
  const out: HtStoredFile[] = [];
  for (const f of htRows<UpstreamFile>(r.Data)) {
    const path = htStr(f.FILEMINHCHUNG);
    const url = htUploadUrl(path);
    if (!path || !url) continue;
    const rawName = htStr(f.TENHIENTHI) || path;
    out.push({
      id: htStr(f.ID),
      name: rawName.substring(rawName.lastIndexOf('/') + 1) || 'File minh chứng',
      url,
    });
  }
  return out;
}

/** Lưu 1 tệp: upload tạm → copyfile (strId = duLieuId) → SV_Files/ThemMoi */
export async function htAttachFile(
  duLieuId: string,
  f: HtPickedFile,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const bad = htCheckFile(f);
  if (bad) return { ok: false, message: bad };
  let temp: string;
  try {
    temp = await uploadToTemp(f);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Không tải được file lên máy chủ' };
  }
  const userId = await htGetUserId();
  const finalName = await copyFile(temp, duLieuId);
  const r = await htCallPostForm(API_HOSTS.sinhVien, 'SV_Files/ThemMoi', {
    strDuLieu_Id: duLieuId,
    strTenHienThi: f.name,
    strThongTinMinhChung: '',
    strFileMinhChung: finalName,
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
    'keyVals[0][strKey]': finalName,
    'keyVals[0][strVal]': f.name,
  });
  if (r.Success) return { ok: true };
  return { ok: false, message: `Lỗi: ${htCleanMessage(r.Message, 'Lưu file thất bại')}` };
}

/** Lưu lần lượt nhiều tệp (tuần tự để không dồn lên máy chủ upload) */
export async function htAttachFiles(
  duLieuId: string,
  files: HtPickedFile[],
): Promise<{ saved: number; total: number; problems: string[] }> {
  const problems: string[] = [];
  let saved = 0;
  for (const f of files) {
    const r = await htAttachFile(duLieuId, f);
    if (r.ok) saved++;
    else problems.push(r.message);
  }
  return { saved, total: files.length, problems };
}

/** SV_Files/Xoa {strIds} */
export async function htDeleteFile(fileId: string): Promise<{ success: boolean; message: string }> {
  const userId = await htGetUserId();
  const r = await htCallPostForm(API_HOSTS.sinhVien, 'SV_Files/Xoa', {
    strIds: fileId,
    strNguoiThucHien_Id: userId,
    strChucNang_Id: '',
  });
  return r.Success
    ? { success: true, message: 'Xóa dữ liệu thành công!' }
    : { success: false, message: htCleanMessage(r.Message, 'Xóa thất bại') };
}
