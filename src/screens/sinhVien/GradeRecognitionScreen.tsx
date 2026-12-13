/**
 * Đăng ký công nhận điểm — cổng SV web /congsinhvien/hoctap/congnhandiem
 * (IUNEW-SinhVien: hoctap/congnhandiem/_components/*, src/lib/congnhandiem.ts).
 *
 * Chọn kế hoạch + chương trình → bảng học phần; tích các học phần chưa đăng ký → "Đăng ký" mở vùng
 * nhập (loại chứng chỉ → loại công nhận → cơ sở đào tạo, ngày cấp/hết hạn, kết quả…) kèm file minh chứng
 * chung (bắt buộc); bấm "Đăng ký"/"Đã đăng ký" ở 1 học phần → hộp xem/sửa/xóa đăng ký.
 * (Trang dangkyhoc/congnhandiemv3 là màn khác: GradeRecognitionV3Screen.)
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import * as WebBrowser from 'expo-web-browser';
import {
  EMPTY_CN_FORM,
  deleteCnDetail,
  deleteCnFile,
  getCertCategories,
  getCnDetail,
  getCnFiles,
  getLocations,
  getLocationsByType,
  getPlans,
  getPrograms,
  getRecognitionTypesByCert,
  getRecognitionTypesDM,
  getRegisterRows,
  getSubjects,
  pickInitial,
  saveCnDetail,
  saveCnRegistrations,
  uploadCnFiles,
  type CnForm,
  type CnRegisterRow,
  type HtOption,
  type HtPickedFile,
  type HtStoredFile,
  type PlanOption,
  type RecognitionSubject,
} from '../../services/sinhVien/gradeRecognitionService';
import { htCheckFile, htPickDocuments, htPickImages } from '../../services/sinhVien/htUploadService';
import { htIsValidDmy } from '../../services/sinhVien/htApiService';

const HET_HIEU_LUC = 'Hết hiệu lực';
const BLUE = '#1E40AF';

/** Web cũ: đã đăng ký (DADANGKYCONGNHAN) và tình trạng khác "Hết hiệu lực" → không cho tích */
function isRegistered(s: RecognitionSubject): boolean {
  return s.registered && s.tinhTrangTen !== HET_HIEU_LUC;
}

// =====================================================================
// Ô chọn (mở danh sách dạng sheet, có ô tìm khi danh sách dài)
// =====================================================================

export type SelectFieldProps = {
  label?: string;
  value: string;
  options: HtOption[];
  placeholder: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  /** Có mục trống đầu danh sách để bỏ chọn */
  allowEmpty?: boolean;
};

export function SelectField({ label, value, options, placeholder, onChange, disabled, allowEmpty }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = options.find((o) => o.id === value);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.name.toLowerCase().includes(t)) : options;
  }, [options, q]);
  const data = allowEmpty ? [{ id: '', name: placeholder }, ...filtered] : filtered;
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.select, disabled && styles.disabled]}
        onPress={() => {
          setQ('');
          setOpen(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
      >
        <Text style={[styles.selectText, !current && styles.placeholderText]} numberOfLines={2}>
          {current ? current.name : placeholder}
        </Text>
        <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label || placeholder}</Text>
            {options.length > 8 ? (
              <TextInput
                style={styles.input}
                placeholder="Tìm kiếm…"
                placeholderTextColor="#9CA3AF"
                value={q}
                onChangeText={setQ}
              />
            ) : null}
            <FlatList
              data={data}
              keyExtractor={(it, i) => `${it.id}_${i}`}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.sheetItem}
                  onPress={() => {
                    setOpen(false);
                    onChange(item.id);
                  }}
                >
                  <Text style={[styles.sheetItemText, !item.id && styles.placeholderText]}>{item.name}</Text>
                  {item.id === value && item.id ? <MaterialIcons name="check" size={20} color="#3B82F6" /> : null}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              ListEmptyComponent={<Text style={styles.emptyInline}>Không có dữ liệu</Text>}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  disabled,
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'numbers-and-punctuation';
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMultiline, disabled && styles.disabled]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        editable={!disabled}
        keyboardType={keyboardType}
        multiline={multiline}
      />
    </View>
  );
}

// =====================================================================
// File minh chứng (SV_Files, khoá "CongNhan" + kế hoạch + mã người học)
// =====================================================================

type EvidenceState = {
  files: HtStoredFile[];
  pending: HtPickedFile[];
  loading: boolean;
  deletingId: string;
  hasAny: boolean;
  pick: (source: 'document' | 'image' | 'camera') => Promise<void>;
  removePending: (index: number) => void;
  remove: (file: HtStoredFile) => void;
  uploadPending: () => Promise<{ saved: number; total: number; problems: string[] }>;
};

