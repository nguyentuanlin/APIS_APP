import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import trainingCampusService, {
  Campus,
  CampusPlan,
  CampusStudent,
} from '../../services/sinhVien/trainingCampusService';

/** Đăng ký cơ sở đào tạo (/congsinhvien/dangkyhoc/dangkycosodaotao). Không có tham số điều hướng. */
const TrainingCampusRegistrationScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [student, setStudent] = useState<CampusStudent | null>(null);
  const [plans, setPlans] = useState<CampusPlan[]>([]);
  const [planId, setPlanId] = useState('');
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loadingCampuses, setLoadingCampuses] = useState(false);
  const [campusError, setCampusError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [saving, setSaving] = useState(false);

  const plan = plans.find((p) => p.id === planId);
  /** Cơ sở đang ghi nhận: cờ ở dòng kế hoạch, dự phòng cờ ở dòng cơ sở (như web) */
  const registeredId = plan?.coSoDaChonId || campuses.find((c) => c.daChon)?.id || '';

  const loadCampuses = useCallback(async (kh: CampusPlan | undefined) => {
    setCampuses([]);
    setCampusError(null);
    if (!kh) {
      setSelectedId('');
      return;
    }
    setLoadingCampuses(true);
    try {
      const list = await trainingCampusService.getCampuses(kh.id);
      setCampuses(list);
      setSelectedId(kh.coSoDaChonId || list.find((c) => c.daChon)?.id || '');
    } catch (e) {
      setCampusError(e instanceof Error ? e.message : 'Không tải được danh sách cơ sở đào tạo');
    } finally {
      setLoadingCampuses(false);
    }
  }, []);

  const loadAll = useCallback(
    async (keepPlanId?: string) => {
      setError(null);
      try {
        const [st, ps] = await Promise.all([
          trainingCampusService.getStudent().catch(() => null),
          trainingCampusService.getPlans(),
        ]);
        setStudent(st);
        setPlans(ps);
        const kh = ps.find((p) => p.id === keepPlanId) || ps.find((p) => p.conHan) || ps[0];
        setPlanId(kh?.id || '');
        await loadCampuses(kh);
      } catch (e) {
        setPlans([]);
        setError(e instanceof Error ? e.message : 'Không tải được kế hoạch đăng ký');
      }
    },
    [loadCampuses]
  );

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
  }, [loadAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll(planId);
    setRefreshing(false);
  };

  const choosePlan = (p: CampusPlan) => {
    if (p.id === planId) return;
    setPlanId(p.id);
    loadCampuses(p);
  };

  const campusName = (id: string) => campuses.find((c) => c.id === id)?.ten || '';

  const submit = () => {
    if (!plan || !selectedId) return;
    const changing = !!registeredId && registeredId !== selectedId;
    Alert.alert(
      changing ? 'Xác nhận thay đổi cơ sở' : 'Xác nhận đăng ký',
      changing
        ? `Đổi cơ sở đào tạo từ "${campusName(registeredId)}" sang "${campusName(selectedId)}"?`
        : `Đăng ký học tại cơ sở "${campusName(selectedId)}"?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            setSaving(true);
            const r = await trainingCampusService.register(plan.id, selectedId);
            setSaving(false);
            if (r.Success) Alert.alert('Thành công', 'Đăng ký cơ sở đào tạo thành công!');
            else Alert.alert('Không thành công', r.Message || 'Đăng ký không thành công. Vui lòng thử lại.');
            await loadAll(plan.id);
          },
        },
      ]
    );
  };

  const cancel = () => {
    if (!plan || !registeredId) return;
    Alert.alert('Xác nhận hủy lựa chọn', `Hủy lựa chọn cơ sở "${campusName(registeredId)}"?`, [
      { text: 'Quay lại', style: 'cancel' },
      {
        text: 'Hủy lựa chọn',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          const r = await trainingCampusService.cancel(plan.id);
          setSaving(false);
          if (r.Success) Alert.alert('Thành công', 'Đã hủy lựa chọn cơ sở đào tạo!');
          else Alert.alert('Không thành công', r.Message || 'Hủy không thành công. Vui lòng thử lại.');
          await loadAll(plan.id);
        },
      },
    ]);
  };

  const canEdit = !!plan?.conHan && !saving;
  const dirty = selectedId !== registeredId;

  const renderStudent = () =>
    student && (student.hoTen || student.maSo) ? (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{student.hoTen || '-'}</Text>
        {student.maSo ? <Text style={styles.meta}>Mã sinh viên: {student.maSo}</Text> : null}
        {student.lop ? <Text style={styles.meta}>Lớp: {student.lop}</Text> : null}
        {student.chuongTrinh ? <Text style={styles.meta}>Ngành / CTĐT: {student.chuongTrinh}</Text> : null}
        {student.khoa ? <Text style={styles.meta}>Khoa: {student.khoa}</Text> : null}
        {student.khoaHoc ? <Text style={styles.meta}>Khóa: {student.khoaHoc}</Text> : null}
      </View>
    ) : null;

  const renderCampus = (c: Campus) => {
    const active = selectedId === c.id;
    const isRegistered = registeredId === c.id;
    return (
      <TouchableOpacity
        key={c.id}
        style={[styles.campus, active && styles.campusActive]}
        onPress={() => setSelectedId(c.id)}
        disabled={!canEdit}
        activeOpacity={0.8}
      >
        {c.anh ? <Image source={{ uri: c.anh }} style={styles.campusImg} resizeMode="cover" /> : null}
        <View style={styles.campusBody}>
          <View style={styles.campusTop}>
            <MaterialIcons
              name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
              size={22}
              color={canEdit ? '#2563EB' : '#9CA3AF'}
            />
            <Text style={styles.campusName}>
              {c.ten}
              {c.ma ? ` (${c.ma})` : ''}
            </Text>
            {isRegistered ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Đã đăng ký</Text>
              </View>
            ) : null}
          </View>
          {c.diaChi ? (
            <View style={styles.row}>
              <MaterialIcons name="place" size={14} color="#6B7280" />
              <Text style={styles.meta}>{c.diaChi}</Text>
            </View>
          ) : null}
          {c.chiTieu ? <Text style={styles.meta}>Chỉ tiêu: {c.chiTieu}</Text> : null}
          {c.moTa ? <Text style={styles.meta}>{c.moTa}</Text> : null}
          {isRegistered && c.ngayXacNhan ? <Text style={styles.meta}>Ngày xác nhận: {c.ngayXacNhan}</Text> : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký cơ sở đào tạo</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.muted}>Đang tải dữ liệu...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {error ? (
            <View style={[styles.card, styles.emptyBox]}>
              <MaterialIcons name="error-outline" size={44} color="#F87171" />
              <Text style={styles.emptyTitle}>Không tải được dữ liệu</Text>
              <Text style={styles.muted}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={onRefresh}>
                <Text style={styles.retryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : plans.length === 0 ? (
            <>
              {renderStudent()}
              <View style={[styles.card, styles.emptyBox]}>
                <MaterialIcons name="event-busy" size={44} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>Hiện chưa có kế hoạch đăng ký cơ sở đào tạo</Text>
                <Text style={styles.muted}>Khi nhà trường mở đợt đăng ký, kế hoạch sẽ hiện ở đây.</Text>
              </View>
            </>
          ) : (
            <>
              {renderStudent()}

              {plans.length >= 2 ? (
                <View style={styles.card}>
                  <Text style={styles.label}>Kế hoạch đăng ký</Text>
                  <View style={styles.chipWrap}>
                    {plans.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[styles.chip, p.id === planId && styles.chipActive]}
                        onPress={() => choosePlan(p)}
                      >
                        <Text style={[styles.chipText, p.id === planId && styles.chipTextActive]}>{p.ten}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}

              {plan ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{plan.ten}</Text>
                  {plan.tuNgay || plan.denNgay ? (
                    <Text style={styles.meta}>
                      Thời gian: {plan.tuNgay || '--'} - {plan.denNgay || '--'}
                    </Text>
                  ) : null}
                  {plan.doiTuong ? <Text style={styles.meta}>Đối tượng: {plan.doiTuong}</Text> : null}
                  <View style={[styles.statusPill, plan.conHan ? styles.pillGreen : styles.pillRed]}>
                    <Text style={[styles.statusText, { color: plan.conHan ? '#047857' : '#B91C1C' }]}>
                      {plan.conHan ? 'Đang mở đăng ký' : 'Kế hoạch đăng ký đã hết hạn'}
                    </Text>
                  </View>
                  <View style={[styles.notice, registeredId ? styles.noticeOk : styles.noticeWarn]}>
                    <MaterialIcons
                      name={registeredId ? 'check-circle' : 'info-outline'}
                      size={18}
                      color={registeredId ? '#047857' : '#B45309'}
                    />
                    <Text style={styles.noticeText}>
                      {registeredId
                        ? `Bạn đã đăng ký cơ sở đào tạo${campusName(registeredId) ? `: ${campusName(registeredId)}` : '.'}`
                        : 'Bạn chưa đăng ký cơ sở đào tạo.'}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>Cơ sở đào tạo</Text>
              <Text style={[styles.muted, { textAlign: 'left', marginBottom: 8 }]}>
                Bạn chỉ được chọn 01 cơ sở đào tạo.
              </Text>
              {loadingCampuses ? (
                <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 16 }} />
              ) : campusError ? (
                <View style={[styles.card, styles.emptyBox]}>
                  <MaterialIcons name="error-outline" size={36} color="#F87171" />
                  <Text style={styles.muted}>{campusError}</Text>
                </View>
              ) : campuses.length === 0 ? (
                <View style={[styles.card, styles.emptyBox]}>
                  <MaterialIcons name="domain-disabled" size={36} color="#9CA3AF" />
                  <Text style={styles.muted}>Kế hoạch chưa có cơ sở đào tạo nào</Text>
                </View>
              ) : (
                campuses.map(renderCampus)
              )}

              {plan && campuses.length > 0 ? (
                <View style={styles.actions}>
                  {dirty && registeredId ? (
                    <TouchableOpacity
                      style={[styles.btn, styles.btnGhost]}
                      onPress={() => setSelectedId(registeredId)}
                      disabled={!canEdit}
                    >
                      <Text style={styles.btnGhostText}>Hoàn tác</Text>
                    </TouchableOpacity>
                  ) : null}
                  {registeredId && !dirty ? (
                    <TouchableOpacity
                      style={[styles.btn, styles.btnDanger, !canEdit && styles.disabled]}
                      onPress={cancel}
                      disabled={!canEdit}
                    >
                      <Text style={styles.btnText}>Hủy lựa chọn</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.btn, styles.btnPrimary, (!canEdit || !selectedId) && styles.disabled]}
                      onPress={submit}
                      disabled={!canEdit || !selectedId}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.btnText}>{registeredId ? 'Xác nhận thay đổi' : 'Xác nhận lựa chọn'}</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  gradient: { paddingTop: 50, paddingBottom: 20, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  content: { flex: 1, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  meta: { fontSize: 13, color: '#6B7280', marginTop: 3, flexShrink: 1 },
  muted: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  emptyBox: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#374151', textAlign: 'center' },
  retryBtn: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#DBEAFE' },
  retryText: { color: '#1D4ED8', fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  chipActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  chipText: { fontSize: 13, color: '#374151' },
  chipTextActive: { color: '#1D4ED8', fontWeight: '600' },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  pillGreen: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillRed: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  statusText: { fontSize: 12, fontWeight: '600' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginTop: 10 },
  noticeOk: { backgroundColor: '#ECFDF5' },
  noticeWarn: { backgroundColor: '#FFFBEB' },
  noticeText: { flex: 1, fontSize: 13, color: '#374151' },
  campus: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  campusActive: { borderColor: '#2563EB' },
  campusImg: { width: '100%', height: 120, backgroundColor: '#E5E7EB' },
  campusBody: { padding: 12 },
  campusTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campusName: { flex: 1, fontSize: 15, fontWeight: '600', color: '#111827' },
  badge: { backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: { flex: 1, paddingVertical: 13, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: '#2563EB' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnGhost: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnGhostText: { color: '#374151', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.5 },
});

export default TrainingCampusRegistrationScreen;
