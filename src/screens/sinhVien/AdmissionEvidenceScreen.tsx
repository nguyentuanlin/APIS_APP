/**
 * Minh chứng hồ sơ (nhập học) — tương ứng /congsinhvien/profile/minhchung
 * (IUNEW-SinhVien profile/minhchung/_components/minhchung-view.tsx).
 * Mỗi loại hồ sơ: xem tệp đã nộp, thêm tệp (tài liệu / ảnh / chụp ảnh), lưu, xoá tệp đã lưu.
 */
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
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import admissionEvidenceService, {
  type EvidenceRow,
  type EvidenceStudent,
} from '../../services/sinhVien/admissionEvidenceService';
import {
  HS_MAX_FILE_BYTES,
  hsCheckFile,
  hsPickDocuments,
  hsPickImages,
  type HsPickedFile,
} from '../../services/sinhVien/hsUploadService';

/** Mỗi lần lưu tối đa 10 tệp cho một loại hồ sơ (giống web) */
const MAX_ROW_FILES = 10;

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

const sizeText = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const AdmissionEvidenceScreen = () => {
  const navigation = useNavigation();
  const [student, setStudent] = useState<EvidenceStudent | null>(null);
  const [rows, setRows] = useState<EvidenceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState<Record<string, HsPickedFile[]>>({});
  const [busyRow, setBusyRow] = useState('');

  const loadRows = useCallback(async () => {
    try {
      const r = await admissionEvidenceService.getRows();
      setRows(r);
      setError(null);
    } catch (e) {
      setRows(null);
      setError(errMsg(e, 'Không tải được danh sách hồ sơ. Vui lòng thử lại sau.'));
    }
  }, []);

  const loadAll = useCallback(async () => {
    const [s] = await Promise.all([admissionEvidenceService.getStudent().catch(() => null), loadRows()]);
    setStudent(s);
  }, [loadRows]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
  }, [loadAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const addPicked = (row: EvidenceRow, picked: HsPickedFile[]) => {
    if (picked.length === 0) return;
    const current = pending[row.id] ?? [];
    const accepted: HsPickedFile[] = [];
    const problems: string[] = [];
    for (const f of picked) {
      const bad = hsCheckFile(f);
      if (bad) problems.push(bad);
      else if (current.length + accepted.length >= MAX_ROW_FILES)
        problems.push(`Mỗi lần lưu tối đa ${MAX_ROW_FILES} tệp cho một loại hồ sơ`);
      else accepted.push(f);
    }
    if (accepted.length > 0) setPending((p) => ({ ...p, [row.id]: [...(p[row.id] ?? []), ...accepted] }));
    if (problems.length > 0) {
      const uniq = problems.filter((x, i, a) => a.indexOf(x) === i);
      Alert.alert('Không thêm được tệp', uniq.slice(0, 3).join('\n') + (uniq.length > 3 ? '\n…' : ''));
    }
  };

  const pick = (row: EvidenceRow) => {
    Alert.alert('Thêm tệp minh chứng', `PDF, Word, Excel, PowerPoint hoặc ảnh; mỗi tệp tối đa ${HS_MAX_FILE_BYTES / 1024 / 1024}MB.`, [
      {
        text: 'Chọn tài liệu',
        onPress: async () => {
          try {
            addPicked(row, await hsPickDocuments(true));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chọn được tệp.'));
          }
        },
      },
      {
        text: 'Thư viện ảnh',
        onPress: async () => {
          try {
            addPicked(row, await hsPickImages('library', true));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chọn được ảnh.'));
          }
        },
      },
      {
        text: 'Chụp ảnh',
        onPress: async () => {
          try {
            addPicked(row, await hsPickImages('camera', false));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chụp được ảnh.'));
          }
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const removePending = (rowId: string, idx: number) =>
    setPending((p) => ({ ...p, [rowId]: (p[rowId] ?? []).filter((_, i) => i !== idx) }));

  const saveRow = (row: EvidenceRow) => {
    const files = pending[row.id] ?? [];
    if (files.length === 0) {
      Alert.alert('Thông báo', 'Chưa có tệp minh chứng mới để lưu.');
      return;
    }
    Alert.alert('Xác nhận', `Lưu ${files.length} tệp minh chứng cho "${row.loaiHoSoTen || row.moTa}"?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Lưu',
        onPress: async () => {
          setBusyRow(row.id);
          try {
            const r = await admissionEvidenceService.saveRow(row.id, files);
            if (!r.success) {
              Alert.alert('Thông báo', r.message);
              return;
            }
            // Giữ lại các tệp lỗi để sinh viên thử lại
            setPending((p) => ({ ...p, [row.id]: files.filter((f) => r.failed.some((x) => x.name === f.name)) }));
            if (r.failed.length === 0) Alert.alert('Thành công', 'Thêm mới thành công!');
            else
              Alert.alert(
                'Thông báo',
                `Đã lưu ${r.attached} tệp. Không đính kèm được ${r.failed.length} tệp${r.failed[0]?.message ? `. Lỗi: ${r.failed[0].message}` : ''}`,
              );
            await loadRows();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Lưu hồ sơ thất bại'));
          } finally {
            setBusyRow('');
          }
        },
      },
    ]);
  };

  const deleteFile = (row: EvidenceRow, fileId: string, name: string) => {
    Alert.alert('Xác nhận', `Xoá tệp "${name}"? Tệp đã xoá không khôi phục được.`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: async () => {
          setBusyRow(row.id);
          try {
            const r = await admissionEvidenceService.deleteFile(fileId);
            if (r.success) Alert.alert('Thông báo', 'Xóa dữ liệu thành công!');
            else Alert.alert('Thông báo', r.message || 'Xoá tệp không thành công');
            await loadRows();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Xoá tệp không thành công'));
          } finally {
            setBusyRow('');
          }
        },
      },
    ]);
  };

  const openUrl = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert('Thông báo', 'Không mở được tệp.'));

  const info = (label: string, value: string) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '—'}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Minh chứng hồ sơ</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} />
        ) : (
          <>
            {student ? (
              <View style={[styles.card, styles.studentCard]}>
                {student.avatarUrl ? (
                  <Image source={{ uri: student.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarEmpty]}>
                    <MaterialIcons name="person" size={40} color="#9CA3AF" />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.studentName}>{student.fullName}</Text>
                  {info('Mã SV', student.studentCode)}
                  {info('Ngày sinh', student.birthDate)}
                  {info('CMND/CCCD', student.cmnd)}
                  {info('Ngành học', student.major)}
                  {info('Lớp quản lý', student.managingClass)}
                </View>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : rows && rows.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialIcons name="folder-open" size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>Chưa có loại hồ sơ nào cần nộp minh chứng</Text>
              </View>
            ) : (
              (rows ?? []).map((row, idx) => {
                const pend = pending[row.id] ?? [];
                const busy = busyRow === row.id;
                return (
                  <View key={row.id} style={styles.card}>
                    <View style={styles.rowHead}>
                      <View style={styles.rowIndex}>
                        <Text style={styles.rowIndexText}>{idx + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{row.loaiHoSoTen || 'Hồ sơ'}</Text>
                        {row.moTa ? <Text style={styles.rowDesc}>{row.moTa}</Text> : null}
                      </View>
                      <View style={[styles.badge, row.files.length > 0 ? styles.badgeOk : styles.badgeNo]}>
                        <Text style={[styles.badgeText, { color: row.files.length > 0 ? '#047857' : '#B45309' }]}>
                          {row.files.length > 0 ? `Đã nộp ${row.files.length}` : 'Chưa nộp'}
                        </Text>
                      </View>
                    </View>

                    {row.files.map((f) => (
                      <View key={f.id} style={styles.fileRow}>
                        <MaterialIcons name="insert-drive-file" size={18} color="#1E40AF" />
                        <TouchableOpacity style={{ flex: 1 }} onPress={() => openUrl(f.url)}>
                          <Text style={styles.fileName} numberOfLines={1}>
                            {f.name}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => deleteFile(row, f.id, f.name)} disabled={busy} style={{ padding: 4 }}>
                          <MaterialIcons name="delete-outline" size={20} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    ))}

                    {pend.map((f, i) => (
                      <View key={`${f.uri}_${i}`} style={[styles.fileRow, styles.pendingRow]}>
                        <MaterialIcons name="schedule" size={18} color="#B45309" />
                        <Text style={[styles.fileName, { flex: 1, color: '#92400E' }]} numberOfLines={1}>
                          {f.name}
                          {f.size ? ` (${sizeText(f.size)})` : ''}
                        </Text>
                        <TouchableOpacity onPress={() => removePending(row.id, i)} disabled={busy} style={{ padding: 4 }}>
                          <MaterialIcons name="close" size={20} color="#6B7280" />
                        </TouchableOpacity>
                      </View>
                    ))}

                    <View style={styles.rowButtons}>
                      <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => pick(row)} disabled={busy}>
                        <MaterialIcons name="attach-file" size={18} color="#1E40AF" />
                        <Text style={[styles.btnText, { color: '#1E40AF' }]}>Thêm tệp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.btn, styles.btnPrimary, (busy || pend.length === 0) && { opacity: 0.5 }]}
                        onPress={() => saveRow(row)}
                        disabled={busy || pend.length === 0}
                      >
                        {busy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <MaterialIcons name="cloud-upload" size={18} color="#FFFFFF" />
                        )}
                        <Text style={[styles.btnText, { color: '#FFFFFF' }]}>Lưu</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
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
  body: { flex: 1, padding: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  studentCard: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 72, height: 96, borderRadius: 8 },
  avatarEmpty: { backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  studentName: { fontSize: 16, fontWeight: '700', color: '#1E40AF', marginBottom: 4 },
  infoRow: { flexDirection: 'row', paddingVertical: 1 },
  infoLabel: { width: 90, fontSize: 12, color: '#6B7280' },
  infoValue: { flex: 1, fontSize: 12, color: '#111827', fontWeight: '500' },
  rowHead: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  rowIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rowIndexText: { color: '#1E40AF', fontWeight: '700', fontSize: 12 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  rowDesc: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginLeft: 8 },
  badgeOk: { backgroundColor: '#D1FAE5' },
  badgeNo: { backgroundColor: '#FEF3C7' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  pendingRow: { backgroundColor: '#FFFBEB' },
  fileName: { fontSize: 13, color: '#1E40AF', marginLeft: 8 },
  rowButtons: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    marginLeft: 8,
  },
  btnText: { fontWeight: '700', marginLeft: 6 },
  btnPrimary: { backgroundColor: '#1E40AF' },
  btnOutline: { borderWidth: 1, borderColor: '#1E40AF', backgroundColor: '#FFFFFF' },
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
  emptyBox: { backgroundColor: '#FFFFFF', padding: 32, alignItems: 'center', borderRadius: 12 },
  emptyText: { color: '#9CA3AF', fontSize: 14, marginTop: 8, textAlign: 'center' },
});

export default AdmissionEvidenceScreen;
