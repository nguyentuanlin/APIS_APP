import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  ScrollView,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Instructor, StudyDay } from '../services/sinhVien/courseRegistrationService';
import { useTheme, createAdaptiveStyleSheet } from '../contexts/ThemeContext';

export interface FilterOptions {
  studyDays: number[];
  registrationMethod: 'all' | 'registered' | 'available';
  searchText: string;
}

interface CourseFilterModalProps {
  visible: boolean;
  onClose: () => void;
  onApplyFilter: (filters: FilterOptions) => void;
  availableInstructors: Instructor[];
  availableStudyDays: StudyDay[];
  currentFilters: FilterOptions;
}

const getShortDayName = (day: number): string => {
  const shortNames = ['', '', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  return shortNames[day] || `T${day}`;
};

const CourseFilterModal: React.FC<CourseFilterModalProps> = ({
  visible,
  onClose,
  onApplyFilter,
  availableStudyDays,
  currentFilters,
}) => {
  useTheme();
  const [filters, setFilters] = useState<FilterOptions>(currentFilters);

  useEffect(() => {
    setFilters(currentFilters);
  }, [currentFilters, visible]);

  const handleStudyDayToggle = (day: number) => {
    setFilters((prev) => ({
      ...prev,
      studyDays: prev.studyDays.includes(day)
        ? prev.studyDays.filter((d) => d !== day)
        : [...prev.studyDays, day],
    }));
  };

  const handleApply = () => {
    onApplyFilter(filters);
    onClose();
  };

  const handleReset = () => {
    const resetFilters: FilterOptions = {
      studyDays: [],
      registrationMethod: 'all',
      searchText: '',
    };
    setFilters(resetFilters);
    onApplyFilter(resetFilters);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={{ flex: 1, width: '100%' }} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>Lọc lớp & học phần</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={19} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Search Input */}
            <Text style={styles.label}>Từ khóa học phần</Text>
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={18} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                placeholder="Nhập mã hoặc tên học phần..."
                value={filters.searchText}
                onChangeText={(text) => setFilters((prev) => ({ ...prev, searchText: text }))}
                placeholderTextColor="#94A3B8"
              />
              {!!filters.searchText && (
                <TouchableOpacity onPress={() => setFilters((prev) => ({ ...prev, searchText: '' }))}>
                  <MaterialIcons name="close" size={17} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {/* Study Days */}
            {availableStudyDays.length > 0 && (
              <>
                <Text style={styles.label}>Lọc lớp theo thứ học</Text>
                <View style={styles.dayGrid}>
                  {availableStudyDays.map((studyDay) => {
                    const active = filters.studyDays.includes(studyDay.THUHOC);
                    return (
                      <TouchableOpacity
                        key={studyDay.THUHOC}
                        style={[styles.dayBtn, active && styles.dayBtnActive]}
                        onPress={() => handleStudyDayToggle(studyDay.THUHOC)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.dayText, active && styles.dayTextActive]}>
                          {getShortDayName(studyDay.THUHOC)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Status */}
            <Text style={styles.label}>Trạng thái đăng ký</Text>
            <View style={styles.statusRow}>
              {(
                [
                  { key: 'all', label: 'Tất cả' },
                  { key: 'available', label: 'Chưa ĐK' },
                  { key: 'registered', label: 'Đã ĐK' },
                ] as const
              ).map((opt) => {
                const active = filters.registrationMethod === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.statusPill, active && styles.statusPillActive]}
                    onPress={() => setFilters((prev) => ({ ...prev, registrationMethod: opt.key }))}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.statusText, active && styles.statusTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.75}>
              <Text style={styles.resetText}>Đặt lại</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyBtn} onPress={handleApply} activeOpacity={0.8}>
              <MaterialIcons name="check" size={18} color="#FFFFFF" />
              <Text style={styles.applyText}>Áp dụng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 26,
    maxHeight: '80%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  dayBtn: {
    width: 44,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  dayTextActive: {
    color: '#FFFFFF',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  statusPillActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  statusTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  resetBtn: {
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  applyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#1E3A8A',
  },
  applyText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
}));

export default CourseFilterModal;
