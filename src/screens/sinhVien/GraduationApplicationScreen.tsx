/**
 * Đăng ký xét - hoãn xét tốt nghiệp — cổng SV web /congsinhvien/hoctap/hoantotnghiep
 * (IUNEW-SinhVien: hoctap/hoantotnghiep/_components/*, src/lib/graduation.ts).
 *
 * Chọn chương trình → danh sách đợt xét; mỗi đợt: Xác nhận theo kế hoạch (tình trạng + lý do),
 * Khai minh chứng (chứng chỉ đã có), Kết quả minh chứng (danh sách → sửa/xoá), Tự xét tốt nghiệp.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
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
import StudentHeader from '../../components/StudentHeader';
import { SelectField, TextField } from './GradeRecognitionScreen';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

const BLUE = '#1E3A8A';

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
      <View style={styles.container}>
        <StudentHeader
          title={kicker}
          subtitle={title}
          onBack={() => !closeDisabled && onClose()}
        />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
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
      Alert.alert('Thành công', 'Lưu xác nhận thành công');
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
          <Text style={styles.primaryBtnText}>Lưu xác nhận</Text>
        </TouchableOpacity>
      }
    >
      {!!plan.registrationStatus && (
        <View style={styles.currentStatusBanner}>
          <MaterialIcons name="info-outline" size={17} color="#1D4ED8" />
          <Text style={styles.currentStatusText}>
            Trạng thái hiện tại: <Text style={{ fontWeight: '700' }}>{plan.registrationStatus}</Text>
          </Text>
        </View>
      )}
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
          label="Lý do (không bắt buộc)"
          value={description}
          onChange={setDescription}
          placeholder="Nhập lý do đăng ký hoặc hoãn xét…"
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
      kicker={edit ? 'Sửa minh chứng' : 'Khai chứng chỉ đã có'}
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
            <Text style={styles.primaryBtnText}>Lưu minh chứng</Text>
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
        <TextField label="Kết quả / Điểm số" value={score} onChange={setScore} placeholder="VD: 6.5, 650, Đạt..." disabled={saving} />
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
  const [addingNew, setAddingNew] = useState(false);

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
    <ModalShell
      kicker="Kết quả minh chứng"
      title={plan.name}
      onClose={onClose}
      footer={
        <TouchableOpacity style={styles.primaryBtn} onPress={() => setAddingNew(true)}>
          <MaterialIcons name="add-circle-outline" size={19} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Thêm minh chứng mới</Text>
        </TouchableOpacity>
      }
    >
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải danh sách chứng chỉ…</Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={20} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : certs.length === 0 ? (
        <View style={styles.emptyCard}>
          <MaterialIcons name="workspace-premium" size={48} color="#94A3B8" />
          <Text style={styles.emptyTitle}>Chưa có chứng chỉ nào</Text>
          <Text style={styles.emptyText}>Bấm "Thêm minh chứng mới" ở bên dưới để khai báo chứng chỉ đã có.</Text>
        </View>
      ) : (
        certs.map((c, i) => (
          <TouchableOpacity
            key={c.id || String(i)}
            style={styles.certCard}
            onPress={() => setEditing(c)}
            activeOpacity={0.75}
          >
            <View style={styles.rowHead}>
              <View style={styles.certIconBox}>
                <MaterialIcons name="workspace-premium" size={20} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.planName} numberOfLines={2}>
                  {c.categoryName || 'Chứng chỉ'}
                </Text>
                {!!c.locationName && (
                  <Text style={styles.certSub} numberOfLines={1}>
                    {c.locationName}
                  </Text>
                )}
              </View>
              <View style={styles.certScoreBadge}>
                <Text style={styles.certScoreText}>{c.score || '—'}</Text>
              </View>
            </View>
            {(c.issueDate || c.expiryDate) ? (
              <View style={styles.certDatesRow}>
                <MaterialIcons name="event" size={14} color="#64748B" />
                <Text style={styles.certDatesText}>
                  Cấp: {c.issueDate || '—'} · Hết hạn: {c.expiryDate || '—'}
                </Text>
                <Text style={styles.certEditHint}>Sửa ›</Text>
              </View>
            ) : (
              <View style={styles.certDatesRow}>
                <Text style={[styles.certDatesText, { flex: 1 }]}>Chạm để chỉnh sửa hoặc xóa</Text>
                <Text style={styles.certEditHint}>Sửa ›</Text>
              </View>
            )}
          </TouchableOpacity>
        ))
      )}

      {(editing || addingNew) ? (
        <EvidenceModal
          planId={plan.id}
          certsToRecognize={certsToRecognize}
          certTypes={certTypes}
          edit={editing}
          onClose={() => {
            setEditing(null);
            setAddingNew(false);
          }}
          onSaved={() => {
            setEditing(null);
            setAddingNew(false);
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
    Alert.alert('Xác nhận', 'Thực hiện tự xét điều kiện tốt nghiệp cho đợt này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Chạy tự xét',
        onPress: async () => {
          setRunning(true);
          try {
            const r = await runSelfEval(plan.id);
            if (!r.success) {
              Alert.alert('Thông báo', r.message);
              return;
            }
            Alert.alert('Thành công', 'Đã cập nhật kết quả tự xét tốt nghiệp');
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
  const passedCriteria = data?.criteria.filter((c) => isPassResult(c.result)).length ?? 0;
  const totalCriteria = data?.criteria.length ?? 0;

  return (
    <ModalShell
      kicker="Tự xét tốt nghiệp"
      title={plan.name}
      onClose={onClose}
      closeDisabled={running}
      footer={
        <TouchableOpacity
          style={[styles.primaryBtn, styles.successBtn, running && styles.disabled]}
          onPress={run}
          disabled={running}
        >
          {running ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <MaterialIcons name="fact-check" size={19} color="#FFFFFF" />
          )}
          <Text style={styles.primaryBtnText}>Chạy tự xét điều kiện</Text>
        </TouchableOpacity>
      }
    >
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải kết quả tự xét…</Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={20} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <>
          <View
            style={[
              styles.evalHeroCard,
              pass
                ? styles.evalHeroPass
                : result
                  ? styles.evalHeroFail
                  : styles.evalHeroNeutral,
            ]}
          >
            <View
              style={[
                styles.evalHeroIcon,
                { backgroundColor: pass ? '#DCFCE7' : result ? '#FEE2E2' : '#F1F5F9' },
              ]}
            >
              <MaterialIcons
                name={pass ? 'verified' : result ? 'warning-amber' : 'hourglass-empty'}
                size={28}
                color={pass ? '#059669' : result ? '#DC2626' : '#64748B'}
              />
            </View>
            <Text style={styles.evalHeroLabel}>KẾT QUẢ TỰ XÉT</Text>
            <Text
              style={[
                styles.resultText,
                { color: pass ? '#059669' : result ? '#DC2626' : '#64748B' },
              ]}
            >
              {result || 'Chưa thực hiện xét'}
            </Text>
            {data?.condition ? <Text style={styles.evalHeroSub}>{data.condition}</Text> : null}
            {totalCriteria > 0 && (
              <View style={styles.criteriaProgressPill}>
                <Text style={styles.criteriaProgressText}>
                  Đạt {passedCriteria}/{totalCriteria} tiêu chí
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>Chi tiết tiêu chí xét ({totalCriteria})</Text>
          {totalCriteria === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Chưa có tiêu chí xét — hãy bấm "Chạy tự xét điều kiện" bên dưới.</Text>
            </View>
          ) : (
            data!.criteria.map((c, i) => {
              const ok = isPassResult(c.result);
              return (
                <View key={`${c.name}_${i}`} style={[styles.criterionCard, ok && styles.criterionCardOk]}>
                  <MaterialIcons
                    name={ok ? 'check-circle' : c.result ? 'cancel' : 'radio-button-unchecked'}
                    size={20}
                    color={ok ? '#059669' : c.result ? '#DC2626' : '#94A3B8'}
                    style={{ marginTop: 1 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.criterionName}>
                      {i + 1}. {c.name}
                    </Text>
                    <Text
                      style={[
                        styles.criterionResult,
                        { color: ok ? '#059669' : c.result ? '#DC2626' : '#64748B' },
                      ]}
                    >
                      {c.result || 'Chưa đánh giá'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </>
      )}
    </ModalShell>
  );
}

// ===== Màn chính =====
const GraduationApplicationScreen = () => {
  useTheme();
  const [booting, setBooting] = useState(true);
  const [programs, setPrograms] = useState<HtOption[]>([]);
  const [programId, setProgramId] = useState('');
  const [showProgramSheet, setShowProgramSheet] = useState(false);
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

  const selectedProgramName = useMemo(
    () => programs.find((p) => p.id === programId)?.name || 'Chọn chương trình học',
    [programs, programId],
  );

  const renderPlan = ({ item: p, index }: { item: GradPlan; index: number }) => {
    const passFb = isPassResult(p.feedback);
    const hasReg = Boolean(p.registrationStatus && p.registrationStatus.trim());

    return (
      <View style={styles.planCard}>
        {/* Plan header */}
        <View style={styles.planHead}>
          <View style={styles.planIconBox}>
            <MaterialIcons name="school" size={20} color="#1D4ED8" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.planTopMeta}>
              <Text style={styles.planIndex}>Đợt #{index + 1}</Text>
              {!!p.categoryName && (
                <View style={styles.catPill}>
                  <Text style={styles.catPillText} numberOfLines={1}>
                    {p.categoryName}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.planName}>{p.name || '—'}</Text>
          </View>
        </View>

        {/* Status 2-box strip */}
        <View style={styles.statusStrip}>
          <View style={styles.statusCell}>
            <Text style={styles.statusCellLabel}>Xác nhận kế hoạch</Text>
            <Text
              style={[
                styles.statusCellVal,
                hasReg && { color: '#1D4ED8' },
              ]}
              numberOfLines={2}
            >
              {p.registrationStatus || 'Chưa xác nhận'}
            </Text>
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusCell}>
            <Text style={styles.statusCellLabel}>Phản hồi / Kết quả</Text>
            <Text
              style={[
                styles.statusCellVal,
                passFb ? { color: '#059669' } : p.feedback ? { color: '#D97706' } : null,
              ]}
              numberOfLines={2}
            >
              {p.feedback || 'Chưa có'}
            </Text>
          </View>
        </View>

        {/* Clean 2x2 Action Grid */}
        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={[styles.actionTile, styles.actionPrimary]}
            onPress={() => setConfirmPlan(p)}
            activeOpacity={0.78}
          >
            <MaterialIcons name="assignment-turned-in" size={17} color="#FFFFFF" />
            <Text style={[styles.actionTileText, { color: '#FFFFFF' }]}>Xác nhận</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionTile, styles.actionGreen]}
            onPress={() => setSelfEvalPlan(p)}
            activeOpacity={0.78}
          >
            <MaterialIcons name="fact-check" size={17} color="#FFFFFF" />
            <Text style={[styles.actionTileText, { color: '#FFFFFF' }]}>Tự xét ĐK</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionTile}
            onPress={() => setEvidencePlan(p)}
            activeOpacity={0.75}
          >
            <MaterialIcons name="note-add" size={17} color="#1D4ED8" />
            <Text style={styles.actionTileText}>Khai minh chứng</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionTile}
            onPress={() => setCertsPlan(p)}
            activeOpacity={0.75}
          >
            <MaterialIcons name="workspace-premium" size={17} color="#7C3AED" />
            <Text style={[styles.actionTileText, { color: '#6D28D9' }]}>KQ minh chứng</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Xét tốt nghiệp"
        subtitle={plans.length > 0 ? `${plans.length} đợt xét khả dụng` : 'Đăng ký & hoãn xét tốt nghiệp'}
        rightIcon="refresh"
        onRightPress={() => void onRefresh()}
        rightDisabled={refreshing}
      >
        {/* Program Picker Pill inside Header */}
        <TouchableOpacity
          style={styles.headerPickerBtn}
          onPress={() => setShowProgramSheet(true)}
          disabled={programs.length === 0 || booting}
          activeOpacity={0.8}
        >
          <MaterialIcons name="menu-book" size={16} color="#DBEAFE" />
          <Text style={styles.headerPickerText} numberOfLines={1}>
            {booting
              ? 'Đang tải chương trình...'
              : programs.length === 0
                ? 'Chưa có chương trình học'
                : selectedProgramName}
          </Text>
          {programs.length > 1 && (
            <MaterialIcons name="keyboard-arrow-down" size={20} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </StudentHeader>

      {booting ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563EB" />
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
            loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#2563EB" />
                <Text style={styles.loadingText}>Đang tải danh sách đợt xét…</Text>
              </View>
            ) : (
              <View style={styles.guideBanner}>
                <MaterialIcons name="tips-and-updates" size={18} color="#1D4ED8" />
                <Text style={styles.guideText}>
                  Chọn đợt xét bên dưới để <Text style={{ fontWeight: '700' }}>xác nhận / hoãn xét</Text>, khai báo chứng chỉ ngoại ngữ – tin học và chạy{' '}
                  <Text style={{ fontWeight: '700' }}>tự xét điều kiện tốt nghiệp</Text>.
                </Text>
              </View>
            )
          }
          ListEmptyComponent={
            loading ? null : (
              <View style={styles.emptyCard}>
                <MaterialIcons
                  name={loadError ? 'error-outline' : searched ? 'search-off' : 'school'}
                  size={48}
                  color={loadError ? '#DC2626' : '#94A3B8'}
                />
                <Text style={styles.emptyTitle}>
                  {loadError ? 'Không tải được dữ liệu' : 'Chưa có đợt xét tốt nghiệp'}
                </Text>
                <Text style={styles.emptyText}>
                  {loadError ||
                    (searched
                      ? 'Chương trình học này hiện chưa có đợt xét - hoãn xét tốt nghiệp nào.'
                      : 'Hiện tại chưa có đợt xét - hoãn xét tốt nghiệp nào đang mở.')}
                </Text>
                {!!loadError && (
                  <TouchableOpacity style={styles.retryBtn} onPress={() => void onRefresh()}>
                    <Text style={styles.retryBtnText}>Thử lại</Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
        />
      )}

      {/* Program Picker Sheet */}
      <Modal
        visible={showProgramSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowProgramSheet(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={{ flex: 1, width: '100%' }}
            onPress={() => setShowProgramSheet(false)}
          />
          <View style={styles.pickerSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Chọn chương trình học</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowProgramSheet(false)}
              >
                <MaterialIcons name="close" size={19} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {programs.map((pr) => {
                const active = pr.id === programId;
                return (
                  <TouchableOpacity
                    key={pr.id}
                    style={[styles.pickerItem, active && styles.pickerItemActive]}
                    onPress={() => {
                      setShowProgramSheet(false);
                      if (pr.id === programId) return;
                      setProgramId(pr.id);
                      void reload(pr.id, true);
                    }}
                  >
                    <Text style={[styles.pickerItemText, active && styles.pickerItemTextActive]}>
                      {pr.name}
                    </Text>
                    {active && <MaterialIcons name="check-circle" size={20} color="#1D4ED8" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  listContent: { padding: 14, paddingBottom: 32 },

  headerPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    gap: 8,
  },
  headerPickerText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  guideBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  guideText: { flex: 1, fontSize: 12.5, color: '#1E3A8A', lineHeight: 18 },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  planHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  planIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTopMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  planIndex: { fontSize: 11.5, fontWeight: '800', color: '#1D4ED8' },
  catPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: '75%',
  },
  catPillText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  planName: { fontSize: 15, fontWeight: '700', color: '#0F172A', lineHeight: 20 },

  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 10,
  },
  statusCell: { flex: 1 },
  statusCellLabel: { fontSize: 11, color: '#64748B', fontWeight: '600', marginBottom: 2 },
  statusCellVal: { fontSize: 13, color: '#334155', fontWeight: '700' },
  statusDivider: { width: 1, height: 28, backgroundColor: '#E2E8F0' },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#EFF6FF',
  },
  actionPrimary: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  actionGreen: { backgroundColor: '#059669', borderColor: '#059669' },
  actionTileText: { color: '#1D4ED8', fontSize: 13, fontWeight: '700' },

  // Confirm modal status banner
  currentStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  currentStatusText: { flex: 1, fontSize: 13, color: '#1E3A8A' },

  // Cert cards
  certCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  certIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  certSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  certScoreBadge: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  certScoreText: { fontSize: 13.5, fontWeight: '800', color: '#EA580C' },
  certDatesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  certDatesText: { flex: 1, fontSize: 12, color: '#64748B' },
  certEditHint: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },

  // Self Eval
  evalHeroCard: {
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
  },
  evalHeroPass: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  evalHeroFail: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  evalHeroNeutral: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  evalHeroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  evalHeroLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', letterSpacing: 0.6 },
  resultText: { fontSize: 20, fontWeight: '800', textTransform: 'uppercase', marginTop: 4, textAlign: 'center' },
  evalHeroSub: { fontSize: 12.5, color: '#475569', marginTop: 6, textAlign: 'center' },
  criteriaProgressPill: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  criteriaProgressText: { fontSize: 12, fontWeight: '700', color: '#1E3A8A' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginBottom: 8 },
  criterionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  criterionCardOk: { borderColor: '#BBF7D0', backgroundColor: '#FAFFFC' },
  criterionName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  criterionResult: { fontSize: 12.5, fontWeight: '600', marginTop: 3 },

  inlineRow: { flexDirection: 'row' },
  btnRow: { flexDirection: 'row', gap: 10 },
  disabled: { opacity: 0.5 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E3A8A',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
    minHeight: 46,
  },
  successBtn: { backgroundColor: '#059669' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
    minHeight: 46,
  },
  outlineBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14.5 },
  footer: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  loadingText: { marginTop: 12, color: '#64748B', fontSize: 14 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155', marginTop: 4 },
  emptyText: { color: '#64748B', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  retryBtn: {
    marginTop: 8,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
  },
  errorText: { color: '#991B1B', marginLeft: 8, flex: 1, fontSize: 13 },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 4,
    borderLeftColor: BLUE,
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  infoText: { color: '#1E3A8A', flex: 1, fontSize: 13, lineHeight: 18 },
  modalBody: { padding: 14, paddingBottom: 32 },

  // Program picker bottom sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  pickerItemActive: { backgroundColor: '#EFF6FF' },
  pickerItemText: { flex: 1, fontSize: 14, color: '#334155', fontWeight: '500', paddingRight: 8 },
  pickerItemTextActive: { color: '#1D4ED8', fontWeight: '700' },
}));

export default GraduationApplicationScreen;
