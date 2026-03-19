/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { AppProvider, useAppContext } from './store/AppContext';
import { NotificationProvider } from './components/NotificationProvider';
import { Layout } from './components/Layout';
import { Login } from './components/Login';
import { motion, AnimatePresence } from 'framer-motion';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { SafeBoundary } from './components/SafeBoundary';

// Lazy load components for better performance
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const ServantDashboard = lazy(() => import('./components/ServantDashboard').then(m => ({ default: m.ServantDashboard })));
const StudentDashboard = lazy(() => import('./components/StudentDashboard').then(m => ({ default: m.StudentDashboard })));
const CanteenDashboard = lazy(() => import('./components/CanteenDashboard').then(m => ({ default: m.CanteenDashboard })));
const UsersList = lazy(() => import('./components/UsersList').then(m => ({ default: m.UsersList })));
const TestMobile = lazy(() => import('./pages/TestMobile'));

const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
  </div>
);

const ProtectedRoute = ({ children, allowedRoles }: any) => {
  const { currentUser } = useAppContext() as any;
  
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  
  if (!allowedRoles.includes(currentUser.role)) {
    // Redirect to their own dashboard if they try to access an unauthorized route
    return <Navigate to={`/dashboard/${currentUser.role}`} replace />;
  }
  
  return <>{children}</>;
};

const WelcomePopup = ({ user }: any) => {
  const { t, language } = useAppContext() as any;
  const getMessage = () => {
    const name = user?.name?.split(' - ')[0] || '';
    switch (user?.role) {
      case 'admin':
        return t('welcomeAdmin').replace('{name}', name);
      case 'servant':
        return t('welcomeServant').replace('{name}', name);
      case 'student':
        return t('welcomeStudent').replace('{name}', name);
      case 'canteen':
        return t('welcomeCanteen').replace('{name}', name);
      default:
        return t('welcomeDefault').replace('{name}', name);
    }
  };

  return (
    <div className="welcome-popup-container animate-welcome" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="welcome-popup-card">
        <h1 className="welcome-popup-text">{getMessage()}</h1>
      </div>
    </div>
  );
};

const AppContent = () => {
  const { currentUser } = useAppContext() as any;
  const [showWelcome, setShowWelcome] = useState(false);
  const prevUserRef = useRef<any>(currentUser);
  const location = useLocation();

  useEffect(() => {
    // Detect login: prevUser was null, currentUser is not null
    if (!prevUserRef.current && currentUser) {
      const welcomeKey = `hasSeenWelcome_${currentUser.id}`;
      const hasSeen = localStorage.getItem(welcomeKey);

      if (!hasSeen) {
        setShowWelcome(true);
        localStorage.setItem(welcomeKey, 'true');
        const timer = setTimeout(() => {
          setShowWelcome(false);
        }, 6000);
        return () => clearTimeout(timer);
      }
    }
    prevUserRef.current = currentUser;
  }, [currentUser?.id]);

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center bg-[#0b0f1a]">
      <div className="w-full flex flex-col relative flex-grow">
        <AnimatePresence>
          {showWelcome && currentUser && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -20 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              style={{ zIndex: 10000, position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}
            >
              <WelcomePopup user={currentUser} />
            </motion.div>
          )}
        </AnimatePresence>
        
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            <Route 
              path="/login" 
              element={currentUser ? <Navigate to={`/dashboard/${currentUser.role}`} replace /> : <Login />} 
            />
            <Route 
              path="*" 
              element={
                <Layout>
                  <Suspense fallback={<LoadingFallback />}>
                    <Routes>
                      <Route 
                        path="dashboard" 
                        element={currentUser ? <Navigate to={`/dashboard/${currentUser.role}`} replace /> : <Navigate to="/login" replace />} 
                      />
                      <Route 
                        path="dashboard/admin" 
                        element={
                          <ProtectedRoute allowedRoles={['admin']}>
                            <AdminDashboard />
                          </ProtectedRoute>
                        } 
                      />
                      <Route 
                        path="dashboard/servant" 
                        element={
                          <ProtectedRoute allowedRoles={['servant']}>
                            <ServantDashboard />
                          </ProtectedRoute>
                        } 
                      />
                      <Route 
                        path="dashboard/student" 
                        element={
                          <ProtectedRoute allowedRoles={['student']}>
                            <StudentDashboard />
                          </ProtectedRoute>
                        } 
                      />
                      <Route 
                        path="dashboard/canteen" 
                        element={
                          <ProtectedRoute allowedRoles={['canteen']}>
                            <CanteenDashboard />
                          </ProtectedRoute>
                        } 
                      />
                      <Route 
                        path="users" 
                        element={<UsersList />} 
                      />
                      <Route 
                        path="test" 
                        element={<TestMobile />} 
                      />
                      <Route 
                        path="/" 
                        element={<Navigate to={currentUser ? `/dashboard/${currentUser.role}` : "/login"} replace />} 
                      />
                      <Route 
                        path="*" 
                        element={<Navigate to="/" replace />} 
                      />
                    </Routes>
                  </Suspense>
                </Layout>
              } 
            />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <SafeBoundary>
      <AppProvider>
        <NotificationProvider>
          <Router>
            <AppContent />
          </Router>
        </NotificationProvider>
      </AppProvider>
    </SafeBoundary>
  );
}