/** Giống use-evidence-files.ts của web: file chọn mới chỉ gửi khi bấm Đăng ký / Lưu */
function useEvidenceFiles(planId: string): EvidenceState {
  const [files, setFiles] = useState<HtStoredFile[]>([]);
  const [pending, setPending] = useState<HtPickedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getCnFiles(planId);
      if (r.ok) setFiles(r.items);
      else Alert.alert('Thông báo', r.message);
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không tải được danh sách file minh chứng.');
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const pick = async (source: 'document' | 'image' | 'camera') => {
    try {
      const list =
        source === 'document' ? await htPickDocuments(true) : await htPickImages(source === 'camera' ? 'camera' : 'library');
      if (list.length === 0) return;
      // uploadfile.js: một file sai → báo và bỏ cả lượt chọn
      for (const f of list) {
        const bad = htCheckFile(f);
        if (bad) {
          Alert.alert('File không hợp lệ', bad);
          return;
        }
      }
      setPending((cur) => [...cur, ...list.filter((f) => !cur.some((x) => x.name === f.name && x.size === f.size))]);
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không chọn được file');
    }
  };

  const remove = (file: HtStoredFile) => {
    Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn xóa dữ liệu?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(file.id);
          try {
            const r = await deleteCnFile(file.id);
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Xóa thất bại. Vui lòng thử lại.');
              return;
            }
            setFiles((cur) => cur.filter((f) => f.id !== file.id));
          } catch (e) {
            Alert.alert('Lỗi', e instanceof Error ? e.message : 'Xóa thất bại');
          } finally {
            setDeletingId('');
          }
        },
      },
    ]);
  };

  const uploadPending = async () => {
    if (pending.length === 0) return { saved: 0, total: 0, problems: [] };
    const r = await uploadCnFiles(planId, pending);
    setPending([]);
    void reload();
    return r;
  };

  return {
    files,
    pending,
    loading,
    deletingId,
    hasAny: files.length + pending.length > 0,
    pick,
    removePending: (i: number) => setPending((cur) => cur.filter((_, k) => k !== i)),
    remove,
    uploadPending,
  };
}

function EvidenceBox({ ev, disabled, title }: { ev: EvidenceState; disabled: boolean; title: string }) {
  return (
    <View style={styles.evidenceBox}>
      <Text style={styles.fieldLabel}>{title} <Text style={styles.required}>*</Text></Text>
      {ev.loading ? (
        <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 8 }} />
      ) : ev.files.length === 0 && ev.pending.length === 0 ? (
        <Text style={styles.emptyInline}>Chưa có file minh chứng</Text>
      ) : null}
      {ev.files.map((f) => (
        <View key={f.id} style={styles.fileRow}>
          <MaterialIcons name="insert-drive-file" size={18} color="#3B82F6" />
          <TouchableOpacity style={{ flex: 1 }} onPress={() => void WebBrowser.openBrowserAsync(f.url)}>
            <Text style={styles.fileLink} numberOfLines={1}>{f.name}</Text>
          </TouchableOpacity>
          {ev.deletingId === f.id ? (
            <ActivityIndicator size="small" color="#DC2626" />
          ) : (
            <TouchableOpacity onPress={() => ev.remove(f)} disabled={disabled} accessibilityLabel={`Xóa ${f.name}`}>
              <MaterialIcons name="delete-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          )}
        </View>
      ))}
      {ev.pending.map((f, i) => (
        <View key={`${f.name}_${i}`} style={[styles.fileRow, styles.fileRowPending]}>
          <MaterialIcons name="schedule" size={18} color="#D97706" />
          <Text style={[styles.fileName, { flex: 1 }]} numberOfLines={1}>{f.name} (chờ gửi)</Text>
          <TouchableOpacity onPress={() => ev.removePending(i)} disabled={disabled} accessibilityLabel={`Bỏ ${f.name}`}>
            <MaterialIcons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>
      ))}
      <View style={styles.fileActions}>
        <TouchableOpacity style={styles.fileBtn} onPress={() => void ev.pick('document')} disabled={disabled}>
          <MaterialIcons name="attach-file" size={16} color="#1E40AF" />
          <Text style={styles.fileBtnText}>Chọn tệp</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.fileBtn} onPress={() => void ev.pick('image')} disabled={disabled}>
          <MaterialIcons name="photo-library" size={16} color="#1E40AF" />
          <Text style={styles.fileBtnText}>Chọn ảnh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.fileBtn} onPress={() => void ev.pick('camera')} disabled={disabled}>
          <MaterialIcons name="photo-camera" size={16} color="#1E40AF" />
          <Text style={styles.fileBtnText}>Chụp ảnh</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>PDF, Word, Excel, PowerPoint hoặc ảnh, tối đa 5MB/file. File được gửi khi bấm Đăng ký / Lưu.</Text>
    </View>
  );
}

