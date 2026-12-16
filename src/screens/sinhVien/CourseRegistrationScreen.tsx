import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Modal,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import courseRegistrationService, {
  RegistrationPlan,
  Course,
  CourseClass,
  StudyDay,
  Instructor,
  RegProgram,
  RegFinance,
} from '../../services/sinhVien/courseRegistrationService';
import CourseFilterModal, { FilterOptions } from '../../components/CourseFilterModal';
import type { CourseClassDetailParams } from './CourseClassDetailScreen';
import type { RegisteredClassesParams } from './RegisteredClassesScreen';

type NavLike = {
  navigate: (name: string, params?: object) => void;
  goBack: () => void;
  addListener: (event: 'focus', cb: () => void) => () => void;
};

const ALL_STUDY_DAYS: StudyDay[] = [2, 3, 4, 5, 6, 7, 8].map((d) => ({ THUHOC: d }));
const NO_INSTRUCTORS: Instructor[] = [];

type FinanceView = 'balance' | 'extra';

const normalizeText = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const stripHtml = (v: unknown) =>
  String(v ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const CourseRegistrationScreen = () => {
  const navigation = useNavigation() as unknown as NavLike;
  const styles = useAdaptiveStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [programs, setPrograms] = useState<RegProgram[]>([]);
  const [programId, setProgramId] = useState<string>('');
  const [registrationPlans, setRegistrationPlans] = useState<RegistrationPlan[]>([]);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<RegistrationPlan | null>(null);
  const [showPlanSheet, setShowPlanSheet] = useState(false);

  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseClasses, setCourseClasses] = useState<CourseClass[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<FilterOptions>({
    studyDays: [],
    registrationMethod: 'all',
    searchText: '',
  });

  // Tài chính + số lớp đã đăng ký
  const [finance, setFinance] = useState<RegFinance | null>(null);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [loadingFinance, setLoadingFinance] = useState(false);
  const [financeView, setFinanceView] = useState<FinanceView | null>(null);
  const [registeredCount, setRegisteredCount] = useState<number | null>(null);
  const [registeredCredits, setRegisteredCredits] = useState<string>('');

  const selectedPlanRef = useRef<RegistrationPlan | null>(null);
  const programIdRef = useRef<string>('');
  const firstFocus = useRef(true);

  useEffect(() => {
    selectedPlanRef.current = selectedPlan;
  }, [selectedPlan]);
  useEffect(() => {
    programIdRef.current = programId;
  }, [programId]);

  useEffect(() => {
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPlanScoped = useCallback(async (plan: RegistrationPlan, pg: string) => {
    courseRegistrationService
      .getRegisteredClasses(plan.ID, pg || undefined)
      .then((rows) => {
        if (selectedPlanRef.current?.ID !== plan.ID) return;
        setRegisteredCount(rows.length);
        if (rows.length === 0) {
          setRegisteredCredits('0');
        } else {
          const credits = rows.find(
            (r) => r.SOTINCHIDADANGKY !== undefined && r.SOTINCHIDADANGKY !== null,
          );
          setRegisteredCredits(credits ? String(credits.SOTINCHIDADANGKY) : '');
        }
      })
      .catch(() => {
        if (selectedPlanRef.current?.ID !== plan.ID) return;
        setRegisteredCount(null);
      });

    setLoadingFinance(true);
    setFinanceError(null);
    try {
      const f = await courseRegistrationService.getRegFinance(plan.ID, pg || undefined);
      if (selectedPlanRef.current?.ID === plan.ID) setFinance(f);
    } catch (e) {
      if (selectedPlanRef.current?.ID === plan.ID) {
        setFinance(null);
        setFinanceError(e instanceof Error ? e.message : 'Chưa có thông tin tài chính');
      }
    } finally {
      setLoadingFinance(false);
    }
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      const plan = selectedPlanRef.current;
      if (plan) {
        loadCourses(plan.ID, programIdRef.current);
        loadPlanScoped(plan, programIdRef.current);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, loadPlanScoped]);

  const bootstrap = async () => {
    setLoading(true);
    let pg = '';
    try {
      const list = await courseRegistrationService.getPrograms();
      setPrograms(list);
      pg = list[0]?.ID || '';
    } catch (e) {
      console.warn('[CourseRegistrationScreen] getPrograms:', e);
      setPrograms([]);
    }
    setProgramId(pg);
    await loadRegistrationPlans(pg);
    setLoading(false);
  };

  const loadRegistrationPlans = async (pg: string) => {
    try {
      setPlansError(null);
      const plans = await courseRegistrationService.getRegistrationPlans(pg || undefined);
      setRegistrationPlans(plans);
      setExpandedCourse(null);
      const activePlan = plans.find((plan) => plan.TRANGTHAI === 1) || plans[0] || null;
      setSelectedPlan(activePlan);
      selectedPlanRef.current = activePlan;
      if (activePlan) {
        await loadCourses(activePlan.ID, pg);
        loadPlanScoped(activePlan, pg);
      } else {
        setCourses([]);
        setFinance(null);
        setRegisteredCount(null);
        setRegisteredCredits('');
      }
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading plans:', error);
      setRegistrationPlans([]);
      setSelectedPlan(null);
      setPlansError(error instanceof Error ? error.message : 'Không thể tải danh sách kế hoạch đăng ký');
    }
  };

  const loadCourses = async (planId: string, pg: string) => {
    try {
      setCoursesError(null);
      const courseList = await courseRegistrationService.getAvailableCourses(planId, pg || undefined);
      setCourses(courseList);
      setSelectedCourse((cur) =>
        cur ? courseList.find((c) => c.DAOTAO_HOCPHAN_ID === cur.DAOTAO_HOCPHAN_ID) || cur : cur,
      );
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading courses:', error);
      setCourses([]);
      setCoursesError(error instanceof Error ? error.message : 'Không thể tải danh sách học phần');
    }
  };

  const selectProgram = async (id: string) => {
    if (id === programId) return;
    setProgramId(id);
    programIdRef.current = id;
    setFilters({ studyDays: [], registrationMethod: 'all', searchText: '' });
    setLoading(true);
    await loadRegistrationPlans(id);
    setLoading(false);
  };

  const selectPlan = (plan: RegistrationPlan) => {
    setShowPlanSheet(false);
    if (plan.ID === selectedPlan?.ID) return;
    setSelectedPlan(plan);
    selectedPlanRef.current = plan;
    setExpandedCourse(null);
    setFinance(null);
    setRegisteredCount(null);
    setRegisteredCredits('');
    setFilters({ studyDays: [], registrationMethod: 'all', searchText: '' });
    loadCourses(plan.ID, programId);
    loadPlanScoped(plan, programId);
  };

  const loadCourseDetails = async (course: Course) => {
    if (!selectedPlan) return;
    setSelectedCourse(course);
    setExpandedCourse(course.ID);
    setCourseClasses([]);
    setLoadingClasses(true);
    try {
      const classes = await courseRegistrationService.getCourseClasses(
        selectedPlan.ID,
        course.DAOTAO_HOCPHAN_ID,
        programId || undefined,
      );
      setCourseClasses(classes);
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading course details:', error);
      Alert.alert('Lỗi', error instanceof Error ? error.message : 'Không thể tải danh sách lớp học phần');
    } finally {
      setLoadingClasses(false);
    }
  };

  const mainClassFor = (courseClass: CourseClass): CourseClass => ({
    ...courseClass,
    DAOTAO_CHUONGTRINH_ID: courseClass.DAOTAO_CHUONGTRINH_ID || programId || undefined,
  });

  const dangGuiRef = useRef(false);
  const [dangGui, setDangGui] = useState(false);

  const handleRegisterCourse = (courseClass: CourseClass) => {
    if (!selectedPlan || !selectedCourse || dangGuiRef.current) return;
    const plan = selectedPlan;
    const course = selectedCourse;
    Alert.alert(
      'Xác nhận đăng ký',
      `Đăng ký lớp học phần:\n"${courseClass.TENLOP}"?\n\nHọc phí: ${courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đăng ký',
          onPress: async () => {
            if (dangGuiRef.current) return;
            dangGuiRef.current = true;
            setDangGui(true);
            let result;
            try {
              result = await courseRegistrationService.registerCourse(
                plan.ID,
                course.DAOTAO_HOCPHAN_ID,
                courseClass.ID,
                mainClassFor(courseClass),
              );
            } finally {
              dangGuiRef.current = false;
              setDangGui(false);
            }
            if (result.Success) {
              Alert.alert('Thành công', result.Message || 'Đăng ký thành công!');
            } else {
              Alert.alert('Không thành công', result.Message || 'Đăng ký không thành công. Vui lòng thử lại.');
            }
            await loadCourses(plan.ID, programId);
            loadPlanScoped(plan, programId);
            if (expandedCourse) loadCourseDetails(course);
          },
        },
      ],
    );
  };

  const openClassDetail = (courseClass: CourseClass) => {
    if (!selectedPlan || !selectedCourse) return;
    const params: CourseClassDetailParams = {
      courseClass: mainClassFor(courseClass),
      isRegistered: (selectedCourse.DADANGKY ?? 0) > 0,
      planId: selectedPlan.ID,
      courseId: selectedCourse.DAOTAO_HOCPHAN_ID,
      programId: programId || undefined,
    };
    navigation.navigate('CourseClassDetail', params);
  };

  const openRegistered = () => {
    if (!selectedPlan) return;
    const params: RegisteredClassesParams = {
      planId: selectedPlan.ID,
      programId: programId || undefined,
      planName: selectedPlan.TEN,
    };
    navigation.navigate('RegisteredClasses', params);
  };

  // Thống kê học phần & lọc nhanh
  const courseStats = useMemo(() => {
    let registered = 0;
    let available = 0;
    for (const c of courses) {
      if ((c.DADANGKY ?? 0) > 0) registered++;
      else available++;
    }
    return { all: courses.length, registered, available };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const q = normalizeText(filters.searchText);
    return courses.filter((course) => {
      if (filters.registrationMethod === 'registered' && !(course.DADANGKY ?? 0)) return false;
      if (filters.registrationMethod === 'available' && (course.DADANGKY ?? 0) > 0) return false;
      if (q) {
        const hay = normalizeText(`${course.DAOTAO_HOCPHAN_MA} ${course.DAOTAO_HOCPHAN_TEN}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, filters.searchText, filters.registrationMethod]);

  const visibleClasses = (): CourseClass[] => {
    if (filters.studyDays.length === 0) return courseClasses;
    return courseClasses.filter((c) => {
      const days = String(c.THUHOC || '')
        .split(/[,;\s]+/)
        .map((d) => parseInt(d.replace(/\D/g, ''), 10))
        .filter((d) => !Number.isNaN(d));
      return days.some((d) => filters.studyDays.includes(d));
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRegistrationPlans(programId);
    setRefreshing(false);
  };

  const planWindow = (p: RegistrationPlan): string => {
    const from = [courseRegistrationService.formatDate(p.NGAYBATDAU), p.GIOBATDAU].filter(Boolean).join(' ');
    const to = [courseRegistrationService.formatDate(p.NGAYKETTHUC), p.GIOKETTHUC].filter(Boolean).join(' ');
    return `${from || '--'} → ${to || '--'}`;
  };

  const renderPlanSummary = () => {
    if (!selectedPlan) return null;
    const creditsNum = parseFloat(registeredCredits || String(selectedPlan.SOTINCHIDADANGKY ?? '0')) || 0;
    const maxTc = Number(selectedPlan.SOTINCHITOIDA) || 0;
    const minTc = Number(selectedPlan.SOTINCHITOITHIEU) || 0;
    const pct = maxTc > 0 ? Math.min(100, Math.round((creditsNum / maxTc) * 100)) : 0;

    return (
      <View style={styles.summaryCard}>
        {/* Plan window banner */}
        <View style={styles.planMetaStrip}>
          <MaterialIcons name="schedule" size={14} color="#1D4ED8" />
          <Text style={styles.planMetaText} numberOfLines={1}>
            {planWindow(selectedPlan)}
          </Text>
        </View>
        {!!selectedPlan.THONGTINRUTHP && (
          <Text style={styles.withdrawNote}>Rút HP: {selectedPlan.THONGTINRUTHP}</Text>
        )}

        {/* Credits progress */}
        <View style={styles.creditTopRow}>
          <View>
            <Text style={styles.creditMainLabel}>Tín chỉ đã đăng ký</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text style={styles.creditBig}>{creditsNum}</Text>
              <Text style={styles.creditLimit}>
                {maxTc > 0 ? `/ ${maxTc} TC tối đa` : 'TC'}
                {minTc > 0 ? ` (tối thiểu ${minTc})` : ''}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.resultShortcutBtn} onPress={openRegistered} activeOpacity={0.8}>
            <MaterialIcons name="playlist-add-check" size={17} color="#FFFFFF" />
            <Text style={styles.resultShortcutText}>
              Kết quả{registeredCount !== null ? ` (${registeredCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {maxTc > 0 && (
          <View style={styles.creditTrack}>
            <View
              style={[
                styles.creditFill,
                {
                  width: `${pct}%`,
                  backgroundColor: creditsNum >= minTc ? '#10B981' : '#3B82F6',
                },
              ]}
            />
          </View>
        )}

        {/* 2 Compact Finance Pills */}
        <View style={styles.financeRow}>
          <TouchableOpacity
            style={styles.financePill}
            onPress={() => setFinanceView('balance')}
            activeOpacity={0.75}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <MaterialIcons name="account-balance-wallet" size={15} color="#1D4ED8" />
              <Text style={styles.financePillLabel}>Số dư TK</Text>
            </View>
            {loadingFinance ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : (
              <Text style={[styles.financePillVal, { color: '#1E3A8A' }]} numberOfLines={1}>
                {finance ? courseRegistrationService.formatMoney(finance.balance) : '—'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.financePill, styles.financePillOrange]}
            onPress={() => setFinanceView('extra')}
            activeOpacity={0.75}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <MaterialIcons name="receipt-long" size={15} color="#EA580C" />
              <Text style={styles.financePillLabel}>Phát sinh đợt</Text>
            </View>
            {loadingFinance ? (
              <ActivityIndicator size="small" color="#EA580C" />
            ) : (
              <Text style={[styles.financePillVal, { color: '#C2410C' }]} numberOfLines={1}>
                {finance ? courseRegistrationService.formatMoney(finance.extraSum) : '—'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderClassCard = (courseClass: CourseClass, courseRegistered: boolean) => {
    const group = courseRegistrationService.hasGroup(courseClass);
    const groupCount = Number(courseClass.SOLOPTHUOCCUNGNHOM) || 0;
    const expected = Number(courseClass.SOLUONGDUKIENHOC) || 0;
    const actual = Number(courseClass.SOTHUCTEDANGKYHOC) || 0;
    const full = expected > 0 && actual >= expected;
    const slotPct = expected > 0 ? Math.min(100, Math.round((actual / expected) * 100)) : 0;
    const slotColor = full ? '#DC2626' : slotPct >= 80 ? '#D97706' : '#10B981';

    const label = courseRegistered
      ? group
        ? `Đủ ${groupCount || ''} lớp`.replace('  ', ' ')
        : 'Đã ĐK môn'
      : group
        ? groupCount > 1
          ? `Chọn nhóm (${groupCount})`
          : 'Chọn lớp nhóm'
        : full
          ? 'Đã đầy'
          : 'Đăng ký';
    const disabled = courseRegistered || (!group && full);

    return (
      <View key={courseClass.ID} style={[styles.classCard, full && !courseRegistered && styles.classCardFull]}>
        <View style={styles.classTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.className}>{courseClass.TENLOP}</Text>
            {!!courseClass.MALOP && <Text style={styles.classCode}>{courseClass.MALOP}</Text>}
          </View>
          <View style={styles.feeChip}>
            <Text style={styles.feeChipText}>
              {courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}
            </Text>
          </View>
        </View>

        {/* Slot progress bar */}
        <View style={styles.slotRow}>
          <View style={styles.slotTrack}>
            <View style={[styles.slotFill, { width: `${slotPct}%`, backgroundColor: slotColor }]} />
          </View>
          <Text style={[styles.slotText, { color: slotColor }]}>
            {actual}/{expected || '-'} SV{full ? ' · Đầy' : ''}
          </Text>
        </View>

        {/* Info chips */}
        <View style={styles.classMetaWrap}>
          {!!courseClass.THUHOC && (
            <View style={styles.classChip}>
              <MaterialIcons name="today" size={13} color="#475569" />
              <Text style={styles.classChipText}>
                {courseRegistrationService.formatStudyDays(String(courseClass.THUHOC))}
              </Text>
            </View>
          )}
          {(courseClass.NGAYBATDAU || courseClass.NGAYKETTHUC) && (
            <View style={styles.classChip}>
              <MaterialIcons name="date-range" size={13} color="#475569" />
              <Text style={styles.classChipText}>
                {courseRegistrationService.formatDate(courseClass.NGAYBATDAU)} -{' '}
                {courseRegistrationService.formatDate(courseClass.NGAYKETTHUC)}
              </Text>
            </View>
          )}
          {!!courseClass.GIANGVIEN && (
            <View style={styles.classChip}>
              <MaterialIcons name="person" size={13} color="#475569" />
              <Text style={styles.classChipText} numberOfLines={1}>
                {stripHtml(courseClass.GIANGVIEN)}
              </Text>
            </View>
          )}
          {group && groupCount > 1 && (
            <View style={[styles.classChip, { backgroundColor: '#FFF7ED' }]}>
              <MaterialIcons name="layers" size={13} color="#EA580C" />
              <Text style={[styles.classChipText, { color: '#C2410C', fontWeight: '700' }]}>
                Nhóm {groupCount} lớp (kèm TH/TL)
              </Text>
            </View>
          )}
        </View>

        <View style={styles.classActions}>
          <TouchableOpacity
            style={styles.detailBtn}
            onPress={() => openClassDetail(courseClass)}
            activeOpacity={0.75}
          >
            <MaterialIcons name="visibility" size={15} color="#1D4ED8" />
            <Text style={styles.detailBtnText}>Lịch & chi tiết</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.registerBtn,
              group && !courseRegistered && styles.registerBtnGroup,
              disabled && (courseRegistered ? styles.registerBtnDone : styles.registerBtnDisabled),
            ]}
            onPress={() => (group ? openClassDetail(courseClass) : handleRegisterCourse(courseClass))}
            disabled={disabled || dangGui}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name={courseRegistered ? 'check-circle' : group ? 'layers' : full ? 'block' : 'add-circle-outline'}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.registerBtnText}>{label}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCourseItem = (course: Course) => {
    const isExpanded = expandedCourse === course.ID;
    const isRegistered = (course.DADANGKY ?? 0) > 0;
    const classes = isExpanded ? visibleClasses() : [];

    return (
      <View
        key={course.ID}
        style={[
          styles.courseCard,
          isRegistered && styles.courseCardRegistered,
          isExpanded && styles.courseCardExpanded,
        ]}
      >
        <TouchableOpacity
          style={styles.courseHeader}
          onPress={() => {
            if (isExpanded) setExpandedCourse(null);
            else loadCourseDetails(course);
          }}
          activeOpacity={0.75}
        >
          <View style={[styles.courseTcBox, isRegistered && styles.courseTcBoxDone]}>
            <Text style={[styles.courseTcNum, isRegistered && { color: '#059669' }]}>
              {course.DAOTAO_HOCPHAN_SOTINCHI || '-'}
            </Text>
            <Text style={[styles.courseTcLbl, isRegistered && { color: '#059669' }]}>TC</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.courseName} numberOfLines={2}>
              {course.DAOTAO_HOCPHAN_TEN}
            </Text>
            <View style={styles.courseMetaRow}>
              <Text style={styles.courseCode}>{course.DAOTAO_HOCPHAN_MA}</Text>
              {isRegistered ? (
                <View style={styles.regBadge}>
                  <MaterialIcons name="check-circle" size={12} color="#059669" />
                  <Text style={styles.regBadgeText}>Đã đăng ký</Text>
                </View>
              ) : (
                <Text style={styles.tapHint}>Chạm để chọn lớp</Text>
              )}
            </View>
          </View>

          <MaterialIcons
            name={isExpanded ? 'expand-less' : 'expand-more'}
            size={22}
            color="#64748B"
          />
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.courseBody}>
            {loadingClasses ? (
              <View style={styles.loadingMini}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={styles.loadingMiniText}>Đang tải danh sách lớp mở...</Text>
              </View>
            ) : classes.length === 0 ? (
              <View style={styles.loadingMini}>
                <MaterialIcons name="layers-clear" size={24} color="#94A3B8" />
                <Text style={styles.loadingMiniText}>
                  {filters.studyDays.length > 0 && courseClasses.length > 0
                    ? 'Không có lớp khớp thứ học đang lọc'
                    : 'Chưa có lớp học phần nào mở'}
                </Text>
              </View>
            ) : (
              <View style={styles.classesList}>
                <Text style={styles.classesCountTitle}>
                  Danh sách lớp mở ({classes.length})
                </Text>
                {classes.map((c) => renderClassCard(c, isRegistered))}
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderFinanceModal = () => (
    <Modal
      visible={financeView !== null}
      transparent
      animationType="slide"
      onRequestClose={() => setFinanceView(null)}
    >
      <View style={styles.modalBackdrop}>
        <Pressable style={{ flex: 1, width: '100%' }} onPress={() => setFinanceView(null)} />
        <View style={styles.modalSheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {financeView === 'extra' ? 'Phát sinh thêm trong đợt' : 'Số dư tài khoản hiện tại'}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setFinanceView(null)}>
              <MaterialIcons name="close" size={19} color="#475569" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
            {loadingFinance && !finance ? (
              <ActivityIndicator size="large" color="#2563EB" style={{ marginVertical: 24 }} />
            ) : !finance ? (
              <Text style={styles.emptyHint}>
                {financeError || 'Chưa có thông tin tài chính trong đợt đăng ký này.'}
              </Text>
            ) : financeView === 'extra' ? (
              finance.extras.length === 0 ? (
                <Text style={styles.emptyHint}>Không có khoản phát sinh thêm trong đợt này.</Text>
              ) : (
                finance.extras.map((e, i) => (
                  <View key={i} style={styles.financeItem}>
                    <Text style={styles.financeTitle}>
                      {e.DANGKY_LOPHOCPHAN_TEN || e.DAOTAO_HOCPHAN_TEN}
                    </Text>
                    <Text style={styles.financeMeta}>
                      {e.DAOTAO_HOCPHAN_TEN}
                      {e.DAOTAO_HOCPHAN_MA ? ` - ${e.DAOTAO_HOCPHAN_MA}` : ''}
                    </Text>
                    <Text style={styles.financeMeta}>
                      {e.TAICHINH_CACKHOANTHU_TEN}
                      {e.SOTINCHI ? ` · ${e.SOTINCHI} TC` : ''}
                      {e.KIEUHOC_TEN ? ` · ${e.KIEUHOC_TEN}` : ''}
                    </Text>
                    <View style={styles.financeLine}>
                      <Text style={styles.financeMeta}>Số tiền</Text>
                      <Text style={styles.financeMeta}>{courseRegistrationService.formatMoney(e.SOTIEN)}</Text>
                    </View>
                    {e.SOTIENDUOCMIEN && Number(e.SOTIENDUOCMIEN) !== 0 ? (
                      <View style={styles.financeLine}>
                        <Text style={styles.financeMeta}>
                          Miễn {e.PHAMTRAMMIEN ? `(${e.PHAMTRAMMIEN}%)` : ''}
                        </Text>
                        <Text style={[styles.financeMeta, { color: '#059669' }]}>
                          -{courseRegistrationService.formatMoney(e.SOTIENDUOCMIEN)}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.financeLine}>
                      <Text style={styles.financeStrong}>Phải nộp</Text>
                      <Text style={[styles.financeStrong, { color: '#EA580C' }]}>
                        {courseRegistrationService.formatMoney(e.SOTIENPHAINOP)}
                      </Text>
                    </View>
                    {e.DACHUYENKETOAN ? <Text style={styles.financeTag}>Đã chuyển kế toán</Text> : null}
                  </View>
                ))
              )
            ) : (
              <>
                <Text style={styles.financeSection}>Khoản còn nợ</Text>
                {finance.debts.length === 0 ? (
                  <Text style={styles.emptyHint}>Không có khoản nợ nào.</Text>
                ) : (
                  finance.debts.map((e, i) => (
                    <View key={`d${i}`} style={styles.financeItem}>
                      <View style={styles.financeLine}>
                        <Text style={[styles.financeTitle, { flex: 1 }]}>{e.NOIDUNG}</Text>
                        <Text style={[styles.financeStrong, { color: '#DC2626' }]}>
                          {courseRegistrationService.formatMoney(e.SOTIEN)}
                        </Text>
                      </View>
                      {e.DAOTAO_THOIGIANDAOTAO ? (
                        <Text style={styles.financeMeta}>{e.DAOTAO_THOIGIANDAOTAO}</Text>
                      ) : null}
                    </View>
                  ))
                )}
                <Text style={[styles.financeSection, { marginTop: 12 }]}>Khoản còn dư</Text>
                {finance.surpluses.length === 0 ? (
                  <Text style={styles.emptyHint}>Không có khoản dư nào.</Text>
                ) : (
                  finance.surpluses.map((e, i) => (
                    <View key={`s${i}`} style={styles.financeItem}>
                      <View style={styles.financeLine}>
                        <Text style={[styles.financeTitle, { flex: 1 }]}>{e.NOIDUNG}</Text>
                        <Text style={[styles.financeStrong, { color: '#059669' }]}>
                          {courseRegistrationService.formatMoney(e.SOTIEN)}
                        </Text>
                      </View>
                      {e.DAOTAO_THOIGIANDAOTAO ? (
                        <Text style={styles.financeMeta}>{e.DAOTAO_THOIGIANDAOTAO}</Text>
                      ) : null}
                    </View>
                  ))
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Đăng ký học phần" subtitle="Đang tải kế hoạch đăng ký..." />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Đăng ký học phần"
        subtitle={
          courseStats.all > 0
            ? `${courseStats.registered} đã ĐK · ${courseStats.available} chưa ĐK`
            : undefined
        }
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={refreshing}
      >
        {/* Plan selector pill inside header */}
        <TouchableOpacity
          style={styles.headerPlanBtn}
          onPress={() => registrationPlans.length > 0 && setShowPlanSheet(true)}
          disabled={registrationPlans.length === 0}
          activeOpacity={0.8}
        >
          <MaterialIcons name="event-note" size={16} color="#DBEAFE" />
          <Text style={styles.headerPlanText} numberOfLines={1}>
            {selectedPlan ? selectedPlan.TEN : 'Chưa có kế hoạch đăng ký mở'}
          </Text>
          {registrationPlans.length > 1 && (
            <MaterialIcons name="keyboard-arrow-down" size={20} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </StudentHeader>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Program switcher when multi-program */}
        {programs.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.programRow}
          >
            {programs.map((p) => {
              const active = p.ID === programId;
              return (
                <TouchableOpacity
                  key={p.ID}
                  style={[styles.programChip, active && styles.programChipActive]}
                  onPress={() => selectProgram(p.ID)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.programChipText, active && styles.programChipTextActive]}>
                    {p.TEN}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {plansError ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{plansError}</Text>
          </View>
        ) : !selectedPlan ? (
          <View style={styles.emptyCard}>
            <MaterialIcons name="event-busy" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Hiện chưa có kế hoạch đăng ký nào đang mở</Text>
            <Text style={styles.emptySub}>
              Khi nhà trường mở đợt đăng ký học phần, kế hoạch sẽ tự động xuất hiện tại đây.
            </Text>
          </View>
        ) : (
          <View style={styles.bodyPad}>
            {renderPlanSummary()}

            {/* Inline Search + Study Day Filter */}
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <MaterialIcons name="search" size={19} color="#64748B" />
                <TextInput
                  style={styles.searchInput}
                  value={filters.searchText}
                  onChangeText={(t) => setFilters((prev) => ({ ...prev, searchText: t }))}
                  placeholder="Tìm mã hoặc tên học phần..."
                  placeholderTextColor="#94A3B8"
                  returnKeyType="search"
                />
                {!!filters.searchText && (
                  <TouchableOpacity
                    onPress={() => setFilters((prev) => ({ ...prev, searchText: '' }))}
                  >
                    <MaterialIcons name="close" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.filterIconBtn,
                  filters.studyDays.length > 0 && styles.filterIconBtnActive,
                ]}
                onPress={() => setFilterModalVisible(true)}
                activeOpacity={0.75}
              >
                <MaterialIcons
                  name="tune"
                  size={19}
                  color={filters.studyDays.length > 0 ? '#FFFFFF' : '#1E3A8A'}
                />
                {filters.studyDays.length > 0 && (
                  <Text style={styles.filterIconCount}>{filters.studyDays.length}</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Quick Status Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { key: 'all', label: `Tất cả (${courseStats.all})` },
                  { key: 'available', label: `Chưa ĐK (${courseStats.available})` },
                  { key: 'registered', label: `Đã ĐK (${courseStats.registered})` },
                ] as const
              ).map((c) => {
                const active = filters.registrationMethod === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() =>
                      setFilters((prev) => ({ ...prev, registrationMethod: c.key }))
                    }
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {filters.studyDays.length > 0 && (
                <TouchableOpacity
                  style={styles.dayActiveChip}
                  onPress={() => setFilters((prev) => ({ ...prev, studyDays: [] }))}
                >
                  <Text style={styles.dayActiveChipText}>
                    Thứ: {filters.studyDays.map((d) => (d === 8 ? 'CN' : `T${d}`)).join(', ')} ×
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {/* Courses List */}
            {coursesError ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{coursesError}</Text>
              </View>
            ) : filteredCourses.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="school" size={46} color="#94A3B8" />
                <Text style={styles.emptyTitle}>
                  {filters.searchText || filters.registrationMethod !== 'all'
                    ? 'Không tìm thấy học phần phù hợp'
                    : 'Kế hoạch này chưa có học phần để đăng ký'}
                </Text>
                {(filters.searchText || filters.registrationMethod !== 'all' || filters.studyDays.length > 0) && (
                  <TouchableOpacity
                    style={styles.resetBtn}
                    onPress={() =>
                      setFilters({ studyDays: [], registrationMethod: 'all', searchText: '' })
                    }
                  >
                    <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              filteredCourses.map(renderCourseItem)
            )}
          </View>
        )}
      </ScrollView>

      {/* Plan Picker Bottom Sheet */}
      <Modal
        visible={showPlanSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPlanSheet(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={{ flex: 1, width: '100%' }} onPress={() => setShowPlanSheet(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn kế hoạch đăng ký</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setShowPlanSheet(false)}>
                <MaterialIcons name="close" size={19} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {registrationPlans.map((plan) => {
                const active = selectedPlan?.ID === plan.ID;
                return (
                  <TouchableOpacity
                    key={plan.ID}
                    style={[styles.planOption, active && styles.planOptionActive]}
                    onPress={() => selectPlan(plan)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.planOptionTitle, active && { color: '#1D4ED8' }]}>
                        {plan.TEN}
                      </Text>
                      <Text style={styles.planOptionMeta}>{planWindow(plan)}</Text>
                    </View>
                    {active && <MaterialIcons name="check-circle" size={20} color="#1D4ED8" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <CourseFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        onApplyFilter={setFilters}
        availableInstructors={NO_INSTRUCTORS}
        availableStudyDays={ALL_STUDY_DAYS}
        currentFilters={filters}
      />
      {renderFinanceModal()}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, color: '#64748B' },
  content: { flex: 1 },

  headerPlanBtn: {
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
  headerPlanText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  programRow: { paddingHorizontal: 14, paddingTop: 12, gap: 8 },
  programChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  programChipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  programChipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  programChipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  bodyPad: { paddingHorizontal: 14, paddingTop: 12 },

  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  planMetaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    marginBottom: 10,
  },
  planMetaText: { fontSize: 12, fontWeight: '600', color: '#1E3A8A', flex: 1 },
  withdrawNote: { fontSize: 11.5, color: '#D97706', fontWeight: '600', marginBottom: 8 },
  creditTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  creditMainLabel: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  creditBig: { fontSize: 24, fontWeight: '800', color: '#1E3A8A' },
  creditLimit: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  resultShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  resultShortcutText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
  creditTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 10,
  },
  creditFill: { height: '100%', borderRadius: 99 },
  financeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  financePill: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  financePillOrange: { backgroundColor: '#FFF7ED', borderColor: '#FFEDD5' },
  financePillLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  financePillVal: { fontSize: 13.5, fontWeight: '800' },

  // Search & Filters
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  searchBox: {
    flex: 1,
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
  filterIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 42,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  filterIconBtnActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  filterIconCount: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  chipsRow: { flexDirection: 'row', gap: 6, paddingBottom: 10 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#1E3A8A' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  dayActiveChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#DBEAFE',
  },
  dayActiveChipText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },

  // Course Card
  courseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  courseCardRegistered: { borderColor: '#BBF7D0', backgroundColor: '#FAFFFC' },
  courseCardExpanded: { borderColor: '#93C5FD' },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  courseTcBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseTcBoxDone: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  courseTcNum: { fontSize: 15, fontWeight: '800', color: '#1D4ED8', lineHeight: 17 },
  courseTcLbl: { fontSize: 9.5, fontWeight: '700', color: '#1D4ED8' },
  courseName: { fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  courseMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  courseCode: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  regBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  regBadgeText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  tapHint: { fontSize: 11.5, color: '#94A3B8' },

  courseBody: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    padding: 10,
  },
  loadingMini: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingMiniText: { fontSize: 13, color: '#64748B' },
  classesList: { gap: 8 },
  classesCountTitle: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginBottom: 2 },

  // Class Card
  classCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  classCardFull: { borderColor: '#FECACA', backgroundColor: '#FFFDFD' },
  classTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  className: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  classCode: { fontSize: 11.5, fontWeight: '600', color: '#2563EB', marginTop: 2 },
  feeChip: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  feeChipText: { fontSize: 12, fontWeight: '800', color: '#C2410C' },

  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  slotTrack: {
    flex: 1,
    height: 5,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  slotFill: { height: '100%', borderRadius: 99 },
  slotText: { fontSize: 11.5, fontWeight: '700' },

  classMetaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  classChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    maxWidth: '100%',
  },
  classChipText: { fontSize: 11.5, color: '#475569', flexShrink: 1 },

  classActions: { flexDirection: 'row', gap: 8 },
  detailBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  detailBtnText: { fontSize: 12.5, fontWeight: '700', color: '#1D4ED8' },
  registerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: '#059669',
  },
  registerBtnGroup: { backgroundColor: '#EA580C' },
  registerBtnDone: { backgroundColor: '#10B981', opacity: 0.7 },
  registerBtnDisabled: { backgroundColor: '#94A3B8' },
  registerBtnText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },

  // Error & Empty
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    margin: 14,
    borderRadius: 12,
    gap: 8,
  },
  errorText: { color: '#991B1B', flex: 1, fontSize: 13 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    marginHorizontal: 14,
    marginTop: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155', textAlign: 'center', marginTop: 4 },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  emptyHint: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 14 },
  resetBtn: {
    marginTop: 8,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  // Modals
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '80%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    gap: 10,
  },
  planOptionActive: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' },
  planOptionTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  planOptionMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },

  financeSection: { fontSize: 13.5, fontWeight: '700', color: '#1E3A8A', marginBottom: 6 },
  financeItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  financeTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  financeMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  financeLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  financeStrong: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  financeTag: {
    alignSelf: 'flex-start',
    marginTop: 6,
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
});

export default CourseRegistrationScreen;
