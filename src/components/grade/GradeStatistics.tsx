import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { gradeService, GradeResponse } from '../../services/sinhVien/gradeService';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';

interface GradeStatisticsProps {
  gradeData: GradeResponse | null;
  onPressFailed?: () => void;
}

const GradeStatistics: React.FC<GradeStatisticsProps> = ({ gradeData, onPressFailed }) => {
  const styles = useAdaptiveStyles(baseStyles);
  const [expanded, setExpanded] = useState(false);

  if (!gradeData?.THONGKE) return null;

  const stats = gradeData.THONGKE;
  const failedCount = gradeData.HOCPHAN_CHUAHOANTHANH?.length ?? 0;
  const rank = gradeService.getAcademicRank(stats.DIEMTRUNGBINH_TICHLUY_HE4);
  const progress =
    stats.TONGSO_TINCHI > 0
      ? Math.min(100, Math.round((stats.SOTINCHI_TICHLUY / stats.TONGSO_TINCHI) * 100))
      : 0;

  return (
    <View style={styles.card}>
      {/* Top 3 KPI Tiles */}
      <View style={styles.kpiRow}>
        {/* GPA Hệ 4 */}
        <View style={[styles.kpiTile, styles.kpiPrimary]}>
          <Text style={styles.kpiLabel}>GPA Tích lũy</Text>
          <View style={styles.kpiValueRow}>
            <Text style={styles.kpiBigValue}>
              {gradeService.formatGrade(stats.DIEMTRUNGBINH_TICHLUY_HE4)}
            </Text>
            <Text style={styles.kpiUnit}>/4</Text>
          </View>
          <View style={[styles.rankPill, { backgroundColor: rank.bg }]}>
            <Text style={[styles.rankText, { color: rank.color }]} numberOfLines={1}>
              {rank.label}
            </Text>
          </View>
        </View>

        {/* Hệ 10 */}
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>TB Hệ 10</Text>
          <Text style={styles.kpiMidValue}>
            {gradeService.formatGrade(stats.DIEMTRUNGBINH_TICHLUY_HE10)}
          </Text>
          <Text style={styles.kpiSub} numberOfLines={1}>
            Chung: {gradeService.formatGrade(stats.DIEMTRUNGBINH_HE10)}
          </Text>
        </View>

        {/* Tín chỉ */}
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Tín chỉ</Text>
          <View style={styles.kpiValueRow}>
            <Text style={styles.kpiMidValue}>{stats.SOTINCHI_TICHLUY}</Text>
            <Text style={styles.kpiUnit}>/{stats.TONGSO_TINCHI}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>
      </View>

      {/* Expandable Full 6 Metrics */}
      {expanded && (
        <View style={styles.detailGrid}>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>Tổng TC đã học</Text>
            <Text style={styles.detailValue}>{stats.TONGSO_TINCHI}</Text>
          </View>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>TC tích lũy</Text>
            <Text style={[styles.detailValue, { color: '#059669' }]}>{stats.SOTINCHI_TICHLUY}</Text>
          </View>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>TB chung hệ 10</Text>
            <Text style={styles.detailValue}>{gradeService.formatGrade(stats.DIEMTRUNGBINH_HE10)}</Text>
          </View>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>TB chung hệ 4</Text>
            <Text style={styles.detailValue}>{gradeService.formatGrade(stats.DIEMTRUNGBINH_HE4)}</Text>
          </View>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>TB tích lũy hệ 10</Text>
            <Text style={[styles.detailValue, { color: '#1D4ED8' }]}>
              {gradeService.formatGrade(stats.DIEMTRUNGBINH_TICHLUY_HE10)}
            </Text>
          </View>
          <View style={styles.detailCell}>
            <Text style={styles.detailLabel}>TB tích lũy hệ 4</Text>
            <Text style={[styles.detailValue, { color: '#1D4ED8' }]}>
              {gradeService.formatGrade(stats.DIEMTRUNGBINH_TICHLUY_HE4)}
            </Text>
          </View>
        </View>
      )}

      {/* Bottom strip */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          style={styles.expandBtn}
          onPress={() => setExpanded((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={styles.expandText}>
            {expanded ? 'Thu gọn chỉ số' : 'Xem đủ 6 chỉ số'}
          </Text>
          <MaterialIcons
            name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
            size={18}
            color="#475569"
          />
        </TouchableOpacity>

        {failedCount > 0 ? (
          <TouchableOpacity
            style={styles.failedPill}
            onPress={onPressFailed}
            activeOpacity={0.75}
          >
            <MaterialIcons name="error-outline" size={14} color="#DC2626" />
            <Text style={styles.failedPillText}>{failedCount} môn nợ</Text>
            <MaterialIcons name="chevron-right" size={15} color="#DC2626" />
          </TouchableOpacity>
        ) : (
          <View style={styles.okPill}>
            <MaterialIcons name="check-circle" size={14} color="#059669" />
            <Text style={styles.okPillText}>Không nợ môn</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    justifyContent: 'space-between',
  },
  kpiPrimary: {
    flex: 1.15,
    backgroundColor: '#EFF6FF',
    borderColor: '#DBEAFE',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  kpiBigValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E3A8A',
  },
  kpiMidValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  rankPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
    marginTop: 4,
  },
  rankText: {
    fontSize: 10,
    fontWeight: '700',
  },
  progressTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 7,
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#10B981',
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  detailCell: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
    paddingRight: 4,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  expandText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  failedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  failedPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  okPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  okPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
});

export default GradeStatistics;
