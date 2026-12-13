import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import monthlyTicketService, {
  KeHoachVeThang,
  LoaiVeChuaDK,
  LoaiVeDaDK,
  LoaiXe,
} from '../../services/sinhVien/monthlyTicketService';
import { errorText, formatMoney } from '../../services/sinhVien/utilityMhClient';

type Draft = { bienSo: string; loaiXeId: string };
type PickerState = { kind: 'keHoach' } | { kind: 'loaiXe'; loaiVeId: string } | null;

/** Đăng ký vé xe tháng (web /congsinhvien/xebus/vethang) */
const MonthlyTicketScreen = () => {
  const navigation = useNavigation();

  const [keHoachList, setKeHoachList] = useState<KeHoachVeThang[]>([]);
  const [loaiXeList, setLoaiXeList] = useState<LoaiXe[]>([]);
  const [keHoachId, setKeHoachId] = useState('');
  const [loadingKH, setLoadingKH] = useState(true);
  const [picker, setPicker] = useState<PickerState>(null);

  const [chuaDK, setChuaDK] = useState<LoaiVeChuaDK[]>([]);
  const [daDK, setDaDK] = useState<LoaiVeDaDK[]>([]);
  const [errChua, setErrChua] = useState<string | null>(null);
  const [errDa, setErrDa] = useState<string | null>(null);
  const [errKH, setErrKH] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selectedChua, setSelectedChua] = useState<Set<string>>(new Set());
  const [selectedDa, setSelectedDa] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const reqRef = useRef(0);

  const loadKeHoach = useCallback(async () => {
    setLoadingKH(true);
    setErrKH(null);
    const [kh, lx] = await Promise.allSettled([monthlyTicketService.getKeHoach(), monthlyTicketService.getLoaiXe()]);
    if (kh.status === 'fulfilled') {
      setKeHoachList(kh.value);
      setKeHoachId((cur) => (cur && kh.value.some((k) => k.id === cur) ? cur : kh.value[0]?.id ?? ''));
    } else {
      setErrKH(errorText(kh.reason, 'Không tải được danh sách kế hoạch vé tháng'));
    }
    if (lx.status === 'fulfilled') setLoaiXeList(lx.value);
    setLoadingKH(false);
  }, []);

  const reload = useCallback(async () => {
    const req = ++reqRef.current;
    setSelectedChua(new Set());
    setSelectedDa(new Set());
    if (!keHoachId) {
      setChuaDK([]);
      setDaDK([]);
      setErrChua(null);
      setErrDa(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    // Tách lỗi từng danh sách như web: danh sách tải được vẫn hiện
    const [c, d] = await Promise.allSettled([
      monthlyTicketService.getChuaDangKy(keHoachId),
      monthlyTicketService.getDaDangKy(keHoachId),
    ]);
    if (req !== reqRef.current) return;
    setChuaDK(c.status === 'fulfilled' ? c.value : []);
    setDaDK(d.status === 'fulfilled' ? d.value : []);
    setErrChua(c.status === 'rejected' ? errorText(c.reason, 'Không lấy được dữ liệu từ hệ thống của trường.') : null);
    setErrDa(d.status === 'rejected' ? errorText(d.reason, 'Không lấy được dữ liệu từ hệ thống của trường.') : null);
    setLoading(false);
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

  const toggle = (set: Set<string>, id: string): Set<string> => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  };

  // Sửa biển số / loại xe thì tự tick dòng đó (như web)
  const editDraft = (id: string, patch: Partial<Draft>) => {
    setDrafts((d) => ({ ...d, [id]: { ...(d[id] ?? { bienSo: '', loaiXeId: '' }), ...patch } }));
    setSelectedChua((s) => (s.has(id) ? s : new Set(s).add(id)));
  };

  const doDangKy = () => {
    if (!keHoachId) return Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch');
    const targets = chuaDK.filter((r) => selectedChua.has(r.loaiVeId));
    if (targets.length === 0) return Alert.alert('Thông báo', 'Vui lòng chọn loại vé cần đăng ký');
    for (const t of targets) {
      const d = drafts[t.loaiVeId];
      if (!d?.bienSo?.trim() || !d?.loaiXeId) {
        return Alert.alert('Thông báo', `Vui lòng nhập biển số + chọn loại xe cho "${t.loaiVeTen}"`);
      }
    }
    Alert.alert('Xác nhận', `Đăng ký ${targets.length} vé tháng?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Đăng ký',
        onPress: async () => {
          setBusy('dangky');
          let ok = 0;
          let firstErr = '';
          for (const t of targets) {
            const d = drafts[t.loaiVeId];
            try {
              const r = await monthlyTicketService.dangKy({
                keHoachId,
                loaiVeId: t.loaiVeId,
                bienSoXe: d.bienSo.trim(),
                loaiXeId: d.loaiXeId,
              });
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
            `Đăng ký ${ok}/${targets.length} vé thành công` +
              (fail > 0 ? `\n${fail} vé không thành công${firstErr ? `: ${firstErr}` : ''}` : ''),
          );
          if (ok > 0) setDrafts({});
          reload();
        },
      },
    ]);
  };

  const doHuy = () => {
    const ids = daDK.filter((r) => selectedDa.has(r.id)).map((r) => r.id);
    if (ids.length === 0) return Alert.alert('Thông báo', 'Vui lòng chọn vé cần hủy');
    Alert.alert('Xác nhận', `Hủy đăng ký ${ids.length} vé?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy đăng ký',
        style: 'destructive',
        onPress: async () => {
          setBusy('huy');
          let ok = 0;
          let firstErr = '';
          for (const id of ids) {
            try {
              const r = await monthlyTicketService.huyDangKy(id, keHoachId);
              if (r.success) ok++;
              else if (!firstErr) firstErr = r.message;
            } catch (e) {
              if (!firstErr) firstErr = errorText(e, 'Hủy đăng ký không thành công');
            }
          }
          setBusy(null);
          const fail = ids.length - ok;
          Alert.alert(
            fail === 0 ? 'Thành công' : 'Kết quả',
            `Hủy ${ok}/${ids.length} vé thành công` +
              (fail > 0 ? `\n${fail} vé không thành công${firstErr ? `: ${firstErr}` : ''}` : ''),
          );
          reload();
        },
      },
    ]);
  };

  const selectedKH = keHoachList.find((k) => k.id === keHoachId);
  const loaiXeTen = (id: string) => loaiXeList.find((x) => x.id === id)?.ten ?? '';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký vé xe tháng</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.card}>
          <Text style={styles.label}>Kế hoạch vé tháng</Text>
          <TouchableOpacity
            style={[styles.dropdown, (loadingKH || keHoachList.length === 0) && { opacity: 0.6 }]}
            onPress={() => setPicker({ kind: 'keHoach' })}
            disabled={loadingKH || keHoachList.length === 0 || !!busy}
          >
            <Text style={styles.dropdownText} numberOfLines={2}>
              {loadingKH
                ? 'Đang tải...'
                : selectedKH?.ten || (keHoachList.length === 0 ? 'Không có kế hoạch vé tháng' : '— Chọn kế hoạch —')}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {errKH ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{errKH}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text style={styles.loadingText}>Đang tải danh sách vé...</Text>
          </View>
        ) : !keHoachId ? (
          !loadingKH && !errKH ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="confirmation-number" size={44} color="#9CA3AF" />
              <Text style={styles.emptyText}>Hiện chưa có kế hoạch vé tháng nào mở đăng ký</Text>
            </View>
          ) : null
        ) : (
          <>
            {/* Danh sách lựa chọn */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Danh sách lựa chọn ({chuaDK.length})</Text>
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
            {errChua ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{errChua}</Text>
              </View>
            ) : chuaDK.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Không tìm thấy loại vé khả dụng trong kế hoạch này</Text>
              </View>
            ) : (
              chuaDK.map((r) => {
                const sel = selectedChua.has(r.loaiVeId);
                const d = drafts[r.loaiVeId] ?? { bienSo: '', loaiXeId: '' };
                return (
                  <View key={r.loaiVeId} style={[styles.ticketCard, sel && styles.ticketSel]}>
                    <TouchableOpacity
                      style={styles.ticketTop}
                      onPress={() => setSelectedChua((s) => toggle(s, r.loaiVeId))}
                      disabled={!!busy}
                    >
                      <MaterialIcons
                        name={sel ? 'check-box' : 'check-box-outline-blank'}
                        size={24}
                        color={sel ? '#1E40AF' : '#9CA3AF'}
                      />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.ticketName}>{r.loaiVeTen}</Text>
                        {r.dsThang ? <Text style={styles.ticketMeta}>Tháng: {r.dsThang}</Text> : null}
                      </View>
                      <Text style={styles.money}>{formatMoney(r.soTien)} đ</Text>
                    </TouchableOpacity>
                    <View style={styles.draftRow}>
                      <TextInput
                        style={[styles.input, { flex: 1, marginRight: 8 }]}
                        value={d.bienSo}
                        onChangeText={(t) => editDraft(r.loaiVeId, { bienSo: t })}
                        placeholder="Biển số, VD: 29A-12345"
                        autoCapitalize="characters"
                        editable={!busy}
                      />
                      <TouchableOpacity
                        style={[styles.input, styles.selectBox]}
                        onPress={() => setPicker({ kind: 'loaiXe', loaiVeId: r.loaiVeId })}
                        disabled={!!busy}
                      >
                        <Text style={[styles.selectText, !d.loaiXeId && { color: '#9CA3AF' }]} numberOfLines={1}>
                          {d.loaiXeId ? loaiXeTen(d.loaiXeId) : 'Loại xe'}
                        </Text>
                        <MaterialIcons name="arrow-drop-down" size={20} color="#6B7280" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* Kết quả đăng ký */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: '#047857' }]}>Kết quả đăng ký ({daDK.length})</Text>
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
                <Text style={styles.actionBtnText}>Hủy đăng ký{selectedDa.size > 0 ? ` (${selectedDa.size})` : ''}</Text>
              </TouchableOpacity>
            </View>
            {errDa ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{errDa}</Text>
              </View>
            ) : daDK.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Chưa có vé nào được đăng ký</Text>
              </View>
            ) : (
              daDK.map((r) => {
                const sel = selectedDa.has(r.id);
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.ticketCard, sel && styles.ticketSelDanger]}
                    onPress={() => setSelectedDa((s) => toggle(s, r.id))}
                    disabled={!!busy}
                  >
                    <View style={styles.ticketTop}>
                      <MaterialIcons
                        name={sel ? 'check-box' : 'check-box-outline-blank'}
                        size={24}
                        color={sel ? '#DC2626' : '#9CA3AF'}
                      />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.ticketName}>{r.loaiVeTen}</Text>
                        <Text style={styles.ticketMeta}>
                          Biển số: {r.bienSoXe || '—'} · Loại xe: {r.loaiXeTen || '—'}
                        </Text>
                        {r.dsThang ? <Text style={styles.ticketMeta}>Tháng: {r.dsThang}</Text> : null}
                      </View>
                      <Text style={styles.money}>{formatMoney(r.soTien)} đ</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={!!picker} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPicker(null)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{picker?.kind === 'loaiXe' ? 'Chọn loại xe' : 'Chọn kế hoạch vé tháng'}</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              {picker?.kind === 'loaiXe' && loaiXeList.length === 0 ? (
                <Text style={styles.emptyText}>Không có danh mục loại xe</Text>
              ) : null}
              {(picker?.kind === 'loaiXe' ? loaiXeList : keHoachList).map((item) => {
                const active =
                  picker?.kind === 'loaiXe'
                    ? drafts[picker.loaiVeId]?.loaiXeId === item.id
                    : item.id === keHoachId;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.modalItem, active && styles.modalItemActive]}
                    onPress={() => {
                      if (picker?.kind === 'loaiXe') editDraft(picker.loaiVeId, { loaiXeId: item.id });
                      else setKeHoachId(item.id);
                      setPicker(null);
                    }}
                  >
                    <Text style={[styles.modalItemText, active && { color: '#1E40AF', fontWeight: '700' }]}>
                      {item.ten}
                    </Text>
                    {active ? <MaterialIcons name="check" size={18} color="#1E40AF" /> : null}
                  </TouchableOpacity>
                );
              })}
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
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 10, marginBottom: 12 },
  label: { fontSize: 13, color: '#4B5563', fontWeight: '600', marginBottom: 6 },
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
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnPrimary: { backgroundColor: '#059669' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 4, fontSize: 13 },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  ticketSel: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  ticketSelDanger: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  ticketTop: { flexDirection: 'row', alignItems: 'center' },
  ticketName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  ticketMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  money: { fontSize: 14, fontWeight: '700', color: '#B45309', marginLeft: 8 },
  draftRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  selectBox: { width: 130, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { flex: 1, fontSize: 14, color: '#111827' },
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

export default MonthlyTicketScreen;
