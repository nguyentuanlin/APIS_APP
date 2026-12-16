import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import admissionConfirmService, {
  AdmissionCampus,
  AdmissionHistoryRow,
  AdmissionPlan,
} from '../../services/sinhVien/admissionConfirmService';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

/** Xác nhận cơ sở đào tạo nhập học (/congsinhvien/dangkyhoc/xacnhannhaphoc). */
const AdmissionConfirmationScreen = () => {
  useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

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
  const [planPickerOpen, setPlanPickerOpen] = useState(false);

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
      setDetailError(e instanceof Error ? e.message : 'Không tải được danh sách cơ sở đào tạo');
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
    [loadDetail],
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
    setPlanPickerOpen(false);
    if (id === planId) return;
    setPlanId(id);
    loadDetail(id);
  };

  const activePlan = plans.find((p) => p.id === planId) ?? null;
  const latestConfirm = history[0] ?? null;
  const selectedCampus = campuses.find((c) => c.id === campusId) ?? null;
  const isChangingCampus =
    !!latestConfirm && !!selectedCampus && latestConfirm.coSoDaoTao !== selectedCampus.ten;

  const submit = () => {
    if (!planId) {
      Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch nhập học.');
      return;
    }
    if (!campusId) {
      Alert.alert('Thông báo', 'Vui lòng chọn cơ sở đào tạo học tập.');
      return;
    }
    const name = selectedCampus?.ten || '';
    Alert.alert(
      isChangingCampus ? 'Cập nhật cơ sở nhập học' : 'Xác nhận nhập học',
      isChangingCampus
        ? `Đổi cơ sở nhập học từ "${latestConfirm?.coSoDaoTao}" sang "${name}"?`
        : `Xác nhận học tập tại cơ sở "${name}"?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            setSaving(true);
            const r = await admissionConfirmService.confirm(planId, campusId);
            setSaving(false);
            if (r.Success) Alert.alert('Thành công', 'Xác nhận cơ sở đào tạo nhập học thành công!');
            else Alert.alert('Không thành công', r.Message || 'Xác nhận nhập học thất bại.');
            await loadDetail(planId);
          },
        },
      ],
    );
  };

  const showStickyFooter = !loading && !error && !!activePlan && campuses.length > 0;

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
              Xác nhận cơ sở nhập học
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {loading || loadingDetail
                ? 'Đang tải dữ liệu...'
                : latestConfirm
                  ? `Hiện tại: ${latestConfirm.coSoDaoTao}`
                  : 'Chọn cơ sở đào tạo học tập'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onRefresh}
            style={styles.headerIconBtn}
            disabled={loading || refreshing}
            activeOpacity={0.75}
          >
            <MaterialIcons name="refresh" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Pill chọn Kế hoạch nhập học ngay trong header khi có từ 2 kế hoạch */}
        {plans.length >= 2 && (
          <TouchableOpacity
            style={styles.planSelectorPill}
            onPress={() => setPlanPickerOpen(true)}
            activeOpacity={0.82}
          >
            <MaterialIcons name="event-note" size={16} color="#DBEAFE" />
            <Text style={styles.planSelectorText} numberOfLines={1}>
              {activePlan?.ten || 'Chọn kế hoạch nhập học'}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={19} color="#DBEAFE" />
          </TouchableOpacity>
        )}
      </LinearGradient>

      {/* Nội dung cuộn */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: showStickyFooter ? 112 : Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />
        }
      >
        {loading ? (
          <View style={styles.skeletonWrap}>
            <View style={styles.skeletonBanner} />
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF2F2' }]}>
              <MaterialIcons name="cloud-off" size={32} color="#DC2626" />
            </View>
            <Text style={styles.emptyTitle}>Không tải được dữ liệu</Text>
            <Text style={styles.emptySubtitle}>{error}</Text>
            <TouchableOpacity style={styles.emptyPrimaryBtn} onPress={onRefresh}>
              <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : plans.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="fact-check" size={34} color="#2563EB" />
            </View>
            <Text style={styles.emptyTitle}>Chưa có kế hoạch nhập học</Text>
            <Text style={styles.emptySubtitle}>
              Hiện nhà trường chưa mở đợt xác nhận cơ sở đào tạo nhập học cho bạn. Khi có đợt mới, thông tin sẽ xuất hiện tại đây.
            </Text>
          </View>
        ) : (
          <>
            {/* Thẻ Kế hoạch & Trạng thái hiện tại */}
            {activePlan && (
              <View style={styles.planCard}>
                <View style={styles.planHeaderRow}>
                  <View style={styles.planIconBox}>
                    <MaterialIcons name="school" size={20} color="#1E40AF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planOverline}>KẾ HOẠCH NHẬP HỌC</Text>
                    <Text style={styles.planTitle}>{activePlan.ten || 'Kế hoạch nhập học'}</Text>
                  </View>
                </View>

                {!loadingDetail && (
                  <View
                    style={[
                      styles.statusBanner,
                      latestConfirm ? styles.statusBannerOk : styles.statusBannerWarn,
                    ]}
                  >
                    <MaterialIcons
                      name={latestConfirm ? 'verified' : 'info'}
                      size={20}
                      color={latestConfirm ? '#059669' : '#D97706'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.statusBannerTitle,
                          { color: latestConfirm ? '#065F46' : '#92400E' },
                        ]}
                      >
                        {latestConfirm
                          ? `Đã xác nhận: ${latestConfirm.coSoDaoTao}`
                          : 'Bạn chưa xác nhận cơ sở nhập học'}
                      </Text>
                      {latestConfirm?.thoiGianThucHien ? (
                        <Text style={styles.statusBannerSub}>
                          Cập nhật lúc {latestConfirm.thoiGianThucHien}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Chọn cơ sở đào tạo học tập */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <View style={styles.sectionDot} />
                <View>
                  <Text style={styles.sectionTitle}>Cơ sở đào tạo học tập</Text>
                  <Text style={styles.sectionSubtitle}>Chọn 01 cơ sở bạn theo học nhập học</Text>
                </View>
              </View>
              {campuses.length > 0 && (
                <View style={styles.sectionCountBadge}>
                  <Text style={styles.sectionCountText}>{campuses.length} cơ sở</Text>
                </View>
              )}
            </View>

            {loadingDetail ? (
              <View style={styles.skeletonWrap}>
                <View style={styles.skeletonOption} />
                <View style={styles.skeletonOption} />
              </View>
            ) : detailError ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="error-outline" size={32} color="#DC2626" />
                <Text style={styles.emptySubtitle}>{detailError}</Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => void loadDetail(planId)}
                >
                  <Text style={styles.emptyPrimaryBtnText}>Tải lại</Text>
                </TouchableOpacity>
              </View>
            ) : campuses.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <MaterialIcons name="domain-disabled" size={32} color="#64748B" />
                </View>
                <Text style={styles.emptyTitle}>Chưa có cơ sở đào tạo</Text>
                <Text style={styles.emptySubtitle}>
                  Kế hoạch nhập học này hiện chưa cấu hình danh sách cơ sở đào tạo để lựa chọn.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10, marginBottom: 20 }}>
                {campuses.map((c) => {
                  const active = c.id === campusId;
                  const isCurrent = !!latestConfirm && latestConfirm.coSoDaoTao === c.ten;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.campusOption,
                        active && styles.campusOptionActive,
                        isCurrent && !active && styles.campusOptionCurrent,
                      ]}
                      onPress={() => setCampusId(c.id)}
                      disabled={saving}
                      activeOpacity={0.82}
                    >
                      <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                        {active && <View style={styles.radioInner} />}
                      </View>

                      <View style={styles.campusIconBox}>
                        <MaterialIcons
                          name="location-city"
                          size={20}
                          color={active ? '#1E40AF' : '#64748B'}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.campusOptionName,
                            active && styles.campusOptionNameActive,
                          ]}
                        >
                          {c.ten || '-'}
                        </Text>
                        {isCurrent && (
                          <View style={styles.currentChip}>
                            <MaterialIcons name="check-circle" size={12} color="#059669" />
                            <Text style={styles.currentChipText}>Đang xác nhận</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Lịch sử xác nhận dạng Timeline */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <View style={[styles.sectionDot, { backgroundColor: '#10B981' }]} />
                <View>
                  <Text style={styles.sectionTitle}>Lịch sử xác nhận</Text>
                  <Text style={styles.sectionSubtitle}>Bản ghi mới nhất có hiệu lực</Text>
                </View>
              </View>
              {history.length > 0 && (
                <View style={styles.sectionCountBadge}>
                  <Text style={styles.sectionCountText}>{history.length} lần</Text>
                </View>
              )}
            </View>

            <View style={styles.historyCard}>
              {loadingDetail ? (
                <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color="#2563EB" />
                </View>
              ) : history.length === 0 ? (
                <View style={styles.historyEmpty}>
                  <MaterialIcons name="history" size={28} color="#CBD5E1" />
                  <Text style={styles.historyEmptyText}>Chưa có lịch sử xác nhận nào</Text>
                </View>
              ) : (
                history.map((h, i) => {
                  const isLatest = i === 0;
                  const isLast = i === history.length - 1;
                  return (
                    <View key={`${h.thoiGianThucHien}_${i}`} style={styles.timelineRow}>
                      {/* Cột chấm & đường nối dọc */}
                      <View style={styles.timelineTrack}>
                        <View
                          style={[
                            styles.timelineDot,
                            isLatest ? styles.timelineDotActive : styles.timelineDotPast,
                          ]}
                        >
                          {isLatest && <View style={styles.timelineDotCore} />}
                        </View>
                        {!isLast && <View style={styles.timelineLine} />}
                      </View>

                      {/* Nội dung mốc */}
                      <View style={[styles.timelineBody, !isLast && styles.timelineBodySpaced]}>
                        <View style={styles.timelineTopRow}>
                          <Text
                            style={[
                              styles.timelineTitle,
                              !isLatest && { color: '#475569', fontWeight: '600' },
                            ]}
                          >
                            {h.coSoDaoTao || '-'}
                          </Text>
                          {isLatest && (
                            <View style={styles.latestBadge}>
                              <Text style={styles.latestBadgeText}>Hiệu lực</Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.timelineMetaRow}>
                          <MaterialIcons name="schedule" size={13} color="#94A3B8" />
                          <Text style={styles.timelineMeta}>{h.thoiGianThucHien || '-'}</Text>
                        </View>
                        {!!h.nguoiThucHien && (
                          <View style={styles.timelineMetaRow}>
                            <MaterialIcons name="person-outline" size={13} color="#94A3B8" />
                            <Text style={styles.timelineMeta}>{h.nguoiThucHien}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Thanh xác nhận cố định dưới đáy */}
      {showStickyFooter && (
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 10, 16) },
          ]}
        >
          {isChangingCampus && selectedCampus && (
            <View style={styles.changePreviewBar}>
              <MaterialIcons name="swap-horiz" size={16} color="#1E40AF" />
              <Text style={styles.changePreviewText} numberOfLines={1}>
                Chuyển sang: <Text style={{ fontWeight: '800' }}>{selectedCampus.ten}</Text>
              </Text>
            </View>
          )}
          <TouchableOpacity
            style={[
              styles.primaryBtnWrap,
              (!campusId || saving || loadingDetail) && styles.btnDisabled,
            ]}
            onPress={submit}
            disabled={!campusId || saving || loadingDetail}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#2563EB', '#1E40AF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtnGradient}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialIcons name="how-to-reg" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {isChangingCampus ? 'Cập nhật cơ sở nhập học' : 'Xác nhận nhập học'}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Bottom Sheet Chọn Kế hoạch nhập học (chạm ngoài tự đóng) */}
      <Modal
        visible={planPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPlanPickerOpen(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setPlanPickerOpen(false)} />
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: Math.max(insets.bottom + 14, 22) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Chọn kế hoạch nhập học</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setPlanPickerOpen(false)}
              >
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {plans.map((p) => {
                const isSel = p.id === planId;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.planOptionRow, isSel && styles.planOptionRowActive]}
                    onPress={() => choosePlan(p.id)}
                  >
                    <Text style={[styles.planOptionTitle, isSel && styles.planOptionTitleActive]}>
                      {p.ten || '-'}
                    </Text>
                    {isSel && <MaterialIcons name="check-circle" size={20} color="#1E40AF" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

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

  scroll: { flex: 1 },
  scrollContent: { padding: 16 },

  // Plan & Current Status Card
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  planHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  planIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planOverline: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  planTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', marginTop: 2, lineHeight: 21 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    padding: 12,
    marginTop: 12,
  },
  statusBannerOk: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' },
  statusBannerWarn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' },
  statusBannerTitle: { fontSize: 13.5, fontWeight: '700', lineHeight: 19 },
  statusBannerSub: { fontSize: 12, color: '#047857', marginTop: 2 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  sectionDot: { width: 4, height: 28, borderRadius: 2, backgroundColor: '#1E40AF' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sectionSubtitle: { fontSize: 12, color: '#64748B', marginTop: 1 },
  sectionCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  sectionCountText: { fontSize: 12, fontWeight: '700', color: '#475569' },

  // Campus Option Card
  campusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  campusOptionActive: {
    borderColor: '#2563EB',
    backgroundColor: '#FAFCFF',
  },
  campusOptionCurrent: {
    borderColor: '#10B981',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: '#2563EB' },
  radioInner: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: '#2563EB' },
  campusIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  campusOptionName: { fontSize: 15, fontWeight: '700', color: '#0F172A', lineHeight: 20 },
  campusOptionNameActive: { color: '#1E3A8A' },
  currentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 7,
    marginTop: 5,
  },
  currentChipText: { fontSize: 11, fontWeight: '700', color: '#059669' },

  // Timeline History Card
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyEmpty: { paddingVertical: 20, alignItems: 'center', gap: 6 },
  historyEmptyText: { fontSize: 13, color: '#94A3B8', fontWeight: '500' },
  timelineRow: { flexDirection: 'row', alignItems: 'stretch' },
  timelineTrack: { width: 24, alignItems: 'center', marginRight: 10 },
  timelineDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  timelineDotActive: { backgroundColor: '#D1FAE5' },
  timelineDotPast: { backgroundColor: '#E2E8F0', width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  timelineDotCore: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#059669' },
  timelineLine: { flex: 1, width: 2, backgroundColor: '#E2E8F0', marginVertical: 4 },
  timelineBody: { flex: 1 },
  timelineBodySpaced: {
    paddingBottom: 14,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  timelineTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  timelineTitle: { flex: 1, fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  latestBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  latestBadgeText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  timelineMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  timelineMeta: { fontSize: 12.5, color: '#64748B' },

  // Sticky Footer
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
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
  changePreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 8,
  },
  changePreviewText: { flex: 1, fontSize: 12.5, color: '#1E40AF' },
  primaryBtnWrap: { borderRadius: 14, overflow: 'hidden' },
  primaryBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  btnDisabled: { opacity: 0.45 },

  // Skeleton & Empty
  skeletonWrap: { gap: 12 },
  skeletonBanner: { height: 116, borderRadius: 18, backgroundColor: '#E2E8F0' },
  skeletonCard: { height: 92, borderRadius: 18, backgroundColor: '#E2E8F0' },
  skeletonOption: { height: 68, borderRadius: 16, backgroundColor: '#E2E8F0' },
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

  // Bottom Sheet Plan Picker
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
    maxHeight: '80%',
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 17.5, fontWeight: '800', color: '#0F172A' },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  planOptionRowActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  planOptionTitle: { flex: 1, fontSize: 14.5, fontWeight: '600', color: '#0F172A', paddingRight: 10 },
  planOptionTitleActive: { color: '#1E40AF', fontWeight: '700' },
}));

export default AdmissionConfirmationScreen;
