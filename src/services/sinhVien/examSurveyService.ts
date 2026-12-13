/**
 * Khảo sát sinh viên sau ca thi — cổng SV web /congsinhvien/khaosatthi (IUNEW-SinhVien src/lib/khaosat-thi.ts).
 * Module Giám sát thi: PKG_THI_GIAMSAT, API TP_GiamSatThi_MH ở ThiPhachAPI.
 *
 *  - KiemTraKhaoSatBatBuoc  → [{ SOPHIEU }] số phiếu chưa trả lời (dùng cho nhắc ở trang chủ: demPhieuChuaTraLoi)
 *  - LayTTKhaoSatCanTraLoi  → { rsPhieu, rsCauHoi }
 *  - TraLoi_KhaoSat_CauHoi  → lưu 1 câu (Có=1/Không=0, thang 1–5; tự luận: NOIDUNG; GIATRI -1 = NULL)
 *  - HoanThanh_KhaoSat      → khóa phiếu (DB kiểm tra đủ câu bắt buộc + phiếu thuộc về người học)
 * Trường chưa có module này → API lỗi → coi như không có phiếu.
 */
import { API_HOSTS } from '../../config/apiHosts';
import { htCallMH, htGetUserId, htStr } from './htApiService';

const ACTION_COUNT = 'TP_GiamSatThi_MH/CigkLBUzIAopIC4SIDUDIDUDNC4i';
const FUNC_COUNT = 'PKG_THI_GIAMSAT.KiemTraKhaoSatBatBuoc';
const ACTION_LIST = 'TP_GiamSatThi_MH/DSA4FRUKKSAuEiA1AiAvFTMgDS4o';
const FUNC_LIST = 'PKG_THI_GIAMSAT.LayTTKhaoSatCanTraLoi';
const ACTION_ANSWER = 'TP_GiamSatThi_MH/FTMgDS4oHgopIC4SIDUeAiA0CS4o';
const FUNC_ANSWER = 'PKG_THI_GIAMSAT.TraLoi_KhaoSat_CauHoi';
const ACTION_DONE = 'TP_GiamSatThi_MH/CS4gLxUpIC8pHgopIC4SIDUP';
const FUNC_DONE = 'PKG_THI_GIAMSAT.HoanThanh_KhaoSat';

const GENERIC_ERROR = 'Không lấy được phiếu khảo sát. Vui lòng thử lại sau.';

/** 1 = Có/Không, 2 = thang điểm 1–5, 3 = tự luận */
export type SurveyQuestionType = 1 | 2 | 3;

export type SurveyQuestion = { id: string; text: string; type: SurveyQuestionType; required: boolean };

export type SurveyForm = {
  id: string;
  examDate: string;
  shift: string;
  time: string;
  room: string;
  subjectCode: string;
  subjectName: string;
  questions: SurveyQuestion[];
};

export type SurveyListResult = { ok: true; forms: SurveyForm[] } | { ok: false; message: string };
export type SurveyAnswer = { questionId: string; value: number | null; text: string };
export type SurveySubmitResult = { success: boolean; message: string };

/** Bỏ phần kỹ thuật (ORA-…) khỏi thông báo lỗi, dịch câu báo quen thuộc — như web */
function cleanMessage(m: unknown, fallback: string): string {
  const raw = htStr(m).split(' - ORA-')[0].split('ORA-')[0].trim();
  if (!raw) return fallback;
  const map: Array<[RegExp, string]> = [
    [/khong ton tai/i, 'Phiếu khảo sát không tồn tại.'],
    [/khong thuoc ve ban/i, 'Phiếu khảo sát không thuộc về bạn.'],
    [/da hoan thanh/i, 'Bạn đã hoàn thành phiếu khảo sát này.'],
  ];
  for (const [re, vi] of map) if (re.test(raw)) return vi;
  const thieu = raw.match(/chua tra loi du.*con (\d+) cau/i);
  if (thieu) return `Bạn chưa trả lời đủ các câu bắt buộc (còn ${thieu[1]} câu).`;
  return /[:;]/.test(raw) ? fallback : raw;
}

/**
 * Số phiếu khảo sát sau ca thi chưa trả lời của người đang đăng nhập (để nhắc ở trang chủ).
 * Mọi lỗi (chưa đăng nhập, trường chưa có module, mất mạng) → 0.
 */
