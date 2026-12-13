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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import courseRegistrationService, {
  CourseClass,
  RegisteredClass,
} from '../../services/sinhVien/courseRegistrationService';

/**
 * Kết quả đăng ký lớp học phần của 1 kế hoạch + Hủy / Đổi lịch
 * (phần "Kết quả đăng ký" của /congsinhvien/dangkyhoc/dangky trên cổng SV mới).
 */
export type RegisteredClassesParams = {
  planId: string;
  /** Chương trình đào tạo (bỏ trống = chương trình đang học) */
  programId?: string;
  planName?: string;
};

type SubjectGroup = { subjectId: string; subjectName: string; rows: RegisteredClass[] };

/** Gom các dòng liền nhau cùng học phần (web gom theo thứ tự máy chủ trả) */
function groupBySubject(rows: RegisteredClass[]): SubjectGroup[] {
  const out: SubjectGroup[] = [];
  rows.forEach((r) => {
    const last = out[out.length - 1];
    if (last && last.subjectId === r.DAOTAO_HOCPHAN_ID) last.rows.push(r);
    else out.push({ subjectId: r.DAOTAO_HOCPHAN_ID, subjectName: r.DAOTAO_HOCPHAN_TEN, rows: [r] });
  });
  return out;
}

function stripHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RegisteredClassesScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<{ RegisteredClasses: RegisteredClassesParams }, 'RegisteredClasses'>>();
  const { planId, programId, planName } = route.params;

  const [rows, setRows] = useState<RegisteredClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Đổi lịch
  const [changeRow, setChangeRow] = useState<RegisteredClass | null>(null);
  const [changeOptions, setChangeOptions] = useState<CourseClass[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await courseRegistrationService.getRegisteredClasses(planId, programId);
      setRows(data);
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : 'Không tải được kết quả đăng ký');
    }
  }, [planId, programId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleCancel = (row: RegisteredClass) => {
    const sameGroup = row.MANHOMLOP ? rows.filter((r) => r.MANHOMLOP === row.MANHOMLOP) : [row];
    const extra =
      sameGroup.length > 1
        ? `\n\nCác lớp cùng nhóm cũng bị hủy:\n${sameGroup.map((r) => `• ${r.DANGKY_LOPHOCPHAN_TEN}`).join('\n')}`
        : '';
    Alert.alert(
      'Xác nhận hủy',
      `Bạn có chắc chắn muốn hủy đăng ký lớp học phần:\n"${row.DANGKY_LOPHOCPHAN_TEN}"?${extra}`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Hủy đăng ký',
          style: 'destructive',
          onPress: async () => {
            setBusyId(row.ID);
            const r = await courseRegistrationService.cancelRegistered(planId, row.ID, programId);
            setBusyId(null);
            if (r.Success) Alert.alert('Thành công', 'Hủy thành công!');
            else Alert.alert('Không thành công', r.Message || 'Hủy đăng ký không thành công. Vui lòng thử lại.');
            await load();
          },
        },
      ]
    );
  };

  const openChange = async (row: RegisteredClass) => {
    setChangeRow(row);
    setChangeOptions([]);
    setOptionsError(null);
    setLoadingOptions(true);
    try {
      const opts = await courseRegistrationService.getChangeOptions(planId, row.ID, programId);
      setChangeOptions(opts);
    } catch (e) {
      setOptionsError(e instanceof Error ? e.message : 'Không tải được danh sách lớp');
    } finally {
      setLoadingOptions(false);
    }
  };

  const confirmChange = (target: CourseClass) => {
    const row = changeRow;
    if (!row) return;
    Alert.alert(
      'Xác nhận đổi lịch',
      `Bạn có chắc chắn muốn đổi lớp học phần:\n"${row.DANGKY_LOPHOCPHAN_TEN}"\nsang lớp học phần\n"${target.TENLOP}"?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            setBusyId(row.ID);
            const r = await courseRegistrationService.changeClass(planId, row.ID, target.ID, programId);
            setBusyId(null);
            if (r.Success) {
              setChangeRow(null);
              Alert.alert('Thành công', 'Đổi lịch thành công!');
            } else {
              Alert.alert('Không thành công', r.Message || 'Đổi lịch không thành công. Vui lòng thử lại.');
            }
            await load();
          },
        },
      ]
    );
  };

  const groups = groupBySubject(rows);
  const totalFee = rows.reduce((acc, r) => acc + (Number(r.PHISAUKHITRUMIEN) || 0), 0);
  const credits = rows.find((r) => r.SOTINCHIDADANGKY !== undefined && r.SOTINCHIDADANGKY !== null)?.SOTINCHIDADANGKY;

  const renderRow = (r: RegisteredClass) => {
    const busy = busyId === r.ID;
    return (
      <View key={r.ID} style={styles.classItem}>
        <View style={styles.classTop}>
          <Text style={styles.className}>{r.DANGKY_LOPHOCPHAN_TEN}</Text>
          {r.THUOCTINHLOP_TEN ? (
            <View style={[styles.tag, Number(r.LOPHOCPHANCHINH) === 1 ? styles.tagMain : styles.tagSub]}>
              <Text style={styles.tagText}>{r.THUOCTINHLOP_TEN}</Text>
            </View>
          ) : null}
        </View>
        {r.DANGKY_LOPHOCPHAN_MA ? <Text style={styles.meta}>Mã lớp: {r.DANGKY_LOPHOCPHAN_MA}</Text> : null}
        {r.NGAYBATDAU || r.NGAYKETTHUC ? (
          <Text style={styles.meta}>
            Thời gian: {courseRegistrationService.formatDate(r.NGAYBATDAU || '')} -{' '}
            {courseRegistrationService.formatDate(r.NGAYKETTHUC || '')}
          </Text>
        ) : null}
        {r.THUHOC_TIETHOC || r.THUHOC ? (
          <Text style={styles.meta}>Lịch: {stripHtml(r.THUHOC_TIETHOC || r.THUHOC)}</Text>
        ) : null}
        {r.GIANGVIEN ? <Text style={styles.meta}>Giảng viên: {stripHtml(r.GIANGVIEN)}</Text> : null}
        <Text style={styles.meta}>
          Sĩ số: {r.SOTHUCTEDANGKYHOC ?? '-'}/{r.SOLUONGDUKIENHOC ?? '-'} • Học phí:{' '}
          {courseRegistrationService.formatMoney(r.PHISAUKHITRUMIEN)}
        </Text>
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.changeBtn, (busy || !!busyId) && styles.disabled]}
            onPress={() => openChange(r)}
            disabled={!!busyId}
          >
            <MaterialIcons name="swap-horiz" size={18} color="#1D4ED8" />
            <Text style={[styles.actionText, { color: '#1D4ED8' }]}>Đổi lịch</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.cancelBtn, (busy || !!busyId) && styles.disabled]}
            onPress={() => handleCancel(r)}
            disabled={!!busyId}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#DC2626" />
            ) : (
              <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
            )}
            <Text style={[styles.actionText, { color: '#DC2626' }]}>Hủy</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Kết quả đăng ký</Text>
            {planName ? (
              <Text style={styles.headerSub} numberOfLines={1}>
                {planName}
              </Text>
            ) : null}
          </View>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.muted}>Đang tải kết quả đăng ký...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {error ? (
            <View style={styles.card}>
              <View style={styles.emptyBox}>
                <MaterialIcons name="error-outline" size={44} color="#F87171" />
                <Text style={styles.emptyTitle}>Không tải được kết quả đăng ký</Text>
                <Text style={styles.muted}>{error}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={onRefresh}>
                  <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.card}>
              <View style={styles.emptyBox}>
                <MaterialIcons name="playlist-remove" size={44} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>Chưa đăng ký lớp học phần nào</Text>
                <Text style={styles.muted}>Các lớp bạn đăng ký trong kế hoạch này sẽ hiện ở đây.</Text>
              </View>
            </View>
          ) : (
            <>
              <View style={[styles.card, styles.summaryRow]}>
                <View style={styles.summaryTile}>
                  <Text style={styles.summaryValue}>{groups.length}</Text>
                  <Text style={styles.summaryLabel}>Học phần</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={styles.summaryValue}>{rows.length}</Text>
                  <Text style={styles.summaryLabel}>Lớp</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={styles.summaryValue}>{credits ?? '-'}</Text>
                  <Text style={styles.summaryLabel}>Tín chỉ</Text>
                </View>
              </View>
              <View style={[styles.card, styles.feeRow]}>
                <Text style={styles.feeLabel}>Tổng học phí các lớp</Text>
                <Text style={styles.feeValue}>{courseRegistrationService.formatMoney(totalFee)}</Text>
              </View>
              {groups.map((g, i) => (
                <View key={`${g.subjectId}_${i}`} style={styles.card}>
                  <Text style={styles.subjectTitle}>
                    Môn {i + 1}: {g.subjectName}
                  </Text>
                  {g.rows.map(renderRow)}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}

      <Modal visible={!!changeRow} transparent animationType="slide" onRequestClose={() => setChangeRow(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Đổi lịch</Text>
                <Text style={styles.muted} numberOfLines={2}>
                  Lớp hiện tại: {changeRow?.DANGKY_LOPHOCPHAN_TEN}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setChangeRow(null)} disabled={!!busyId}>
                <MaterialIcons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {loadingOptions ? (
                <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />
              ) : optionsError ? (
                <Text style={styles.errorText}>{optionsError}</Text>
              ) : changeOptions.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MaterialIcons name="event-busy" size={40} color="#9CA3AF" />
                  <Text style={styles.emptyTitle}>Không có lớp để đổi</Text>
                </View>
              ) : (
                changeOptions.map((c) => {
                  const actual = Number(c.SOTHUCTEDANGKYHOC || 0);
                  const expected = Number(c.SOLUONGDUKIENHOC || 0);
                  const full = expected > 0 && actual >= expected;
                  return (
                    <TouchableOpacity
                      key={c.ID}
                      style={[styles.optionItem, full && styles.disabled]}
                      onPress={() => confirmChange(c)}
                      disabled={full || !!busyId}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.className}>{c.TENLOP}</Text>
                        {c.THUHOC ? (
                          <Text style={styles.meta}>
                            Thứ học: {courseRegistrationService.formatStudyDays(String(c.THUHOC))}
                          </Text>
                        ) : null}
                        {c.GIANGVIEN ? <Text style={styles.meta}>Giảng viên: {stripHtml(c.GIANGVIEN)}</Text> : null}
                        <Text style={[styles.meta, full && { color: '#DC2626' }]}>
                          Sĩ số: {actual}/{expected || '-'}
                          {full ? ' (Đã đầy)' : ''}
                        </Text>
                      </View>
                      {busyId === changeRow?.ID ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : (
                        <MaterialIcons name="chevron-right" size={22} color="#9CA3AF" />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  gradient: { paddingTop: 50, paddingBottom: 20, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  headerSub: { fontSize: 13, color: '#DBEAFE', textAlign: 'center', marginTop: 2 },
  content: { flex: 1, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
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
  emptyBox: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#374151', textAlign: 'center' },
  retryBtn: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#DBEAFE' },
  retryText: { color: '#1D4ED8', fontWeight: '600' },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryTile: { flex: 1, alignItems: 'center', backgroundColor: '#F9FAFB', borderRadius: 10, paddingVertical: 10 },
  summaryValue: { fontSize: 20, fontWeight: '700', color: '#1E40AF' },
  summaryLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  feeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  feeLabel: { fontSize: 14, color: '#374151' },
  feeValue: { fontSize: 16, fontWeight: '700', color: '#EA580C' },
  subjectTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  classItem: { borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 10, marginTop: 4 },
  classTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  className: { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  tagMain: { backgroundColor: '#DBEAFE' },
  tagSub: { backgroundColor: '#FFEDD5' },
  tagText: { fontSize: 11, fontWeight: '600', color: '#374151' },
  meta: { fontSize: 12, color: '#6B7280', marginTop: 3 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 4 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 8,
  },
  changeBtn: { backgroundColor: '#EFF6FF' },
  cancelBtn: { backgroundColor: '#FEF2F2' },
  actionText: { fontSize: 13, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '85%',
  },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 2 },
  errorText: { color: '#991B1B', fontSize: 13, paddingVertical: 12 },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
});

export default RegisteredClassesScreen;
