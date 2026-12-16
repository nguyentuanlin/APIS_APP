/**
 * Dịch vụ sinh viên > Kiểm tra thông tin cá nhân (người học xác nhận thông tin) — tương ứng trang
 * web /congsinhvien/dicvusinhvien/nguoihocxacnhanthanhtoan.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import studentInfoConfirmationService, {
  KeHoachXN,
  LookupXN,
  ThongTinXN,
} from '../../services/sinhVien/studentInfoConfirmationService';
import { errorText } from '../../services/sinhVien/financeMhClient';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

type PickerKind = 'keHoach' | 'loai' | 'hanhDong' | null;
type RowFilter = 'all' | 'pending' | 'done';

const StudentInfoConfirmationScreen = () => {
  useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [keHoachList, setKeHoachList] = useState<KeHoachXN[]>([]);
  const [keHoachId, setKeHoachId] = useState('');
  const [loadingKH, setLoadingKH] = useState(true);
  const [errorKH, setErrorKH] = useState<string | null>(null);

  const [rows, setRows] = useState<ThongTinXN[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rowFilter, setRowFilter] = useState<RowFilter>('all');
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

  const loadThongTin = useCallback(async (id: string) => {
    if (!id) {
      setRows([]);
      setSelected(new Set());
      return;
    }
    setLoading(true);
    setSelected(new Set());
    try {
      const data = await studentInfoConfirmationService.getThongTin(id);
      setRows(Array.isArray(data) ? data : []);
      setLoadError(null);
    } catch (e) {
      setRows([]);
      setLoadError(errorText(e, 'Không tải được thông tin xác nhận.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadKeHoach = useCallback(
    async (preferredId?: string) => {
      setErrorKH(null);
      try {
        const list = await studentInfoConfirmationService.getKeHoach();
        setKeHoachList(list);
        const targetId =
          (preferredId && list.some((k) => k.id === preferredId) ? preferredId : '') ||
          list[0]?.id ||
          '';
        setKeHoachId(targetId);
        if (targetId) {
          await loadThongTin(targetId);
        } else {
          setRows([]);
        }
      } catch (e) {
        setKeHoachList([]);
        setRows([]);
        setErrorKH(errorText(e, 'Không tải được danh sách kế hoạch xác nhận.'));
      }
    },
    [loadThongTin],
  );

  useEffect(() => {
    (async () => {
      setLoadingKH(true);
      await loadKeHoach();
      setLoadingKH(false);
    })();
  }, [loadKeHoach]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadKeHoach(keHoachId);
    setRefreshing(false);
  };

  const activeKH = keHoachList.find((k) => k.id === keHoachId) ?? null;

  const stats = useMemo(() => {
    let done = 0;
    rows.forEach((r) => {
      if (r.nhXacNhan && r.nhXacNhan.trim() !== '') done += 1;
    });
    return { total: rows.length, done, pending: rows.length - done };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (rowFilter === 'all') return rows;
    return rows.filter((r) => {
      const isDone = !!(r.nhXacNhan && r.nhXacNhan.trim() !== '');
      return rowFilter === 'done' ? isDone : !isDone;
    });
  }, [rows, rowFilter]);

  const allVisibleChecked =
    filteredRows.length > 0 && filteredRows.every((r) => selected.has(r.id));

  const toggleAllVisible = () => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (allVisibleChecked) {
        filteredRows.forEach((r) => next.delete(r.id));
      } else {
        filteredRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  const toggleOne = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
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
      Alert.alert('Thông báo', 'Vui lòng chọn ít nhất 1 mục để xác nhận');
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
    Alert.alert(
      'Xác nhận thông tin',
      `Gửi xác nhận "${hd?.ten ?? ''}" cho ${selected.size} thông tin đã chọn?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            setSaving(true);
            try {
              const r = await studentInfoConfirmationService.save({
                keHoachId,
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
                await loadThongTin(keHoachId);
              }
              Alert.alert(r.success ? 'Thành công' : 'Thông báo', lines.join('\n'));
            } catch (e) {
              Alert.alert('Lỗi', errorText(e, 'Xác nhận không thành công. Vui lòng thử lại.'));
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const pickerTitle =
    picker === 'keHoach'
      ? 'Chọn kế hoạch xác nhận'
      : picker === 'loai'
        ? 'Chọn loại xác nhận'
        : 'Chọn hành động xác nhận';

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
    if (kind === 'keHoach') {
      if (id !== keHoachId) {
        setKeHoachId(id);
        setRowFilter('all');
        void loadThongTin(id);
      }
    } else if (kind === 'loai') {
      void onPickLoai(id);
    } else if (kind === 'hanhDong') {
      setHanhDongId(id);
    }
  };

  const showStickyBar = !loadingKH && !loading && !errorKH && !loadError && rows.length > 0;
  const progressPct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header Gradient tràn full đỉnh StatusBar đồng bộ toàn app */}
      <LinearGradient
        colors={['#3B82F6', '#1E40AF', '#1E3A8A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.headerGradient, { paddingTop: Math.max(insets.top + 8, 44) }]}
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerIconBtn}
            activeOpacity={0.75}
          >
            <MaterialIcons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Kiểm tra thông tin cá nhân
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {loadingKH || loading
                ? 'Đang tải dữ liệu...'
                : stats.total > 0
                  ? `Đã xác nhận ${stats.done}/${stats.total} mục (${progressPct}%)`
                  : 'Xác nhận thông tin sinh viên'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onRefresh}
            style={styles.headerIconBtn}
            disabled={loadingKH || loading || refreshing}
            activeOpacity={0.75}
          >
            <MaterialIcons name="refresh" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Pill chọn Kế hoạch xác nhận ngay trong Header */}
        {keHoachList.length > 0 && (
          <TouchableOpacity
            style={styles.planSelectorPill}
            onPress={() => setPicker('keHoach')}
            activeOpacity={0.82}
          >
            <MaterialIcons name="fact-check" size={16} color="#DBEAFE" />
            <Text style={styles.planSelectorText} numberOfLines={1}>
              {activeKH?.ten || 'Chọn kế hoạch xác nhận'}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={19} color="#DBEAFE" />
          </TouchableOpacity>
        )}
      </LinearGradient>

      {/* Bộ lọc chip khi đã có dữ liệu */}
      {!loadingKH && !loading && rows.length > 0 && (
        <View style={styles.filterBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBarContent}
          >
            {(
              [
                { key: 'all', label: 'Tất cả', count: stats.total },
                { key: 'pending', label: 'Chưa xác nhận', count: stats.pending },
                { key: 'done', label: 'Đã xác nhận', count: stats.done },
              ] as { key: RowFilter; label: string; count: number }[]
            ).map((tab) => {
              const active = rowFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.filterChip,
                    active &&
                      (tab.key === 'done'
                        ? styles.filterChipDoneActive
                        : tab.key === 'pending'
                          ? styles.filterChipPendingActive
                          : styles.filterChipActive),
                  ]}
                  onPress={() => setRowFilter(tab.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {tab.label}
                  </Text>
                  <View
                    style={[styles.filterCountBadge, active && styles.filterCountBadgeActive]}
                  >
                    <Text
                      style={[styles.filterCountText, active && styles.filterCountTextActive]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Nội dung cuộn */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: showStickyBar ? 104 : Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />
        }
      >
        {loadingKH ? (
          <View style={styles.skeletonWrap}>
            <View style={styles.skeletonPlan} />
            <View style={styles.skeletonItem} />
            <View style={styles.skeletonItem} />
            <View style={styles.skeletonItem} />
          </View>
        ) : errorKH ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF2F2' }]}>
              <MaterialIcons name="cloud-off" size={32} color="#DC2626" />
            </View>
            <Text style={styles.emptyTitle}>Không tải được kế hoạch</Text>
            <Text style={styles.emptySubtitle}>{errorKH}</Text>
            <TouchableOpacity style={styles.emptyPrimaryBtn} onPress={onRefresh}>
              <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : keHoachList.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="fact-check" size={34} color="#2563EB" />
            </View>
            <Text style={styles.emptyTitle}>Chưa có kế hoạch xác nhận thông tin</Text>
            <Text style={styles.emptySubtitle}>
              Hiện nhà trường chưa mở đợt kiểm tra, xác nhận thông tin cá nhân nào cho bạn.
            </Text>
          </View>
        ) : (
          <>
            {/* Thẻ thông tin kế hoạch + thanh tiến độ xác nhận */}
            {activeKH && (
              <View style={styles.planCard}>
                <View style={styles.planTopRow}>
                  <View style={styles.planIconBox}>
                    <MaterialIcons name="assignment-turned-in" size={20} color="#1E40AF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planTitle}>{activeKH.ten}</Text>
                    {(!!activeKH.tuNgay || !!activeKH.denNgay) && (
                      <View style={styles.planMetaRow}>
                        <MaterialIcons name="schedule" size={14} color="#64748B" />
                        <Text style={styles.planMetaText}>
                          {activeKH.tuNgay || '--'} – {activeKH.denNgay || '--'}
                        </Text>
                      </View>
                    )}
                    {!!activeKH.moTa && (
                      <Text style={styles.planDesc}>{activeKH.moTa}</Text>
                    )}
                  </View>
                </View>

                {stats.total > 0 && (
                  <View style={styles.progressWrap}>
                    <View style={styles.progressLabelRow}>
                      <Text style={styles.progressLabel}>Tiến độ xác nhận</Text>
                      <Text style={styles.progressValue}>
                        {stats.done}/{stats.total} mục ({progressPct}%)
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${progressPct}%`,
                            backgroundColor: progressPct === 100 ? '#10B981' : '#2563EB',
                          },
                        ]}
                      />
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Danh sách thông tin cần kiểm tra */}
            {loading ? (
              <View style={styles.skeletonWrap}>
                <View style={styles.skeletonItem} />
                <View style={styles.skeletonItem} />
                <View style={styles.skeletonItem} />
              </View>
            ) : loadError ? (
              <View style={styles.emptyCard}>
                <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF2F2' }]}>
                  <MaterialIcons name="error-outline" size={32} color="#DC2626" />
                </View>
                <Text style={styles.emptyTitle}>Không tải được danh sách thông tin</Text>
                <Text style={styles.emptySubtitle}>{loadError}</Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => void loadThongTin(keHoachId)}
                >
                  <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
                  <Text style={styles.emptyPrimaryBtnText}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            ) : filteredRows.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <MaterialIcons
                    name={rowFilter === 'pending' ? 'check-circle-outline' : 'inbox'}
                    size={34}
                    color={rowFilter === 'pending' ? '#10B981' : '#64748B'}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {rowFilter === 'pending'
                    ? 'Bạn đã xác nhận tất cả mục!'
                    : rowFilter === 'done'
                      ? 'Chưa có mục nào được xác nhận'
                      : 'Kế hoạch chưa có thông tin cần xác nhận'}
                </Text>
                {rowFilter !== 'all' && (
                  <TouchableOpacity
                    style={styles.emptyPrimaryBtn}
                    onPress={() => setRowFilter('all')}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>Xem tất cả</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <View style={styles.sectionDot} />
                    <Text style={styles.sectionTitle}>
                      Chi tiết thông tin ({filteredRows.length})
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.selectAllPill}
                    onPress={toggleAllVisible}
                    activeOpacity={0.75}
                  >
                    <MaterialIcons
                      name={allVisibleChecked ? 'check-box' : 'check-box-outline-blank'}
                      size={18}
                      color={allVisibleChecked ? '#1E40AF' : '#64748B'}
                    />
                    <Text
                      style={[
                        styles.selectAllText,
                        allVisibleChecked && { color: '#1E40AF', fontWeight: '700' },
                      ]}
                    >
                      {allVisibleChecked ? 'Bỏ chọn' : 'Chọn tất cả'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {filteredRows.map((r, idx) => {
                  const on = selected.has(r.id);
                  const isConfirmed = !!(r.nhXacNhan && r.nhXacNhan.trim() !== '');
                  const hasSchoolReply = !!(r.ndXacNhan && r.ndXacNhan.trim() !== '');

                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[
                        styles.infoCard,
                        on && styles.infoCardSelected,
                        isConfirmed && !on && styles.infoCardDone,
                      ]}
                      onPress={() => toggleOne(r.id)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.infoCardTop}>
                        <MaterialIcons
                          name={on ? 'check-box' : 'check-box-outline-blank'}
                          size={22}
                          color={on ? '#2563EB' : '#94A3B8'}
                          style={{ marginTop: 1 }}
                        />
                        <View style={{ flex: 1 }}>
                          <View style={styles.infoTitleRow}>
                            <Text style={styles.infoIndex}>{idx + 1}.</Text>
                            <Text style={styles.infoLabelTitle}>{r.tenHienThi}</Text>
                          </View>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            isConfirmed ? styles.statusBadgeOk : styles.statusBadgePending,
                          ]}
                        >
                          <MaterialIcons
                            name={isConfirmed ? 'check-circle' : 'schedule'}
                            size={12}
                            color={isConfirmed ? '#059669' : '#D97706'}
                          />
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: isConfirmed ? '#047857' : '#B45309' },
                            ]}
                          >
                            {isConfirmed ? 'Đã XN' : 'Chưa XN'}
                          </Text>
                        </View>
                      </View>

                      {/* Giá trị hồ sơ nổi bật để sinh viên đối chiếu */}
                      <View style={styles.valueBox}>
                        <Text style={styles.valueBoxLabel}>Giá trị trên hệ thống</Text>
                        <Text style={styles.valueBoxText}>{r.giaTriNguon || '— (Trống)'}</Text>
                      </View>

                      {/* Trạng thái xác nhận & phản hồi */}
                      <View style={styles.feedbackList}>
                        <View style={styles.feedbackRow}>
                          <MaterialIcons
                            name="person"
                            size={14}
                            color={isConfirmed ? '#059669' : '#94A3B8'}
                            style={{ marginTop: 1 }}
                          />
                          <Text style={styles.feedbackText}>
                            <Text style={styles.feedbackRole}>Cá nhân: </Text>
                            <Text
                              style={[
                                styles.feedbackVal,
                                isConfirmed && { color: '#047857', fontWeight: '700' },
                              ]}
                            >
                              {r.nhXacNhan || 'Chưa xác nhận'}
                            </Text>
                            {r.nhGhiChu ? ` — ${r.nhGhiChu}` : ''}
                          </Text>
                        </View>

                        <View style={styles.feedbackRow}>
                          <MaterialIcons
                            name="account-balance"
                            size={14}
                            color={hasSchoolReply ? '#1E40AF' : '#94A3B8'}
                            style={{ marginTop: 1 }}
                          />
                          <Text style={styles.feedbackText}>
                            <Text style={styles.feedbackRole}>Nhà trường: </Text>
                            <Text
                              style={[
                                styles.feedbackVal,
                                hasSchoolReply && { color: '#1E40AF', fontWeight: '700' },
                              ]}
                            >
                              {r.ndXacNhan || 'Chưa phản hồi'}
                            </Text>
                            {r.ndGhiChu ? ` — ${r.ndGhiChu}` : ''}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Thanh hành động cố định dưới đáy */}
      {showStickyBar && (
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 10, 16) },
          ]}
        >
          <TouchableOpacity
            style={styles.footerSelectBtn}
            onPress={toggleAllVisible}
            activeOpacity={0.75}
          >
            <MaterialIcons
              name={allVisibleChecked ? 'check-box' : 'check-box-outline-blank'}
              size={20}
              color={allVisibleChecked ? '#1E40AF' : '#64748B'}
            />
            <View>
              <Text style={styles.footerSelectTitle}>
                {selected.size > 0 ? `Đã chọn ${selected.size}` : 'Chọn tất cả'}
              </Text>
              <Text style={styles.footerSelectSub}>/{stats.total} mục</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.confirmBtnWrap, selected.size === 0 && styles.btnDisabled]}
            onPress={() => void openModal()}
            disabled={selected.size === 0}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.confirmBtnGradient}
            >
              <MaterialIcons name="check-circle" size={19} color="#FFFFFF" />
              <Text style={styles.confirmBtnText}>
                Xác nhận{selected.size > 0 ? ` (${selected.size})` : ''}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Bottom Sheet Thực hiện xác nhận */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => !saving && setModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={styles.sheetBackdrop}
            onPress={() => !saving && setModalOpen(false)}
          />
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: Math.max(insets.bottom + 14, 22) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Thực hiện xác nhận</Text>
                <Text style={styles.sheetSubtitle}>
                  Đang áp dụng cho{' '}
                  <Text style={{ fontWeight: '800', color: '#1E40AF' }}>{selected.size}</Text> thông
                  tin đã chọn
                </Text>
              </View>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => !saving && setModalOpen(false)}
              >
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 420 }}
            >
              <Text style={styles.fieldLabel}>Loại xác nhận</Text>
              <TouchableOpacity
                style={[styles.dropdownField, (loadingLookup || saving) && styles.btnDisabled]}
                onPress={() => setPicker('loai')}
                disabled={loadingLookup || saving}
              >
                <Text
                  style={[
                    styles.dropdownFieldText,
                    !loaiId && { color: '#94A3B8' },
                  ]}
                  numberOfLines={1}
                >
                  {loaiList.find((l) => l.id === loaiId)?.ten || 'Chọn loại xác nhận'}
                </Text>
                {loadingLookup ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : (
                  <MaterialIcons name="keyboard-arrow-down" size={22} color="#64748B" />
                )}
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Hành động xác nhận</Text>
              <TouchableOpacity
                style={[
                  styles.dropdownField,
                  (loadingLookup || saving || !loaiId) && styles.btnDisabled,
                ]}
                onPress={() => setPicker('hanhDong')}
                disabled={loadingLookup || saving || !loaiId}
              >
                <Text
                  style={[
                    styles.dropdownFieldText,
                    !hanhDongId && { color: '#94A3B8' },
                  ]}
                  numberOfLines={1}
                >
                  {hanhDongList.find((h) => h.id === hanhDongId)?.ten ||
                    'Chọn hành động xác nhận'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={22} color="#64748B" />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Ghi chú (không bắt buộc)</Text>
              <TextInput
                style={styles.textArea}
                multiline
                placeholder="Nhập nội dung cần chỉnh sửa hoặc ghi chú..."
                placeholderTextColor="#94A3B8"
                value={ghiChu}
                onChangeText={setGhiChu}
                editable={!saving}
              />

              <TouchableOpacity
                style={[
                  styles.submitBtnWrap,
                  (saving || loadingLookup) && styles.btnDisabled,
                ]}
                onPress={onSave}
                disabled={saving || loadingLookup}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={['#2563EB', '#1E40AF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.confirmBtnGradient}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <MaterialIcons name="send" size={18} color="#FFFFFF" />
                      <Text style={styles.confirmBtnText}>Gửi xác nhận</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Picker overlay cho Loại / Hành động nằm trên Bottom Sheet */}
          {picker && picker !== 'keHoach' && (
            <PickerOverlay
              title={pickerTitle}
              data={pickerData}
              value={pickerValue}
              onPick={onPick}
              onClose={() => setPicker(null)}
            />
          )}
        </KeyboardAvoidingView>
      </Modal>

      {/* Bottom Sheet Chọn Kế Hoạch */}
      <Modal
        visible={picker === 'keHoach'}
        transparent
        animationType="slide"
        onRequestClose={() => setPicker(null)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setPicker(null)} />
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: Math.max(insets.bottom + 14, 22) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Chọn kế hoạch xác nhận</Text>
              <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setPicker(null)}>
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={keHoachList}
              keyExtractor={(it) => it.id}
              style={{ maxHeight: 380 }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSel = item.id === keHoachId;
                return (
                  <TouchableOpacity
                    style={[styles.optionRow, isSel && styles.optionRowActive]}
                    onPress={() => onPick(item.id)}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.optionTitle, isSel && styles.optionTitleActive]}>
                        {item.ten}
                      </Text>
                      {(item.tuNgay || item.denNgay) && (
                        <Text style={styles.optionMeta}>
                          {item.tuNgay || '--'} – {item.denNgay || '--'}
                        </Text>
                      )}
                    </View>
                    {isSel && <MaterialIcons name="check-circle" size={20} color="#1E40AF" />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const PickerOverlay = ({
  title,
  data,
  value,
  onPick,
  onClose,
}: {
  title: string;
  data: LookupXN[];
  value: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) => (
  <View style={styles.popupBackdrop}>
    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
    <View style={styles.popupSheet}>
      <View style={styles.popupHeader}>
        <Text style={styles.popupTitle}>{title}</Text>
        <TouchableOpacity style={styles.sheetCloseBtn} onPress={onClose}>
          <MaterialIcons name="close" size={18} color="#475569" />
        </TouchableOpacity>
      </View>
      <FlatList
        data={data}
        keyExtractor={(it) => it.id}
        style={{ maxHeight: 320 }}
        renderItem={({ item }) => {
          const isSel = item.id === value;
          return (
            <TouchableOpacity
              style={[styles.optionRow, isSel && styles.optionRowActive]}
              onPress={() => onPick(item.id)}
            >
              <Text style={[styles.optionTitle, isSel && styles.optionTitleActive]}>
                {item.ten}
              </Text>
              {isSel && <MaterialIcons name="check-circle" size={19} color="#1E40AF" />}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.popupEmpty}>Không có dữ liệu lựa chọn</Text>
        }
      />
    </View>
  </View>
);

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  headerGradient: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.2 },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2, fontWeight: '500' },
  planSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  planSelectorText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  // Filter Bar
  filterBar: { paddingTop: 12, paddingBottom: 4 },
  filterBarContent: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingLeft: 13,
    paddingRight: 9,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#1E40AF', borderColor: '#1E40AF' },
  filterChipPendingActive: { backgroundColor: '#D97706', borderColor: '#D97706' },
  filterChipDoneActive: { backgroundColor: '#059669', borderColor: '#059669' },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  filterCountBadge: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountBadgeActive: { backgroundColor: 'rgba(255,255,255,0.22)' },
  filterCountText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  filterCountTextActive: { color: '#FFFFFF' },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12 },

  // Plan Card
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  planTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  planIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', lineHeight: 21 },
  planMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  planMetaText: { fontSize: 12.5, color: '#64748B', fontWeight: '500' },
  planDesc: { fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 18 },
  progressWrap: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  progressValue: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionDot: { width: 4, height: 22, borderRadius: 2, backgroundColor: '#1E40AF' },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  selectAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  selectAllText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },

  // Info item card
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  infoCardSelected: {
    borderColor: '#2563EB',
    backgroundColor: '#FAFCFF',
  },
  infoCardDone: {
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  infoCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  infoTitleRow: { flexDirection: 'row', gap: 4, paddingRight: 6 },
  infoIndex: { fontSize: 14.5, fontWeight: '800', color: '#64748B' },
  infoLabelTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 20 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeOk: { backgroundColor: '#ECFDF5' },
  statusBadgePending: { backgroundColor: '#FFFBEB' },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  valueBox: {
    marginTop: 10,
    marginLeft: 31,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  valueBoxLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  valueBoxText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1E3A8A',
    marginTop: 2,
    lineHeight: 20,
  },
  feedbackList: {
    marginTop: 9,
    marginLeft: 31,
    gap: 5,
  },
  feedbackRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  feedbackText: { flex: 1, fontSize: 12.5, color: '#475569', lineHeight: 17 },
  feedbackRole: { fontWeight: '600', color: '#64748B' },
  feedbackVal: { color: '#334155' },

  // Sticky Footer
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 8,
  },
  footerSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  footerSelectTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  footerSelectSub: { fontSize: 11, color: '#64748B' },
  confirmBtnWrap: { flex: 1, borderRadius: 14, overflow: 'hidden' },
  confirmBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
  },
  confirmBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  submitBtnWrap: { borderRadius: 14, overflow: 'hidden', marginTop: 16 },
  btnDisabled: { opacity: 0.45 },

  // Skeleton & Empty
  skeletonWrap: { gap: 12 },
  skeletonPlan: { height: 120, borderRadius: 18, backgroundColor: '#E2E8F0' },
  skeletonItem: { height: 116, borderRadius: 16, backgroundColor: '#E2E8F0' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 34,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIconCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  emptySubtitle: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E40AF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 16,
  },
  emptyPrimaryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  // Bottom Sheets & Picker Popup
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetBackdrop: { flex: 1, width: '100%' },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 17.5, fontWeight: '800', color: '#0F172A' },
  sheetSubtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 12,
    marginBottom: 6,
  },
  dropdownField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  dropdownFieldText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0F172A' },
  textArea: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 88,
    textAlignVertical: 'top',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  optionRowActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  optionTitle: { flex: 1, fontSize: 14.5, fontWeight: '600', color: '#0F172A' },
  optionTitleActive: { color: '#1E40AF', fontWeight: '700' },
  optionMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },

  popupBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  popupSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    maxHeight: '72%',
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  popupTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  popupEmpty: { textAlign: 'center', color: '#64748B', paddingVertical: 20, fontSize: 13.5 },
}));

export default StudentInfoConfirmationScreen;
