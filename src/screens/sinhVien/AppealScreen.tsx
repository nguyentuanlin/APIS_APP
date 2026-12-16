import React, { useState, useEffect, useMemo } from 'react';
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
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';
import appealService, {
  ThoiGianItem,
  PhucKhaoItem,
  LichSuPhucKhaoItem,
  PhucKhaoPhase,
  phaseOf,
  canRegister,
  canCancel,
} from '../../services/sinhVien/appealService';

type PhaseFilter = 'all' | 'open' | 'registered' | 'result' | 'expired';

const PHASE_META: Record<
  Exclude<PhucKhaoPhase, 'unknown'>,
  { label: string; short: string; color: string; bg: string; icon: React.ComponentProps<typeof MaterialIcons>['name'] }
> = {
  result: { label: 'Đã có kết quả', short: 'Có KQ', color: '#7C3AED', bg: '#F3E8FF', icon: 'stars' },
  registered: { label: 'Đã đăng ký', short: 'Đã ĐK', color: '#059669', bg: '#ECFDF5', icon: 'check-circle' },
  open: { label: 'Đang mở ĐK', short: 'Mở ĐK', color: '#1D4ED8', bg: '#EFF6FF', icon: 'edit-calendar' },
  upcoming: { label: 'Chưa mở ĐK', short: 'Chưa mở', color: '#B45309', bg: '#FEF3C7', icon: 'schedule' },
  expired: { label: 'Hết hạn ĐK', short: 'Hết hạn', color: '#64748B', bg: '#F1F5F9', icon: 'event-busy' },
};

const normalizeText = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const formatFee = (v: string | number | undefined): string => {
  if (v === undefined || v === null || v === '') return '';
  const n = Number(v);
  return Number.isFinite(n) ? `${n.toLocaleString('vi-VN')} đ` : String(v);
};

const formatPeriodLabel = (raw?: string): string => {
  if (!raw) return 'Chọn học kỳ';
  return raw.replace(/_/g, ' - ');
};

