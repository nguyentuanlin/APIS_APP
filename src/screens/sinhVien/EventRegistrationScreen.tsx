import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  Image,
  Linking,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import eventService, {
  ChiTietSuKien,
  KeHoachSuKien,
  SuKien,
  SuKienDaDangKy,
  SuKienDaThamGia,
  formatThoiGian,
} from '../../services/sinhVien/eventService';
import { errorText } from '../../services/sinhVien/utilityMhClient';

/** Đăng ký - quản lý sự kiện (web /congsinhvien/sukien) */
const EventRegistrationScreen = () => {
  const navigation = useNavigation();

  const [keHoachList, setKeHoachList] = useState<KeHoachSuKien[]>([]);
  const [keHoachId, setKeHoachId] = useState('');
  const [loadingKH, setLoadingKH] = useState(true);
  const [showPicker, setShowPicker] = useState(false);

  const [allSuKien, setAllSuKien] = useState<SuKien[]>([]);
  const [daDK, setDaDK] = useState<SuKienDaDangKy[]>([]);
  const [daTG, setDaTG] = useState<SuKienDaThamGia[]>([]);
  const [details, setDetails] = useState<Record<string, ChiTietSuKien>>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedChua, setSelectedChua] = useState<Set<string>>(new Set());
  const [selectedDa, setSelectedDa] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  // Đổi kế hoạch nhanh → kết quả lần tải cũ bị bỏ
  const reqRef = useRef(0);

  const loadKeHoach = useCallback(async () => {
    try {
      setLoadingKH(true);
      setError(null);
      const list = await eventService.getKeHoach();
      setKeHoachList(list);
      setKeHoachId((cur) => (cur && list.some((k) => k.id === cur) ? cur : list[0]?.id ?? ''));
    } catch (e) {
      setError(errorText(e, 'Không tải được danh sách kế hoạch sự kiện'));
    } finally {
      setLoadingKH(false);
    }
  }, []);

  const reload = useCallback(async () => {
    const req = ++reqRef.current;
    setSelectedChua(new Set());
    setSelectedDa(new Set());
    if (!keHoachId) {
      setAllSuKien([]);
      setDaDK([]);
      setDaTG([]);
      setDetails({});
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [all, ddk, dtg] = await Promise.all([
        eventService.getSuKien(keHoachId),
        eventService.getDaDangKy(keHoachId),
        eventService.getDaThamGia(keHoachId),
      ]);
      if (req !== reqRef.current) return;
      setAllSuKien(all);
      setDaDK(ddk);
      setDaTG(dtg);
      setDetails({});
      setLoading(false);
      // Chi tiết (thời gian / diễn giả / tư liệu) điền dần như web
      const ids = new Set<string>([...all.map((r) => r.id), ...dtg.map((r) => r.id)]);
      ids.forEach(async (id) => {
        const d = await eventService.getChiTiet(id);
        if (req !== reqRef.current) return;
        setDetails((cur) => ({ ...cur, [id]: d }));
      });
    } catch (e) {
      if (req !== reqRef.current) return;
      setAllSuKien([]);
      setDaDK([]);
      setDaTG([]);
      setError(errorText(e, 'Không tải được danh sách sự kiện'));
      setLoading(false);
    }
  }, [keHoachId]);

  useEffect(() => {
    loadKeHoach();
  }, [loadKeHoach]);

  useEffect(() => {
    reload();
  }, [reload]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (keHoachList.length === 0) await loadKeHoach();
    else await reload();
    setRefreshing(false);
  };

  const daDKByHoatDong = useMemo(() => {
    const m = new Map<string, SuKienDaDangKy>();
    daDK.forEach((r) => m.set(r.hoatDongId, r));
    return m;
  }, [daDK]);
  const daTGIds = useMemo(() => new Set(daTG.map((r) => r.id)), [daTG]);
  const chuaDK = useMemo(
    () => allSuKien.filter((r) => !daDKByHoatDong.has(r.id) && !daTGIds.has(r.id)),
    [allSuKien, daDKByHoatDong, daTGIds],
  );
  const daDKRows = useMemo(
    () => allSuKien.filter((r) => daDKByHoatDong.has(r.id) && !daTGIds.has(r.id)),
    [allSuKien, daDKByHoatDong, daTGIds],
  );

  const toggle = (set: Set<string>, id: string): Set<string> => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  };

  const doDangKy = () => {
    const targets = chuaDK.filter((r) => selectedChua.has(r.id));
    if (!keHoachId) return Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch');
    if (targets.length === 0) return Alert.alert('Thông báo', 'Vui lòng chọn sự kiện cần đăng ký');
    Alert.alert('Xác nhận', `Đăng ký ${targets.length} sự kiện?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Đăng ký',
        onPress: async () => {
          setBusy('dangky');
          let ok = 0;
          let firstErr = '';
          for (const t of targets) {
            try {
              const r = await eventService.dangKy(keHoachId, t.id);
              if (r.success) ok++;
              else if (!firstErr) firstErr = r.message;
            } catch (e) {
              if (!firstErr) firstErr = errorText(e, 'Đăng ký không thành công');
            }
          }
          setBusy(null);
          const fail = targets.length - ok;
          Alert.alert(
            fail === 0 ? 'Thành công' : 'Kết quả',
            `Đăng ký ${ok}/${targets.length} sự kiện thành công` +
              (fail > 0 ? `\n${fail} sự kiện không thành công${firstErr ? `: ${firstErr}` : ''}` : ''),
          );
          reload();
        },
      },
    ]);
  };

  const doHuy = () => {
    const targets = daDKRows.filter((r) => selectedDa.has(r.id));
    if (targets.length === 0) return Alert.alert('Thông báo', 'Vui lòng chọn sự kiện cần hủy');
    Alert.alert('Xác nhận', `Hủy đăng ký ${targets.length} sự kiện?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy đăng ký',
        style: 'destructive',
        onPress: async () => {
          setBusy('huy');
          let ok = 0;
          let firstErr = '';
          for (const t of targets) {
            const dk = daDKByHoatDong.get(t.id);
            if (!dk) continue;
            try {
              const r = await eventService.huyDangKy(dk.id, keHoachId);
              if (r.success) ok++;
              else if (!firstErr) firstErr = r.message;
            } catch (e) {
              if (!firstErr) firstErr = errorText(e, 'Hủy đăng ký không thành công');
            }
          }
          setBusy(null);
          const fail = targets.length - ok;
          Alert.alert(
            fail === 0 ? 'Thành công' : 'Kết quả',
            `Hủy ${ok}/${targets.length} sự kiện thành công` +
              (fail > 0 ? `\n${fail} sự kiện không thành công${firstErr ? `: ${firstErr}` : ''}` : ''),
          );
          reload();
        },
      },
    ]);
  };

  const openFile = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Lỗi', 'Không mở được tệp đính kèm');
    }
  };

  const renderCard = (
    r: SuKien,
    opts: { selected?: boolean; onToggle?: () => void; diem?: string },
  ) => {
    const d = details[r.id];
    return (
      <TouchableOpacity
        key={r.id}
        style={[styles.card, opts.selected && styles.cardSelected]}
        activeOpacity={opts.onToggle ? 0.7 : 1}
        onPress={opts.onToggle}
        disabled={!opts.onToggle || !!busy}
      >
        <View style={styles.cardTop}>
          {opts.onToggle ? (
            <MaterialIcons
              name={opts.selected ? 'check-box' : 'check-box-outline-blank'}
              size={24}
              color={opts.selected ? '#1E40AF' : '#9CA3AF'}
              style={{ marginRight: 8 }}
            />
          ) : null}
          {r.hinhAnhUrl ? (
            <Image source={{ uri: r.hinhAnhUrl }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty]}>
              <MaterialIcons name="event" size={26} color="#93C5FD" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{r.ten}</Text>
            {opts.diem !== undefined ? (
              <Text style={styles.diemText}>Điểm: {opts.diem || '—'}</Text>
            ) : null}
          </View>
        </View>
        {!d ? (
          <ActivityIndicator size="small" color="#9CA3AF" style={{ marginTop: 8, alignSelf: 'flex-start' }} />
        ) : (
          <View style={styles.detailBox}>
            <View style={styles.detailRow}>
              <MaterialIcons name="schedule" size={14} color="#6B7280" />
              <View style={{ flex: 1, marginLeft: 6 }}>
                {d.thoiGian.length === 0 ? (
                  <Text style={styles.detailText}>—</Text>
                ) : (
                  d.thoiGian.map((t, i) => (
                    <Text key={i} style={styles.detailText}>
                      {formatThoiGian(t)}
                    </Text>
                  ))
                )}
              </View>
            </View>
            <View style={styles.detailRow}>
              <MaterialIcons name="record-voice-over" size={14} color="#6B7280" />
              <View style={{ flex: 1, marginLeft: 6 }}>
                {d.dienGia.length === 0 ? (
                  <Text style={styles.detailText}>—</Text>
                ) : (
                  d.dienGia.map((g, i) => (
                    <Text key={i} style={styles.detailText}>
                      <Text style={{ fontWeight: '700' }}>{g.dienGia}</Text>
                      {g.moTa ? ` (${g.moTa})` : ''}
                    </Text>
                  ))
                )}
              </View>
            </View>
            {d.tuLieu.length > 0 ? (
              <View style={styles.detailRow}>
                <MaterialIcons name="attach-file" size={14} color="#6B7280" />
                <View style={{ flex: 1, marginLeft: 6 }}>
                  {d.tuLieu.map((f) => (
                    <Text key={f.id || f.url} style={styles.linkText} onPress={() => openFile(f.url)}>
                      {f.name}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const selectedKH = keHoachList.find((k) => k.id === keHoachId);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký sự kiện</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.filterCard}>
          <Text style={styles.filterLabel}>Kế hoạch sự kiện</Text>
          <TouchableOpacity
            style={[styles.dropdown, (loadingKH || keHoachList.length === 0) && { opacity: 0.6 }]}
            onPress={() => setShowPicker(true)}
            disabled={loadingKH || keHoachList.length === 0}
          >
            <Text style={styles.dropdownText} numberOfLines={2}>
              {loadingKH
                ? 'Đang tải...'
                : selectedKH?.ten || (keHoachList.length === 0 ? 'Không có kế hoạch sự kiện' : '— Chọn kế hoạch —')}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text style={styles.loadingText}>Đang tải danh sách sự kiện...</Text>
          </View>
        ) : !keHoachId ? (
          !loadingKH && !error ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="event-busy" size={44} color="#9CA3AF" />
              <Text style={styles.emptyText}>Hiện chưa có kế hoạch sự kiện nào mở đăng ký</Text>
            </View>
          ) : null
        ) : error ? null : (
          <>
            {/* Sự kiện chưa đăng ký */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Danh sách sự kiện ({chuaDK.length})</Text>
              <TouchableOpacity
                style={[styles.actionBtn, styles.btnPrimary, (selectedChua.size === 0 || !!busy) && styles.btnDisabled]}
                onPress={doDangKy}
                disabled={selectedChua.size === 0 || !!busy}
              >
                {busy === 'dangky' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="check" size={16} color="#FFFFFF" />
                )}
                <Text style={styles.actionBtnText}>
                  Đăng ký{selectedChua.size > 0 ? ` (${selectedChua.size})` : ''}
                </Text>
              </TouchableOpacity>
            </View>
            {chuaDK.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Không tìm thấy sự kiện khả dụng trong kế hoạch này</Text>
              </View>
            ) : (
              chuaDK.map((r) =>
                renderCard(r, {
                  selected: selectedChua.has(r.id),
                  onToggle: () => setSelectedChua((s) => toggle(s, r.id)),
                }),
              )
            )}

            {/* Sự kiện đã đăng ký */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: '#B45309' }]}>Sự kiện đã đăng ký ({daDKRows.length})</Text>
              <TouchableOpacity
                style={[styles.actionBtn, styles.btnDanger, (selectedDa.size === 0 || !!busy) && styles.btnDisabled]}
                onPress={doHuy}
                disabled={selectedDa.size === 0 || !!busy}
              >
                {busy === 'huy' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="close" size={16} color="#FFFFFF" />
                )}
                <Text style={styles.actionBtnText}>
                  Hủy đăng ký{selectedDa.size > 0 ? ` (${selectedDa.size})` : ''}
                </Text>
              </TouchableOpacity>
            </View>
            {daDKRows.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Chưa đăng ký sự kiện nào</Text>
              </View>
            ) : (
              daDKRows.map((r) =>
                renderCard(r, {
                  selected: selectedDa.has(r.id),
                  onToggle: () => setSelectedDa((s) => toggle(s, r.id)),
                }),
              )
            )}

            {/* Sự kiện đã tham gia */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: '#047857' }]}>Sự kiện đã tham gia ({daTG.length})</Text>
            </View>
            {daTG.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Chưa tham gia sự kiện nào</Text>
              </View>
            ) : (
              daTG.map((r) => renderCard(r, { diem: r.diem }))
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={showPicker} transparent animationType="fade" onRequestClose={() => setShowPicker(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowPicker(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Chọn kế hoạch sự kiện</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              {keHoachList.map((k) => (
                <TouchableOpacity
                  key={k.id}
                  style={[styles.modalItem, k.id === keHoachId && styles.modalItemActive]}
                  onPress={() => {
                    setKeHoachId(k.id);
                    setShowPicker(false);
                  }}
                >
                  <Text style={[styles.modalItemText, k.id === keHoachId && { color: '#1E40AF', fontWeight: '700' }]}>
                    {k.ten}
                  </Text>
                  {k.id === keHoachId ? <MaterialIcons name="check" size={18} color="#1E40AF" /> : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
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
  filterCard: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 10, marginBottom: 12 },
  filterLabel: { fontSize: 13, color: '#4B5563', fontWeight: '600', marginBottom: 6 },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
  },
  dropdownText: { flex: 1, fontSize: 14, color: '#111827' },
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
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
  emptyBox: { backgroundColor: '#FFFFFF', padding: 20, alignItems: 'center', borderRadius: 10, marginBottom: 8 },
  emptyText: { marginTop: 4, color: '#9CA3AF', fontSize: 13, fontStyle: 'italic', textAlign: 'center' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', flex: 1, marginRight: 8 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnPrimary: { backgroundColor: '#059669' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 4, fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  cardSelected: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 56, height: 56, borderRadius: 8, marginRight: 10, backgroundColor: '#F3F4F6' },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  diemText: { marginTop: 4, fontSize: 13, color: '#047857', fontWeight: '600' },
  detailBox: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  detailText: { fontSize: 12, color: '#374151', lineHeight: 18 },
  linkText: { fontSize: 12, color: '#2563EB', textDecorationLine: 'underline', lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  modalBox: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalItemActive: { backgroundColor: '#EFF6FF' },
  modalItemText: { flex: 1, fontSize: 14, color: '#374151' },
});

export default EventRegistrationScreen;
