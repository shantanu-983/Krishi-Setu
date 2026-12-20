import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import NotificationDrawer from './components/notifications/NotificationDrawer';
import ProfileModal from './components/profile/ProfileModal';
import ProfileView from './components/profile/ProfileView';
import AuthModal from './components/auth/AuthModal';

// Engines & Pages
import HomeDashboard from './components/dashboard/HomeDashboard';
import MandiEngine from './components/mandi/MandiEngine';
import CropEngine from './components/crop/CropEngine';
import WeatherEngine from './components/weather/WeatherEngine';
import ScheduleEngine from './components/schedule/ScheduleEngine';
import SchemesEngine from './components/schemes/SchemesEngine';
import VillageDashboard from './components/village/VillageDashboard';
import AIAssistant from './components/ai/AIAssistant';
import YantraEngine from './components/yantra/YantraEngine';
import api from './api/client';

function MainAppShell() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modals & Drawers state
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState('login');
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(3);

  function handleOpenAuth(tab = 'login') {
    setAuthInitialTab(tab === 'register' ? 'register' : 'login');
    setIsAuthOpen(true);
  }

  // Redirect back to public landing homepage when user logs out
  useEffect(() => {
    function handleLogoutEvent() {
      setActiveTab((prev) => (prev === 'schedule' || prev === 'profile' ? 'dashboard' : prev));
    }
    window.addEventListener('krishi:logout', handleLogoutEvent);
    return () => window.removeEventListener('krishi:logout', handleLogoutEvent);
  }, []);

  // Initial fetch of unread count
  useEffect(() => {
    api.getNotifications()
      .then((res) => {
        if (res.ok && Array.isArray(res.data)) {
          let readIds = [];
          try {
            readIds = JSON.parse(localStorage.getItem('krishi_read_notifications') || '[]');
          } catch {
            readIds = [];
          }
          const unread = res.data.filter((n) => !readIds.includes(n.id)).length;
          setUnreadNotificationsCount(unread);
        }
      })
      .catch((err) => {
        console.debug('Failed to fetch notifications unread count:', err);
      });
  }, [isAuthenticated]);

  function handleSelectTab(tabKey) {
    setActiveTab(tabKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isLandingHome = activeTab === 'dashboard';

  return (
    <div className="min-h-screen bg-[#fdfcf8] dark:bg-[#101B16] text-slate-900 dark:text-[#F3F7F1] font-sans antialiased transition-colors flex flex-col">
      {/* 1. Unified Left-Side Navigation Drawer (Homepage + All Feature Pages, Desktop & Mobile) */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenAuth={handleOpenAuth}
      />

      {/* 2. Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {isLandingHome ? (
          <HomeDashboard
            onSelectTab={handleSelectTab}
            onOpenProfile={() => handleSelectTab('profile')}
            onOpenAuth={handleOpenAuth}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            isSidebarOpen={isMobileSidebarOpen}
          />
        ) : (
          <>
            {/* Top Header */}
            <Header
              activeTab={activeTab}
              isSidebarOpen={isMobileSidebarOpen}
              onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
              onOpenProfile={() => handleSelectTab('profile')}
              onOpenAuth={handleOpenAuth}
              onSelectTab={handleSelectTab}
              onToggleNotifications={() => setIsNotificationOpen((prev) => !prev)}
              unreadNotificationsCount={unreadNotificationsCount}
            />

            {/* Dynamic Main Workspace Container */}
            <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
              <div key={activeTab} className="ks-page-enter">
                {activeTab === 'mandi' && <MandiEngine onSelectTab={handleSelectTab} />}
                {activeTab === 'crop' && <CropEngine />}
                {activeTab === 'weather' && <WeatherEngine />}
                {activeTab === 'schedule' && (
                  <ScheduleEngine
                    onOpenAuth={handleOpenAuth}
                    onSelectTab={handleSelectTab}
                  />
                )}
                {activeTab === 'schemes' && <SchemesEngine />}
                {activeTab === 'yantra' && <YantraEngine onOpenAuth={handleOpenAuth} />}
                {activeTab === 'village' && <VillageDashboard />}
                {activeTab === 'ai-assistant' && <AIAssistant />}
                {activeTab === 'profile' && <ProfileView />}
              </div>
            </main>

            {/* Global Footer (for tool sub-views) */}
            <footer className="mt-auto border-t border-[#d9ead3] dark:border-[#34483A] bg-[#f6faf3]/60 dark:bg-[#17251D] py-5 px-4 sm:px-8 text-xs text-slate-500 dark:text-[#B6C5B8]">
              <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-center sm:text-left flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#65B832]" />
                  <span className="font-semibold text-[#075B35] dark:text-[#8BCF63]">
                    Krishi Setu • Smart Farming. Better Tomorrow.
                  </span>
                </div>

                <div className="flex items-center flex-wrap justify-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleSelectTab('dashboard')}
                    className="font-semibold text-[#075B35] dark:text-[#8BCF63] hover:underline"
                  >
                    Home
                  </button>
                  <span>•</span>
                  <a
                    href="http://localhost:3000/api/v1/docs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#075B35] dark:hover:text-[#F3F7F1] underline"
                  >
                    Swagger API
                  </a>
                  <span>•</span>
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#075B35] dark:hover:text-[#F3F7F1] underline"
                  >
                    Open-Meteo
                  </a>
                </div>
              </div>
            </footer>
          </>
        )}
      </div>

      {/* 3. Global Notification Center Slide-over */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        onSelectTab={handleSelectTab}
        onUpdateUnreadCount={(count) => setUnreadNotificationsCount(count)}
      />

      {/* 4. Farmer Profile Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />

      {/* 5. Authentication (Login / Register) Modal */}
      {isAuthOpen && (
        <AuthModal
          key={authInitialTab}
          isOpen={isAuthOpen}
          initialTab={authInitialTab}
          onClose={() => setIsAuthOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <MainAppShell />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