const AppealScreen = () => {
  const styles = useAdaptiveStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [thoiGianList, setThoiGianList] = useState<ThoiGianItem[]>([]);
  const [selectedThoiGian, setSelectedThoiGian] = useState<string | null>(null);
  const [phucKhaoList, setPhucKhaoList] = useState<PhucKhaoItem[]>([]);
  const [loadingPhucKhao, setLoadingPhucKhao] = useState(false);
  const [showPeriodSheet, setShowPeriodSheet] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all');
  const [showNotes, setShowNotes] = useState(false);

  // Detail & register/cancel modal
  const [modalItem, setModalItem] = useState<PhucKhaoItem | null>(null);
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState<LichSuPhucKhaoItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadThoiGian();
  }, []);

  const loadThoiGian = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const filteredData = await appealService.getThoiGianList();
      setThoiGianList(filteredData);

      if (filteredData.length > 0) {
        const nextId =
          selectedThoiGian && filteredData.some((x) => x.ID === selectedThoiGian)
            ? selectedThoiGian
            : filteredData[0].ID;
        setSelectedThoiGian(nextId);
        await loadPhucKhao(nextId);
      } else {
        setPhucKhaoList([]);
      }
    } catch (error: any) {
      console.error('Error loading thoi gian:', error);
      setLoadError(error?.message || 'Không tải được danh sách thời gian phúc khảo.');
    } finally {
      setLoading(false);
    }
  };

  const loadPhucKhao = async (thoiGianId: string | null) => {
    try {
      setLoadingPhucKhao(true);
      setLoadError('');
      const data = await appealService.getPhucKhaoList(thoiGianId);
      setPhucKhaoList(data);
    } catch (error: any) {
      console.error('Error loading phuc khao:', error);
      setPhucKhaoList([]);
      setLoadError(error?.message || 'Không tải được danh sách học phần phúc khảo.');
    } finally {
      setLoadingPhucKhao(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (selectedThoiGian) await loadPhucKhao(selectedThoiGian);
    else await loadThoiGian();
    setRefreshing(false);
  };

  const handleThoiGianChange = (value: string) => {
    setShowPeriodSheet(false);
    if (value === selectedThoiGian) return;
    setSelectedThoiGian(value);
    setSearchQuery('');
    setPhaseFilter('all');
    void loadPhucKhao(value);
  };

  const openModal = async (item: PhucKhaoItem) => {
    setModalItem(item);
    setReason('');
    setHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const data = await appealService.getLichSu(item.ID, selectedThoiGian ?? '');
      setHistory(data);
    } catch (error) {
      setHistoryError(
        error instanceof Error && error.message
          ? error.message
          : 'Không tải được lịch sử đăng ký phúc khảo.',
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeModal = () => {
    if (saving) return;
    setModalItem(null);
  };

  const submit = (action: 'register' | 'cancel') => {
    if (!modalItem) return;
    const item = modalItem;
    const isCancel = action === 'cancel';
    Alert.alert(
      isCancel ? 'Hủy đăng ký phúc khảo' : 'Xác nhận đăng ký phúc khảo',
      isCancel
        ? `Bạn có chắc chắn hủy đăng ký phúc khảo môn "${item.DAOTAO_HOCPHAN_TEN}"?`
        : `Đăng ký phúc khảo môn "${item.DAOTAO_HOCPHAN_TEN}"${
            formatFee(item.PHIPHUCKHAO) ? ` (Phí: ${formatFee(item.PHIPHUCKHAO)})` : ''
          }?`,
      [
        { text: 'Đóng', style: 'cancel' },
        {
          text: isCancel ? 'Hủy đăng ký' : 'Đăng ký',
          style: isCancel ? 'destructive' : 'default',
          onPress: async () => {
            setSaving(true);
            const periodId = selectedThoiGian ?? '';
            const r = isCancel
              ? await appealService.huyDangKy(item.ID, reason.trim(), periodId)
              : await appealService.dangKy(item.ID, reason.trim(), periodId);
            setSaving(false);
            if (!r.success) {
              Alert.alert('Thông báo', r.message);
              return;
            }
            Alert.alert('Thành công', r.message);
            setModalItem(null);
            void loadPhucKhao(periodId);
          },
        },
      ],
    );
  };

  // Thống kê nhanh theo trạng thái
  const counts = useMemo(() => {
    let open = 0;
    let registered = 0;
    let result = 0;
    let expired = 0;
    for (const item of phucKhaoList) {
      const p = phaseOf(item);
      if (p === 'open' || p === 'upcoming') open++;
      else if (p === 'registered') registered++;
      else if (p === 'result') result++;
      else if (p === 'expired') expired++;
    }
    return { all: phucKhaoList.length, open, registered, result, expired };
  }, [phucKhaoList]);

  const filteredList = useMemo(() => {
    const q = normalizeText(searchQuery);
    return phucKhaoList.filter((item) => {
      const p = phaseOf(item);
      if (phaseFilter === 'open' && p !== 'open' && p !== 'upcoming') return false;
      if (phaseFilter === 'registered' && p !== 'registered') return false;
      if (phaseFilter === 'result' && p !== 'result') return false;
      if (phaseFilter === 'expired' && p !== 'expired') return false;
      if (q) {
        const hay = normalizeText(
          `${item.DAOTAO_HOCPHAN_MA ?? ''} ${item.DAOTAO_HOCPHAN_TEN ?? ''} ${item.PHONGTHI_TEN ?? ''} ${item.SOBAODANH ?? ''}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [phucKhaoList, searchQuery, phaseFilter]);

  const selectedPeriodLabel = useMemo(() => {
    const found = thoiGianList.find((x) => x.ID === selectedThoiGian);
    return formatPeriodLabel(found?.THOIGIAN);
  }, [thoiGianList, selectedThoiGian]);

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Đăng ký phúc khảo" subtitle="Đang tải dữ liệu..." />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1E40AF" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Đăng ký phúc khảo"
        subtitle={counts.all > 0 ? `${counts.all} học phần · ${counts.registered + counts.result} đã ĐK` : undefined}
        rightIcon="refresh"
        onRightPress={() => void onRefresh()}
        rightDisabled={refreshing}
      >
        {/* Period Picker Pill inside Header */}
        <TouchableOpacity
          style={styles.headerPeriodBtn}
          onPress={() => setShowPeriodSheet(true)}
          activeOpacity={0.8}
          disabled={thoiGianList.length === 0}
        >
          <MaterialIcons name="calendar-month" size={16} color="#DBEAFE" />
          <Text style={styles.headerPeriodText} numberOfLines={1}>
            {thoiGianList.length === 0 ? 'Chưa có học kỳ' : selectedPeriodLabel}
          </Text>
          <MaterialIcons name="keyboard-arrow-down" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </StudentHeader>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        {!!loadError && (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity onPress={() => void onRefresh()} style={styles.retryChip}>
              <Text style={styles.retryChipText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 3 Compact KPI Tiles */}
        <View style={styles.kpiRow}>
          <TouchableOpacity
            style={[styles.kpiTile, styles.kpiBlue, phaseFilter === 'open' && styles.kpiBlueSelected]}
            onPress={() => setPhaseFilter((f) => (f === 'open' ? 'all' : 'open'))}
            activeOpacity={0.75}
          >
            <Text style={styles.kpiLabel}>Có thể ĐK</Text>
            <Text style={[styles.kpiVal, { color: '#1D4ED8' }]}>{counts.open}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.kpiTile,
              styles.kpiGreen,
              phaseFilter === 'registered' && styles.kpiGreenSelected,
            ]}
            onPress={() => setPhaseFilter((f) => (f === 'registered' ? 'all' : 'registered'))}
            activeOpacity={0.75}
          >
            <Text style={styles.kpiLabel}>Đã đăng ký</Text>
            <Text style={[styles.kpiVal, { color: '#059669' }]}>{counts.registered}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.kpiTile,
              styles.kpiPurple,
              phaseFilter === 'result' && styles.kpiPurpleSelected,
            ]}
            onPress={() => setPhaseFilter((f) => (f === 'result' ? 'all' : 'result'))}
            activeOpacity={0.75}
          >
            <Text style={styles.kpiLabel}>Có kết quả</Text>
            <Text style={[styles.kpiVal, { color: '#7C3AED' }]}>{counts.result}</Text>
          </TouchableOpacity>
        </View>

        {/* Search & Filter Chips */}
        {phucKhaoList.length > 0 && !loadingPhucKhao && (
          <View style={styles.controlsArea}>
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={19} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tìm tên, mã học phần, phòng thi..."
                placeholderTextColor="#94A3B8"
                returnKeyType="search"
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <MaterialIcons name="close" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              {(
                [
                  { key: 'all', label: `Tất cả (${counts.all})` },
                  { key: 'open', label: `Đang mở (${counts.open})` },
                  { key: 'registered', label: `Đã ĐK (${counts.registered})` },
                  { key: 'result', label: `Có KQ (${counts.result})` },
                  { key: 'expired', label: `Hết hạn (${counts.expired})` },
                ] as { key: PhaseFilter; label: string }[]
              ).map((c) => {
                const active = phaseFilter === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setPhaseFilter(c.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* List Section */}
        <View style={styles.section}>
          {loadingPhucKhao ? (
            <View style={styles.loadingInline}>
              <ActivityIndicator size="small" color="#2563EB" />
              <Text style={styles.loadingInlineText}>Đang tải danh sách môn thi...</Text>
            </View>
          ) : filteredList.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialIcons
                name={searchQuery || phaseFilter !== 'all' ? 'search-off' : 'inbox'}
                size={46}
                color="#94A3B8"
              />
              <Text style={styles.emptyText}>
                {searchQuery || phaseFilter !== 'all'
                  ? 'Không tìm thấy học phần phù hợp'
                  : 'Chưa có học phần phúc khảo trong học kỳ này'}
              </Text>
              <Text style={styles.emptySubtext}>
                {searchQuery || phaseFilter !== 'all'
                  ? 'Thử đổi từ khóa hoặc xóa bộ lọc đang chọn'
                  : 'Bạn có thể chạm vào thanh học kỳ phía trên để chuyển sang kỳ khác'}
              </Text>
              {(searchQuery !== '' || phaseFilter !== 'all') && (
                <TouchableOpacity
                  style={styles.resetBtn}
                  onPress={() => {
                    setSearchQuery('');
                    setPhaseFilter('all');
                  }}
                >
                  <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filteredList.map((item) => {
              const phase = phaseOf(item);
              const meta = phase === 'unknown' ? null : PHASE_META[phase];
              const regOk = canRegister(item);
              const cancelOk = canCancel(item);
              const hasNewScore =
                item.KETQUAPHUCKHAO !== undefined &&
                item.KETQUAPHUCKHAO !== null &&
                String(item.KETQUAPHUCKHAO).trim() !== '';
              const feeStr = formatFee(item.PHIPHUCKHAO);

              return (
                <TouchableOpacity
                  key={item.ID}
                  style={[
                    styles.appealCard,
                    phase === 'open' && styles.appealCardOpen,
                    phase === 'registered' && styles.appealCardReg,
                    phase === 'result' && styles.appealCardResult,
                  ]}
                  onPress={() => void openModal(item)}
                  activeOpacity={0.78}
                >
                  {/* Top Row: Score box + Title + Status Pill */}
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.scoreBox,
                        hasNewScore
                          ? styles.scoreBoxResult
                          : phase === 'registered'
                            ? styles.scoreBoxReg
                            : styles.scoreBoxDefault,
                      ]}
                    >
                      <Text style={styles.scoreBoxLabel}>
                        {hasNewScore ? 'Sau PK' : 'Điểm'}
                      </Text>
                      <Text
                        style={[
                          styles.scoreBoxVal,
                          hasNewScore && { color: '#7C3AED' },
                        ]}
                      >
                        {hasNewScore
                          ? String(item.KETQUAPHUCKHAO)
                          : item.DIEM !== undefined && item.DIEM !== null && String(item.DIEM) !== ''
                            ? String(item.DIEM)
                            : '--'}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle} numberOfLines={2}>
                        {item.DAOTAO_HOCPHAN_TEN}
                      </Text>
                      <View style={styles.cardMetaRow}>
                        <Text style={styles.cardCode}>{item.DAOTAO_HOCPHAN_MA}</Text>
                        {!!item.DIEM_THANHPHANDIEM_TEN && (
                          <>
                            <Text style={styles.dot}>·</Text>
                            <Text style={styles.cardMeta} numberOfLines={1}>
                              {item.DIEM_THANHPHANDIEM_TEN}
                            </Text>
                          </>
                        )}
                      </View>
                      {meta && (
                        <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                          <MaterialIcons name={meta.icon} size={12} color={meta.color} />
                          <Text style={[styles.statusBadgeText, { color: meta.color }]}>
                            {meta.label}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Compact Info Strip */}
                  <View style={styles.infoGrid}>
                    {!!item.NGAYTHI && (
                      <View style={styles.infoChip}>
                        <MaterialIcons name="event" size={13} color="#64748B" />
                        <Text style={styles.infoChipText}>
                          {item.NGAYTHI}
                          {item.CATHI_TEN ? ` (${item.CATHI_TEN})` : ''}
                        </Text>
                      </View>
                    )}
                    {(!!item.PHONGTHI_TEN || !!item.SOBAODANH) && (
                      <View style={styles.infoChip}>
                        <MaterialIcons name="room" size={13} color="#64748B" />
                        <Text style={styles.infoChipText}>
                          {[item.PHONGTHI_TEN, item.SOBAODANH ? `SBD ${item.SOBAODANH}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                    )}
                    {!!item.NGAYHETHANDANGKYPHUCKHAO && (
                      <View
                        style={[
                          styles.infoChip,
                          phase === 'open' && styles.infoChipDeadline,
                        ]}
                      >
                        <MaterialIcons
                          name="schedule"
                          size={13}
                          color={phase === 'open' ? '#B45309' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.infoChipText,
                            phase === 'open' && { color: '#B45309', fontWeight: '700' },
                          ]}
                        >
                          Hạn ĐK: {item.NGAYHETHANDANGKYPHUCKHAO}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Result / Fee Strip when registered or has fee */}
                  {(!!item.NGAYDANGKYPHUCKHAO || !!feeStr || hasNewScore) && (
                    <View style={styles.extraStrip}>
                      {hasNewScore && (
                        <Text style={styles.extraText}>
                          Ban đầu: <Text style={styles.extraBold}>{String(item.DIEM ?? '—')}</Text> → Sau PK:{' '}
                          <Text style={[styles.extraBold, { color: '#7C3AED' }]}>
                            {String(item.KETQUAPHUCKHAO)}
                          </Text>
                        </Text>
                      )}
                      {!!feeStr && (
                        <Text style={styles.extraText}>
                          Phí: <Text style={styles.extraBold}>{feeStr}</Text>
                          {item.TINHTRANGNOPPHI ? ` · ${item.TINHTRANGNOPPHI}` : ''}
                        </Text>
                      )}
                      {!!item.TINHTRANG_TEN && (
                        <Text style={styles.extraText}>
                          Duyệt: <Text style={styles.extraBold}>{item.TINHTRANG_TEN}</Text>
                        </Text>
                      )}
                    </View>
                  )}

                  {/* Footer CTA */}
                  <View style={styles.cardFooter}>
                    <Text style={styles.cardFooterHint}>
                      {item.HINHTHUCTHI_TEN || 'Chạm để xem chi tiết & lịch sử'}
                    </Text>
                    <View
                      style={[
                        styles.ctaPill,
                        regOk
                          ? styles.ctaPrimary
                          : cancelOk
                            ? styles.ctaGreen
                            : styles.ctaGhost,
                      ]}
                    >
                      <MaterialIcons
                        name={regOk ? 'edit' : cancelOk ? 'manage-history' : 'visibility'}
                        size={14}
                        color={regOk || cancelOk ? '#FFFFFF' : '#1D4ED8'}
                      />
                      <Text
                        style={[
                          styles.ctaText,
                          !(regOk || cancelOk) && { color: '#1D4ED8' },
                        ]}
                      >
                        {item.NGAYDANGKYPHUCKHAO
                          ? cancelOk
                            ? 'Xem / Hủy ĐK'
                            : 'Xem kết quả'
                          : regOk
                            ? 'Đăng ký'
                            : 'Chi tiết'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Collapsible Notes Card */}
        <View style={styles.notesCard}>
          <TouchableOpacity
            style={styles.notesHeader}
            onPress={() => setShowNotes((v) => !v)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialIcons name="info-outline" size={18} color="#1D4ED8" />
              <Text style={styles.notesTitle}>Lưu ý khi đăng ký phúc khảo</Text>
            </View>
            <MaterialIcons
              name={showNotes ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={20}
              color="#64748B"
            />
          </TouchableOpacity>
          {showNotes && (
            <View style={styles.notesBody}>
              {[
                'Kiểm tra kỹ điểm số, phòng thi và số báo danh trước khi gửi yêu cầu phúc khảo.',
                'Chỉ có thể hủy đăng ký phúc khảo khi chưa nộp lệ phí.',
                'Theo dõi kết quả duyệt và điểm sau phúc khảo trực tiếp trên từng học phần.',
              ].map((txt, idx) => (
                <View key={idx} style={styles.noteItem}>
                  <MaterialIcons name="check-circle" size={15} color="#10B981" />
                  <Text style={styles.noteItemText}>{txt}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Period Picker Bottom Sheet */}
      <Modal
        visible={showPeriodSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPeriodSheet(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={{ flex: 1, width: '100%' }}
            onPress={() => setShowPeriodSheet(false)}
          />
          <View style={styles.periodSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Chọn học kỳ phúc khảo</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowPeriodSheet(false)}
              >
                <MaterialIcons name="close" size={19} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {thoiGianList.map((item) => {
                const active = item.ID === selectedThoiGian;
                return (
                  <TouchableOpacity
                    key={item.ID}
                    style={[styles.periodOption, active && styles.periodOptionActive]}
                    onPress={() => handleThoiGianChange(item.ID)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.periodOptionText, active && styles.periodOptionTextActive]}>
                      {formatPeriodLabel(item.THOIGIAN)}
                    </Text>
                    {active && <MaterialIcons name="check-circle" size={20} color="#1D4ED8" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Detail / Register / Cancel Bottom Sheet */}
      <Modal
        visible={modalItem !== null}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalOverlay}>
            <Pressable style={{ flex: 1, width: '100%' }} onPress={closeModal} />
            <View style={styles.modalCard}>
              <View style={styles.sheetHandle} />
              {modalItem && (() => {
                const regOk = canRegister(modalItem);
                const cancelOk = canCancel(modalItem);
                const viewOnly = !regOk && !cancelOk;
                const phase = phaseOf(modalItem);
                const meta = phase === 'unknown' ? null : PHASE_META[phase];

                return (
                  <>
                    <View style={styles.modalHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.modalBadgesRow}>
                          <View style={styles.codePill}>
                            <Text style={styles.codePillText}>{modalItem.DAOTAO_HOCPHAN_MA}</Text>
                          </View>
                          {meta && (
                            <View style={[styles.statusBadge, { backgroundColor: meta.bg, marginTop: 0 }]}>
                              <Text style={[styles.statusBadgeText, { color: meta.color }]}>
                                {meta.label}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.modalTitle} numberOfLines={2}>
                          {modalItem.DAOTAO_HOCPHAN_TEN}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.closeBtn}
                        onPress={closeModal}
                        disabled={saving}
                      >
                        <MaterialIcons name="close" size={19} color="#475569" />
                      </TouchableOpacity>
                    </View>

                    <ScrollView
                      style={styles.modalBody}
                      contentContainerStyle={{ paddingBottom: 16 }}
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={false}
                    >
                      {/* 3 Quick Highlight Boxes */}
                      <View style={styles.modalKpiRow}>
                        <View style={styles.modalKpiBox}>
                          <Text style={styles.modalKpiLabel}>Điểm thi</Text>
                          <Text style={styles.modalKpiVal}>
                            {modalItem.DIEM !== undefined && modalItem.DIEM !== null && String(modalItem.DIEM) !== ''
                              ? String(modalItem.DIEM)
                              : '—'}
                          </Text>
                        </View>
                        <View style={styles.modalKpiBox}>
                          <Text style={styles.modalKpiLabel}>Sau phúc khảo</Text>
                          <Text style={[styles.modalKpiVal, { color: '#7C3AED' }]}>
                            {modalItem.KETQUAPHUCKHAO !== undefined &&
                            modalItem.KETQUAPHUCKHAO !== null &&
                            String(modalItem.KETQUAPHUCKHAO).trim() !== ''
                              ? String(modalItem.KETQUAPHUCKHAO)
                              : '—'}
                          </Text>
                        </View>
                        <View style={styles.modalKpiBox}>
                          <Text style={styles.modalKpiLabel}>Lệ phí</Text>
                          <Text style={[styles.modalKpiVal, { fontSize: 13.5, color: '#EA580C' }]}>
                            {formatFee(modalItem.PHIPHUCKHAO) || '—'}
                          </Text>
                        </View>
                      </View>

                      {/* Detailed rows */}
                      <View style={styles.detailCard}>
                        {[
                          ['Loại điểm', modalItem.DIEM_THANHPHANDIEM_TEN],
                          ['Hình thức thi', modalItem.HINHTHUCTHI_TEN],
                          ['Ngày / Ca thi', [modalItem.NGAYTHI, modalItem.CATHI_TEN].filter(Boolean).join(' · ')],
                          ['Phòng / SBD', [modalItem.PHONGTHI_TEN, modalItem.SOBAODANH ? `SBD ${modalItem.SOBAODANH}` : ''].filter(Boolean).join(' · ')],
                          ['Mở đăng ký', modalItem.NGAYXACNHANHOANTHANHDIEMTHI],
                          ['Hết hạn đăng ký', modalItem.NGAYHETHANDANGKYPHUCKHAO],
                          ['Hết hạn nộp phí', modalItem.NGAYHETHANNOPPHIPHUCKHAO],
                          ['Ngày đã đăng ký', modalItem.NGAYDANGKYPHUCKHAO],
                          ['Tình trạng phí', modalItem.TINHTRANGNOPPHI],
                          ['Kết quả duyệt', modalItem.TINHTRANG_TEN],
                        ]
                          .filter(([, v]) => Boolean(v))
                          .map(([label, value], idx, arr) => (
                            <View
                              key={label}
                              style={[
                                styles.detailListRow,
                                idx === arr.length - 1 && { borderBottomWidth: 0 },
                              ]}
                            >
                              <Text style={styles.detailLabel}>{label}</Text>
                              <Text style={styles.detailValue}>{value}</Text>
                            </View>
                          ))}
                      </View>

                      {/* Reason input */}
                      {!viewOnly && (
                        <View style={styles.reasonWrap}>
                          <Text style={styles.reasonLabel}>Lý do (không bắt buộc)</Text>
                          <TextInput
                            style={styles.reasonInput}
                            value={reason}
                            onChangeText={setReason}
                            placeholder="Nhập lý do đăng ký hoặc hủy phúc khảo…"
                            placeholderTextColor="#94A3B8"
                            multiline
                            editable={!saving}
                          />
                        </View>
                      )}

                      {/* History timeline */}
                      <Text style={styles.historySectionTitle}>Lịch sử đăng ký phúc khảo</Text>
                      {historyLoading ? (
                        <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 14 }} />
                      ) : historyError ? (
                        <Text style={styles.historyError}>{historyError}</Text>
                      ) : history.length === 0 ? (
                        <View style={styles.historyEmpty}>
                          <Text style={styles.historyEmptyText}>Chưa có lịch sử đăng ký</Text>
                        </View>
                      ) : (
                        history.map((h, i) => {
                          const isCancelRow = /huy|hủy/i.test(h.HANHDONG ?? '');
                          return (
                            <View key={i} style={styles.historyRow}>
                              <View
                                style={[
                                  styles.historyDot,
                                  { backgroundColor: isCancelRow ? '#DC2626' : '#059669' },
                                ]}
                              />
                              <View style={{ flex: 1 }}>
                                <View style={styles.historyTopRow}>
                                  <Text
                                    style={[
                                      styles.historyAction,
                                      { color: isCancelRow ? '#DC2626' : '#059669' },
                                    ]}
                                  >
                                    {h.HANHDONG}
                                  </Text>
                                  <Text style={styles.historyDate}>{h.NGAYTHUCHIEN_DD_MM_YYYY}</Text>
                                </View>
                                <Text style={styles.historyMeta}>
                                  {[
                                    h.DIEM_THANHPHANDIEM_TEN,
                                    h.HINHTHUCTHI_TEN,
                                    h.NGAYTHI,
                                    h.CATHI_TEN,
                                    h.PHONGTHI_TEN,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </Text>
                              </View>
                            </View>
                          );
                        })
                      )}
                    </ScrollView>

                    {/* Footer actions */}
                    <View style={styles.modalFooter}>
                      {viewOnly ? (
                        <View style={styles.viewOnlyBanner}>
                          <MaterialIcons name="lock-outline" size={16} color="#64748B" />
                          <Text style={styles.viewOnlyText}>
                            {meta
                              ? `${meta.label} — chỉ xem, không thể đăng ký hoặc hủy`
                              : 'Không thể đăng ký hoặc hủy trong trạng thái hiện tại'}
                          </Text>
                        </View>
                      ) : (
                        <>
                          {cancelOk && (
                            <TouchableOpacity
                              style={[styles.modalBtn, styles.modalBtnDanger]}
                              onPress={() => submit('cancel')}
                              disabled={saving}
                            >
                              <MaterialIcons name="cancel" size={18} color="#FFFFFF" />
                              <Text style={styles.modalBtnText}>Hủy đăng ký</Text>
                            </TouchableOpacity>
                          )}
                          {regOk && (
                            <TouchableOpacity
                              style={[styles.modalBtn, styles.modalBtnPrimary]}
                              onPress={() => submit('register')}
                              disabled={saving}
                            >
                              {saving ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                              ) : (
                                <>
                                  <MaterialIcons name="send" size={18} color="#FFFFFF" />
                                  <Text style={styles.modalBtnText}>Đăng ký phúc khảo</Text>
                                </>
                              )}
                            </TouchableOpacity>
                          )}
                        </>
                      )}
                    </View>
                  </>
                );
              })()}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, color: '#64748B' },
  content: { flex: 1 },

  // Header period button
  headerPeriodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    gap: 8,
  },
  headerPeriodText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Error box
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 8,
  },
  errorText: { flex: 1, fontSize: 13, color: '#991B1B' },
  retryChip: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  retryChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  // KPI row
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    marginTop: 12,
    marginBottom: 10,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiBlue: { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' },
  kpiGreen: { backgroundColor: '#ECFDF5', borderColor: '#D1FAE5' },
  kpiPurple: { backgroundColor: '#F5F3FF', borderColor: '#EDE9FE' },
  kpiBlueSelected: { borderColor: '#2563EB', borderWidth: 1.5 },
  kpiGreenSelected: { borderColor: '#059669', borderWidth: 1.5 },
  kpiPurpleSelected: { borderColor: '#7C3AED', borderWidth: 1.5 },
  kpiLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  kpiVal: { fontSize: 20, fontWeight: '800', marginTop: 2 },

  // Controls
  controlsArea: {
    paddingHorizontal: 14,
    gap: 8,
    marginBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A', paddingVertical: 0 },
  filterChipsRow: { flexDirection: 'row', gap: 6 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#1E3A8A' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  // List
  section: { paddingHorizontal: 14 },
  loadingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  loadingInlineText: { fontSize: 13.5, color: '#64748B' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 28,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyText: { fontSize: 15, fontWeight: '700', color: '#334155', textAlign: 'center', marginTop: 4 },
  emptySubtext: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  resetBtn: {
    marginTop: 8,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  // Appeal Card
  appealCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#94A3B8',
  },
  appealCardOpen: { borderLeftColor: '#2563EB' },
  appealCardReg: { borderLeftColor: '#10B981' },
  appealCardResult: { borderLeftColor: '#7C3AED' },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  scoreBox: {
    width: 54,
    height: 54,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  scoreBoxDefault: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
  scoreBoxReg: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  scoreBoxResult: { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' },
  scoreBoxLabel: { fontSize: 9.5, fontWeight: '700', color: '#64748B' },
  scoreBoxVal: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 20 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 3 },
  cardCode: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  dot: { fontSize: 12, color: '#CBD5E1' },
  cardMeta: { fontSize: 12, color: '#64748B', flexShrink: 1 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    marginTop: 6,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  infoChipDeadline: { backgroundColor: '#FEF3C7' },
  infoChipText: { fontSize: 11.5, color: '#475569', fontWeight: '500' },

  extraStrip: {
    marginTop: 8,
    padding: 9,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    gap: 3,
  },
  extraText: { fontSize: 12, color: '#475569' },
  extraBold: { fontWeight: '700', color: '#0F172A' },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  cardFooterHint: { fontSize: 11.5, color: '#64748B', flex: 1 },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  ctaPrimary: { backgroundColor: '#1E3A8A' },
  ctaGreen: { backgroundColor: '#059669' },
  ctaGhost: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  ctaText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },

  // Collapsible notes
  notesCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  notesTitle: { fontSize: 13.5, fontWeight: '700', color: '#1E3A8A' },
  notesBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  noteItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  noteItemText: { flex: 1, fontSize: 12.5, color: '#475569', lineHeight: 18 },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  periodSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  periodOptionActive: { backgroundColor: '#EFF6FF' },
  periodOptionText: { fontSize: 14.5, color: '#334155', fontWeight: '500' },
  periodOptionTextActive: { color: '#1D4ED8', fontWeight: '700' },

  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    paddingTop: 10,
    paddingBottom: 22,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  modalBadgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  codePill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codePillText: { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },
  modalTitle: { fontSize: 16.5, fontWeight: '800', color: '#0F172A', lineHeight: 22 },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },

  modalKpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  modalKpiBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalKpiLabel: { fontSize: 10.5, color: '#64748B', fontWeight: '600', marginBottom: 3 },
  modalKpiVal: { fontSize: 16, fontWeight: '800', color: '#0F172A' },

  detailCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  detailListRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  detailLabel: { fontSize: 12.5, color: '#64748B', fontWeight: '600' },
  detailValue: { fontSize: 13, color: '#0F172A', fontWeight: '600', textAlign: 'right', flexShrink: 1 },

  reasonWrap: { marginBottom: 14 },
  reasonLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginBottom: 6 },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 11,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#0F172A',
  },

  historySectionTitle: { fontSize: 13.5, fontWeight: '700', color: '#1E3A8A', marginBottom: 8 },
  historyEmpty: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  historyEmptyText: { fontSize: 12.5, color: '#94A3B8', fontStyle: 'italic' },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  historyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  historyAction: { fontSize: 13.5, fontWeight: '700' },
  historyDate: { fontSize: 11.5, color: '#64748B', fontWeight: '600' },
  historyMeta: { fontSize: 12, color: '#475569', lineHeight: 17 },
  historyError: { fontSize: 13, color: '#DC2626', textAlign: 'center', marginVertical: 12 },

  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    gap: 6,
  },
  modalBtnPrimary: { backgroundColor: '#059669' },
  modalBtnDanger: { backgroundColor: '#DC2626' },
  modalBtnText: { fontSize: 14.5, fontWeight: '700', color: '#FFFFFF' },
  viewOnlyBanner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 11,
    borderRadius: 10,
  },
  viewOnlyText: { flex: 1, fontSize: 12.5, color: '#64748B', fontStyle: 'italic' },
});

export default AppealScreen;
