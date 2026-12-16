import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  gradeService,
  GradeResponse,
  SemesterGrade,
  GradeItem,
  ComponentScoreItem,
} from '../../services/sinhVien/gradeService';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';

interface GradeTableProps {
  gradeData: GradeResponse | null;
}

type StatusFilter = 'all' | 'passed' | 'failed' | 'A' | 'B' | 'CDF';

const normalizeText = (s: string) =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const formatShortSemester = (namHoc: string, hocKy: number) => {
  const parts = (namHoc || '').replace('_', '-').split('-');
  if (parts.length === 2 && parts[0].length === 4 && parts[1].length === 4) {
    return `HK${hocKy} ${parts[0].slice(2)}-${parts[1].slice(2)}`;
  }
  return `HK${hocKy} ${namHoc.replace('_', '-')}`;
};

const formatFullYear = (namHoc: string) => (namHoc || '').replace('_', '-');

const GradeTable: React.FC<GradeTableProps> = ({ gradeData }) => {
  const styles = useAdaptiveStyles(baseStyles);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedSemKey, setSelectedSemKey] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [expandedSemesters, setExpandedSemesters] = useState<Set<string>>(new Set());

  // Detail modal + Điểm thành phần
  const [selectedSubject, setSelectedSubject] = useState<{
    item: GradeItem;
    semesterLabel: string;
  } | null>(null);
  const [componentScores, setComponentScores] = useState<ComponentScoreItem[]>([]);
  const [loadingComponents, setLoadingComponents] = useState(false);
  const [componentError, setComponentError] = useState('');

  const semesters = gradeData?.DANHSACH_HOCKY || [];

  // Mặc định mở học kỳ mới nhất
  useEffect(() => {
    const first = semesters[0];
    if (first) {
      setExpandedSemesters((prev) =>
        prev.size > 0 ? prev : new Set([`${first.NAMHOC}-${first.HOCKY}`]),
      );
    }
  }, [gradeData]);

  // Đếm tổng số lượng cho từng chip lọc (theo kỳ đang chọn)
  const filterCounts = useMemo(() => {
    const baseSemesters =
      selectedSemKey === 'ALL'
        ? semesters
        : semesters.filter((s) => `${s.NAMHOC}-${s.HOCKY}` === selectedSemKey);

    let all = 0;
    let passed = 0;
    let failed = 0;
    let A = 0;
    let B = 0;
    let CDF = 0;

    baseSemesters.forEach((sem) => {
      sem.DANHSACHDIEM.forEach((it) => {
        all++;
        const st = gradeService.getPassStatus(it.DANHGIA);
        const letter = (it.DIEMCHU || '').trim().toUpperCase();
        if (st.passed === true) passed++;
        else if (st.passed === false || letter === 'F') failed++;

        if (letter.startsWith('A')) A++;
        else if (letter.startsWith('B')) B++;
        else if (letter.startsWith('C') || letter.startsWith('D') || letter === 'F') CDF++;
      });
    });

    return { all, passed, failed, A, B, CDF };
  }, [semesters, selectedSemKey]);

  const isFiltering = searchQuery.trim().length > 0 || statusFilter !== 'all';

  // Lọc danh sách học kỳ & môn học
  const filteredSemesters = useMemo(() => {
    const q = normalizeText(searchQuery);
    const targetSemesters =
      selectedSemKey === 'ALL'
        ? semesters
        : semesters.filter((s) => `${s.NAMHOC}-${s.HOCKY}` === selectedSemKey);

    return targetSemesters
      .map((sem) => {
        const matchedItems = sem.DANHSACHDIEM.filter((it) => {
          if (q) {
            const hay = normalizeText(`${it.MAHOCPHAN} ${it.TENHOCPHAN}`);
            if (!hay.includes(q)) return false;
          }
          if (statusFilter !== 'all') {
            const st = gradeService.getPassStatus(it.DANHGIA);
            const letter = (it.DIEMCHU || '').trim().toUpperCase();
            if (statusFilter === 'passed' && st.passed !== true) return false;
            if (statusFilter === 'failed' && !(st.passed === false || letter === 'F')) return false;
            if (statusFilter === 'A' && !letter.startsWith('A')) return false;
            if (statusFilter === 'B' && !letter.startsWith('B')) return false;
            if (
              statusFilter === 'CDF' &&
              !(letter.startsWith('C') || letter.startsWith('D') || letter === 'F')
            ) {
              return false;
            }
          }
          return true;
        });

        return { ...sem, DANHSACHDIEM: matchedItems };
      })
      .filter((sem) => sem.DANHSACHDIEM.length > 0 || (!isFiltering && selectedSemKey !== 'ALL'));
  }, [semesters, selectedSemKey, searchQuery, statusFilter, isFiltering]);

  const totalMatchedCount = useMemo(
    () => filteredSemesters.reduce((sum, s) => sum + s.DANHSACHDIEM.length, 0),
    [filteredSemesters],
  );

  const toggleSemester = (key: string) => {
    setExpandedSemesters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allExpanded =
    filteredSemesters.length > 0 &&
    filteredSemesters.every((s) => expandedSemesters.has(`${s.NAMHOC}-${s.HOCKY}`));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedSemesters(new Set());
    } else {
      setExpandedSemesters(
        new Set(filteredSemesters.map((s) => `${s.NAMHOC}-${s.HOCKY}`)),
      );
    }
  };

  const openSubjectDetail = async (item: GradeItem, semesterLabel: string) => {
    setSelectedSubject({ item, semesterLabel });
    setComponentScores([]);
    setComponentError('');

    if (!item.ID) return;
    setLoadingComponents(true);
    try {
      const list = await gradeService.getComponentScores(item.ID);
      setComponentScores(list);
    } catch (err: any) {
      setComponentError(err?.message || 'Không tải được điểm thành phần.');
    } finally {
      setLoadingComponents(false);
    }
  };

  // Nhóm điểm thành phần theo cặp (Lần học, Lần thi)
  const groupedComponents = useMemo(() => {
    const map = new Map<string, { attempt: string; examAttempt: string; items: ComponentScoreItem[] }>();
    componentScores.forEach((c) => {
      const key = `${c.attempt}-${c.examAttempt}`;
      if (!map.has(key)) {
        map.set(key, { attempt: c.attempt, examAttempt: c.examAttempt, items: [] });
      }
      map.get(key)!.items.push(c);
    });
    return Array.from(map.values());
  }, [componentScores]);

  if (!gradeData) return null;

  const renderSubjectCard = (item: GradeItem, semesterLabel: string, index: number) => {
    const gradeColor = gradeService.getGradeColor(item.DIEMCHU);
    const passStatus = gradeService.getPassStatus(item.DANHGIA);
    const isFailed = passStatus.passed === false || (item.DIEMCHU || '').trim().toUpperCase() === 'F';

    return (
      <TouchableOpacity
        key={`${item.ID || item.MAHOCPHAN}_${index}`}
        style={[styles.subjectCard, isFailed && styles.subjectCardFailed]}
        onPress={() => openSubjectDetail(item, semesterLabel)}
        activeOpacity={0.72}
      >
        {/* Left letter badge */}
        <View
          style={[
            styles.letterBox,
            { backgroundColor: `${gradeColor}16`, borderColor: `${gradeColor}40` },
          ]}
        >
          <Text style={[styles.letterText, { color: gradeColor }]}>
            {item.DIEMCHU && item.DIEMCHU !== '-' ? item.DIEMCHU : '--'}
          </Text>
        </View>

        {/* Middle subject info */}
        <View style={styles.subjectMiddle}>
          <Text style={styles.subjectName} numberOfLines={2}>
            {item.TENHOCPHAN}
          </Text>
          <View style={styles.subjectMetaRow}>
            <Text style={styles.subjectCode}>{item.MAHOCPHAN}</Text>
            <Text style={styles.dot}>·</Text>
            <Text style={styles.subjectMeta}>{item.SOTINCHI} TC</Text>
            {(item.LANHOC > 1 || item.LANTHI > 1) && (
              <>
                <Text style={styles.dot}>·</Text>
                <Text style={[styles.subjectMeta, { color: '#D97706', fontWeight: '600' }]}>
                  Học L{item.LANHOC}/Thi L{item.LANTHI}
                </Text>
              </>
            )}
          </View>
          <View style={styles.subjectBottomRow}>
            {!!passStatus.text && (
              <View
                style={[
                  styles.statusChip,
                  { backgroundColor: `${passStatus.color}16` },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: passStatus.color }]} />
                <Text style={[styles.statusChipText, { color: passStatus.color }]}>
                  {passStatus.text}
                </Text>
              </View>
            )}
            {!!item.GHICHU && (
              <Text style={styles.notePreview} numberOfLines={1}>
                {item.GHICHU}
              </Text>
            )}
          </View>
        </View>

        {/* Right score */}
        <View style={styles.scoreCol}>
          <Text style={[styles.score10, { color: isFailed ? '#DC2626' : '#0F172A' }]}>
            {gradeService.formatGrade(item.DIEMHE10)}
          </Text>
          <Text style={styles.score4}>
            H4: {gradeService.formatGrade(item.DIEMHE4)}
          </Text>
        </View>

        <MaterialIcons name="chevron-right" size={18} color="#CBD5E1" />
      </TouchableOpacity>
    );
  };

  const renderClassicTable = (semester: SemesterGrade, semesterLabel: string) => (
    <View style={styles.tableWrapper}>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 42 }]}>STT</Text>
            <Text style={[styles.th, { width: 92, textAlign: 'left' }]}>Mã HP</Text>
            <Text style={[styles.th, { width: 185, textAlign: 'left' }]}>Tên học phần</Text>
            <Text style={[styles.th, { width: 48 }]}>TC</Text>
            <Text style={[styles.th, { width: 60 }]}>Điểm 10</Text>
            <Text style={[styles.th, { width: 56 }]}>Hệ 4</Text>
            <Text style={[styles.th, { width: 58 }]}>Chữ</Text>
            <Text style={[styles.th, { width: 90 }]}>Đánh giá</Text>
          </View>
          {semester.DANHSACHDIEM.map((item, idx) => {
            const gradeColor = gradeService.getGradeColor(item.DIEMCHU);
            const passStatus = gradeService.getPassStatus(item.DANHGIA);
            return (
              <TouchableOpacity
                key={`${item.ID || item.MAHOCPHAN}_${idx}`}
                style={[styles.tr, idx % 2 === 1 && styles.trAlt]}
                onPress={() => openSubjectDetail(item, semesterLabel)}
                activeOpacity={0.7}
              >
                <Text style={[styles.td, { width: 42, textAlign: 'center' }]}>{idx + 1}</Text>
                <Text style={[styles.td, { width: 92, color: '#1D4ED8', fontWeight: '600' }]}>
                  {item.MAHOCPHAN}
                </Text>
                <Text style={[styles.td, { width: 185 }]} numberOfLines={2}>
                  {item.TENHOCPHAN}
                </Text>
                <Text style={[styles.td, { width: 48, textAlign: 'center' }]}>{item.SOTINCHI}</Text>
                <Text style={[styles.td, { width: 60, textAlign: 'center', fontWeight: '700' }]}>
                  {gradeService.formatGrade(item.DIEMHE10)}
                </Text>
                <Text style={[styles.td, { width: 56, textAlign: 'center' }]}>
                  {gradeService.formatGrade(item.DIEMHE4)}
                </Text>
                <View style={{ width: 58, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={[styles.miniGradeBadge, { backgroundColor: gradeColor }]}>
                    <Text style={styles.miniGradeText}>{item.DIEMCHU}</Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.td,
                    { width: 90, textAlign: 'center', color: passStatus.color, fontWeight: '600' },
                  ]}
                  numberOfLines={1}
                >
                  {passStatus.text}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );

  const renderSemester = (semester: SemesterGrade) => {
    const key = `${semester.NAMHOC}-${semester.HOCKY}`;
    const isExpanded =
      selectedSemKey !== 'ALL' || isFiltering || expandedSemesters.has(key);
    const semesterLabel = `Học kỳ ${semester.HOCKY} · ${formatFullYear(semester.NAMHOC)}`;

    return (
      <View key={key} style={styles.semesterCard}>
        <TouchableOpacity
          style={styles.semesterHeader}
          onPress={() => toggleSemester(key)}
          activeOpacity={0.75}
        >
          <View style={styles.semesterHeaderLeft}>
            <View style={styles.semIconBox}>
              <MaterialIcons name="school" size={18} color="#1D4ED8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.semesterTitle}>
                HK{semester.HOCKY} · {formatFullYear(semester.NAMHOC)}
              </Text>
              <Text style={styles.semesterSubtitle}>
                {semester.DANHSACHDIEM.length} học phần · {semester.TONGSO_TINCHI} TC
              </Text>
            </View>
          </View>

          <View style={styles.semesterHeaderRight}>
            {semester.DIEMTRUNGBINH_HE4 > 0 && (
              <View style={styles.semGpaBadge}>
                <Text style={styles.semGpaLabel}>GPA</Text>
                <Text style={styles.semGpaValue}>
                  {gradeService.formatGrade(semester.DIEMTRUNGBINH_HE4)}
                </Text>
              </View>
            )}
            <MaterialIcons
              name={isExpanded ? 'expand-less' : 'expand-more'}
              size={22}
              color="#64748B"
            />
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.semesterBody}>
            {/* Compact 4-metric strip */}
            <View style={styles.semStatsStrip}>
              <View style={styles.semStatPill}>
                <Text style={styles.semStatLabel}>TB Hệ 10</Text>
                <Text style={styles.semStatVal}>
                  {gradeService.formatGrade(semester.DIEMTRUNGBINH_HE10)}
                </Text>
              </View>
              <View style={styles.semStatDivider} />
              <View style={styles.semStatPill}>
                <Text style={styles.semStatLabel}>TB Hệ 4</Text>
                <Text style={[styles.semStatVal, { color: '#1D4ED8' }]}>
                  {gradeService.formatGrade(semester.DIEMTRUNGBINH_HE4)}
                </Text>
              </View>
              <View style={styles.semStatDivider} />
              <View style={styles.semStatPill}>
                <Text style={styles.semStatLabel}>TL Hệ 4</Text>
                <Text style={[styles.semStatVal, { color: '#059669' }]}>
                  {gradeService.formatGrade(semester.DIEMTRUNGBINH_TICHLUY_HE4)}
                </Text>
              </View>
              <View style={styles.semStatDivider} />
              <View style={styles.semStatPill}>
                <Text style={styles.semStatLabel}>TC Tích lũy</Text>
                <Text style={styles.semStatVal}>{semester.SOTINCHI_TICHLUY}</Text>
              </View>
            </View>

            {viewMode === 'card' ? (
              <View style={styles.cardsList}>
                {semester.DANHSACHDIEM.map((item, idx) =>
                  renderSubjectCard(item, semesterLabel, idx),
                )}
              </View>
            ) : (
              renderClassicTable(semester, semesterLabel)
            )}
          </View>
        )}
      </View>
    );
  };

  const filterChips: { key: StatusFilter; label: string; count: number; danger?: boolean }[] = [
    { key: 'all', label: 'Tất cả', count: filterCounts.all },
    { key: 'passed', label: 'Đạt', count: filterCounts.passed },
    { key: 'failed', label: 'Chưa đạt', count: filterCounts.failed, danger: filterCounts.failed > 0 },
    { key: 'A', label: 'Điểm A', count: filterCounts.A },
    { key: 'B', label: 'Điểm B', count: filterCounts.B },
    { key: 'CDF', label: 'C / D / F', count: filterCounts.CDF },
  ];

  return (
    <View style={styles.container}>
      {/* Search + Mode Switch */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={19} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Tìm môn học, mã học phần..."
            placeholderTextColor="#94A3B8"
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <MaterialIcons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.modeBtn}
          onPress={() => setViewMode((m) => (m === 'card' ? 'table' : 'card'))}
          activeOpacity={0.75}
        >
          <MaterialIcons
            name={viewMode === 'card' ? 'table-chart' : 'view-agenda'}
            size={19}
            color="#1E3A8A"
          />
        </TouchableOpacity>
      </View>

      {/* Quick Semester Chips */}
      {semesters.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.semChipsRow}
        >
          <TouchableOpacity
            style={[styles.semChip, selectedSemKey === 'ALL' && styles.semChipActive]}
            onPress={() => setSelectedSemKey('ALL')}
            activeOpacity={0.75}
          >
            <Text style={[styles.semChipText, selectedSemKey === 'ALL' && styles.semChipTextActive]}>
              Tất cả kỳ ({semesters.length})
            </Text>
          </TouchableOpacity>
          {semesters.map((s) => {
            const k = `${s.NAMHOC}-${s.HOCKY}`;
            const active = selectedSemKey === k;
            return (
              <TouchableOpacity
                key={k}
                style={[styles.semChip, active && styles.semChipActive]}
                onPress={() => setSelectedSemKey(k)}
                activeOpacity={0.75}
              >
                <Text style={[styles.semChipText, active && styles.semChipTextActive]}>
                  {formatShortSemester(s.NAMHOC, s.HOCKY)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Status / Letter Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChipsRow}
      >
        {filterChips.map((chip) => {
          const active = statusFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              style={[
                styles.filterChip,
                active && (chip.danger ? styles.filterChipDangerActive : styles.filterChipActive),
              ]}
              onPress={() => setStatusFilter(chip.key)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.filterChipText,
                  chip.danger && !active && { color: '#DC2626' },
                  active && styles.filterChipTextActive,
                ]}
              >
                {chip.label} ({chip.count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Toolbar hint + expand all */}
      <View style={styles.toolbarRow}>
        <Text style={styles.toolbarHint}>
          Hiển thị {totalMatchedCount} học phần · Chạm môn để xem điểm thành phần
        </Text>
        {selectedSemKey === 'ALL' && !isFiltering && filteredSemesters.length > 1 && (
          <TouchableOpacity onPress={toggleExpandAll} activeOpacity={0.7}>
            <Text style={styles.expandAllText}>
              {allExpanded ? 'Thu gọn' : 'Mở tất cả'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Semesters List */}
      {filteredSemesters.length === 0 ? (
        <View style={styles.emptyBox}>
          <MaterialIcons name="search-off" size={44} color="#94A3B8" />
          <Text style={styles.emptyTitle}>Không tìm thấy học phần phù hợp</Text>
          <Text style={styles.emptySub}>Thử đổi từ khóa hoặc xóa bộ lọc đang chọn</Text>
          {(searchQuery.length > 0 || statusFilter !== 'all' || selectedSemKey !== 'ALL') && (
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setSelectedSemKey('ALL');
              }}
            >
              <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        filteredSemesters.map((semester) => renderSemester(semester))
      )}

      {/* Subject Detail & Component Scores Bottom Sheet */}
      <Modal
        visible={!!selectedSubject}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSubject(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={{ flex: 1, width: '100%' }}
            onPress={() => setSelectedSubject(null)}
          />
          {selectedSubject && (() => {
            const { item, semesterLabel } = selectedSubject;
            const gradeColor = gradeService.getGradeColor(item.DIEMCHU);
            const passStatus = gradeService.getPassStatus(item.DANHGIA);

            return (
              <View style={styles.sheet}>
                <View style={styles.sheetHandle} />

                {/* Sheet Header */}
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.sheetBadgesRow}>
                      <View style={styles.codePill}>
                        <Text style={styles.codePillText}>{item.MAHOCPHAN}</Text>
                      </View>
                      <View style={styles.tcPill}>
                        <Text style={styles.tcPillText}>{item.SOTINCHI} tín chỉ</Text>
                      </View>
                      {!!passStatus.text && (
                        <View
                          style={[
                            styles.statusChip,
                            { backgroundColor: `${passStatus.color}18` },
                          ]}
                        >
                          <Text style={[styles.statusChipText, { color: passStatus.color }]}>
                            {passStatus.text}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.sheetTitle}>{item.TENHOCPHAN}</Text>
                    <Text style={styles.sheetSub}>{semesterLabel}</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => setSelectedSubject(null)}
                  >
                    <MaterialIcons name="close" size={20} color="#475569" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={styles.sheetScroll}
                  contentContainerStyle={{ paddingBottom: 24 }}
                  showsVerticalScrollIndicator={false}
                >
                  {/* 4 Key Score Boxes */}
                  <View style={styles.detailScoreRow}>
                    <View style={styles.detailScoreBox}>
                      <Text style={styles.detailScoreLabel}>Điểm hệ 10</Text>
                      <Text style={styles.detailScoreVal}>
                        {gradeService.formatGrade(item.DIEMHE10)}
                      </Text>
                    </View>
                    <View style={styles.detailScoreBox}>
                      <Text style={styles.detailScoreLabel}>Điểm hệ 4</Text>
                      <Text style={[styles.detailScoreVal, { color: '#1D4ED8' }]}>
                        {gradeService.formatGrade(item.DIEMHE4)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.detailScoreBox,
                        { backgroundColor: `${gradeColor}14`, borderColor: `${gradeColor}35` },
                      ]}
                    >
                      <Text style={styles.detailScoreLabel}>Điểm chữ</Text>
                      <Text style={[styles.detailScoreVal, { color: gradeColor }]}>
                        {item.DIEMCHU || '-'}
                      </Text>
                    </View>
                    <View style={styles.detailScoreBox}>
                      <Text style={styles.detailScoreLabel}>Học / Thi</Text>
                      <Text style={styles.detailScoreVal}>
                        L{item.LANHOC} / L{item.LANTHI}
                      </Text>
                    </View>
                  </View>

                  {!!item.GHICHU && (
                    <View style={styles.sheetNoteBox}>
                      <MaterialIcons name="info-outline" size={16} color="#B45309" />
                      <Text style={styles.sheetNoteText}>Ghi chú: {item.GHICHU}</Text>
                    </View>
                  )}

                  {/* Điểm thành phần */}
                  <View style={styles.compSection}>
                    <View style={styles.compSectionHeader}>
                      <MaterialIcons name="tune" size={18} color="#1E3A8A" />
                      <Text style={styles.compSectionTitle}>Điểm thành phần</Text>
                    </View>

                    {loadingComponents ? (
                      <View style={styles.compLoading}>
                        <ActivityIndicator size="small" color="#2563EB" />
                        <Text style={styles.compLoadingText}>Đang tải điểm thành phần...</Text>
                      </View>
                    ) : componentError ? (
                      <View style={styles.compEmpty}>
                        <Text style={[styles.compEmptyText, { color: '#DC2626' }]}>
                          {componentError}
                        </Text>
                      </View>
                    ) : groupedComponents.length === 0 ? (
                      <View style={styles.compEmpty}>
                        <MaterialIcons name="list-alt" size={26} color="#94A3B8" />
                        <Text style={styles.compEmptyText}>
                          Chưa có dữ liệu điểm thành phần cho học phần này
                        </Text>
                      </View>
                    ) : (
                      groupedComponents.map((group, gi) => (
                        <View key={gi} style={styles.compGroupCard}>
                          <Text style={styles.compGroupTitle}>
                            Lần học {group.attempt} · Lần thi {group.examAttempt}
                          </Text>
                          <View style={styles.compTilesGrid}>
                            {group.items.map((c, ci) => (
                              <View key={ci} style={styles.compTile}>
                                <Text style={styles.compName} numberOfLines={2}>
                                  {c.componentName}
                                </Text>
                                <Text style={styles.compScore}>{c.score}</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                </ScrollView>
              </View>
            );
          })()}
        </View>
      </Modal>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  modeBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  semChipsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 8,
  },
  semChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  semChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#3B82F6',
  },
  semChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  semChipTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#1E3A8A',
  },
  filterChipDangerActive: {
    backgroundColor: '#DC2626',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  toolbarHint: {
    fontSize: 11.5,
    color: '#64748B',
    flex: 1,
  },
  expandAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
    marginLeft: 8,
  },
  semesterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  semesterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  semesterHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  semIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  semesterTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  semesterSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  semesterHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  semGpaBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  semGpaLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#3B82F6',
  },
  semGpaValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E3A8A',
  },
  semesterBody: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  semStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  semStatPill: {
    flex: 1,
    alignItems: 'center',
  },
  semStatDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#E2E8F0',
  },
  semStatLabel: {
    fontSize: 10.5,
    color: '#64748B',
    marginBottom: 2,
  },
  semStatVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardsList: {
    padding: 10,
    gap: 8,
  },
  subjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  subjectCardFailed: {
    backgroundColor: '#FFFDFD',
    borderColor: '#FECACA',
  },
  letterBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontSize: 16,
    fontWeight: '800',
  },
  subjectMiddle: {
    flex: 1,
  },
  subjectName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  subjectMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 3,
    gap: 4,
  },
  subjectCode: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  dot: {
    fontSize: 11,
    color: '#CBD5E1',
  },
  subjectMeta: {
    fontSize: 11.5,
    color: '#64748B',
  },
  subjectBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    gap: 6,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  notePreview: {
    flex: 1,
    fontSize: 11,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  scoreCol: {
    alignItems: 'flex-end',
    minWidth: 48,
  },
  score10: {
    fontSize: 16,
    fontWeight: '800',
  },
  score4: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  // Classic Table Mode
  tableWrapper: {
    paddingVertical: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1E3A8A',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  th: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  trAlt: {
    backgroundColor: '#F8FAFC',
  },
  td: {
    fontSize: 12.5,
    color: '#1E293B',
    paddingHorizontal: 4,
  },
  miniGradeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    minWidth: 32,
    alignItems: 'center',
  },
  miniGradeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  // Empty state
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  resetBtn: {
    marginTop: 8,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  // Detail Bottom Sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  sheetBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  codePill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  tcPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tcPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  sheetSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    flexGrow: 0,
  },
  detailScoreRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  detailScoreBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailScoreLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 4,
  },
  detailScoreVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  sheetNoteText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
  },
  compSection: {
    marginTop: 2,
  },
  compSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  compSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  compLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  compLoadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  compEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    gap: 6,
  },
  compEmptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  compGroupCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  compGroupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  compTilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compTile: {
    minWidth: '47%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  compName: {
    flex: 1,
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  compScore: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1D4ED8',
  },
});

export default GradeTable;
