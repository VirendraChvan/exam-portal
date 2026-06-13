import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { store } from './store';
import ProtectedRoute from './components/common/ProtectedRoute';
import Spinner from './components/common/Spinner';

// ─── Lazy-loaded pages ───
const HomePage          = lazy(() => import('./pages/public/HomePage'));
const LoginPage         = lazy(() => import('./pages/public/LoginPage'));
const ForgotPassword    = lazy(() => import('./pages/public/ForgotPasswordPage'));
const AdminPanel        = lazy(() => import('./pages/admin/AdminPanel'));
const SvDashboard       = lazy(() => import('./pages/supervisor/SvDashboard'));
const ManageExamList    = lazy(() => import('./pages/supervisor/ManageExam/ManageExamList'));
const ExamSettings      = lazy(() => import('./pages/supervisor/ManageExam/ExamSettings'));
const ManageCandidate   = lazy(() => import('./pages/supervisor/ManageCandidate/ManageCandidate'));
const ExamLaunchpad     = lazy(() => import('./pages/supervisor/ExamLaunchpad/ExamLaunchpad'));
const ExamRoom          = lazy(() => import('./pages/supervisor/ExamLaunchpad/ExamRoom'));
const ResultList        = lazy(() => import('./pages/supervisor/Results/ResultList'));
const CandResultList    = lazy(() => import('./pages/supervisor/Results/CandResultList'));
const CandQnaList       = lazy(() => import('./pages/supervisor/Results/CandQnaList'));
const ProfileManage     = lazy(() => import('./pages/supervisor/Profile/ProfileManage'));
const CandidateHome     = lazy(() => import('./pages/candidate/CandidateHome'));
const ExamDisplay       = lazy(() => import('./pages/candidate/ExamDisplay'));
const EndExam           = lazy(() => import('./pages/candidate/EndExam'));
const AccessDenied      = lazy(() => import('./pages/errors/AccessDenied'));
const NotFound          = lazy(() => import('./pages/errors/NotFound'));

const LoadingFallback = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
    <Spinner size="lg" />
  </div>
);

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1a1d27',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '10px',
              fontSize: '14px',
            },
            success: {
              iconTheme: { primary: '#f97316', secondary: '#fff' },
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#fff' },
            },
          }}
        />
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login-user" element={<LoginPage />} />
            <Route path="/Forgot-Password" element={<ForgotPassword />} />

            {/* Admin routes */}
            <Route
              path="/admin-panel"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <AdminPanel />
                </ProtectedRoute>
              }
            />

            {/* Supervisor routes */}
            <Route
              path="/sv-dashboard"
              element={
                <ProtectedRoute roles={['Supervisor']}>
                  <SvDashboard />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="manage-exam" replace />} />
              <Route path="manage-exam" element={<ManageExamList />} />
              <Route path="manage-exam/:examId" element={<ExamSettings />} />
              <Route path="manage-candidate" element={<ManageCandidate />} />
              <Route path="exam-launchpad" element={<ExamLaunchpad />} />
              <Route path="exam-launchpad/:scheduleId" element={<ExamRoom />} />
              <Route path="Result-List" element={<ResultList />} />
              <Route path="Result-List/CandList" element={<CandResultList />} />
              <Route path="Result-List/CandList/qna" element={<CandQnaList />} />
              <Route path="profile-manage" element={<ProfileManage />} />
            </Route>

            {/* Candidate routes */}
            <Route
              path="/exam"
              element={
                <ProtectedRoute roles={['Candidate']}>
                  <CandidateHome />
                </ProtectedRoute>
              }
            />
            <Route
              path="/exam/:examId/:scheduleId"
              element={
                <ProtectedRoute roles={['Candidate']}>
                  <ExamDisplay />
                </ProtectedRoute>
              }
            />
            <Route
              path="/exam/End-Exam"
              element={
                <ProtectedRoute roles={['Candidate']}>
                  <EndExam />
                </ProtectedRoute>
              }
            />

            {/* Error pages */}
            <Route path="/access-denied" element={<AccessDenied />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </Provider>
  );
}
