import React, { useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({
  activeTab,
  onSelectTab,
  isMobileOpen,
  onCloseMobile,
  onOpenAuth,
}) {
  const { language } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();

  const isHindi = language === 'hi';
  const isOpen = Boolean(isMobileOpen);

  // Prevent background scrolling while the left navigation drawer is open & close on Escape
  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onCloseMobile]);

  const navGroups = [
    {
      title: isHindi ? 'मुख्य कृषि उपकरण' : 'DECISION ENGINES',
      items: [
        { key: 'dashboard', label: isHindi ? 'होम' : 'Home', icon: 'ri-home-5-line' },
        { key: 'mandi', label: isHindi ? 'स्मार्ट मंडी' : 'Smart Mandi', icon: 'ri-store-2-line' },
        { key: 'crop', label: isHindi ? 'फसल व मृदा' : 'Crop & Soil', icon: 'ri-plant-line' },
        { key: 'weather', label: isHindi ? 'मौसम व जलवायु' : 'Climate & Weather', icon: 'ri-sun-cloudy-line' },
        { key: 'schemes', label: isHindi ? 'सरकारी योजनाएं' : 'Govt. Schemes', icon: 'ri-government-line' },
        { key: 'yantra', label: isHindi ? 'कृषि यंत्र' : 'Krishi Yantra', icon: 'ri-truck-line' },
      ],
    },
    {
      title: isHindi ? 'योजना व सलाह' : 'PLANNING & ADVISORY',
      items: [
        { key: 'schedule', label: isHindi ? 'कृषि कार्यतालिका' : 'Farming Schedule', icon: 'ri-calendar-check-line' },
        { key: 'village', label: isHindi ? 'ग्राम कृषि हब' : 'Village Hub', icon: 'ri-community-line' },
        { key: 'ai-assistant', label: isHindi ? 'एआई सहायक' : 'AI Sahayak', icon: 'ri-sparkling-2-line' },
      ],
    },
    {
      title: isHindi ? 'किसान खाता' : 'ACCOUNT',
      items: [
        { key: 'profile', label: isHindi ? 'प्रोफाइल व सेटिंग्स' : 'My Profile', icon: 'ri-user-settings-line' },
      ],
    },
  ];

  const farmerName = isAuthenticated && user?.name
    ? user.name
    : isHindi
    ? 'अतिथि किसान'
    : 'Guest Farmer';
  const villageInfo =
    isAuthenticated && (user?.villageName || user?.village || user?.district || user?.state)
      ? [user?.villageName || user?.village, user?.district, user?.state].filter(Boolean).join(', ')
      : isHindi
      ? 'खाते से स्थान जुड़ने हेतु साइन इन करें'
      : 'Sign in to sync your farm location';
  const farmAcres = isAuthenticated && user?.farmSizeAcres ? user.farmSizeAcres : null;
  const soilType = isAuthenticated && user?.soilType ? user.soilType : null;

  return (
    <>
      {/* Backdrop Overlay (Desktop & Mobile — clicking outside closes drawer) */}
      <div
        onClick={onCloseMobile}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Unified Left-Side Navigation Drawer (Desktop & Mobile) */}
      <aside
        aria-label={isHindi ? 'मुख्य नेविगेशन' : 'Primary navigation'}
        aria-hidden={!isOpen}
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 sm:w-64 flex flex-col justify-between bg-[#f6faf3] dark:bg-[#17251D] border-r border-[#d9ead3] dark:border-[#34483A] shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        {/* Top Header & Navigation */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          {/* Brand Logo + Close (×) Header */}
          <div className="h-16 sm:h-20 flex items-center justify-between px-4 sm:px-5 border-b border-[#d9ead3]/80 dark:border-[#34483A] shrink-0">
            <button
              type="button"
              onClick={() => {
                onSelectTab('dashboard');
                onCloseMobile();
              }}
              className="flex items-center gap-3 text-left group min-w-0"
              title={isHindi ? 'होम पेज पर जाएं' : 'Go to Krishi Setu Home'}
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#075B35] to-[#65B832] flex items-center justify-center text-white shadow-xs shrink-0 transition-transform group-hover:scale-105">
                <i className="ri-seedling-fill text-lg"></i>
              </div>
              <div className="min-w-0">
                <div className="font-sans font-extrabold text-base text-[#075B35] dark:text-[#8BCF63] tracking-tight truncate leading-tight">
                  Krishi Setu
                </div>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-[#B6C5B8] tracking-wider uppercase block truncate">
                  {isHindi ? 'स्मार्ट कृषि मंच' : 'Smart Farming Suite'}
                </span>
              </div>
            </button>

            {/* Close Button (×) visible on both desktop and mobile */}
            <button
              type="button"
              onClick={onCloseMobile}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-[#B6C5B8] hover:text-[#075B35] dark:hover:text-[#F3F7F1] hover:bg-[#edf8e4] dark:hover:bg-[#1E3025] transition shrink-0"
              aria-label={isHindi ? 'नेविगेशन मेनू बंद करें' : 'Close navigation'}
              title={isHindi ? 'बंद करें' : 'Close'}
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* Grouped Navigation Links */}
          <nav className="p-3 space-y-4">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-3 pt-1 pb-1">
                  <span className="text-[10px] font-bold text-[#075B35]/75 dark:text-[#8BCF63]/85 tracking-wider uppercase block truncate">
                    {group.title}
                  </span>
                </div>

                {group.items.map((item) => {
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.key);
                        onCloseMobile();
                      }}
                      title={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs transition-all duration-200 ${
                        isActive
                          ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] shadow-sm font-bold'
                          : 'text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35] dark:hover:text-[#F3F7F1] hover:bg-[#edf8e4] dark:hover:bg-[#1E3025] font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <i
                          className={`${item.icon} text-base shrink-0 ${
                            isActive
                              ? 'text-[#65B832] dark:text-[#101B16]'
                              : 'text-slate-500 dark:text-[#B6C5B8] group-hover:text-[#075B35] dark:group-hover:text-[#8BCF63]'
                          }`}
                        ></i>
                        <span className="truncate text-left text-xs">{item.label}</span>
                      </div>

                      {isActive && (
                        <span className="w-2 h-2 rounded-full bg-[#65B832] dark:bg-[#101B16] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Section: Village Hub Snapshot + Active Farmer */}
        <div className="p-3 border-t border-[#d9ead3]/80 dark:border-[#34483A] space-y-2 shrink-0 bg-[#f6faf3] dark:bg-[#17251D]">
          <button
            type="button"
            onClick={() => {
              onSelectTab('village');
              onCloseMobile();
            }}
            className="w-full text-left rounded-2xl p-3 bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] shadow-2xs hover:border-[#65B832] dark:hover:border-[#8BCF63] transition"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#075B35] dark:text-[#8BCF63]">
                {isHindi ? 'ग्राम कृषि सारांश' : 'VILLAGE HUB SNAPSHOT'}
              </span>
              <i className="ri-line-chart-line text-[#075B35] dark:text-[#8BCF63] text-sm"></i>
            </div>
            <p className="text-[11px] font-bold text-slate-900 dark:text-[#F3F7F1] truncate">
              {villageInfo}
            </p>
            {(farmAcres || soilType) && (
              <p className="text-[10px] text-slate-500 dark:text-[#B6C5B8] truncate mt-0.5">
                {[
                  farmAcres ? `${farmAcres} ${isHindi ? 'एकड़' : 'acres'}` : null,
                  soilType || null,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            )}
          </button>

          {isAuthenticated ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[10px] text-slate-500 dark:text-[#B6C5B8] truncate">
                {isHindi ? 'सक्रिय:' : 'Signed in:'}{' '}
                <span className="font-semibold text-[#075B35] dark:text-[#8BCF63]">{farmerName}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  logout();
                }}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-logout-box-r-line"></i>
                <span>{isHindi ? 'लॉग आउट' : 'Logout'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenAuth?.('login');
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#075B35] hover:bg-[#054528] dark:bg-[#65B832] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <i className="ri-login-box-line"></i>
              <span>{isHindi ? 'लॉगिन / पंजीकरण करें' : 'Sign In / Register'}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
