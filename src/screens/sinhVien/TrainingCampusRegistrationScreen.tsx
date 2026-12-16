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
  Image,
  StatusBar,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import trainingCampusService, {
  Campus,
  CampusPlan,
  CampusStudent,
} from '../../services/sinhVien/trainingCampusService';
import { scheduleService } from '../../services/sinhVien/scheduleService';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

/** Đăng ký cơ sở đào tạo (/congsinhvien/dangkyhoc/dangkycosodaotao). */
const TrainingCampusRegistrationScreen = () => {
  useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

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
  const [planPickerOpen, setPlanPickerOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const plan = plans.find((p) => p.id === planId);
  /** Cơ sở đang ghi nhận: cờ ở dòng kế hoạch, dự phòng cờ ở dòng cơ sở (như web) */
  const registeredId = plan?.coSoDaChonId || campuses.find((c) => c.daChon)?.id || '';

  const loadCampuses = useCallback(async (kh: CampusPlan | undefined) => {
    setCampuses([]);
    setCampusError(null);
    setBrokenImages({});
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
        const [stRaw, fallbackSt, ps] = await Promise.all([
          trainingCampusService.getStudent().catch(() => null),
          scheduleService.getStudentInfo().catch(() => null),
          trainingCampusService.getPlans(),
        ]);

        // Gộp fallback từ scheduleService nếu API hồ sơ tổng quan thiếu trường
        const mergedStudent: CampusStudent | null =
          stRaw && (stRaw.hoTen || stRaw.maSo)
            ? {
                hoTen:
                  stRaw.hoTen ||
                  (fallbackSt ? `${fallbackSt.QLSV_NGUOIHOC_HODEM} ${fallbackSt.QLSV_NGUOIHOC_TEN}`.trim() : ''),
                maSo: stRaw.maSo || fallbackSt?.QLSV_NGUOIHOC_MASO || '',
                lop: stRaw.lop || fallbackSt?.DAOTAO_LOPQUANLY_TEN || '',
                khoa: stRaw.khoa || fallbackSt?.DAOTAO_KHOAQUANLY_TEN || '',
                chuongTrinh: stRaw.chuongTrinh || fallbackSt?.DAOTAO_CHUONGTRINH_TEN || '',
                khoaHoc: stRaw.khoaHoc || fallbackSt?.DAOTAO_KHOADAOTAO_TEN || '',
              }
            : fallbackSt
              ? {
                  hoTen: `${fallbackSt.QLSV_NGUOIHOC_HODEM} ${fallbackSt.QLSV_NGUOIHOC_TEN}`.trim(),
                  maSo: fallbackSt.QLSV_NGUOIHOC_MASO || '',
                  lop: fallbackSt.DAOTAO_LOPQUANLY_TEN || '',
                  khoa: fallbackSt.DAOTAO_KHOAQUANLY_TEN || '',
                  chuongTrinh: fallbackSt.DAOTAO_CHUONGTRINH_TEN || '',
                  khoaHoc: fallbackSt.DAOTAO_KHOADAOTAO_TEN || '',
                }
              : null;

        setStudent(mergedStudent);
        setPlans(ps);
        const kh = ps.find((p) => p.id === keepPlanId) || ps.find((p) => p.conHan) || ps[0];
        setPlanId(kh?.id || '');
        await loadCampuses(kh);
      } catch (e) {
        setPlans([]);
        setError(e instanceof Error ? e.message : 'Không tải được kế hoạch đăng ký');
      }
    },
    [loadCampuses],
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
    setPlanPickerOpen(false);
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
      ],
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
  const showStickyActions = !loading && !error && !!plan && campuses.length > 0;

  const avatarInitial = (() => {
    const words = (student?.hoTen || '').trim().split(/\s+/).filter(Boolean);
    const last = words[words.length - 1] || 'S';
    return last.charAt(0).toUpperCase();
  })();

  const renderStudentCard = () => {
    if (!student || (!student.hoTen && !student.maSo)) return null;
    const tags = [
      student.lop && { icon: 'groups', label: student.lop },
      student.khoaHoc && { icon: 'timeline', label: student.khoaHoc },
      student.khoa && { icon: 'account-balance', label: student.khoa },
    ].filter(Boolean) as { icon: string; label: string }[];

    return (
      <View style={styles.studentCard}>
        <View style={styles.studentTopRow}>
          <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.studentAvatar}>
            <Text style={styles.studentAvatarText}>{avatarInitial}</Text>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.studentName} numberOfLines={1}>
              {student.hoTen || 'Sinh viên'}
            </Text>
            {!!student.maSo && <Text style={styles.studentCode}>MSV: {student.maSo}</Text>}
            {!!student.chuongTrinh && (
              <Text style={styles.studentProgram} numberOfLines={2}>
                {student.chuongTrinh}
              </Text>
            )}
          </View>
        </View>

        {tags.length > 0 && (
          <View style={styles.studentTagsRow}>
            {tags.map((t) => (
              <View key={t.label} style={styles.studentTag}>
                <MaterialIcons name={t.icon as any} size={13} color="#1E40AF" />
                <Text style={styles.studentTagText} numberOfLines={1}>
                  {t.label}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderCampusCard = (c: Campus) => {
    const active = selectedId === c.id;
    const isRegistered = registeredId === c.id;
    const showImg = !!c.anh && !brokenImages[c.id];

    return (
      <TouchableOpacity
        key={c.id}
        style={[
          styles.campusCard,
          active && styles.campusCardActive,
          isRegistered && !active && styles.campusCardRegistered,
          !canEdit && styles.campusCardLocked,
        ]}
        onPress={() => setSelectedId(c.id)}
        disabled={!canEdit}
        activeOpacity={0.82}
      >
        {/* Ảnh cơ sở hoặc dải nhấn nhẹ */}
        {showImg ? (
          <View style={styles.campusImgWrap}>
            <Image
              source={{ uri: c.anh }}
              style={styles.campusImg}
              resizeMode="cover"
              onError={() => setBrokenImages((prev) => ({ ...prev, [c.id]: true }))}
            />
            {isRegistered && (
              <View style={styles.imgRegisteredBadge}>
                <MaterialIcons name="check-circle" size={14} color="#FFFFFF" />
                <Text style={styles.imgRegisteredText}>Đã đăng ký</Text>
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.campusBody}>
          <View style={styles.campusTopRow}>
            <View
              style={[
                styles.radioOuter,
                active && styles.radioOuterActive,
                !canEdit && styles.radioOuterDisabled,
              ]}
            >
              {active && <View style={styles.radioInner} />}
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.campusNameRow}>
                <Text style={styles.campusName}>{c.ten}</Text>
                {!!c.ma && (
                  <View style={styles.campusCodePill}>
                    <Text style={styles.campusCodeText}>{c.ma}</Text>
                  </View>
                )}
              </View>
              {!showImg && isRegistered && (
                <View style={styles.inlineRegisteredPill}>
                  <MaterialIcons name="verified" size={13} color="#059669" />
                  <Text style={styles.inlineRegisteredText}>Cơ sở đã đăng ký</Text>
                </View>
              )}
            </View>
          </View>

          {/* Chi tiết cơ sở */}
          <View style={styles.campusMetaList}>
            {!!c.diaChi && (
              <View style={styles.campusMetaRow}>
                <MaterialIcons name="location-on" size={15} color="#64748B" style={{ marginTop: 1 }} />
                <Text style={styles.campusMetaText}>{c.diaChi}</Text>
              </View>
            )}
            {!!c.chiTieu && (
              <View style={styles.campusMetaRow}>
                <MaterialIcons name="groups" size={15} color="#64748B" style={{ marginTop: 1 }} />
                <Text style={styles.campusMetaText}>Chỉ tiêu: {c.chiTieu}</Text>
              </View>
            )}
            {!!c.moTa && (
              <View style={styles.campusMetaRow}>
                <MaterialIcons name="info-outline" size={15} color="#64748B" style={{ marginTop: 1 }} />
                <Text style={styles.campusMetaText}>{c.moTa}</Text>
              </View>
            )}
            {isRegistered && !!c.ngayXacNhan && (
              <View style={styles.campusMetaRow}>
                <MaterialIcons name="event-available" size={15} color="#059669" style={{ marginTop: 1 }} />
                <Text style={[styles.campusMetaText, { color: '#059669', fontWeight: '600' }]}>
                  Xác nhận lúc: {c.ngayXacNhan}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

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
              Đăng ký cơ sở đào tạo
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {loading
                ? 'Đang tải dữ liệu...'
                : plan
                  ? plan.conHan
                    ? 'Đợt đăng ký đang mở'
                    : 'Đợt đăng ký đã kết thúc'
                  : 'Cổng sinh viên'}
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

        {/* Pill chọn kế hoạch ngay trong header nếu có >= 2 kế hoạch */}
        {plans.length >= 2 && (
          <TouchableOpacity
            style={styles.planSelectorPill}
            onPress={() => setPlanPickerOpen(true)}
            activeOpacity={0.82}
          >
            <MaterialIcons name="event-note" size={16} color="#DBEAFE" />
            <Text style={styles.planSelectorText} numberOfLines={1}>
              {plan?.ten || 'Chọn kế hoạch đăng ký'}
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
          { paddingBottom: showStickyActions ? 110 : Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />
        }
      >
        {loading ? (
          <View style={styles.skeletonWrap}>
            <View style={styles.skeletonStudent} />
            <View style={styles.skeletonPlan} />
            <View style={styles.skeletonCampus} />
            <View style={styles.skeletonCampus} />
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
          <>
            {renderStudentCard()}
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="location-city" size={34} color="#2563EB" />
              </View>
              <Text style={styles.emptyTitle}>Chưa có kế hoạch đăng ký</Text>
              <Text style={styles.emptySubtitle}>
                Hiện nhà trường chưa mở đợt đăng ký cơ sở đào tạo cho bạn. Khi có đợt mới, kế hoạch sẽ hiển thị tại đây.
              </Text>
            </View>
          </>
        ) : (
          <>
            {renderStudentCard()}

            {/* Thẻ trạng thái kế hoạch đăng ký */}
            {plan && (
              <View style={styles.planCard}>
                <View style={styles.planHeaderRow}>
                  <View style={styles.planIconBox}>
                    <MaterialIcons name="assignment" size={20} color="#1E40AF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planTitle}>{plan.ten}</Text>
                    <View
                      style={[
                        styles.planStatusPill,
                        plan.conHan ? styles.pillOpen : styles.pillClosed,
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: plan.conHan ? '#10B981' : '#EF4444' },
                        ]}
                      />
                      <Text
                        style={[
                          styles.planStatusText,
                          { color: plan.conHan ? '#047857' : '#B91C1C' },
                        ]}
                      >
                        {plan.conHan ? 'Đang mở đăng ký' : 'Đã hết hạn đăng ký'}
                      </Text>
                    </View>
                  </View>
                </View>

                {(!!plan.tuNgay || !!plan.denNgay || !!plan.doiTuong) && (
                  <View style={styles.planInfoList}>
                    {(!!plan.tuNgay || !!plan.denNgay) && (
                      <View style={styles.planInfoRow}>
                        <MaterialIcons name="schedule" size={15} color="#64748B" />
                        <Text style={styles.planInfoText}>
                          Thời gian: {plan.tuNgay || '--'} – {plan.denNgay || '--'}
                        </Text>
                      </View>
                    )}
                    {!!plan.doiTuong && (
                      <View style={styles.planInfoRow}>
                        <MaterialIcons name="people-outline" size={15} color="#64748B" />
                        <Text style={styles.planInfoText}>Đối tượng: {plan.doiTuong}</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Banner kết quả hiện tại */}
                <View
                  style={[
                    styles.statusBanner,
                    registeredId ? styles.statusBannerOk : styles.statusBannerWarn,
                  ]}
                >
                  <MaterialIcons
                    name={registeredId ? 'check-circle' : 'info'}
                    size={19}
                    color={registeredId ? '#059669' : '#D97706'}
                  />
                  <Text
                    style={[
                      styles.statusBannerText,
                      { color: registeredId ? '#065F46' : '#92400E' },
                    ]}
                  >
                    {registeredId
                      ? `Bạn đã đăng ký: ${campusName(registeredId) || 'Cơ sở đào tạo'}`
                      : 'Bạn chưa chọn cơ sở đào tạo. Vui lòng chọn 01 cơ sở bên dưới.'}
                  </Text>
                </View>
              </View>
            )}

            {/* Danh sách cơ sở đào tạo */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <View style={styles.sectionDot} />
                <View>
                  <Text style={styles.sectionTitle}>Danh sách cơ sở đào tạo</Text>
                  <Text style={styles.sectionSubtitle}>
                    {plan?.conHan
                      ? 'Chọn 01 cơ sở bạn muốn theo học'
                      : 'Kế hoạch đã đóng — chỉ xem thông tin'}
                  </Text>
                </View>
              </View>
              {campuses.length > 0 && (
                <View style={styles.sectionCountBadge}>
                  <Text style={styles.sectionCountText}>{campuses.length} cơ sở</Text>
                </View>
              )}
            </View>

            {loadingCampuses ? (
              <View style={styles.skeletonWrap}>
                <View style={styles.skeletonCampus} />
                <View style={styles.skeletonCampus} />
              </View>
            ) : campusError ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="error-outline" size={34} color="#DC2626" />
                <Text style={styles.emptySubtitle}>{campusError}</Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => loadCampuses(plan)}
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
                  Kế hoạch này hiện chưa cấu hình danh sách cơ sở đào tạo.
                </Text>
              </View>
            ) : (
              campuses.map(renderCampusCard)
            )}
          </>
        )}
      </ScrollView>

      {/* Thanh hành động cố định dưới đáy */}
      {showStickyActions && (
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 10, 16) },
          ]}
        >
          {dirty && registeredId && selectedId && (
            <View style={styles.changePreviewBar}>
              <MaterialIcons name="swap-horiz" size={16} color="#1E40AF" />
              <Text style={styles.changePreviewText} numberOfLines={1}>
                Đổi sang: <Text style={{ fontWeight: '800' }}>{campusName(selectedId)}</Text>
              </Text>
            </View>
          )}

          <View style={styles.footerButtonsRow}>
            {dirty && registeredId && (
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => setSelectedId(registeredId)}
                disabled={!canEdit}
                activeOpacity={0.8}
              >
                <Text style={styles.ghostBtnText}>Hoàn tác</Text>
              </TouchableOpacity>
            )}

            {registeredId && !dirty ? (
              <TouchableOpacity
                style={[styles.dangerBtn, !canEdit && styles.btnDisabled]}
                onPress={cancel}
                disabled={!canEdit}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialIcons name="cancel" size={19} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Hủy lựa chọn</Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtnWrap, (!canEdit || !selectedId) && styles.btnDisabled]}
                onPress={submit}
                disabled={!canEdit || !selectedId}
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
                      <MaterialIcons name="check-circle" size={19} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>
                        {registeredId ? 'Xác nhận thay đổi' : 'Xác nhận đăng ký'}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Bottom Sheet chọn kế hoạch (chạm ngoài tự đóng) */}
      <Modal
        visible={planPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPlanPickerOpen(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable
            style={styles.sheetBackdrop}
            onPress={() => setPlanPickerOpen(false)}
          />
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: Math.max(insets.bottom + 14, 22) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Chọn kế hoạch đăng ký</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setPlanPickerOpen(false)}
              >
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {plans.map((p) => {
                const isSelected = p.id === planId;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.planOptionRow, isSelected && styles.planOptionRowActive]}
                    onPress={() => choosePlan(p)}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text
                        style={[
                          styles.planOptionTitle,
                          isSelected && styles.planOptionTitleActive,
                        ]}
                      >
                        {p.ten}
                      </Text>
                      {(p.tuNgay || p.denNgay) && (
                        <Text style={styles.planOptionMeta}>
                          {p.tuNgay || '--'} – {p.denNgay || '--'} ·{' '}
                          {p.conHan ? 'Đang mở' : 'Hết hạn'}
                        </Text>
                      )}
                    </View>
                    {isSelected && (
                      <MaterialIcons name="check-circle" size={20} color="#1E40AF" />
                    )}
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

  // Student card
  studentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  studentTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  studentAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentAvatarText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  studentName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  studentCode: { fontSize: 12.5, fontWeight: '600', color: '#2563EB', marginTop: 1 },
  studentProgram: { fontSize: 12.5, color: '#64748B', marginTop: 2, lineHeight: 17 },
  studentTagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  studentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: '100%',
  },
  studentTagText: { fontSize: 11.5, fontWeight: '600', color: '#1E40AF', flexShrink: 1 },

  // Plan card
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
  planHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  planIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', lineHeight: 21 },
  planStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  pillOpen: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillClosed: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  statusDot: { width: 7, height: 7, borderRadius: 3.5 },
  planStatusText: { fontSize: 11.5, fontWeight: '700' },
  planInfoList: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  planInfoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  planInfoText: { flex: 1, fontSize: 13, color: '#475569', lineHeight: 18 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 11,
    marginTop: 12,
  },
  statusBannerOk: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' },
  statusBannerWarn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' },
  statusBannerText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },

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

  // Campus card
  campusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  campusCardActive: {
    borderColor: '#2563EB',
    backgroundColor: '#FAFCFF',
  },
  campusCardRegistered: {
    borderColor: '#10B981',
  },
  campusCardLocked: {
    opacity: 0.85,
  },
  campusImgWrap: { position: 'relative' },
  campusImg: { width: '100%', height: 140, backgroundColor: '#E2E8F0' },
  imgRegisteredBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  imgRegisteredText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  campusBody: { padding: 14 },
  campusTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  radioOuterActive: { borderColor: '#2563EB' },
  radioOuterDisabled: { borderColor: '#CBD5E1', opacity: 0.6 },
  radioInner: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: '#2563EB' },
  campusNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  campusName: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  campusCodePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  campusCodeText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  inlineRegisteredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 5,
  },
  inlineRegisteredText: { fontSize: 11.5, fontWeight: '700', color: '#059669' },
  campusMetaList: { marginTop: 10, paddingLeft: 34, gap: 6 },
  campusMetaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  campusMetaText: { flex: 1, fontSize: 13, color: '#475569', lineHeight: 18 },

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
  footerButtonsRow: { flexDirection: 'row', gap: 10 },
  primaryBtnWrap: { flex: 1, borderRadius: 14, overflow: 'hidden' },
  primaryBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  dangerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 14,
  },
  ghostBtn: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { fontSize: 14.5, fontWeight: '700', color: '#334155' },
  btnDisabled: { opacity: 0.45 },

  // Skeleton & Empty
  skeletonWrap: { gap: 12 },
  skeletonStudent: { height: 96, borderRadius: 18, backgroundColor: '#E2E8F0' },
  skeletonPlan: { height: 132, borderRadius: 18, backgroundColor: '#E2E8F0' },
  skeletonCampus: { height: 118, borderRadius: 18, backgroundColor: '#E2E8F0' },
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

  // Plan Picker Bottom Sheet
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
  planOptionTitle: { fontSize: 14.5, fontWeight: '600', color: '#0F172A' },
  planOptionTitleActive: { color: '#1E40AF', fontWeight: '700' },
  planOptionMeta: { fontSize: 12, color: '#64748B', marginTop: 3 },
}));

export default TrainingCampusRegistrationScreen;
