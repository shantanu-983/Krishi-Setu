import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import HomeNavbar from './HomeNavbar';
import heroBg from '../../assets/krishi-hero-sunrise.jpg';
import mandiImg from '../../assets/feature-mandi.jpg';
import cropImg from '../../assets/feature-crop.jpg';
import climateImg from '../../assets/feature-climate.jpg';
import schemesImg from '../../assets/feature-schemes.jpg';

export default function HomeDashboard({
  onSelectTab,
  onOpenProfile,
  onOpenAuth,
  onOpenMobileSidebar,
  isSidebarOpen = false,
}) {
  const { language } = useLanguage();
  const { isDark } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const isHindi = language === 'hi';

  const [scheduleSummary, setScheduleSummary] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    let active = true;
    api.getScheduleSummary().then((res) => {
      if (active && res.ok && res.data) {
        setScheduleSummary(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.id]);

  const activeScheduleSummary = isAuthenticated ? scheduleSummary : null;

  function handleScrollToSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const featureCards = [
    {
      id: 'mandi',
      tab: 'mandi',
      title: isHindi ? 'स्मार्ट मंडी निर्णय इंजन' : 'Smart Mandi Decision Engine',
      description: isHindi
        ? 'सही मंडी खोजें और परिवहन खर्च घटाकर बिक्री के बेहतर निर्णय लें।'
        : 'Find the right mandi and make informed selling decisions.',
      cta: isHindi ? 'बाज़ार देखें' : 'Explore Market',
      image: mandiImg,
      imageAlt: isHindi ? 'स्मार्ट मंडी चित्रण' : 'Plant sprout soil and water droplet illustration',
      cardBg: 'bg-[#edf8e4]',
      borderColor: 'border-[#d6ecc3]',
      ctaBg: 'bg-[#65B832] hover:bg-[#529e24] text-white',
    },
    {
      id: 'crop',
      tab: 'crop',
      title: isHindi ? 'फसल अनुशंसा' : 'Crop Recommendation',
      description: isHindi
        ? 'मिट्टी, जलवायु, पानी और मौसम की स्थिति के अनुसार उपयुक्त फसलें चुनें।'
        : 'Discover suitable crops based on soil, climate, water and seasonal conditions.',
      cta: isHindi ? 'सुझाव पाएं' : 'Get Suggestion',
      image: cropImg,
      imageAlt: isHindi ? 'सुनहरी गेहूं की फसल चित्रण' : 'Healthy golden wheat crop illustration',
      cardBg: 'bg-[#fdf3db]',
      borderColor: 'border-[#f5e1ad]',
      ctaBg: 'bg-[#f0b429] hover:bg-[#dca018] text-[#172811]',
    },
    {
      id: 'weather',
      tab: 'weather',
      title: isHindi ? 'जलवायु जोखिम इंजन' : 'Climate Risk Engine',
      description: isHindi
        ? 'मौसम की स्थिति को समझें और संभावित कृषि जलवायु जोखिमों की पहचान करें।'
        : 'Understand weather conditions and identify potential agricultural climate risks.',
      cta: isHindi ? 'जोखिम जांचें' : 'Check Risk',
      image: climateImg,
      imageAlt: isHindi ? 'पृथ्वी, मौसम और तापमान चित्रण' : 'Earth weather and temperature illustration',
      cardBg: 'bg-[#e7f3fe]',
      borderColor: 'border-[#c8e3fc]',
      ctaBg: 'bg-[#2b82d9] hover:bg-[#1e6ec0] text-white',
    },
    {
      id: 'schemes',
      tab: 'schemes',
      title: isHindi ? 'सरकारी योजनाएं' : 'Government Schemes (Yojanaye)',
      description: isHindi
        ? 'सरकारी योजनाएं खोजें और अपनी पात्रता व उपलब्ध लाभों को समझें।'
        : 'Discover government schemes and understand your eligibility and available benefits.',
      cta: isHindi ? 'योजनाएं खोजें' : 'Find Schemes',
      image: schemesImg,
      imageAlt: isHindi ? 'भारतीय सरकारी भवन चित्रण' : 'Indian government building agricultural illustration',
      cardBg: 'bg-[#ebf7e8]',
      borderColor: 'border-[#cee8c8]',
      ctaBg: 'bg-[#075B35] hover:bg-[#054528] text-white',
    },
  ];

  const quickAccessItems = [
    {
      id: 'crop-guide',
      tab: 'crop',
      label: isHindi ? 'फसल गाइड' : 'Crop Guide',
      icon: 'ri-seedling-line',
    },
    {
      id: 'weather-info',
      tab: 'weather',
      label: isHindi ? 'मौसम जानकारी' : 'Weather Info',
      icon: 'ri-sun-cloudy-line',
    },
    {
      id: 'mandi-prices',
      tab: 'mandi',
      label: isHindi ? 'मंडी भाव' : 'Mandi Prices',
      icon: 'ri-store-2-line',
    },
    {
      id: 'gov-schemes',
      tab: 'schemes',
      label: isHindi ? 'सरकारी योजनाएं' : 'Government Schemes',
      icon: 'ri-file-list-3-line',
    },
    {
      id: 'farming-tips',
      tab: 'ai-assistant',
      label: isHindi ? 'खेती सुझाव' : 'Farming Tips',
      icon: 'ri-sparkling-2-line',
    },
  ];

  const smartHeroBadges = [
    {
      tab: 'crop',
      icon: 'ri-plant-line',
      label: isHindi ? 'फसल व यंत्र' : 'Crop Planning',
      posClass: 'top-2 right-[58%]',
    },
    {
      tab: 'schemes',
      icon: 'ri-seedling-line',
      label: isHindi ? 'योजना सहायता' : 'Farmer Support',
      posClass: 'top-0 right-[34%]',
    },
    {
      tab: 'mandi',
      icon: 'ri-bar-chart-2-line',
      label: isHindi ? 'मंडी विश्लेषण' : 'Mandi Insights',
      posClass: 'top-10 right-[12%]',
    },
    {
      tab: 'weather',
      icon: 'ri-sun-cloudy-line',
      label: isHindi ? 'मौसम सतर्कता' : 'Weather Alert',
      posClass: 'bottom-20 right-[42%]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#fdfcf8] dark:bg-[#101B16] text-slate-900 dark:text-[#F3F7F1] flex flex-col transition-colors">
      {/* SECTION A — Floating Sticky Navigation Bar */}
      <div className="relative">
        {/* Background Hero Wrapper starts smoothly behind floating navbar */}
        <div className="relative overflow-hidden bg-gradient-to-b from-[#e8f5ee] via-[#f2f9f4] to-[#e4f2e8] dark:from-[#101B16] dark:via-[#17251D] dark:to-[#101B16] transition-colors">
          {/* Desktop Full-Bleed Panoramic Sunrise & Farmer Background */}
          <div
            className="hidden lg:block absolute inset-0 bg-cover bg-right"
            style={{ backgroundImage: `url(${heroBg})` }}
            aria-hidden="true"
          />
          {/* Desktop Readability Scrim */}
          <div
            className="hidden lg:block absolute inset-0 pointer-events-none transition-all duration-300"
            style={{
              background: isDark
                ? 'linear-gradient(95deg, rgba(16,27,22,0.97) 0%, rgba(16,27,22,0.89) 44%, rgba(16,27,22,0.52) 72%, rgba(16,27,22,0.25) 100%)'
                : 'linear-gradient(95deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.89) 42%, rgba(255,255,255,0.32) 68%, rgba(7,91,53,0.06) 100%)',
            }}
          />

          <HomeNavbar
            onSelectTab={onSelectTab}
            onOpenAuth={onOpenAuth}
            onOpenProfile={onOpenProfile}
            onScrollToSection={handleScrollToSection}
            onOpenMobileSidebar={onOpenMobileSidebar}
            isSidebarOpen={isSidebarOpen}
          />

          {/* SECTION B — Hero Section */}
          <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-32">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-[#1E3025]/95 border border-[#65B832]/30 dark:border-[#34483A] shadow-xs text-[11px] sm:text-xs font-bold text-[#075B35] dark:text-[#8BCF63]">
                  <span className="w-2 h-2 rounded-full bg-[#65B832] shrink-0"></span>
                  <span>
                    {isHindi
                      ? 'कृषि सेतु • भारतीय किसानों का डिजिटल साथी'
                      : 'KRISHI SETU • AGRICULTURE DECISION PLATFORM'}
                  </span>
                </div>

                <h1 className="font-sans font-extrabold text-[34px] sm:text-5xl lg:text-[58px] tracking-tight leading-[1.1] text-[#0d3b22] dark:text-[#F3F7F1]">
                  {isHindi ? (
                    <>
                      <span className="block">स्मार्ट खेती।</span>
                      <span className="relative inline-block bg-gradient-to-r from-[#075B35] to-[#469d27] dark:from-[#65B832] dark:to-[#8BCF63] bg-clip-text text-transparent pb-2">
                        बेहतर कल।
                        <svg
                          viewBox="0 0 260 18"
                          className="absolute left-0 -bottom-0.5 w-full h-3.5 text-[#F0B429]"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 13C74 4 176 3 256 11"
                            stroke="currentColor"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="block">Smart Farming.</span>
                      <span className="relative inline-block bg-gradient-to-r from-[#075B35] to-[#469d27] dark:from-[#65B832] dark:to-[#8BCF63] bg-clip-text text-transparent pb-2">
                        Better Tomorrow.
                        <svg
                          viewBox="0 0 300 18"
                          className="absolute left-0 -bottom-0.5 w-full h-3.5 text-[#F0B429]"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 13C88 4 204 3 296 11"
                            stroke="currentColor"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </>
                  )}
                </h1>

                <p className="text-sm sm:text-lg text-slate-700 dark:text-[#B6C5B8] font-medium leading-relaxed max-w-xl">
                  {isHindi
                    ? 'अपनी मिट्टी पहचानें, सही फसल चुनें, और कृषि सेतु के साथ सर्वश्रेष्ठ मंडी पाएं।'
                    : 'Know your soil, choose the right crop, and find the best mandi with Krishi Setu.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectTab('crop')}
                    className="bg-[#075B35] dark:bg-[#65B832] hover:bg-[#054528] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] px-5 sm:px-6 py-3 sm:py-3.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(7,91,53,0.6)] hover:-translate-y-0.5 transition"
                  >
                    <i className="ri-leaf-fill text-base text-[#a9e87a] dark:text-[#101B16]"></i>
                    <span>{isHindi ? 'शुरू करें' : 'Get Started'}</span>
                    <i className="ri-arrow-right-line"></i>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleScrollToSection('our-features')}
                    className="bg-white/95 dark:bg-[#1E3025] hover:bg-white dark:hover:bg-[#24382B] text-[#075B35] dark:text-[#F3F7F1] border border-[#075B35]/20 dark:border-[#34483A] px-5 sm:px-6 py-3 sm:py-3.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs hover:border-[#075B35]/40 dark:hover:border-[#8BCF63] transition"
                  >
                    <i className="ri-compass-3-line text-base"></i>
                    <span>{isHindi ? 'सेवाएं देखें' : 'Explore Services'}</span>
                  </button>
                </div>

                {/* Mobile & Tablet Clean Sunrise Crop Visual Card */}
                <div className="lg:hidden pt-3">
                  <div className="rounded-3xl overflow-hidden border border-white/80 dark:border-[#34483A] shadow-md aspect-[16/9]">
                    <img
                      src={heroBg}
                      alt={
                        isHindi
                          ? 'सूर्योदय के समय हरे खेत में भारतीय किसान'
                          : 'Indian farmer standing in sunlit green agricultural field'
                      }
                      className="w-full h-full object-cover object-right"
                    />
                  </div>
                </div>
              </div>

              {/* Right: Subtle Interactive Smart-Agri Floating Elements */}
              <div className="hidden lg:block lg:col-span-5 relative h-72">
                {smartHeroBadges.map((b) => (
                  <button
                    key={b.tab}
                    type="button"
                    onClick={() => onSelectTab(b.tab)}
                    title={b.label}
                    aria-label={b.label}
                    className={`absolute ${b.posClass} group w-16 h-16 rounded-full bg-white/35 dark:bg-[#1E3025]/80 hover:bg-white/90 dark:hover:bg-[#1E3025] backdrop-blur-md border border-white/60 dark:border-[#34483A] shadow-lg flex flex-col items-center justify-center transition duration-300 hover:scale-105`}
                  >
                    <i className={`${b.icon} text-2xl text-[#075B35] dark:text-[#8BCF63] group-hover:scale-110 transition`}></i>
                    <span className="sr-only">{b.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Organic Curved Bottom Wave Transition */}
          <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none">
            <svg
              viewBox="0 0 1440 84"
              className="w-full h-12 sm:h-16 lg:h-20"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,48 C340,95 540,10 720,10 C900,10 1120,88 1440,36 L1440,84 L0,84 Z"
                fill="#80cc38"
                fillOpacity={isDark ? '0.18' : '0.22'}
              />
              <path
                d="M0,64 C320,100 560,18 720,18 C880,18 1140,94 1440,54 L1440,84 L0,84 Z"
                className="text-[#fdfcf8] dark:text-[#101B16] transition-colors"
                fill="currentColor"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* SECTION C — Our Features (Four Equal-Height Cards) */}
      <section id="our-features" className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-14">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
          <div className="inline-flex items-center justify-center gap-1.5 text-[#65B832]">
            <i className="ri-leaf-fill text-xl"></i>
          </div>
          <h2 className="font-sans font-extrabold text-3xl sm:text-4xl text-[#0d3b22] dark:text-[#F3F7F1]">
            {isHindi ? 'हमारी मुख्य सुविधाएं' : 'Our Features'}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#B6C5B8] font-medium">
            {isHindi
              ? 'स्मार्ट खेती के लिए आवश्यक हर डिजिटल सुविधा एक स्थान पर।'
              : 'Everything you need for smarter farming.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featureCards.map((card) => (
            <article
              key={card.id}
              className={`${card.cardBg} dark:bg-[#1E3025] border ${card.borderColor} dark:border-[#34483A] rounded-3xl p-5 sm:p-6 shadow-xs hover:shadow-lg hover:-translate-y-1 transition duration-300 flex flex-col justify-between text-center`}
            >
              <div className="space-y-4">
                <div className="w-32 h-32 mx-auto rounded-2xl overflow-hidden flex items-center justify-center dark:bg-[#FDFCF8]/95 dark:p-2 dark:shadow-xs">
                  <img
                    src={card.image}
                    alt={card.imageAlt}
                    loading="lazy"
                    className="w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal"
                  />
                </div>

                <h3 className="font-sans font-extrabold text-lg text-[#0d3b22] dark:text-[#F3F7F1] leading-snug">
                  {card.title}
                </h3>

                <p className="text-sm text-slate-700 dark:text-[#B6C5B8] leading-relaxed">
                  {card.description}
                </p>
              </div>

              <div className="pt-5">
                <button
                  type="button"
                  onClick={() => onSelectTab(card.tab)}
                  className={`w-full sm:w-auto px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition ${card.ctaBg}`}
                >
                  <span>{card.cta}</span>
                  <i className="ri-arrow-right-line"></i>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION D — Quick Access */}
      <section id="quick-access" className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#075B35] via-[#136c37] to-[#2c8a3b] dark:from-[#17251D] dark:via-[#1E3025] dark:to-[#17251D] dark:border dark:border-[#34483A] text-white p-6 sm:p-8 lg:p-10 shadow-xl">
          {/* Decorative Agricultural Landscape Hills SVG */}
          <svg
            viewBox="0 0 1200 220"
            className="absolute bottom-0 left-0 right-0 w-full h-24 sm:h-32 opacity-25 pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,180 C240,120 480,210 740,150 C960,100 1090,145 1200,115 L1200,220 L0,220 Z"
              fill="#8fe05a"
            />
            <path
              d="M0,200 C300,160 640,220 920,175 C1060,152 1140,168 1200,160 L1200,220 L0,220 Z"
              fill="#b8f289"
            />
          </svg>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Copy + Explore All CTA */}
            <div className="lg:col-span-4 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F0B429]">
                <i className="ri-leaf-fill text-sm"></i>
                <span>{isHindi ? 'त्वरित पहुंच' : 'Quick Access'}</span>
              </div>

              <h2 className="font-sans font-extrabold text-2xl sm:text-3xl leading-tight text-white dark:text-[#F3F7F1]">
                {isHindi
                  ? 'हर कदम पर आपकी खेती का सच्चा साथी'
                  : 'Your Farming Partner in Every Step'}
              </h2>

              <div className="w-24 h-1 rounded-full bg-[#F0B429]/90" />

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onSelectTab('village')}
                  className="bg-white dark:bg-[#65B832] text-[#075B35] dark:text-[#101B16] hover:bg-[#fef7e0] dark:hover:bg-[#8BCF63] px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                >
                  <span>{isHindi ? 'सभी सेवाएं देखें' : 'Explore All'}</span>
                  <i className="ri-arrow-right-line"></i>
                </button>
              </div>
            </div>

            {/* Right: 5 Circular Quick Access Buttons */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {quickAccessItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className="group flex flex-col items-center text-center gap-2.5 p-3 rounded-2xl bg-white/10 dark:bg-[#101B16]/45 hover:bg-white/20 dark:hover:bg-[#101B16]/75 border border-white/15 dark:border-[#34483A] transition duration-200"
                >
                  <div className="w-14 h-14 rounded-full bg-white dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] flex items-center justify-center shadow-md group-hover:scale-110 transition">
                    <i className={`${item.icon} text-2xl`}></i>
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-white dark:text-[#F3F7F1] leading-snug">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Authenticated Farmer Upcoming Schedule Widget (MongoDB-synced) */}
      {isAuthenticated && activeScheduleSummary && (
        <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <div className="bg-white dark:bg-[#17251D] rounded-3xl border border-emerald-200/80 dark:border-[#34483A] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#075B35] dark:text-[#8BCF63] block mb-1">
                  {isHindi ? 'आपकी कृषि कार्यतालिका' : 'YOUR FARMING SCHEDULE'}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi
                    ? `आगामी कार्य और अपॉइंटमेंट (${user?.name || ''})`
                    : `Upcoming Tasks & Appointments${user?.name ? ` • ${user.name}` : ''}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('schedule')}
                className="self-start sm:self-auto bg-[#075B35] hover:bg-[#054528] dark:bg-[#65B832] dark:hover:bg-[#8BCF63] text-white dark:text-[#101B16] px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <i className="ri-calendar-check-line"></i>
                <span>{isHindi ? 'पूरी कार्यतालिका खोलें' : 'Open Farming Schedule'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Upcoming Farming Tasks */}
              <div className="rounded-2xl bg-[#f7faf7] dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-[#F3F7F1]">
                    {isHindi ? 'आगामी खेती कार्य' : 'Upcoming Farming Tasks'}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    {activeScheduleSummary.taskCounts?.overdue > 0
                      ? isHindi
                        ? `${activeScheduleSummary.taskCounts.overdue} लंबित/विलंबित`
                        : `${activeScheduleSummary.taskCounts.overdue} overdue`
                      : isHindi
                      ? `${activeScheduleSummary.taskCounts?.upcoming || 0} आगामी`
                      : `${activeScheduleSummary.taskCounts?.upcoming || 0} upcoming`}
                  </span>
                </div>
                {activeScheduleSummary.upcomingTasks?.length > 0 ? (
                  <ul className="space-y-2">
                    {activeScheduleSummary.upcomingTasks.slice(0, 3).map((task) => (
                      <li
                        key={task._id}
                        className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#17251D] px-3 py-2 rounded-xl border border-slate-100 dark:border-[#34483A]/70"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {task.title}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] shrink-0">
                          {new Date(task.dueDate).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi
                      ? 'कोई आगामी कार्य नहीं जोड़ा गया है। कार्य जोड़ने के लिए कार्यतालिका खोलें।'
                      : 'No upcoming tasks scheduled yet. Open Farming Schedule to add one.'}
                  </p>
                )}
              </div>

              {/* Upcoming Appointments & Yantra Bookings */}
              <div className="rounded-2xl bg-[#f7faf7] dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-[#F3F7F1]">
                    {isHindi ? 'अपॉइंटमेंट और यंत्र बुकिंग' : 'Appointments & Machinery Bookings'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#075B35] dark:text-[#8BCF63]">
                    {(activeScheduleSummary.upcomingAppointments?.length || 0) +
                      (activeScheduleSummary.yantraBookings?.length || 0)}{' '}
                    {isHindi ? 'सक्रिय' : 'active'}
                  </span>
                </div>
                {activeScheduleSummary.upcomingAppointments?.length > 0 ||
                activeScheduleSummary.yantraBookings?.length > 0 ? (
                  <ul className="space-y-2">
                    {activeScheduleSummary.yantraBookings?.slice(0, 2).map((b) => (
                      <li
                        key={b._id}
                        className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#17251D] px-3 py-2 rounded-xl border border-slate-100 dark:border-[#34483A]/70"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          🚜 {b.title} ({b.bookingCode})
                        </span>
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold shrink-0">
                          {b.serviceDate}
                        </span>
                      </li>
                    ))}
                    {activeScheduleSummary.upcomingAppointments?.slice(0, 2).map((a) => (
                      <li
                        key={a._id}
                        className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#17251D] px-3 py-2 rounded-xl border border-slate-100 dark:border-[#34483A]/70"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          📅 {a.title}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] shrink-0">
                          {new Date(a.scheduledDate).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi
                      ? 'कोई आगामी अपॉइंटमेंट या यंत्र बुकिंग नहीं है।'
                      : 'No upcoming appointments or machinery bookings.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Authentic About Krishi Setu Section */}
      <section id="about-section" className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="bg-white dark:bg-[#17251D] rounded-3xl border border-emerald-100 dark:border-[#34483A] p-6 sm:p-8 lg:p-10 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center transition-colors">
          <div className="lg:col-span-5 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border border-transparent dark:border-[#34483A] text-xs font-bold">
              <i className="ri-seedling-line"></i>
              <span>{isHindi ? 'कृषि सेतु के बारे में' : 'ABOUT KRISHI SETU'}</span>
            </span>
            <h2 className="font-sans font-extrabold text-2xl sm:text-3xl text-[#0d3b22] dark:text-[#F3F7F1] leading-snug">
              {isHindi
                ? 'सरल, पारदर्शी और विज्ञान-आधारित कृषि निर्णय सहायता'
                : 'Transparent, Science-Backed Farming Decision Support'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#B6C5B8] leading-relaxed">
              {isHindi
                ? 'कृषि सेतु किसानों को मिट्टी के गुण, मौसम जोखिम, वास्तविक मंडी कीमतें, और सरकारी योजनाओं की स्पष्ट पात्रता एक ही मंच पर सरल हिन्दी और अंग्रेजी में प्रदान करता है।'
                : 'Krishi Setu brings soil insights, weather risk alerts, mandi realization comparisons, and curated government scheme eligibility into one bilingual platform.'}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#f7faf7] dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#075B35] dark:text-[#8BCF63] font-bold text-sm">
                <i className="ri-scales-3-line text-base"></i>
                <span>{isHindi ? 'शुद्ध मंडी तुलना' : 'Net Mandi Realization'}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#B6C5B8] leading-relaxed">
                {isHindi
                  ? 'भाड़ा, लदाई-उतराई और सड़क दूरी घटाकर असली मुनाफे वाली मंडी पहचानें।'
                  : 'Compares transport distance, vehicle loading costs, and mandi prices transparently.'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#f7faf7] dark:bg-[#1E3025] border border-emerald-100 dark:border-[#34483A] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#075B35] dark:text-[#8BCF63] font-bold text-sm">
                <i className="ri-shield-check-line text-base"></i>
                <span>{isHindi ? 'सत्यापित योजना मार्गदर्शन' : 'Verified Scheme Guidance'}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#B6C5B8] leading-relaxed">
                {isHindi
                  ? 'आधिकारिक स्रोतों पर आधारित पात्रता जांच, बिना किसी भ्रामक स्वीकृति दावे के।'
                  : 'Source-backed eligibility explanations and direct official links without fake approval claims.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION E — Agricultural-Themed Footer */}
      <footer
        id="footer-contact"
        className="mt-auto bg-[#063f25] dark:bg-[#0B1410] text-emerald-50 border-t-4 border-[#65B832]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Column 1: Branding */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#65B832] flex items-center justify-center text-white shrink-0">
                  <i className="ri-leaf-fill text-lg"></i>
                </div>
                <span className="font-serif font-bold text-xl text-white">
                  {isHindi ? 'कृषि सेतु' : 'Krishi Setu'}
                </span>
              </div>
              <p className="text-xs text-emerald-100/80 leading-relaxed">
                {isHindi
                  ? 'किसानों के लिए स्मार्ट मंडी तुलना, फसल सलाह, जलवायु जोखिम मूल्यांकन और सरकारी योजना जानकारी का डिजिटल मंच।'
                  : 'Digital decision support for Indian farmers across crop planning, climate risks, net mandi realization, and government schemes.'}
              </p>
              <p className="text-[11px] font-semibold text-[#FCD34D]">
                {isHindi
                  ? 'कुकड़ैल, उत्तर प्रदेश • रबी 2026–27'
                  : 'Kukrail, Uttar Pradesh • Rabi 2026–27'}
              </p>
            </div>

            {/* Column 2: Quick Navigation */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#a9e87a]">
                {isHindi ? 'त्वरित लिंक' : 'Quick Links'}
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                <li>
                  <button
                    type="button"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'होम' : 'Home'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleScrollToSection('about-section')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'हमारे बारे में' : 'About Krishi Setu'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleScrollToSection('our-features')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'मुख्य सुविधाएं' : 'Our Features'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleScrollToSection('quick-access')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'त्वरित पहुंच' : 'Quick Access'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Services */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#a9e87a]">
                {isHindi ? 'कृषि सेवाएं' : 'Services'}
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('mandi')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'स्मार्ट मंडी निर्णय इंजन' : 'Smart Mandi Decision Engine'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('crop')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'फसल अनुशंसा' : 'Crop Recommendation'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('weather')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'जलवायु जोखिम इंजन' : 'Climate Risk Engine'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('ai-assistant')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'एआई सहायक (खेती सलाह)' : 'AI Sahayak (Farming Tips)'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('schedule')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'खेती कार्यतालिका' : 'Farming Schedule'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Government Schemes & Open Data References */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#a9e87a]">
                {isHindi ? 'योजनाएं एवं संसाधन' : 'Schemes & Resources'}
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('schemes')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'सभी सरकारी योजनाएं (योजनाएं)' : 'Government Schemes (Yojanaye)'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onSelectTab('village')}
                    className="hover:text-white transition"
                  >
                    {isHindi ? 'ग्राम कृषि डैशबोर्ड' : 'Village Agriculture Hub'}
                  </button>
                </li>
                <li>
                  <a
                    href="http://localhost:3000/api/v1/docs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition underline"
                  >
                    {isHindi ? 'Swagger API दस्तावेज़' : 'Swagger API Docs'}
                  </a>
                </li>
                <li>
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition underline"
                  >
                    Open-Meteo
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-emerald-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-emerald-200/75">
            <span>
              {isHindi
                ? 'कृषि सेतु • भारतीय किसानों के लिए डिजिटल निर्णय सहायता।'
                : 'Krishi Setu • Growing better, together.'}
            </span>
            <span>
              {isHindi
                ? 'सत्यापित आधिकारिक सरकारी व मौसम डेटा स्रोतों पर आधारित'
                : 'Powered by verified public agriculture & weather data sources'}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
