import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Pressable,
  Modal,
  StatusBar,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  examService,
  ExamScheduleItem,
  ExamSubject,
  SemesterInfo,
} from '../../services/sinhVien/examService';
import { useTheme, useAdaptiveStyles } from '../../contexts/ThemeContext';

type ExamFilter = 'all' | 'upcoming' | 'passed';

const WEEKDAY_VN = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

const parseDateParts = (dateStr?: string | null) => {
  const parts = String(dateStr || '').trim().split('/').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [d, m, y] = parts;
  const dt = new Date(y, m - 1, d);
  return {
    day: String(d).padStart(2, '0'),
    month: String(m).padStart(2, '0'),
    year: y,
    weekday: WEEKDAY_VN[dt.getDay()] || '',
  };
};

const ExamScheduleScreen: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useAdaptiveStyles(baseStyles);

  const [semesters, setSemesters] = useState<SemesterInfo[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [subjectSearch, setSubjectSearch] = useState('');

  const [personalExams, setPersonalExams] = useState<ExamScheduleItem[]>([]);
  const [generalExams, setGeneralExams] = useState<ExamScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [examFilter, setExamFilter] = useState<ExamFilter>('all');
  const [history, setHistory] = useState(false);

  const [showSemesterModal, setShowSemesterModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [detailExam, setDetailExam] = useState<{ item: ExamScheduleItem; isPersonal: boolean } | null>(null);

  useEffect(() => {
    loadSemesters();
  }, []);

  useEffect(() => {
    if (selectedSemester) {
      setSelectedSubject('');
      examService
        .getExamSubjects(selectedSemester)
        .then(setSubjects)
        .catch(() => setSubjects([]));
    }
  }, [selectedSemester]);

  useEffect(() => {
    if (selectedSemester) {
      loadExamSchedule();
    }
  }, [selectedSemester, selectedSubject, history]);

  const loadSemesters = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const semesterList = await examService.getSemesters();
      setSemesters(semesterList);

      const currentSemester = examService.getCurrentSemester(semesterList);
      if (currentSemester) {
        setSelectedSemester(currentSemester.ID);
      } else {
        setLoading(false);
      }
    } catch (error: any) {
      console.error('Error loading semesters:', error);
      setLoadError(error?.message || 'Không thể tải danh sách học kỳ.');
      setLoading(false);
    }
  };

  const loadExamSchedule = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const examData = await examService.getExamSchedule(selectedSemester, selectedSubject, history);

      setPersonalExams(examService.sortExamsByDate(examData.rsLichThiCaNhan));
      setGeneralExams(examService.sortExamsByDate(examData.rsKeHoachThiChung));
    } catch (error: any) {
      console.error('Error loading exam schedule:', error);
      setPersonalExams([]);
      setGeneralExams([]);
      setLoadError(error?.message || 'Không thể tải lịch thi.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (!selectedSemester) {
      await loadSemesters();
    } else {
      await loadExamSchedule();
    }
    setRefreshing(false);
  };

  const allExams = useMemo(() => [...personalExams, ...generalExams], [personalExams, generalExams]);

  const counts = useMemo(() => {
    let upcoming = 0;
    let passed = 0;
    allExams.forEach((ex) => {
      if (examService.isExamPassed(ex)) passed += 1;
      else upcoming += 1;
    });
    return { total: allExams.length, upcoming, passed };
  }, [allExams]);

  const filterList = (list: ExamScheduleItem[]) => {
    if (examFilter === 'all') return list;
    return list.filter((ex) => {
      const passed = examService.isExamPassed(ex);
      return examFilter === 'passed' ? passed : !passed;
    });
  };

  const filteredPersonalExams = useMemo(() => filterList(personalExams), [personalExams, examFilter]);
  const filteredGeneralExams = useMemo(() => filterList(generalExams), [generalExams, examFilter]);

  // Môn thi gần nhất chưa diễn ra
  const nextExam = useMemo(() => {
    const candidates = allExams.filter((ex) => !examService.isExamPassed(ex));
    if (candidates.length === 0) return null;
    return examService.sortExamsByDate(candidates)[0];
  }, [allExams]);

  const nextExamDays = nextExam ? examService.daysUntilExam(nextExam.NGAYHOC) : null;

  const selectedSemesterInfo = semesters.find((s) => s.ID === selectedSemester);
  const selectedSubjectInfo = subjects.find((s) => s.ID === selectedSubject);

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((s) => s.TEN.toLowerCase().includes(q));
  }, [subjects, subjectSearch]);

  const formatCountdown = (days: number | null, passed: boolean) => {
    if (passed) return 'Đã thi';
    if (days === 0) return 'Hôm nay';
    if (days === 1) return 'Ngày mai';
    if (days != null && days > 1) return `Còn ${days} ngày`;
    return 'Sắp thi';
  };

  const renderExamCard = (exam: ExamScheduleItem, isPersonal: boolean, idx: number) => {
    const isPassed = examService.isExamPassed(exam);
    const days = examService.daysUntilExam(exam.NGAYHOC);
    const isUrgent = !isPassed && days != null && days <= 3;
    const accent = isPassed ? '#94A3B8' : isUrgent ? '#DC2626' : '#2563EB';
    const dateParts = parseDateParts(exam.NGAYHOC);
    const room = exam.PHONGHOC_TEN || exam.PHONGHOC_MA || '';
    const formClean = examService.cleanExamForm(exam.DANGKY_LOPHOCPHAN_TEN);
    const statusText = isPersonal ? examService.getExamStatus(exam) : '';
    const countdownLabel = formatCountdown(days, isPassed);

    return (
      <TouchableOpacity
        key={`${exam.IDLICHHOC || exam.MAHOCPHAN || 'ex'}_${exam.NGAYHOC}_${idx}`}
        style={[
          styles.ticketCard,
          { borderLeftColor: accent },
          isPassed && styles.ticketCardPassed,
          isUrgent && styles.ticketCardUrgent,
        ]}
        activeOpacity={0.82}
        onPress={() => setDetailExam({ item: exam, isPersonal })}
      >
        {/* Cột ngày bên trái */}
        <View style={styles.ticketDateCol}>
          {dateParts ? (
            <>
              <Text style={styles.ticketWeekday}>{dateParts.weekday}</Text>
              <Text style={[styles.ticketDayNum, { color: isPassed ? '#64748B' : accent }]}>
                {dateParts.day}
              </Text>
              <Text style={styles.ticketMonth}>TH {dateParts.month}</Text>
            </>
          ) : (
            <Text style={styles.ticketMonth}>{exam.NGAYHOC || '--'}</Text>
          )}

          <View
            style={[
              styles.countdownMiniPill,
              isPassed
                ? styles.countdownMiniPassed
                : isUrgent
                  ? styles.countdownMiniUrgent
                  : styles.countdownMiniUpcoming,
            ]}
          >
            <Text
              style={[
                styles.countdownMiniText,
                isPassed
                  ? styles.countdownMiniTextPassed
                  : isUrgent
                    ? styles.countdownMiniTextUrgent
                    : styles.countdownMiniTextUpcoming,
              ]}
              numberOfLines={1}
            >
              {countdownLabel}
            </Text>
          </View>
        </View>

        {/* Đường kẻ ngăn cách kiểu vé dự thi */}
        <View style={styles.ticketDivider} />

        {/* Nội dung chính bên phải */}
        <View style={styles.ticketBody}>
          <Text style={[styles.ticketTitle, isPassed && styles.ticketTitlePassed]} numberOfLines={2}>
            {exam.TENHOCPHAN || '(Không tên học phần)'}
          </Text>

          {!!exam.MAHOCPHAN && (
            <Text style={styles.ticketCode} numberOfLines={1}>
              {exam.MAHOCPHAN}
              {isPersonal && exam.LANTHI != null && String(exam.LANTHI) !== ''
                ? ` · Lần thi ${exam.LANTHI}`
                : ''}
            </Text>
          )}

          {/* Hàng chip quan trọng nhất: Phòng thi & Số báo danh */}
          {(!!room || (isPersonal && !!exam.SOBAODANH)) && (
            <View style={styles.highlightChipsRow}>
              {!!room && (
                <View style={styles.roomChip}>
                  <MaterialIcons name="location-on" size={13} color="#1E40AF" />
                  <Text style={styles.roomChipText} numberOfLines={1}>
                    {room}
                  </Text>
                </View>
              )}
              {isPersonal && !!exam.SOBAODANH && (
                <View style={styles.sbdChip}>
                  <MaterialIcons name="badge" size={13} color="#B45309" />
                  <Text style={styles.sbdChipText}>SBD: {exam.SOBAODANH}</Text>
                </View>
              )}
            </View>
          )}

          {/* Giờ thi & Ca thi */}
          <View style={styles.metaRow}>
            <MaterialIcons name="schedule" size={14} color="#64748B" />
            <Text style={styles.metaText} numberOfLines={1}>
              {examService.formatExamTime(exam)}
              {exam.CATHI ? ` · ${exam.CATHI}` : ''}
            </Text>
          </View>

          {/* Hình thức thi */}
          {!!formClean && (
            <View style={styles.metaRow}>
              <MaterialIcons name="edit-note" size={15} color="#64748B" />
              <Text style={styles.metaText} numberOfLines={2}>
                {formClean}
              </Text>
            </View>
          )}

          {/* Tình trạng đặc biệt (Vắng thi, Cấm thi...) */}
          {!!statusText && (
            <View style={styles.statusWarningPill}>
              <MaterialIcons name="info" size={13} color="#B45309" />
              <Text style={styles.statusWarningText}>{statusText}</Text>
            </View>
          )}
        </View>

        <MaterialIcons name="chevron-right" size={20} color="#CBD5E1" style={{ alignSelf: 'center' }} />
      </TouchableOpacity>
    );
  };

  const renderDetailSheet = () => {
    if (!detailExam) return null;
    const { item: exam, isPersonal } = detailExam;
    const isPassed = examService.isExamPassed(exam);
    const days = examService.daysUntilExam(exam.NGAYHOC);
    const isUrgent = !isPassed && days != null && days <= 3;
    const accent = isPassed ? '#64748B' : isUrgent ? '#DC2626' : '#1E40AF';
    const room = exam.PHONGHOC_TEN || exam.PHONGHOC_MA || 'Chưa xếp phòng';
    const formClean = examService.cleanExamForm(exam.DANGKY_LOPHOCPHAN_TEN);
    const statusText = isPersonal ? examService.getExamStatus(exam) : '';

    const rows = [
      {
        icon: 'event',
        label: 'Ngày thi',
        value: `${parseDateParts(exam.NGAYHOC)?.weekday ? `${parseDateParts(exam.NGAYHOC)?.weekday}, ` : ''}${exam.NGAYHOC || '--'}`,
      },
      {
        icon: 'schedule',
        label: 'Giờ thi & Ca thi',
        value: `${examService.formatExamTime(exam)}${exam.CATHI ? ` (${exam.CATHI})` : ''}`,
      },
      {
        icon: 'location-on',
        label: 'Phòng thi',
        value: room,
      },
      ...(formClean ? [{ icon: 'edit-note', label: 'Hình thức thi', value: formClean }] : []),
      ...(isPersonal && exam.LANTHI != null && String(exam.LANTHI) !== ''
        ? [{ icon: 'repeat', label: 'Lần thi', value: `Lần ${exam.LANTHI}` }]
        : []),
      ...(exam.TENLOPHOCPHAN
        ? [{ icon: 'class', label: 'Lớp học phần', value: exam.TENLOPHOCPHAN }]
        : []),
      ...(statusText ? [{ icon: 'warning-amber', label: 'Tình trạng dự thi', value: statusText }] : []),
      ...(exam.GHICHU ? [{ icon: 'notes', label: 'Ghi chú', value: exam.GHICHU }] : []),
    ];

    return (
      <Modal
        visible={!!detailExam}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailExam(null)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setDetailExam(null)} />
          <View
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom + 14, 22) }]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={styles.sheetBadgeRow}>
                  <View style={[styles.sheetTypePill, { backgroundColor: `${accent}15` }]}>
                    <MaterialIcons name="assignment" size={13} color={accent} />
                    <Text style={[styles.sheetTypeText, { color: accent }]}>
                      {isPersonal ? 'Lịch thi cá nhân' : 'Kế hoạch thi chung'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.sheetTypePill,
                      { backgroundColor: isPassed ? '#F1F5F9' : isUrgent ? '#FEF2F2' : '#EFF6FF' },
                    ]}
                  >
                    <Text style={[styles.sheetTypeText, { color: accent }]}>
                      {formatCountdown(days, isPassed)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.sheetTitle}>{exam.TENHOCPHAN}</Text>
                {!!exam.MAHOCPHAN && (
                  <Text style={styles.sheetSubCode}>Mã học phần: {exam.MAHOCPHAN}</Text>
                )}
              </View>
              <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setDetailExam(null)}>
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            {/* Ô nổi bật SBD & Phòng thi để xem nhanh trước cửa phòng thi */}
            {(isPersonal && (exam.SOBAODANH || room !== 'Chưa xếp phòng')) && (
              <View style={styles.quickPassRow}>
                {!!exam.SOBAODANH && (
                  <View style={[styles.quickPassBox, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                    <Text style={[styles.quickPassLabel, { color: '#B45309' }]}>SỐ BÁO DANH</Text>
                    <Text style={[styles.quickPassValue, { color: '#92400E' }]}>{exam.SOBAODANH}</Text>
                  </View>
                )}
                <View style={[styles.quickPassBox, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                  <Text style={[styles.quickPassLabel, { color: '#1D4ED8' }]}>PHÒNG THI</Text>
                  <Text style={[styles.quickPassValue, { color: '#1E3A8A' }]} numberOfLines={2}>
                    {room}
                  </Text>
                </View>
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              <View style={styles.detailCard}>
                {rows.map((r, idx) => (
                  <View
                    key={r.label}
                    style={[styles.detailRow, idx < rows.length - 1 && styles.detailRowBorder]}
                  >
                    <View style={[styles.detailIconBox, { backgroundColor: `${accent}14` }]}>
                      <MaterialIcons name={r.icon as any} size={17} color={accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailLabel}>{r.label}</Text>
                      <Text style={styles.detailValue}>{r.value}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header Gradient tràn full đỉnh StatusBar giống Trang chủ & Lịch học */}
      <LinearGradient
        colors={colors.headerGradient}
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
            <Text style={styles.headerTitle}>Lịch thi</Text>
            <Text style={styles.headerSubtitle}>
              {loading
                ? 'Đang tải dữ liệu...'
                : `${counts.upcoming} sắp thi · ${counts.passed} đã thi`}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.historyPillBtn, history && styles.historyPillBtnActive]}
            onPress={() => setHistory((h) => !h)}
            disabled={loading}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="history"
              size={16}
              color={history ? '#1E40AF' : '#FFFFFF'}
            />
            <Text style={[styles.historyPillText, history && styles.historyPillTextActive]}>
              Lịch sử
            </Text>
          </TouchableOpacity>
        </View>

        {/* 2 bộ chọn Học kỳ & Học phần gọn trong header */}
        <View style={styles.selectorsRow}>
          <TouchableOpacity
            style={styles.selectorPill}
            onPress={() => setShowSemesterModal(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="event-note" size={16} color="#DBEAFE" />
            <Text style={styles.selectorPillText} numberOfLines={1}>
              {selectedSemesterInfo
                ? examService.formatSemesterName(selectedSemesterInfo)
                : 'Chọn học kỳ'}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={18} color="#DBEAFE" />
          </TouchableOpacity>

          {subjects.length > 0 && (
            <TouchableOpacity
              style={[
                styles.selectorPill,
                !!selectedSubject && styles.selectorPillHighlighted,
              ]}
              onPress={() => {
                setSubjectSearch('');
                setShowSubjectModal(true);
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="filter-list"
                size={16}
                color={selectedSubject ? '#1E40AF' : '#DBEAFE'}
              />
              <Text
                style={[
                  styles.selectorPillText,
                  !!selectedSubject && styles.selectorPillTextHighlighted,
                ]}
                numberOfLines={1}
              >
                {selectedSubjectInfo ? selectedSubjectInfo.TEN : 'Tất cả học phần'}
              </Text>
              <MaterialIcons
                name="keyboard-arrow-down"
                size={18}
                color={selectedSubject ? '#1E40AF' : '#DBEAFE'}
              />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Thanh filter chip có đếm số lượng */}
      {selectedSemester ? (
        <View style={styles.filterBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBarContent}
          >
            {(
              [
                { key: 'all', label: 'Tất cả', count: counts.total },
                { key: 'upcoming', label: 'Chưa thi', count: counts.upcoming },
                { key: 'passed', label: 'Đã thi', count: counts.passed },
              ] as { key: ExamFilter; label: string; count: number }[]
            ).map((tab) => {
              const active = examFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.filterChip,
                    active &&
                      (tab.key === 'upcoming'
                        ? styles.filterChipUrgentActive
                        : styles.filterChipActive),
                  ]}
                  onPress={() => setExamFilter(tab.key)}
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

            {!!selectedSubject && (
              <TouchableOpacity
                style={styles.clearFilterChip}
                onPress={() => setSelectedSubject('')}
                activeOpacity={0.8}
              >
                <Text style={styles.clearFilterChipText}>Bỏ lọc môn</Text>
                <MaterialIcons name="close" size={14} color="#1E40AF" />
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />
        }
      >
        {history && (
          <View style={styles.historyBanner}>
            <MaterialIcons name="history" size={16} color="#1E40AF" />
            <Text style={styles.historyBannerText}>
              Đang hiển thị lịch sử lịch thi (bao gồm các lần thi trước)
            </Text>
          </View>
        )}

        {loading && !refreshing ? (
          <View style={styles.skeletonWrap}>
            {[1, 2, 3].map((k) => (
              <View key={k} style={styles.skeletonCard}>
                <View style={styles.skeletonDate} />
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={styles.skeletonLineLg} />
                  <View style={styles.skeletonLineMd} />
                  <View style={styles.skeletonLineSm} />
                </View>
              </View>
            ))}
          </View>
        ) : loadError ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF2F2' }]}>
              <MaterialIcons name="cloud-off" size={32} color="#DC2626" />
            </View>
            <Text style={styles.emptyTitle}>Không tải được lịch thi</Text>
            <Text style={styles.emptySubtitle}>{loadError}</Text>
            <TouchableOpacity
              style={styles.emptyPrimaryBtn}
              onPress={selectedSemester ? loadExamSchedule : loadSemesters}
            >
              <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : !selectedSemester ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="event-note" size={34} color="#2563EB" />
            </View>
            <Text style={styles.emptyTitle}>Chưa chọn học kỳ</Text>
            <Text style={styles.emptySubtitle}>
              Chọn một học kỳ ở phía trên để xem lịch thi chi tiết của bạn.
            </Text>
          </View>
        ) : (
          <>
            {/* Hero Card: Môn thi gần nhất */}
            {nextExam && examFilter !== 'passed' && (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() =>
                  setDetailExam({
                    item: nextExam,
                    isPersonal: personalExams.includes(nextExam),
                  })
                }
              >
                <LinearGradient
                  colors={
                    nextExamDays != null && nextExamDays <= 1
                      ? ['#DC2626', '#B91C1C']
                      : ['#1E40AF', '#1E3A8A']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroCard}
                >
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroLabelRow}>
                      <MaterialIcons name="alarm" size={15} color="#FDE68A" />
                      <Text style={styles.heroLabel}>MÔN THI GẦN NHẤT</Text>
                    </View>
                    <View style={styles.heroCountdownPill}>
                      <Text style={styles.heroCountdownText}>
                        {formatCountdown(nextExamDays, false)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.heroTitle} numberOfLines={2}>
                    {nextExam.TENHOCPHAN}
                  </Text>

                  <View style={styles.heroMetaGrid}>
                    <View style={styles.heroMetaPill}>
                      <MaterialIcons name="event" size={14} color="#FFFFFF" />
                      <Text style={styles.heroMetaText}>
                        {nextExam.NGAYHOC} · {examService.formatExamTime(nextExam)}
                      </Text>
                    </View>
                    {!!(nextExam.PHONGHOC_TEN || nextExam.PHONGHOC_MA) && (
                      <View style={styles.heroMetaPill}>
                        <MaterialIcons name="location-on" size={14} color="#FFFFFF" />
                        <Text style={styles.heroMetaText} numberOfLines={1}>
                          {nextExam.PHONGHOC_TEN || nextExam.PHONGHOC_MA}
                        </Text>
                      </View>
                    )}
                    {!!nextExam.SOBAODANH && (
                      <View style={[styles.heroMetaPill, { backgroundColor: 'rgba(253, 224, 71, 0.25)' }]}>
                        <MaterialIcons name="badge" size={14} color="#FEF08A" />
                        <Text style={[styles.heroMetaText, { color: '#FEF08A', fontWeight: '800' }]}>
                          SBD: {nextExam.SOBAODANH}
                        </Text>
                      </View>
                    )}
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {/* Lịch thi cá nhân */}
            {filteredPersonalExams.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.sectionDot, { backgroundColor: '#1E40AF' }]} />
                    <View>
                      <Text style={styles.sectionTitle}>Lịch thi cá nhân</Text>
                      <Text style={styles.sectionSubtitle}>Đã xếp phòng thi & số báo danh</Text>
                    </View>
                  </View>
                  <View style={styles.sectionCountBadge}>
                    <Text style={styles.sectionCountText}>{filteredPersonalExams.length} môn</Text>
                  </View>
                </View>

                <View style={{ gap: 12 }}>
                  {filteredPersonalExams.map((exam, idx) => renderExamCard(exam, true, idx))}
                </View>
              </View>
            )}

            {/* Kế hoạch thi chung */}
            {filteredGeneralExams.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.sectionDot, { backgroundColor: '#F59E0B' }]} />
                    <View>
                      <Text style={styles.sectionTitle}>Kế hoạch thi chung</Text>
                      <Text style={styles.sectionSubtitle}>Dự kiến — chưa xếp phòng thi cụ thể</Text>
                    </View>
                  </View>
                  <View style={styles.sectionCountBadge}>
                    <Text style={styles.sectionCountText}>{filteredGeneralExams.length} môn</Text>
                  </View>
                </View>

                <View style={{ gap: 12 }}>
                  {filteredGeneralExams.map((exam, idx) => renderExamCard(exam, false, idx))}
                </View>
              </View>
            )}

            {filteredPersonalExams.length === 0 && filteredGeneralExams.length === 0 && (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <MaterialIcons name="event-available" size={34} color="#2563EB" />
                </View>
                <Text style={styles.emptyTitle}>
                  {examFilter === 'upcoming'
                    ? 'Không có môn nào sắp thi'
                    : examFilter === 'passed'
                      ? 'Chưa có môn nào đã thi'
                      : 'Không có lịch thi trong học kỳ này'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {selectedSubject
                    ? 'Thử bỏ lọc học phần hoặc chuyển sang học kỳ khác.'
                    : 'Bạn có thể chọn học kỳ khác hoặc bật chế độ Lịch sử ở góc trên.'}
                </Text>
                {(examFilter !== 'all' || !!selectedSubject) && (
                  <TouchableOpacity
                    style={styles.emptyPrimaryBtn}
                    onPress={() => {
                      setExamFilter('all');
                      setSelectedSubject('');
                    }}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>Xem tất cả</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom Sheet Chọn Học Kỳ */}
      <Modal
        visible={showSemesterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSemesterModal(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowSemesterModal(false)} />
          <View
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom + 14, 22) }]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Chọn học kỳ</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setShowSemesterModal(false)}
              >
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {semesters.map((semester) => {
                const isSelected = semester.ID === selectedSemester;
                return (
                  <TouchableOpacity
                    key={semester.ID}
                    style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                    onPress={() => {
                      setSelectedSemester(semester.ID);
                      setShowSemesterModal(false);
                    }}
                  >
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                      {examService.formatSemesterName(semester)}
                    </Text>
                    {isSelected && <MaterialIcons name="check-circle" size={20} color="#1E40AF" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Bottom Sheet Chọn Học Phần (có tìm kiếm nhanh) */}
      <Modal
        visible={showSubjectModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSubjectModal(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowSubjectModal(false)} />
          <View
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom + 14, 22) }]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Lọc theo học phần</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setShowSubjectModal(false)}
              >
                <MaterialIcons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            {subjects.length > 5 && (
              <View style={styles.searchBox}>
                <MaterialIcons name="search" size={18} color="#94A3B8" />
                <TextInput
                  value={subjectSearch}
                  onChangeText={setSubjectSearch}
                  placeholder="Tìm tên hoặc mã học phần..."
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                />
                {!!subjectSearch && (
                  <TouchableOpacity onPress={() => setSubjectSearch('')}>
                    <MaterialIcons name="close" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={[styles.optionRow, !selectedSubject && styles.optionRowSelected]}
                onPress={() => {
                  setSelectedSubject('');
                  setShowSubjectModal(false);
                }}
              >
                <Text style={[styles.optionText, !selectedSubject && styles.optionTextSelected]}>
                  Tất cả học phần ({subjects.length})
                </Text>
                {!selectedSubject && <MaterialIcons name="check-circle" size={20} color="#1E40AF" />}
              </TouchableOpacity>
              {filteredSubjects.map((sub) => {
                const isSel = sub.ID === selectedSubject;
                return (
                  <TouchableOpacity
                    key={sub.ID}
                    style={[styles.optionRow, isSel && styles.optionRowSelected]}
                    onPress={() => {
                      setSelectedSubject(sub.ID);
                      setShowSubjectModal(false);
                    }}
                  >
                    <Text style={[styles.optionText, isSel && styles.optionTextSelected]}>
                      {sub.TEN}
                    </Text>
                    {isSel && <MaterialIcons name="check-circle" size={20} color="#1E40AF" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {renderDetailSheet()}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
    fontWeight: '500',
  },
  historyPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  historyPillBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  historyPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  historyPillTextActive: {
    color: '#1E40AF',
  },

  // Selectors inside Header
  selectorsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  selectorPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectorPillHighlighted: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  selectorPillText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  selectorPillTextHighlighted: {
    color: '#1E40AF',
  },

  // Filter Bar
  filterBar: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  filterBarContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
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
  filterChipActive: {
    backgroundColor: '#1E40AF',
    borderColor: '#1E40AF',
  },
  filterChipUrgentActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  filterCountBadge: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  filterCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  filterCountTextActive: {
    color: '#FFFFFF',
  },
  clearFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 20,
  },
  clearFilterChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },

  // Scroll
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  historyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  historyBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E40AF',
  },

  // Hero Next Exam Card
  heroCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.6,
  },
  heroCountdownPill: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroCountdownText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 23,
  },
  heroMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  heroMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    maxWidth: '100%',
  },
  heroMetaText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
    flexShrink: 1,
  },

  // Sections
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionDot: {
    width: 4,
    height: 28,
    borderRadius: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  sectionCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  sectionCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },

  // Exam Ticket Card
  ticketCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderLeftWidth: 4.5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  ticketCardUrgent: {
    backgroundColor: '#FFFDFD',
    borderColor: '#FECACA',
  },
  ticketCardPassed: {
    opacity: 0.78,
    backgroundColor: '#F8FAFC',
  },
  ticketDateCol: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketWeekday: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  ticketDayNum: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 26,
    marginTop: 1,
  },
  ticketMonth: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  countdownMiniPill: {
    marginTop: 7,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    maxWidth: 66,
  },
  countdownMiniUpcoming: { backgroundColor: '#EFF6FF' },
  countdownMiniUrgent: { backgroundColor: '#FEF2F2' },
  countdownMiniPassed: { backgroundColor: '#E2E8F0' },
  countdownMiniText: { fontSize: 10, fontWeight: '700' },
  countdownMiniTextUpcoming: { color: '#1D4ED8' },
  countdownMiniTextUrgent: { color: '#DC2626' },
  countdownMiniTextPassed: { color: '#475569' },
  ticketDivider: {
    width: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 11,
  },
  ticketBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 5,
  },
  ticketTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 21,
  },
  ticketTitlePassed: {
    color: '#475569',
  },
  ticketCode: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  highlightChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 2,
  },
  roomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: '100%',
  },
  roomChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
    flexShrink: 1,
  },
  sbdChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sbdChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  statusWarningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 2,
  },
  statusWarningText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#B45309',
  },

  // Skeleton
  skeletonWrap: { gap: 12, marginTop: 4 },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  skeletonDate: {
    width: 60,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineLg: {
    width: '80%',
    height: 16,
    borderRadius: 7,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineMd: {
    width: '62%',
    height: 13,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  skeletonLineSm: {
    width: '44%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },

  // Empty & Error
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 34,
    paddingHorizontal: 22,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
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
  emptyPrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Bottom Sheets (Detail + Pickers)
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    flex: 1,
    width: '100%',
  },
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
    marginBottom: 14,
  },
  sheetBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  sheetTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sheetTypeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 24,
  },
  sheetSubCode: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 3,
    fontWeight: '500',
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPassRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  quickPassBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPassLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quickPassValue: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
  },
  detailCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
  },
  detailRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  detailIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  detailLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 2,
    lineHeight: 19,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    padding: 0,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  optionRowSelected: {
    backgroundColor: '#EFF6FF',
  },
  optionText: {
    flex: 1,
    fontSize: 14.5,
    color: '#1E293B',
    fontWeight: '500',
    paddingRight: 10,
  },
  optionTextSelected: {
    color: '#1E40AF',
    fontWeight: '700',
  },
});

export default ExamScheduleScreen;
