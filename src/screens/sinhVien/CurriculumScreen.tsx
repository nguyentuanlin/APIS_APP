import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  RefreshControl,
  Modal,
  Pressable,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';
import curriculumService, {
  ChuongTrinhItem,
  KhoiBatBuocItem,
  HocPhanItem,
  PhanBoItem,
} from '../../services/sinhVien/curriculumService';

type StudiedFilter = 'all' | 'todo' | 'done' | 'prereq';
type GroupMode = 'block' | 'semester' | 'flat';

type BlockCardItem = KhoiBatBuocItem & { isOptional?: boolean };

const normalizeText = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const isStudied = (hp: HocPhanItem) =>
  String(hp.DAOTAO_THOIGIAN_THUCTE ?? '').trim() !== '';

const hasPrerequisite = (hp: HocPhanItem) => {
  const s = String(hp.THONGTINQUANHEHOCPHAN ?? '').trim();
  return s !== '' && s !== '-' && s !== 'null';
};

const parseCredits = (v: unknown): number => {
  const n = parseFloat(String(v ?? ''));
  return Number.isNaN(n) ? 0 : n;
};

const CurriculumScreen = () => {
  const styles = useAdaptiveStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [chuongTrinhList, setChuongTrinhList] = useState<ChuongTrinhItem[]>([]);
  const [chuongTrinh, setChuongTrinh] = useState<ChuongTrinhItem | null>(null);
  const [khoiList, setKhoiList] = useState<BlockCardItem[]>([]);
  const [hocPhanList, setHocPhanList] = useState<HocPhanItem[]>([]);
  const [phanBoList, setPhanBoList] = useState<PhanBoItem[]>([]);

  // Filters & view state
  const [searchKeyword, setSearchKeyword] = useState('');
  const [studiedFilter, setStudiedFilter] = useState<StudiedFilter>('all');
  const [selectedBlockName, setSelectedBlockName] = useState<string>('ALL');
  const [groupMode, setGroupMode] = useState<GroupMode>('block');
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [showStructure, setShowStructure] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  // Subject detail sheet
  const [selectedSubject, setSelectedSubject] = useState<HocPhanItem | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadProgramDetails = async (ct: ChuongTrinhItem) => {
    setChuongTrinh(ct);
    const ctId = ct.DAOTAO_TOCHUCCHUONGTRINH_ID;
    const [khoiData, khoiTuChonData, hocPhanData, phanBoData] = await Promise.all([
      curriculumService.getKhoiBatBuocList(ctId),
      curriculumService.getKhoiTuChonList(ctId).catch(() => []),
      curriculumService.getHocPhanList(ctId),
      curriculumService.getPhanBoList(ctId).catch(() => []),
    ]);

    const required: BlockCardItem[] = khoiData.map((k) => ({ ...k, isOptional: false }));
    const optional: BlockCardItem[] = khoiTuChonData.map((k) => ({
      ID: k.ID,
      KYHIEU: k.KYHIEU || 'TC',
      TEN: k.TEN,
      THUTU: 0,
      TONGSOHOCPHAN: Number(k.TONGSOHP) || 0,
      TONGSOTINCHI: Number(k.TONGSOTC) || 0,
      TONGSOTINCHITINHPHI: 0,
      DAOTAO_TOCHUCCHUONGTRINH_ID: ctId,
      DAOTAO_KHOIBATBUOC_CHA_ID: null,
      isOptional: true,
    }));

    setKhoiList([...required, ...optional]);
    setHocPhanList(hocPhanData);
    setPhanBoList(phanBoData);
  };

  const loadData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');

      const chuongTrinhData = await curriculumService.getChuongTrinhList();
      setChuongTrinhList(chuongTrinhData);
      if (chuongTrinhData.length > 0) {
        const active =
          chuongTrinhData.find(
            (c) => c.DAOTAO_TOCHUCCHUONGTRINH_ID === chuongTrinh?.DAOTAO_TOCHUCCHUONGTRINH_ID,
          ) || chuongTrinhData[0];
        await loadProgramDetails(active);
      }
    } catch (error: any) {
      console.error('Error loading curriculum data:', error);
      setLoadError(error?.message || 'Không thể tải chương trình đào tạo. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSelectProgram = async (ct: ChuongTrinhItem) => {
    if (ct.DAOTAO_TOCHUCCHUONGTRINH_ID === chuongTrinh?.DAOTAO_TOCHUCCHUONGTRINH_ID) return;
    try {
      setLoading(true);
      setSearchKeyword('');
      setStudiedFilter('all');
      setSelectedBlockName('ALL');
      setCollapsedGroups(new Set());
      await loadProgramDetails(ct);
    } catch (e: any) {
      setLoadError(e?.message || 'Không thể tải chương trình học đã chọn.');
    } finally {
      setLoading(false);
    }
  };

  // Phân bổ tiết chi tiết theo học phần
  const phanBoByHocPhan = useMemo(() => {
    const map = new Map<string, { total: number; items: { name: string; hours: number }[] }>();
    for (const pb of phanBoList) {
      const key = pb.DAOTAO_HOCPHAN_ID || pb.DAOTAO_HOCPHAN_CT_ID;
      if (!key) continue;
      const hours = Number(pb.SOTIET) || 0;
      if (!map.has(key)) {
        map.set(key, { total: 0, items: [] });
      }
      const entry = map.get(key)!;
      entry.total += hours;
      if (hours > 0) {
        entry.items.push({
          name: String(pb.LOAIPHANBO_TEN || pb.LOAIPHANBO_MA || 'Tiết').trim(),
          hours,
        });
      }
    }
    return map;
  }, [phanBoList]);

  const getAllocation = (hp: HocPhanItem) =>
    phanBoByHocPhan.get(hp.DAOTAO_HOCPHAN_ID) || phanBoByHocPhan.get(hp.ID);

  // Thống kê tiến độ tổng quan
  const stats = useMemo(() => {
    let doneCount = 0;
    let doneCredits = 0;
    let todoCount = 0;
    let todoCredits = 0;
    let prereqCount = 0;
    let totalCreditsSum = 0;

    for (const hp of hocPhanList) {
      const tc = parseCredits(hp.HOCTRINHAPDUNGHOCTAP);
      totalCreditsSum += tc;
      if (isStudied(hp)) {
        doneCount++;
        doneCredits += tc;
      } else {
        todoCount++;
        todoCredits += tc;
      }
      if (hasPrerequisite(hp)) prereqCount++;
    }

    const targetCredits = chuongTrinh?.TONGSOTINCHIQUYDINH || totalCreditsSum;
    const progressPct =
      targetCredits > 0 ? Math.min(100, Math.round((doneCredits / targetCredits) * 100)) : 0;

    return {
      totalCount: hocPhanList.length,
      doneCount,
      doneCredits,
      todoCount,
      todoCredits,
      prereqCount,
      targetCredits,
      progressPct,
    };
  }, [hocPhanList, chuongTrinh]);

  // Danh sách khối kiến thức lấy trực tiếp từ học phần (khớp 100% để lọc)
  const blockFilterOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const hp of hocPhanList) {
      const k = String(hp.KHOIKIENTHUC ?? '').trim();
      if (k) map.set(k, (map.get(k) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [hocPhanList]);

  const isFiltering =
    searchKeyword.trim() !== '' || studiedFilter !== 'all' || selectedBlockName !== 'ALL';

  const resetFilters = () => {
    setSearchKeyword('');
    setStudiedFilter('all');
    setSelectedBlockName('ALL');
  };

  // Lọc học phần
  const filteredHocPhan = useMemo(() => {
    const q = normalizeText(searchKeyword);
    return hocPhanList.filter((hp) => {
      if (selectedBlockName !== 'ALL') {
        if (String(hp.KHOIKIENTHUC ?? '').trim() !== selectedBlockName) return false;
      }
      if (studiedFilter === 'done' && !isStudied(hp)) return false;
      if (studiedFilter === 'todo' && isStudied(hp)) return false;
      if (studiedFilter === 'prereq' && !hasPrerequisite(hp)) return false;
      if (q) {
        const hay = normalizeText(
          `${hp.DAOTAO_HOCPHAN_MA} ${hp.DAOTAO_HOCPHAN_TEN} ${hp.KHOIKIENTHUC ?? ''} ${hp.THONGTINQUANHEHOCPHAN ?? ''} ${hp.PHANCONGPHAMVIDAMNHIEM_TEN ?? ''}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hocPhanList, searchKeyword, studiedFilter, selectedBlockName]);

  const filteredCredits = useMemo(
    () => filteredHocPhan.reduce((s, hp) => s + parseCredits(hp.HOCTRINHAPDUNGHOCTAP), 0),
    [filteredHocPhan],
  );

  // Gom nhóm hiển thị theo khối / theo học kỳ kế hoạch / phẳng
  const groupedSections = useMemo(() => {
    if (groupMode === 'flat') {
      return [
        {
          key: '__all',
          title: 'Danh sách học phần',
          items: filteredHocPhan,
        },
      ];
    }

    const map = new Map<string, HocPhanItem[]>();
    for (const hp of filteredHocPhan) {
      const rawKey =
        groupMode === 'block'
          ? String(hp.KHOIKIENTHUC ?? '').trim() || 'Khác'
          : String(hp.DAOTAO_THOIGIAN_KEHOACH ?? '').trim() || 'Chưa xếp học kỳ';
      if (!map.has(rawKey)) map.set(rawKey, []);
      map.get(rawKey)!.push(hp);
    }

    const entries = Array.from(map.entries()).map(([title, items]) => ({
      key: `${groupMode}_${title}`,
      title,
      items,
    }));

    if (groupMode === 'semester') {
      entries.sort((a, b) => {
        if (a.title === 'Chưa xếp học kỳ') return 1;
        if (b.title === 'Chưa xếp học kỳ') return -1;
        return a.title.localeCompare(b.title, 'vi', { numeric: true });
      });
    }

    return entries;
  }, [filteredHocPhan, groupMode]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const renderSubjectCard = (hp: HocPhanItem, index: number) => {
    const done = isStudied(hp);
    const tc = hp.HOCTRINHAPDUNGHOCTAP ?? '-';
    const alloc = getAllocation(hp);
    const hasPre = hasPrerequisite(hp);
    const planSem = String(hp.DAOTAO_THOIGIAN_KEHOACH ?? '').trim();
    const actualSem = String(hp.DAOTAO_THOIGIAN_THUCTE ?? '').trim();
    const attr = String(hp.THUOCTINHHOCPHAN_TEN ?? '').trim();

    return (
      <TouchableOpacity
        key={`${hp.ID || hp.DAOTAO_HOCPHAN_ID}_${index}`}
        style={[styles.subjectCard, done && styles.subjectCardDone]}
        onPress={() => setSelectedSubject(hp)}
        activeOpacity={0.72}
      >
        {/* Left Credits Badge */}
        <View style={[styles.tcBox, done ? styles.tcBoxDone : styles.tcBoxTodo]}>
          <Text style={[styles.tcNumber, done ? styles.tcTextDone : styles.tcTextTodo]}>
            {tc}
          </Text>
          <Text style={[styles.tcLabel, done ? styles.tcTextDone : styles.tcTextTodo]}>TC</Text>
        </View>

        {/* Subject Info */}
        <View style={styles.subjectMiddle}>
          <Text style={styles.subjectName} numberOfLines={2}>
            {hp.DAOTAO_HOCPHAN_TEN}
          </Text>

          <View style={styles.metaRow}>
            <Text style={styles.subjectCode}>{hp.DAOTAO_HOCPHAN_MA}</Text>
            {alloc && alloc.total > 0 && (
              <>
                <Text style={styles.dot}>·</Text>
                <Text style={styles.metaText}>{alloc.total} tiết</Text>
              </>
            )}
            {!!attr && (
              <>
                <Text style={styles.dot}>·</Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  {attr}
                </Text>
              </>
            )}
          </View>

          <View style={styles.pillsRow}>
            {done ? (
              <View style={styles.doneChip}>
                <MaterialIcons name="check-circle" size={12} color="#059669" />
                <Text style={styles.doneChipText} numberOfLines={1}>
                  Đã học · {actualSem}
                </Text>
              </View>
            ) : (
              <View style={styles.todoChip}>
                <Text style={styles.todoChipText} numberOfLines={1}>
                  {planSem ? `Dự kiến: ${planSem}` : 'Chưa học'}
                </Text>
              </View>
            )}

            {hasPre && (
              <View style={styles.prereqChip}>
                <MaterialIcons name="link" size={11} color="#B45309" />
                <Text style={styles.prereqChipText}>Tiên quyết</Text>
              </View>
            )}
          </View>
        </View>

        <MaterialIcons name="chevron-right" size={18} color="#CBD5E1" />
      </TouchableOpacity>
    );
  };

  const renderClassicTable = (items: HocPhanItem[]) => (
    <View style={styles.tableWrapper}>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 42 }]}>STT</Text>
            <Text style={[styles.th, { width: 92, textAlign: 'left' }]}>Mã HP</Text>
            <Text style={[styles.th, { width: 195, textAlign: 'left' }]}>Tên học phần</Text>
            <Text style={[styles.th, { width: 48 }]}>TC</Text>
            <Text style={[styles.th, { width: 58 }]}>Tiết</Text>
            <Text style={[styles.th, { width: 92 }]}>Trạng thái</Text>
          </View>
          {items.map((hp, idx) => {
            const done = isStudied(hp);
            const alloc = getAllocation(hp);
            return (
              <TouchableOpacity
                key={`${hp.ID || hp.DAOTAO_HOCPHAN_ID}_${idx}`}
                style={[styles.tr, idx % 2 === 1 && styles.trAlt]}
                onPress={() => setSelectedSubject(hp)}
                activeOpacity={0.7}
              >
                <Text style={[styles.td, { width: 42, textAlign: 'center' }]}>{idx + 1}</Text>
                <Text style={[styles.td, { width: 92, color: '#1D4ED8', fontWeight: '600' }]}>
                  {hp.DAOTAO_HOCPHAN_MA}
                </Text>
                <Text style={[styles.td, { width: 195 }]} numberOfLines={2}>
                  {hp.DAOTAO_HOCPHAN_TEN}
                </Text>
                <Text style={[styles.td, { width: 48, textAlign: 'center', fontWeight: '700' }]}>
                  {hp.HOCTRINHAPDUNGHOCTAP ?? '-'}
                </Text>
                <Text style={[styles.td, { width: 58, textAlign: 'center' }]}>
                  {alloc?.total ?? '-'}
                </Text>
                <Text
                  style={[
                    styles.td,
                    {
                      width: 92,
                      textAlign: 'center',
                      fontWeight: '700',
                      color: done ? '#059669' : '#64748B',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {done ? 'Đã học' : 'Chưa học'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Chương trình học" subtitle="Đang tải chương trình đào tạo..." />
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
        title="Chương trình học"
        subtitle={
          stats.totalCount > 0
            ? `Đã học ${stats.doneCount}/${stats.totalCount} HP · ${stats.progressPct}%`
            : undefined
        }
        rightIcon="refresh"
        onRightPress={() => loadData(true)}
        rightDisabled={refreshing}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />}
      >
        {!!loadError && (
          <View style={styles.errorCard}>
            <MaterialIcons name="error-outline" size={30} color="#DC2626" />
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity onPress={() => loadData()} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Program switcher (khi SV học song ngành) */}
        {chuongTrinhList.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.programSwitchRow}
          >
            {chuongTrinhList.map((ct) => {
              const active =
                ct.DAOTAO_TOCHUCCHUONGTRINH_ID === chuongTrinh?.DAOTAO_TOCHUCCHUONGTRINH_ID;
              return (
                <TouchableOpacity
                  key={ct.DAOTAO_TOCHUCCHUONGTRINH_ID}
                  onPress={() => handleSelectProgram(ct)}
                  style={[styles.programPill, active && styles.programPillActive]}
                  activeOpacity={0.75}
                >
                  <MaterialIcons
                    name="school"
                    size={15}
                    color={active ? '#FFFFFF' : '#475569'}
                  />
                  <Text
                    style={[styles.programPillText, active && styles.programPillTextActive]}
                    numberOfLines={1}
                  >
                    {ct.DAOTAO_TOCHUCCHUONGTRINH_TEN}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Compact Program Hero + Progress Card */}
        {chuongTrinh && (
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}>
                <MaterialIcons name="menu-book" size={22} color="#1D4ED8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {chuongTrinh.DAOTAO_TOCHUCCHUONGTRINH_TEN}
                </Text>
                <Text style={styles.heroSub} numberOfLines={1}>
                  {chuongTrinh.DAOTAO_TOCHUCCHUONGTRINH_MA}
                  {chuongTrinh.DAOTAO_LOPQUANLY_TEN ? ` · ${chuongTrinh.DAOTAO_LOPQUANLY_TEN}` : ''}
                </Text>
              </View>
              <View style={styles.pctBadge}>
                <Text style={styles.pctText}>{stats.progressPct}%</Text>
              </View>
            </View>

            {/* Progress bar */}
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${stats.progressPct}%` }]} />
            </View>

            {/* 3 compact KPI tiles */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[
                  styles.kpiTile,
                  styles.kpiDone,
                  studiedFilter === 'done' && styles.kpiSelectedDone,
                ]}
                onPress={() => setStudiedFilter((f) => (f === 'done' ? 'all' : 'done'))}
                activeOpacity={0.75}
              >
                <Text style={styles.kpiLabel}>Đã học</Text>
                <Text style={[styles.kpiValue, { color: '#059669' }]}>{stats.doneCount} HP</Text>
                <Text style={styles.kpiSub}>{stats.doneCredits} TC</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.kpiTile,
                  styles.kpiTodo,
                  studiedFilter === 'todo' && styles.kpiSelectedTodo,
                ]}
                onPress={() => setStudiedFilter((f) => (f === 'todo' ? 'all' : 'todo'))}
                activeOpacity={0.75}
              >
                <Text style={styles.kpiLabel}>Còn lại</Text>
                <Text style={[styles.kpiValue, { color: '#D97706' }]}>{stats.todoCount} HP</Text>
                <Text style={styles.kpiSub}>{stats.todoCredits} TC</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.kpiTile}
                onPress={() => setShowStructure((s) => !s)}
                activeOpacity={0.75}
              >
                <Text style={styles.kpiLabel}>Quy định</Text>
                <Text style={[styles.kpiValue, { color: '#1E3A8A' }]}>
                  {stats.targetCredits} TC
                </Text>
                <Text style={styles.kpiSub}>{khoiList.length} khối ▾</Text>
              </TouchableOpacity>
            </View>

            {/* Expandable Block Structure overview */}
            {showStructure && khoiList.length > 0 && (
              <View style={styles.structureBox}>
                <Text style={styles.structureTitle}>
                  Cấu trúc khối bắt buộc & tự chọn ({khoiList.length})
                </Text>
                {khoiList.map((khoi) => (
                  <View key={khoi.ID} style={styles.structureRow}>
                    <View
                      style={[
                        styles.structureBadge,
                        khoi.isOptional ? styles.structureBadgeOpt : styles.structureBadgeReq,
                      ]}
                    >
                      <Text
                        style={[
                          styles.structureBadgeText,
                          khoi.isOptional ? { color: '#7C3AED' } : { color: '#1D4ED8' },
                        ]}
                      >
                        {khoi.isOptional ? 'Tự chọn' : khoi.KYHIEU || 'BB'}
                      </Text>
                    </View>
                    <Text style={styles.structureName} numberOfLines={2}>
                      {khoi.TEN}
                    </Text>
                    <Text style={styles.structureMeta}>
                      {khoi.TONGSOHOCPHAN} HP · {khoi.TONGSOTINCHI} TC
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Search & View Switcher */}
        <View style={styles.controlsArea}>
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={19} color="#64748B" />
              <TextInput
                value={searchKeyword}
                onChangeText={setSearchKeyword}
                placeholder="Tìm tên, mã học phần, tiên quyết..."
                placeholderTextColor="#94A3B8"
                style={styles.searchInput}
                returnKeyType="search"
              />
              {!!searchKeyword && (
                <TouchableOpacity
                  onPress={() => setSearchKeyword('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="close" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.iconActionBtn}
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

          {/* Status Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {(
              [
                { key: 'all', label: `Tất cả (${stats.totalCount})` },
                { key: 'todo', label: `Chưa học (${stats.todoCount})` },
                { key: 'done', label: `Đã học (${stats.doneCount})` },
                ...(stats.prereqCount > 0
                  ? [{ key: 'prereq', label: `Có tiên quyết (${stats.prereqCount})` }]
                  : []),
              ] as { key: StudiedFilter; label: string }[]
            ).map((chip) => {
              const active = studiedFilter === chip.key;
              return (
                <TouchableOpacity
                  key={chip.key}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setStudiedFilter(chip.key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Block Filter Chips */}
          {blockFilterOptions.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              <TouchableOpacity
                style={[styles.blockChip, selectedBlockName === 'ALL' && styles.blockChipActive]}
                onPress={() => setSelectedBlockName('ALL')}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.blockChipText,
                    selectedBlockName === 'ALL' && styles.blockChipTextActive,
                  ]}
                >
                  Tất cả khối
                </Text>
              </TouchableOpacity>
              {blockFilterOptions.map((b) => {
                const active = selectedBlockName === b.name;
                return (
                  <TouchableOpacity
                    key={b.name}
                    style={[styles.blockChip, active && styles.blockChipActive]}
                    onPress={() => setSelectedBlockName(b.name)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[styles.blockChipText, active && styles.blockChipTextActive]}
                      numberOfLines={1}
                    >
                      {b.name} ({b.count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Group Mode Segmented + Summary */}
          <View style={styles.groupBarRow}>
            <View style={styles.groupSegment}>
              {(
                [
                  { key: 'block', label: 'Theo khối' },
                  { key: 'semester', label: 'Theo kỳ' },
                  { key: 'flat', label: 'Danh sách' },
                ] as { key: GroupMode; label: string }[]
              ).map((g) => {
                const active = groupMode === g.key;
                return (
                  <TouchableOpacity
                    key={g.key}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                    onPress={() => setGroupMode(g.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.resultMeta}>
              {filteredHocPhan.length} HP · {filteredCredits} TC
            </Text>
          </View>
        </View>

        {/* Subject List / Groups */}
        <View style={styles.listArea}>
          {filteredHocPhan.length === 0 ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="search-off" size={44} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Không tìm thấy học phần phù hợp</Text>
              <Text style={styles.emptySub}>Thử đổi từ khóa hoặc xóa bộ lọc đang chọn</Text>
              {isFiltering && (
                <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}>
                  <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            groupedSections.map((section) => {
              const isCollapsed = groupMode !== 'flat' && collapsedGroups.has(section.key);
              const secCredits = section.items.reduce(
                (s, it) => s + parseCredits(it.HOCTRINHAPDUNGHOCTAP),
                0,
              );
              const secDone = section.items.filter(isStudied).length;

              if (groupMode === 'flat') {
                return (
                  <View key={section.key} style={styles.flatCard}>
                    {viewMode === 'card' ? (
                      <View style={styles.cardsList}>
                        {section.items.map((hp, idx) => renderSubjectCard(hp, idx))}
                      </View>
                    ) : (
                      renderClassicTable(section.items)
                    )}
                  </View>
                );
              }

              return (
                <View key={section.key} style={styles.groupCard}>
                  <TouchableOpacity
                    style={styles.groupHeader}
                    onPress={() => toggleGroup(section.key)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.groupHeaderLeft}>
                      <View style={styles.groupIconBox}>
                        <MaterialIcons
                          name={groupMode === 'block' ? 'layers' : 'event-note'}
                          size={17}
                          color="#1D4ED8"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.groupTitle} numberOfLines={2}>
                          {section.title}
                        </Text>
                        <Text style={styles.groupSub}>
                          {section.items.length} HP · {secCredits} TC · Đã học {secDone}/
                          {section.items.length}
                        </Text>
                      </View>
                    </View>
                    <MaterialIcons
                      name={isCollapsed ? 'expand-more' : 'expand-less'}
                      size={22}
                      color="#64748B"
                    />
                  </TouchableOpacity>

                  {!isCollapsed && (
                    <View style={styles.groupBody}>
                      {viewMode === 'card' ? (
                        <View style={styles.cardsList}>
                          {section.items.map((hp, idx) => renderSubjectCard(hp, idx))}
                        </View>
                      ) : (
                        renderClassicTable(section.items)
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Subject Detail Bottom Sheet */}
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
            const hp = selectedSubject;
            const done = isStudied(hp);
            const alloc = getAllocation(hp);
            const pre = hasPrerequisite(hp) ? String(hp.THONGTINQUANHEHOCPHAN).trim() : '';
            const countGpa = String(hp.LAMONTINHDIEMTHEOCHUONGTRINH ?? '').trim();

            return (
              <View style={styles.sheet}>
                <View style={styles.sheetHandle} />

                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.sheetBadges}>
                      <View style={styles.codePill}>
                        <Text style={styles.codePillText}>{hp.DAOTAO_HOCPHAN_MA}</Text>
                      </View>
                      {done ? (
                        <View style={styles.doneChip}>
                          <MaterialIcons name="check-circle" size={12} color="#059669" />
                          <Text style={styles.doneChipText}>Đã học</Text>
                        </View>
                      ) : (
                        <View style={styles.todoChip}>
                          <Text style={styles.todoChipText}>Chưa học</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.sheetTitle}>{hp.DAOTAO_HOCPHAN_TEN}</Text>
                    {!!hp.KHOIKIENTHUC && (
                      <Text style={styles.sheetSub}>{hp.KHOIKIENTHUC}</Text>
                    )}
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
                  contentContainerStyle={{ paddingBottom: 26 }}
                  showsVerticalScrollIndicator={false}
                >
                  {/* 4 Key KPI Boxes */}
                  <View style={styles.detailKpiRow}>
                    <View style={styles.detailKpiBox}>
                      <Text style={styles.detailKpiLabel}>TC học tập</Text>
                      <Text style={[styles.detailKpiVal, { color: '#1D4ED8' }]}>
                        {hp.HOCTRINHAPDUNGHOCTAP ?? '-'}
                      </Text>
                    </View>
                    <View style={styles.detailKpiBox}>
                      <Text style={styles.detailKpiLabel}>TC học phí</Text>
                      <Text style={styles.detailKpiVal}>
                        {hp.HOCTRINHAPDUNGTINHHOCPHI ?? '-'}
                      </Text>
                    </View>
                    <View style={styles.detailKpiBox}>
                      <Text style={styles.detailKpiLabel}>Tổng tiết</Text>
                      <Text style={styles.detailKpiVal}>{alloc?.total ?? '-'}</Text>
                    </View>
                    <View style={styles.detailKpiBox}>
                      <Text style={styles.detailKpiLabel}>Tính điểm</Text>
                      <Text style={styles.detailKpiVal}>
                        {countGpa === '1' ? 'Có' : countGpa === '0' ? 'Không' : countGpa || '-'}
                      </Text>
                    </View>
                  </View>

                  {/* Prerequisite highlight */}
                  {!!pre && (
                    <View style={styles.prereqBox}>
                      <MaterialIcons name="warning-amber" size={18} color="#B45309" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.prereqBoxTitle}>Điều kiện ràng buộc / Tiên quyết</Text>
                        <Text style={styles.prereqBoxText}>{pre}</Text>
                      </View>
                    </View>
                  )}

                  {/* Phân bổ tiết chi tiết */}
                  {alloc && alloc.items.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailSectionTitle}>Phân bổ số tiết</Text>
                      <View style={styles.allocGrid}>
                        {alloc.items.map((a, idx) => (
                          <View key={idx} style={styles.allocTile}>
                            <Text style={styles.allocName}>{a.name}</Text>
                            <Text style={styles.allocVal}>{a.hours} tiết</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Thông tin khác */}
                  <View style={styles.detailSection}>
                    <Text style={styles.detailSectionTitle}>Thông tin kế hoạch</Text>
                    <View style={styles.infoListCard}>
                      <View style={styles.infoListRow}>
                        <Text style={styles.infoListLabel}>Học kỳ dự kiến</Text>
                        <Text style={styles.infoListVal}>
                          {String(hp.DAOTAO_THOIGIAN_KEHOACH ?? '').trim() || 'Chưa xếp'}
                        </Text>
                      </View>
                      <View style={styles.infoListRow}>
                        <Text style={styles.infoListLabel}>Học kỳ thực tế</Text>
                        <Text
                          style={[
                            styles.infoListVal,
                            done && { color: '#059669', fontWeight: '700' },
                          ]}
                        >
                          {String(hp.DAOTAO_THOIGIAN_THUCTE ?? '').trim() || 'Chưa học'}
                        </Text>
                      </View>
                      {!!hp.THUOCTINHHOCPHAN_TEN && (
                        <View style={styles.infoListRow}>
                          <Text style={styles.infoListLabel}>Thuộc tính</Text>
                          <Text style={styles.infoListVal}>{hp.THUOCTINHHOCPHAN_TEN}</Text>
                        </View>
                      )}
                      {!!hp.PHANCONGPHAMVIDAMNHIEM_TEN && (
                        <View style={[styles.infoListRow, { borderBottomWidth: 0 }]}>
                          <Text style={styles.infoListLabel}>Đơn vị phụ trách</Text>
                          <Text style={styles.infoListVal}>{hp.PHANCONGPHAMVIDAMNHIEM_TEN}</Text>
                        </View>
                      )}
                    </View>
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
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#64748B',
  },
  content: {
    flex: 1,
  },
  errorCard: {
    margin: 14,
    padding: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 13.5,
    color: '#DC2626',
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  programSwitchRow: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 8,
  },
  programPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxWidth: 260,
  },
  programPillActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  programPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    flexShrink: 1,
  },
  programPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 10,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 19,
  },
  heroSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pctBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  pctText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#10B981',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  kpiDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  kpiTodo: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FEF3C7',
  },
  kpiSelectedDone: {
    borderColor: '#10B981',
    borderWidth: 1.5,
  },
  kpiSelectedTodo: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
  },
  kpiLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  structureBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  structureTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 2,
  },
  structureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 9,
    borderRadius: 10,
  },
  structureBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  structureBadgeReq: {
    backgroundColor: '#DBEAFE',
  },
  structureBadgeOpt: {
    backgroundColor: '#EDE9FE',
  },
  structureBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  structureName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  structureMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  // Controls
  controlsArea: {
    paddingHorizontal: 14,
    gap: 8,
    marginBottom: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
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
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  iconActionBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#1E3A8A',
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
  blockChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxWidth: 230,
  },
  blockChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#3B82F6',
  },
  blockChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  blockChipTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  groupBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupSegment: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  segBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  segText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  segTextActive: {
    color: '#1E3A8A',
    fontWeight: '700',
  },
  resultMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  // List / Groups
  listArea: {
    paddingHorizontal: 14,
    gap: 10,
  },
  flatCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  groupHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  groupIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  groupSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  groupBody: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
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
  subjectCardDone: {
    backgroundColor: '#FAFFFC',
    borderColor: '#D1FAE5',
  },
  tcBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tcBoxDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  tcBoxTodo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  tcNumber: {
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 17,
  },
  tcLabel: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  tcTextDone: {
    color: '#059669',
  },
  tcTextTodo: {
    color: '#1D4ED8',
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 3,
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
  metaText: {
    fontSize: 11.5,
    color: '#64748B',
    flexShrink: 1,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  doneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  doneChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  todoChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  todoChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  prereqChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  prereqChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#B45309',
  },
  // Classic Table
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
  // Empty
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
  // Bottom sheet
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
  sheetBadges: {
    flexDirection: 'row',
    alignItems: 'center',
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
  detailKpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  detailKpiBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailKpiLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 3,
  },
  detailKpiVal: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  prereqBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  prereqBoxTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  prereqBoxText: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
  },
  detailSection: {
    marginBottom: 14,
  },
  detailSectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E3A8A',
    marginBottom: 8,
  },
  allocGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  allocTile: {
    minWidth: '47%',
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  allocName: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '600',
  },
  allocVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  infoListCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoListRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  infoListLabel: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
  },
  infoListVal: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
    textAlign: 'right',
    flexShrink: 1,
  },
});

export default CurriculumScreen;
