import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export interface BootStepItem {
  key: string;
  label: string;
  done: boolean;
}

interface SystemBootLoaderProps {
  visible: boolean;
  /** Tiến độ 0 -> 1 */
  progress?: number;
  statusText?: string;
  subtitle?: string;
  steps?: BootStepItem[];
}

/**
 * Màn hình hiệu ứng khởi động & đồng bộ dữ liệu hệ thống toàn màn hình:
 * - Phủ kín 100% màn hình bằng kích thước thực (tránh lỗi split-screen trên RN mới)
 * - Gradient xanh hoàng gia, vòng sáng nhịp thở (pulse halo), icon xoay cho bước đang tải
 * - Bố cục flex theo safe area, tuyệt đối không chồng chữ
 * - Fade-out mượt khi toàn bộ dữ liệu Dashboard đã sẵn sàng
 */
const SystemBootLoader: React.FC<SystemBootLoaderProps> = ({
  visible,
  progress = 0.25,
  statusText = 'Đang khởi động hệ thống...',
  subtitle = 'CỔNG THÔNG TIN ĐÀO TẠO',
  steps,
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [mounted, setMounted] = useState(visible);

  const containerOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const logoFloat = useRef(new Animated.Value(0)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(progress)).current;

  // Hiện / ẩn mượt với fade + scale nhẹ
  useEffect(() => {
    if (visible) {
      setMounted(true);
      containerScale.setValue(1);
      Animated.timing(containerOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(containerScale, {
          toValue: 1.03,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, mounted, containerOpacity, containerScale]);

  // Thanh tiến độ chạy mượt
  useEffect(() => {
    const clamped = Math.max(0.06, Math.min(1, progress));
    Animated.timing(progressAnim, {
      toValue: clamped,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  // Vòng sáng lan tỏa, icon nhấp nhô & spinner xoay liên tục
  useEffect(() => {
    if (!mounted) return;

    const ring1Anim = Animated.loop(
      Animated.timing(pulse1, {
        toValue: 1,
        duration: 2100,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );

    const ring2Anim = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(pulse2, {
          toValue: 1,
          duration: 2100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    const floatAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(logoFloat, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(logoFloat, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const syncSpin = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    ring1Anim.start();
    ring2Anim.start();
    floatAnim.start();
    syncSpin.start();

    return () => {
      ring1Anim.stop();
      ring2Anim.stop();
      floatAnim.stop();
      syncSpin.stop();
      pulse1.setValue(0);
      pulse2.setValue(0);
      logoFloat.setValue(0);
      spinAnim.setValue(0);
    };
  }, [mounted, pulse1, pulse2, logoFloat, spinAnim]);

  if (!mounted) return null;

  const ring1Style = {
    transform: [
      {
        scale: pulse1.interpolate({
          inputRange: [0, 1],
          outputRange: [0.95, 1.85],
        }),
      },
    ],
    opacity: pulse1.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0.5, 0.25, 0],
    }),
  };

  const ring2Style = {
    transform: [
      {
        scale: pulse2.interpolate({
          inputRange: [0, 1],
          outputRange: [0.95, 1.85],
        }),
      },
    ],
    opacity: pulse2.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0.45, 0.2, 0],
    }),
  };

  const emblemStyle = {
    transform: [
      {
        translateY: logoFloat.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -6],
        }),
      },
    ],
  };

  const spinStyle = {
    transform: [
      {
        rotate: spinAnim.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '360deg'],
        }),
      },
    ],
  };

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['6%', '100%'],
  });

  const pctDisplay = Math.round(Math.max(0, Math.min(1, progress)) * 100);

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.overlay,
        {
          width: screenWidth,
          height: screenHeight,
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient
        colors={colors.bootGradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={styles.fullBg}
      />

      {/* Ambient decorative glows */}
      <View pointerEvents="none" style={styles.orbTop} />
      <View pointerEvents="none" style={styles.orbBottom} />

      <View
        style={[
          styles.layoutWrap,
          {
            paddingTop: Math.max(insets.top + 20, 48),
            paddingBottom: Math.max(insets.bottom + 24, 34),
          },
        ]}
      >
        {/* Top subtle system pill */}
        <View style={styles.topPill}>
          <View style={styles.liveDot} />
          <Text style={styles.topPillText}>HỆ THỐNG ĐÀO TẠO TRỰC TUYẾN</Text>
        </View>

        {/* Center main stack */}
        <View style={styles.centerBox}>
          {/* Animated Halo Emblem */}
          <View style={styles.haloWrap}>
            <Animated.View style={[styles.pulseRing, ring1Style]} />
            <Animated.View style={[styles.pulseRing, ring2Style]} />
            <Animated.View style={[styles.emblemOuter, emblemStyle]}>
              <View style={styles.emblemInner}>
                <MaterialIcons name="school" size={40} color="#1E3A8A" />
              </View>
            </Animated.View>
          </View>

          <Text style={styles.title}>{subtitle}</Text>
          <Text style={styles.status}>{statusText}</Text>

          {/* Smooth Progress Bar */}
          <View style={styles.progressSection}>
            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFill, { width: barWidth }]} />
            </View>
            <Text style={styles.pctText}>{pctDisplay}%</Text>
          </View>

          {/* Live Step Checklist */}
          {steps && steps.length > 0 && (
            <View style={styles.stepsCard}>
              {steps.map((st) => (
                <View key={st.key} style={styles.stepRow}>
                  <View
                    style={[
                      styles.stepIconWrap,
                      st.done ? styles.stepIconDone : styles.stepIconPending,
                    ]}
                  >
                    {st.done ? (
                      <MaterialIcons name="check" size={14} color="#059669" />
                    ) : (
                      <Animated.View style={spinStyle}>
                        <MaterialIcons name="sync" size={14} color="#93C5FD" />
                      </Animated.View>
                    )}
                  </View>
                  <Text
                    style={[styles.stepLabel, st.done && styles.stepLabelDone]}
                    numberOfLines={1}
                  >
                    {st.label}
                  </Text>
                  <Text style={[styles.stepState, st.done && styles.stepStateDone]}>
                    {st.done ? 'Xong' : 'Đang tải'}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Bottom caption — normal flex flow, never overlaps stepsCard */}
        <Text style={styles.footerText}>
          Đang đồng bộ đầy đủ dữ liệu trước khi vào hệ thống...
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 9999,
    overflow: 'hidden',
    backgroundColor: '#0B1F4D',
  },
  fullBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  orbTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(96, 165, 250, 0.16)',
  },
  orbBottom: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
  },
  layoutWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  topPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E0F2FE',
    letterSpacing: 0.8,
  },
  centerBox: {
    width: '100%',
    maxWidth: 350,
    alignItems: 'center',
  },
  haloWrap: {
    width: 124,
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pulseRing: {
    position: 'absolute',
    width: 94,
    height: 94,
    borderRadius: 47,
    borderWidth: 2,
    borderColor: 'rgba(191, 219, 254, 0.55)',
    backgroundColor: 'rgba(147, 197, 253, 0.12)',
  },
  emblemOuter: {
    width: 90,
    height: 90,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemInner: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  status: {
    fontSize: 13.5,
    color: '#DBEAFE',
    marginTop: 7,
    textAlign: 'center',
    fontWeight: '500',
  },
  progressSection: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#60A5FA',
  },
  pctText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    minWidth: 36,
    textAlign: 'right',
  },
  stepsCard: {
    width: '100%',
    marginTop: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 11,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconDone: {
    backgroundColor: '#D1FAE5',
  },
  stepIconPending: {
    backgroundColor: 'rgba(147, 197, 253, 0.16)',
  },
  stepLabel: {
    flex: 1,
    fontSize: 13,
    color: '#BFDBFE',
    fontWeight: '500',
  },
  stepLabelDone: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stepState: {
    fontSize: 11,
    fontWeight: '600',
    color: '#93C5FD',
  },
  stepStateDone: {
    color: '#6EE7B7',
  },
  footerText: {
    fontSize: 12,
    color: 'rgba(219, 234, 254, 0.78)',
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default SystemBootLoader;
