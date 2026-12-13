/**
 * Đăng ký xét - hoãn xét tốt nghiệp — cổng SV web /congsinhvien/hoctap/hoantotnghiep
 * (IUNEW-SinhVien: hoctap/hoantotnghiep/_components/*, src/lib/graduation.ts).
 *
 * Chọn chương trình → danh sách đợt xét; mỗi đợt: Xác nhận theo kế hoạch (tình trạng + lý do),
 * Khai minh chứng (chứng chỉ đã có), Kết quả minh chứng (danh sách → sửa/xoá), Tự xét tốt nghiệp.
 * Web cũng chưa có tải file minh chứng ở trang này ("đang phát triển") → app chỉ khai thông tin.
 */
import React, { useCallback, useEffect, useState } from 'react';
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
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import {
  deleteEvidenceCert,
  getCertSubtypes,
  getCertsToRecognize,
  getConfirmStatuses,
  getEvidenceCerts,
  getGradCertTypes,
  getGradPlans,
  getGradPrograms,
  getLocationsByType,
  getSelfEval,
  isPassResult,
  runSelfEval,
  saveEvidenceCert,
  saveGradConfirm,
  type EvidenceCert,
  type GradPlan,
  type HtOption,
  type SelfEvalData,
} from '../../services/sinhVien/graduationService';
import { SelectField, TextField } from './GradeRecognitionScreen';

const BLUE = '#1E40AF';

function errText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

function ModalShell({
  kicker,
  title,
  onClose,
  closeDisabled,
  footer,
  children,
}: {
  kicker: string;
  title: string;
  onClose: () => void;
  closeDisabled?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={() => !closeDisabled && onClose()}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} disabled={closeDisabled} style={styles.backButton}>
            <MaterialIcons name="close" size={24} color={BLUE} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalKicker}>{kicker}</Text>
            <Text style={styles.modalTitle} numberOfLines={2}>{title}</Text>
          </View>
          <View style={styles.backButton} />
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
    </Modal>
  );
}

