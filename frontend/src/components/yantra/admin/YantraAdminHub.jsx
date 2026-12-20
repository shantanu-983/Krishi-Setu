import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../api/client';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import { getBookingStatusMeta } from '../yantraUtils';
import YantraAdminProviders from './YantraAdminProviders';
import YantraAdminListings from './YantraAdminListings';
import YantraAdminCatalogue from './YantraAdminCatalogue';
import YantraAdminBookings from './YantraAdminBookings';
import YantraAdminModeration from './YantraAdminModeration';
import YantraAdminAuditLogs from './YantraAdminAuditLogs';

const ALL_BOOKING_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
];

export default function YantraAdminHub({ onOpenAuth }) {
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const isHindi = language === 'hi';

  const [section, setSection] = useState('overview'); // overview | providers | listings | catalogue | bookings | moderation | audit
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = Boolean(isAuthenticated && user?.role === 'admin');

  const loadOverview = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const res = await api.getAdminYantraOverview();
    if (!res.ok) {
      setError(res.error || (isHindi ? 'प्रशासक डैशबोर्ड सारांश लोड नहीं हो सका।' : 'Failed to load admin overview.'));
      setLoading(false);
      return;
    }
    setOverview(res.data);
    setLoading(false);
  }, [isAdmin, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadOverview();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOverview]);

  if (!isAuthenticated) {
    return (
      <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-8 text-center space-y-3 shadow-2xs">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#edf8e4] dark:bg-[#1E3025] flex items-center justify-center text-[#075B35] dark:text-[#8BCF63] text-2xl">
          <i className="ri-shield-user-line"></i>
        </div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
          {isHindi ? 'प्रशासक लॉगिन आवश्यक है' : 'Administrator Sign-In Required'}
        </h3>
        <p className="text-xs text-slate-600 dark:text-[#B6C5B8] max-w-md mx-auto">
          {isHindi
            ? 'कृषि यंत्र प्रशासक कंसोल का उपयोग करने के लिए कृपया अपने अधिकृत प्रशासक खाते से लॉगिन करें।'
            : 'Sign in with your authorized administrator account (Bearer JWT) to access platform governance.'}
        </p>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold"
          >
            {isHindi ? 'लॉगिन करें' : 'Sign In'}
          </button>
        )}
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="rounded-3xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center space-y-2 shadow-2xs">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-700 dark:text-rose-300 text-2xl">
          <i className="ri-lock-line"></i>
        </div>
        <h3 className="text-base font-extrabold text-rose-900 dark:text-rose-200">
          {isHindi ? 'प्रवेश प्रतिबंधित (केवल प्रशासक)' : 'Access Restricted — Admin Role Required'}
        </h3>
        <p className="text-xs text-rose-700 dark:text-rose-300 max-w-md mx-auto">
          {isHindi
            ? 'आपका वर्तमान खाता प्रशासक भूमिका में नहीं है।'
            : 'Your signed-in account does not hold administrator privileges.'}
        </p>
      </div>
    );
  }

  const navItems = [
    { id: 'overview', icon: 'ri-dashboard-3-line', label: isHindi ? 'सारांश' : 'Overview' },
    {
      id: 'providers',
      icon: 'ri-user-star-line',
      label: isHindi ? 'प्रदाता KYC' : 'Providers',
      badge: overview?.providers?.PENDING || 0,
    },
    {
      id: 'listings',
      icon: 'ri-truck-line',
      label: isHindi ? 'मशीन स्वीकृति' : 'Listings',
      badge: overview?.listings?.PENDING_APPROVAL || 0,
    },
    { id: 'catalogue', icon: 'ri-book-2-line', label: isHindi ? 'कैटलॉग व श्रेणियां' : 'Catalogue' },
    { id: 'bookings', icon: 'ri-calendar-event-line', label: isHindi ? 'बुकिंग मॉनिटर' : 'Bookings (Read-Only)' },
    {
      id: 'moderation',
      icon: 'ri-shield-check-line',
      label: isHindi ? 'समीक्षा व शिकायत' : 'Moderation',
      badge: (overview?.complaints?.OPEN || 0) + (overview?.complaints?.UNDER_REVIEW || 0),
    },
    { id: 'audit', icon: 'ri-history-line', label: isHindi ? 'ऑडिट लॉग' : 'Audit Logs' },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-3 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                section === item.id
                  ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                  : 'bg-slate-50 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35]'
              }`}
            >
              <i className={item.icon}></i>
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-extrabold">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-bold text-[#075B35] dark:text-[#8BCF63] px-2">
          <i className="ri-shield-keyhole-fill mr-1"></i>
          {isHindi ? 'JWT प्रशासक सत्र सक्रिय' : 'JWT Admin Session Active'}
        </span>
      </div>

      {section === 'overview' && (
        <div className="space-y-4">
          {error && <ErrorMessage error={error} />}
          {loading ? (
            <LoadingSpinner message={isHindi ? 'डेटाबेस सारांश लोड हो रहा है...' : 'Loading live database counts...'} />
          ) : (
            overview && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Providers card */}
                  <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'प्रदाता प्रोफ़ाइल' : 'Machinery Providers'}
                      </span>
                      <i className="ri-store-3-line text-lg text-[#075B35] dark:text-[#8BCF63]"></i>
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {overview.providers?.total ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                      {isHindi
                        ? `प्रतीक्षारत: ${overview.providers?.PENDING ?? 0} • सत्यापित: ${overview.providers?.VERIFIED ?? 0} • निलंबित: ${overview.providers?.SUSPENDED ?? 0}`
                        : `Pending: ${overview.providers?.PENDING ?? 0} • Verified: ${overview.providers?.VERIFIED ?? 0} • Suspended: ${overview.providers?.SUSPENDED ?? 0}`}
                    </p>
                  </div>

                  {/* Listings card */}
                  <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'मशीन सूचियाँ' : 'Machinery Listings'}
                      </span>
                      <i className="ri-truck-line text-lg text-[#075B35] dark:text-[#8BCF63]"></i>
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {overview.listings?.total ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                      {isHindi
                        ? `लंबित: ${overview.listings?.PENDING_APPROVAL ?? 0} • स्वीकृत: ${overview.listings?.APPROVED ?? 0} • बुकिंग योग्य: ${overview.listings?.availableForBooking ?? 0}`
                        : `Pending: ${overview.listings?.PENDING_APPROVAL ?? 0} • Approved: ${overview.listings?.APPROVED ?? 0} • Bookable: ${overview.listings?.availableForBooking ?? 0}`}
                    </p>
                  </div>

                  {/* Bookings & Operators card */}
                  <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'कुल बुकिंग व ऑपरेटर' : 'Bookings & Operators'}
                      </span>
                      <i className="ri-calendar-check-line text-lg text-[#075B35] dark:text-[#8BCF63]"></i>
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {overview.bookings?.total ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                      {isHindi
                        ? `सक्रिय ऑपरेटर: ${overview.operators?.active ?? 0} / ${overview.operators?.total ?? 0}`
                        : `Active Operators: ${overview.operators?.active ?? 0} / ${overview.operators?.total ?? 0}`}
                    </p>
                  </div>

                  {/* Reviews & Complaints card */}
                  <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'समीक्षा व शिकायतें' : 'Reviews & Complaints'}
                      </span>
                      <i className="ri-shield-check-line text-lg text-[#075B35] dark:text-[#8BCF63]"></i>
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {overview.reviews?.total ?? 0}{' '}
                      <span className="text-sm font-bold text-slate-500 dark:text-[#B6C5B8]">
                        / {overview.complaints?.total ?? 0}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                      {isHindi
                        ? `खुली शिकायतें: ${overview.complaints?.OPEN ?? 0} • जाँच में: ${overview.complaints?.UNDER_REVIEW ?? 0}`
                        : `Open Complaints: ${overview.complaints?.OPEN ?? 0} • Under Review: ${overview.complaints?.UNDER_REVIEW ?? 0}`}
                    </p>
                  </div>
                </div>

                {/* All 7 Booking Status Counts */}
                <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-[#B6C5B8]">
                      {isHindi ? 'सभी 7 बुकिंग अवस्थाओं का लाइव डेटाबेस विवरण' : 'All 7 Booking Status Counts (Live DB)'}
                    </h4>
                    <button
                      type="button"
                      onClick={loadOverview}
                      className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline"
                    >
                      <i className="ri-refresh-line mr-1"></i>
                      {isHindi ? 'ताज़ा करें' : 'Refresh'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {ALL_BOOKING_STATUSES.map((st) => {
                      const stMeta = getBookingStatusMeta(st, isHindi);
                      const count = overview.bookings?.byStatus?.[st] ?? 0;
                      return (
                        <div
                          key={st}
                          className="rounded-2xl border border-slate-200 dark:border-[#34483A] bg-slate-50 dark:bg-[#101B16] p-3 text-center space-y-1"
                        >
                          <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${stMeta.badgeClass}`}>
                            {stMeta.label}
                          </span>
                          <p className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">{count}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )
          )}
        </div>
      )}

      {section === 'providers' && (
        <YantraAdminProviders isHindi={isHindi} onOverviewDirty={loadOverview} />
      )}

      {section === 'listings' && (
        <YantraAdminListings isHindi={isHindi} onOverviewDirty={loadOverview} />
      )}

      {section === 'catalogue' && <YantraAdminCatalogue isHindi={isHindi} />}

      {section === 'bookings' && <YantraAdminBookings isHindi={isHindi} />}

      {section === 'moderation' && (
        <YantraAdminModeration isHindi={isHindi} onOverviewDirty={loadOverview} />
      )}

      {section === 'audit' && <YantraAdminAuditLogs isHindi={isHindi} />}
    </div>
  );
}
