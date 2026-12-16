import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';

export interface StudentHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  hideBack?: boolean;
  rightIcon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onRightPress?: () => void;
  rightDisabled?: boolean;
  rightElement?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Header Gradient xanh tràn full StatusBar (không sọc trắng Dynamic Island),
 * bo tròn đáy 24px — dùng chung đồng bộ cho toàn bộ cổng sinh viên.
 */
const StudentHeader: React.FC<StudentHeaderProps> = ({
  title,
  subtitle,
  onBack,
  hideBack = false,
  rightIcon,
  onRightPress,
  rightDisabled = false,
  rightElement,
  children,
}) => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const handleBack = () => {
    if (onBack) onBack();
    else navigation.goBack();
  };

  return (
    <>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradient, { paddingTop: Math.max(insets.top + 8, 44) }]}
      >
        <View style={styles.topBar}>
          {hideBack ? (
            <View style={styles.placeholder} />
          ) : (
            <TouchableOpacity
              onPress={handleBack}
              style={styles.iconBtn}
              activeOpacity={0.75}
            >
              <MaterialIcons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}

          <View style={styles.center}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>

          {rightElement ? (
            rightElement
          ) : rightIcon && onRightPress ? (
            <TouchableOpacity
              onPress={onRightPress}
              disabled={rightDisabled}
              style={[styles.iconBtn, rightDisabled && { opacity: 0.5 }]}
              activeOpacity={0.75}
            >
              <MaterialIcons name={rightIcon} size={21} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>

        {children ? <View style={styles.extraSlot}>{children}</View> : null}
      </LinearGradient>
    </>
  );
};

const styles = StyleSheet.create({
  gradient: {
    paddingHorizontal: 16,
    paddingBottom: 15,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 38,
    height: 38,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
    fontWeight: '500',
  },
  extraSlot: {
    marginTop: 12,
  },
});

export default StudentHeader;
