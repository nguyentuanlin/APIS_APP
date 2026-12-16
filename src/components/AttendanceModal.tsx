import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import attendanceService, { AttendanceRecord } from '../services/sinhVien/attendanceService';
import { useTheme, createAdaptiveStyleSheet } from '../contexts/ThemeContext';

interface AttendanceModalProps {
  visible: boolean;
  onClose: () => void;
  lopHocPhanId: string;
  lopHocPhanTen: string;
  ngayHoc?: string;
}

const normalizeDate = (raw?: string | null) => {
  const parts = String(raw || '').trim().split('/');
  if (parts.length !== 3) return String(raw || '').trim();
  const [d, m, y] = parts.map((p) => parseInt(p, 10));
  if (!d || !m || !y) return String(raw || '').trim();
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
};

const classifyStatus = (raw?: string | null) => {
  const text = String(raw || '').toLowerCase();
  if (text.includes('có mặt') || text.includes('present')) {
    return { kind: 'present' as const, color: '#059669', bg: '#ECFDF5', icon: 'check-circle' };
  }
  if (text.includes('có phép') || text.includes('phép')) {
    return { kind: 'excused' as const, color: '#D97706', bg: '#FFFBEB', icon: 'event-busy' };
  }
  if (text.includes('muộn') || text.includes('late')) {
    return { kind: 'late' as const, color: '#D97706', bg: '#FFFBEB', icon: 'schedule' };
  }
  return { kind: 'absent' as const, color: '#DC2626', bg: '#FEF2F2', icon: 'cancel' };
};

