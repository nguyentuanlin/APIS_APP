/**
 * Hệ thống một cửa — tương ứng /congsinhvien/thutuchanhchinh/yeucau (IUNEW-SinhVien
 * service-request-client.tsx + status-modal.tsx), biểu mẫu động theo web cũ yeucau.js.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  Linking,
  Image,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useNavigation } from '@react-navigation/native';
import oneStopService, {
  type LookupItem,
  type RequestDesc,
  type RequestType,
  type SrCategory,
  type SrForm,
  type SrProgram,
  type SrStatusItem,
  type SrSummary,
} from '../../services/sinhVien/oneStopService';
import type { HsStoredFile } from '../../services/sinhVien/hsUploadService';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];
type Option = { value: string; label: string };

const EMPTY_SUMMARY: SrSummary = {
  totalSent: 0,
  totalProcessed: 0,
  totalProcessing: 0,
  totalNeedSupplement: 0,
};

const CATEGORIES: { key: SrCategory; label: string; color: string; bg: string; icon: IconName }[] = [
  { key: 'TongSoYeuCauDaGui', label: 'Tổng số yêu cầu đã gửi', color: '#DC2626', bg: '#FEF2F2', icon: 'send' },
  { key: 'TongSoYeuCauDaDuocXuLy', label: 'Tổng số yêu cầu đã được xử lý', color: '#059669', bg: '#ECFDF5', icon: 'assignment-turned-in' },
  { key: 'TongSoYeuCauDangXuLy', label: 'Tổng số yêu cầu đang xử lý', color: '#2563EB', bg: '#EFF6FF', icon: 'autorenew' },
  { key: 'TongSoYeuCauCanHoanThien', label: 'Tổng số yêu cầu cần bổ sung hoàn thiện', color: '#1E40AF', bg: '#DBEAFE', icon: 'inbox' },
];

const summaryOf = (s: SrSummary, k: SrCategory) =>
  k === 'TongSoYeuCauDaGui'
    ? s.totalSent
    : k === 'TongSoYeuCauDaDuocXuLy'
      ? s.totalProcessed
      : k === 'TongSoYeuCauDangXuLy'
        ? s.totalProcessing
        : s.totalNeedSupplement;

const formatVnd = (n: number) => (n ? n.toLocaleString('vi-VN') : '0');

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Ô chọn mở danh sách trong hộp thoại */
const SelectBox = ({
  label,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  placeholder: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={[styles.selectBox, disabled && { opacity: 0.6 }]}
        disabled={disabled}
        onPress={() => setOpen(true)}
      >
        <Text style={[styles.selectText, !current && { color: '#9CA3AF' }]} numberOfLines={2}>
          {current ? current.label : placeholder}
        </Text>
        <MaterialIcons name="arrow-drop-down" size={24} color="#6B7280" />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={styles.selectSheet}>
            <Text style={styles.selectSheetTitle}>{label}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {options.length === 0 ? (
                <Text style={styles.emptyText}>Không có dữ liệu</Text>
              ) : (
                options.map((o) => (
                  <TouchableOpacity
                    key={o.value || '__empty'}
                    style={[styles.selectItem, o.value === value && styles.selectItemActive]}
                    onPress={() => {
                      setOpen(false);
                      onChange(o.value);
                    }}
                  >
                    <Text style={[styles.selectItemText, o.value === value && { color: '#1E40AF', fontWeight: '700' }]}>
                      {o.label}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

/** Trạng thái biểu mẫu tạo / sửa yêu cầu */
type FormState = {
  requestId: string;
  requestTypeId: string;
  requestTypeName: string;
  /** true = nháp vừa tạo (nút Hủy sẽ xoá nháp) */
  isNew: boolean;
};

const OneStopServiceScreen = () => {
  useTheme();
  const navigation = useNavigation();

  const [programs, setPrograms] = useState<SrProgram[]>([]);
  const [programId, setProgramId] = useState('');
  const [types, setTypes] = useState<RequestType[]>([]);
  const [summary, setSummary] = useState<SrSummary>(EMPTY_SUMMARY);
  const [ratingOptions, setRatingOptions] = useState<LookupItem[]>([]);
  const [requestTypeId, setRequestTypeId] = useState('');
  const [desc, setDesc] = useState<RequestDesc | null>(null);
  const [sampleFiles, setSampleFiles] = useState<HsStoredFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [loadingDesc, setLoadingDesc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Danh sách theo nhóm trạng thái
  const [statusCat, setStatusCat] = useState<(typeof CATEGORIES)[number] | null>(null);
  const [statusItems, setStatusItems] = useState<SrStatusItem[]>([]);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Biểu mẫu
  const [form, setForm] = useState<FormState | null>(null);
  const [formData, setFormData] = useState<SrForm | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formDesc, setFormDesc] = useState<RequestDesc | null>(null);
  const [address, setAddress] = useState('');

  const descSeq = useRef(0);

  const loadOverview = useCallback(async (p: string) => {
    setLoadingTypes(true);
    try {
      const [t, s] = await Promise.all([
        oneStopService.getRequestTypes(p),
        oneStopService.getSummary(p).catch(() => EMPTY_SUMMARY),
      ]);
      setTypes(t);
      setSummary(s);
      setError(null);
    } catch (e) {
      setError(errMsg(e, 'Không lấy được danh sách dịch vụ.'));
    } finally {
      setLoadingTypes(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [progs, ratings] = await Promise.all([
        oneStopService.getPrograms(),
        oneStopService.getRatingOptions().catch(() => [] as LookupItem[]),
      ]);
      setPrograms(progs);
      setRatingOptions(ratings);
      const p = progs.some((x) => x.id === programId) ? programId : progs[0]?.id ?? '';
      setProgramId(p);
      if (p) await loadOverview(p);
      else {
        setTypes([]);
        setSummary(EMPTY_SUMMARY);
      }
    } catch (e) {
      setError(errMsg(e, 'Không tải được dữ liệu.'));
    }
  }, [loadOverview, programId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
    // chỉ tải lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const selectRequestType = async (id: string) => {
    setRequestTypeId(id);
    const seq = ++descSeq.current;
    setSampleFiles([]);
    if (!id) {
      setDesc(null);
      setLoadingDesc(false);
      return;
    }
    setLoadingDesc(true);
    try {
      const [d, files] = await Promise.all([
        oneStopService.getRequestDesc(id),
        oneStopService.getSampleFiles(id).catch(() => [] as HsStoredFile[]),
      ]);
      if (seq !== descSeq.current) return;
      setDesc(d);
      setSampleFiles(files);
    } catch (e) {
      if (seq !== descSeq.current) return;
      setDesc(null);
      Alert.alert('Thông báo', errMsg(e, 'Không lấy được mô tả dịch vụ.'));
    } finally {
      if (seq === descSeq.current) setLoadingDesc(false);
    }
  };

  const openUrl = (url: string) => {
    if (!url) return;
    Linking.openURL(url).catch(() => Alert.alert('Thông báo', 'Không mở được tệp.'));
  };

  // ===================== Biểu mẫu =====================

  const loadForm = async (st: FormState) => {
    setFormLoading(true);
    setFormError(null);
    setFormData(null);
    try {
      const [f, d] = await Promise.all([
        oneStopService.getForm(programId, st.requestTypeId, st.requestId),
        st.requestTypeId === requestTypeId && desc
          ? Promise.resolve(desc)
          : oneStopService.getRequestDesc(st.requestTypeId).catch(() => null),
      ]);
      setFormData(f);
      setFormValues(Object.fromEntries(f.fields.map((x) => [x.id, x.value])));
      setFormDesc(d);
      setAddress(d?.receiveAddress ?? '');
    } catch (e) {
      setFormError(errMsg(e, 'Không lấy được biểu mẫu của dịch vụ.'));
    } finally {
      setFormLoading(false);
    }
  };

  const openCreateForm = async () => {
    if (!requestTypeId) {
      Alert.alert('Thông báo', 'Vui lòng chọn dịch vụ!');
      return;
    }
    setSaving(true);
    try {
      const r = await oneStopService.createDraft(programId, requestTypeId);
      if (!r.success) {
        Alert.alert('Thông báo', r.message || 'Không thể tạo yêu cầu');
        return;
      }
      const st: FormState = {
        requestId: r.id,
        requestTypeId,
        requestTypeName: types.find((t) => t.id === requestTypeId)?.name ?? '',
        isNew: true,
      };
      setForm(st);
      void loadForm(st);
    } catch (e) {
      Alert.alert('Lỗi', errMsg(e, 'Không thể tạo yêu cầu'));
    } finally {
      setSaving(false);
    }
  };

  const openEditForm = (it: SrStatusItem) => {
    const st: FormState = {
      requestId: it.id,
      requestTypeId: it.requestTypeId,
      requestTypeName: it.requestTypeName,
      isNew: false,
    };
    setStatusCat(null);
    setForm(st);
    void loadForm(st);
  };

  const closeForm = () => {
    setForm(null);
    setFormData(null);
    setFormError(null);
    void loadOverview(programId);
  };

  /** Lưu các ô đã đổi; trả về thông báo lỗi đầu tiên (null = ổn) */
  const saveChangedFields = async (st: FormState): Promise<string | null> => {
    if (!formData) return null;
    const savedValues: Record<string, string> = {};
    for (const f of formData.fields) {
      const v = formValues[f.id] ?? '';
      if (v === f.value) continue;
      const r = await oneStopService.saveFormValue(programId, st.requestTypeId, st.requestId, f.id, v);
      if (!r.success) return r.message || 'Không lưu được thông tin biểu mẫu';
      savedValues[f.id] = v;
    }
    if (Object.keys(savedValues).length > 0) {
      setFormData((prev) =>
        prev
          ? {
              ...prev,
              fields: prev.fields.map((f) => (f.id in savedValues ? { ...f, value: savedValues[f.id] } : f)),
            }
          : prev,
      );
    }
    return null;
  };

  const validateForm = (): boolean => {
    if (!formData) return true;
    const missing = formData.fields.filter((f) => f.required && !(formValues[f.id] ?? '').trim());
    if (missing.length > 0) {
      Alert.alert('Thông báo', `Vui lòng nhập đủ ${missing.length} thông tin bắt buộc (đánh dấu *).`);
      return false;
    }
    return true;
  };

  const doSaveOnly = () => {
    if (!form || !validateForm()) return;
    Alert.alert('Xác nhận', 'Lưu thông tin biểu mẫu của yêu cầu này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Lưu',
        onPress: async () => {
          setSaving(true);
          try {
            const err = await saveChangedFields(form);
            if (err) Alert.alert('Thông báo', err);
            else Alert.alert('Thành công', 'Đã lưu thông tin');
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không lưu được thông tin'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const doSubmit = () => {
    if (!form || !validateForm()) return;
    Alert.alert('Xác nhận', 'Bạn có chắc chắn gửi yêu cầu này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Gửi yêu cầu',
        onPress: async () => {
          setSaving(true);
          try {
            const err = await saveChangedFields(form);
            if (err) {
              Alert.alert('Thông báo', err);
              return;
            }
            const r = await oneStopService.submit(programId, form.requestTypeId, form.requestId, address);
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Gửi yêu cầu không thành công');
              return;
            }
            // Web cũ: thông báo riêng của dịch vụ (THONGBAOKHIDANGKYTHANHCONG) nếu có
            const msg = types.find((t) => t.id === form.requestTypeId)?.successMessage || 'Gửi yêu cầu thành công';
            Alert.alert('Thành công', msg);
            closeForm();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Gửi yêu cầu không thành công'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const doCancelDraft = () => {
    if (!form) return;
    if (!form.isNew) {
      closeForm();
      return;
    }
    Alert.alert('Xác nhận', 'Bạn có chắc chắn hủy yêu cầu này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy yêu cầu',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await oneStopService.deleteRequest(programId, form.requestTypeId, form.requestId);
            if (r.success) Alert.alert('Thông báo', 'Đã hủy yêu cầu');
            else Alert.alert('Thông báo', r.message || 'Hủy yêu cầu không thành công');
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Hủy yêu cầu không thành công'));
          } finally {
            setSaving(false);
            closeForm();
          }
        },
      },
    ]);
  };

  // ===================== Danh sách theo trạng thái =====================

  const openStatus = async (cat: (typeof CATEGORIES)[number]) => {
    setStatusCat(cat);
    setStatusItems([]);
    setStatusError(null);
    setStatusLoading(true);
    try {
      const items = await oneStopService.getStatusList(programId, cat.key);
      setStatusItems(items);
      setComments(Object.fromEntries(items.map((i) => [i.id, i.comment])));
    } catch (e) {
      setStatusError(errMsg(e, 'Không tải được danh sách yêu cầu'));
    } finally {
      setStatusLoading(false);
    }
  };

  const updateItem = (id: string, patch: Partial<SrStatusItem>) =>
    setStatusItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const saveRating = async (it: SrStatusItem, ratingId: string) => {
    if (ratingId === it.ratingId) return;
    setBusyId(it.id);
    try {
      const r = await oneStopService.saveRating(it.id, ratingId);
      if (r.success) updateItem(it.id, { ratingId });
      else Alert.alert('Thông báo', r.message || 'Lưu đánh giá không thành công');
    } catch (e) {
      Alert.alert('Lỗi', errMsg(e, 'Lưu đánh giá không thành công'));
    } finally {
      setBusyId(null);
    }
  };

  const saveComment = async (it: SrStatusItem) => {
    const text = comments[it.id] ?? '';
    if (text === it.comment) return;
    setBusyId(it.id);
    try {
      const r = await oneStopService.saveComment(it.id, text);
      if (r.success) {
        updateItem(it.id, { comment: text });
        Alert.alert('Thành công', 'Đã lưu ý kiến');
      } else {
        setComments((p) => ({ ...p, [it.id]: it.comment }));
        Alert.alert('Thông báo', r.message || 'Lưu ý kiến không thành công');
      }
    } catch (e) {
      Alert.alert('Lỗi', errMsg(e, 'Lưu ý kiến không thành công'));
    } finally {
      setBusyId(null);
    }
  };

  // ===================== Giao diện =====================

  const header = (title: string, onBack: () => void, showRefresh = false) => (
    <StudentHeader
      title={title}
      onBack={onBack}
      rightIcon={showRefresh ? 'refresh' : undefined}
      onRightPress={showRefresh ? onRefresh : undefined}
    />
  );

  if (form) {
    return (
      <View style={styles.container}>
        {header('Tạo yêu cầu', closeForm)}
        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.smallCaps}>Đăng ký dịch vụ</Text>
            <Text style={styles.formTitle}>{form.requestTypeName || formDesc?.title || 'Yêu cầu'}</Text>
            <View style={styles.warnBox}>
              <MaterialIcons name="info-outline" size={18} color="#C2410C" />
              <Text style={styles.warnText}>
                Dữ liệu nhập cần đúng thông tin, viết đúng chính tả, không viết tắt. Thông tin không đúng yêu cầu đều không hợp lệ.
              </Text>
            </View>

            {formLoading ? (
              <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />
            ) : formError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : formData && formData.parts.length > 0 ? (
              <View style={styles.formBody}>
                {formData.parts.map((p, i) => {
                  if (p.kind === 'text') {
                    return (
                      <Text key={`t${i}`} style={styles.formText}>
                        {p.text}
                      </Text>
                    );
                  }
                  const f = formData.fields.find((x) => x.id === p.fieldId);
                  if (!f) return null;
                  const label = `Thông tin${f.required ? ' *' : ''}`;
                  if (f.type === 'LIST') {
                    return (
                      <SelectBox
                        key={f.id}
                        label={label}
                        value={formValues[f.id] ?? ''}
                        placeholder="— Chọn —"
                        options={[{ value: '', label: '— Chọn —' }, ...f.options.map((o) => ({ value: o.id, label: o.ten }))]}
                        onChange={(v) => setFormValues((prev) => ({ ...prev, [f.id]: v }))}
                      />
                    );
                  }
                  return (
                    <View key={f.id} style={{ marginBottom: 12 }}>
                      {f.required ? <Text style={styles.required}>* Bắt buộc</Text> : null}
                      <TextInput
                        style={styles.input}
                        value={formValues[f.id] ?? ''}
                        onChangeText={(v) => setFormValues((prev) => ({ ...prev, [f.id]: v }))}
                        placeholder="Nhập thông tin"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.mutedNote}>Dịch vụ này không có biểu mẫu cần điền thêm.</Text>
            )}

            <Text style={styles.fieldLabel}>Địa chỉ trả thông tin</Text>
            <TextInput
              style={[styles.input, styles.inputReadonly]}
              value={formDesc?.receiveAddress ?? ''}
              editable={false}
            />
            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Địa chỉ nhận mong muốn</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder="Nhập địa chỉ nhận…"
              placeholderTextColor="#9CA3AF"
            />

            <View style={styles.formButtons}>
              <TouchableOpacity
                style={[styles.btn, styles.btnDangerOutline]}
                onPress={doCancelDraft}
                disabled={saving}
              >
                <MaterialIcons name={form.isNew ? 'delete-outline' : 'close'} size={18} color="#DC2626" />
                <Text style={[styles.btnText, { color: '#DC2626' }]}>{form.isNew ? 'Hủy' : 'Đóng'}</Text>
              </TouchableOpacity>
              {!form.isNew && formData && formData.fields.length > 0 ? (
                <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={doSaveOnly} disabled={saving || formLoading}>
                  <MaterialIcons name="save" size={18} color="#1E40AF" />
                  <Text style={[styles.btnText, { color: '#1E40AF' }]}>Lưu</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary, (saving || formLoading || !!formError) && { opacity: 0.6 }]}
                onPress={doSubmit}
                disabled={saving || formLoading || !!formError}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="send" size={18} color="#FFFFFF" />
                )}
                <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{form.isNew ? 'Gửi yêu cầu' : 'Gửi lại'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const programOptions = programs.map((p) => ({ value: p.id, label: p.name }));
  const typeOptions = [{ value: '', label: '— Chọn dịch vụ —' }, ...types.map((t) => ({ value: t.id, label: t.name }))];

  return (
    <View style={styles.container}>
      {header('Hệ thống một cửa', () => navigation.goBack(), true)}

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} />
        ) : (
          <>
            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.welcomeSub}>Chào mừng bạn đến với</Text>
              <Text style={styles.welcomeTitle}>HỆ THỐNG MỘT CỬA</Text>
              <SelectBox
                label="Chương trình học"
                value={programId}
                options={programOptions}
                placeholder="— Không có chương trình —"
                disabled={programs.length === 0 || loadingTypes}
                onChange={(v) => {
                  setProgramId(v);
                  void selectRequestType('');
                  void loadOverview(v);
                }}
              />
              <SelectBox
                label="Dịch vụ cần đăng ký"
                value={requestTypeId}
                options={types.length === 0 ? [] : typeOptions}
                placeholder={loadingTypes ? 'Đang tải…' : types.length === 0 ? '— Không có dịch vụ —' : '— Chọn dịch vụ —'}
                disabled={loadingTypes || types.length === 0}
                onChange={(v) => void selectRequestType(v)}
              />
              <TouchableOpacity
                style={[styles.createBtn, (saving || !requestTypeId) && { opacity: 0.6 }]}
                onPress={openCreateForm}
                disabled={saving || !requestTypeId}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="note-add" size={20} color="#FFFFFF" />
                )}
                <Text style={styles.createBtnText}>Tạo mới yêu cầu</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              {loadingDesc ? (
                <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 16 }} />
              ) : !desc ? (
                <View style={styles.emptyInline}>
                  <MaterialIcons name="auto-fix-high" size={32} color="#D1D5DB" />
                  <Text style={styles.emptyText}>Chọn dịch vụ để xem mô tả chi tiết</Text>
                </View>
              ) : (
                <View>
                  <Text style={styles.descTitle}>{desc.title}</Text>
                  {desc.imageUrl ? (
                    <Image source={{ uri: desc.imageUrl }} style={styles.descImage} resizeMode="contain" />
                  ) : null}
                  {desc.description ? <Text style={styles.descText}>{desc.description}</Text> : null}
                  {desc.receiveAddress ? (
                    <View style={styles.addrBox}>
                      <Text style={styles.addrText}>
                        <Text style={{ fontWeight: '700', color: '#1E40AF' }}>Địa chỉ trả thông tin: </Text>
                        {desc.receiveAddress}
                      </Text>
                    </View>
                  ) : null}
                  {desc.formUrl ? (
                    <TouchableOpacity style={styles.linkBtn} onPress={() => openUrl(desc.formUrl)}>
                      <MaterialIcons name="file-download" size={18} color="#1E40AF" />
                      <Text style={styles.linkText}>Tải mẫu đơn</Text>
                    </TouchableOpacity>
                  ) : null}
                  {sampleFiles.map((f) => (
                    <TouchableOpacity key={f.id} style={styles.linkBtn} onPress={() => openUrl(f.url)}>
                      <MaterialIcons name="attach-file" size={18} color="#1E40AF" />
                      <Text style={styles.linkText} numberOfLines={1}>
                        {f.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <Text style={styles.sectionTitle}>Tổng quan</Text>
            <View style={styles.statsGrid}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c.key}
                  style={styles.statWrap}
                  onPress={() => void openStatus(c)}
                  disabled={!programId}
                >
                  <View style={[styles.statCard, { backgroundColor: c.bg }]}>
                    <View style={[styles.statIcon, { backgroundColor: c.color }]}>
                      <MaterialIcons name={c.icon} size={20} color="#FFFFFF" />
                    </View>
                    <Text style={[styles.statValue, { color: c.color }]}>{summaryOf(summary, c.key)}</Text>
                    <Text style={[styles.statLabel, { color: c.color }]} numberOfLines={2}>
                      {c.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Danh sách yêu cầu theo nhóm trạng thái */}
      <Modal visible={!!statusCat} animationType="slide" onRequestClose={() => setStatusCat(null)}>
        <View style={styles.container}>
          {header(statusCat?.label ?? 'Danh sách yêu cầu', () => {
            setStatusCat(null);
            void loadOverview(programId);
          })}
          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
            {statusLoading ? (
              <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} />
            ) : statusError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{statusError}</Text>
              </View>
            ) : statusItems.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialIcons name="inbox" size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>Chưa có yêu cầu nào</Text>
              </View>
            ) : (
              statusItems.map((it) => (
                <View key={it.id} style={styles.requestCard}>
                  <View style={styles.requestHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.requestMa}>{it.requestCode || '—'}</Text>
                      <Text style={styles.requestTitle}>{it.requestTypeName || '—'}</Text>
                    </View>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText} numberOfLines={2}>
                        {it.processingStatus || '—'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.requestRow}>
                    <MaterialIcons name="schedule" size={16} color="#6B7280" />
                    <Text style={styles.requestMeta}>Thời gian gửi: {it.sentAt || '—'}</Text>
                  </View>
                  <View style={styles.requestRow}>
                    <MaterialIcons name="event-available" size={16} color="#6B7280" />
                    <Text style={styles.requestMeta}>Hoàn thành dự kiến: {it.expectedCompletion || '—'}</Text>
                  </View>
                  <View style={styles.requestRow}>
                    <MaterialIcons name="payments" size={16} color="#F59E0B" />
                    <Text style={[styles.requestMeta, { color: '#B45309', fontWeight: '700' }]}>
                      Phí phải nộp: {formatVnd(it.amount)} đ
                    </Text>
                  </View>

                  <SelectBox
                    label="Đánh giá hài lòng"
                    value={it.ratingId}
                    placeholder="— Chọn —"
                    disabled={busyId === it.id}
                    options={[{ value: '', label: '— Chọn —' }, ...ratingOptions.map((r) => ({ value: r.id, label: r.name }))]}
                    onChange={(v) => void saveRating(it, v)}
                  />
                  <Text style={styles.fieldLabel}>Ý kiến khác</Text>
                  <View style={styles.commentRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={comments[it.id] ?? ''}
                      onChangeText={(v) => setComments((p) => ({ ...p, [it.id]: v }))}
                      placeholder="Nhập ý kiến…"
                      placeholderTextColor="#9CA3AF"
                      editable={busyId !== it.id}
                    />
                    {(comments[it.id] ?? '') !== it.comment ? (
                      <TouchableOpacity style={styles.commentSave} onPress={() => void saveComment(it)} disabled={busyId === it.id}>
                        {busyId === it.id ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <MaterialIcons name="check" size={20} color="#FFFFFF" />
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  {it.requestTypeId ? (
                    <TouchableOpacity style={styles.linkBtn} onPress={() => openEditForm(it)}>
                      <MaterialIcons name="edit" size={18} color="#1E40AF" />
                      <Text style={styles.linkText}>Xem / bổ sung thông tin</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
  body: { flex: 1, padding: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  welcomeSub: { fontSize: 13, color: '#1E40AF', fontWeight: '500' },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: '#1E40AF', marginBottom: 14 },
  fieldLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600', marginBottom: 6 },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  selectText: { flex: 1, fontSize: 14, color: '#111827' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  selectSheet: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 8 },
  selectSheetTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', paddingHorizontal: 16, paddingVertical: 10 },
  selectItem: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  selectItemActive: { backgroundColor: '#EFF6FF' },
  selectItemText: { fontSize: 14, color: '#111827' },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  createBtnText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 6 },
  emptyInline: { alignItems: 'center', paddingVertical: 16 },
  descTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', marginBottom: 8 },
  descImage: { width: '100%', height: 160, marginBottom: 8, borderRadius: 8, backgroundColor: '#F9FAFB' },
  descText: { fontSize: 13, color: '#374151', lineHeight: 20 },
  addrBox: { backgroundColor: '#F3F4F6', borderRadius: 6, padding: 10, marginTop: 10 },
  addrText: { fontSize: 13, color: '#374151' },
  linkBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  linkText: { color: '#1E40AF', fontWeight: '600', marginLeft: 6, fontSize: 13, flexShrink: 1 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF', marginBottom: 10, marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  statWrap: { width: '50%', paddingHorizontal: 4, marginBottom: 8 },
  statCard: { borderRadius: 12, padding: 12, minHeight: 120 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 24, fontWeight: '800', marginTop: 8 },
  statLabel: { fontSize: 12, fontWeight: '600' },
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
  emptyBox: { backgroundColor: '#FFFFFF', padding: 32, alignItems: 'center', borderRadius: 8 },
  emptyText: { color: '#9CA3AF', fontSize: 14, marginTop: 8, textAlign: 'center', padding: 8 },
  requestCard: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  requestHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  requestMa: { fontSize: 12, color: '#1E40AF', fontWeight: '700' },
  requestTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginTop: 2 },
  statusBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    maxWidth: 140,
    marginLeft: 8,
  },
  statusText: { fontSize: 11, color: '#92400E', fontWeight: '700' },
  requestRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  requestMeta: { fontSize: 12, color: '#6B7280', marginLeft: 6, flexShrink: 1 },
  commentRow: { flexDirection: 'row', alignItems: 'center' },
  commentSave: {
    marginLeft: 8,
    backgroundColor: '#1E40AF',
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  inputReadonly: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  smallCaps: { fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5 },
  formTitle: { fontSize: 17, fontWeight: '700', color: '#1E40AF', marginTop: 2, marginBottom: 10 },
  warnBox: {
    flexDirection: 'row',
    backgroundColor: '#FFF7ED',
    borderLeftWidth: 4,
    borderLeftColor: '#F97316',
    padding: 10,
    borderRadius: 6,
    marginBottom: 14,
  },
  warnText: { color: '#C2410C', fontSize: 13, fontWeight: '600', marginLeft: 6, flex: 1 },
  formBody: { marginBottom: 12 },
  formText: { fontSize: 14, color: '#374151', lineHeight: 21, marginBottom: 8 },
  required: { color: '#DC2626', fontSize: 11, marginBottom: 4 },
  mutedNote: { fontSize: 13, color: '#6B7280', fontStyle: 'italic', marginBottom: 12 },
  formButtons: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 18, flexWrap: 'wrap' },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    marginLeft: 8,
    marginTop: 6,
  },
  btnText: { fontWeight: '700', marginLeft: 6 },
  btnPrimary: { backgroundColor: '#1E40AF' },
  btnOutline: { borderWidth: 1, borderColor: '#1E40AF', backgroundColor: '#FFFFFF' },
  btnDangerOutline: { borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FFFFFF' },
}));

export default OneStopServiceScreen;
