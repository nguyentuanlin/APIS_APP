/**
 * Dịch vụ sinh viên > Kiểm tra thông tin cá nhân (người học xác nhận thông tin) — tương ứng trang
 * web /congsinhvien/dicvusinhvien/nguoihocxacnhanthanhtoan
 * (IUNEW-SinhVien nguoihocxacnhanthanhtoan/_components/nguoihocxacnhan-client.tsx).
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
  Modal,
  FlatList,
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import studentInfoConfirmationService, {
  KeHoachXN,
  LookupXN,
  ThongTinXN,
} from '../../services/sinhVien/studentInfoConfirmationService';
import { errorText } from '../../services/sinhVien/financeMhClient';

type PickerKind = 'keHoach' | 'loai' | 'hanhDong' | null;

const StudentInfoConfirmationScreen = () => {
  const navigation = useNavigation();

  const [keHoachList, setKeHoachList] = useState<KeHoachXN[]>([]);
  const [keHoachId, setKeHoachId] = useState('');
  const [loadingKH, setLoadingKH] = useState(true);
  const [errorKH, setErrorKH] = useState<string | null>(null);

  const [viewKH, setViewKH] = useState<KeHoachXN | null>(null);
  const [rows, setRows] = useState<ThongTinXN[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);

  const [picker, setPicker] = useState<PickerKind>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loaiList, setLoaiList] = useState<LookupXN[]>([]);
  const [loaiId, setLoaiId] = useState('');
  const [hanhDongList, setHanhDongList] = useState<LookupXN[]>([]);
  const [hanhDongId, setHanhDongId] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadKeHoach = useCallback(async () => {
    setErrorKH(null);
    try {
      const list = await studentInfoConfirmationService.getKeHoach();
      setKeHoachList(list);
      // Chỉ có 1 kế hoạch → chọn sẵn
      setKeHoachId((cur) => (list.some((k) => k.id === cur) ? cur : list.length === 1 ? list[0].id : ''));
    } catch (e) {
      setErrorKH(errorText(e, 'Không tải được danh sách kế hoạch xác nhận.'));
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoadingKH(true);
      await loadKeHoach();
      setLoadingKH(false);
    })();
  }, [loadKeHoach]);

  const loadThongTin = async (id: string) => {
    setLoading(true);
    setSelected(new Set());
    try {
      setRows(await studentInfoConfirmationService.getThongTin(id));
      setLoadError(null);
    } catch (e) {
      setRows([]);
      setLoadError(errorText(e, 'Không tải được thông tin xác nhận.'));
    } finally {
      setLoading(false);
    }
  };

  const onXem = () => {
    if (!keHoachId) {
      Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch xác nhận');
      return;
    }
    setViewKH(keHoachList.find((k) => k.id === keHoachId) ?? null);
    void loadThongTin(keHoachId);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadKeHoach();
    if (viewKH) await loadThongTin(viewKH.id);
    setRefreshing(false);
  };

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)));
  const toggleOne = (id: string) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const loadHanhDong = async (loai: string) => {
    setHanhDongId('');
    setHanhDongList([]);
    if (!loai) return;
    try {
      const items = await studentInfoConfirmationService.getHanhDong(loai);
      setHanhDongList(items);
      if (items.length === 1) setHanhDongId(items[0].id);
    } catch (e) {
      Alert.alert('Thông báo', errorText(e, 'Không tải được danh sách hành động xác nhận'));
    }
  };

  const openModal = async () => {
    if (selected.size === 0) {
      Alert.alert('Thông báo', 'Vui lòng chọn ít nhất 1 dòng để xác nhận');
      return;
    }
    setGhiChu('');
    setLoaiId('');
    setHanhDongId('');
    setHanhDongList([]);
    setModalOpen(true);
    setLoadingLookup(true);
    try {
      const items = await studentInfoConfirmationService.getLoaiXacNhan();
      setLoaiList(items);
      // Chỉ có 1 loại → chọn sẵn (legacy)
      const first = items.length === 1 ? items[0].id : '';
      setLoaiId(first);
      await loadHanhDong(first);
    } catch (e) {
      setLoaiList([]);
      Alert.alert('Thông báo', errorText(e, 'Không tải được danh mục xác nhận'));
    } finally {
      setLoadingLookup(false);
    }
  };

  const onPickLoai = async (v: string) => {
    setLoaiId(v);
    setLoadingLookup(true);
    await loadHanhDong(v);
    setLoadingLookup(false);
  };

  const onSave = () => {
    if (!loaiId) {
      Alert.alert('Thông báo', 'Vui lòng chọn loại xác nhận');
      return;
    }
    if (!hanhDongId) {
      Alert.alert('Thông báo', 'Vui lòng chọn hành động xác nhận');
      return;
    }
    const hd = hanhDongList.find((h) => h.id === hanhDongId);
    Alert.alert('Xác nhận', `Gửi xác nhận "${hd?.ten ?? ''}" cho ${selected.size} thông tin đã chọn?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xác nhận',
        onPress: async () => {
          const khId = viewKH?.id ?? keHoachId;
          setSaving(true);
          try {
            const r = await studentInfoConfirmationService.save({
              keHoachId: khId,
              rowIds: [...selected],
              loaiXacNhanId: loaiId,
              hanhDongId,
              ghiChu,
            });
            const lines: string[] = [];
            if (r.saved) lines.push(`Đã xác nhận ${r.saved} thông tin.`);
            if (!r.success) {
              lines.push(r.message || 'Xác nhận không thành công. Vui lòng thử lại.');
              r.failed.forEach((f) => lines.push(`• ${f.ten}: ${f.message}`));
            }
            if (r.saved) {
              setModalOpen(false);
              await loadThongTin(khId);
            }
            Alert.alert(r.success ? 'Thành công' : 'Thông báo', lines.join('\n'));
          } catch (e) {
            Alert.alert('Lỗi', errorText(e, 'Xác nhận không thành công. Vui lòng thử lại.'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const pickerData: LookupXN[] =
    picker === 'keHoach'
      ? keHoachList.map((k) => ({ id: k.id, ten: k.ten }))
      : picker === 'loai'
        ? loaiList
        : picker === 'hanhDong'
          ? hanhDongList
          : [];
  const pickerValue = picker === 'keHoach' ? keHoachId : picker === 'loai' ? loaiId : hanhDongId;
  const onPick = (id: string) => {
    const kind = picker;
    setPicker(null);
    if (kind === 'keHoach') setKeHoachId(id);
    else if (kind === 'loai') void onPickLoai(id);
    else if (kind === 'hanhDong') setHanhDongId(id);
  };

  const keHoach = keHoachList.find((k) => k.id === keHoachId);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Kiểm tra thông tin cá nhân
          </Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      {loadingKH ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải kế hoạch xác nhận…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Kế hoạch xác nhận</Text>
            {errorKH ? (
              <Empty icon="error-outline" color="#DC2626" text={errorKH} />
            ) : keHoachList.length === 0 ? (
              <Empty icon="event-busy" text="Hiện chưa có kế hoạch xác nhận thông tin nào" />
            ) : (
              <>
                <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setPicker('keHoach')}>
                  <MaterialIcons name="fact-check" size={18} color="#1E40AF" />
                  <Text style={styles.dropdownText} numberOfLines={2}>
                    {keHoach?.ten || '— Chọn kế hoạch xác nhận —'}
                  </Text>
                  <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, loading && styles.disabled]}
                  onPress={onXem}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialIcons name="search" size={18} color="#FFFFFF" />
                  )}
                  <Text style={styles.primaryText}>Xem</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {viewKH ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Thông tin kế hoạch</Text>
              <InfoRow label="Tên kế hoạch" value={viewKH.ten} />
              <InfoRow label="Từ ngày" value={viewKH.tuNgay} />
              <InfoRow label="Đến ngày" value={viewKH.denNgay} />
              <InfoRow label="Mô tả" value={viewKH.moTa} />
            </View>
          ) : null}

          {viewKH ? (
            <View style={styles.section}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Thông tin xác nhận</Text>
                {rows.length > 0 ? (
                  <TouchableOpacity style={styles.selectAll} onPress={toggleAll}>
                    <MaterialIcons
                      name={allChecked ? 'check-box' : 'check-box-outline-blank'}
                      size={20}
                      color={allChecked ? '#1E40AF' : '#9CA3AF'}
                    />
                    <Text style={styles.selectAllText}>Chọn tất cả</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {loading ? (
                <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />
              ) : loadError ? (
                <Empty icon="error-outline" color="#DC2626" text={loadError} />
              ) : rows.length === 0 ? (
                <Empty icon="inbox" text="Kế hoạch chưa có thông tin cần xác nhận" />
              ) : (
                rows.map((r, i) => {
                  const on = selected.has(r.id);
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.card, on && styles.cardActive]}
                      onPress={() => toggleOne(r.id)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.cardHead}>
                        <MaterialIcons
                          name={on ? 'check-box' : 'check-box-outline-blank'}
                          size={22}
                          color={on ? '#1E40AF' : '#9CA3AF'}
                        />
                        <Text style={styles.cardTitle}>
                          {i + 1}. {r.tenHienThi}
                        </Text>
                      </View>
                      <Text style={styles.dataValue}>{r.giaTriNguon || '—'}</Text>
                      <View style={styles.xnBlock}>
                        <Text style={styles.xnLabel}>Cá nhân xác nhận</Text>
                        <Text style={styles.xnValue}>
                          {r.nhXacNhan || 'Chưa xác nhận'}
                          {r.nhGhiChu ? ` — ${r.nhGhiChu}` : ''}
                        </Text>
                      </View>
                      <View style={styles.xnBlock}>
                        <Text style={styles.xnLabel}>Nhà trường phản hồi</Text>
                        <Text style={styles.xnValue}>
                          {r.ndXacNhan || 'Chưa phản hồi'}
                          {r.ndGhiChu ? ` — ${r.ndGhiChu}` : ''}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
              {rows.length > 0 && !loading ? (
                <TouchableOpacity
                  style={[styles.successBtn, selected.size === 0 && styles.disabled]}
                  onPress={() => void openModal()}
                  disabled={selected.size === 0}
                >
                  <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryText}>
                    Xác nhận{selected.size > 0 ? ` (${selected.size})` : ''}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Thực hiện xác nhận */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => !saving && setModalOpen(false)}>
        <KeyboardAvoidingView style={styles.sheetBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Thực hiện xác nhận</Text>
              <TouchableOpacity onPress={() => !saving && setModalOpen(false)}>
                <MaterialIcons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>
              Đang chọn <Text style={{ fontWeight: '700', color: '#111827' }}>{selected.size}</Text> thông tin để xác
              nhận.
            </Text>
            <Text style={styles.fieldLabel}>Loại xác nhận</Text>
            <TouchableOpacity
              style={[styles.dropdownTrigger, (loadingLookup || saving) && styles.disabled]}
              onPress={() => setPicker('loai')}
              disabled={loadingLookup || saving}
            >
              <Text style={styles.dropdownText} numberOfLines={1}>
                {loaiList.find((l) => l.id === loaiId)?.ten || '— Chọn loại xác nhận —'}
              </Text>
              {loadingLookup ? (
                <ActivityIndicator size="small" color="#3B82F6" />
              ) : (
                <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
              )}
            </TouchableOpacity>
            <Text style={styles.fieldLabel}>Xác nhận</Text>
            <TouchableOpacity
              style={[styles.dropdownTrigger, (loadingLookup || saving || !loaiId) && styles.disabled]}
              onPress={() => setPicker('hanhDong')}
              disabled={loadingLookup || saving || !loaiId}
            >
              <Text style={styles.dropdownText} numberOfLines={1}>
                {hanhDongList.find((h) => h.id === hanhDongId)?.ten || '— Chọn hành động xác nhận —'}
              </Text>
              <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
            </TouchableOpacity>
            <Text style={styles.fieldLabel}>Ghi chú</Text>
            <TextInput
              style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
              multiline
              placeholder="Nhập ghi chú..."
              value={ghiChu}
              onChangeText={setGhiChu}
              editable={!saving}
            />
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 16 }, (saving || loadingLookup) && styles.disabled]}
              onPress={onSave}
              disabled={saving || loadingLookup}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.primaryText}>Xác nhận</Text>
            </TouchableOpacity>
          </View>

          {/* Danh sách chọn (nằm trong Modal để hiện trên hộp xác nhận) */}
          {picker && picker !== 'keHoach' ? (
            <PickerOverlay data={pickerData} value={pickerValue} onPick={onPick} onClose={() => setPicker(null)} />
          ) : null}
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={picker === 'keHoach'} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <PickerOverlay data={pickerData} value={pickerValue} onPick={onPick} onClose={() => setPicker(null)} />
      </Modal>
    </SafeAreaView>
  );
};

