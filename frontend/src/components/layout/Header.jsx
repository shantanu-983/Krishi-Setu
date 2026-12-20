import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';

const PAGE_LABELS = {
  dashboard: { en: 'Home', hi: 'होम' },
  mandi: { en: 'Smart Mandi', hi: 'स्मार्ट मंडी' },
  crop: { en: 'Crop & Soil Recommendation', hi: 'फसल और मृदा सलाह' },
  weather: { en: 'Climate & Weather Risk', hi: 'मौसम व जलवायु जोखिम' },
  schemes: { en: 'Government Schemes (Yojanaye)', hi: 'सरकारी योजनाएं' },
  yantra: { en: 'Krishi Yantra (Machinery Rental)', hi: 'कृषि यंत्र (किराया सेवा)' },
  schedule: { en: 'Farming Schedule', hi: 'कृषि कार्यतालिका' },
  village: { en: 'Village Agriculture Hub', hi: 'ग्राम कृषि हब' },
  'ai-assistant': { en: 'AI Sahayak & Farming Tips', hi: 'एआई सहायक व सुझाव' },
  profile: { en: 'My Profile & Farm Settings', hi: 'प्रोफाइल व खेत सेटिंग्स' },
};

export default function Header({
  activeTab = 'mandi',
  isSidebarOpen = false,
  onOpenMobileSidebar,
  onOpenProfile,
  onOpenAuth,
  onSelectTab,
  onToggleNotifications,
  unreadNotificationsCount = 0,
}) {
  const { language, toggleLanguage } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const [weatherChip, setWeatherChip] = useState({ temp: '24°C', condition: 'Clear', icon: '☀️' });
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isHindi = language === 'hi';
  const currentLabel = PAGE_LABELS[activeTab]?.[isHindi ? 'hi' : 'en'] || activeTab;

  const farmerName = user?.name || (isHindi ? 'किसान मित्र' : 'Kisan Mitra');
  const initials = (isAuthenticated && user?.name ? user.name : 'K').trim().charAt(0).toUpperCase();

  // Close profile menu on outside click or Escape
  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setIsUserMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Fetch quick weather for user's coordinates
  useEffect(() => {
    let isMounted = true;
    const lat = user?.latitude || 26.8467;
    const lon = user?.longitude || 80.9462;

    const weatherFn = api.getDailyForecast || api.getWeather;
    if (typeof weatherFn !== 'function') return;

    weatherFn(lat, lon, 1)
      .then((res) => {
        if (!isMounted || !res || !res.ok || !res.data) return;
        const currentData = res.data.current;
        const todayForecast =
          (Array.isArray(res.data.forecastDays) && res.data.forecastDays[0]) ||
          (Array.isArray(res.data.daily) && res.data.daily[0]) ||
          null;

        if (currentData && currentData.temperatureC != null) {
          setWeatherChip({
            temp: `${Math.round(currentData.temperatureC)}°C`,
            condition: currentData.weatherDescription || (isHindi ? 'साफ़' : 'Clear'),
            icon: (currentData.precipitationMm || 0) > 2 ? '🌧️' : '☀️',
          });
        } else if (todayForecast) {
          const tempVal =
            todayForecast.maxTempC ??
            todayForecast.temperature_2m_max ??
            todayForecast.temp ??
            24;
          const rainVal =
            todayForecast.precipitationSumMm ??
            todayForecast.precipitation_sum ??
            0;
          const conditionDesc =
            todayForecast.weatherDescription ||
            (rainVal > 2
              ? isHindi ? 'वर्षा' : 'Rain'
              : isHindi ? 'साफ़' : 'Clear');

          setWeatherChip({
            temp: `${Math.round(tempVal)}°C`,
            condition: conditionDesc,
            icon: rainVal > 2 ? '🌧️' : '☀️',
          });
        }
      })
      .catch(() => {
        // Fallback default
      });

    return () => {
      isMounted = false;
    };
  }, [user, isHindi]);

  return (
    <header className="sticky top-0 z-30 min-h-16 sm:min-h-20 py-2 bg-[#fdfcf8]/95 dark:bg-[#101B16]/95 backdrop-blur-md flex items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 border-b border-[#d9ead3] dark:border-[#34483A] transition-colors max-w-full">
      {/* Left: Three-Line Hamburger Menu Button (Desktop & Mobile) + Breadcrumb Navigation */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-expanded={isSidebarOpen}
          className="w-9 h-9 rounded-full text-[#075B35] dark:text-[#8BCF63] bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] hover:bg-[#dff2d1] dark:hover:bg-[#24382B] flex items-center justify-center transition shrink-0"
          aria-label={isHindi ? 'नेविगेशन मेनू खोलें' : 'Open Navigation'}
          title={isHindi ? 'नेविगेशन मेनू' : 'Navigation Menu'}
        >
          <i className="ri-menu-line text-lg"></i>
        </button>

        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1 text-xs sm:text-sm min-w-0 flex-nowrap whitespace-nowrap">
            <li className="shrink-0">
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className="inline-flex items-center gap-1 text-[#075B35] dark:text-[#8BCF63] font-semibold hover:underline"
              >
                <i className="ri-home-5-line text-sm"></i>
                <span className="hidden sm:inline">{isHindi ? 'होम' : 'Home'}</span>
              </button>
            </li>
            <li aria-hidden="true" className="text-slate-400 dark:text-[#B6C5B8] shrink-0">
              <i className="ri-arrow-right-s-line text-sm"></i>
            </li>
            <li className="font-bold text-slate-900 dark:text-[#F3F7F1] truncate min-w-0">
              {currentLabel}
            </li>
          </ol>
          <p className="hidden sm:block text-[11px] text-slate-500 dark:text-[#B6C5B8] truncate mt-0.5">
            {isAuthenticated
              ? `${isHindi ? 'नमस्ते' : 'Namaste'}, ${farmerName}${
                  [user?.district, user?.state].filter(Boolean).length > 0
                    ? ` • ${[user?.district, user?.state].filter(Boolean).join(', ')}`
                    : ''
                }`
              : isHindi
              ? 'अतिथि सत्र • कार्यतालिका सहेजने के लिए साइन इन करें'
              : 'Guest session • Sign in to save schedules & bookings'}
          </p>
        </nav>
      </div>

      {/* Right Controls: Weather chip, Language selector, Light/Dark Theme toggle, Bell, User Account, Mobile Right Drawer Button */}
      <div className="flex items-center flex-nowrap gap-1.5 sm:gap-2 shrink-0 max-w-full">
        {/* Weather Quick Chip */}
        <button
          type="button"
          onClick={() => onSelectTab('weather')}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e7f3fe] dark:bg-[#1E3025] border border-[#c4e1fc] dark:border-[#34483A] text-xs font-semibold text-[#0D5C8A] dark:text-[#8BCF63] hover:brightness-95 transition"
          title={isHindi ? 'मौसम विस्तार देखें' : 'View weather outlook'}
        >
          <span>{weatherChip.icon}</span>
          <span>{weatherChip.temp} • {weatherChip.condition}</span>
        </button>

        {/* Language Selector Pill (Preserved Global Switch) */}
        <button
          type="button"
          onClick={toggleLanguage}
          title={isHindi ? 'Switch to English' : 'हिंदी में बदलें'}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:bg-[#e1f4d3] dark:hover:bg-[#24382B] transition shrink-0"
        >
          <i className="ri-translate-2 text-sm"></i>
          <span>{isHindi ? 'हिन्दी' : 'English'}</span>
        </button>

        {/* Global Light/Dark Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? (isHindi ? 'लाइट मोड चालू करें' : 'Switch to Light Mode') : (isHindi ? 'डार्क मोड चालू करें' : 'Switch to Dark Mode')}
          aria-pressed={isDark}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] shadow-2xs flex items-center justify-center text-slate-700 dark:text-[#F0B429] hover:border-[#075B35] dark:hover:border-[#8BCF63] transition shrink-0"
        >
          <i className={isDark ? 'ri-sun-line text-sm' : 'ri-moon-line text-sm'}></i>
        </button>

        {/* Notification Bell Button */}
        <button
          type="button"
          onClick={onToggleNotifications}
          className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] shadow-2xs flex items-center justify-center text-slate-600 dark:text-[#F3F7F1] hover:border-[#075B35] dark:hover:border-[#8BCF63] transition shrink-0"
          aria-label={isHindi ? 'सूचनाएं' : 'Notifications'}
        >
          <i className="ri-notification-3-line text-sm"></i>
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F0B429] ring-2 ring-white dark:ring-[#101B16]"></span>
          )}
        </button>

        {/* User Profile Dropdown Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            aria-expanded={isUserMenuOpen}
            aria-haspopup="menu"
            aria-label={isHindi ? 'किसान खाता मेनू' : 'Account menu'}
            className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-[#075B35] dark:bg-[#65B832] hover:bg-[#054528] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] text-xs font-bold shadow-xs transition shrink-0"
          >
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#65B832] dark:bg-[#101B16] text-white dark:text-[#8BCF63] flex items-center justify-center text-xs font-extrabold">
              {initials}
            </span>
            <span className="hidden sm:inline max-w-[110px] truncate">
              {isAuthenticated ? farmerName : (isHindi ? 'खाता' : 'Account')}
            </span>
            <i className={`ri-arrow-down-s-line transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`}></i>
          </button>

          {isUserMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] shadow-lg py-2 z-50 ks-page-enter"
            >
              <div className="px-4 py-2 border-b border-slate-100 dark:border-[#34483A]">
                <p className="text-xs font-bold text-slate-900 dark:text-[#F3F7F1] truncate">{farmerName}</p>
                <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] truncate">
                  {isAuthenticated
                    ? (isHindi ? 'सत्यापित किसान खाता' : 'Authenticated Farmer')
                    : (isHindi ? 'अतिथि सत्र' : 'Guest Session')}
                </p>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  onOpenProfile();
                }}
                className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 dark:text-[#F3F7F1] hover:bg-[#edf8e4] dark:hover:bg-[#17251D] flex items-center gap-2.5 transition"
              >
                <i className="ri-user-settings-line text-[#075B35] dark:text-[#8BCF63] text-sm"></i>
                <span>{isHindi ? 'मेरी प्रोफाइल व खेत विवरण' : 'My Profile & Farm Settings'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  onSelectTab('schemes');
                }}
                className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 dark:text-[#F3F7F1] hover:bg-[#edf8e4] dark:hover:bg-[#17251D] flex items-center gap-2.5 transition"
              >
                <i className="ri-government-line text-[#075B35] dark:text-[#8BCF63] text-sm"></i>
                <span>{isHindi ? 'सरकारी योजनाएं' : 'Government Schemes'}</span>
              </button>

              {!isAuthenticated ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:bg-[#edf8e4] dark:hover:bg-[#17251D] flex items-center gap-2.5 transition border-t border-slate-100 dark:border-[#34483A] mt-1 pt-2.5"
                >
                  <i className="ri-login-box-line text-sm"></i>
                  <span>{isHindi ? 'लॉगिन / पंजीकरण करें' : 'Login / Register'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    if (logout) logout();
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 transition border-t border-slate-100 dark:border-[#34483A] mt-1 pt-2.5"
                >
                  <i className="ri-logout-box-r-line text-sm"></i>
                  <span>{isHindi ? 'साइन आउट' : 'Sign Out'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
