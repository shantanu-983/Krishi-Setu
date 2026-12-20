import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';

export default function HomeNavbar({
  onSelectTab,
  onOpenAuth,
  onOpenProfile,
  onScrollToSection,
  onOpenMobileSidebar,
  isSidebarOpen = false,
}) {
  const { language, setLanguage } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const isHindi = language === 'hi';

  const [openMenu, setOpenMenu] = useState(null); // 'lang' | 'account' | null
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [schemeMatches, setSchemeMatches] = useState([]);
  const [searchingSchemes, setSearchingSchemes] = useState(false);

  const navRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Debounced live scheme search for functional navbar Search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!cancelled) setSearchingSchemes(true);
      try {
        const res = await api.getSchemes({ search: q, limit: 4 });
        if (!cancelled) {
          setSchemeMatches(res.ok && Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (!cancelled) setSchemeMatches([]);
      } finally {
        if (!cancelled) setSearchingSchemes(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const moduleDirectory = [
    {
      tab: 'mandi',
      keywords: 'mandi price market sell realization transport route net profit',
      labelEn: 'Smart Mandi Decision Engine',
      labelHi: 'स्मार्ट मंडी निर्णय इंजन',
      descEn: 'Compare net realization across nearby mandis',
      descHi: 'नजदीकी मंडियों में शुद्ध लाभ की तुलना करें',
      icon: 'ri-store-2-line',
    },
    {
      tab: 'crop',
      keywords: 'crop soil npk recommendation wheat soybean paddy fertilizer seed',
      labelEn: 'Crop Recommendation Engine',
      labelHi: 'फसल सुझाव इंजन',
      descEn: 'Match crops to soil, water, climate & season',
      descHi: 'मिट्टी, पानी और मौसम अनुसार उपयुक्त फसल चुनें',
      icon: 'ri-plant-line',
    },
    {
      tab: 'weather',
      keywords: 'weather climate rain risk forecast heatwave temperature irrigation',
      labelEn: 'Climate Risk & Weather',
      labelHi: 'मौसम एवं जलवायु जोखिम',
      descEn: 'Forecasts and agricultural weather risk alerts',
      descHi: 'मौसम पूर्वानुमान और खेती के जोखिम की चेतावनी',
      icon: 'ri-sun-cloudy-line',
    },
    {
      tab: 'schemes',
      keywords: 'scheme yojana subsidy kisan kcc pmfby kusum smam insurance loan',
      labelEn: 'Government Schemes (Yojanaye)',
      labelHi: 'सरकारी योजनाएं',
      descEn: 'Discover schemes and check 4-step eligibility',
      descHi: 'योजनाएं खोजें और पात्रता जांचें',
      icon: 'ri-government-line',
    },
    {
      tab: 'yantra',
      keywords: 'yantra tractor rotavator harvester rental booking machinery implement driver operator',
      labelEn: 'Krishi Yantra (Machinery Rental)',
      labelHi: 'कृषि यंत्र (किराया एवं बुकिंग)',
      descEn: 'Rent tractors & farm implements with verified providers',
      descHi: 'सत्यापित प्रदाताओं से ट्रैक्टर व कृषि यंत्र किराये पर लें',
      icon: 'ri-truck-line',
    },
    {
      tab: 'ai-assistant',
      keywords: 'ai sahayak tips crop guide disease advisor question help farming',
      labelEn: 'AI Sahayak & Crop Guide',
      labelHi: 'एआई सहायक एवं फसल मार्गदर्शिका',
      descEn: 'Ask agronomy & farming questions in Hindi/English',
      descHi: 'खेती और रोग नियंत्रण पर तुरंत सलाह पाएं',
      icon: 'ri-sparkling-line',
    },
    {
      tab: 'schedule',
      keywords: 'schedule calendar task reminder irrigation harvest sowing',
      labelEn: 'Farming Schedule',
      labelHi: 'खेती कार्यतालिका',
      descEn: 'Track seasonal tasks and field schedules',
      descHi: 'बुवाई, सिंचाई और कटाई की समय-सारणी देखें',
      icon: 'ri-calendar-line',
    },
    {
      tab: 'village',
      keywords: 'village hub overview all services district',
      labelEn: 'Village Agriculture Hub',
      labelHi: 'ग्राम कृषि केंद्र',
      descEn: 'Combined local soil, weather & mandi snapshot',
      descHi: 'गांव स्तर की मिट्टी, मौसम और मंडी जानकारी',
      icon: 'ri-community-line',
    },
  ];

  const qLower = searchQuery.trim().toLowerCase();
  const filteredModules = qLower
    ? moduleDirectory.filter(
        (m) =>
          m.labelEn.toLowerCase().includes(qLower) ||
          m.labelHi.toLowerCase().includes(qLower) ||
          m.keywords.includes(qLower)
      )
    : [];

  function handleNavigateTab(tab) {
    setOpenMenu(null);
    setSearchFocused(false);
    onSelectTab(tab);
  }

  function handleSectionJump(sectionId) {
    setOpenMenu(null);
    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (onScrollToSection) {
      onScrollToSection(sectionId);
    }
  }

  return (
    <header ref={navRef} className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4">
      <div className="max-w-7xl mx-auto bg-white/95 dark:bg-[#17251D]/95 backdrop-blur-md rounded-2xl lg:rounded-full border border-emerald-900/10 dark:border-[#34483A] shadow-[0_10px_35px_-12px_rgba(7,91,53,0.16)] px-3 sm:px-5 py-2 sm:py-2.5 overflow-visible transition-colors">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-3 min-w-0">
          {/* Left: Three-Line Hamburger Menu Button (Opens Left Drawer on Desktop & Mobile) + Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                if (onOpenMobileSidebar) onOpenMobileSidebar();
              }}
              aria-label={isHindi ? 'नेविगेशन मेनू खोलें' : 'Open Navigation'}
              aria-expanded={isSidebarOpen}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-50 dark:bg-[#1E3025] border border-emerald-900/10 dark:border-[#34483A] text-[#075B35] dark:text-[#8BCF63] flex items-center justify-center hover:bg-emerald-100 dark:hover:bg-[#24382B] transition shrink-0"
              title={isHindi ? 'नेविगेशन मेनू' : 'Navigation Menu'}
            >
              <i className="ri-menu-line text-lg"></i>
            </button>

            <button
              type="button"
              onClick={() => handleSectionJump('top')}
              className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 shrink group focus:outline-none"
            >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-[#075B35] to-[#65B832] flex items-center justify-center shadow-sm shrink-0">
              <svg
                viewBox="0 0 32 32"
                className="w-5 h-5 sm:w-6 sm:h-6 text-white"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M16 27V9M16 14C11.5 14 8.5 11.2 8.5 7C12.8 7 15.8 9.8 16 14ZM16 18C20.5 18 23.5 15.2 23.5 11C19.2 11 16.2 13.8 16 18Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="16" cy="6" r="2" fill="#FCD34D" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="font-serif font-bold text-base sm:text-xl text-[#075B35] dark:text-[#8BCF63] tracking-tight block leading-none truncate">
                {isHindi ? 'कृषि सेतु' : 'Krishi Setu'}
              </span>
              <span className="hidden xl:block text-[10px] font-medium text-slate-500 dark:text-[#B6C5B8] mt-0.5 leading-tight">
                {isHindi
                  ? 'कृषि डेटा से बेहतर खेती के निर्णय'
                  : 'Turning agricultural data into clearer decisions.'}
              </span>
            </div>
            </button>
          </div>

          {/* Center: Clean Homepage Section Links (module links live in Right Sidebar) */}
          <nav
            aria-label="Homepage section navigation"
            className="hidden lg:flex items-center gap-1 text-[13px] font-semibold text-slate-700 dark:text-[#B6C5B8]"
          >
            <button
              type="button"
              onClick={() => handleSectionJump('top')}
              className="px-3.5 py-2 rounded-full bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] hover:bg-[#064a2b] dark:hover:bg-[#8BCF63] transition inline-flex items-center gap-1.5 shadow-xs font-bold"
            >
              <i className="ri-home-5-fill text-xs"></i>
              <span>{isHindi ? 'होम' : 'Home'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSectionJump('our-features')}
              className="px-3 py-2 rounded-full hover:bg-emerald-50 dark:hover:bg-[#1E3025] hover:text-[#075B35] dark:hover:text-[#8BCF63] transition"
            >
              {isHindi ? 'सुविधाएं' : 'Features'}
            </button>

            <button
              type="button"
              onClick={() => handleSectionJump('about-section')}
              className="px-3 py-2 rounded-full hover:bg-emerald-50 dark:hover:bg-[#1E3025] hover:text-[#075B35] dark:hover:text-[#8BCF63] transition"
            >
              {isHindi ? 'हमारे बारे में' : 'About'}
            </button>

            <button
              type="button"
              onClick={() => handleSectionJump('footer-contact')}
              className="px-3 py-2 rounded-full hover:bg-emerald-50 dark:hover:bg-[#1E3025] hover:text-[#075B35] dark:hover:text-[#8BCF63] transition"
            >
              {isHindi ? 'संपर्क' : 'Contact'}
            </button>
          </nav>

          {/* Right: Search, Theme Toggle, Language Selector, Login/Profile, Mobile Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Functional Search Input (Desktop & Tablet) */}
            <div className="relative hidden md:block">
              <div className="flex items-center bg-[#f4f7f5] dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] focus-within:border-[#075B35] dark:focus-within:border-[#8BCF63] focus-within:bg-white dark:focus-within:bg-[#101B16] rounded-full px-3 py-1.5 w-36 xl:w-44 transition">
                <i className="ri-search-line text-slate-400 dark:text-[#B6C5B8] text-sm mr-1.5 shrink-0"></i>
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  aria-label={isHindi ? 'खोजें' : 'Search services or schemes'}
                  placeholder={isHindi ? 'खोजें...' : 'Search...'}
                  className="bg-transparent text-xs font-medium text-slate-800 dark:text-[#F3F7F1] placeholder:text-slate-400 dark:placeholder:text-[#B6C5B8] focus:outline-none w-full min-w-0"
                />
              </div>

              {searchFocused && searchQuery.trim().length >= 1 && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl bg-white dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] shadow-2xl p-2.5 space-y-2 z-50">
                  {filteredModules.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#B6C5B8] px-2 block">
                        {isHindi ? 'मॉड्यूल' : 'Modules'}
                      </span>
                      {filteredModules.slice(0, 4).map((m) => (
                        <button
                          key={m.tab}
                          type="button"
                          onClick={() => handleNavigateTab(m.tab)}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-[#17251D] flex items-start gap-2.5 transition"
                        >
                          <i className={`${m.icon} text-[#075B35] dark:text-[#8BCF63] text-base mt-0.5`}></i>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-[#F3F7F1] truncate">
                              {isHindi ? m.labelHi : m.labelEn}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] truncate">
                              {isHindi ? m.descHi : m.descEn}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchQuery.trim().length >= 2 && (
                    <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-[#34483A]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#B6C5B8] px-2 block">
                        {isHindi ? 'सरकारी योजनाएं' : 'Government Schemes'}
                      </span>
                      {searchingSchemes ? (
                        <p className="text-xs text-slate-500 dark:text-[#B6C5B8] px-2.5 py-1.5">
                          {isHindi ? 'खोज रहे हैं...' : 'Searching schemes...'}
                        </p>
                      ) : schemeMatches.length > 0 ? (
                        schemeMatches.map((sc) => (
                          <button
                            key={sc.id || sc.schemeCode}
                            type="button"
                            onClick={() => handleNavigateTab('schemes')}
                            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-[#17251D] transition"
                          >
                            <p className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] truncate">
                              {isHindi && sc.schemeNameHi ? sc.schemeNameHi : sc.schemeName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] truncate">
                              {sc.schemeCode} • {isHindi ? 'योजनाएं खोलें' : 'Open Schemes'}
                            </p>
                          </button>
                        ))
                      ) : filteredModules.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-[#B6C5B8] px-2.5 py-1.5">
                          {isHindi ? 'कोई परिणाम नहीं मिला' : 'No matching modules or schemes'}
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Global Light/Dark Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={isDark ? (isHindi ? 'लाइट मोड चालू करें' : 'Switch to Light Mode') : (isHindi ? 'डार्क मोड चालू करें' : 'Switch to Dark Mode')}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] hover:border-[#075B35]/40 dark:hover:border-[#8BCF63] flex items-center justify-center text-slate-700 dark:text-[#F0B429] transition shrink-0"
            >
              <i className={isDark ? 'ri-sun-line text-sm' : 'ri-moon-line text-sm'}></i>
            </button>

            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === 'lang'}
                aria-label={isHindi ? 'भाषा बदलें' : 'Select language'}
                onClick={() => setOpenMenu((m) => (m === 'lang' ? null : 'lang'))}
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] hover:border-[#075B35]/40 dark:hover:border-[#8BCF63] text-xs font-semibold text-slate-700 dark:text-[#F3F7F1] transition"
              >
                <i className="ri-global-line text-[#075B35] dark:text-[#8BCF63] text-sm hidden sm:inline"></i>
                <span>{isHindi ? 'हिन्दी' : 'English'}</span>
                <i className="ri-arrow-down-s-line text-slate-400 dark:text-[#B6C5B8] hidden sm:inline"></i>
              </button>
              {openMenu === 'lang' && (
                <div className="absolute right-0 top-full mt-2 w-36 rounded-2xl bg-white dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] shadow-xl p-1.5 space-y-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('hi');
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      isHindi ? 'bg-emerald-50 dark:bg-[#17251D] text-[#075B35] dark:text-[#8BCF63]' : 'text-slate-700 dark:text-[#F3F7F1] hover:bg-slate-50 dark:hover:bg-[#17251D]'
                    }`}
                  >
                    <span>हिन्दी</span>
                    {isHindi && <i className="ri-check-line text-[#075B35] dark:text-[#8BCF63]"></i>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('en');
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      !isHindi ? 'bg-emerald-50 dark:bg-[#17251D] text-[#075B35] dark:text-[#8BCF63]' : 'text-slate-700 dark:text-[#F3F7F1] hover:bg-slate-50 dark:hover:bg-[#17251D]'
                    }`}
                  >
                    <span>English</span>
                    {!isHindi && <i className="ri-check-line text-[#075B35] dark:text-[#8BCF63]"></i>}
                  </button>
                </div>
              )}
            </div>

            {/* Login / Authenticated Profile Button */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'account' ? null : 'account'))}
                  className="bg-[#075B35] dark:bg-[#65B832] hover:bg-[#064a2b] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition"
                >
                  <i className="ri-user-3-fill text-xs"></i>
                  <span className="max-w-[84px] truncate">
                    {user?.name || (isHindi ? 'प्रोफाइल' : 'Profile')}
                  </span>
                </button>
                {openMenu === 'account' && (
                  <div className="absolute right-0 top-full mt-2 w-44 rounded-2xl bg-white dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] shadow-xl p-1.5 space-y-1 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenProfile();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-[#17251D] text-slate-700 dark:text-[#F3F7F1] hover:text-[#075B35] dark:hover:text-[#8BCF63] text-xs font-semibold flex items-center gap-2"
                    >
                      <i className="ri-user-settings-line"></i>
                      <span>{isHindi ? 'मेरी प्रोफाइल' : 'My Profile'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        logout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-700 dark:text-rose-400 text-xs font-semibold flex items-center gap-2"
                    >
                      <i className="ri-logout-box-r-line"></i>
                      <span>{isHindi ? 'लॉग आउट' : 'Logout'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="bg-[#075B35] dark:bg-[#65B832] hover:bg-[#064a2b] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition shrink-0"
              >
                <i className="ri-user-line text-xs hidden sm:inline"></i>
                <span>{isHindi ? 'लॉगिन' : 'Login'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
