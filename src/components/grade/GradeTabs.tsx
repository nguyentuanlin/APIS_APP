import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';

type TabKey = 'bangdiem' | 'hocphanno' | 'khoi' | 'dangky' | 'quyetdinh' | 'vanbang' | 'canhbao' | 'renluyen';

interface GradeTabsProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}

const TABS: {
  key: TabKey;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  danger?: boolean;
}[] = [
  { key: 'bangdiem', icon: 'fact-check', label: 'Bảng điểm' },
  { key: 'hocphanno', icon: 'error-outline', label: 'Học phần nợ', danger: true },
  { key: 'khoi', icon: 'category', label: 'Khối kiến thức' },
  { key: 'dangky', icon: 'assignment', label: 'Kết quả ĐK' },
  { key: 'renluyen', icon: 'emoji-events', label: 'Rèn luyện' },
  { key: 'quyetdinh', icon: 'gavel', label: 'Quyết định' },
  { key: 'vanbang', icon: 'workspace-premium', label: 'VB - Chứng chỉ' },
  { key: 'canhbao', icon: 'report-problem', label: 'Cảnh báo HV' },
];

const GradeTabs: React.FC<GradeTabsProps> = ({ activeTab, onTabChange, badges }) => {
  const styles = useAdaptiveStyles(baseStyles);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const count = badges?.[tab.key];
        const isDangerBadge = tab.danger && count && count > 0;

        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.pill, isActive && styles.pillActive]}
            onPress={() => onTabChange(tab.key)}
            activeOpacity={0.75}
          >
            <MaterialIcons
              name={tab.icon}
              size={16}
              color={isActive ? '#FFFFFF' : isDangerBadge ? '#DC2626' : '#64748B'}
            />
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
            {count !== undefined && count > 0 && (
              <View
                style={[
                  styles.badge,
                  isActive
                    ? styles.badgeOnActive
                    : isDangerBadge
                      ? styles.badgeDanger
                      : styles.badgeDefault,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    isActive
                      ? styles.badgeTextOnActive
                      : isDangerBadge
                        ? styles.badgeTextDanger
                        : styles.badgeTextDefault,
                  ]}
                >
                  {count}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const baseStyles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  container: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 3,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  labelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDefault: {
    backgroundColor: '#F1F5F9',
  },
  badgeOnActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  badgeDanger: {
    backgroundColor: '#FEE2E2',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextDefault: {
    color: '#475569',
  },
  badgeTextOnActive: {
    color: '#FFFFFF',
  },
  badgeTextDanger: {
    color: '#DC2626',
  },
});

export default GradeTabs;
export type { TabKey };
