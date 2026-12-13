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
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import busService, {
  DangKyCaNhanXeBus,
  KeHoachXeBus,
  ThangDangKy,
  TuyenXe,
} from '../../services/sinhVien/busService';
import { errorText, uploadImage } from '../../services/sinhVien/utilityMhClient';

type FormState = { dienThoai: string; diaChi: string; anhCaNhan: string };
const EMPTY_FORM: FormState = { dienThoai: '', diaChi: '', anhCaNhan: '' };

/** Đăng ký xe bus (web /congsinhvien/xebus) */
const BusRegistrationScreen = () => {
  const navigation = useNavigation();

  const [keHoachList, setKeHoachList] = useState<KeHoachXeBus[]>([]);
  const [keHoachId, setKeHoachId] = useState('');
  const [loadingKH, setLoadingKH] = useState(true);
  const [showPicker, setShowPicker] = useState(false);

  const [months, setMonths] = useState<ThangDangKy[]>([]);
  const [routes, setRoutes] = useState<TuyenXe[]>([]);
  const [monthRegistered, setMonthRegistered] = useState<Record<string, string>>({});
  const [routeRegistered, setRouteRegistered] = useState<Record<string, string>>({});
  const [monthSelected, setMonthSelected] = useState<Set<string>>(new Set());
  const [routeSelected, setRouteSelected] = useState<Set<string>>(new Set());
  const [caNhan, setCaNhan] = useState<DangKyCaNhanXeBus | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [avatarPreview, setAvatarPreview] = useState('');

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const reqRef = useRef(0);

  const loadKeHoach = useCallback(async () => {
    try {
      setLoadingKH(true);
      setError(null);
      const list = await busService.getKeHoach();
      setKeHoachList(list);
      setKeHoachId((cur) => (cur && list.some((k) => k.id === cur) ? cur : list[0]?.id ?? ''));
    } catch (e) {
      setError(errorText(e, 'Không tải được danh sách kế hoạch xe bus'));
    } finally {
      setLoadingKH(false);
    }
  }, []);

  const resetState = () => {
    setMonths([]);
    setRoutes([]);
    setMonthRegistered({});
    setRouteRegistered({});
    setMonthSelected(new Set());
    setRouteSelected(new Set());
    setCaNhan(null);
    setForm(EMPTY_FORM);
    setAvatarPreview('');
  };

  const reload = useCallback(async () => {
    const req = ++reqRef.current;
    if (!keHoachId) {
      resetState();
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [m, r, cn] = await Promise.all([
        busService.getThang(keHoachId),
        busService.getTuyen(keHoachId),
        busService.getCaNhan(keHoachId),
      ]);
      if (req !== reqRef.current) return;
      setMonths(m.months);
      setRoutes(r.routes);
      setMonthRegistered(m.registeredMap);
      setRouteRegistered(r.registeredMap);
      setMonthSelected(new Set(Object.keys(m.registeredMap)));
      setRouteSelected(new Set(Object.keys(r.registeredMap)));
      setCaNhan(cn);
      setForm({ dienThoai: cn?.dienThoai ?? '', diaChi: cn?.diaChi ?? '', anhCaNhan: cn?.anhCaNhan ?? '' });
      setAvatarPreview(cn?.anhCaNhanUrl ?? '');
    } catch (e) {
      if (req !== reqRef.current) return;
      resetState();
      setError(errorText(e, 'Không tải được thông tin kế hoạch'));
    } finally {
      if (req === reqRef.current) setLoading(false);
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

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) =>
    setter((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const diff = useMemo(() => {
    const monthsToAdd = months.filter((m) => monthSelected.has(m.key) && !monthRegistered[m.key]);
    const monthsToDel = months.filter((m) => !monthSelected.has(m.key) && !!monthRegistered[m.key]);
    const routesToAdd = routes.filter((r) => routeSelected.has(r.id) && !routeRegistered[r.id]);
    const routesToDel = routes.filter((r) => !routeSelected.has(r.id) && !!routeRegistered[r.id]);
    return { monthsToAdd, monthsToDel, routesToAdd, routesToDel };
  }, [months, routes, monthSelected, routeSelected, monthRegistered, routeRegistered]);

  const isFormDirty =
    form.dienThoai !== (caNhan?.dienThoai ?? '') ||
    form.diaChi !== (caNhan?.diaChi ?? '') ||
    form.anhCaNhan !== (caNhan?.anhCaNhan ?? '');
  const hasChanges =
    isFormDirty ||
    diff.monthsToAdd.length + diff.monthsToDel.length + diff.routesToAdd.length + diff.routesToDel.length > 0;
  const isRegistered = !!caNhan?.id;

  const pickAvatar = async () => {
    try {
      const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!p.granted) {
        Alert.alert('Thông báo', 'Ứng dụng chưa được cấp quyền truy cập thư viện ảnh.');
        return;
      }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0];
      setAvatarPreview(a.uri);
      setUploading(true);
      const up = await uploadImage({ uri: a.uri, name: a.fileName, mimeType: a.mimeType, size: a.fileSize });
      setForm((f) => ({ ...f, anhCaNhan: up.path }));
      setAvatarPreview(up.url || a.uri);
      Alert.alert('Thông báo', 'Đã tải ảnh lên — bấm Lưu để cập nhật đăng ký');
    } catch (e) {
      setAvatarPreview(caNhan?.anhCaNhanUrl ?? '');
      Alert.alert('Lỗi', errorText(e, 'Tải ảnh lên không thành công'));
    } finally {
      setUploading(false);
    }
  };

  const runSave = async () => {
    const { monthsToAdd, monthsToDel, routesToAdd, routesToDel } = diff;
    const total = 1 + monthsToAdd.length + monthsToDel.length + routesToAdd.length + routesToDel.length;
    let done = 0;
    let fail = 0;
    let firstErr = '';
    const step = async (label: string, fn: () => Promise<{ success: boolean; message: string }>) => {
      setSaving(`${label} ${done + 1}/${total}`);
      try {
        const r = await fn();
        if (!r.success) {
          fail++;
          if (!firstErr) firstErr = r.message;
        }
      } catch (e) {
        fail++;
        if (!firstErr) firstErr = errorText(e, 'Lưu không thành công');
      }
      done++;
    };
    // Như web: luôn lưu form trước, rồi thêm/bỏ tháng, thêm/bỏ tuyến
    await step('Lưu thông tin', () =>
      busService.saveForm({
        keHoachId,
        dienThoai: form.dienThoai.trim(),
        diaChi: form.diaChi.trim(),
        anhCaNhan: form.anhCaNhan,
      }),
    );
    for (const m of monthsToAdd) await step(`Lưu tháng ${m.thang}/${m.nam}`, () => busService.addThang(keHoachId, m.thang, m.nam));
    for (const m of monthsToDel) await step(`Hủy tháng ${m.thang}/${m.nam}`, () => busService.deleteThang(keHoachId, m.thang, m.nam));
    for (const t of routesToAdd) await step(`Lưu tuyến ${t.ten}`, () => busService.addTuyen(keHoachId, t.id));
    for (const t of routesToDel) await step(`Hủy tuyến ${t.ten}`, () => busService.deleteTuyen(keHoachId, t.id));
    setSaving(null);
    if (fail === 0) Alert.alert('Thành công', `Lưu ${done} thao tác thành công`);
    else Alert.alert('Kết quả', `${fail}/${done} thao tác không thành công${firstErr ? `: ${firstErr}` : ''}`);
    reload();
  };

  const handleSave = () => {
    if (!keHoachId) return Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch');
    if (!form.dienThoai.trim()) return Alert.alert('Thông báo', 'Vui lòng nhập điện thoại liên hệ');
    if (!form.diaChi.trim()) return Alert.alert('Thông báo', 'Vui lòng nhập nơi nhận thẻ');
    const parts: string[] = [];
    if (diff.monthsToAdd.length) parts.push(`đăng ký ${diff.monthsToAdd.length} tháng`);
    if (diff.monthsToDel.length) parts.push(`bỏ ${diff.monthsToDel.length} tháng`);
    if (diff.routesToAdd.length) parts.push(`đăng ký ${diff.routesToAdd.length} tuyến`);
    if (diff.routesToDel.length) parts.push(`bỏ ${diff.routesToDel.length} tuyến`);
    Alert.alert(
      'Xác nhận',
      `${isRegistered ? 'Cập nhật' : 'Đăng ký'} xe bus${parts.length ? `: ${parts.join(', ')}` : ''}?`,
      [
        { text: 'Không', style: 'cancel' },
        { text: isRegistered ? 'Cập nhật' : 'Đăng ký', onPress: runSave },
      ],
    );
  };

  const handleHuy = () => {
    if (!keHoachId) return;
    Alert.alert('Xác nhận', 'Bạn có chắc chắn hủy toàn bộ đăng ký xe bus?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy đăng ký',
        style: 'destructive',
        onPress: async () => {
          setSaving('Đang hủy...');
          try {
            const r = await busService.huyDangKy(keHoachId);
            Alert.alert(r.success ? 'Thành công' : 'Thông báo', r.success ? 'Đã hủy đăng ký' : r.message);
          } catch (e) {
            Alert.alert('Lỗi', errorText(e, 'Hủy đăng ký không thành công'));
          } finally {
            setSaving(null);
            reload();
          }
        },
      },
    ]);
  };

  const selectedKH = keHoachList.find((k) => k.id === keHoachId);
  const busy = !!saving || uploading;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký xe bus</Text>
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
          <Text style={styles.label}>Kế hoạch xe bus</Text>
          <TouchableOpacity
            style={[styles.dropdown, (loadingKH || keHoachList.length === 0) && { opacity: 0.6 }]}
            onPress={() => setShowPicker(true)}
            disabled={loadingKH || keHoachList.length === 0 || busy}
          >
            <Text style={styles.dropdownText} numberOfLines={2}>
              {loadingKH
                ? 'Đang tải...'
                : selectedKH?.ten || (keHoachList.length === 0 ? 'Không có kế hoạch xe bus' : '— Chọn kế hoạch —')}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
          </TouchableOpacity>
          {isRegistered ? (
            <View style={styles.registeredRow}>
              <View style={styles.badge}>
                <MaterialIcons name="check-circle" size={14} color="#047857" />
                <Text style={styles.badgeText}>Đã đăng ký</Text>
              </View>
              <TouchableOpacity style={[styles.smallBtn, styles.btnDanger]} onPress={handleHuy} disabled={busy}>
                <MaterialIcons name="close" size={14} color="#FFFFFF" />
                <Text style={styles.smallBtnText}>Hủy đăng ký</Text>
              </TouchableOpacity>
            </View>
          ) : null}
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
            <Text style={styles.loadingText}>Đang tải thông tin kế hoạch...</Text>
          </View>
        ) : !keHoachId ? (
          !loadingKH && !error ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="directions-bus" size={44} color="#9CA3AF" />
              <Text style={styles.emptyText}>Hiện chưa có kế hoạch xe bus nào mở đăng ký</Text>
            </View>
          ) : null
        ) : error ? null : (
          <>
            {/* Tháng đăng ký */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tháng đăng ký</Text>
              {months.length === 0 ? (
                <Text style={styles.emptyText}>Kế hoạch chưa có tháng khả dụng</Text>
              ) : (
                <View style={styles.monthGrid}>
                  {months.map((m) => {
                    const sel = monthSelected.has(m.key);
                    return (
                      <TouchableOpacity
                        key={m.key}
                        style={[styles.monthChip, sel && styles.monthChipSel]}
                        onPress={() => toggleSet(setMonthSelected, m.key)}
                        disabled={busy}
                      >
                        {sel ? <MaterialIcons name="check" size={14} color="#047857" /> : null}
                        <Text style={[styles.monthText, sel && styles.monthTextSel]}>
                          T{m.thang}/{m.nam}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Tuyến đăng ký */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tuyến đăng ký</Text>
              {routes.length === 0 ? (
                <Text style={styles.emptyText}>Kế hoạch chưa có tuyến xe khả dụng</Text>
              ) : (
                routes.map((r) => {
                  const sel = routeSelected.has(r.id);
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={styles.routeRow}
                      onPress={() => toggleSet(setRouteSelected, r.id)}
                      disabled={busy}
                    >
                      <MaterialIcons
                        name={sel ? 'check-box' : 'check-box-outline-blank'}
                        size={22}
                        color={sel ? '#1E40AF' : '#9CA3AF'}
                      />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.routeName}>{r.ten}</Text>
                        {r.moTa ? <Text style={styles.routeDesc}>{r.moTa}</Text> : null}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            {/* Thông tin liên hệ & nhận thẻ */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Thông tin liên hệ & nhận thẻ</Text>
              <View style={{ flexDirection: 'row' }}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.label}>Điện thoại liên hệ</Text>
                  <TextInput
                    style={styles.input}
                    value={form.dienThoai}
                    onChangeText={(t) => setForm((f) => ({ ...f, dienThoai: t }))}
                    placeholder="Nhập số điện thoại"
                    keyboardType="phone-pad"
                    editable={!busy}
                  />
                  <Text style={[styles.label, { marginTop: 10 }]}>Nơi nộp đơn và nhận thẻ</Text>
                  <TextInput
                    style={styles.input}
                    value={form.diaChi}
                    onChangeText={(t) => setForm((f) => ({ ...f, diaChi: t }))}
                    placeholder="VD: Phòng CTSV — nhà A1"
                    editable={!busy}
                  />
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.label}>Ảnh cá nhân</Text>
                  <TouchableOpacity style={styles.avatarBox} onPress={pickAvatar} disabled={busy}>
                    {avatarPreview ? (
                      <Image source={{ uri: avatarPreview }} style={styles.avatar} resizeMode="cover" />
                    ) : (
                      <Text style={styles.avatarEmpty}>Chưa có ảnh</Text>
                    )}
                    <View style={styles.avatarBtn}>
                      {uploading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <MaterialIcons name="file-upload" size={16} color="#FFFFFF" />
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Thanh lưu */}
            <View style={styles.saveBar}>
              <Text style={styles.changeText}>
                {saving
                  ? saving
                  : hasChanges
                  ? `Tháng +${diff.monthsToAdd.length}/-${diff.monthsToDel.length} · Tuyến +${diff.routesToAdd.length}/-${diff.routesToDel.length}`
                  : isRegistered
                  ? 'Chưa có thay đổi'
                  : 'Chọn tháng, tuyến và nhập thông tin để đăng ký'}
              </Text>
              <TouchableOpacity
                style={[styles.saveBtn, (!hasChanges || busy) && styles.btnDisabled]}
                onPress={handleSave}
                disabled={!hasChanges || busy}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="save" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.saveBtnText}>{isRegistered ? 'Cập nhật' : 'Đăng ký'}</Text>
              </TouchableOpacity>
            </View>
            {isRegistered ? (
              <TouchableOpacity
                style={styles.payLink}
                onPress={() => navigation.navigate('OnlinePayment' as never)}
              >
                <MaterialIcons name="credit-card" size={16} color="#1E40AF" />
                <Text style={styles.payLinkText}>Thanh toán phí dịch vụ</Text>
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal visible={showPicker} transparent animationType="fade" onRequestClose={() => setShowPicker(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowPicker(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Chọn kế hoạch xe bus</Text>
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
  registeredRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: { color: '#047857', fontSize: 12, fontWeight: '600', marginLeft: 4 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  smallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  btnDanger: { backgroundColor: '#DC2626' },
  btnDisabled: { opacity: 0.5 },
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
  emptyBox: { backgroundColor: '#FFFFFF', padding: 24, alignItems: 'center', borderRadius: 10 },
  emptyText: { marginTop: 4, color: '#9CA3AF', fontSize: 13, fontStyle: 'italic', textAlign: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', marginBottom: 10 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  monthChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '30%',
    marginHorizontal: '1.5%',
    marginBottom: 8,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  monthChipSel: { borderColor: '#10B981', backgroundColor: '#ECFDF5' },
  monthText: { fontSize: 13, color: '#6B7280', fontWeight: '600', marginLeft: 2 },
  monthTextSel: { color: '#047857' },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  routeName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  routeDesc: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#F9FAFB',
  },
  avatarBox: {
    width: 96,
    height: 128,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: { width: '100%', height: '100%' },
  avatarEmpty: { fontSize: 12, color: '#9CA3AF', textAlign: 'center' },
  avatarBtn: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: '#1E40AF',
    borderRadius: 14,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBar: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  changeText: { flex: 1, fontSize: 12, color: '#4B5563', marginRight: 8 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 6, fontSize: 14 },
  payLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginTop: 12, padding: 8 },
  payLinkText: { color: '#1E40AF', fontWeight: '600', marginLeft: 6, fontSize: 13 },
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

export default BusRegistrationScreen;
