import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import EmptyState from '../common/EmptyState';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import {
  YANTRA_COMPLAINT_CATEGORIES,
  canFarmerCancelBooking,
  canFarmerFileComplaint,
  canFarmerReviewBooking,
  formatHourWindowIst,
  formatInr,
  formatIstTimestamp,
  getBookingStatusMeta,
  getComplaintCategoryLabel,
  getComplaintStatusMeta,
  getPricingUnitMeta,
} from './yantraUtils';

const STATUS_FILTERS = [
  'ALL',
  'PENDING',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'REJECTED',
];

export default function YantraBookingsTab({ onOpenAuth, onSwitchToDiscover, refreshTrigger = 0 }) {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const isHindi = language === 'hi';

  const [viewMode, setViewMode] = useState('bookings'); // 'bookings' | 'complaints'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  // Individual Booking Details Modal (`GET /api/v1/yantra/bookings/:id`)
  const [detailBookingId, setDetailBookingId] = useState(null);
  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Review Submission Modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [machineRating, setMachineRating] = useState(5);
  const [operatorRating, setOperatorRating] = useState(5);
  const [overallRating, setOverallRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  // Farmer Complaints State + Submission Modal
  const [complaints, setComplaints] = useState([]);
  const [compMeta, setCompMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [compStatusFilter, setCompStatusFilter] = useState('ALL');
  const [compPage, setCompPage] = useState(1);
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState('');

  const [complaintTarget, setComplaintTarget] = useState(null);
  const [complaintCategory, setComplaintCategory] = useState('SERVICE_DELAY');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [compSubmitting, setCompSubmitting] = useState(false);
  const [compFormError, setCompFormError] = useState('');

  const loadBookings = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    const params = {
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      page,
      limit: 10,
    };
    const res = await api.getMyYantraBookings(params);
    if (res.ok && res.data) {
      setBookings(Array.isArray(res.data.bookings) ? res.data.bookings : []);
      if (res.data.meta) {
        setMeta(res.data.meta);
      }
    } else {
      setError(res.error || (isHindi ? 'बुकिंग सूची लोड नहीं हो सकी।' : 'Unable to load bookings.'));
    }
    setLoading(false);
  }, [isAuthenticated, statusFilter, page, isHindi]);

  const loadComplaints = useCallback(async () => {
    if (!isAuthenticated) return;
    setCompLoading(true);
    setCompError('');
    const params = {
      ...(compStatusFilter !== 'ALL' ? { status: compStatusFilter } : {}),
      page: compPage,
      limit: 10,
    };
    const res = await api.getMyYantraComplaints(params);
    if (res.ok && res.data) {
      setComplaints(Array.isArray(res.data.complaints) ? res.data.complaints : []);
      if (res.data.meta) {
        setCompMeta(res.data.meta);
      }
    } else {
      setCompError(res.error || (isHindi ? 'शिकायतें लोड नहीं हो सकीं।' : 'Unable to load complaints.'));
    }
    setCompLoading(false);
  }, [isAuthenticated, compStatusFilter, compPage, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadBookings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadBookings, refreshTrigger]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadComplaints();
    }, 0);
    return () => clearTimeout(t);
  }, [loadComplaints, refreshTrigger]);

  // Escape key handling for Booking Detail, Review, and Complaint Modals
  useEffect(() => {
    if (!detailBookingId && !reviewTarget && !complaintTarget) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDetailBookingId(null);
        setDetailBooking(null);
        setDetailError('');
        setReviewTarget(null);
        setComplaintTarget(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [detailBookingId, reviewTarget, complaintTarget]);

  function openReviewModal(booking) {
    setReviewTarget(booking);
    setMachineRating(5);
    setOperatorRating(5);
    setOverallRating(5);
    setReviewComment('');
    setReviewError('');
    setFeedbackNotice('');
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewSubmitting(true);
    setReviewError('');

    const res = await api.submitYantraBookingReview(reviewTarget._id, {
      machineRating: Number(machineRating),
      operatorRating: Number(operatorRating),
      overallRating: Number(overallRating),
      ...(reviewComment.trim() ? { comment: reviewComment.trim() } : {}),
    });

    setReviewSubmitting(false);
    if (!res.ok) {
      setReviewError(
        res.code === 'DUPLICATE_REVIEW'
          ? isHindi
            ? 'इस बुकिंग की समीक्षा पहले ही दर्ज की जा चुकी है।'
            : 'A review has already been submitted for this booking.'
          : res.error || (isHindi ? 'समीक्षा सहेजी नहीं जा सकी।' : 'Unable to submit review.')
      );
      return;
    }

    const reviewedCode = reviewTarget.bookingCode;
    setReviewTarget(null);
    setFeedbackNotice(
      isHindi
        ? `बुकिंग ${reviewedCode} के लिए आपकी समीक्षा सफलतापूर्वक दर्ज हो गई।`
        : `Thank you! Your review for booking ${reviewedCode} has been published.`
    );
    await loadBookings();
    if (detailBookingId === reviewTarget._id) {
      handleOpenBookingDetail(reviewTarget._id);
    }
  }

  function openComplaintModal(booking) {
    setComplaintTarget(booking);
    setComplaintCategory('SERVICE_DELAY');
    setComplaintDesc('');
    setCompFormError('');
    setFeedbackNotice('');
  }

  async function handleSubmitComplaint(e) {
    e.preventDefault();
    if (!complaintTarget) return;
    const trimmed = complaintDesc.trim();
    if (trimmed.length < 10) {
      setCompFormError(
        isHindi
          ? 'कृपया समस्या का कम से कम 10 अक्षरों में स्पष्ट विवरण लिखें।'
          : 'Please describe the issue in at least 10 characters.'
      );
      return;
    }

    setCompSubmitting(true);
    setCompFormError('');
    const res = await api.submitYantraComplaint({
      bookingId: complaintTarget._id,
      category: complaintCategory,
      description: trimmed,
    });
    setCompSubmitting(false);

    if (!res.ok) {
      setCompFormError(res.error || (isHindi ? 'शिकायत दर्ज नहीं हो सकी।' : 'Failed to file complaint.'));
      return;
    }

    const code = complaintTarget.bookingCode;
    setComplaintTarget(null);
    setFeedbackNotice(
      isHindi
        ? `बुकिंग ${code} के विरुद्ध आपकी शिकायत सफलतापूर्वक दर्ज हो गई।`
        : `Your complaint for booking ${code} has been submitted (Status: Open).`
    );
    await loadComplaints();
  }

  const handleOpenBookingDetail = useCallback(
    async (bookingId) => {
      setDetailBookingId(bookingId);
      setDetailBooking(null);
      setDetailError('');
      setLoadingDetail(true);
      const res = await api.getYantraBookingById(bookingId);
      if (res.ok && res.data) {
        setDetailBooking(res.data);
      } else {
        setDetailError(
          res.error || (isHindi ? 'बुकिंग विवरण लोड नहीं हो सका।' : 'Unable to fetch booking details.')
        );
      }
      setLoadingDetail(false);
    },
    [isHindi]
  );

  async function handleConfirmCancel(bookingId) {
    setActionError('');
    const res = await api.cancelYantraBooking(bookingId, {
      ...(cancelReason.trim() ? { reason: cancelReason.trim() } : {}),
    });
    if (res.ok) {
      setCancellingId(null);
      setCancelReason('');
      await loadBookings();
      if (detailBookingId === bookingId) {
        handleOpenBookingDetail(bookingId);
      }
    } else {
      setActionError(res.error || (isHindi ? 'बुकिंग रद्द नहीं हो सकी।' : 'Could not cancel booking.'));
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f6faf3] dark:bg-[#17251D] p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#075B35] text-white flex items-center justify-center text-2xl">
          <i className="ri-file-list-3-line"></i>
        </div>
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
          {isHindi ? 'अपनी मशीन बुकिंग देखने के लिए लॉगिन करें' : 'Sign In to View Your Bookings'}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#B6C5B8] max-w-md mx-auto">
          {isHindi
            ? 'अपने बुकिंग अनुरोधों की स्थिति, नियुक्त ऑपरेटर की जानकारी और किराया विवरण यहाँ ट्रैक करें।'
            : 'Track booking confirmations, assigned operators, immutable price breakdowns, and cancellations.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-sm font-bold transition"
          >
            {isHindi ? 'लॉगिन / साइन अप' : 'Sign In / Register'}
          </button>
        </div>
      </div>
    );
  }

  const detailSnap = detailBooking?.priceSnapshot || {};
  const detailListing = detailBooking?.listingId || {};
  const detailProvider = detailBooking?.providerId || {};
  const detailOperator = detailBooking?.operatorId || null;
  const detailStatusMeta = detailBooking ? getBookingStatusMeta(detailBooking.status, isHindi) : null;
  const detailUnitMeta = getPricingUnitMeta(detailSnap.unit || 'HOUR', isHindi);

  return (
    <div className="space-y-4">
      {/* Bookings vs Complaints View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-2.5 shadow-2xs">
        <div className="inline-flex gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('bookings')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              viewMode === 'bookings'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            <i className="ri-calendar-check-line"></i>
            {isHindi ? `मेरी बुकिंग (${meta.total || bookings.length})` : `My Bookings (${meta.total || bookings.length})`}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('complaints')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              viewMode === 'complaints'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            <i className="ri-feedback-line"></i>
            {isHindi ? `मेरी शिकायतें (${compMeta.total || complaints.length})` : `My Complaints (${compMeta.total || complaints.length})`}
          </button>
        </div>
        <button
          type="button"
          onClick={() => (viewMode === 'bookings' ? loadBookings() : loadComplaints())}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border border-[#cde7bd] dark:border-[#34483A]"
        >
          <i className="ri-refresh-line mr-1"></i>
          {isHindi ? 'ताज़ा करें' : 'Refresh'}
        </button>
      </div>

      {feedbackNotice && (
        <div className="rounded-2xl bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] p-3 text-xs font-bold text-[#075B35] dark:text-[#8BCF63] flex items-center justify-between gap-2">
          <span>
            <i className="ri-checkbox-circle-line mr-1.5"></i>
            {feedbackNotice}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackNotice('')}
            className="text-xs underline"
          >
            {isHindi ? 'ठीक है' : 'Dismiss'}
          </button>
        </div>
      )}

      {viewMode === 'complaints' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['ALL', 'OPEN', 'UNDER_REVIEW', 'RESOLVED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setCompStatusFilter(st);
                  setCompPage(1);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                  compStatusFilter === st
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                    : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A]'
                }`}
              >
                {st === 'ALL'
                  ? isHindi
                    ? 'सभी शिकायतें'
                    : 'All Complaints'
                  : getComplaintStatusMeta(st, isHindi).label}
              </button>
            ))}
          </div>

          {compLoading ? (
            <LoadingSpinner message={isHindi ? 'आपकी शिकायतें लोड हो रही हैं...' : 'Loading your complaints...'} />
          ) : compError ? (
            <ErrorMessage error={compError} onRetry={loadComplaints} />
          ) : complaints.length === 0 ? (
            <EmptyState
              icon="ri-shield-check-line"
              title={isHindi ? 'कोई शिकायत दर्ज नहीं है' : 'No Complaints Submitted'}
              description={
                isHindi
                  ? 'यदि किसी स्वीकृत, पूर्ण या रद्द की गई बुकिंग में कोई समस्या हो, तो आप बुकिंग कार्ड से शिकायत दर्ज कर सकते हैं।'
                  : 'You have not submitted any complaints yet. Use "Report Issue" on an eligible booking if needed.'
              }
            />
          ) : (
            <div className="space-y-3">
              {complaints.map((comp) => {
                const cMeta = getComplaintStatusMeta(comp.status, isHindi);
                return (
                  <article
                    key={comp._id}
                    className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-2 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                          {getComplaintCategoryLabel(comp.category, isHindi)}
                        </span>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${cMeta.badgeClass}`}>
                          {cMeta.label}
                        </span>
                        {comp.bookingId?.bookingCode && (
                          <span className="font-mono text-[11px] font-bold text-[#075B35] dark:text-[#8BCF63]">
                            {comp.bookingId.bookingCode}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                        {formatIstTimestamp(comp.createdAt, isHindi)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-[#F3F7F1]">{comp.description}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                      {isHindi ? 'प्रदाता:' : 'Provider:'} {comp.againstProviderId?.ownerOrBusinessName || '-'}
                      {comp.resolvedAt
                        ? ` • ${isHindi ? 'सुलझाई गई:' : 'Resolved:'} ${formatIstTimestamp(comp.resolvedAt, isHindi)}`
                        : ''}
                    </p>
                  </article>
                );
              })}

              {compMeta.totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={compPage <= 1}
                    onClick={() => setCompPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
                  >
                    {isHindi ? 'पिछला' : 'Previous'}
                  </button>
                  <span className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8]">
                    {compPage} / {compMeta.totalPages} ({compMeta.total})
                  </span>
                  <button
                    type="button"
                    disabled={compPage >= compMeta.totalPages}
                    onClick={() => setCompPage((p) => Math.min(compMeta.totalPages, p + 1))}
                    className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
                  >
                    {isHindi ? 'अगला' : 'Next'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Status Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              const label =
                st === 'ALL'
                  ? isHindi
                    ? 'सभी'
                    : 'All'
                  : getBookingStatusMeta(st, isHindi).label;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                    active
                      ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                      : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A] hover:border-[#65B832]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

      {actionError && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
          {actionError}
        </div>
      )}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'आपकी बुकिंग लोड हो रही हैं...' : 'Loading your bookings...'} />
      ) : error ? (
        <ErrorMessage error={error} onRetry={loadBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="ri-calendar-close-line"
          title={isHindi ? 'कोई बुकिंग नहीं मिली' : 'No Bookings Found'}
          description={
            isHindi
              ? 'इस फ़िल्टर में अभी कोई कृषि यंत्र बुकिंग नहीं है।'
              : 'You have no machinery rental bookings matching this status yet.'
          }
          action={
            <button
              type="button"
              onClick={onSwitchToDiscover}
              className="px-5 py-2.5 rounded-xl bg-[#075B35] text-white text-xs font-bold hover:bg-[#054528] transition"
            >
              {isHindi ? 'मशीन खोजें' : 'Browse Machinery'}
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const stMeta = getBookingStatusMeta(booking.status, isHindi);
            const cancelCheck = canFarmerCancelBooking(booking);
            const listing = booking.listingId || {};
            const provider = booking.providerId || {};
            const operator = booking.operatorId || null;
            const snap = booking.priceSnapshot || {};
            const unitMeta = getPricingUnitMeta(snap.unit || 'HOUR', isHindi);

            return (
              <article
                key={booking._id}
                className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 shadow-2xs space-y-4"
              >
                {/* Top Summary Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#edf8e4] dark:border-[#34483A] pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63]">
                        {booking.bookingCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${stMeta.badgeClass}`}
                      >
                        <i className={stMeta.icon}></i>
                        {stMeta.label}
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {isHindi && listing.titleHi ? listing.titleHi : listing.titleEn || 'Machinery Service'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                      {provider.ownerOrBusinessName}
                      {provider.contactPhone ? ` • 📞 ${provider.contactPhone}` : ''}
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-lg font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      {formatInr(snap.totalEstimatedInr)}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8]">
                      {booking.requestedUnits} {unitMeta.shortUnit} •{' '}
                      {isHindi ? 'सीधा भुगतान (Offline Direct)' : 'Offline Direct Settlement'}
                    </div>
                  </div>
                </div>

                {/* Schedule, Location, Operator Summary Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A] space-y-1">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'सेवा तिथि व समय' : 'Schedule (IST)'}
                    </span>
                    <div className="font-semibold text-slate-900 dark:text-[#F3F7F1]">
                      {booking.serviceDate}
                    </div>
                    <div className="text-slate-600 dark:text-[#B6C5B8]">
                      {formatHourWindowIst(booking.startHour, booking.endHour)} ({booking.durationHours}{' '}
                      {isHindi ? 'घंटे' : 'hrs'})
                    </div>
                    {booking.status === 'PENDING' && booking.expiresAt && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-300 pt-1">
                        {isHindi ? 'होल्ड समाप्ति:' : 'Hold expires:'} {formatIstTimestamp(booking.expiresAt, isHindi)}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A] space-y-1">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'खेत का स्थान' : 'Farm Location'}
                    </span>
                    <div className="text-slate-800 dark:text-[#F3F7F1]">
                      {[
                        booking.farmLocation?.village,
                        booking.farmLocation?.tehsil,
                        booking.farmLocation?.district,
                        booking.farmLocation?.state,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                    <div className="text-slate-500 dark:text-[#B6C5B8]">
                      PIN: {booking.farmLocation?.pinCode}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A] space-y-1">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'नियुक्त ऑपरेटर' : 'Assigned Operator'}
                    </span>
                    {operator ? (
                      <>
                        <div className="font-semibold text-slate-900 dark:text-[#F3F7F1]">
                          {operator.fullName}
                        </div>
                        <div className="text-slate-600 dark:text-[#B6C5B8]">
                          📞 {operator.phone} • {operator.experienceYears ?? 0}{' '}
                          {isHindi ? 'वर्ष अनुभव' : 'yrs exp.'}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi
                          ? 'प्रदाता द्वारा पुष्टि पर ऑपरेटर नियुक्त किया जाएगा।'
                          : 'Will be assigned by the provider upon acceptance.'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Controls: View Details, Review (COMPLETED only), Report Issue, Cancel */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenBookingDetail(booking._id)}
                      className="px-4 py-1.5 rounded-xl bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63] hover:opacity-90 transition flex items-center gap-1.5"
                    >
                      <i className="ri-file-text-line"></i>
                      {isHindi ? 'पूरा विवरण देखें' : 'View Full Details'}
                    </button>

                    {canFarmerReviewBooking(booking) && (
                      <button
                        type="button"
                        onClick={() => openReviewModal(booking)}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition flex items-center gap-1"
                      >
                        <i className="ri-star-half-line"></i>
                        {isHindi ? 'समीक्षा दें' : 'Rate & Review'}
                      </button>
                    )}

                    {booking.status === 'COMPLETED' && booking.myReview && (
                      <span className="px-3 py-1 rounded-xl bg-[#fdf3db] dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] text-[11px] font-bold text-[#8a5500] dark:text-[#F0B429]">
                        ★ {booking.myReview.overallRating}/5 •{' '}
                        {isHindi ? 'समीक्षा दर्ज' : 'Reviewed'}
                      </span>
                    )}

                    {canFarmerFileComplaint(booking) && (
                      <button
                        type="button"
                        onClick={() => openComplaintModal(booking)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-slate-700 dark:text-[#B6C5B8] hover:border-amber-500 transition flex items-center gap-1"
                      >
                        <i className="ri-feedback-line"></i>
                        {isHindi ? 'शिकायत दर्ज करें' : 'Report Issue'}
                      </button>
                    )}
                  </div>

                  {cancelCheck.allowed ? (
                    cancellingId === booking._id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder={isHindi ? 'रद्द करने का कारण (वैकल्पिक)' : 'Reason (optional)'}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#101B16] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleConfirmCancel(booking._id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                          {isHindi ? 'पक्का रद्द करें' : 'Confirm Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancellingId(null);
                            setCancelReason('');
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-semibold"
                        >
                          {isHindi ? 'नहीं' : 'Keep'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCancellingId(booking._id)}
                        className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold transition"
                      >
                        {isHindi ? 'बुकिंग रद्द करें' : 'Cancel Booking'}
                      </button>
                    )
                  ) : cancelCheck.reason === 'window_closed' ? (
                    <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                      {isHindi
                        ? 'सेवा समय शुरू होने के बाद ऑनलाइन रद्दीकरण बंद है।'
                        : 'Self-cancellation closed after scheduled IST start time.'}
                    </span>
                  ) : null}
                </div>
              </article>
            );
          })}

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
              >
                {isHindi ? 'पिछला' : 'Previous'}
              </button>
              <span className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8]">
                {page} / {meta.totalPages} ({meta.total})
              </span>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
              >
                {isHindi ? 'अगला' : 'Next'}
              </button>
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* Individual Booking Detail Modal (`GET /api/v1/yantra/bookings/:id`) */}
      {detailBookingId &&
        (() => {
          const detailModal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-booking-detail-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setDetailBookingId(null);
                  setDetailBooking(null);
                  setDetailError('');
                }
              }}
            >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#f6faf3]/95 dark:bg-[#17251D]/95 backdrop-blur-md border-b border-[#d9ead3] dark:border-[#34483A]">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#075B35] dark:text-[#8BCF63]">
                  {isHindi ? 'बुकिंग विवरण' : 'Booking Details'}
                </span>
                <h3
                  id="yantra-booking-detail-title"
                  className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] truncate"
                >
                  {detailBooking?.bookingCode || detailBookingId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailBookingId(null);
                  setDetailBooking(null);
                  setDetailError('');
                }}
                aria-label={isHindi ? 'बंद करें' : 'Close booking details'}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] text-slate-600 dark:text-[#B6C5B8] hover:text-rose-600"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {loadingDetail ? (
                <LoadingSpinner
                  message={isHindi ? 'बुकिंग का पूरा विवरण लोड हो रहा है...' : 'Loading booking details...'}
                />
              ) : detailError ? (
                <ErrorMessage
                  error={detailError}
                  onRetry={() => handleOpenBookingDetail(detailBookingId)}
                />
              ) : detailBooking ? (
                <>
                  {/* Status + Machinery Header */}
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                        {detailBooking.bookingCode}
                      </span>
                      {detailStatusMeta && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${detailStatusMeta.badgeClass}`}
                        >
                          <i className={detailStatusMeta.icon}></i>
                          {detailStatusMeta.label}
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {isHindi && detailListing.titleHi
                        ? detailListing.titleHi
                        : detailListing.titleEn || 'Machinery Service'}
                    </h4>
                    <p className="text-slate-600 dark:text-[#B6C5B8]">
                      {detailListing.brand} {detailListing.modelName} • {detailListing.category}
                    </p>
                    <p className="text-slate-600 dark:text-[#B6C5B8]">
                      <strong>{isHindi ? 'प्रदाता:' : 'Provider:'}</strong>{' '}
                      {detailProvider.ownerOrBusinessName}
                      {detailProvider.contactPhone ? ` (📞 ${detailProvider.contactPhone})` : ''}
                    </p>
                  </div>

                  {/* Schedule, Quantity & Farm Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-3.5 space-y-1">
                      <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                        {isHindi ? 'सेवा समय व मात्रा' : 'Schedule & Quantity'}
                      </span>
                      <div className="font-semibold text-slate-900 dark:text-[#F3F7F1]">
                        {detailBooking.serviceDate} •{' '}
                        {formatHourWindowIst(detailBooking.startHour, detailBooking.endHour)}
                      </div>
                      <div className="text-slate-600 dark:text-[#B6C5B8]">
                        {isHindi ? 'मात्रा:' : 'Quantity:'} {detailBooking.requestedUnits}{' '}
                        {detailUnitMeta.shortUnit} ({detailBooking.durationHours}{' '}
                        {isHindi ? 'घंटे' : 'hrs'})
                      </div>
                      {detailBooking.farmerNotes && (
                        <div className="text-slate-500 dark:text-[#B6C5B8] pt-1">
                          <strong>{isHindi ? 'नोट्स:' : 'Notes:'}</strong> {detailBooking.farmerNotes}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-3.5 space-y-1">
                      <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                        {isHindi ? 'खेत का पता व ऑपरेटर' : 'Farm Address & Operator'}
                      </span>
                      <div className="text-slate-800 dark:text-[#F3F7F1]">
                        {[
                          detailBooking.farmLocation?.village,
                          detailBooking.farmLocation?.tehsil,
                          detailBooking.farmLocation?.district,
                          detailBooking.farmLocation?.state,
                        ]
                          .filter(Boolean)
                          .join(', ')}{' '}
                        ({detailBooking.farmLocation?.pinCode})
                      </div>
                      {detailOperator ? (
                        <div className="text-emerald-700 dark:text-[#8BCF63] font-semibold pt-1">
                          👷 {detailOperator.fullName} • 📞 {detailOperator.phone} (
                          {detailOperator.experienceYears ?? 0} {isHindi ? 'वर्ष अनुभव' : 'yrs exp.'})
                        </div>
                      ) : (
                        <div className="text-slate-500 dark:text-[#B6C5B8] pt-1">
                          {isHindi
                            ? 'ऑपरेटर: पुष्टि होने पर प्रदाता द्वारा नियुक्त किया जाएगा।'
                            : 'Operator: Pending assignment upon acceptance.'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Immutable Price Snapshot */}
                  <div className="rounded-2xl bg-[#edf8e4]/70 dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] p-4 space-y-1.5">
                    <div className="flex items-center justify-between font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      <span>{isHindi ? 'लॉक की गई मूल्य तालिका (Price Snapshot)' : 'Immutable Price Snapshot'}</span>
                      <span>{detailSnap.settlementMode || 'OFFLINE_DIRECT'}</span>
                    </div>
                    <div className="flex justify-between text-slate-700 dark:text-[#F3F7F1]">
                      <span>
                        {isHindi ? 'मूल किराया' : 'Base Rental'} ({detailSnap.unitsBilled} ×{' '}
                        {formatInr(detailSnap.unitRateInr)})
                      </span>
                      <span>{formatInr(detailSnap.baseRentalInr)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                      <span>{isHindi ? 'परिवहन शुल्क' : 'Transport Charge'}</span>
                      <span>{formatInr(detailSnap.transportChargeInr || 0)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                      <span>{isHindi ? 'ऑपरेटर शुल्क' : 'Operator Charge'}</span>
                      <span>{formatInr(detailSnap.operatorChargeInr || 0)}</span>
                    </div>
                    {(detailSnap.otherChargeInr || 0) > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                        <span>{isHindi ? 'अन्य शुल्क' : 'Other Charges'}</span>
                        <span>{formatInr(detailSnap.otherChargeInr)}</span>
                      </div>
                    )}
                    <div className="border-t border-[#cde7bd] dark:border-[#34483A] pt-2 flex justify-between text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      <span>{isHindi ? 'कुल राशि (सीधा भुगतान)' : 'Total Estimated (INR)'}</span>
                      <span>{formatInr(detailSnap.totalEstimatedInr)}</span>
                    </div>
                  </div>

                  {/* Status History Timeline */}
                  {Array.isArray(detailBooking.statusHistory) && detailBooking.statusHistory.length > 0 && (
                    <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-2">
                      <span className="font-bold text-slate-900 dark:text-[#F3F7F1] block">
                        {isHindi ? 'स्थिति इतिहास (Status History)' : 'Status History'}
                      </span>
                      <div className="space-y-2">
                        {detailBooking.statusHistory.map((h, idx) => (
                          <div
                            key={idx}
                            className="flex flex-wrap items-center justify-between gap-2 border-b last:border-b-0 border-[#edf8e4] dark:border-[#34483A] pb-1.5 last:pb-0"
                          >
                            <div>
                              <strong className="text-[#075B35] dark:text-[#8BCF63]">
                                {h.toStatus}
                              </strong>
                              <span className="text-slate-500 dark:text-[#B6C5B8] ml-2">
                                ({h.actorRole}) {h.reason ? `• ${h.reason}` : ''}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {formatIstTimestamp(h.timestamp, isHindi)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
          );
          return typeof document !== 'undefined' ? createPortal(detailModal, document.body) : detailModal;
        })()}

      {/* Farmer Review Modal (COMPLETED bookings only) */}
      {reviewTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="yantra-review-modal-title"
          >
            <form
              onSubmit={handleSubmitReview}
              className="w-full max-w-md rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 id="yantra-review-modal-title" className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {isHindi ? 'मशीन व ऑपरेटर समीक्षा' : 'Rate Machinery & Operator'}
                  </h3>
                  <p className="text-xs font-mono text-[#075B35] dark:text-[#8BCF63]">
                    {reviewTarget.bookingCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  aria-label={isHindi ? 'बंद करें' : 'Close review modal'}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>

              {reviewError && <ErrorMessage error={reviewError} />}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label htmlFor="review-machine-rating" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'मशीन (1-5)' : 'Machine (1-5)'}
                  </label>
                  <select
                    id="review-machine-rating"
                    value={machineRating}
                    onChange={(e) => setMachineRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} ★</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="review-operator-rating" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'ऑपरेटर (1-5)' : 'Operator (1-5)'}
                  </label>
                  <select
                    id="review-operator-rating"
                    value={operatorRating}
                    onChange={(e) => setOperatorRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} ★</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="review-overall-rating" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'कुल अनुभव (1-5)' : 'Overall (1-5)'}
                  </label>
                  <select
                    id="review-overall-rating"
                    value={overallRating}
                    onChange={(e) => setOverallRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} ★</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-xs">
                <label htmlFor="review-comment" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'लिखित प्रतिक्रिया (वैकल्पिक)' : 'Written Feedback (Optional)'}
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={800}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={isHindi ? 'मशीन और सेवा के बारे में अपना अनुभव लिखें...' : 'Share your experience with the machinery and operator...'}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                >
                  {reviewSubmitting
                    ? isHindi ? 'सहेजा जा रहा है...' : 'Submitting...'
                    : isHindi ? 'समीक्षा सबमिट करें' : 'Submit Review'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Farmer Complaint Modal */}
      {complaintTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="yantra-complaint-modal-title"
          >
            <form
              onSubmit={handleSubmitComplaint}
              className="w-full max-w-md rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 id="yantra-complaint-modal-title" className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {isHindi ? 'बुकिंग शिकायत दर्ज करें' : 'Report Booking Issue'}
                  </h3>
                  <p className="text-xs font-mono text-[#075B35] dark:text-[#8BCF63]">
                    {complaintTarget.bookingCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComplaintTarget(null)}
                  aria-label={isHindi ? 'बंद करें' : 'Close complaint modal'}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>

              {compFormError && <ErrorMessage error={compFormError} />}

              <div className="text-xs">
                <label htmlFor="complaint-category" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'शिकायत श्रेणी' : 'Complaint Category'}
                </label>
                <select
                  id="complaint-category"
                  value={complaintCategory}
                  onChange={(e) => setComplaintCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                >
                  {YANTRA_COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {getComplaintCategoryLabel(cat, isHindi)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-xs">
                <label htmlFor="complaint-description" className="block font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'समस्या का विवरण (न्यूनतम 10 अक्षर)' : 'Issue Description (min 10 characters)'}
                </label>
                <textarea
                  id="complaint-description"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={complaintDesc}
                  onChange={(e) => setComplaintDesc(e.target.value)}
                  placeholder={isHindi ? 'कृपया पूरी समस्या लिखें ताकि प्रशासक जांच कर सकें...' : 'Describe what happened clearly so administrators can review...'}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComplaintTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={compSubmitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {compSubmitting
                    ? isHindi ? 'दर्ज हो रही है...' : 'Submitting...'
                    : isHindi ? 'शिकायत दर्ज करें' : 'Submit Complaint'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
