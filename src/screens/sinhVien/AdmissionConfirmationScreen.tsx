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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import admissionConfirmService, {
  AdmissionCampus,
  AdmissionHistoryRow,
  AdmissionPlan,
} from '../../services/sinhVien/admissionConfirmService';

/** Xác nhận nhập học — chọn cơ sở đào tạo học tập (/congsinhvien/dangkyhoc/xacnhannhaphoc). Không có tham số. */
const AdmissionConfirmationScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<AdmissionPlan[]>([]);
  const [planId, setPlanId] = useState('');
  const [campuses, setCampuses] = useState<AdmissionCampus[]>([]);
  const [campusId, setCampusId] = useState('');
  const [history, setHistory] = useState<AdmissionHistoryRow[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async (kh: string) => {
    setCampuses([]);
    setHistory([]);
    setCampusId('');
    setDetailError(null);
    if (!kh) return;
    setLoadingDetail(true);
    try {
      const [cs, ls] = await Promise.all([
        admissionConfirmService.getCampuses(kh),
        admissionConfirmService.getHistory(kh).catch(() => [] as AdmissionHistoryRow[]),
      ]);
      setCampuses(cs);
      setHistory(ls);
      // Chọn sẵn cơ sở đã xác nhận gần nhất (dòng đầu lịch sử) nếu khớp tên
      const latest = ls[0]?.coSoDaoTao;
      const match = latest ? cs.find((c) => c.ten === latest) : undefined;
      setCampusId(match?.id || (cs.length === 1 ? cs[0].id : ''));
    } catch (e) {
      setDetailError(e instanceof Error ? e.message : 'Không tải được cơ sở đào tạo');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const loadAll = useCallback(
    async (keep?: string) => {
      setError(null);
      try {
        const ps = await admissionConfirmService.getPlans();
        setPlans(ps);
        const kh = ps.find((p) => p.id === keep)?.id || ps[0]?.id || '';
        setPlanId(kh);
        await loadDetail(kh);
      } catch (e) {
        setPlans([]);
        setError(e instanceof Error ? e.message : 'Không tải được kế hoạch nhập học');
      }
    },
    [loadDetail]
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

  const choosePlan = (id: string) => {
    if (id === planId) return;
    setPlanId(id);
    loadDetail(id);
  };

  const submit = () => {
    if (!planId) {
      Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch nhập học?');
      return;
    }
    if (!campusId) {
      Alert.alert('Thông báo', 'Vui lòng chọn cơ sở đào tạo học tập?');
      return;
    }
    const name = campuses.find((c) => c.id === campusId)?.ten || '';
    Alert.alert('Xác nhận nhập học', `Xác nhận học tập tại cơ sở "${name}"?`, [
      { text: 'Quay lại', style: 'cancel' },
      {
        text: 'Đồng ý',
        onPress: async () => {
          setSaving(true);
          const r = await admissionConfirmService.confirm(planId, campusId);
          setSaving(false);
          if (r.Success) Alert.alert('Thành công', 'Xác nhận nhập học thành công!');
          else Alert.alert('Không thành công', r.Message || 'Xác nhận nhập học thất bại');
          await loadDetail(planId);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Xác nhận nhập học</Text>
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
            <View style={[styles.card, styles.emptyBox]}>
              <MaterialIcons name="event-busy" size={44} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>Bạn chưa có kế hoạch nhập học nào</Text>
              <Text style={styles.muted}>Khi nhà trường mở xác nhận nhập học, kế hoạch sẽ hiện ở đây.</Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.label}>Kế hoạch nhập học</Text>
                {plans.map((p) => {
                  const active = p.id === planId;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.option, active && styles.optionActive]}
                      onPress={() => choosePlan(p.id)}
                      disabled={saving}
                    >
                      <MaterialIcons
                        name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
                        size={20}
                        color="#2563EB"
                      />
                      <Text style={styles.optionText}>{p.ten || '-'}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.card}>
                <Text style={styles.label}>Cơ sở đào tạo học tập</Text>
                {loadingDetail ? (
                  <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 12 }} />
                ) : detailError ? (
                  <Text style={styles.errorText}>{detailError}</Text>
                ) : campuses.length === 0 ? (
                  <Text style={styles.muted}>Kế hoạch chưa có cơ sở đào tạo để chọn</Text>
                ) : (
                  campuses.map((c) => {
                    const active = c.id === campusId;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        style={[styles.option, active && styles.optionActive]}
                        onPress={() => setCampusId(c.id)}
                        disabled={saving}
                      >
                        <MaterialIcons
                          name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
                          size={20}
                          color="#2563EB"
                        />
                        <Text style={styles.optionText}>{c.ten || '-'}</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
                <TouchableOpacity
                  style={[styles.btn, (!campusId || saving || loadingDetail) && styles.disabled]}
                  onPress={submit}
                  disabled={!campusId || saving || loadingDetail}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <MaterialIcons name="how-to-reg" size={18} color="#FFFFFF" />
                      <Text style={styles.btnText}>Xác nhận nhập học</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.label}>Lịch sử xác nhận</Text>
                {loadingDetail ? null : history.length === 0 ? (
                  <Text style={styles.muted}>Chưa có lần xác nhận nào</Text>
                ) : (
                  history.map((h, i) => (
                    <View key={i} style={[styles.historyRow, i === 0 && styles.historyLatest]}>
                      <View style={styles.historyIndex}>
                        <Text style={styles.historyIndexText}>{i + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyTitle}>{h.coSoDaoTao || '-'}</Text>
                        <Text style={styles.meta}>
                          {h.thoiGianThucHien || '-'}
                          {h.nguoiThucHien ? ` • ${h.nguoiThucHien}` : ''}
                        </Text>
                      </View>
                      {i === 0 ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>Hiện tại</Text>
                        </View>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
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
  label: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 10 },
  muted: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  meta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  errorText: { fontSize: 13, color: '#991B1B' },
  emptyBox: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#374151', textAlign: 'center' },
  retryBtn: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#DBEAFE' },
  retryText: { color: '#1D4ED8', fontWeight: '600' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  optionActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  optionText: { flex: 1, fontSize: 14, color: '#111827' },
  btn: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.5 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  historyLatest: { borderTopWidth: 0 },
  historyIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyIndexText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  historyTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  badge: { backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#047857' },
});

export default AdmissionConfirmationScreen;
