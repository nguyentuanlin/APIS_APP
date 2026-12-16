import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { gradeService, KhoiKienThucResponse } from '../../services/sinhVien/gradeService';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';

interface KnowledgeBlocksProps {
  khoiData: KhoiKienThucResponse | null;
}

type BlockFilter = 'all' | 'passed' | 'unstudied';

const KnowledgeBlocks: React.FC<KnowledgeBlocksProps> = ({ khoiData }) => {
  const styles = useAdaptiveStyles(baseStyles);
  const [expandedKhoi, setExpandedKhoi] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<BlockFilter>('all');

  const toggleKhoi = (maKhoi: string) => {
    setExpandedKhoi((prev) => {
      const next = new Set(prev);
      if (next.has(maKhoi)) next.delete(maKhoi);
      else next.add(maKhoi);
      return next;
    });
  };

  const blocks = useMemo(() => {
    if (!khoiData?.rsTongHop) return [];
    return khoiData.rsTongHop.filter((k) => k.MAKHOI !== 'TONG' && k.TENKHOI !== 'Tổng');
  }, [khoiData]);

  const totals = useMemo(() => {
    if (!khoiData?.rsTongHop) return { total: 0, required: 0, earned: 0, pct: 0 };
    const tongRow = khoiData.rsTongHop.find((k) => k.MAKHOI === 'TONG' || k.TENKHOI === 'Tổng');
    const total =
      tongRow?.TONGSOTINCHICUAKHOI ||
      blocks.reduce((sum, k) => sum + (k.TONGSOTINCHICUAKHOI || 0), 0);
    const required =
      tongRow?.SOBATBUOC || blocks.reduce((sum, k) => sum + (k.SOBATBUOC || 0), 0);
    const earned =
      tongRow?.SODATICHLUY || blocks.reduce((sum, k) => sum + (k.SODATICHLUY || 0), 0);
    const denom = required || total;
    const pct = denom > 0 ? Math.min(100, Math.round((earned / denom) * 100)) : 0;
    return { total, required, earned, pct };
  }, [khoiData, blocks]);

  if (!khoiData) return null;

  const { rsChiTiet } = khoiData;

  if (blocks.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialIcons name="category" size={56} color="#94A3B8" />
        <Text style={styles.emptyText}>Không có dữ liệu khối kiến thức</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Progress Overview Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View>
            <Text style={styles.summaryTitle}>Tiến độ tích lũy chương trình</Text>
            <Text style={styles.summarySub}>
              Đã tích lũy <Text style={styles.summaryStrong}>{totals.earned}</Text> / {totals.required || totals.total} tín chỉ yêu cầu
            </Text>
          </View>
          <View style={styles.pctBadge}>
            <Text style={styles.pctBadgeText}>{totals.pct}%</Text>
          </View>
        </View>
        <View style={styles.progressTrackBig}>
          <View style={[styles.progressFillBig, { width: `${totals.pct}%` }]} />
        </View>
        <View style={styles.summaryMetaRow}>
          <Text style={styles.summaryMeta}>Tổng TC khối: {totals.total}</Text>
          <Text style={styles.summaryMeta}>Bắt buộc: {totals.required}</Text>
          <Text style={[styles.summaryMeta, { color: '#059669', fontWeight: '700' }]}>
            Đã đạt: {totals.earned}
          </Text>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Tất cả môn' },
            { key: 'passed', label: 'Đã đạt' },
            { key: 'unstudied', label: 'Chưa học / Chưa đạt' },
          ] as { key: BlockFilter; label: string }[]
        ).map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => setFilter(f.key)}
              activeOpacity={0.75}
            >
              <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Block Cards */}
      {blocks.map((khoi) => {
        const isExpanded = expandedKhoi.has(khoi.MAKHOI);
        const allCourses = rsChiTiet.filter((item) => item.MAKHOI === khoi.MAKHOI);
        const filteredCourses = allCourses.filter((c) => {
          if (filter === 'passed') return c.KETQUA === 1;
          if (filter === 'unstudied') return c.KETQUA !== 1;
          return true;
        });

        const earned = khoi.SODATICHLUY || 0;
        const target = khoi.SOBATBUOC || khoi.TONGSOTINCHICUAKHOI || 0;
        const pct = target > 0 ? Math.min(100, Math.round((earned / target) * 100)) : 0;
        const isDone = target > 0 && earned >= target;

        return (
          <View key={khoi.MAKHOI} style={styles.khoiCard}>
            <TouchableOpacity
              style={styles.khoiHeader}
              onPress={() => toggleKhoi(khoi.MAKHOI)}
              activeOpacity={0.75}
            >
              <View style={styles.khoiHeaderTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.khoiCodeRow}>
                    <Text style={styles.khoiCode}>{khoi.MAKHOI}</Text>
                    <Text style={styles.khoiCount}>{allCourses.length} học phần</Text>
                    {isDone && (
                      <View style={styles.donePill}>
                        <MaterialIcons name="check" size={12} color="#059669" />
                        <Text style={styles.donePillText}>Hoàn thành</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.khoiTitle}>{khoi.TENKHOI}</Text>
                </View>
                <MaterialIcons
                  name={isExpanded ? 'expand-less' : 'expand-more'}
                  size={22}
                  color="#64748B"
                />
              </View>

              <View style={styles.khoiBarRow}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: isDone ? '#10B981' : '#3B82F6',
                      },
                    ]}
                  />
                </View>
                <Text style={styles.khoiCreditsText}>
                  <Text style={{ color: isDone ? '#059669' : '#1D4ED8', fontWeight: '800' }}>
                    {earned}
                  </Text>
                  /{target} TC
                </Text>
              </View>
            </TouchableOpacity>

            {isExpanded && (
              <View style={styles.khoiBody}>
                {filteredCourses.length === 0 ? (
                  <Text style={styles.emptyInline}>Không có học phần thuộc bộ lọc này</Text>
                ) : (
                  filteredCourses.map((course, idx) => {
                    const hasScore = course.DIEM != null && String(course.DIEM).trim() !== '';
                    const isPass = course.KETQUA === 1;
                    const gradeColor = gradeService.getGradeColor(course.DIEMQUYDOI_TEN || '');

                    return (
                      <View
                        key={`${course.DAOTAO_HOCPHAN_ID || course.DAOTAO_HOCPHAN_MA}_${idx}`}
                        style={styles.courseRow}
                      >
                        <View
                          style={[
                            styles.courseDot,
                            { backgroundColor: isPass ? '#10B981' : hasScore ? '#EF4444' : '#CBD5E1' },
                          ]}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.courseName} numberOfLines={2}>
                            {course.DAOTAO_HOCPHAN_TEN}
                          </Text>
                          <Text style={styles.courseMeta}>
                            {course.DAOTAO_HOCPHAN_MA} · {course.DAOTAO_HOCPHAN_HOCTRINH} TC
                          </Text>
                        </View>
                        {hasScore ? (
                          <View style={styles.courseScoreCol}>
                            <Text style={styles.courseScoreNum}>{String(course.DIEM)}</Text>
                            <Text style={[styles.courseScoreLetter, { color: gradeColor }]}>
                              {course.DIEMQUYDOI_TEN || (isPass ? 'Đạt' : '-')}
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.unstudiedPill}>
                            <Text style={styles.unstudiedText}>Chưa học</Text>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 20,
    gap: 10,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
  },
  emptyText: {
    fontSize: 15,
    color: '#64748B',
    marginTop: 10,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  summarySub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  summaryStrong: {
    color: '#1E3A8A',
    fontWeight: '800',
  },
  pctBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  pctBadgeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  progressTrackBig: {
    height: 8,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFillBig: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#2563EB',
  },
  summaryMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  summaryMeta: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#1E3A8A',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  khoiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  khoiHeader: {
    padding: 14,
  },
  khoiHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  khoiCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  khoiCode: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  khoiCount: {
    fontSize: 11.5,
    color: '#64748B',
  },
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
  },
  donePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#059669',
  },
  khoiTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
  },
  khoiBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  khoiCreditsText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    minWidth: 58,
    textAlign: 'right',
  },
  khoiBody: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
  },
  emptyInline: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
    paddingVertical: 14,
  },
  courseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  courseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  courseName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  courseMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  courseScoreCol: {
    alignItems: 'flex-end',
    minWidth: 44,
  },
  courseScoreNum: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  courseScoreLetter: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  unstudiedPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  unstudiedText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
});

export default KnowledgeBlocks;