const PickerOverlay = ({
  data,
  value,
  onPick,
  onClose,
}: {
  data: LookupXN[];
  value: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) => (
  <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
    <View style={styles.modalSheet}>
      <FlatList
        data={data}
        keyExtractor={(it) => it.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.modalItem} onPress={() => onPick(item.id)}>
            <Text style={[styles.modalItemText, item.id === value && styles.modalItemActive]}>{item.ten}</Text>
            {item.id === value ? <MaterialIcons name="check" size={18} color="#1E40AF" /> : null}
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Không có dữ liệu</Text>}
      />
    </View>
  </TouchableOpacity>
);

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '-'}</Text>
  </View>
);

const Empty = ({
  icon,
  text,
  color = '#9CA3AF',
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  text: string;
  color?: string;
}) => (
  <View style={styles.emptyBox}>
    <MaterialIcons name={icon} size={36} color={color} />
    <Text style={styles.emptyText}>{text}</Text>
  </View>
);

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
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 13 },
  body: { flex: 1, padding: 12 },
  section: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF', marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  dropdownText: { flex: 1, fontSize: 14, color: '#111827' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E40AF',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 10,
    gap: 6,
  },
  successBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 8,
    gap: 6,
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.5 },
  infoRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoLabel: { width: 110, fontSize: 13, color: '#6B7280', fontWeight: '600' },
  infoValue: { flex: 1, fontSize: 13, color: '#111827' },
  selectAll: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  selectAllText: { marginLeft: 4, fontSize: 13, color: '#374151' },
  card: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, marginBottom: 8 },
  cardActive: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { flex: 1, marginLeft: 8, fontSize: 14, fontWeight: '600', color: '#111827' },
  dataValue: { marginTop: 6, marginLeft: 30, fontSize: 14, color: '#1E3A8A', fontWeight: '600' },
  xnBlock: { marginTop: 6, marginLeft: 30 },
  xnLabel: { fontSize: 11, color: '#6B7280', textTransform: 'uppercase' },
  xnValue: { fontSize: 13, color: '#374151', marginTop: 1 },
  emptyBox: { paddingVertical: 20, paddingHorizontal: 8, alignItems: 'center' },
  emptyText: { color: '#6B7280', fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  hint: { fontSize: 13, color: '#6B7280' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: '#111827',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalSheet: { backgroundColor: '#FFFFFF', borderRadius: 12, maxHeight: '70%', padding: 12 },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  modalItemText: { flex: 1, fontSize: 14, color: '#111827' },
  modalItemActive: { color: '#1E40AF', fontWeight: '700' },
  modalSeparator: { height: 1, backgroundColor: '#F3F4F6' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sheetTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#1E40AF' },
});

export default StudentInfoConfirmationScreen;
