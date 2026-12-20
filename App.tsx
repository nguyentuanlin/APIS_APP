  import 'react-native-gesture-handler';
  import './src/config/releaseGuard'; // Tắt debug logs ở bản build production
  import './src/services/chung/secureStorage'; // Lưu mã hóa Keychain/Keystore cho access_token & SSO tokens
  import './src/services/chung/browserHeaders'; // Referer/User-Agent/Accept-Language + 30s timeout + bắt 401 toàn cục
  import React, { useEffect } from 'react';
  import { SafeAreaProvider } from 'react-native-safe-area-context';
  import { NavigationContainer } from '@react-navigation/native';
  import { createNativeStackNavigator } from '@react-navigation/native-stack';
  import { AuthProvider, useAuth } from './src/contexts/AuthContext';
  import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
  import { scheduleService } from './src/services/sinhVien/scheduleService';
  import { fcmService } from './src/services/chung/fcmService';
  import LoginScreen from './src/screens/chung/LoginScreen';
  import HomeScreen from './src/screens/sinhVien/HomeScreen';
  import LecturerHomeScreen from './src/screens/giangVien/LecturerHomeScreen';
  import LecturerGradeEntryScreen from './src/screens/giangVien/LecturerGradeEntryScreen';
  import LecturerGradeEntryByPhachScreen from './src/screens/giangVien/LecturerGradeEntryByPhachScreen';
  import LecturerStudentInfoScreen from './src/screens/giangVien/LecturerStudentInfoScreen';
  import LecturerPhucKhaoScreen from './src/screens/giangVien/LecturerPhucKhaoScreen';
  import LecturerGradeSubmissionScreen from './src/screens/giangVien/LecturerGradeSubmissionScreen';
  import LecturerScheduleScreen from './src/screens/giangVien/LecturerScheduleScreen';
  import LecturerScheduleAdminScreen from './src/screens/giangVien/LecturerScheduleAdminScreen';
  import LecturerStudentScheduleScreen from './src/screens/giangVien/LecturerStudentScheduleScreen';
  import LecturerRoomScheduleScreen from './src/screens/giangVien/LecturerRoomScheduleScreen';
  import LecturerMultiRoomScheduleScreen from './src/screens/giangVien/LecturerMultiRoomScheduleScreen';
  import LecturerBusyTrackingScreen from './src/screens/giangVien/LecturerBusyTrackingScreen';
  import LecturerScheduleApprovalScreen from './src/screens/giangVien/LecturerScheduleApprovalScreen';
  import LecturerScheduleProcessingScreen from './src/screens/giangVien/LecturerScheduleProcessingScreen';
  import LecturerWorkloadScreen from './src/screens/giangVien/LecturerWorkloadScreen';
  import LecturerExamGradingScreen from './src/screens/giangVien/LecturerExamGradingScreen';
  import LecturerGradingProgressScreen from './src/screens/giangVien/LecturerGradingProgressScreen';
  import LecturerGradingProgressByClassScreen from './src/screens/giangVien/LecturerGradingProgressByClassScreen';
  import LecturerGradingProgressBySubjectScreen from './src/screens/giangVien/LecturerGradingProgressBySubjectScreen';
  import LecturerSurveyResultScreen from './src/screens/giangVien/LecturerSurveyResultScreen';
  import LecturerScoreDistributionScreen from './src/screens/giangVien/LecturerScoreDistributionScreen';
  import LecturerClassListScreen from './src/screens/giangVien/LecturerClassListScreen';
  import LecturerProfileHubScreen from './src/screens/giangVien/LecturerProfileHubScreen';
  import LecturerProcessScreen from './src/screens/giangVien/LecturerProcessScreen';
  import LecturerMenuSectionScreen from './src/screens/giangVien/LecturerMenuSectionScreen';
  import NewsScreen from './src/screens/chung/NewsScreen';
  import ProfileScreen from './src/screens/sinhVien/ProfileScreen';
  import RecruitmentScreen from './src/screens/sinhVien/RecruitmentScreen';
  import StudyScheduleScreen from './src/screens/sinhVien/StudyScheduleScreen';
  import ExamScheduleScreen from './src/screens/sinhVien/ExamScheduleScreen';
  import FinanceScreen from './src/screens/sinhVien/FinanceScreen';
  import GradeLookupScreen from './src/screens/sinhVien/GradeLookupScreen';
  import RegistrationMenuScreen from './src/screens/sinhVien/RegistrationMenuScreen';
  import ProfileDetailScreen from './src/screens/sinhVien/ProfileDetailScreen';
  import ViewProfileScreen from './src/screens/sinhVien/ViewProfileScreen';
  import ConfirmationScreen from './src/screens/sinhVien/ConfirmationScreen';
  import TrainingScoreScreen from './src/screens/sinhVien/TrainingScoreScreen';
  import TrainingScoreDetailScreen from './src/screens/sinhVien/TrainingScoreDetailScreen';
  import CurriculumScreen from './src/screens/sinhVien/CurriculumScreen';
  import AppealScreen from './src/screens/sinhVien/AppealScreen';
  import RegistrationResultScreen from './src/screens/sinhVien/RegistrationResultScreen';
  import CourseRegistrationScreen from './src/screens/sinhVien/CourseRegistrationScreen';
  import CourseClassDetailScreen from './src/screens/sinhVien/CourseClassDetailScreen';
  import GradeRecognitionScreen from './src/screens/sinhVien/GradeRecognitionScreen';
  import GraduationApplicationScreen from './src/screens/sinhVien/GraduationApplicationScreen';
  import WishlistRegistrationScreen from './src/screens/sinhVien/WishlistRegistrationScreen';
  import StudyOrientationScreen from './src/screens/sinhVien/StudyOrientationScreen';
  import ExamRetakeScreen from './src/screens/sinhVien/ExamRetakeScreen';
  import OneStopServiceScreen from './src/screens/sinhVien/OneStopServiceScreen';
  import OnlinePaymentScreen from './src/screens/sinhVien/OnlinePaymentScreen';
  import DocumentScreen from './src/screens/chung/DocumentScreen';
  import RegisteredClassesScreen from './src/screens/sinhVien/RegisteredClassesScreen';
  import TrainingCampusRegistrationScreen from './src/screens/sinhVien/TrainingCampusRegistrationScreen';
  import AdmissionConfirmationScreen from './src/screens/sinhVien/AdmissionConfirmationScreen';
  import StudentInfoConfirmationScreen from './src/screens/sinhVien/StudentInfoConfirmationScreen';
  import UniformRegistrationScreen from './src/screens/sinhVien/UniformRegistrationScreen';
  import CertificateRequestScreen from './src/screens/sinhVien/CertificateRequestScreen';
  import AdmissionEvidenceScreen from './src/screens/sinhVien/AdmissionEvidenceScreen';
  import EventRegistrationScreen from './src/screens/sinhVien/EventRegistrationScreen';
  import BusRegistrationScreen from './src/screens/sinhVien/BusRegistrationScreen';
  import MonthlyTicketScreen from './src/screens/sinhVien/MonthlyTicketScreen';
  import GradeRecognitionV3Screen from './src/screens/sinhVien/GradeRecognitionV3Screen';
  import ExamSurveyScreen from './src/screens/sinhVien/ExamSurveyScreen';
  import SystemBootLoader from './src/components/SystemBootLoader';
  import ErrorBoundary from './src/components/ErrorBoundary';
  import NetworkBanner from './src/components/NetworkBanner';
  import { View } from 'react-native';
  const Stack = createNativeStackNavigator();

  function Navigation() {
    const { isAuthenticated, isInitializing, user } = useAuth();
    const { navTheme, colors } = useTheme();

    const isLecturer = user?.userPortal === 'lecturer';

    // Preload dữ liệu khi user đã đăng nhập (chỉ áp dụng cho cổng sinh viên)
    useEffect(() => {
      if (isAuthenticated && user && !isLecturer) {
        // Trì hoãn preload lịch các tuần sau 3.5s để ưu tiên băng thông tuyệt đối cho boot Dashboard (hồ sơ, điểm GPA, học phí)
        const preloadTimer = setTimeout(() => {
          scheduleService.preloadScheduleData().catch(console.warn);
        }, 3500);
        // Đăng ký nhận push notification (FCM) sau khi đã đăng nhập
        fcmService.init(user).catch(err => console.warn('[FCM] init failed:', err));
        return () => clearTimeout(preloadTimer);
      }
    }, [isAuthenticated, user, isLecturer]);

    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <NavigationContainer theme={navTheme}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isAuthenticated ? (
            isLecturer ? (
              <>
                <Stack.Screen
                  name="LecturerHome"
                  component={LecturerHomeScreen}
                  options={{ animationTypeForReplace: 'pop' }}
                />
                <Stack.Screen name="News" component={NewsScreen} />
                <Stack.Screen name="LecturerGradeEntry" component={LecturerGradeEntryScreen} />
                <Stack.Screen name="LecturerGradeEntryByPhach" component={LecturerGradeEntryByPhachScreen} />
                <Stack.Screen name="LecturerStudentInfo" component={LecturerStudentInfoScreen} />
                <Stack.Screen name="LecturerPhucKhao" component={LecturerPhucKhaoScreen} />
                <Stack.Screen name="LecturerGradeSubmission" component={LecturerGradeSubmissionScreen} />
                <Stack.Screen name="LecturerSchedule" component={LecturerScheduleScreen} />
                <Stack.Screen name="LecturerScheduleAdmin" component={LecturerScheduleAdminScreen} />
                <Stack.Screen name="LecturerStudentSchedule" component={LecturerStudentScheduleScreen} />
                <Stack.Screen name="LecturerRoomSchedule" component={LecturerRoomScheduleScreen} />
                <Stack.Screen name="LecturerMultiRoomSchedule" component={LecturerMultiRoomScheduleScreen} />
                <Stack.Screen name="LecturerBusyTracking" component={LecturerBusyTrackingScreen} />
                <Stack.Screen name="LecturerScheduleApproval" component={LecturerScheduleApprovalScreen} />
                <Stack.Screen name="LecturerScheduleProcessing" component={LecturerScheduleProcessingScreen} />
                <Stack.Screen name="LecturerWorkload" component={LecturerWorkloadScreen} />
                <Stack.Screen name="LecturerExamGrading" component={LecturerExamGradingScreen} />
                <Stack.Screen name="LecturerGradingProgress" component={LecturerGradingProgressScreen} />
                <Stack.Screen name="LecturerGradingProgressByClass" component={LecturerGradingProgressByClassScreen} />
                <Stack.Screen name="LecturerGradingProgressBySubject" component={LecturerGradingProgressBySubjectScreen} />
                <Stack.Screen name="LecturerSurveyResult" component={LecturerSurveyResultScreen} />
                <Stack.Screen name="LecturerScoreDistribution" component={LecturerScoreDistributionScreen} />
                <Stack.Screen name="LecturerClassList" component={LecturerClassListScreen} />
                <Stack.Screen name="LecturerProfileHub" component={LecturerProfileHubScreen} />
                <Stack.Screen name="LecturerProcess" component={LecturerProcessScreen} />
                <Stack.Screen name="LecturerMenuSection" component={LecturerMenuSectionScreen} />
                <Stack.Screen name="Document" component={DocumentScreen} />
              </>
            ) : (
            <>
              <Stack.Screen
                name="Home"
                component={HomeScreen}
                options={{ animationTypeForReplace: 'pop' }}
              />
              <Stack.Screen name="News" component={NewsScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="Recruitment" component={RecruitmentScreen} />
              <Stack.Screen name="StudySchedule" component={StudyScheduleScreen} />
              <Stack.Screen name="ExamSchedule" component={ExamScheduleScreen} />
              <Stack.Screen name="Finance" component={FinanceScreen} />
              <Stack.Screen name="GradeLookup" component={GradeLookupScreen} />
              <Stack.Screen name="RegistrationMenu" component={RegistrationMenuScreen} />
              <Stack.Screen name="ProfileDetail" component={ProfileDetailScreen} />
              <Stack.Screen name="ViewProfile" component={ViewProfileScreen} />
              <Stack.Screen name="Confirmation" component={ConfirmationScreen} />
              <Stack.Screen name="TrainingScore" component={TrainingScoreScreen} />
              <Stack.Screen name="TrainingScoreDetail" component={TrainingScoreDetailScreen} />
              <Stack.Screen name="Curriculum" component={CurriculumScreen} />
              <Stack.Screen name="Appeal" component={AppealScreen} />
              <Stack.Screen name="RegistrationResult" component={RegistrationResultScreen} />
              <Stack.Screen name="CourseRegistration" component={CourseRegistrationScreen} />
              <Stack.Screen name="CourseClassDetail" component={CourseClassDetailScreen} />
              <Stack.Screen name="GradeRecognition" component={GradeRecognitionScreen} />
              <Stack.Screen name="GraduationApplication" component={GraduationApplicationScreen} />
              <Stack.Screen name="WishlistRegistration" component={WishlistRegistrationScreen} />
              <Stack.Screen name="StudyOrientation" component={StudyOrientationScreen} />
              <Stack.Screen name="ExamRetake" component={ExamRetakeScreen} />
              <Stack.Screen name="OneStopService" component={OneStopServiceScreen} />
              <Stack.Screen name="OnlinePayment" component={OnlinePaymentScreen} />
              <Stack.Screen name="RegisteredClasses" component={RegisteredClassesScreen} />
              <Stack.Screen name="TrainingCampusRegistration" component={TrainingCampusRegistrationScreen} />
              <Stack.Screen name="AdmissionConfirmation" component={AdmissionConfirmationScreen} />
              <Stack.Screen name="StudentInfoConfirmation" component={StudentInfoConfirmationScreen} />
              <Stack.Screen name="UniformRegistration" component={UniformRegistrationScreen} />
              <Stack.Screen name="CertificateRequest" component={CertificateRequestScreen} />
              <Stack.Screen name="AdmissionEvidence" component={AdmissionEvidenceScreen} />
              <Stack.Screen name="EventRegistration" component={EventRegistrationScreen} />
              <Stack.Screen name="BusRegistration" component={BusRegistrationScreen} />
              <Stack.Screen name="MonthlyTicket" component={MonthlyTicketScreen} />
              <Stack.Screen name="GradeRecognitionV3" component={GradeRecognitionV3Screen} />
              <Stack.Screen name="ExamSurvey" component={ExamSurveyScreen} />
              <Stack.Screen name="Document" component={DocumentScreen} />
            </>
            )
          ) : (
            <>
              <Stack.Screen
                name="Login"
                component={LoginScreen}
                options={{ animationTypeForReplace: 'push' }}
              />
            </>
          )}
        </Stack.Navigator>
        </NavigationContainer>

        {/* Cảnh báo mất kết nối mạng */}
        <NetworkBanner />

        {/* Hiệu ứng khởi động hệ thống toàn màn hình khi kiểm tra phiên đăng nhập */}
        <SystemBootLoader
          visible={isInitializing}
          progress={0.35}
          subtitle="CỔNG THÔNG TIN ĐÀO TẠO"
          statusText="Đang xác thực phiên đăng nhập..."
        />
      </View>
    );
  }

  export default function App() {
    return (
      <ErrorBoundary>
        <SafeAreaProvider>
          <ThemeProvider>
            <AuthProvider>
              <View style={{ flex: 1 }}>
                <Navigation />
              </View>
            </AuthProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </ErrorBoundary>
    );
  }