const AttendanceModal: React.FC<AttendanceModalProps> = ({
  visible,
  onClose,
  lopHocPhanId,
  lopHocPhanTen,
  ngayHoc,
}) => {
  useTheme();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [scope, setScope] = useState<'all' | 'day'>('all');

  const selectedDateNorm = normalizeDate(ngayHoc);

  useEffect(() => {
    if (visible && lopHocPhanId) {
      setScope('all');
      loadAttendance();
    }
  }, [visible, lopHocPhanId]);

  const loadAttendance = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const data = await attendanceService.getAttendanceRecords(lopHocPhanId);
      setAttendanceList(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error('Error loading attendance:', error);
      setLoadError(error?.message || 'Không thể tải dữ liệu điểm danh.');
    } finally {
      setLoading(false);
    }
  };

  const displayList = useMemo(() => {
    if (scope === 'day' && selectedDateNorm) {
      return attendanceList.filter((x) => normalizeDate(x.NGAYGHINHAN) === selectedDateNorm);
    }
    return attendanceList;
  }, [attendanceList, scope, selectedDateNorm]);

  const stats = useMemo(() => {
    let present = 0;
    let excused = 0;
    let absent = 0;
    attendanceList.forEach((item) => {
      const c = classifyStatus(item.KIEUCHUYENCAN_TEN);
      if (c.kind === 'present') present += 1;
      else if (c.kind === 'excused' || c.kind === 'late') excused += 1;
      else absent += 1;
    });
    return { present, excused, absent };
  }, [attendanceList]);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />

        <View style={styles.popup}>
          {/* Header gradient */}
          <LinearGradient colors={['#10B981', '#059669']} style={styles.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <View style={styles.headerTitleRow}>
                <MaterialIcons name="fact-check" size={20} color="#FFFFFF" />
                <Text style={styles.headerTitle}>Kết quả điểm danh</Text>
              </View>
              <Text style={styles.headerSub} numberOfLines={2}>
                {lopHocPhanTen || 'Lớp học phần'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>

          {/* 3 ô thống kê nhanh cả học phần */}
          {!loading && !loadError && attendanceList.length > 0 && (
            <View style={styles.kpiRow}>
              <View style={[styles.kpiBox, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                <Text style={[styles.kpiNum, { color: '#059669' }]}>{stats.present}</Text>
                <Text style={[styles.kpiLabel, { color: '#047857' }]}>Có mặt</Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                <Text style={[styles.kpiNum, { color: '#D97706' }]}>{stats.excused}</Text>
                <Text style={[styles.kpiLabel, { color: '#B45309' }]}>Phép / Muộn</Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
                <Text style={[styles.kpiNum, { color: '#DC2626' }]}>{stats.absent}</Text>
                <Text style={[styles.kpiLabel, { color: '#B91C1C' }]}>Vắng KP</Text>
              </View>
            </View>
          )}

          {/* Tab chuyển Cả học phần / Ngày đang chọn */}
          {!!selectedDateNorm && !loading && attendanceList.length > 0 && (
            <View style={styles.scopeRow}>
              <TouchableOpacity
                style={[styles.scopeBtn, scope === 'all' && styles.scopeBtnActive]}
                onPress={() => setScope('all')}
              >
                <Text style={[styles.scopeText, scope === 'all' && styles.scopeTextActive]}>
                  Cả học phần ({attendanceList.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scopeBtn, scope === 'day' && styles.scopeBtnActive]}
                onPress={() => setScope('day')}
              >
                <Text style={[styles.scopeText, scope === 'day' && styles.scopeTextActive]}>
                  Ngày {selectedDateNorm.slice(0, 5)}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Danh sách buổi điểm danh */}
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.centerText}>Đang tải kết quả điểm danh...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.centerBox}>
              <MaterialIcons name="cloud-off" size={38} color="#DC2626" />
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={loadAttendance}>
                <Text style={styles.retryBtnText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : displayList.length === 0 ? (
            <View style={styles.centerBox}>
              <MaterialIcons name="event-note" size={42} color="#CBD5E1" />
              <Text style={styles.centerText}>
                {scope === 'day'
                  ? `Chưa có điểm danh ngày ${selectedDateNorm}`
                  : 'Chưa có dữ liệu điểm danh cho học phần này'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={displayList}
              keyExtractor={(item, idx) => `${item.ID || item.NGAYGHINHAN}_${idx}`}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
              renderItem={({ item, index }) => {
                const status = classifyStatus(item.KIEUCHUYENCAN_TEN);
                const isCurrentDay =
                  !!selectedDateNorm && normalizeDate(item.NGAYGHINHAN) === selectedDateNorm;
                return (
                  <View style={[styles.rowCard, isCurrentDay && styles.rowCardHighlight]}>
                    <View style={styles.sttBadge}>
                      <Text style={styles.sttText}>{index + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.rowTop}>
                        <Text style={styles.rowDate}>{normalizeDate(item.NGAYGHINHAN)}</Text>
                        {isCurrentDay && (
                          <View style={styles.currentDayPill}>
                            <Text style={styles.currentDayText}>Buổi đang xem</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.rowMeta}>
                        Tiết {item.TIETBATDAU} – {item.TIETKETTHUC}
                        {item.SOLUONG != null ? ` · ${item.SOLUONG} tiết` : ''}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
                      <MaterialIcons name={status.icon as any} size={13} color={status.color} />
                      <Text style={[styles.statusText, { color: status.color }]} numberOfLines={1}>
                        {item.KIEUCHUYENCAN_TEN || 'Không rõ'}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  popup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    width: '100%',
    maxHeight: '84%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
    lineHeight: 17,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  kpiBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center',
  },
  kpiNum: { fontSize: 18, fontWeight: '800' },
  kpiLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
  },
  scopeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  scopeBtnActive: {
    backgroundColor: '#059669',
  },
  scopeText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  scopeTextActive: { color: '#FFFFFF' },
  list: {
    flexGrow: 0,
    maxHeight: 380,
  },
  listContent: {
    padding: 14,
    gap: 8,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowCardHighlight: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  sttBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sttText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowDate: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  currentDayPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  currentDayText: { fontSize: 10, fontWeight: '700', color: '#15803D' },
  rowMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: 130,
  },
  statusText: { fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  centerBox: {
    paddingVertical: 38,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 10,
  },
  centerText: { fontSize: 13.5, color: '#64748B', textAlign: 'center' },
  errorText: { fontSize: 13.5, color: '#DC2626', textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 4,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
}));

export default AttendanceModal;
