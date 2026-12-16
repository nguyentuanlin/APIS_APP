/**
 * Đăng ký xin công nhận điểm — cổng SV web /congsinhvien/dangkyhoc/congnhandiemv3
 * (IUNEW-SinhVien: dangkyhoc/congnhandiemv3/_components/*, src/lib/credit-recognition.ts).
 *
 *  - Tab "Công nhận từ bảng điểm": mỗi học phần → hộp nhập các học phần đã học ở cơ sở khác
 *    (tên, số tín chỉ, điểm) + cơ sở đào tạo; Lưu / xoá dòng / Hủy kết quả.
 *  - Tab "Công nhận từ chứng chỉ": loại → tên → cấp độ chứng chỉ → nơi cấp, ngày cấp, các đầu điểm,
 *    thông tin bổ sung; Xác nhận / Hủy xác nhận học phần được xét công nhận.
 *  - "Xem kết quả": kết quả công nhận theo bảng điểm và theo chứng chỉ (phí, khoa/đào tạo xác nhận).
 * Web cũng chưa có upload minh chứng ở trang này ("đang phát triển") → app không làm.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { MaterialIcons } from '@expo/vector-icons';
import {
  cancelTranscript,
  deleteTranscriptRow,
  getCertificates,
  getCertTabData,
  getCertTypes,
  getLevels,
  getLocations,
  getPlans,
  getPrograms,
  getResults,
  getSubjects,
  getTranscript,
  registerSubjectsFromCert,
  saveCertificate,
  saveTranscript,
  type CertSubject,
  type CertTabData,
  type HtOption,
  type PlanOption,
  type RecognitionResultRow,
  type RecognitionResults,
  type RecognitionSubject,
} from '../../services/sinhVien/gradeRecognitionService';
import StudentHeader from '../../components/StudentHeader';
import { SelectField, TextField } from './GradeRecognitionScreen';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

const BLUE = '#1E3A8A';
type TabKey = 'transcript' | 'certificate';
type TranscriptFilter = 'all' | 'unregistered' | 'registered';

const normalizeText = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
}

function errText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

// =====================================================================
// Hộp "Đăng ký công nhận từ bảng điểm"
// =====================================================================

type Row = { id: string; isNew: boolean; subjectName: string; credits: string; score: string };

function newRowId(): string {
  return `new-${Math.random().toString(36).slice(2, 12)}`;
}

function TranscriptModal({
  planId,
  programId,
  subject,
  locations,
  onClose,
  onSaved,
}: {
  planId: string;
  programId: string;
  subject: RecognitionSubject;
  locations: HtOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [locationId, setLocationId] = useState('');
  const [recognizedScore, setRecognizedScore] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const isRegistered = subject.hasStatus;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getTranscript(planId, programId, subject.subjectId);
      if (!r.ok) {
        setLoadError(r.message);
        setRows([]);
        return;
      }
      setLoadError('');
      setRows(r.grades.map((g) => ({ id: g.id, isNew: false, subjectName: g.subjectName, credits: g.credits, score: g.score })));
      setRecognizedScore(r.grades[0]?.recognizedScore ?? '');
      setLocationId(r.locationId);
    } catch (e) {
      setLoadError(errText(e, 'Không tải được danh sách học phần đã học.'));
    } finally {
      setLoading(false);
    }
  }, [planId, programId, subject.subjectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRow = (id: string, field: 'subjectName' | 'credits' | 'score', value: string) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  const removeRow = (row: Row) => {
    if (row.isNew) {
      setRows((rs) => rs.filter((r) => r.id !== row.id));
      return;
    }
    Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn xóa dòng này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            const r = await deleteTranscriptRow(row.id);
            if (r.success) setRows((rs) => rs.filter((x) => x.id !== row.id));
            else Alert.alert('Thông báo', r.message || 'Xóa dòng không thành công.');
          } catch (e) {
            Alert.alert('Lỗi', errText(e, 'Xóa dòng không thành công.'));
          }
        },
      },
    ]);
  };

  const doSave = async (validRows: Row[]) => {
    setSaving(true);
    try {
      const r = await saveTranscript(
        planId,
        programId,
        subject.subjectId,
        locationId,
        validRows.map((x) => ({ subjectName: x.subjectName, credits: x.credits, score: x.score })),
      );
      if (!r.success) {
        Alert.alert('Lưu không thành công', r.message);
        return;
      }
      Alert.alert('Thành công', `Lưu thành công ${r.savedCount}/${r.totalRows} dòng`);
      onSaved();
      void load();
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Lưu không thành công.'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (!locationId) {
      Alert.alert('Thông báo', 'Vui lòng chọn cơ sở đào tạo đã học');
      return;
    }
    const validRows = rows.filter((r) => r.subjectName.trim());
    if (validRows.length === 0) {
      Alert.alert('Thông báo', 'Vui lòng nhập ít nhất 1 học phần');
      return;
    }
    Alert.alert('Xác nhận', `Lưu ${validRows.length} học phần dùng để công nhận cho "${subject.subjectName}"?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu', onPress: () => void doSave(validRows) },
    ]);
  };

  const cancelRegistration = () => {
    Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn hủy kết quả đăng ký công nhận điểm cho học phần này?', [
      { text: 'Đóng', style: 'cancel' },
      {
        text: 'Hủy kết quả',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await cancelTranscript({
              subjectCongNhanId: subject.id,
              planId,
              programId,
              subjectId: subject.subjectId,
              locationId,
            });
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Hủy không thành công.');
              return;
            }
            Alert.alert('Thành công', 'Hủy thành công');
            onSaved();
            onClose();
          } catch (e) {
            Alert.alert('Lỗi', errText(e, 'Hủy không thành công.'));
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
      <View style={styles.container}>
        <StudentHeader
          title={subject.subjectName}
          subtitle={`Công nhận từ bảng điểm · ${subject.subjectCode}`}
          onBack={() => !saving && onClose()}
        />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#3B82F6" />
              </View>
            ) : loadError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{loadError}</Text>
              </View>
            ) : (
              <>
                <View style={styles.card}>
                  <SelectField
                    label="Cơ sở đào tạo đã học *"
                    value={locationId}
                    options={locations}
                    placeholder="— Chọn cơ sở đào tạo —"
                    onChange={setLocationId}
                    disabled={busy}
                    allowEmpty
                  />
                  {recognizedScore ? (
                    <Text style={styles.hint}>
                      Điểm được công nhận: <Text style={styles.orange}>{recognizedScore}</Text>
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.sectionTitle}>Các học phần đã học dùng để công nhận</Text>
                {rows.length === 0 ? <Text style={styles.emptyInline}>Chưa có học phần nào — bấm "Thêm học phần".</Text> : null}
                {rows.map((row, i) => (
                  <View key={row.id} style={styles.card}>
                    <View style={styles.rowHead}>
                      <Text style={styles.cardTitle}>Học phần {i + 1}</Text>
                      <TouchableOpacity onPress={() => removeRow(row)} disabled={busy} accessibilityLabel="Xóa dòng">
                        <MaterialIcons name="delete-outline" size={22} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                    <TextField
                      label="Tên học phần"
                      value={row.subjectName}
                      onChange={(v) => updateRow(row.id, 'subjectName', v)}
                      disabled={busy}
                    />
                    <View style={styles.inlineRow}>
                      <View style={{ flex: 1 }}>
                        <TextField
                          label="Số tín chỉ"
                          value={row.credits}
                          onChange={(v) => updateRow(row.id, 'credits', v)}
                          keyboardType="decimal-pad"
                          disabled={busy}
                        />
                      </View>
                      <View style={{ width: 10 }} />
                      <View style={{ flex: 1 }}>
                        <TextField
                          label="Điểm"
                          value={row.score}
                          onChange={(v) => updateRow(row.id, 'score', v)}
                          keyboardType="decimal-pad"
                          disabled={busy}
                        />
                      </View>
                    </View>
                  </View>
                ))}
                <TouchableOpacity
                  style={[styles.dashedBtn, busy && styles.disabled]}
                  onPress={() => setRows((rs) => [...rs, { id: newRowId(), isNew: true, subjectName: '', credits: '', score: '' }])}
                  disabled={busy}
                >
                  <MaterialIcons name="add" size={18} color={BLUE} />
                  <Text style={styles.dashedBtnText}>Thêm học phần</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
        {!loading && !loadError ? (
          <View style={[styles.footer, styles.btnRow]}>
            {isRegistered ? (
              <TouchableOpacity style={[styles.outlineBtn, busy && styles.disabled]} onPress={cancelRegistration} disabled={busy}>
                <MaterialIcons name="cancel" size={18} color="#DC2626" />
                <Text style={styles.outlineBtnText}>Hủy kết quả</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }, busy && styles.disabled]} onPress={save} disabled={busy}>
              {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="save" size={18} color="#FFFFFF" />}
              <Text style={styles.primaryBtnText}>Lưu</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

// =====================================================================
// Tab "Công nhận từ chứng chỉ"
// =====================================================================

function SubjectChecklist({
  title,
  subjects,
  selected,
  onToggle,
  actionLabel,
  actionIcon,
  onAction,
  disabled,
  danger,
}: {
  title: string;
  subjects: CertSubject[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  actionLabel: string;
  actionIcon: keyof typeof MaterialIcons.glyphMap;
  onAction: () => void;
  disabled: boolean;
  danger?: boolean;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {subjects.length === 0 ? (
        <Text style={styles.emptyInline}>Không có học phần nào</Text>
      ) : (
        subjects.map((s) => {
          const on = selected.has(s.subjectId);
          return (
            <TouchableOpacity
              key={s.subjectId}
              style={styles.checkRow}
              onPress={() => onToggle(s.subjectId)}
              disabled={disabled}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <MaterialIcons name={on ? 'check-box' : 'check-box-outline-blank'} size={22} color={on ? '#3B82F6' : '#9CA3AF'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.checkName}>{s.subjectName}</Text>
                <Text style={styles.checkMeta}>
                  {s.subjectCode} · {s.credits || '—'} TC{s.scoreCongNhan ? ` · Điểm công nhận: ${s.scoreCongNhan}` : ''}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}
      <TouchableOpacity
        style={[danger ? styles.outlineBtn : styles.primaryBtn, { marginTop: 8 }, (disabled || subjects.length === 0) && styles.disabled]}
        onPress={onAction}
        disabled={disabled || subjects.length === 0}
      >
        <MaterialIcons name={actionIcon} size={18} color={danger ? '#DC2626' : '#FFFFFF'} />
        <Text style={danger ? styles.outlineBtnText : styles.primaryBtnText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

function CertificateTab({
  planId,
  programId,
  certTypes,
  locations,
}: {
  planId: string;
  programId: string;
  certTypes: HtOption[];
  locations: HtOption[];
}) {
  const [typeId, setTypeId] = useState('');
  const [certs, setCerts] = useState<HtOption[]>([]);
  const [certId, setCertId] = useState('');
  const [levels, setLevels] = useState<HtOption[]>([]);
  const [levelId, setLevelId] = useState('');
  // Bỏ qua kết quả của lần tải cũ khi đổi lựa chọn liên tiếp
  const certReq = useRef(0);
  const levelReq = useRef(0);
  const [data, setData] = useState<CertTabData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [gradeValues, setGradeValues] = useState<Record<string, { score: string; note: string }>>({});
  const [infoValues, setInfoValues] = useState<Record<string, string>>({});
  const [availableSelected, setAvailableSelected] = useState<Set<string>>(new Set());
  const [registeredSelected, setRegisteredSelected] = useState<Set<string>>(new Set());

  const loadLevels = async (type: string, cert: string) => {
    const req = ++levelReq.current;
    setLevels([]);
    setLevelId('');
    setData(null);
    setLoadError('');
    if (!cert) return;
    try {
      const r = await getLevels(type, cert);
      if (req !== levelReq.current) return;
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setLevels(r.items);
      setLevelId(r.items[0]?.id ?? '');
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Không tải được danh sách cấp độ chứng chỉ.'));
    }
  };

  const onTypeChange = async (v: string) => {
    if (v === typeId) return;
    setTypeId(v);
    setData(null);
    setLoadError('');
    const req = ++certReq.current;
    setCerts([]);
    setCertId('');
    void loadLevels(v, '');
    if (!v) return;
    try {
      const r = await getCertificates(v);
      if (req !== certReq.current) return;
      if (!r.ok) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      setCerts(r.items);
      // Như bản cũ: chọn sẵn chứng chỉ đầu tiên rồi tải cấp độ của nó
      const first = r.items[0]?.id ?? '';
      setCertId(first);
      void loadLevels(v, first);
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Không tải được danh sách chứng chỉ.'));
    }
  };

  const onCertChange = (v: string) => {
    if (v === certId) return;
    setCertId(v);
    setData(null);
    setLoadError('');
    void loadLevels(typeId, v);
  };

  const onLevelChange = (v: string) => {
    if (v === levelId) return;
    setLevelId(v);
    setData(null);
    setLoadError('');
  };

  /** notify = true khi bấm "Xem thông tin"; tải lại sau khi lưu/đăng ký thì im lặng */
  const loadData = async (notify = true) => {
    if (!levelId) return;
    setLoading(true);
    try {
      const r = await getCertTabData(planId, programId, certId, levelId);
      if (!r.ok) {
        if (notify) {
          setData(null);
          setLoadError(r.message);
        } else Alert.alert('Thông báo', r.message);
        return;
      }
      setLoadError('');
      const td = r.data;
      setData(td);
      setLocationId(td.info?.locationId ?? '');
      setIssueDate(td.info?.issueDate ?? '');
      setExpiryDate(td.info?.expiryDate ?? '');
      setGradeValues(Object.fromEntries(td.values.map((v) => [v.componentId, { score: v.score, note: v.note }])));
      setInfoValues(Object.fromEntries(td.infoFields.map((f) => [f.id, f.value])));
      setAvailableSelected(new Set());
      setRegisteredSelected(new Set());
      if (notify && td.available.length === 0) Alert.alert('Thông báo', 'Không tìm thấy học phần nào được xét công nhận');
    } catch (e) {
      if (notify) {
        setData(null);
        setLoadError(errText(e, 'Không tải được thông tin chứng chỉ.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const doSaveInfo = async () => {
    if (!data) return;
    setSaving(true);
    try {
      const r = await saveCertificate({
        planId,
        programId,
        certId,
        levelId,
        locationId,
        issueDate,
        expiryDate,
        grades: data.fields.map((f) => {
          const v = gradeValues[f.componentId] ?? { score: '', note: '' };
          return { componentId: f.componentId, score: v.score, note: v.note };
        }),
        infoFields: data.infoFields.map((f) => ({ fieldId: f.id, value: infoValues[f.id] ?? '' })),
      });
      if (!r.success) {
        Alert.alert('Thông báo', r.message || 'Lưu thông tin không thành công.');
        return;
      }
      Alert.alert(
        'Thành công',
        `Lưu thành công. Đầu điểm: ${r.savedGrades}/${r.totalGrades}; Thông tin: ${r.savedFields}/${r.totalFields}`,
      );
      void loadData(false);
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Lưu thông tin không thành công.'));
    } finally {
      setSaving(false);
    }
  };

  const saveInfo = () => {
    if (!locationId) {
      Alert.alert('Thông báo', 'Vui lòng chọn nơi cấp');
      return;
    }
    if (!issueDate) {
      Alert.alert('Thông báo', 'Vui lòng nhập ngày cấp');
      return;
    }
    Alert.alert('Xác nhận', 'Lưu thông tin chứng chỉ và các đầu điểm đã nhập?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu', onPress: () => void doSaveInfo() },
    ]);
  };

  const runRegister = (action: 'register' | 'unregister') => {
    const sel = action === 'register' ? availableSelected : registeredSelected;
    if (sel.size === 0) {
      Alert.alert('Thông báo', 'Vui lòng chọn học phần');
      return;
    }
    const isReg = action === 'register';
    Alert.alert(
      'Xác nhận',
      isReg ? 'Bạn có chắc chắn đăng ký các học phần đã chọn?' : 'Bạn có chắc chắn hủy đăng ký các học phần đã chọn?',
      [
        { text: isReg ? 'Hủy' : 'Đóng', style: 'cancel' },
        {
          text: isReg ? 'Đăng ký' : 'Hủy đăng ký',
          style: isReg ? 'default' : 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              const r = await registerSubjectsFromCert(action, {
                planId,
                programId,
                levelId,
                subjectIds: Array.from(sel),
                locationId,
                issueDate,
                expiryDate,
              });
              if (!r.success) {
                Alert.alert('Thông báo', r.message || (isReg ? 'Đăng ký không thành công.' : 'Hủy đăng ký không thành công.'));
                return;
              }
              const msg = isReg ? `Đã đăng ký ${r.succeeded}/${r.total} học phần` : `Đã hủy ${r.succeeded}/${r.total} học phần`;
              Alert.alert(r.succeeded === r.total ? 'Thành công' : 'Thông báo', r.message ? `${msg}. ${r.message}` : msg);
              if (isReg) setAvailableSelected(new Set());
              else setRegisteredSelected(new Set());
              await loadData(false);
            } catch (e) {
              Alert.alert('Lỗi', errText(e, 'Thao tác không thành công.'));
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const toggleIn = (setter: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <View>
      <View style={styles.card}>
        <SelectField
          label="Loại chứng chỉ"
          value={typeId}
          options={certTypes}
          placeholder="— Chọn phân loại chứng chỉ —"
          onChange={(v) => void onTypeChange(v)}
          allowEmpty
        />
        <SelectField
          label="Tên chứng chỉ"
          value={certId}
          options={certs}
          placeholder="— Chọn loại trước —"
          onChange={onCertChange}
          disabled={certs.length === 0}
        />
        <SelectField
          label="Cấp độ"
          value={levelId}
          options={levels}
          placeholder="— Chọn chứng chỉ trước —"
          onChange={onLevelChange}
          disabled={levels.length === 0}
        />
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }, (!levelId || loading || saving) && styles.disabled]}
            onPress={() => void loadData()}
            disabled={!levelId || loading || saving}
          >
            {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="visibility" size={18} color="#FFFFFF" />}
            <Text style={styles.primaryBtnText}>Xem thông tin</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, styles.accentBtn, { flex: 1 }, (!data || saving) && styles.disabled]}
            onPress={saveInfo}
            disabled={!data || saving}
          >
            {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="save" size={18} color="#FFFFFF" />}
            <Text style={styles.primaryBtnText}>Lưu thông tin</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!data ? (
        loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text style={styles.loadingText}>Đang tải thông tin chứng chỉ…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        ) : (
          <Text style={styles.emptyInline}>Chọn loại - tên - cấp độ chứng chỉ rồi bấm Xem thông tin</Text>
        )
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Thông tin chứng chỉ</Text>
            <SelectField
              label="Nơi cấp *"
              value={locationId}
              options={locations}
              placeholder="— Chọn nơi cấp —"
              onChange={setLocationId}
              disabled={saving}
              allowEmpty
            />
            <View style={styles.inlineRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Ngày cấp *"
                  value={issueDate}
                  onChange={setIssueDate}
                  placeholder="dd/MM/yyyy"
                  keyboardType="numbers-and-punctuation"
                  disabled={saving}
                />
              </View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1 }}>
                <TextField
                  label="Ngày hết hạn"
                  value={expiryDate}
                  onChange={setExpiryDate}
                  placeholder="dd/MM/yyyy"
                  keyboardType="numbers-and-punctuation"
                  disabled={saving}
                />
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Danh sách các đầu điểm phải nhập</Text>
            {data.fields.length === 0 ? (
              <Text style={styles.emptyInline}>Chưa có đầu điểm cấu hình cho cấp độ này</Text>
            ) : (
              data.fields.map((f, i) => {
                const v = gradeValues[f.componentId] ?? { score: '', note: '' };
                const setV = (field: 'score' | 'note', val: string) =>
                  setGradeValues((prev) => ({ ...prev, [f.componentId]: { ...v, [field]: val } }));
                return (
                  <View key={f.id || f.componentId} style={styles.gradeRow}>
                    <Text style={styles.checkName}>
                      {i + 1}. {f.componentName}
                    </Text>
                    {f.scaleName ? <Text style={styles.checkMeta}>Thang điểm: {f.scaleName}</Text> : null}
                    <View style={[styles.inlineRow, { marginTop: 6 }]}>
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        value={v.score}
                        onChangeText={(t) => setV('score', t)}
                        placeholder="Kết quả"
                        placeholderTextColor="#9CA3AF"
                        editable={!saving}
                        accessibilityLabel={`Kết quả ${f.componentName}`}
                      />
                      <View style={{ width: 8 }} />
                      <TextInput
                        style={[styles.input, { flex: 2 }]}
                        value={v.note}
                        onChangeText={(t) => setV('note', t)}
                        placeholder="Ghi chú"
                        placeholderTextColor="#9CA3AF"
                        editable={!saving}
                        accessibilityLabel={`Ghi chú ${f.componentName}`}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {data.infoFields.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Danh sách các thông tin phải nhập</Text>
              {data.infoFields.map((f) => (
                <TextField
                  key={f.id}
                  label={`${f.name}${f.required ? ' *' : ''}`}
                  value={infoValues[f.id] ?? ''}
                  onChange={(t) => setInfoValues((prev) => ({ ...prev, [f.id]: t }))}
                  disabled={saving}
                />
              ))}
            </View>
          ) : null}

          <SubjectChecklist
            title="Danh sách các học phần được xét công nhận"
            subjects={data.available}
            selected={availableSelected}
            onToggle={toggleIn(setAvailableSelected)}
            actionLabel="Xác nhận"
            actionIcon="check-box"
            onAction={() => runRegister('register')}
            disabled={saving}
          />
          <SubjectChecklist
            title="Danh sách các học phần đã chọn xét công nhận"
            subjects={data.registered}
            selected={registeredSelected}
            onToggle={toggleIn(setRegisteredSelected)}
            actionLabel="Hủy xác nhận"
            actionIcon="cancel"
            onAction={() => runRegister('unregister')}
            disabled={saving}
            danger
          />
          <View style={styles.infoBox}>
            <MaterialIcons name="info-outline" size={18} color={BLUE} />
            <Text style={styles.infoText}>Tải minh chứng chứng chỉ chưa có trên cổng sinh viên (web cũng đang phát triển).</Text>
          </View>
        </>
      )}
    </View>
  );
}

// =====================================================================
// Hộp "Kết quả công nhận điểm"
// =====================================================================

function ResultsSection({ title, rows, total }: { title: string; rows: RecognitionResultRow[]; total: number }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {rows.length === 0 ? (
        <Text style={styles.emptyInline}>Không có dữ liệu</Text>
      ) : (
        rows.map((r, i) => (
          <View key={`${r.subjectCode}_${i}`} style={styles.resultRow}>
            <Text style={styles.checkName}>
              {i + 1}. {r.subjectName} ({r.subjectCode})
            </Text>
            <Text style={styles.checkMeta}>
              {r.credits || '—'} TC · Điểm công nhận: <Text style={styles.orange}>{r.recognizedScore || '—'}</Text>
            </Text>
            {r.recognitionInfo ? <Text style={styles.checkMeta}>Thông tin: {r.recognitionInfo}</Text> : null}
            <Text style={styles.checkMeta}>Phí công nhận: {formatMoney(r.fee)}</Text>
            <Text style={styles.checkMeta}>
              Khoa xác nhận: {r.facultyConfirm || '—'} · Đào tạo xác nhận: {r.trainingConfirm || '—'}
            </Text>
          </View>
        ))
      )}
      {rows.length > 0 ? <Text style={styles.totalText}>Tổng phí: {formatMoney(total)}</Text> : null}
    </View>
  );
}