function uploadSummary(up: { saved: number; total: number; problems: string[] }): string {
  if (up.total === 0) return '';
  if (up.saved === up.total) return `Đã lưu ${up.saved} file minh chứng.`;
  return up.problems[0] ?? `Đã lưu ${up.saved}/${up.total} file minh chứng.`;
}

// =====================================================================
// Các ô nhập của 1 đăng ký (dùng cho vùng đăng ký và hộp chi tiết)
// =====================================================================

function CnFormFields({
  form,
  onField,
  onRecTypeChange,
  recTypes,
  locations,
  disabled,
  locationPlaceholder,
}: {
  form: CnForm;
  onField: <K extends keyof CnForm>(key: K, v: CnForm[K]) => void;
  onRecTypeChange: (v: string) => void;
  recTypes: HtOption[];
  locations: HtOption[];
  disabled: boolean;
  locationPlaceholder: string;
}) {
  return (
    <>
      <SelectField
        label="Loại công nhận"
        value={form.recognitionTypeId}
        options={recTypes}
        placeholder="Chọn loại"
        onChange={onRecTypeChange}
        disabled={disabled}
        allowEmpty
      />
      <SelectField
        label="Cơ sở đào tạo (nơi cấp)"
        value={form.locationId}
        options={locations}
        placeholder={locationPlaceholder}
        onChange={(v) => onField('locationId', v)}
        disabled={disabled || locations.length === 0}
        allowEmpty
      />
      <View style={styles.inlineRow}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Ngày được cấp"
            value={form.issueDate}
            onChange={(v) => onField('issueDate', v)}
            placeholder="dd/mm/yyyy"
            disabled={disabled}
            keyboardType="numbers-and-punctuation"
          />
        </View>
        <View style={{ width: 10 }} />
        <View style={{ flex: 1 }}>
          <TextField
            label="Ngày hết hạn"
            value={form.expiryDate}
            onChange={(v) => onField('expiryDate', v)}
            placeholder="dd/mm/yyyy"
            disabled={disabled}
            keyboardType="numbers-and-punctuation"
          />
        </View>
      </View>
      <TextField
        label="Kết quả được công nhận ở ngoài"
        value={form.result}
        onChange={(v) => onField('result', v)}
        disabled={disabled}
      />
      <TextField
        label="Tên học phần/Tên chứng chỉ đã công nhận"
        value={form.subjectInfo}
        onChange={(v) => onField('subjectInfo', v)}
        disabled={disabled}
      />
      <View style={styles.inlineRow}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Số tín chỉ"
            value={form.credits}
            onChange={(v) => onField('credits', v)}
            disabled={disabled}
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ width: 10 }} />
        <View style={{ flex: 1 }}>
          <TextField
            label="Hệ đào tạo"
            value={form.trainingSystem}
            onChange={(v) => onField('trainingSystem', v)}
            disabled={disabled}
          />
        </View>
      </View>
      <TextField label="Ghi chú" value={form.note} onChange={(v) => onField('note', v)} disabled={disabled} multiline />
    </>
  );
}

// =====================================================================
// Vùng đăng ký (zoneEdit của web cũ)
// =====================================================================

type RegisterCtx = { planId: string; programId: string; subjectIds: string[] };