// ===== Xác nhận theo kế hoạch =====
function ConfirmModal({
  plan,
  programId,
  statuses,
  onClose,
  onSaved,
}: {
  plan: GradPlan;
  programId: string;
  statuses: HtOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [statusId, setStatusId] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const doSave = async () => {
    setSaving(true);
    try {
      const r = await saveGradConfirm(plan.id, programId, statusId, description);
      if (!r.success) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      Alert.alert('Thành công', 'Lưu thành công');
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Lưu thất bại. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (!statusId) {
      Alert.alert('Thông báo', 'Vui lòng chọn tình trạng');
      return;
    }
    const statusName = statuses.find((s) => s.id === statusId)?.name ?? '';
    Alert.alert('Xác nhận', `Lưu tình trạng "${statusName}" cho đợt "${plan.name}"?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu', onPress: () => void doSave() },
    ]);
  };

  return (
    <ModalShell
      kicker="Xác nhận theo kế hoạch"
      title={plan.name}
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <TouchableOpacity style={[styles.primaryBtn, saving && styles.disabled]} onPress={save} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="save" size={18} color="#FFFFFF" />}
          <Text style={styles.primaryBtnText}>Lưu</Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.card}>
        <SelectField
          label="Tình trạng *"
          value={statusId}
          options={statuses}
          placeholder="— Chọn tình trạng —"
          onChange={setStatusId}
          disabled={saving}
          allowEmpty
        />
        <TextField
          label="Lý do"
          value={description}
          onChange={setDescription}
          placeholder="Nhập lý do…"
          disabled={saving}
          multiline
        />
      </View>
    </ModalShell>
  );
}

// ===== Khai / sửa minh chứng =====
function EvidenceModal({
  planId,
  certsToRecognize,
  certTypes,
  edit,
  onClose,
  onSaved,
}: {
  planId: string;
  certsToRecognize: HtOption[];
  certTypes: HtOption[];
  edit?: EvidenceCert | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [certToRecognizeId, setCertToRecognizeId] = useState(edit?.certTypeId ?? '');
  const [certInfoId, setCertInfoId] = useState(edit?.certInfoId ?? '');
  const [recognitionTypeId, setRecognitionTypeId] = useState(edit?.recognitionTypeId ?? '');
  const [locationId, setLocationId] = useState(edit?.locationId ?? '');
  const [score, setScore] = useState(edit?.score ?? '');
  const [issueDate, setIssueDate] = useState(edit?.issueDate ?? '');
  const [expiryDate, setExpiryDate] = useState(edit?.expiryDate ?? '');
  const [subtypes, setSubtypes] = useState<HtOption[]>([]);
  const [locations, setLocations] = useState<HtOption[]>([]);
  const [saving, setSaving] = useState(false);

  // Loại công nhận theo loại chứng chỉ
  useEffect(() => {
    setSubtypes([]);
    if (!certInfoId) return;
    let cancelled = false;
    getCertSubtypes(certInfoId)
      .then((r) => {
        if (cancelled) return;
        if (r.ok) setSubtypes(r.items);
        else Alert.alert('Thông báo', r.message);
      })
      .catch((e: unknown) => {
        if (!cancelled) Alert.alert('Lỗi', errText(e, 'Không tải được danh sách loại công nhận.'));
      });
    return () => {
      cancelled = true;
    };
  }, [certInfoId]);

  // Cơ sở đào tạo theo loại công nhận
  useEffect(() => {
    setLocations([]);
    if (!recognitionTypeId) return;
    let cancelled = false;
    getLocationsByType(recognitionTypeId)
      .then((r) => {
        if (cancelled) return;
        if (r.ok) setLocations(r.items);
        else Alert.alert('Thông báo', r.message);
      })
      .catch((e: unknown) => {
        if (!cancelled) Alert.alert('Lỗi', errText(e, 'Không tải được danh sách cơ sở đào tạo.'));
      });
    return () => {
      cancelled = true;
    };
  }, [recognitionTypeId]);

  const doSave = async () => {
    setSaving(true);
    try {
      const r = await saveEvidenceCert(planId, {
        id: edit?.id,
        certToRecognizeId,
        certInfoId,
        recognitionTypeId,
        locationId,
        score,
        issueDate,
        expiryDate,
        note: '',
      });
      if (!r.success) {
        Alert.alert('Thông báo', r.message);
        return;
      }
      Alert.alert('Thành công', r.message);
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert('Lỗi', errText(e, 'Lưu thất bại. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (!certToRecognizeId || !certInfoId) {
      Alert.alert('Thông báo', 'Vui lòng chọn chứng chỉ cần công nhận và loại chứng chỉ');
      return;
    }
    Alert.alert('Xác nhận', edit ? 'Cập nhật minh chứng này?' : 'Thêm minh chứng chứng chỉ đã có?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu', onPress: () => void doSave() },
    ]);
  };

  const remove = () => {
    if (!edit?.id) return;
    Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn xóa minh chứng này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await deleteEvidenceCert(edit.id);
            // Xóa không thành công → giữ hộp mở
            if (!r.success) {
              Alert.alert('Thông báo', r.message);
              return;
            }
            Alert.alert('Thành công', 'Xóa thành công');
            onSaved();
            onClose();
          } catch (e) {
            Alert.alert('Lỗi', errText(e, 'Xóa thất bại. Vui lòng thử lại.'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <ModalShell
      kicker={edit ? 'Sửa minh chứng' : 'Khai chứng chỉ đã có (Minh chứng)'}
      title={edit ? edit.categoryName || 'Minh chứng' : 'Thêm mới minh chứng'}
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <View style={styles.btnRow}>
          {edit ? (
            <TouchableOpacity style={[styles.outlineBtn, saving && styles.disabled]} onPress={remove} disabled={saving}>
              <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
              <Text style={styles.outlineBtnText}>Xóa</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }, saving && styles.disabled]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="save" size={18} color="#FFFFFF" />}
            <Text style={styles.primaryBtnText}>Lưu</Text>
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.card}>
        <SelectField
          label="Chứng chỉ cần công nhận *"
          value={certToRecognizeId}
          options={certsToRecognize}
          placeholder="— Chọn —"
          onChange={setCertToRecognizeId}
          disabled={saving}
          allowEmpty
        />
        <SelectField
          label="Loại chứng chỉ *"
          value={certInfoId}
          options={certTypes}
          placeholder="— Chọn —"
          onChange={(v) => {
            setCertInfoId(v);
            setRecognitionTypeId('');
            setLocationId('');
          }}
          disabled={saving}
          allowEmpty
        />
        <SelectField
          label="Loại công nhận"
          value={recognitionTypeId}
          options={subtypes}
          placeholder={subtypes.length === 0 ? '— Chọn loại chứng chỉ trước —' : '— Chọn —'}
          onChange={(v) => {
            setRecognitionTypeId(v);
            setLocationId('');
          }}
          disabled={saving || subtypes.length === 0}
          allowEmpty
        />
        <SelectField
          label="Cơ sở đào tạo"
          value={locationId}
          options={locations}
          placeholder={locations.length === 0 ? '— Chọn loại công nhận trước —' : '— Chọn —'}
          onChange={setLocationId}
          disabled={saving || locations.length === 0}
          allowEmpty
        />
        <TextField label="Kết quả" value={score} onChange={setScore} disabled={saving} />
        <View style={styles.inlineRow}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Ngày cấp"
              value={issueDate}
              onChange={setIssueDate}
              placeholder="dd/mm/yyyy"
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
              placeholder="dd/mm/yyyy"
              keyboardType="numbers-and-punctuation"
              disabled={saving}
            />
          </View>
        </View>
      </View>
      <View style={styles.infoBox}>
        <MaterialIcons name="info-outline" size={18} color={BLUE} />
        <Text style={styles.infoText}>Tải file minh chứng chưa có trên cổng sinh viên (web cũng đang phát triển).</Text>
      </View>
    </ModalShell>
  );
}

// ===== Kết quả minh chứng (danh sách chứng chỉ đã khai) =====
function CertsModal({
  plan,
  certsToRecognize,
  certTypes,
  onClose,
}: {
  plan: GradPlan;
  certsToRecognize: HtOption[];
  certTypes: HtOption[];
  onClose: () => void;
}) {
  const [certs, setCerts] = useState<EvidenceCert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<EvidenceCert | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getEvidenceCerts(plan.id);
      if (!r.ok) {
        setError(r.message);
        setCerts([]);
        return;
      }
      setError('');
      setCerts(r.items);
    } catch (e) {
      setError(errText(e, 'Không tải được danh sách chứng chỉ.'));
    } finally {
      setLoading(false);
    }
  }, [plan.id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ModalShell kicker="Kết quả chứng chỉ" title={plan.name} onClose={onClose}>
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={20} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : certs.length === 0 ? (
        <View style={styles.emptyBox}>
          <MaterialIcons name="workspace-premium" size={48} color="#9CA3AF" />
          <Text style={styles.emptyText}>Hiện tại chưa có chứng chỉ nào</Text>
        </View>
      ) : (
        certs.map((c, i) => (
          <View key={c.id || String(i)} style={styles.card}>
            <View style={styles.rowHead}>
              <Text style={[styles.planName, { flex: 1 }]}>
                {i + 1}. {c.categoryName || '—'}
              </Text>
              <TouchableOpacity onPress={() => setEditing(c)} accessibilityLabel="Sửa" style={styles.iconBtn}>
                <MaterialIcons name="edit" size={20} color="#3B82F6" />
              </TouchableOpacity>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Kết quả</Text>
              <Text style={[styles.kvValue, { color: '#EA580C' }]}>{c.score || '—'}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Cơ sở đào tạo</Text>
              <Text style={styles.kvValue}>{c.locationName || '—'}</Text>
            </View>
            {c.issueDate || c.expiryDate ? (
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Ngày cấp / hết hạn</Text>
                <Text style={styles.kvValue}>
                  {c.issueDate || '—'} / {c.expiryDate || '—'}
                </Text>
              </View>
            ) : null}
          </View>
        ))
      )}
      {editing ? (
        <EvidenceModal
          planId={plan.id}
          certsToRecognize={certsToRecognize}
          certTypes={certTypes}
          edit={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
    </ModalShell>
  );
}

// ===== Tự xét tốt nghiệp =====
function SelfEvalModal({ plan, onClose }: { plan: GradPlan; onClose: () => void }) {
  const [data, setData] = useState<SelfEvalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getSelfEval(plan.id);
      if (!r.ok) {
        setError(r.message);
        setData(null);
        return;
      }
      setError('');
      setData(r.data);
    } catch (e) {
      setError(errText(e, 'Không tải được kết quả tự xét tốt nghiệp.'));
    } finally {
      setLoading(false);
    }
  }, [plan.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = () => {
    Alert.alert('Xác nhận', 'Bạn có chắc chắn thực hiện xét điều kiện tốt nghiệp?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xét',
        onPress: async () => {
          setRunning(true);
          try {
            const r = await runSelfEval(plan.id);
            if (!r.success) {
              Alert.alert('Thông báo', r.message);
              return;
            }
            Alert.alert('Thành công', 'Thực hiện xong');
            void load();
          } catch (e) {
            Alert.alert('Lỗi', errText(e, 'Xét thất bại. Vui lòng thử lại.'));
          } finally {
            setRunning(false);
          }
        },
      },
    ]);
  };

  const result = data?.result ?? '';
  const pass = isPassResult(result);

  return (
    <ModalShell
      kicker="Tự xét tốt nghiệp"
      title={plan.name}
      onClose={onClose}
      closeDisabled={running}
      footer={
        <TouchableOpacity style={[styles.primaryBtn, styles.successBtn, running && styles.disabled]} onPress={run} disabled={running}>
          {running ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="fact-check" size={18} color="#FFFFFF" />}
          <Text style={styles.primaryBtnText}>Xét</Text>
        </TouchableOpacity>
      }
    >
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={20} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <>
          <View style={[styles.card, { alignItems: 'center' }]}>
            <Text style={styles.kvLabel}>KẾT QUẢ</Text>
            <Text style={[styles.resultText, { color: pass ? '#16A34A' : result ? '#DC2626' : '#6B7280' }]}>
              {result || '—'}
            </Text>
            {data?.condition ? <Text style={styles.hint}>{data.condition}</Text> : null}
          </View>
          <Text style={styles.sectionTitle}>Lý do</Text>
          {!data?.criteria.length ? (
            <Text style={styles.emptyInline}>Chưa có tiêu chí xét</Text>
          ) : (
            data.criteria.map((c, i) => (
              <View key={`${c.name}_${i}`} style={styles.card}>
                <Text style={styles.planName}>
                  {i + 1}. {c.name}
                </Text>
                <Text style={[styles.hint, { color: isPassResult(c.result) ? '#16A34A' : '#111827' }]}>{c.result || '—'}</Text>
              </View>
            ))
          )}
        </>
      )}
    </ModalShell>
  );
}

// ===== Màn chính =====
const GraduationApplicationScreen = () => {
  const navigation = useNavigation();
  const [booting, setBooting] = useState(true);
  const [programs, setPrograms] = useState<HtOption[]>([]);
  const [programId, setProgramId] = useState('');
  const [plans, setPlans] = useState<GradPlan[]>([]);
  const [certTypes, setCertTypes] = useState<HtOption[]>([]);
  const [certsToRecognize, setCertsToRecognize] = useState<HtOption[]>([]);
  const [statuses, setStatuses] = useState<HtOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [confirmPlan, setConfirmPlan] = useState<GradPlan | null>(null);
  const [evidencePlan, setEvidencePlan] = useState<GradPlan | null>(null);
  const [certsPlan, setCertsPlan] = useState<GradPlan | null>(null);
  const [selfEvalPlan, setSelfEvalPlan] = useState<GradPlan | null>(null);

  const reload = useCallback(async (program: string, notify = false) => {
    setLoading(true);
    setLoadError('');
    try {
      const r = await getGradPlans(program);
      if (notify) setSearched(true);
      if (!r.ok) {
        setLoadError(r.message);
        setPlans([]);
        return;
      }
      setPlans(r.items);
    } catch (e) {
      setLoadError(errText(e, 'Không tải được danh sách đợt xét tốt nghiệp. Vui lòng thử lại.'));
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const [pr, ct, cr, st] = await Promise.all([
        getGradPrograms(),
        getGradCertTypes(),
        getCertsToRecognize(),
        getConfirmStatuses(),
      ]);
      const list = pr.ok ? pr.items : [];
      setPrograms(list);
      setCertTypes(ct);
      setCertsToRecognize(cr);
      setStatuses(st);
      if (!pr.ok) setLoadError(pr.message);
      const first = list[0]?.id ?? '';
      setProgramId(first);
      if (first) await reload(first);
    } catch (e) {
      setLoadError(errText(e, 'Không tải được dữ liệu'));
    } finally {
      setBooting(false);
    }
  }, [reload]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (programId) await reload(programId);
    else await bootstrap();
    setRefreshing(false);
  };

  const renderPlan = ({ item: p, index }: { item: GradPlan; index: number }) => (
    <View style={styles.card}>
      <View style={styles.rowHead}>
        <View style={styles.indexBadge}>
          <Text style={styles.indexText}>{index + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.planName}>{p.name || '—'}</Text>
          {p.categoryName ? <Text style={styles.hint}>{p.categoryName}</Text> : null}
        </View>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Xác nhận theo kế hoạch</Text>
        <Text style={styles.kvValue}>{p.registrationStatus || '—'}</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Phản hồi</Text>
        <Text style={[styles.kvValue, { color: isPassResult(p.feedback) ? '#16A34A' : '#111827' }]}>{p.feedback || '—'}</Text>
      </View>
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => setConfirmPlan(p)}>
          <MaterialIcons name="assignment-turned-in" size={16} color="#3B82F6" />
          <Text style={styles.actionBtnText}>Xác nhận</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => setEvidencePlan(p)}>
          <MaterialIcons name="note-add" size={16} color="#3B82F6" />
          <Text style={styles.actionBtnText}>Khai minh chứng</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => setCertsPlan(p)}>
          <MaterialIcons name="workspace-premium" size={16} color="#3B82F6" />
          <Text style={styles.actionBtnText}>Kết quả minh chứng</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => setSelfEvalPlan(p)}>
          <MaterialIcons name="fact-check" size={16} color="#3B82F6" />
          <Text style={styles.actionBtnText}>Tự xét</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', BLUE]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Xét - hoãn xét tốt nghiệp</Text>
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
          data={loading ? [] : plans}
          keyExtractor={(p, i) => p.id || String(i)}
          renderItem={renderPlan}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
          ListHeaderComponent={
            <>
              <View style={styles.card}>
                <SelectField
                  label="Chương trình học"
                  value={programId}
                  options={programs}
                  placeholder="— Không có chương trình —"
                  onChange={(v) => {
                    setProgramId(v);
                    void reload(v, true);
                  }}
                  disabled={programs.length === 0 || loading}
                />
                <TouchableOpacity
                  style={[styles.primaryBtn, (loading || !programId) && styles.disabled]}
                  onPress={() => void reload(programId, true)}
                  disabled={loading || !programId}
                >
                  {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="search" size={18} color="#FFFFFF" />}
                  <Text style={styles.primaryBtnText}>Tìm kiếm</Text>
                </TouchableOpacity>
              </View>
              {loading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            loading ? null : (
              <View style={styles.emptyBox}>
                <MaterialIcons name={loadError ? 'error-outline' : searched ? 'search-off' : 'school'} size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>
                  {loadError ||
                    (searched
                      ? 'Chương trình học này hiện chưa có đợt xét - hoãn xét tốt nghiệp nào.'
                      : 'Hiện tại chưa có đợt xét - hoãn xét tốt nghiệp nào')}
                </Text>
              </View>
            )
          }
        />
      )}

      {confirmPlan ? (
        <ConfirmModal
          plan={confirmPlan}
          programId={programId}
          statuses={statuses}
          onClose={() => setConfirmPlan(null)}
          onSaved={() => void reload(programId)}
        />
      ) : null}
      {evidencePlan ? (
        <EvidenceModal
          planId={evidencePlan.id}
          certsToRecognize={certsToRecognize}
          certTypes={certTypes}
          onClose={() => setEvidencePlan(null)}
          onSaved={() => void reload(programId)}
        />
      ) : null}
      {certsPlan ? (
        <CertsModal
          plan={certsPlan}
          certsToRecognize={certsToRecognize}
          certTypes={certTypes}
          onClose={() => setCertsPlan(null)}
        />
      ) : null}
      {selfEvalPlan ? <SelfEvalModal plan={selfEvalPlan} onClose={() => setSelfEvalPlan(null)} /> : null}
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  indexBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: { color: BLUE, fontWeight: '700', fontSize: 12 },
  planName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  kvLabel: { fontSize: 12, color: '#6B7280', flex: 1 },
  kvValue: { fontSize: 13, color: '#111827', fontWeight: '600', marginLeft: 8, flexShrink: 1, textAlign: 'right' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
    minHeight: 40,
  },
  actionBtnText: { color: BLUE, fontSize: 13, fontWeight: '600' },
  iconBtn: { padding: 6 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginVertical: 8 },
  resultText: { fontSize: 20, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  inlineRow: { flexDirection: 'row' },
  btnRow: { flexDirection: 'row', gap: 10 },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  disabled: { opacity: 0.5 },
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
  modalTitle: { textAlign: 'center', fontSize: 15, fontWeight: '700', color: BLUE },
  modalBody: { padding: 12, paddingBottom: 32 },
});

export default GraduationApplicationScreen;
