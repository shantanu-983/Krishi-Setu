import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../api/client';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import {
  formatHourWindowIst,
  formatInr,
  getBookingStatusMeta,
  getProviderVerificationMeta,
} from '../yantraUtils';
import YantraProviderOnboarding from './YantraProviderOnboarding';
import YantraProviderListings from './YantraProviderListings';
import YantraProviderOperators from './YantraProviderOperators';
import YantraProviderBookings from './YantraProviderBookings';

export default function YantraProviderHub({ catalogueData, onOpenAuth }) {
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const isHindi = language === 'hi';

  const [provider, setProvider] = useState(null);
  const [hasProfile, setHasProfile] = useState(false);
  const [overview, setOverview] = useState(null);
  const [operatorsCache, setOperatorsCache] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Internal provider dashboard tabs: overview | bookings | listings | operators | profile
  const [section, setSection] = useState('overview');
  const [bookingFilterPreset, setBookingFilterPreset] = useState('ALL');

  const loadProviderContext = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setProvider(null);
      setHasProfile(false);
      setOverview(null);
      return;
    }

    setLoading(true);
    setError('');

    const meRes = await api.getMyYantraProvider();
    if (!meRes.ok) {
      if (meRes.status === 404) {
        setHasProfile(false);
        setProvider(null);
        setOverview(null);
        setLoading(false);
        return;
      }
      setError(meRes.error || (isHindi ? 'प्रदाता डेटा लोड नहीं हो सका।' : 'Unable to load provider hub.'));
      setLoading(false);
      return;
    }

    setHasProfile(true);
    setProvider(meRes.data);

    const [ovRes, opsRes] = await Promise.all([
      api.getYantraProviderOverview(),
      api.getYantraOperators(),
    ]);

    if (ovRes.ok && ovRes.data) {
      setOverview(ovRes.data);
    }
    if (opsRes.ok && Array.isArray(opsRes.data?.operators)) {
      setOperatorsCache(opsRes.data.operators);
    }
    setLoading(false);
  }, [isAuthenticated, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadProviderContext();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProviderContext]);

  const refreshOverviewOnly = useCallback(async () => {
    if (!isAuthenticated || !hasProfile) return;
    const ovRes = await api.getYantraProviderOverview();
    if (ovRes.ok && ovRes.data) {
      setOverview(ovRes.data);
    }
  }, [isAuthenticated, hasProfile]);

  const handleOperatorsUpdated = useCallback(
    (list, notifyOverview = false) => {
      setOperatorsCache(list);
      if (notifyOverview) {
        refreshOverviewOnly();
      }
    },
    [refreshOverviewOnly]
  );

  if (!isAuthenticated) {
    return (
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#edf8e4] dark:bg-[#1E3025] flex items-center justify-center text-[#075B35] dark:text-[#8BCF63] text-2xl">
          <i className="ri-store-3-line"></i>
        </div>
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
          {isHindi ? 'प्रदाता डैशबोर्ड खोलने के लिए लॉगिन करें' : 'Sign In to Access Provider Dashboard'}
        </h3>
        <p className="text-sm text-slate-600 dark:text-[#B6C5B8] max-w-lg mx-auto">
          {isHindi
            ? 'मशीन किराए पर देने, ऑपरेटर जोड़ने और किसानों के बुकिंग अनुरोध स्वीकार करने के लिए अपने कृषि सेतु खाते से साइन इन करें।'
            : 'Sign in with your Krishi Setu account to onboard as an individual owner or Custom Hiring Centre, list machinery, assign operators, and manage bookings.'}
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-sm font-extrabold transition"
        >
          {isHindi ? 'लॉगिन / पंजीकरण करें' : 'Sign In / Register'}
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <LoadingSpinner
        label={isHindi ? 'प्रदाता डैशबोर्ड लोड हो रहा है...' : 'Loading provider dashboard...'}
      />
    );
  }

  if (error) {
    return <ErrorMessage error={error} title={isHindi ? 'डेटा लोड त्रुटि' : 'Unable to Load Provider Hub'} onRetry={loadProviderContext} />;
  }

  if (!hasProfile) {
    return (
      <YantraProviderOnboarding
        user={user}
        provider={null}
        isHindi={isHindi}
        onProviderChanged={() => loadProviderContext()}
      />
    );
  }

  const verMeta = getProviderVerificationMeta(provider?.verificationStatus, isHindi);
  const ovListings = overview?.listings || {
    total: 0,
    approved: 0,
    available: 0,
    pendingApproval: 0,
    rejected: 0,
    suspended: 0,
  };
  const ovBookings = overview?.bookings?.byStatus || {
    PENDING: 0,
    ACCEPTED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    REJECTED: 0,
    CANCELLED: 0,
    EXPIRED: 0,
  };
  const ovOperators = overview?.operators || { total: 0, active: 0, onLeave: 0, inactive: 0 };
  const recentBookings = Array.isArray(overview?.recentBookings) ? overview.recentBookings : [];

  const navItems = [
    { key: 'overview', label: isHindi ? 'अवलोकन' : 'Overview', icon: 'ri-dashboard-3-line' },
    {
      key: 'bookings',
      label: isHindi ? 'बुकिंग अनुरोध' : 'Incoming Bookings',
      icon: 'ri-inbox-archive-line',
      badge: ovBookings.PENDING > 0 ? ovBookings.PENDING : null,
    },
    { key: 'listings', label: isHindi ? 'मेरी मशीनें' : 'Machinery Listings', icon: 'ri-truck-line' },
    { key: 'operators', label: isHindi ? 'ऑपरेटर' : 'Operators', icon: 'ri-user-star-line' },
    { key: 'profile', label: isHindi ? 'प्रोफ़ाइल व KYC' : 'Profile & KYC', icon: 'ri-shield-user-line' },
  ];

  return (
    <div className="space-y-5">
      {/* Provider Identity Strip & Sub-Navigation */}
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] block">
              {provider?.providerType === 'RENTAL_BUSINESS'
                ? isHindi
                  ? 'कस्टम हायरिंग केंद्र / किराया व्यवसाय'
                  : 'Rental Business / Custom Hiring Centre'
                : isHindi
                  ? 'व्यक्तिगत मशीन मालिक'
                  : 'Individual Machinery Owner'}
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] truncate">
              {provider?.ownerOrBusinessName}
            </h2>
          </div>

          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${verMeta.badgeClass}`}
          >
            <i className={verMeta.icon}></i>
            {verMeta.label}
          </span>
        </div>

        {/* Status Alerts when NOT Verified */}
        {provider?.verificationStatus === 'PENDING' && (
          <div className="rounded-2xl bg-[#fdf3db]/80 dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] px-4 py-3 text-xs text-[#8a5500] dark:text-[#F0B429] flex flex-wrap items-center justify-between gap-2">
            <span>
              {isHindi
                ? 'सत्यापन प्रतीक्षारत है। तब तक आप प्रोफ़ाइल व KYC जांच सकते हैं और ऑपरेटर जोड़ सकते हैं।'
                : 'Account pending verification. You can review KYC documents and pre-register operators in the meantime.'}
            </span>
            <button
              type="button"
              onClick={() => setSection('profile')}
              className="font-extrabold underline"
            >
              {isHindi ? 'KYC देखें' : 'Check KYC'}
            </button>
          </div>
        )}

        {provider?.verificationStatus === 'REJECTED' && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{isHindi ? 'आवेदन अस्वीकृत:' : 'Rejected:'}</strong>{' '}
              {provider.rejectionReason || (isHindi ? 'प्रोफ़ाइल व KYC सुधारें।' : 'Update profile & KYC.')}
            </span>
            <button
              type="button"
              onClick={() => setSection('profile')}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
            >
              {isHindi ? 'सुधार कर पुनः भेजें' : 'Fix & Resubmit'}
            </button>
          </div>
        )}

        {provider?.verificationStatus === 'SUSPENDED' && (
          <div className="rounded-2xl bg-rose-100/80 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-4 py-3 text-xs text-rose-900 dark:text-rose-200">
            <strong>{isHindi ? 'खाता निलंबित:' : 'Account Suspended:'}</strong>{' '}
            {provider.suspensionReason ||
              (isHindi
                ? 'नए व्यवसाय व मशीन संपादन प्रतिबंधित हैं; निलंबन से पहले स्वीकृत बुकिंग की सेवा पूर्ण की जा सकती है।'
                : 'New listings and booking acceptances are disabled; pre-suspension accepted bookings may still be fulfilled.')}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {navItems.map((tab) => {
            const active = section === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setBookingFilterPreset('ALL');
                  setSection(tab.key);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border transition flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                    : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A] hover:border-[#65B832]'
                }`}
              >
                <i className={tab.icon}></i>
                <span>{tab.label}</span>
                {tab.badge != null && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-[#F0B429] text-slate-900 font-extrabold">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Content */}
      {section === 'overview' && (
        <div className="space-y-5">
          {/* Genuine Counts — Listings */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: isHindi ? 'कुल मशीन लिस्टिंग' : 'Total Listings',
                value: ovListings.total,
                sub: `${ovListings.approved} ${isHindi ? 'स्वीकृत' : 'Approved'} • ${ovListings.available} ${isHindi ? 'चालू' : 'Active'}`,
                icon: 'ri-truck-line',
              },
              {
                label: isHindi ? 'लंबित बुकिंग अनुरोध' : 'Pending Requests',
                value: ovBookings.PENDING,
                sub: `${ovBookings.ACCEPTED} ${isHindi ? 'स्वीकृत' : 'Accepted'} • ${ovBookings.IN_PROGRESS} ${isHindi ? 'प्रगति पर' : 'Ongoing'}`,
                icon: 'ri-time-line',
              },
              {
                label: isHindi ? 'पूर्ण हुई सेवाएं' : 'Completed Services',
                value: ovBookings.COMPLETED,
                sub: `${ovBookings.REJECTED + ovBookings.CANCELLED + ovBookings.EXPIRED} ${isHindi ? 'अस्वीकृत/रद्द/समाप्त' : 'Rejected/Cancelled/Expired'}`,
                icon: 'ri-check-double-line',
              },
              {
                label: isHindi ? 'पंजीकृत ऑपरेटर' : 'Operators',
                value: ovOperators.total,
                sub: `${ovOperators.active} ${isHindi ? 'सक्रिय' : 'Active'}`,
                icon: 'ri-user-star-line',
              },
            ].map((card, i) => (
              <div
                key={i}
                className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 space-y-1.5 shadow-2xs"
              >
                <div className="flex items-center justify-between text-[#075B35] dark:text-[#8BCF63]">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#B6C5B8]">
                    {card.label}
                  </span>
                  <i className={`${card.icon} text-lg`}></i>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* All 7 Booking Status Breakdown */}
          <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1]">
              {isHindi ? 'बुकिंग स्थिति सारांश' : 'Booking Status Breakdown'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {Object.entries(ovBookings).map(([statusKey, count]) => {
                const stMeta = getBookingStatusMeta(statusKey, isHindi);
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => {
                      setBookingFilterPreset(statusKey);
                      setSection('bookings');
                    }}
                    className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] border border-[#d9ead3] dark:border-[#34483A] p-3 text-left hover:border-[#65B832] transition"
                  >
                    <div className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {count}
                    </div>
                    <div className="text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] truncate">
                      {stMeta.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Onboarding Checklist for Verified Providers with 0 operators or 0 listings */}
          {provider?.verificationStatus === 'VERIFIED' &&
            (ovOperators.total === 0 || ovListings.total === 0) && (
              <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-[#edf8e4]/70 dark:bg-[#1E3025] p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                  {isHindi ? 'शुरुआत कैसे करें (प्रदाता चेकलिस्ट)' : 'Getting Started Checklist'}
                </h3>
                <div className="flex flex-wrap gap-3">
                  {ovOperators.total === 0 && (
                    <button
                      type="button"
                      onClick={() => setSection('operators')}
                      className="px-4 py-2 rounded-xl bg-[#075B35] text-white text-xs font-extrabold"
                    >
                      1. {isHindi ? 'पहला ऑपरेटर जोड़ें' : 'Add Your First Operator'}
                    </button>
                  )}
                  {ovListings.total === 0 && (
                    <button
                      type="button"
                      onClick={() => setSection('listings')}
                      className="px-4 py-2 rounded-xl bg-white dark:bg-[#101B16] border border-[#075B35] text-[#075B35] dark:text-[#8BCF63] text-xs font-extrabold"
                    >
                      2. {isHindi ? 'मशीन लिस्टिंग बनाएं' : 'Create Machinery Listing'}
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Recent Booking Activity */}
          <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                {isHindi ? 'हाल की बुकिंग गतिविधि' : 'Recent Booking Activity'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setBookingFilterPreset('ALL');
                  setSection('bookings');
                }}
                className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline"
              >
                {isHindi ? 'सभी बुकिंग देखें' : 'View All Bookings'}
              </button>
            </div>

            {recentBookings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#B6C5B8] italic">
                {isHindi
                  ? 'अभी कोई बुकिंग गतिविधि नहीं हुई है। स्वीकृत मशीन लिस्टिंग चालू रहने पर किसानों के अनुरोध यहां दिखेंगे।'
                  : 'No booking activity yet. Once your listings are approved and active, farmer booking requests will appear here.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentBookings.map((b) => {
                  const stMeta = getBookingStatusMeta(b.status, isHindi);
                  return (
                    <div
                      key={b._id}
                      className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] border border-[#d9ead3] dark:border-[#34483A] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                          {b.bookingCode}
                        </span>{' '}
                        <span className="font-bold">
                          • {isHindi && b.listingId?.titleHi ? b.listingId.titleHi : b.listingId?.titleEn}
                        </span>
                        <div className="text-slate-600 dark:text-[#B6C5B8]">
                          {b.farmerUserId?.name || 'Farmer'} • {b.serviceDate} •{' '}
                          {formatHourWindowIst(b.startHour, b.endHour)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold">
                          {formatInr(b.priceSnapshot?.totalEstimatedInr)}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${stMeta.badgeClass}`}>
                          {stMeta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'bookings' && (
        <YantraProviderBookings
          provider={provider}
          isHindi={isHindi}
          initialStatusFilter={bookingFilterPreset}
          onBookingsChanged={refreshOverviewOnly}
          onGoToOperators={() => setSection('operators')}
        />
      )}

      {section === 'listings' && (
        <YantraProviderListings
          provider={provider}
          catalogueData={catalogueData}
          operators={operatorsCache}
          isHindi={isHindi}
          onListingsChanged={refreshOverviewOnly}
        />
      )}

      {section === 'operators' && (
        <YantraProviderOperators
          provider={provider}
          catalogueData={catalogueData}
          isHindi={isHindi}
          onOperatorsUpdated={handleOperatorsUpdated}
        />
      )}

      {section === 'profile' && (
        <YantraProviderOnboarding
          user={user}
          provider={provider}
          isHindi={isHindi}
          onProviderChanged={() => loadProviderContext()}
        />
      )}
    </div>
  );
}