function RegisterModal({
  ctx,
  certCategories,
  recTypesDM,
  onClose,
  onSaved,
}: {
  ctx: RegisterCtx;
  certCategories: HtOption[];
  recTypesDM: HtOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const ev = useEvidenceFiles(ctx.planId);
  const [rows, setRows] = useState<CnRegisterRow[]>([]);
  const [forms, setForms] = useState<Record<string, CnForm>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [certCategoryId, setCertCategoryId] = useState('');
  const [recTypes, setRecTypes] = useState<HtOption[]>(recTypesDM);
  const [locationsByType, setLocationsByType] = useState<Record<string, HtOption[]>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getRegisterRows(ctx.subjectIds)
      .then((r) => {
        if (cancelled) return;
        if (!r.ok) {
          setLoadError(r.message);
          return;
        }
        setRows(r.items);
        setForms(Object.fromEntries(r.items.map((x) => [x.id, { ...EMPTY_CN_FORM }])));
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Không tải được danh sách học phần đăng ký.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ctx.subjectIds]);

  const setField = (rowId: string) => <K extends keyof CnForm>(key: K, value: CnForm[K]) => {
    setForms((cur) => ({ ...cur, [rowId]: { ...(cur[rowId] ?? EMPTY_CN_FORM), [key]: value } }));
  };

  /** dropSearch_LoaiChungChi → đổi danh sách loại công nhận, xoá loại + cơ sở đã chọn */
  const onCertCategoryChange = async (v: string) => {
    setCertCategoryId(v);
    try {
      const r = await getRecognitionTypesByCert(v);
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setRecTypes(r.items);
      setForms((cur) =>
        Object.fromEntries(Object.entries(cur).map(([id, f]) => [id, { ...f, recognitionTypeId: '', locationId: '' }])),
      );
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không tải được danh sách loại công nhận.');
    }
  };

  /** .dropLoaiCongNhan → nạp cơ sở đào tạo của loại công nhận (1 lần mỗi loại) */
  const onRecTypeChange = (rowId: string) => async (v: string) => {
    setForms((cur) => ({
      ...cur,
      [rowId]: { ...(cur[rowId] ?? EMPTY_CN_FORM), recognitionTypeId: v, locationId: '' },
    }));
    if (!v || locationsByType[v]) return;
    try {
      const r = await getLocationsByType(v);
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setLocationsByType((cur) => ({ ...cur, [v]: r.items }));
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không tải được danh sách cơ sở đào tạo.');
    }
  };

  const doRegister = async () => {
    setSaving(true);
    try {
      const r = await saveCnRegistrations(
        ctx.planId,
        rows.map((row) => ({ subjectId: row.id, form: forms[row.id] ?? EMPTY_CN_FORM })),
      );
      // Web cũ gọi saveFiles cùng lúc với lưu từng dòng
      const up = await ev.uploadPending();
      const fileMsg = uploadSummary(up);
      if (!r.success) {
        Alert.alert('Đăng ký không thành công', [r.message, fileMsg].filter(Boolean).join('\n'));
        return;
      }
      const head = `Đăng ký thành công ${r.succeeded}/${r.total} học phần`;
      const extra = r.succeeded < r.total && r.message ? `. ${r.message}` : '';
      Alert.alert(r.succeeded === r.total ? 'Thành công' : 'Thông báo', [head + extra, fileMsg].filter(Boolean).join('\n'));
      if (r.succeeded > 0) onSaved();
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Đăng ký không thành công.');
    } finally {
      setSaving(false);
    }
  };

  const register = () => {
    if (!ev.hasAny) {
      Alert.alert('Thông báo', 'Bạn cần tải file minh chứng lên');
      return;
    }
    if (rows.length === 0) {
      Alert.alert('Thông báo', 'Vui lòng chọn học phần?');
      return;
    }
    const bad = rows.find((r) => {
      const f = forms[r.id] ?? EMPTY_CN_FORM;
      return !htIsValidDmy(f.issueDate) || !htIsValidDmy(f.expiryDate);
    });
    if (bad) {
      Alert.alert('Thông báo', `Học phần ${bad.code}: ngày được cấp / ngày hết hạn phải theo định dạng dd/mm/yyyy`);
      return;
    }
    Alert.alert('Xác nhận', `Đăng ký công nhận điểm cho ${rows.length} học phần?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng ký', onPress: () => void doRegister() },
    ]);
  };

  const busy = saving || loading;

  return (
    <Modal visible animationType="slide" onRequestClose={() => !saving && onClose()}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} disabled={saving} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color={BLUE} />
          </TouchableOpacity>
          <Text style={styles.modalHeaderTitle}>Đăng ký công nhận điểm</Text>
          <View style={styles.backButton} />
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <SelectField
              label="Loại chứng chỉ"
              value={certCategoryId}
              options={certCategories}
              placeholder="Chọn loại chứng chỉ"
              onChange={(v) => void onCertCategoryChange(v)}
              disabled={busy}
              allowEmpty
            />
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.loadingText}>Đang tải dữ liệu…</Text>
              </View>
            ) : loadError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{loadError}</Text>
              </View>
            ) : rows.length === 0 ? (
              <Text style={styles.emptyInline}>Không có học phần nào để đăng ký công nhận</Text>
            ) : (
              rows.map((row, i) => {
                const f = forms[row.id] ?? EMPTY_CN_FORM;
                const locs = f.recognitionTypeId ? locationsByType[f.recognitionTypeId] ?? [] : [];
                return (
                  <View key={row.id} style={styles.card}>
                    <Text style={styles.cardTitle}>
                      {i + 1}. {row.code} - {row.name}
                    </Text>
                    <CnFormFields
                      form={f}
                      onField={setField(row.id)}
                      onRecTypeChange={(v) => void onRecTypeChange(row.id)(v)}
                      recTypes={recTypes}
                      locations={locs}
                      disabled={saving}
                      locationPlaceholder={f.recognitionTypeId ? 'Chọn cơ sở' : '— Chọn loại công nhận trước —'}
                    />
                  </View>
                );
              })
            )}
            <EvidenceBox ev={ev} disabled={busy} title="Các file dữ liệu chứng minh (bảng điểm, chứng chỉ...)" />
          </ScrollView>
        </KeyboardAvoidingView>
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.primaryBtn, styles.successBtn, (busy || rows.length === 0) && styles.disabled]}
            onPress={register}
            disabled={busy || rows.length === 0}
          >
            {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="how-to-reg" size={18} color="#FFFFFF" />}
            <Text style={styles.primaryBtnText}>Đăng ký</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// =====================================================================
// Hộp "Xem thông tin đăng ký công nhận điểm"
// =====================================================================

function DetailModal({
  planId,
  subject,
  certCategories,
  recTypesDM,
  locations,
  onClose,
  onChanged,
}: {
  planId: string;
  subject: RecognitionSubject;
  certCategories: HtOption[];
  recTypesDM: HtOption[];
  locations: HtOption[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const ev = useEvidenceFiles(planId);
  const [form, setForm] = useState<CnForm>(EMPTY_CN_FORM);
  const [certCategoryId, setCertCategoryId] = useState('');
  const [recTypes, setRecTypes] = useState<HtOption[]>(recTypesDM);
  const [locationOptions, setLocationOptions] = useState<HtOption[]>(locations);
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  /** getDetail_CongNhanDiem → nạp lại loại công nhận theo loại chứng chỉ + cơ sở theo loại công nhận */
  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getCnDetail(planId, subject.subjectId);
      if (!r.ok) {
        setLoadError(r.message);
        return;
      }
      setLoadError('');
      const d = r.detail;
      if (!d) {
        setExists(false);
        return;
      }
      const [types, locs] = await Promise.all([
        getRecognitionTypesByCert(d.certCategoryId),
        d.recognitionTypeId ? getLocationsByType(d.recognitionTypeId) : Promise.resolve(null),
      ]);
      if (types.ok) setRecTypes(types.items);
      if (locs && locs.ok) setLocationOptions(locs.items);
      setCertCategoryId(d.certCategoryId);
      setForm({
        recognitionTypeId: d.recognitionTypeId,
        locationId: d.locationId,
        issueDate: d.issueDate,
        expiryDate: d.expiryDate,
        result: d.result,
        subjectInfo: d.subjectInfo,
        credits: d.credits,
        trainingSystem: d.trainingSystem,
        note: d.note,
      });
      setExists(Boolean(d.id));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Không tải được thông tin đăng ký.');
    } finally {
      setLoading(false);
    }
  }, [planId, subject.subjectId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const onField = <K extends keyof CnForm>(key: K, v: CnForm[K]) => setForm((f) => ({ ...f, [key]: v }));

  const onCertCategoryChange = async (v: string) => {
    setCertCategoryId(v);
    try {
      const r = await getRecognitionTypesByCert(v);
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setRecTypes(r.items);
      setForm((f) => (r.items.some((x) => x.id === f.recognitionTypeId) ? f : { ...f, recognitionTypeId: '' }));
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không tải được danh sách loại công nhận.');
    }
  };

  const onRecTypeChange = async (v: string) => {
    setForm((f) => ({ ...f, recognitionTypeId: v, locationId: '' }));
    if (!v) return;
    try {
      const r = await getLocationsByType(v);
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setLocationOptions(r.items);
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không tải được danh sách cơ sở đào tạo.');
    }
  };

  const doSave = async () => {
    setSaving(true);
    try {
      const r = await saveCnDetail(planId, subject.subjectId, form);
      const up = await ev.uploadPending();
      const fileMsg = uploadSummary(up);
      if (r.success) {
        Alert.alert('Thành công', [r.message || 'Lưu thành công!', fileMsg].filter(Boolean).join('\n'));
        onChanged();
        void loadDetail();
      } else {
        Alert.alert('Lưu không thành công', [r.message, fileMsg].filter(Boolean).join('\n'));
      }
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Lưu không thành công.');
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (!ev.hasAny) {
      Alert.alert('Thông báo', 'Bạn cần tải file minh chứng lên');
      return;
    }
    if (!htIsValidDmy(form.issueDate) || !htIsValidDmy(form.expiryDate)) {
      Alert.alert('Thông báo', 'Ngày được cấp / ngày hết hạn phải theo định dạng dd/mm/yyyy');
      return;
    }
    Alert.alert('Xác nhận', 'Lưu thông tin đăng ký công nhận điểm cho học phần này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu', onPress: () => void doSave() },
    ]);
  };

  const remove = () => {
    Alert.alert('Xác nhận', 'Bạn có chắc chắn xóa dữ liệu không?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await deleteCnDetail(planId, subject.subjectId);
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Xóa không thành công.');
              return;
            }
            Alert.alert('Thành công', 'Xóa dữ liệu thành công!');
            onChanged();
            onClose();
          } catch (e) {
            Alert.alert('Lỗi', e instanceof Error ? e.message : 'Xóa không thành công.');
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const busy = saving || loading;

  return (
    <Modal visible animationType="slide" onRequestClose={() => !saving && onClose()}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} disabled={saving} style={styles.backButton}>
            <MaterialIcons name="close" size={24} color={BLUE} />
          </TouchableOpacity>
          <Text style={styles.modalHeaderTitle} numberOfLines={1}>Thông tin đăng ký công nhận</Text>
          <View style={styles.backButton} />
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.subjectLine}>
              Học phần đăng ký công nhận kết quả:{' '}
              <Text style={styles.bold}>{subject.subjectCode} - {subject.subjectName}</Text>
            </Text>
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.loadingText}>Đang tải dữ liệu…</Text>
              </View>
            ) : loadError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{loadError}</Text>
              </View>
            ) : (
              <>
                <EvidenceBox ev={ev} disabled={busy} title="Các file dữ liệu chứng minh (bảng điểm, kết quả...)" />
                <View style={styles.card}>
                  <SelectField
                    label="Loại chứng chỉ"
                    value={certCategoryId}
                    options={certCategories}
                    placeholder="Chọn loại chứng chỉ"
                    onChange={(v) => void onCertCategoryChange(v)}
                    disabled={busy}
                    allowEmpty
                  />
                  <CnFormFields
                    form={form}
                    onField={onField}
                    onRecTypeChange={(v) => void onRecTypeChange(v)}
                    recTypes={recTypes}
                    locations={locationOptions}
                    disabled={busy}
                    locationPlaceholder="Chọn cơ sở"
                  />
                </View>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
        {!loading && !loadError ? (
          <View style={[styles.footer, styles.footerRow]}>
            {exists ? (
              <TouchableOpacity style={[styles.outlineBtn, busy && styles.disabled]} onPress={remove} disabled={busy}>
                <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
                <Text style={styles.outlineBtnText}>Xóa</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }, busy && styles.disabled]} onPress={save} disabled={busy}>
              {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="save" size={18} color="#FFFFFF" />}
              <Text style={styles.primaryBtnText}>Lưu</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

// =====================================================================
// Màn chính
// =====================================================================

const GradeRecognitionScreen = () => {
  const navigation = useNavigation();
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState('');
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [programs, setPrograms] = useState<PlanOption[]>([]);
  const [certCategories, setCertCategories] = useState<HtOption[]>([]);
  const [recTypesDM, setRecTypesDM] = useState<HtOption[]>([]);
  const [locations, setLocations] = useState<HtOption[]>([]);
  const [planId, setPlanId] = useState('');
  const [programId, setProgramId] = useState('');
  /** Chương trình của bảng đang hiển thị (dùng khi đăng ký — không lấy ô chọn đang đổi dở) */
  const [tableProgramId, setTableProgramId] = useState('');
  const [subjects, setSubjects] = useState<RecognitionSubject[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [registerCtx, setRegisterCtx] = useState<RegisterCtx | null>(null);
  const [detailSubject, setDetailSubject] = useState<RecognitionSubject | null>(null);

  /** getList_HocPhan — notify: bấm "Xem" thì báo khi không có kết quả */
  const loadSubjects = useCallback(async (program: string, notify = false) => {
    if (!program) {
      Alert.alert('Thông báo', 'Vui lòng chọn chương trình');
      return;
    }
    setLoading(true);
    setChecked(new Set());
    try {
      const r = await getSubjects(program, null);
      setSearched(true);
      if (!r.ok) {
        setSubjects([]);
        setTableProgramId('');
        setLoadError(r.message);
        return;
      }
      setLoadError('');
      setSubjects(r.items);
      setTableProgramId(program);
      if (notify && r.items.length === 0) Alert.alert('Thông báo', 'Không tìm thấy học phần nào');
    } catch (e) {
      setSubjects([]);
      setTableProgramId('');
      setLoadError(e instanceof Error ? e.message : 'Không tải được danh sách học phần.');
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setBootError('');
    try {
      const [p, pr, cc, rt, loc] = await Promise.all([
        getPlans(),
        getPrograms(),
        getCertCategories(),
        getRecognitionTypesDM(),
        getLocations(),
      ]);
      const planList = p.ok ? p.items : [];
      const programList = pr.ok ? pr.items : [];
      if (!p.ok && !pr.ok) setBootError(p.message);
      setPlans(planList);
      setPrograms(programList);
      setCertCategories(cc);
      setRecTypesDM(rt);
      setLocations(loc);
      // loadToCombo_data({selectOne}) chọn sẵn → web cũ tải luôn bảng học phần
      setPlanId((cur) => cur || pickInitial(planList));
      const initialProgram = pickInitial(programList);
      setProgramId((cur) => cur || initialProgram);
      if (initialProgram) await loadSubjects(initialProgram);
    } catch (e) {
      setBootError(e instanceof Error ? e.message : 'Không tải được dữ liệu');
    } finally {
      setBooting(false);
    }
  }, [loadSubjects]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (tableProgramId || programId) await loadSubjects(tableProgramId || programId);
    else await bootstrap();
    setRefreshing(false);
  };

  const onProgramChange = (v: string) => {
    if (v === programId) return;
    setProgramId(v);
    if (v) void loadSubjects(v);
  };

  const toggle = (id: string) => {
    setChecked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openRegister = () => {
    if (!planId) {
      Alert.alert('Thông báo', 'Bạn cần chọn kế hoạch');
      return;
    }
    const ids = subjects.filter((s) => checked.has(s.subjectId) && !isRegistered(s)).map((s) => s.subjectId);
    if (ids.length === 0 || !tableProgramId) {
      Alert.alert('Thông báo', 'Vui lòng chọn học phần?');
      return;
    }
    setRegisterCtx({ planId, programId: tableProgramId, subjectIds: ids });
  };

  const openDetail = (s: RecognitionSubject) => {
    if (!planId) {
      Alert.alert('Thông báo', 'Bạn cần chọn kế hoạch');
      return;
    }
    setDetailSubject(s);
  };

  const emptyMessage = loadError
    ? loadError
    : searched
    ? 'Không tìm thấy học phần nào trong chương trình đã chọn'
    : 'Hãy chọn chương trình rồi bấm Xem để tải danh sách học phần.';

  const renderSubject = ({ item: s, index }: { item: RecognitionSubject; index: number }) => {
    const done = isRegistered(s);
    const isChecked = checked.has(s.subjectId);
    return (
      <View style={styles.card}>
        <View style={styles.subjectTop}>
          {!done ? (
            <TouchableOpacity
              onPress={() => toggle(s.subjectId)}
              style={styles.checkbox}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isChecked }}
              accessibilityLabel={`Chọn đăng ký công nhận ${s.subjectName}`}
            >
              <MaterialIcons name={isChecked ? 'check-box' : 'check-box-outline-blank'} size={24} color={isChecked ? '#3B82F6' : '#9CA3AF'} />
            </TouchableOpacity>
          ) : (
            <View style={styles.checkbox}>
              <MaterialIcons name="verified" size={22} color="#16A34A" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.subjectName}>
              {index + 1}. {s.subjectName}
            </Text>
            <Text style={styles.subjectMeta}>
              {s.subjectCode} · {s.credits || '—'} tín chỉ
            </Text>
          </View>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Kết quả đã tích lũy</Text>
          <Text style={styles.kvValue}>{s.currentResult || '—'}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Kết quả đã được công nhận mới</Text>
          <Text style={[styles.kvValue, { color: '#EA580C' }]}>{s.newResult || '—'}</Text>
        </View>
        {s.tinhTrangTen && s.tinhTrangTen !== HET_HIEU_LUC ? (
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Tình trạng</Text>
            <Text style={styles.kvValue}>{s.tinhTrangTen}</Text>
          </View>
        ) : null}
        <TouchableOpacity style={[styles.linkBtn, done && styles.linkBtnDone]} onPress={() => openDetail(s)}>
          <MaterialIcons name={done ? 'visibility' : 'edit-note'} size={16} color={done ? '#16A34A' : '#3B82F6'} />
          <Text style={[styles.linkBtnText, done && { color: '#16A34A' }]}>{done ? 'Đã đăng ký' : 'Đăng ký'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', BLUE]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký công nhận điểm</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      {booting ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải dữ liệu…</Text>
        </View>
      ) : (
        <FlatList
          data={loading ? [] : subjects}
          keyExtractor={(s, i) => s.subjectId || s.id || String(i)}
          renderItem={renderSubject}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
          ListHeaderComponent={
            <>
              {bootError ? (
                <View style={styles.errorBox}>
                  <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                  <Text style={styles.errorText}>{bootError}</Text>
                </View>
              ) : null}
              <View style={styles.filterCard}>
                <SelectField
                  label="Kế hoạch công nhận điểm"
                  value={planId}
                  options={plans}
                  placeholder={plans.length === 0 ? '— Không tìm thấy dữ liệu —' : 'Chọn kế hoạch'}
                  onChange={setPlanId}
                  allowEmpty
                />
                <SelectField
                  label="Chương trình"
                  value={programId}
                  options={programs}
                  placeholder={programs.length === 0 ? '— Không tìm thấy dữ liệu —' : 'Chọn chương trình'}
                  onChange={onProgramChange}
                  allowEmpty
                />
                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1 }, loading && styles.disabled]}
                    onPress={() => void loadSubjects(programId, true)}
                    disabled={loading}
                  >
                    <MaterialIcons name="table-view" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Xem</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, styles.successBtn, { flex: 1 }, loading && styles.disabled]}
                    onPress={openRegister}
                    disabled={loading}
                  >
                    <MaterialIcons name="how-to-reg" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      Đăng ký{checked.size > 0 ? ` (${checked.size})` : ''}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.hint}>Tích các học phần chưa đăng ký rồi bấm Đăng ký.</Text>
              </View>
              {loading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                  <Text style={styles.loadingText}>Đang tải học phần…</Text>
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            loading ? null : (
              <View style={styles.emptyBox}>
                <MaterialIcons name={loadError ? 'error-outline' : 'inbox'} size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>{emptyMessage}</Text>
              </View>
            )
          }
        />
      )}

      {registerCtx ? (
        <RegisterModal
          ctx={registerCtx}
          certCategories={certCategories}
          recTypesDM={recTypesDM}
          onClose={() => setRegisterCtx(null)}
          onSaved={() => {
            setRegisterCtx(null);
            void loadSubjects(registerCtx.programId);
          }}
        />
      ) : null}

      {detailSubject ? (
        <DetailModal
          planId={planId}
          subject={detailSubject}
          certCategories={certCategories}
          recTypesDM={recTypesDM}
          locations={locations}
          onClose={() => setDetailSubject(null)}
          onChanged={() => void loadSubjects(tableProgramId)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  listContent: { padding: 12, paddingBottom: 32 },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginBottom: 8 },
  subjectTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  checkbox: { width: 32, alignItems: 'center', paddingTop: 1 },
  subjectName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  subjectMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  subjectLine: { fontSize: 13, color: '#4B5563', marginBottom: 12, lineHeight: 19 },
  bold: { fontWeight: '700', color: BLUE },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  kvLabel: { fontSize: 12, color: '#6B7280', flex: 1 },
  kvValue: { fontSize: 13, color: '#111827', fontWeight: '600', marginLeft: 8, flexShrink: 1, textAlign: 'right' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3B82F6',
    gap: 4,
  },
  linkBtnDone: { borderColor: '#16A34A' },
  linkBtnText: { color: '#3B82F6', fontSize: 13, fontWeight: '600' },

  field: { marginBottom: 10 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginBottom: 4 },
  required: { color: '#DC2626' },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    minHeight: 44,
  },
  selectText: { flex: 1, fontSize: 13, color: '#111827' },
  placeholderText: { color: '#9CA3AF' },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#111827',
    minHeight: 44,
  },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  inlineRow: { flexDirection: 'row' },
  disabled: { opacity: 0.5 },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 6 },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  successBtn: { backgroundColor: '#16A34A' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DC2626',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  outlineBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
  footer: { padding: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 2 },

  evidenceBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
    marginBottom: 6,
  },
  fileRowPending: { backgroundColor: '#FFFBEB' },
  fileLink: { color: '#1D4ED8', fontSize: 13, textDecorationLine: 'underline' },
  fileName: { color: '#111827', fontSize: 13 },
  fileActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  fileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fileBtnText: { color: BLUE, fontSize: 13, fontWeight: '600' },

  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyText: { marginTop: 12, color: '#6B7280', fontSize: 14, textAlign: 'center' },
  emptyInline: { paddingVertical: 10, color: '#9CA3AF', fontStyle: 'italic', fontSize: 13, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    padding: 12,
    marginBottom: 12,
    borderRadius: 6,
  },
  errorText: { color: '#991B1B', marginLeft: 8, flex: 1, fontSize: 13 },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '75%',
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4, minHeight: 44 },
  sheetItemText: { flex: 1, fontSize: 14, color: '#111827' },
  separator: { height: 1, backgroundColor: '#E5E7EB' },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalHeaderTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: '#111827' },
  modalBody: { padding: 12, paddingBottom: 32 },
});

export default GradeRecognitionScreen;
