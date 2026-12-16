import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_HOST } from '../../config/apiHosts';
import { MicrosoftSSOWebView } from '../../components/MicrosoftSSOWebView';
import { MicrosoftUserInfo } from '../../services/chung/microsoftSSOService';
import { GoogleSSOWebView } from '../../components/GoogleSSOWebView';
import { GoogleUserInfo } from '../../services/chung/googleSSOService';

const LoginScreen = () => {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const passwordInputRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberAccount, setRememberAccount] = useState(true);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [showMicrosoftSSO, setShowMicrosoftSSO] = useState(false);
  const [showGoogleSSO, setShowGoogleSSO] = useState(false);

  const { login, loginWithSSO, isLoading: isLoginLoading } = useAuth();
  const isLoading = isLoginLoading;

  useEffect(() => {
    const loadRememberedAccount = async () => {
      try {
        const stored = await AsyncStorage.getItem('remembered_account');
        if (stored) {
          setEmail(stored);
          setRememberAccount(true);
        }
      } catch {
        // ignore
      }
    };
    loadRememberedAccount();
  }, []);

  const handleLogin = async () => {
    setErrorMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ tài khoản và mật khẩu.');
      return;
    }

    try {
      await login(email.trim(), password);
      try {
        if (rememberAccount) {
          await AsyncStorage.setItem('remembered_account', email.trim());
        } else {
          await AsyncStorage.removeItem('remembered_account');
        }
      } catch {}
    } catch (error: any) {
      const rawMessage = String(error?.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
      setErrorMessage(rawMessage);
    }
  };

  const handleForgotPassword = async () => {
    try {
      await WebBrowser.openBrowserAsync(`${API_HOST}/congthongtin/pages/forgetpass.aspx`);
    } catch {
      Alert.alert(
        'Quên mật khẩu',
        `Vui lòng truy cập ${API_HOST}/congthongtin/pages/forgetpass.aspx trên trình duyệt để đặt lại mật khẩu.`,
      );
    }
  };

  const handleHelp = () => {
    Alert.alert(
      'Trợ giúp đăng nhập',
      `• Sinh viên đăng nhập bằng Mã sinh viên và mật khẩu cổng đào tạo (${API_HOST}).\n• Có thể chọn "Google" hoặc "Microsoft" nếu tài khoản email đã được liên kết với trường.\n• Nếu quên mật khẩu, chọn "Quên mật khẩu?" hoặc liên hệ phòng Đào tạo / CNTT.`,
      [
        { text: 'Đóng', style: 'cancel' },
        {
          text: 'Mở cổng web',
          onPress: () => WebBrowser.openBrowserAsync(`${API_HOST}/sinhvien/login/sinhvien`).catch(() => {}),
        },
      ],
    );
  };

  const handleMicrosoftLogin = () => setShowMicrosoftSSO(true);

  const handleMicrosoftSSOSuccess = async (userInfo: MicrosoftUserInfo) => {
    setShowMicrosoftSSO(false);
    try {
      await loginWithSSO({
        email: userInfo.email,
        name: userInfo.name,
        provider: 'microsoft',
      });
    } catch (error: any) {
      Alert.alert('Lỗi', error.message || 'Không thể tạo phiên SSO');
    }
  };

  const handleMicrosoftSSOError = (error: Error) => {
    setShowMicrosoftSSO(false);
    Alert.alert('Lỗi đăng nhập Microsoft', error.message);
  };

  const handleMicrosoftSSOCancel = () => setShowMicrosoftSSO(false);

  const handleGoogleLogin = () => setShowGoogleSSO(true);

  const handleGoogleSSOSuccess = async (userInfo: GoogleUserInfo) => {
    setShowGoogleSSO(false);
    try {
      await loginWithSSO({
        email: userInfo.email,
        name: userInfo.name,
        provider: 'google',
        portalUrl: userInfo.portalUrl,
        tokenJWT: userInfo.tokenJWT,
      });
    } catch (error: any) {
      Alert.alert('Lỗi', error.message || 'Không thể tạo phiên SSO');
    }
  };

  const handleGoogleSSOError = (error: Error) => {
    setShowGoogleSSO(false);
    Alert.alert('Lỗi đăng nhập Google', error.message);
  };

  const handleGoogleSSOCancel = () => setShowGoogleSSO(false);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Full-bleed Rich Royal Blue Gradient */}
      <LinearGradient
        colors={colors.bootGradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle Decorative Glass Orbs (không bị cắt mép ảnh) */}
      <View pointerEvents="none" style={styles.orbTopRight} />
      <View pointerEvents="none" style={styles.orbMidLeft} />
      <View pointerEvents="none" style={styles.orbBottomRight} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 24, 52),
              paddingBottom: Math.max(insets.bottom + 24, 32),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Top Brand Header */}
          <View style={styles.brandHeader}>
            <View style={styles.logoRing}>
              <View style={styles.logoCircle}>
                <MaterialIcons name="school" size={36} color="#1E3A8A" />
              </View>
            </View>
            <Text style={styles.portalTitle}>CỔNG THÔNG TIN ĐÀO TẠO</Text>
            <Text style={styles.portalSubtitle}>Hệ thống quản lý học tập sinh viên & giảng viên</Text>
          </View>

          {/* Elevated Login Card */}
          <View
            style={[
              styles.formCard,
              isDark && {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.cardHeading, { color: colors.text }]}>Đăng nhập</Text>
            <Text style={[styles.cardSubheading, { color: colors.textMuted }]}>
              Sử dụng tài khoản cổng đào tạo để tiếp tục
            </Text>

            {errorMessage ? (
              <View
                style={[
                  styles.errorContainer,
                  isDark && { backgroundColor: colors.dangerBg, borderColor: 'rgba(248,113,113,0.3)' },
                ]}
              >
                <MaterialIcons name="error-outline" size={18} color={colors.dangerText} />
                <Text style={[styles.errorText, { color: colors.dangerText }]}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Account Input */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Tài khoản</Text>
            <View
              style={[
                styles.inputWrapper,
                isDark && { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                focusedField === 'email' && [
                  styles.inputWrapperFocused,
                  isDark && { backgroundColor: colors.cardElevated, borderColor: colors.primary },
                ],
              ]}
            >
              <MaterialIcons
                name="person-outline"
                size={20}
                color={focusedField === 'email' ? colors.primary : colors.placeholder}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Mã sinh viên hoặc email"
                placeholderTextColor={colors.placeholder}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMessage) setErrorMessage('');
                }}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField((f) => (f === 'email' ? null : f))}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                editable={!isLoading}
              />
              {!!email && !isLoading && (
                <TouchableOpacity
                  onPress={() => setEmail('')}
                  style={styles.trailingIcon}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="close" size={18} color={colors.placeholder} />
                </TouchableOpacity>
              )}
            </View>

            {/* Password Input */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Mật khẩu</Text>
            <View
              style={[
                styles.inputWrapper,
                isDark && { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                focusedField === 'password' && [
                  styles.inputWrapperFocused,
                  isDark && { backgroundColor: colors.cardElevated, borderColor: colors.primary },
                ],
              ]}
            >
              <MaterialCommunityIcons
                name="lock-outline"
                size={20}
                color={focusedField === 'password' ? colors.primary : colors.placeholder}
                style={styles.inputIcon}
              />
              <TextInput
                ref={passwordInputRef}
                style={[styles.input, { color: colors.text }]}
                placeholder="Nhập mật khẩu"
                placeholderTextColor={colors.placeholder}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMessage) setErrorMessage('');
                }}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField((f) => (f === 'password' ? null : f))}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                editable={!isLoading}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.trailingIcon}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility' : 'visibility-off'}
                  size={20}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            {/* Remember + Forgot Password Row */}
            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.rememberRow}
                onPress={() => setRememberAccount((v) => !v)}
                disabled={isLoading}
                activeOpacity={0.7}
              >
                <MaterialIcons
                  name={rememberAccount ? 'check-box' : 'check-box-outline-blank'}
                  size={19}
                  color={rememberAccount ? colors.primary : colors.placeholder}
                />
                <Text style={[styles.rememberText, { color: colors.textSecondary }]}>
                  Ghi nhớ tài khoản
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleForgotPassword} disabled={isLoading} activeOpacity={0.7}>
                <Text style={[styles.forgotText, { color: colors.primary }]}>Quên mật khẩu?</Text>
              </TouchableOpacity>
            </View>

            {/* Primary Login Button */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={isLoading}
              activeOpacity={0.85}
              style={[styles.loginBtnWrap, isLoading && styles.btnDisabled]}
            >
              <LinearGradient
                colors={['#2563EB', '#1E3A8A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginButton}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.loginButtonText}>ĐĂNG NHẬP</Text>
                    <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>Hoặc đăng nhập nhanh</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Clean 2-Column SSO Buttons */}
            <View style={styles.ssoRow}>
              <TouchableOpacity
                style={[
                  styles.ssoBtn,
                  isDark && { backgroundColor: colors.cardSoft, borderColor: colors.border },
                  isLoading && styles.btnDisabled,
                ]}
                onPress={handleGoogleLogin}
                disabled={isLoading}
                activeOpacity={0.78}
              >
                <MaterialCommunityIcons name="google" size={20} color="#EA4335" />
                <Text style={[styles.ssoBtnText, { color: colors.text }]}>Google</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.ssoBtn,
                  isDark && { backgroundColor: colors.cardSoft, borderColor: colors.border },
                  isLoading && styles.btnDisabled,
                ]}
                onPress={handleMicrosoftLogin}
                disabled={isLoading}
                activeOpacity={0.78}
              >
                <MaterialCommunityIcons name="microsoft" size={20} color="#0078D4" />
                <Text style={[styles.ssoBtnText, { color: colors.text }]}>Microsoft</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Subtle Bottom Help Footer */}
          <TouchableOpacity
            style={styles.helpFooter}
            onPress={handleHelp}
            disabled={isLoading}
            activeOpacity={0.75}
          >
            <MaterialIcons name="help-outline" size={16} color="#BFDBFE" />
            <Text style={styles.helpFooterText}>Cần hỗ trợ đăng nhập? Xem hướng dẫn</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <MicrosoftSSOWebView
        visible={showMicrosoftSSO}
        onSuccess={handleMicrosoftSSOSuccess}
        onError={handleMicrosoftSSOError}
        onCancel={handleMicrosoftSSOCancel}
      />

      <GoogleSSOWebView
        visible={showGoogleSSO}
        onSuccess={handleGoogleSSOSuccess}
        onError={handleGoogleSSOError}
        onCancel={handleGoogleSSOCancel}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0F2557',
  },
  flex: {
    flex: 1,
  },
  orbTopRight: {
    position: 'absolute',
    top: -70,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(96, 165, 250, 0.18)',
  },
  orbMidLeft: {
    position: 'absolute',
    top: '32%',
    left: -90,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(147, 197, 253, 0.1)',
  },
  orbBottomRight: {
    position: 'absolute',
    bottom: -80,
    right: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoRing: {
    width: 84,
    height: 84,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  portalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  portalSubtitle: {
    fontSize: 13,
    color: '#DBEAFE',
    marginTop: 4,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 22,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  cardHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSubheading: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 3,
    marginBottom: 18,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#B91C1C',
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 50,
    marginBottom: 14,
  },
  inputWrapperFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2563EB',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#0F172A',
  },
  trailingIcon: {
    padding: 4,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -2,
    marginBottom: 18,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rememberText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 13,
    color: '#1D4ED8',
    fontWeight: '700',
  },
  loginBtnWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
    marginBottom: 18,
  },
  loginButton: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  ssoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ssoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ssoBtnText: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '700',
  },
  helpFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 22,
    paddingVertical: 6,
  },
  helpFooterText: {
    fontSize: 13,
    color: '#DBEAFE',
    fontWeight: '600',
  },
});

export default LoginScreen;
