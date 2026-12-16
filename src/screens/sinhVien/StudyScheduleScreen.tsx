import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Pressable,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { scheduleService, ScheduleItem, StudentInfo } from '../../services/sinhVien/scheduleService';
import AttendanceModal from '../../components/AttendanceModal';
import attendanceService, { ClassStudent } from '../../services/sinhVien/attendanceService';
import { useTheme, useAdaptiveStyles } from '../../contexts/ThemeContext';

type FilterType = 'ALL' | 'LICHHOC' | 'LICHTHI';
type ViewMode = 'month' | 'week';

const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAY_FULL = [
  'Chủ nhật',
  'Thứ hai',
  'Thứ ba',
  'Thứ tư',
  'Thứ năm',
  'Thứ sáu',
  'Thứ bảy',
];
const MONTH_NAMES = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];
const SUBJECT_COLORS = [
  '#2563EB', // Blue
  '#0D9488', // Teal
  '#7C3AED', // Violet
  '#D97706', // Amber
  '#0284C7', // Sky
  '#059669', // Emerald
  '#DB2777', // Pink
  '#4F46E5', // Indigo
];

const pad2 = (n: number) => String(n).padStart(2, '0');

const toDateKey = (date: Date) =>
  `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;

const normalizeDateKey = (raw?: string | null): string => {
  if (!raw) return '';
  const parts = String(raw).trim().split('/');
  if (parts.length !== 3) return String(raw).trim();
  const [d, m, y] = parts.map((p) => parseInt(p, 10));
  if (!d || !m || !y) return String(raw).trim();
  return `${pad2(d)}/${pad2(m)}/${y}`;
};

const parseDateKey = (key: string): Date => {
  const [d, m, y] = key.split('/').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const getMondayOf = (date: Date): Date => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  return d;
};

const StudyScheduleScreen = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useAdaptiveStyles(baseStyles);

  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => getMondayOf(new Date()));
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  const [initialLoad, setInitialLoad] = useState(true);

  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [attendanceModalVisible, setAttendanceModalVisible] = useState(false);
  const [rosterModalVisible, setRosterModalVisible] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [classStudents, setClassStudents] = useState<ClassStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [myAbsenceInfo, setMyAbsenceInfo] = useState('');
  const [checkinKeyword, setCheckinKeyword] = useState('');
  const [checkinSaving, setCheckinSaving] = useState(false);

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);
  const currentTodayMondayKey = useMemo(() => toDateKey(getMondayOf(today)), [today]);
  const isAtCurrentPeriod =
    viewMode === 'month'
      ? calendarMonth === today.getMonth() && calendarYear === today.getFullYear() && selectedDayKey === null
      : toDateKey(currentWeekStart) === currentTodayMondayKey && selectedDayKey === null;

  useFocusEffect(
    useCallback(() => {
      if (initialLoad) {
        scheduleService.preloadScheduleData().catch(console.warn);
        setInitialLoad(false);
      }
    }, [initialLoad]),
  );

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      let scheduleData: ScheduleItem[] = [];
      let studentData: StudentInfo | null = null;

      if (viewMode === 'month') {
        // Gọi theo từng tuần T2->CN giống CongSinhVien (fetchScheduleDays) để tránh server cắt khoảng dài & dùng chung cache tuần
        const firstDay = new Date(calendarYear, calendarMonth, 1);
        const lastDay = new Date(calendarYear, calendarMonth + 1, 0);
        const weekMondays: Date[] = [];
        for (
          let cur = getMondayOf(firstDay);
          cur.getTime() <= lastDay.getTime();
          cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7)
        ) {
          weekMondays.push(cur);
        }

        const [sInfo, ...weekResults] = await Promise.all([
          scheduleService.getStudentInfo(),
          ...weekMondays.map((m) =>
            scheduleService.getWeeklySchedule(m).catch(() => [] as ScheduleItem[]),
          ),
        ]);
        studentData = sInfo;

        const seen = new Set<string>();
        const merged: ScheduleItem[] = [];
        for (const list of weekResults) {
          for (const item of Array.isArray(list) ? list : []) {
            const normKey = normalizeDateKey(item.NGAYHOC);
            const dt = parseDateKey(normKey);
            if (dt.getMonth() !== calendarMonth || dt.getFullYear() !== calendarYear) continue;
            const dedupKey = `${item.ID || item.IDLICHHOC || ''}_${normKey}_${item.GIOBATDAU}_${item.PHUTBATDAU}_${item.TENHOCPHAN}`;
            if (seen.has(dedupKey)) continue;
            seen.add(dedupKey);
            merged.push(item);
          }
        }
        scheduleData = merged;
      } else {
        const [sInfo, weekList] = await Promise.all([
          scheduleService.getStudentInfo(),
          scheduleService.getWeeklySchedule(currentWeekStart),
        ]);
        studentData = sInfo;
        scheduleData = Array.isArray(weekList) ? weekList : [];
      }

      setStudentInfo(studentData);
      setSchedules(scheduleData);
    } catch (error: any) {
      console.error('Error loading schedule:', error);
      setLoadError(error?.message || 'Không thể tải dữ liệu lịch học.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, calendarYear, calendarMonth, currentWeekStart]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await scheduleService.clearCache();
      await loadData();
    } catch (error) {
      console.error('Error refreshing:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const navigateMonth = useCallback(
    (direction: 'prev' | 'next') => {
      setSelectedDayKey(null);
      if (direction === 'next') {
        if (calendarMonth === 11) {
          setCalendarMonth(0);
          setCalendarYear((y) => y + 1);
        } else {
          setCalendarMonth((m) => m + 1);
        }
      } else {
        if (calendarMonth === 0) {
          setCalendarMonth(11);
          setCalendarYear((y) => y - 1);
        } else {
          setCalendarMonth((m) => m - 1);
        }
      }
    },
    [calendarMonth],
  );

  const navigateWeek = useCallback(
    (direction: 'prev' | 'next') => {
      const newDate = new Date(currentWeekStart);
      newDate.setDate(currentWeekStart.getDate() + (direction === 'next' ? 7 : -7));
      setCurrentWeekStart(newDate);
      setCalendarMonth(newDate.getMonth());
      setCalendarYear(newDate.getFullYear());
      setSelectedDayKey(null);

      const nextWeek = new Date(newDate);
      nextWeek.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
      scheduleService.getWeeklySchedule(nextWeek).catch(console.warn);
    },
    [currentWeekStart],
  );

  const jumpToToday = useCallback(() => {
    const now = new Date();
    setCurrentWeekStart(getMondayOf(now));
    setCalendarMonth(now.getMonth());
    setCalendarYear(now.getFullYear());
    setSelectedDayKey(null);
  }, []);

  const switchViewMode = useCallback(
    (mode: ViewMode) => {
      if (mode === viewMode) return;
      if (mode === 'week') {
        const anchor = selectedDayKey
          ? parseDateKey(selectedDayKey)
          : calendarMonth === today.getMonth() && calendarYear === today.getFullYear()
            ? today
            : new Date(calendarYear, calendarMonth, 1);
        setCurrentWeekStart(getMondayOf(anchor));
      } else {
        setCalendarMonth(currentWeekStart.getMonth());
        setCalendarYear(currentWeekStart.getFullYear());
      }
      setViewMode(mode);
    },
    [viewMode, selectedDayKey, calendarMonth, calendarYear, currentWeekStart, today],
  );

  // 7 ngày trong tuần (chế độ Tuần)
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(currentWeekStart);
      d.setDate(currentWeekStart.getDate() + i);
      return {
        date: d,
        key: toDateKey(d),
        shortLabel: WEEKDAY_SHORT[i],
        dayNum: d.getDate(),
      };
    });
  }, [currentWeekStart]);

  // Lưới lịch tháng lớn (5 hoặc 6 hàng vừa khít tháng)
  const monthCells = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const mondayFirstOffset = (firstDay.getDay() + 6) % 7;
    const totalCells = Math.ceil((mondayFirstOffset + daysInMonth) / 7) * 7;

    const gridStart = new Date(firstDay);
    gridStart.setDate(firstDay.getDate() - mondayFirstOffset);

    return Array.from({ length: totalCells }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return {
        date: d,
        key: toDateKey(d),
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === calendarMonth,
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
      };
    });
  }, [calendarYear, calendarMonth]);

  const formatWeekRange = useMemo(() => {
    const endDate = weekDays[6].date;
    const startStr = `${pad2(currentWeekStart.getDate())}/${pad2(currentWeekStart.getMonth() + 1)}`;
    const endStr = `${pad2(endDate.getDate())}/${pad2(endDate.getMonth() + 1)}`;
    return `${startStr} – ${endStr}/${endDate.getFullYear()}`;
  }, [currentWeekStart, weekDays]);

  // Chấm báo theo ngày (học / thi)
  const dayMarkers = useMemo(() => {
    const map: Record<string, { study: number; exam: number }> = {};
    schedules.forEach((s) => {
      const key = normalizeDateKey(s.NGAYHOC);
      if (!key) return;
      if (!map[key]) map[key] = { study: 0, exam: 0 };
      if (s.PHANLOAI === 'LICHTHI') map[key].exam += 1;
      else map[key].study += 1;
    });
    return map;
  }, [schedules]);

  const periodCounts = useMemo(() => {
    let study = 0;
    let exam = 0;
    schedules.forEach((s) => {
      if (s.PHANLOAI === 'LICHTHI') exam += 1;
      else study += 1;
    });
    return { total: schedules.length, study, exam };
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (filterType !== 'ALL' && s.PHANLOAI !== filterType) return false;
      if (selectedDayKey && normalizeDateKey(s.NGAYHOC) !== selectedDayKey) return false;
      return true;
    });
  }, [schedules, filterType, selectedDayKey]);

  const groupSchedulesByDay = useMemo(() => {
    const grouped: Record<string, ScheduleItem[]> = {};
    filteredSchedules.forEach((schedule) => {
      const key = normalizeDateKey(schedule.NGAYHOC);
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(schedule);
    });
    Object.keys(grouped).forEach((date) => {
      grouped[date].sort((a, b) => {
        const timeA = (a.GIOBATDAU || 0) * 60 + (a.PHUTBATDAU || 0);
        const timeB = (b.GIOBATDAU || 0) * 60 + (b.PHUTBATDAU || 0);
        return timeA - timeB;
      });
    });
    return grouped;
  }, [filteredSchedules]);

  const sortedDates = useMemo(() => {
    return Object.keys(groupSchedulesByDay).sort(
      (a, b) => parseDateKey(a).getTime() - parseDateKey(b).getTime(),
    );
  }, [groupSchedulesByDay]);

  const getScheduleColor = useCallback((schedule: ScheduleItem) => {
    if (schedule.PHANLOAI === 'LICHTHI') return '#EF4444';
    const name = schedule.TENHOCPHAN || '';
    const hash = name.split('').reduce((acc, ch) => {
      const next = (acc << 5) - acc + ch.charCodeAt(0);
      return next & next;
    }, 0);
    return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
  }, []);

  const closeDetailModal = () => {
    setModalVisible(false);
  };

  const fetchRosterForSchedule = useCallback(async (schedule: ScheduleItem, showAlertOnError = false) => {
    const idLopHocPhan = schedule.IDLOPHOCPHAN;
    const idDangKyLopHocPhan = (schedule as any).DANGKY_LOPHOCPHAN_ID;
    setLoadingStudents(true);
    try {
      const tryFetch = async (lopHocPhanId: string) => {
        const students = await attendanceService.getClassStudents(
          lopHocPhanId,
          schedule.NGAYHOC,
          '',
          schedule.GIOBATDAU || 0,
          schedule.PHUTBATDAU || 0,
          0,
        );
        return (Array.isArray(students) ? students : []) as ClassStudent[];
      };

      let students: ClassStudent[] = [];
      if (idLopHocPhan) {
        students = await tryFetch(idLopHocPhan);
      }
      if (students.length === 0 && idDangKyLopHocPhan && idDangKyLopHocPhan !== idLopHocPhan) {
        students = await tryFetch(idDangKyLopHocPhan);
      }

      setClassStudents(students);
      const me = students.find((st) => st.isMe);
      if (me?.SOBUOIVANG) setMyAbsenceInfo(me.SOBUOIVANG);
      if (me?.MATLENHNGUOIHOC) setCheckinKeyword((prev) => prev || me.MATLENHNGUOIHOC || '');
      return students;
    } catch (error) {
      console.error('Error loading students:', error);
      if (showAlertOnError) {
        Alert.alert('Lỗi', 'Không thể tải danh sách sinh viên.');
      }
      return [] as ClassStudent[];
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  const openDetailModal = (schedule: ScheduleItem) => {
    setSelectedSchedule(schedule);
    setClassStudents([]);
    setRosterSearch('');
    setMyAbsenceInfo('');
    setCheckinKeyword('');
    setModalVisible(true);
    if (schedule.PHANLOAI !== 'LICHTHI') {
      fetchRosterForSchedule(schedule, false);
    }
  };

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter((st) => {
      const fullName = `${st.QLSV_NGUOIHOC_HODEM} ${st.QLSV_NGUOIHOC_TEN}`.toLowerCase();
      return (
        fullName.includes(q) ||
        String(st.QLSV_NGUOIHOC_MASO || '').toLowerCase().includes(q)
      );
    });
  }, [classStudents, rosterSearch]);

  const handleMonthDayPress = (cell: { date: Date; key: string; isCurrentMonth: boolean }) => {
    if (!cell.isCurrentMonth) {
      setCalendarMonth(cell.date.getMonth());
      setCalendarYear(cell.date.getFullYear());
      setSelectedDayKey(cell.key);
      return;
    }
    setSelectedDayKey((prev) => (prev === cell.key ? null : cell.key));
  };

  const renderDetailModal = () => {
    if (!selectedSchedule) return null;
    const isExam = selectedSchedule.PHANLOAI === 'LICHTHI';
    const accent = getScheduleColor(selectedSchedule);

    const openClassRosterPopup = async () => {
      let list = classStudents;
      if (list.length === 0 && !loadingStudents) {
        list = await fetchRosterForSchedule(selectedSchedule, true);
      }
      if (list.length === 0) {
        Alert.alert('Thông báo', 'Chưa có danh sách sinh viên cho lớp học phần này.');
        return;
      }
      setRosterSearch('');
      setModalVisible(false);
      setTimeout(() => {
        setRosterModalVisible(true);
      }, 320);
    };

    const roomText =
      selectedSchedule.TENPHONGHOC ||
      selectedSchedule.PHONGHOC_TEN ||
      selectedSchedule.PHONGHOC_MA ||
      'Chưa cập nhật';

    const detailRows = [
      {
        icon: 'schedule',
        label: 'Thời gian',
        value: `${selectedSchedule.THUHOC || ''}${selectedSchedule.THUHOC ? ' · ' : ''}${normalizeDateKey(selectedSchedule.NGAYHOC)} (${scheduleService.formatScheduleTime(selectedSchedule)})`,
      },
      {
        icon: 'location-on',
        label: isExam ? 'Phòng thi' : 'Phòng học',
        value: roomText,
      },
      ...(selectedSchedule.TIETBATDAU || selectedSchedule.SOTIET
        ? [
            {
              icon: 'view-agenda',
              label: 'Tiết học',
              value: `Tiết ${selectedSchedule.TIETBATDAU} – ${selectedSchedule.TIETKETTHUC} (${selectedSchedule.SOTIET} tiết)`,
            },
          ]
        : []),
      ...(selectedSchedule.CATHI
        ? [{ icon: 'alarm', label: 'Ca thi', value: selectedSchedule.CATHI }]
        : []),
      {
        icon: 'person',
        label: 'Giảng viên',
        value: selectedSchedule.GIANGVIEN || 'Chưa có thông tin',
      },
      ...(selectedSchedule.DANGKY_LOPHOCPHAN_TEN || selectedSchedule.TENLOPHOCPHAN
        ? [
            {
              icon: 'class',
              label: 'Lớp học phần',
              value: selectedSchedule.DANGKY_LOPHOCPHAN_TEN || selectedSchedule.TENLOPHOCPHAN,
            },
          ]
        : []),
      ...(selectedSchedule.THUOCTINH_TEN
        ? [{ icon: 'category', label: 'Hình thức', value: selectedSchedule.THUOCTINH_TEN }]
        : []),
      ...(selectedSchedule.BAIHOC
        ? [{ icon: 'menu-book', label: 'Nội dung bài học', value: selectedSchedule.BAIHOC }]
        : []),
    ];

    const attendanceStatus = selectedSchedule.THONGTINCHUYENCAN
      ? scheduleService.getAttendanceStatus(selectedSchedule.THONGTINCHUYENCAN)
      : null;

    return (
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeDetailModal}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.sheetOverlay}>
            <Pressable style={styles.sheetBackdrop} onPress={closeDetailModal} />
            <View
              style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom + 12, 20) }]}
            >
              <View style={styles.sheetHandle} />

              <View style={styles.sheetHeader}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={styles.sheetBadgeRow}>
                    <View
                      style={[
                        styles.sheetTypePill,
                        { backgroundColor: isExam ? '#FEF2F2' : '#EFF6FF' },
                      ]}
                    >
                      <MaterialIcons
                        name={isExam ? 'assignment' : 'school'}
                        size={13}
                        color={accent}
                      />
                      <Text style={[styles.sheetTypeText, { color: accent }]}>
                        {isExam ? 'Lịch thi' : 'Lịch học'}
                      </Text>
                    </View>
                    {attendanceStatus && (
                      <View
                        style={[
                          styles.sheetTypePill,
                          { backgroundColor: `${attendanceStatus.color}18` },
                        ]}
                      >
                        <MaterialIcons
                          name={attendanceStatus.icon as any}
                          size={13}
                          color={attendanceStatus.color}
                        />
                        <Text style={[styles.sheetTypeText, { color: attendanceStatus.color }]}>
                          {attendanceStatus.label}
                        </Text>
                      </View>
                    )}
                    {!!myAbsenceInfo && !isExam && (
                      <View style={[styles.sheetTypePill, { backgroundColor: '#FEF3C7' }]}>
                        <MaterialIcons name="event-busy" size={13} color="#B45309" />
                        <Text style={[styles.sheetTypeText, { color: '#B45309' }]}>
                          Vắng: {myAbsenceInfo}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.sheetTitle}>{selectedSchedule.TENHOCPHAN}</Text>
                </View>

                <TouchableOpacity style={styles.sheetCloseBtn} onPress={closeDetailModal}>
                  <MaterialIcons name="close" size={20} color="#475569" />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 500 }}
              >
                {/* Khu vực Điểm danh & hành động nhanh đưa lên đầu cho Lịch học (không cần lướt xuống) */}
                {!isExam && (
                  <View style={{ marginBottom: 14 }}>
                    <View style={styles.checkinCard}>
                      <View style={styles.checkinTitleRow}>
                        <MaterialIcons name="qr-code-scanner" size={17} color="#15803D" />
                        <Text style={styles.checkinTitle}>Tự điểm danh bằng mật lệnh</Text>
                      </View>
                      <View style={styles.checkinInputRow}>
                        <TextInput
                          value={checkinKeyword}
                          onChangeText={setCheckinKeyword}
                          placeholder="Nhập mã giảng viên cung cấp"
                          placeholderTextColor="#94A3B8"
                          editable={!checkinSaving}
                          style={styles.checkinInput}
                        />
                        <TouchableOpacity
                          disabled={checkinSaving}
                          onPress={async () => {
                            if (!checkinKeyword.trim()) {
                              Alert.alert('Thông báo', 'Vui lòng nhập mật lệnh điểm danh');
                              return;
                            }
                            try {
                              setCheckinSaving(true);
                              const res = await attendanceService.saveSelfCheckin({
                                classListId:
                                  selectedSchedule.IDLOPHOCPHAN ||
                                  selectedSchedule.DANGKY_LOPHOCPHAN_ID ||
                                  '',
                                date: selectedSchedule.NGAYHOC,
                                hour: selectedSchedule.GIOBATDAU || 0,
                                minute: selectedSchedule.PHUTBATDAU || 0,
                                keyword: checkinKeyword.trim(),
                              });
                              if (res.success) {
                                Alert.alert('Thành công', res.message || 'Điểm danh thành công');
                                scheduleService.clearCache().then(() => loadData()).catch(() => {});
                              } else {
                                Alert.alert('Thông báo', res.message || 'Điểm danh không thành công');
                              }
                            } catch (err: any) {
                              Alert.alert('Lỗi', err?.message || 'Không thể gửi điểm danh');
                            } finally {
                              setCheckinSaving(false);
                            }
                          }}
                          style={[styles.checkinSubmitBtn, checkinSaving && { opacity: 0.6 }]}
                        >
                          {checkinSaving ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.checkinSubmitText}>Gửi</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.attendanceButton, { flex: 1 }]}
                        onPress={() => {
                          closeDetailModal();
                          setTimeout(() => {
                            setAttendanceModalVisible(true);
                          }, 340);
                        }}
                        activeOpacity={0.85}
                      >
                        <LinearGradient
                          colors={['#10B981', '#059669']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={[styles.attendanceButtonGradient, { paddingHorizontal: 12, paddingVertical: 12 }]}
                        >
                          <MaterialIcons name="fact-check" size={18} color="#FFFFFF" />
                          <Text style={[styles.attendanceButtonText, { fontSize: 13.5 }]} numberOfLines={1}>
                            KQ điểm danh
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.studentListButton, { flex: 1, marginTop: 0, paddingHorizontal: 10, paddingVertical: 12 }]}
                        onPress={openClassRosterPopup}
                        disabled={loadingStudents}
                        activeOpacity={0.8}
                      >
                        {loadingStudents ? (
                          <ActivityIndicator size="small" color="#1E40AF" />
                        ) : (
                          <MaterialIcons name="groups" size={18} color="#1E40AF" />
                        )}
                        <Text style={[styles.studentListButtonText, { fontSize: 13.5 }]} numberOfLines={1}>
                          {loadingStudents
                            ? 'Đang tải...'
                            : `DS lớp${classStudents.length > 0 ? ` (${classStudents.length})` : ''}`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={styles.detailCard}>
                  {detailRows.map((row, idx) => (
                    <View
                      key={row.label}
                      style={[
                        styles.detailRow,
                        idx < detailRows.length - 1 && styles.detailRowBorder,
                      ]}
                    >
                      <View style={[styles.detailIconBox, { backgroundColor: `${accent}14` }]}>
                        <MaterialIcons name={row.icon as any} size={17} color={accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.detailLabel}>{row.label}</Text>
                        <Text style={styles.detailValue}>{row.value}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                {isExam && (
                  <TouchableOpacity
                    style={[styles.studentListButton, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                    onPress={() => {
                      closeDetailModal();
                      setTimeout(() => {
                        navigation.navigate('ExamSchedule' as never);
                      }, 300);
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="event-note" size={20} color="#DC2626" />
                    <Text style={[styles.studentListButtonText, { color: '#DC2626' }]}>
                      Mở trang Lịch thi chi tiết
                    </Text>
                    <MaterialIcons name="chevron-right" size={20} color="#DC2626" />
                  </TouchableOpacity>
                )}

                <View style={{ height: 8 }} />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const renderRosterPopup = () => {
    if (!selectedSchedule) return null;
    return (
      <Modal
        visible={rosterModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setRosterModalVisible(false)}
      >
        <View style={styles.rosterOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setRosterModalVisible(false)}
          />
          <View style={styles.rosterPopup}>
            <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.rosterHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={styles.rosterHeaderTitleRow}>
                  <MaterialIcons name="groups" size={20} color="#FFFFFF" />
                  <Text style={styles.rosterHeaderTitle}>
                    Danh sách lớp ({classStudents.length})
                  </Text>
                </View>
                <Text style={styles.rosterHeaderSub} numberOfLines={2}>
                  {selectedSchedule.DANGKY_LOPHOCPHAN_TEN || selectedSchedule.TENHOCPHAN}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setRosterModalVisible(false)}
                style={styles.rosterCloseBtn}
              >
                <MaterialIcons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </LinearGradient>

            {/* Ô tìm kiếm sinh viên trong lớp */}
            <View style={styles.rosterSearchWrap}>
              <View style={styles.rosterSearchBox}>
                <MaterialIcons name="search" size={18} color="#94A3B8" />
                <TextInput
                  value={rosterSearch}
                  onChangeText={setRosterSearch}
                  placeholder="Tìm theo họ tên hoặc mã sinh viên..."
                  placeholderTextColor="#94A3B8"
                  style={styles.rosterSearchInput}
                />
                {!!rosterSearch && (
                  <TouchableOpacity onPress={() => setRosterSearch('')}>
                    <MaterialIcons name="close" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <FlatList
              data={filteredRoster}
              keyExtractor={(item, idx) => `${item.ID || item.QLSV_NGUOIHOC_MASO}_${idx}`}
              style={styles.rosterList}
              contentContainerStyle={styles.rosterListContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
              ListEmptyComponent={
                <View style={styles.rosterEmpty}>
                  <MaterialIcons name="person-search" size={36} color="#CBD5E1" />
                  <Text style={styles.rosterEmptyText}>Không tìm thấy sinh viên phù hợp</Text>
                </View>
              }
              renderItem={({ item, index }) => {
                const fullName = `${item.QLSV_NGUOIHOC_HODEM} ${item.QLSV_NGUOIHOC_TEN}`.trim();
                return (
                  <View
                    style={[
                      styles.rosterRow,
                      item.isMe && styles.rosterRowMe,
                    ]}
                  >
                    <View style={[styles.rosterStt, item.isMe && styles.rosterSttMe]}>
                      <Text style={[styles.rosterSttText, item.isMe && styles.rosterSttTextMe]}>
                        {index + 1}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.rosterNameRow}>
                        <Text
                          style={[styles.rosterName, item.isMe && styles.rosterNameMe]}
                          numberOfLines={1}
                        >
                          {fullName}
                        </Text>
                        {item.isMe && (
                          <View style={styles.meBadge}>
                            <Text style={styles.meBadgeText}>Bạn</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.rosterMssv}>{item.QLSV_NGUOIHOC_MASO}</Text>
                    </View>
                  </View>
                );
              }}
            />

            <View style={styles.rosterFooter}>
              <TouchableOpacity
                style={styles.rosterBackBtn}
                onPress={() => {
                  setRosterModalVisible(false);
                  setTimeout(() => setModalVisible(true), 260);
                }}
              >
                <MaterialIcons name="arrow-back" size={16} color="#1E40AF" />
                <Text style={styles.rosterBackBtnText}>Quay lại buổi học</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.rosterDoneBtn}
                onPress={() => setRosterModalVisible(false)}
              >
                <Text style={styles.rosterDoneBtnText}>Đóng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderScheduleCard = (schedule: ScheduleItem, idx: number) => {
    const isExam = schedule.PHANLOAI === 'LICHTHI';
    const accent = getScheduleColor(schedule);
    const startTime = `${pad2(schedule.GIOBATDAU || 0)}:${pad2(schedule.PHUTBATDAU || 0)}`;
    const endTime = `${pad2(schedule.GIOKETTHUC || 0)}:${pad2(schedule.PHUTKETTHUC || 0)}`;
    const room =
      schedule.TENPHONGHOC || schedule.PHONGHOC_TEN || schedule.PHONGHOC_MA || '';
    const hasPeriods = (schedule.TIETBATDAU || 0) > 0 && (schedule.TIETKETTHUC || 0) > 0;
    const attendanceStatus = schedule.THONGTINCHUYENCAN
      ? scheduleService.getAttendanceStatus(schedule.THONGTINCHUYENCAN)
      : null;

    return (
      <TouchableOpacity
        key={`${schedule.ID || schedule.IDLICHHOC || schedule.TENHOCPHAN}_${idx}`}
        style={[
          styles.card,
          { borderLeftColor: accent },
          isExam && styles.cardExam,
        ]}
        onPress={() => openDetailModal(schedule)}
        activeOpacity={0.82}
      >
        <View style={styles.cardTimeCol}>
          <Text style={[styles.cardTimeStart, { color: accent }]}>{startTime}</Text>
          <View style={[styles.cardTimeLine, { backgroundColor: `${accent}45` }]} />
          <Text style={styles.cardTimeEnd}>{endTime}</Text>
          {hasPeriods ? (
            <View style={[styles.periodPill, { backgroundColor: `${accent}14` }]}>
              <Text style={[styles.periodPillText, { color: accent }]}>
                T{schedule.TIETBATDAU}–{schedule.TIETKETTHUC}
              </Text>
            </View>
          ) : schedule.CATHI ? (
            <View style={[styles.periodPill, { backgroundColor: '#FEF2F2' }]}>
              <Text style={[styles.periodPillText, { color: '#DC2626' }]} numberOfLines={1}>
                {schedule.CATHI}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {schedule.TENHOCPHAN || '(Không tên học phần)'}
            </Text>
            {isExam ? (
              <View style={styles.examBadge}>
                <Text style={styles.examBadgeText}>THI</Text>
              </View>
            ) : schedule.THUOCTINH_TEN ? (
              <View style={styles.attrBadge}>
                <Text style={styles.attrBadgeText} numberOfLines={1}>
                  {schedule.THUOCTINH_TEN}
                </Text>
              </View>
            ) : null}
          </View>

          {!!room && (
            <View style={styles.metaRow}>
              <MaterialIcons name="location-on" size={15} color="#64748B" style={{ marginTop: 1 }} />
              <Text style={styles.metaText}>{room}</Text>
            </View>
          )}

          {!!schedule.GIANGVIEN && (
            <View style={styles.metaRow}>
              <MaterialIcons name="person" size={15} color="#64748B" style={{ marginTop: 1 }} />
              <Text style={styles.metaText} numberOfLines={1}>
                {schedule.GIANGVIEN}
              </Text>
            </View>
          )}

          {!!schedule.DANGKY_LOPHOCPHAN_TEN &&
            schedule.DANGKY_LOPHOCPHAN_TEN !== schedule.TENHOCPHAN && (
              <View style={styles.metaRow}>
                <MaterialIcons name="class" size={14} color="#94A3B8" style={{ marginTop: 1 }} />
                <Text style={styles.metaSubText} numberOfLines={1}>
                  {schedule.DANGKY_LOPHOCPHAN_TEN}
                </Text>
              </View>
            )}

          {attendanceStatus && (
            <View style={styles.cardFooterRow}>
              <View
                style={[
                  styles.attendancePill,
                  { backgroundColor: `${attendanceStatus.color}16` },
                ]}
              >
                <MaterialIcons
                  name={attendanceStatus.icon as any}
                  size={12}
                  color={attendanceStatus.color}
                />
                <Text style={[styles.attendancePillText, { color: attendanceStatus.color }]}>
                  {attendanceStatus.label}
                </Text>
              </View>
            </View>
          )}
        </View>

        <MaterialIcons name="chevron-right" size={20} color="#CBD5E1" style={{ alignSelf: 'center' }} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header Gradient tràn full đỉnh StatusBar */}
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.headerGradient, { paddingTop: Math.max(insets.top + 8, 44) }]}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerIconBtn}
            activeOpacity={0.75}
          >
            <MaterialIcons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Lịch học</Text>
            {studentInfo && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {studentInfo.QLSV_NGUOIHOC_HODEM} {studentInfo.QLSV_NGUOIHOC_TEN}
                {studentInfo.DAOTAO_LOPQUANLY_TEN ? ` · ${studentInfo.DAOTAO_LOPQUANLY_TEN}` : ''}
              </Text>
            )}
          </View>

          <View style={styles.headerRightActions}>
            {!isAtCurrentPeriod && (
              <TouchableOpacity
                style={styles.todayChipBtn}
                onPress={jumpToToday}
                activeOpacity={0.8}
              >
                <Text style={styles.todayChipText}>Hôm nay</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.headerIconBtn}
              onPress={() => switchViewMode(viewMode === 'month' ? 'week' : 'month')}
              activeOpacity={0.75}
            >
              <MaterialIcons
                name={viewMode === 'month' ? 'view-week' : 'calendar-month'}
                size={21}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Thanh chuyển chế độ Tuần / Tháng */}
        <View style={styles.modeToggleWrap}>
          {(
            [
              { key: 'week', label: 'Theo tuần', icon: 'view-week' },
              { key: 'month', label: 'Lịch tháng', icon: 'calendar-month' },
            ] as { key: ViewMode; label: string; icon: string }[]
          ).map((m) => {
            const active = viewMode === m.key;
            return (
              <TouchableOpacity
                key={m.key}
                style={[styles.modeToggleBtn, active && styles.modeToggleBtnActive]}
                onPress={() => switchViewMode(m.key)}
                activeOpacity={0.85}
              >
                <MaterialIcons
                  name={m.icon as any}
                  size={15}
                  color={active ? '#1E40AF' : 'rgba(255,255,255,0.85)'}
                />
                <Text style={[styles.modeToggleText, active && styles.modeToggleTextActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Chế độ TUẦN: thanh điều hướng + dải 7 ngày lớn */}
        {viewMode === 'week' && (
          <>
            <View style={styles.weekNavRow}>
              <TouchableOpacity
                style={styles.weekArrowBtn}
                onPress={() => navigateWeek('prev')}
                activeOpacity={0.7}
              >
                <MaterialIcons name="chevron-left" size={24} color="#FFFFFF" />
              </TouchableOpacity>

              <Text style={styles.weekRangeText}>{formatWeekRange}</Text>

              <TouchableOpacity
                style={styles.weekArrowBtn}
                onPress={() => navigateWeek('next')}
                activeOpacity={0.7}
              >
                <MaterialIcons name="chevron-right" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.weekStrip}>
              {weekDays.map((d) => {
                const isToday = d.key === todayKey;
                const isSelected = selectedDayKey === d.key;
                const marker = dayMarkers[d.key];
                const hasStudy = (marker?.study || 0) > 0;
                const hasExam = (marker?.exam || 0) > 0;

                return (
                  <TouchableOpacity
                    key={d.key}
                    style={[
                      styles.dayChip,
                      isToday && !isSelected && styles.dayChipToday,
                      isSelected && styles.dayChipSelected,
                    ]}
                    onPress={() => setSelectedDayKey((prev) => (prev === d.key ? null : d.key))}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dayChipLabel,
                        isSelected && styles.dayChipLabelSelected,
                      ]}
                    >
                      {d.shortLabel}
                    </Text>
                    <Text
                      style={[
                        styles.dayChipNum,
                        isSelected && styles.dayChipNumSelected,
                      ]}
                    >
                      {d.dayNum}
                    </Text>
                    <View style={styles.dayDotsRow}>
                      {hasStudy && (
                        <View
                          style={[
                            styles.dayDot,
                            { backgroundColor: isSelected ? '#2563EB' : '#60A5FA' },
                          ]}
                        />
                      )}
                      {hasExam && (
                        <View
                          style={[
                            styles.dayDot,
                            { backgroundColor: isSelected ? '#EF4444' : '#FCA5A5' },
                          ]}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </LinearGradient>

      {/* Nội dung cuộn chính (gồm Lịch Tháng Lớn + Bộ lọc + Danh sách buổi học) */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />
        }
      >
        {/* KHUNG LỊCH THÁNG TO FULL-WIDTH */}
        {viewMode === 'month' && (
          <View style={styles.monthCard}>
            {/* Thanh tiêu đề tháng */}
            <View style={styles.monthCardHeader}>
              <TouchableOpacity
                style={styles.monthArrowBtn}
                onPress={() => navigateMonth('prev')}
                activeOpacity={0.75}
              >
                <MaterialIcons name="chevron-left" size={26} color="#1E40AF" />
              </TouchableOpacity>

              <View style={styles.monthTitleWrap}>
                <Text style={styles.monthTitleText}>
                  {MONTH_NAMES[calendarMonth]} {calendarYear}
                </Text>
                <Text style={styles.monthSubText}>
                  {periodCounts.study} buổi học · {periodCounts.exam} ca thi
                </Text>
              </View>

              <TouchableOpacity
                style={styles.monthArrowBtn}
                onPress={() => navigateMonth('next')}
                activeOpacity={0.75}
              >
                <MaterialIcons name="chevron-right" size={26} color="#1E40AF" />
              </TouchableOpacity>
            </View>

            {/* Hàng thứ T2..CN */}
            <View style={styles.monthWeekHeader}>
              {WEEKDAY_SHORT.map((day, i) => (
                <View key={day} style={styles.monthWeekCell}>
                  <Text
                    style={[
                      styles.monthWeekText,
                      i >= 5 && styles.monthWeekTextWeekend,
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              ))}
            </View>

            {/* Lưới ngày to rõ full bề ngang */}
            <View style={styles.monthGrid}>
              {monthCells.map((cell) => {
                const isToday = cell.key === todayKey;
                const isSelected = selectedDayKey === cell.key;
                const marker = dayMarkers[cell.key];
                const hasStudy = (marker?.study || 0) > 0;
                const hasExam = (marker?.exam || 0) > 0;
                const hasAny = hasStudy || hasExam;

                return (
                  <TouchableOpacity
                    key={cell.key}
                    style={[
                      styles.monthDayCell,
                      hasAny && cell.isCurrentMonth && !isSelected && styles.monthDayCellHasEvent,
                      isToday && !isSelected && styles.monthDayCellToday,
                      isSelected && styles.monthDayCellSelected,
                    ]}
                    onPress={() => handleMonthDayPress(cell)}
                    activeOpacity={0.72}
                  >
                    <Text
                      style={[
                        styles.monthDayNum,
                        cell.isWeekend && cell.isCurrentMonth && styles.monthDayNumWeekend,
                        !cell.isCurrentMonth && styles.monthDayNumOther,
                        isToday && !isSelected && styles.monthDayNumToday,
                        isSelected && styles.monthDayNumSelected,
                      ]}
                    >
                      {cell.dayNum}
                    </Text>

                    <View style={styles.monthDotsRow}>
                      {hasStudy && (
                        <View
                          style={[
                            styles.monthDot,
                            { backgroundColor: isSelected ? '#93C5FD' : '#2563EB' },
                          ]}
                        />
                      )}
                      {hasExam && (
                        <View
                          style={[
                            styles.monthDot,
                            { backgroundColor: isSelected ? '#FCA5A5' : '#EF4444' },
                          ]}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Chú thích nhỏ dưới lịch */}
            <View style={styles.monthFooter}>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
                  <Text style={styles.legendText}>Lịch học</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
                  <Text style={styles.legendText}>Lịch thi</Text>
                </View>
              </View>
              {selectedDayKey ? (
                <TouchableOpacity onPress={() => setSelectedDayKey(null)}>
                  <Text style={styles.monthResetLink}>Xem cả tháng</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.monthHintText}>Chạm ngày để lọc</Text>
              )}
            </View>
          </View>
        )}

        {/* Bộ lọc Tất cả / Lịch học / Lịch thi */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterBarContent}
        >
          {(
            [
              { key: 'ALL', label: 'Tất cả', count: periodCounts.total },
              { key: 'LICHHOC', label: 'Lịch học', count: periodCounts.study },
              { key: 'LICHTHI', label: 'Lịch thi', count: periodCounts.exam },
            ] as { key: FilterType; label: string; count: number }[]
          ).map((tab) => {
            const active = filterType === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.filterChip,
                  active &&
                    (tab.key === 'LICHTHI' ? styles.filterChipExamActive : styles.filterChipActive),
                ]}
                onPress={() => setFilterType(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.filterCountBadge,
                    active && styles.filterCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterCountText,
                      active && styles.filterCountTextActive,
                    ]}
                  >
                    {tab.count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}

          {selectedDayKey && (
            <TouchableOpacity
              style={styles.clearDayChip}
              onPress={() => setSelectedDayKey(null)}
              activeOpacity={0.8}
            >
              <Text style={styles.clearDayChipText}>Ngày {selectedDayKey.slice(0, 5)}</Text>
              <MaterialIcons name="close" size={14} color="#1E40AF" />
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Danh sách lịch */}
        <View style={styles.listWrap}>
          {loading ? (
            <View style={styles.skeletonWrap}>
              {[1, 2].map((k) => (
                <View key={k} style={styles.skeletonCard}>
                  <View style={styles.skeletonTime} />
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
              <Text style={styles.emptyTitle}>Không tải được lịch học</Text>
              <Text style={styles.emptySubtitle}>{loadError}</Text>
              <TouchableOpacity style={styles.emptyPrimaryBtn} onPress={loadData}>
                <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
                <Text style={styles.emptyPrimaryBtnText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : sortedDates.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="event-available" size={34} color="#2563EB" />
              </View>
              <Text style={styles.emptyTitle}>
                {selectedDayKey
                  ? `Ngày ${selectedDayKey.slice(0, 5)} không có lịch`
                  : filterType === 'LICHTHI'
                    ? `Không có lịch thi trong ${viewMode === 'month' ? 'tháng này' : 'tuần này'}`
                    : filterType === 'LICHHOC'
                      ? `Không có lịch học trong ${viewMode === 'month' ? 'tháng này' : 'tuần này'}`
                      : `${viewMode === 'month' ? 'Tháng này' : 'Tuần này'} bạn không có lịch`}
              </Text>
              <Text style={styles.emptySubtitle}>
                {selectedDayKey && schedules.length > 0
                  ? `${viewMode === 'month' ? 'Tháng này' : 'Tuần này'} có ${schedules.length} lịch ở các ngày có chấm màu.`
                  : 'Hãy chuyển sang tháng/tuần khác để kiểm tra lịch học của bạn.'}
              </Text>
              <View style={styles.emptyActionsRow}>
                {selectedDayKey ? (
                  <TouchableOpacity
                    style={styles.emptyPrimaryBtn}
                    onPress={() => setSelectedDayKey(null)}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>
                      {viewMode === 'month' ? 'Xem cả tháng' : 'Xem cả tuần'}
                    </Text>
                  </TouchableOpacity>
                ) : filterType !== 'ALL' ? (
                  <TouchableOpacity
                    style={styles.emptyPrimaryBtn}
                    onPress={() => setFilterType('ALL')}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>Xem tất cả</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.emptyGhostBtn}
                      onPress={() =>
                        viewMode === 'month' ? navigateMonth('prev') : navigateWeek('prev')
                      }
                    >
                      <MaterialIcons name="chevron-left" size={18} color="#1E40AF" />
                      <Text style={styles.emptyGhostBtnText}>
                        {viewMode === 'month' ? 'Tháng trước' : 'Tuần trước'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.emptyPrimaryBtn}
                      onPress={() =>
                        viewMode === 'month' ? navigateMonth('next') : navigateWeek('next')
                      }
                    >
                      <Text style={styles.emptyPrimaryBtnText}>
                        {viewMode === 'month' ? 'Tháng sau' : 'Tuần sau'}
                      </Text>
                      <MaterialIcons name="chevron-right" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          ) : (
            sortedDates.map((dateKey) => {
              const dayItems = groupSchedulesByDay[dateKey];
              const dateObj = parseDateKey(dateKey);
              const dayName = WEEKDAY_FULL[dateObj.getDay()];
              const isToday = dateKey === todayKey;

              return (
                <View key={dateKey} style={styles.dayGroup}>
                  <View style={styles.dayGroupHeader}>
                    <View style={styles.dayGroupLeft}>
                      <View
                        style={[
                          styles.dayDateBadge,
                          isToday && styles.dayDateBadgeToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayDateNum,
                            isToday && styles.dayDateNumToday,
                          ]}
                        >
                          {pad2(dateObj.getDate())}
                        </Text>
                        <Text
                          style={[
                            styles.dayDateMon,
                            isToday && styles.dayDateMonToday,
                          ]}
                        >
                          TH{dateObj.getMonth() + 1}
                        </Text>
                      </View>
                      <View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.dayGroupTitle}>{dayName}</Text>
                          {isToday && (
                            <View style={styles.todayPill}>
                              <Text style={styles.todayPillText}>Hôm nay</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.dayGroupDate}>{dateKey}</Text>
                      </View>
                    </View>

                    <View style={styles.dayCountPill}>
                      <Text style={styles.dayCountText}>{dayItems.length} buổi</Text>
                    </View>
                  </View>

                  <View style={{ gap: 12 }}>
                    {dayItems.map((item, idx) => renderScheduleCard(item, idx))}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {renderDetailModal()}
      {renderRosterPopup()}

      <AttendanceModal
        visible={attendanceModalVisible}
        onClose={() => setAttendanceModalVisible(false)}
        lopHocPhanId={
          selectedSchedule?.IDLOPHOCPHAN ||
          (selectedSchedule as any)?.DANGKY_LOPHOCPHAN_ID ||
          ''
        }
        lopHocPhanTen={
          selectedSchedule?.DANGKY_LOPHOCPHAN_TEN ||
          selectedSchedule?.TENHOCPHAN ||
          ''
        }
        ngayHoc={selectedSchedule?.NGAYHOC ?? ''}
      />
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
    paddingBottom: 14,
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
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayChipBtn: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  todayChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Mode Toggle (Tháng / Tuần)
  modeToggleWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    padding: 3,
    marginTop: 12,
    gap: 4,
  },
  modeToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 11,
  },
  modeToggleBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  modeToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.88)',
  },
  modeToggleTextActive: {
    color: '#1E40AF',
  },

  // Week Strip (Chế độ Tuần - phóng to rõ)
  weekNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 10,
  },
  weekArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRangeText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 5,
  },
  dayChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  dayChipToday: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  dayChipSelected: {
    backgroundColor: '#FFFFFF',
  },
  dayChipLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  dayChipLabelSelected: {
    color: '#1E40AF',
  },
  dayChipNum: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 3,
  },
  dayChipNumSelected: {
    color: '#1E3A8A',
  },
  dayDotsRow: {
    flexDirection: 'row',
    gap: 4,
    height: 7,
    marginTop: 4,
    alignItems: 'center',
  },
  dayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  // BIG Full-Width Month Calendar Card
  monthCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  monthCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  monthArrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: {
    alignItems: 'center',
  },
  monthTitleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  monthSubText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  monthWeekHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
    marginBottom: 6,
  },
  monthWeekCell: {
    width: '14.285%',
    alignItems: 'center',
  },
  monthWeekText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  monthWeekTextWeekend: {
    color: '#DC2626',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthDayCell: {
    width: '14.285%',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginVertical: 2,
  },
  monthDayCellHasEvent: {
    backgroundColor: '#F8FAFC',
  },
  monthDayCellToday: {
    backgroundColor: '#DBEAFE',
    borderWidth: 1.5,
    borderColor: '#2563EB',
  },
  monthDayCellSelected: {
    backgroundColor: '#1E40AF',
  },
  monthDayNum: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  monthDayNumWeekend: {
    color: '#DC2626',
  },
  monthDayNumOther: {
    color: '#CBD5E1',
    fontWeight: '500',
  },
  monthDayNumToday: {
    color: '#1E40AF',
    fontWeight: '800',
  },
  monthDayNumSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  monthDotsRow: {
    flexDirection: 'row',
    gap: 4,
    height: 8,
    marginTop: 3,
    alignItems: 'center',
  },
  monthDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  monthFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 10,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  monthHintText: {
    fontSize: 11.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  monthResetLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },

  // Filter Bar
  filterScroll: {
    marginTop: 12,
    flexGrow: 0,
  },
  filterBarContent: {
    paddingHorizontal: 14,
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
  filterChipExamActive: {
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
  clearDayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 20,
  },
  clearDayChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },

  // Scroll & Day Groups
  scroll: { flex: 1 },
  scrollContent: {},
  listWrap: {
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  dayGroup: {
    marginBottom: 20,
  },
  dayGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayGroupLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayDateBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDateBadgeToday: {
    backgroundColor: '#1E40AF',
    borderColor: '#1E40AF',
  },
  dayDateNum: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 18,
  },
  dayDateNumToday: { color: '#FFFFFF' },
  dayDateMon: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  dayDateMonToday: { color: '#BFDBFE' },
  dayGroupTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  dayGroupDate: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 1,
  },
  todayPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  todayPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  dayCountPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  dayCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },

  // Modern Schedule Card (to thoáng hơn)
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderLeftWidth: 4.5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardExam: {
    backgroundColor: '#FFFDFD',
    borderColor: '#FECACA',
  },
  cardTimeCol: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTimeStart: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  cardTimeLine: {
    width: 2,
    height: 14,
    borderRadius: 1,
    marginVertical: 3,
  },
  cardTimeEnd: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  periodPill: {
    marginTop: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    maxWidth: 66,
  },
  periodPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  cardDivider: {
    width: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 22,
  },
  examBadge: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  examBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.3,
  },
  attrBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    maxWidth: 92,
  },
  attrBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
  },
  metaSubText: {
    flex: 1,
    fontSize: 12.5,
    color: '#94A3B8',
    lineHeight: 17,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  attendancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  attendancePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  // Skeleton
  skeletonWrap: { gap: 12 },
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
  skeletonTime: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineLg: {
    width: '78%',
    height: 16,
    borderRadius: 7,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineMd: {
    width: '58%',
    height: 13,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  skeletonLineSm: {
    width: '40%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },

  // Empty & Error
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: 'center',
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
  emptyActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E40AF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyPrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyGhostBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E40AF',
  },

  // Bottom Sheet Detail Modal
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
    maxHeight: '88%',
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
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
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
  studentListButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  studentListButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E40AF',
  },
  // Popup Danh sách lớp
  rosterOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  rosterPopup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    width: '100%',
    maxHeight: '85%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  rosterHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  rosterHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rosterHeaderTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  rosterHeaderSub: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
    lineHeight: 17,
  },
  rosterCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rosterSearchWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  rosterSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  rosterSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    padding: 0,
  },
  rosterList: {
    flexGrow: 0,
    maxHeight: 420,
  },
  rosterListContent: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#F8FAFC',
    borderRadius: 13,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rosterRowMe: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  rosterStt: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rosterSttMe: {
    backgroundColor: '#1E40AF',
  },
  rosterSttText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  rosterSttTextMe: {
    color: '#FFFFFF',
  },
  rosterNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rosterName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  rosterNameMe: {
    color: '#1E3A8A',
  },
  meBadge: {
    backgroundColor: '#1E40AF',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  meBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  rosterMssv: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  rosterEmpty: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  rosterEmptyText: {
    fontSize: 13.5,
    color: '#64748B',
  },
  rosterFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  rosterBackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingVertical: 11,
    borderRadius: 12,
  },
  rosterBackBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  rosterDoneBtn: {
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
  },
  rosterDoneBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },

  checkinCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  checkinTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  checkinTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#166534',
  },
  checkinInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  checkinInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0F172A',
  },
  checkinSubmitBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkinSubmitText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
  attendanceButton: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  attendanceButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 8,
  },
  attendanceButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default StudyScheduleScreen;