export async function demPhieuChuaTraLoi(): Promise<number> {
  try {
    const userId = await htGetUserId();
    if (!userId) return 0;
    const r = await htCallMH<Array<{ SOPHIEU?: unknown }>>(API_HOSTS.thiPhach, ACTION_COUNT, { func: FUNC_COUNT });
    if (!r.Success || !Array.isArray(r.Data)) return 0;
    const n = Number(r.Data[0]?.SOPHIEU ?? 0);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

type UpstreamForm = {
  ID?: unknown;
  NGAYTHI?: unknown;
  THI_GIAMSAT_KS_MAU_ID?: unknown;
  TENCATHI?: unknown;
  THOIGIAN?: unknown;
  TENPHONGHOC?: unknown;
  MAHOCPHAN?: unknown;
  TENHOCPHAN?: unknown;
};
type UpstreamQuestion = {
  ID?: unknown;
  TEN?: unknown;
  LOAICAUHOI?: unknown;
  BATBUOC?: unknown;
  THI_GIAMSAT_KS_MAU_ID?: unknown;
};
type UpstreamList = {
  rsPhieu?: UpstreamForm[];
  rsPhieuOUTRefCur?: UpstreamForm[];
  rsCauHoi?: UpstreamQuestion[];
  rsCauHoiOUTRefCur?: UpstreamQuestion[];
};

export async function getPendingSurveys(): Promise<SurveyListResult> {
  const userId = await htGetUserId();
  if (!userId) return { ok: false, message: GENERIC_ERROR };
  const r = await htCallMH<UpstreamList>(API_HOSTS.thiPhach, ACTION_LIST, { func: FUNC_LIST });
  if (!r.Success) return { ok: false, message: cleanMessage(r.Message, GENERIC_ERROR) };
  const d = (r.Data && typeof r.Data === 'object' ? r.Data : {}) as UpstreamList;
  const forms = d.rsPhieu ?? d.rsPhieuOUTRefCur ?? [];
  const qs = d.rsCauHoi ?? d.rsCauHoiOUTRefCur ?? [];
  const byTemplate = new Map<string, SurveyQuestion[]>();
  for (const q of Array.isArray(qs) ? qs : []) {
    const id = htStr(q.ID);
    if (!id) continue;
    const t = Number(q.LOAICAUHOI);
    const key = htStr(q.THI_GIAMSAT_KS_MAU_ID);
    const list = byTemplate.get(key) ?? [];
    list.push({ id, text: htStr(q.TEN), type: t === 2 || t === 3 ? t : 1, required: htStr(q.BATBUOC) !== '0' });
    byTemplate.set(key, list);
  }
  return {
    ok: true,
    forms: (Array.isArray(forms) ? forms : [])
      .map((f) => ({
        id: htStr(f.ID),
        examDate: htStr(f.NGAYTHI),
        shift: htStr(f.TENCATHI),
        time: htStr(f.THOIGIAN),
        room: htStr(f.TENPHONGHOC),
        subjectCode: htStr(f.MAHOCPHAN),
        subjectName: htStr(f.TENHOCPHAN),
        questions: byTemplate.get(htStr(f.THI_GIAMSAT_KS_MAU_ID)) ?? [],
      }))
      .filter((f) => f.id),
  };
}

/**
 * Lưu toàn bộ câu trả lời của 1 phiếu rồi hoàn thành (khóa phiếu). Phiếu phải còn trong danh sách
 * cần trả lời của chính người học (DB cũng kiểm tra lại).
 */
export async function submitSurvey(formId: string, answers: SurveyAnswer[]): Promise<SurveySubmitResult> {
  const list = await getPendingSurveys();
  if (!list.ok) return { success: false, message: list.message };
  const form = list.forms.find((f) => f.id === formId);
  if (!form) return { success: false, message: 'Phiếu khảo sát không còn trong danh sách cần trả lời.' };

  const valid = new Map(form.questions.map((q) => [q.id, q]));
  for (const a of answers) {
    const q = valid.get(a.questionId);
    if (!q) continue;
    let value = -1;
    if (q.type === 1 && (a.value === 0 || a.value === 1)) value = a.value;
    if (q.type === 2 && a.value != null && a.value >= 1 && a.value <= 5) value = Math.round(a.value);
    const text = q.type === 3 ? a.text.trim().slice(0, 2000) : '';
    if (value < 0 && !text) continue;
    const r = await htCallMH(API_HOSTS.thiPhach, ACTION_ANSWER, {
      func: FUNC_ANSWER,
      strThi_GiamSat_KhaoSat_SV_Id: formId,
      strCauHoi_Id: q.id,
      dGiaTri: value,
      strNoiDung: text,
    });
    if (!r.Success) return { success: false, message: cleanMessage(r.Message, 'Không lưu được câu trả lời.') };
  }

  const done = await htCallMH(API_HOSTS.thiPhach, ACTION_DONE, {
    func: FUNC_DONE,
    strThi_GiamSat_KhaoSat_SV_Id: formId,
  });
  if (!done.Success) return { success: false, message: cleanMessage(done.Message, 'Không gửi được phiếu.') };
  return { success: true, message: 'Đã gửi phiếu khảo sát. Cảm ơn bạn!' };
}