function ResultsModal({
  planId,
  programId,
  planName,
  onClose,
}: {
  planId: string;
  programId: string;
  planName: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<RecognitionResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getResults(planId, programId)
      .then((r) => {
        if (cancelled) return;
        if (r.ok) setData(r.data);
        else setError(r.message);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errText(e, 'Không tải được kết quả công nhận điểm.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [planId, programId]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <StudentHeader
          title="Kết quả công nhận điểm"
          subtitle={planName || undefined}
          onBack={onClose}
        />
        <ScrollView contentContainerStyle={styles.modalBody}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Đang tải kết quả…</Text>
            </View>
          ) : error ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={20} color="#DC2626" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : !data || (data.fromTranscript.length === 0 && data.fromCertificate.length === 0) ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="inbox" size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>Chưa có kết quả công nhận điểm nào</Text>
            </View>
          ) : (
            <>
              <ResultsSection title="Công nhận từ bảng điểm" rows={data.fromTranscript} total={data.totalFeeTranscript} />
              <ResultsSection title="Công nhận từ chứng chỉ" rows={data.fromCertificate} total={data.totalFeeCertificate} />
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// =====================================================================
// Màn chính
// =====================================================================

const GradeRecognitionV3Screen = () => {
  useTheme();
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState('');
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [programs, setPrograms] = useState<PlanOption[]>([]);
  const [certTypes, setCertTypes] = useState<HtOption[]>([]);
  const [locations, setLocations] = useState<HtOption[]>([]);
  const [planId, setPlanId] = useState('');
  const [programId, setProgramId] = useState('');
  const [subjects, setSubjects] = useState<RecognitionSubject[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<TabKey>('transcript');
  const [resultsOpen, setResultsOpen] = useState(false);
  const [transcriptSubject, setTranscriptSubject] = useState<RecognitionSubject | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TranscriptFilter>('all');

  const reloadSubjects = useCallback(async (plan: string, program: string, notify = false) => {
    if (!program) return;
    setLoading(true);
    try {
      const r = await getSubjects(program, plan);
      setSearched(true);
      if (!r.ok) {
        setSubjects([]);
        setLoadError(r.message);
        return;
      }
      setLoadError('');
      setSubjects(r.items);
      if (notify && r.items.length === 0) Alert.alert('Thông báo', 'Không tìm thấy học phần nào');
    } catch (e) {
      setSubjects([]);
      setLoadError(errText(e, 'Không tải được danh sách học phần.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setBootError('');
    try {
      const [p, pr, ct, loc] = await Promise.all([getPlans(), getPrograms(), getCertTypes(), getLocations()]);
      const planList = p.ok ? p.items : [];
      const programList = pr.ok ? pr.items : [];
      if (!p.ok && !pr.ok) setBootError(p.message);
      setPlans(planList);
      setPrograms(programList);
      setCertTypes(ct);
      setLocations(loc);
      // Web: mặc định mục đầu tiên của mỗi danh sách
      const firstPlan = planList[0]?.id ?? '';
      const firstProgram = programList[0]?.id ?? '';
      setPlanId(firstPlan);
      setProgramId(firstProgram);
      if (firstProgram) await reloadSubjects(firstPlan, firstProgram);
    } catch (e) {
      setBootError(errText(e, 'Không tải được dữ liệu'));
    } finally {
      setBooting(false);
    }
  }, [reloadSubjects]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (programId) await reloadSubjects(planId, programId);
    else await bootstrap();
    setRefreshing(false);
  };

  const planName = plans.find((p) => p.id === planId)?.name ?? '';

  const counts = useMemo(() => {
    let registered = 0;
    let unregistered = 0;
    for (const s of subjects) {
      if (s.hasStatus) registered++;
      else unregistered++;
    }
    return { all: subjects.length, registered, unregistered };
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    const q = normalizeText(searchQuery);
    return subjects.filter((s) => {
      if (statusFilter === 'registered' && !s.hasStatus) return false;
      if (statusFilter === 'unregistered' && s.hasStatus) return false;
      if (q) {
        const hay = normalizeText(`${s.subjectCode} ${s.subjectName} ${s.statusName ?? ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subjects, searchQuery, statusFilter]);

  const emptyMessage = loadError
    ? loadError
    : searchQuery.trim() || statusFilter !== 'all'
    ? 'Không có học phần nào khớp bộ lọc đang chọn'
    : searched
    ? 'Không tìm thấy kết quả phù hợp'
    : 'Hãy chọn kế hoạch và chương trình để tải danh sách học phần.';

  const renderTranscriptTab = () => {
    if (loading) {
      return (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải dữ liệu…</Text>
        </View>
      );
    }
    return (
      <>
        {subjects.length > 0 && (
          <View style={styles.controlsWrap}>
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={19} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tìm mã hoặc tên học phần..."
                placeholderTextColor="#94A3B8"
                returnKeyType="search"
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <MaterialIcons name="close" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              {(
                [
                  { key: 'all', label: `Tất cả (${counts.all})` },
                  { key: 'unregistered', label: `Chưa ĐK (${counts.unregistered})` },
                  { key: 'registered', label: `Đã ĐK (${counts.registered})` },
                ] as { key: TranscriptFilter; label: string }[]
              ).map((c) => {
                const active = statusFilter === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setStatusFilter(c.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {filteredSubjects.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialIcons name={loadError ? 'error-outline' : 'inbox'} size={46} color="#94A3B8" />
            <Text style={styles.emptyText}>{emptyMessage}</Text>
            {(searchQuery.trim() !== '' || statusFilter !== 'all') && (
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                <Text style={styles.resetFilterText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredSubjects.map((s, i) => (
            <TouchableOpacity
              key={s.id || `${s.subjectId}_${i}`}
              style={[styles.subjectCard, s.hasStatus && styles.subjectCardDone]}
              onPress={() => setTranscriptSubject(s)}
              activeOpacity={0.75}
            >
              <View style={styles.subjectHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subjectTitle} numberOfLines={2}>
                    {s.subjectName}
                  </Text>
                  <View style={styles.subjectMetaRow}>
                    <Text style={styles.subjectCode}>{s.subjectCode}</Text>
                    <Text style={styles.dot}>·</Text>
                    <Text style={styles.checkMeta}>{s.credits || '—'} TC</Text>
                    {s.statusName ? (
                      <Text style={[styles.badge, s.hasStatus ? styles.badgeOk : styles.badgeMuted]}>
                        {s.statusName}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <MaterialIcons name="chevron-right" size={19} color="#CBD5E1" />
              </View>

              <View style={styles.scoreStrip}>
                <View style={styles.scoreCell}>
                  <Text style={styles.scoreCellLabel}>Tích lũy</Text>
                  <Text style={styles.scoreCellValue}>{s.currentResult || '—'}</Text>
                </View>
                <View style={styles.scoreDivider} />
                <View style={styles.scoreCell}>
                  <Text style={styles.scoreCellLabel}>Công nhận mới</Text>
                  <Text style={[styles.scoreCellValue, !!s.newResult && styles.orange]}>
                    {s.newResult || '—'}
                  </Text>
                </View>
                <View style={[styles.linkBtn, s.hasStatus && styles.linkBtnDone]}>
                  <MaterialIcons
                    name={s.hasStatus ? 'edit' : 'description'}
                    size={14}
                    color={s.hasStatus ? '#059669' : '#1D4ED8'}
                  />
                  <Text style={[styles.linkBtnText, s.hasStatus && { color: '#059669' }]}>
                    {s.hasStatus ? 'Xem / Sửa' : 'Nhập điểm'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </>
    );
  };

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Công nhận điểm"
        subtitle={counts.all > 0 ? `${counts.registered} đã ĐK · ${counts.all} học phần` : undefined}
        rightIcon="refresh"
        onRightPress={() => void onRefresh()}
        rightDisabled={refreshing}
      />

      {booting ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải dữ liệu…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
        >
          {bootError ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={20} color="#DC2626" />
              <Text style={styles.errorText}>{bootError}</Text>
            </View>
          ) : null}
          <View style={styles.card}>
            <SelectField
              label="Kế hoạch công nhận"
              value={planId}
              options={plans}
              placeholder="— Không tìm thấy dữ liệu —"
              onChange={(v) => {
                if (v === planId) return;
                setPlanId(v);
                void reloadSubjects(v, programId);
              }}
              disabled={plans.length === 0}
            />
            <SelectField
              label="Chương trình học"
              value={programId}
              options={programs}
              placeholder="— Không có chương trình —"
              onChange={(v) => {
                if (v === programId) return;
                setProgramId(v);
                void reloadSubjects(planId, v);
              }}
              disabled={programs.length === 0}
            />
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }, (!programId || loading) && styles.disabled]}
                onPress={() => void reloadSubjects(planId, programId, true)}
                disabled={!programId || loading}
              >
                <MaterialIcons name="school" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Xem học phần</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, styles.accentBtn, { flex: 1 }, !programId && styles.disabled]}
                onPress={() => setResultsOpen(true)}
                disabled={!programId}
              >
                <MaterialIcons name="fact-check" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Xem kết quả</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.tabBar}>
            {(
              [
                { key: 'transcript', label: `Từ bảng điểm${counts.all > 0 ? ` (${counts.all})` : ''}`, icon: 'description' },
                { key: 'certificate', label: 'Từ chứng chỉ', icon: 'workspace-premium' },
              ] as const
            ).map((t) => {
              const active = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                  onPress={() => setTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  activeOpacity={0.75}
                >
                  <MaterialIcons name={t.icon} size={16} color={active ? '#FFFFFF' : '#475569'} />
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Cả 2 tab luôn gắn, chỉ ẩn tab không chọn: đổi tab không mất dữ liệu đang nhập ở tab chứng chỉ */}
          <View style={tab === 'transcript' ? undefined : styles.hidden}>{renderTranscriptTab()}</View>
          <View style={tab === 'certificate' ? undefined : styles.hidden}>
            {/* key: đổi kế hoạch/chương trình thì làm mới tab, tránh lưu nhầm sang cặp mới */}
            <CertificateTab
              key={`${planId}|${programId}`}
              planId={planId}
              programId={programId}
              certTypes={certTypes}
              locations={locations}
            />
          </View>
        </ScrollView>
      )}

      {resultsOpen ? (
        <ResultsModal planId={planId} programId={programId} planName={planName} onClose={() => setResultsOpen(false)} />
      ) : null}
      {transcriptSubject ? (
        <TranscriptModal
          planId={planId}
          programId={programId}
          subject={transcriptSubject}
          locations={locations}
          onClose={() => setTranscriptSubject(null)}
          onSaved={() => void reloadSubjects(planId, programId)}
        />
      ) : null}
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
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  listContent: { padding: 12, paddingBottom: 32 },
  hidden: { display: 'none' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginVertical: 8 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inlineRow: { flexDirection: 'row' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  kvLabel: { fontSize: 12, color: '#6B7280', flex: 1 },
  kvValue: { fontSize: 13, color: '#111827', fontWeight: '600', marginLeft: 8 },
  orange: { color: '#EA580C', fontWeight: '700' },
  badge: { fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  badgeOk: { backgroundColor: '#DCFCE7', color: '#15803D' },
  badgeMuted: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 4,
  },
  linkBtnDone: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  linkBtnText: { color: '#1D4ED8', fontSize: 12, fontWeight: '700' },
  controlsWrap: { marginBottom: 10, gap: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A', paddingVertical: 0 },
  filterChipsRow: { flexDirection: 'row', gap: 6 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#1E3A8A' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  resetFilterBtn: {
    marginTop: 10,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetFilterText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  subjectCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  subjectCardDone: { backgroundColor: '#FAFFFC', borderColor: '#BBF7D0' },
  subjectHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  subjectTitle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 20 },
  subjectMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 4 },
  subjectCode: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  dot: { fontSize: 12, color: '#CBD5E1' },
  scoreStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  scoreCell: { flex: 1 },
  scoreCellLabel: { fontSize: 10.5, color: '#64748B', fontWeight: '600' },
  scoreCellValue: { fontSize: 13.5, color: '#0F172A', fontWeight: '700', marginTop: 1 },
  scoreDivider: { width: 1, height: 24, backgroundColor: '#E2E8F0' },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  checkName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  checkMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  gradeRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  resultRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  totalText: { marginTop: 8, fontSize: 13, fontWeight: '700', color: '#111827', textAlign: 'right' },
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
  hint: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  disabled: { opacity: 0.5 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  accentBtn: { backgroundColor: '#F97316' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DC2626',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  outlineBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
  dashedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingVertical: 12,
  },
  dashedBtnText: { color: BLUE, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  tabBtnActive: {
    backgroundColor: '#1E3A8A',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: { fontSize: 13.5, color: '#475569', fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  footer: { padding: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 24 },
  emptyText: { marginTop: 12, color: '#6B7280', fontSize: 14, textAlign: 'center' },
  emptyInline: { paddingVertical: 12, color: '#9CA3AF', fontStyle: 'italic', fontSize: 13, textAlign: 'center' },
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
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 4,
    borderLeftColor: BLUE,
    padding: 12,
    borderRadius: 6,
    gap: 8,
  },
  infoText: { color: '#1E3A8A', flex: 1, fontSize: 13, lineHeight: 18 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalKicker: { fontSize: 11, color: '#6B7280', textTransform: 'uppercase', textAlign: 'center' },
  modalHeaderTitle: { textAlign: 'center', fontSize: 15, fontWeight: '700', color: BLUE },
  modalBody: { padding: 12, paddingBottom: 32 },
}));

export default GradeRecognitionV3Screen;
