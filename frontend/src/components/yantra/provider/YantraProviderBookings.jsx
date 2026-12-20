import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  canProviderFulfillBooking,
  evaluateOperatorEligibilityForBooking,
  formatHourWindowIst,
  formatInr,
  formatIstTimestamp,
  getBookingStatusMeta,
  getPricingUnitMeta,
} from '../yantraUtils';

const STATUS_FILTERS = [
  'ALL',
  'PENDING',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
];

export default function YantraProviderBookings({
  provider,
  isHindi,
  initialStatusFilter = 'ALL',
  onBookingsChanged,
  onGoToOperators,
}) {
  const isVerified = provider?.verificationStatus === 'VERIFIED';
  const isSuspended = provider?.verificationStatus === 'SUSPENDED';

  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Accept + Mandatory Operator Assignment Modal
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [operators, setOperators] = useState([]);
  const [loadingOps, setLoadingOps] = useState(false);
  const [selectedOperatorId, setSelectedOperatorId] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState('');

  // Reject / Cancel / Start / Complete Dialogs
  const [actionModal, setActionModal] = useState(null); // { type: 'reject' | 'cancel' | 'start' | 'complete', booking }
  const [actionNote, setActionNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState('');

  // Booking Details Modal
  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = {
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      page,
      limit: 10,
    };
    const res = await api.getYantraProviderBookings(params);
    if (res.ok && res.data) {
      setBookings(Array.isArray(res.data.bookings) ? res.data.bookings : []);
      if (res.data.meta) setMeta(res.data.meta);
    } else {
      setError(res.error || (isHindi ? 'बुकिंग अनुरोध लोड नहीं हो सके।' : 'Unable to load incoming bookings.'));
    }
    setLoading(false);
  }, [statusFilter, page, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadBookings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadBookings]);

  useEffect(() => {
    if (!acceptTarget && !actionModal && !detailBooking && !loadingDetail) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAcceptTarget(null);
        setActionModal(null);
        setDetailBooking(null);
        setLoadingDetail(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [acceptTarget, actionModal, detailBooking, loadingDetail]);

  async function openAcceptModal(booking) {
    setAcceptTarget(booking);
    setSelectedOperatorId('');
    setAcceptError('');
    setLoadingOps(true);
    const res = await api.getYantraOperators();
    setLoadingOps(false);
    if (res.ok && res.data) {
      const list = Array.isArray(res.data.operators) ? res.data.operators : [];
      setOperators(list);
      const firstEligible = list.find(
        (op) =>
          evaluateOperatorEligibilityForBooking(
            op,
            booking.serviceDate,
            booking.listingId?.catalogueItemId,
            isHindi
          ).eligible
      );
      if (firstEligible) {
        setSelectedOperatorId(firstEligible._id);
      }
    } else {
      setOperators([]);
      setAcceptError(res.error || (isHindi ? 'ऑपरेटर सूची लोड नहीं हो सकी।' : 'Unable to fetch operators.'));
    }
  }

  async function handleConfirmAccept(e) {
    e.preventDefault();
    if (!acceptTarget || !selectedOperatorId || accepting || !isVerified) return;
    setAcceptError('');
    setAccepting(true);
    const res = await api.acceptYantraProviderBooking(acceptTarget._id, selectedOperatorId);
    setAccepting(false);

    if (res.ok && res.data) {
      setAcceptTarget(null);
      await loadBookings();
      onBookingsChanged?.();
    } else {
      setAcceptError(res.error || (isHindi ? 'बुकिंग स्वीकार नहीं हो सकी।' : 'Could not accept booking.'));
      // Refresh background state cleanly on 409 conflict / expiry
      if (res.status === 409) {
        loadBookings();
        api.getYantraOperators().then((opRes) => {
          if (opRes.ok && Array.isArray(opRes.data?.operators)) {
            setOperators(opRes.data.operators);
          }
        });
      }
    }
  }

  function openLifecycleModal(type, booking) {
    setActionModal({ type, booking });
    setActionNote('');
    setActionError('');
  }

  async function handleConfirmLifecycleAction(e) {
    e.preventDefault();
    if (!actionModal || submittingAction) return;
    const { type, booking } = actionModal;
    setActionError('');

    if (type === 'reject' && actionNote.trim().length < 3) {
      setActionError(
        isHindi ? 'कृपया कम से कम 3 अक्षरों का अस्वीकृति कारण लिखें।' : 'Rejection reason must be at least 3 characters.'
      );
      return;
    }
    if (type === 'cancel' && booking.status === 'ACCEPTED' && !actionNote.trim()) {
      setActionError(
        isHindi
          ? 'स्वीकृत बुकिंग रद्द करने के लिए कारण लिखना अनिवार्य है।'
          : 'A cancellation reason is required to cancel an accepted booking.'
      );
      return;
    }

    setSubmittingAction(true);
    let res;
    if (type === 'reject') {
      res = await api.rejectYantraProviderBooking(booking._id, actionNote.trim());
    } else if (type === 'start') {
      res = await api.startYantraProviderBooking(booking._id);
    } else if (type === 'complete') {
      res = await api.completeYantraProviderBooking(booking._id, actionNote.trim());
    } else if (type === 'cancel') {
      res = await api.cancelYantraBooking(booking._id, {
        ...(actionNote.trim() ? { reason: actionNote.trim() } : {}),
      });
    }
    setSubmittingAction(false);

    if (res?.ok) {
      setActionModal(null);
      await loadBookings();
      onBookingsChanged?.();
    } else {
      setActionError(res?.error || (isHindi ? 'कार्रवाई विफल रही।' : 'Booking action failed.'));
      if (res?.status === 409) {
        loadBookings();
      }
    }
  }

  async function handleOpenDetails(bookingId) {
    setDetailBooking(null);
    setDetailError('');
    setLoadingDetail(true);
    const res = await api.getYantraBookingById(bookingId);
    setLoadingDetail(false);
    if (res.ok && res.data) {
      setDetailBooking(res.data);
    } else {
      setDetailError(res.error || (isHindi ? 'विवरण लोड नहीं हो सका।' : 'Unable to load booking details.'));
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
              <i className="ri-inbox-archive-line text-[#075B35] dark:text-[#8BCF63]"></i>
              {isHindi ? 'किसान बुकिंग अनुरोध व संचालन' : 'Incoming Farmer Bookings & Lifecycle'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#B6C5B8] mt-0.5">
              {isHindi
                ? 'प्रत्येक स्वीकार की गई बुकिंग में ऑपरेटर नियुक्ति अनिवार्य है। मूल्य हमेशा सुरक्षित स्नैपशॉट के अनुसार रहता है।'
                : 'Operator assignment is mandatory to accept a request. Historical pricing uses immutable snapshots (Offline Direct Settlement).'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadBookings}
            className="px-3.5 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63]"
          >
            <i className="ri-refresh-line mr-1"></i>
            {isHindi ? 'ताज़ा करें' : 'Refresh'}
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            const label = st === 'ALL' ? (isHindi ? 'सभी' : 'All') : getBookingStatusMeta(st, isHindi).label;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                  active
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                    : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <ErrorMessage error={error} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}

      {loading ? (
        <LoadingSpinner label={isHindi ? 'बुकिंग लोड हो रही हैं...' : 'Loading bookings...'} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title={isHindi ? 'इस श्रेणी में कोई बुकिंग नहीं' : 'No Bookings Found'}
          description={
            isHindi
              ? 'फिलहाल कोई किसान बुकिंग अनुरोध उपलब्ध नहीं है।'
              : 'There are currently no farmer booking requests in this status.'
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const stMeta = getBookingStatusMeta(booking.status, isHindi);
            const snap = booking.priceSnapshot || {};
            const unitMeta = getPricingUnitMeta(snap.unit, isHindi);
            const farmer = booking.farmerUserId || {};
            const listing = booking.listingId || {};
            const operator = booking.operatorId || null;

            return (
              <article
                key={booking._id}
                className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                        {booking.bookingCode}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${stMeta.badgeClass}`}
                      >
                        <i className={stMeta.icon}></i>
                        {stMeta.label}
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] mt-1">
                      {isHindi && listing.titleHi ? listing.titleHi : listing.titleEn}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                      <strong>{isHindi ? 'किसान:' : 'Farmer:'}</strong> {farmer.name || '—'}{' '}
                      {farmer.phone ? `(📞 ${farmer.phone})` : ''} • {booking.serviceDate} •{' '}
                      {formatHourWindowIst(booking.startHour, booking.endHour)}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-lg font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      {formatInr(snap.totalEstimatedInr)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                      {booking.requestedUnits} {unitMeta.shortUnit} •{' '}
                      {isHindi ? 'सीधा भुगतान' : 'Offline Direct'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A]">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'खेत का स्थान' : 'Farm Location'}
                    </span>
                    <div>
                      {[
                        booking.farmLocation?.village,
                        booking.farmLocation?.tehsil,
                        booking.farmLocation?.district,
                        booking.farmLocation?.state,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                    <div className="text-slate-500">PIN: {booking.farmLocation?.pinCode}</div>
                    {booking.farmLocation?.landmark && (
                      <div className="text-slate-500 italic">{booking.farmLocation.landmark}</div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A]">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'नियुक्त ऑपरेटर' : 'Assigned Operator'}
                    </span>
                    {operator ? (
                      <>
                        <div className="font-semibold">{operator.fullName}</div>
                        <div className="text-slate-600 dark:text-[#B6C5B8]">
                          📞 {operator.phone} • {operator.experienceYears ?? 0}{' '}
                          {isHindi ? 'वर्ष' : 'yrs'}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500">
                        {isHindi ? 'अभी नियुक्त नहीं' : 'Not assigned yet'}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] p-3 border border-[#d9ead3] dark:border-[#34483A]">
                    <span className="font-bold text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'सुरक्षित मूल्य स्नैपशॉट' : 'Price Breakdown'}
                    </span>
                    <div className="flex justify-between">
                      <span>{isHindi ? 'मूल किराया' : 'Base'}</span>
                      <span>{formatInr(snap.baseRentalInr)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                      <span>{isHindi ? 'परिवहन + ऑपरेटर + अन्य' : 'Transport + Op + Other'}</span>
                      <span>
                        {formatInr(
                          (snap.transportChargeInr || 0) +
                            (snap.operatorChargeInr || 0) +
                            (snap.otherChargeInr || 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#edf8e4] dark:border-[#34483A]">
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(booking._id)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63]"
                  >
                    <i className="ri-file-text-line mr-1"></i>
                    {isHindi ? 'विवरण देखें' : 'View Details'}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status === 'PENDING' && (
                      <>
                        {isVerified && (
                          <button
                            type="button"
                            onClick={() => openAcceptModal(booking)}
                            className="px-4 py-1.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs font-extrabold"
                          >
                            <i className="ri-user-follow-line mr-1"></i>
                            {isHindi ? 'ऑपरेटर चुनें व स्वीकार करें' : 'Assign Operator & Accept'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openLifecycleModal('reject', booking)}
                          className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold"
                        >
                          {isHindi ? 'अस्वीकार करें' : 'Reject'}
                        </button>
                      </>
                    )}

                    {booking.status === 'ACCEPTED' && (() => {
                      const canStart = canProviderFulfillBooking(provider, booking, 'start');
                      const canComplete = canProviderFulfillBooking(provider, booking, 'complete');
                      const canCancelAccepted = isVerified || canComplete;
                      return (
                        <>
                          {canStart && (
                            <button
                              type="button"
                              onClick={() => openLifecycleModal('start', booking)}
                              className="px-4 py-1.5 rounded-xl bg-[#0D5C8A] hover:opacity-90 text-white text-xs font-extrabold"
                            >
                              {isHindi ? 'सेवा शुरू करें' : 'Start Service'}
                            </button>
                          )}
                          {canComplete && (
                            <button
                              type="button"
                              onClick={() => openLifecycleModal('complete', booking)}
                              className="px-4 py-1.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs font-extrabold"
                            >
                              {isHindi ? 'सेवा पूर्ण करें' : 'Complete Service'}
                            </button>
                          )}
                          {canCancelAccepted && (
                            <button
                              type="button"
                              onClick={() => openLifecycleModal('cancel', booking)}
                              className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold"
                            >
                              {isHindi ? 'रद्द करें' : 'Cancel'}
                            </button>
                          )}
                          {isSuspended && !canComplete && (
                            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                              {isHindi
                                ? 'निलंबन के बाद की बुकिंग: संचालन प्रतिबंधित'
                                : 'Post-suspension booking: start/complete disabled'}
                            </span>
                          )}
                        </>
                      );
                    })()}

                    {booking.status === 'IN_PROGRESS' && (() => {
                      const canComplete = canProviderFulfillBooking(provider, booking, 'complete');
                      return canComplete ? (
                        <button
                          type="button"
                          onClick={() => openLifecycleModal('complete', booking)}
                          className="px-4 py-1.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs font-extrabold"
                        >
                          {isHindi ? 'सेवा पूर्ण करें' : 'Complete Service'}
                        </button>
                      ) : isSuspended ? (
                        <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          {isHindi
                            ? 'निलंबन के बाद की बुकिंग: संचालन प्रतिबंधित'
                            : 'Post-suspension booking: complete disabled'}
                        </span>
                      ) : null;
                    })()}
                  </div>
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

      {/* Mandatory Operator Assignment & Atomic Acceptance Modal */}
      {acceptTarget &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-accept-booking-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setAcceptTarget(null);
              }}
            >
              <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3] dark:bg-[#17251D] border-b border-[#d9ead3] dark:border-[#34483A]">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#075B35] dark:text-[#8BCF63] block">
                      {acceptTarget.bookingCode}
                    </span>
                    <h4 id="yantra-accept-booking-title" className="text-base font-extrabold">
                      {isHindi ? 'ऑपरेटर चुनें और बुकिंग स्वीकार करें' : 'Assign Operator & Accept Booking'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAcceptTarget(null)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <form onSubmit={handleConfirmAccept} className="p-5 space-y-4 text-xs">
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#17251D] p-3 border border-[#d9ead3] dark:border-[#34483A]">
                    <div>
                      <strong>{acceptTarget.listingId?.titleEn}</strong> • {acceptTarget.serviceDate} •{' '}
                      {formatHourWindowIst(acceptTarget.startHour, acceptTarget.endHour)}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {isHindi
                        ? 'अंतिम समय-टकराव जांच और लॉक बैकएंड द्वारा सुरक्षित रूप से किए जाते हैं।'
                        : 'Final concurrency lock & conflict checks are enforced atomically by the backend.'}
                    </div>
                  </div>

                  {loadingOps ? (
                    <LoadingSpinner label={isHindi ? 'ऑपरेटर जांच हो रही है...' : 'Checking operators...'} />
                  ) : operators.length === 0 ? (
                    <div className="space-y-3">
                      <p className="text-rose-700 dark:text-rose-300 font-bold">
                        {isHindi
                          ? 'आपके पास कोई ऑपरेटर पंजीकृत नहीं है। पहले ऑपरेटर जोड़ें।'
                          : 'You have no operators registered yet. Add an eligible operator first.'}
                      </p>
                      {onGoToOperators && (
                        <button
                          type="button"
                          onClick={() => {
                            setAcceptTarget(null);
                            onGoToOperators();
                          }}
                          className="px-4 py-2 rounded-xl bg-[#075B35] text-white font-bold"
                        >
                          {isHindi ? 'ऑपरेटर प्रबंधन खोलें' : 'Go to Operators'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {operators.map((op) => {
                        const elig = evaluateOperatorEligibilityForBooking(
                          op,
                          acceptTarget.serviceDate,
                          acceptTarget.listingId?.catalogueItemId,
                          isHindi
                        );
                        const selected = selectedOperatorId === op._id;
                        return (
                          <label
                            key={op._id}
                            className={`block rounded-2xl border p-3 cursor-pointer transition ${
                              !elig.eligible
                                ? 'opacity-55 border-slate-200 dark:border-[#34483A] bg-slate-50 dark:bg-[#17251D]'
                                : selected
                                  ? 'border-[#075B35] bg-[#edf8e4] dark:bg-[#1E3025]'
                                  : 'border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                <input
                                  type="radio"
                                  name="acceptOperator"
                                  disabled={!elig.eligible}
                                  checked={selected}
                                  onChange={() => setSelectedOperatorId(op._id)}
                                  className="mt-0.5 accent-[#075B35]"
                                />
                                <div>
                                  <div className="font-extrabold">{op.fullName}</div>
                                  <div className="text-slate-500">
                                    📞 {op.phone} • {op.experienceYears ?? 0}{' '}
                                    {isHindi ? 'वर्ष अनुभव' : 'yrs exp.'}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  elig.eligible
                                    ? 'bg-[#edf8e4] text-[#075B35] dark:bg-[#1E3025] dark:text-[#8BCF63]'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                }`}
                              >
                                {elig.eligible ? (isHindi ? 'उपयुक्त' : 'Eligible') : elig.reason}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {acceptError && <ErrorMessage error={acceptError} title={isHindi ? 'स्वीकृति त्रुटि' : 'Booking Conflict / Error'} />}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setAcceptTarget(null)}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] font-bold"
                    >
                      {isHindi ? 'रद्द करें' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={accepting || !selectedOperatorId}
                      className="px-5 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white font-extrabold"
                    >
                      {accepting
                        ? isHindi ? 'स्वीकार हो रहा...' : 'Accepting...'
                        : isHindi ? 'पुष्टि व स्वीकार करें' : 'Confirm & Accept'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}

      {/* Reject / Start / Complete / Cancel Lifecycle Confirmation Modal */}
      {actionModal &&
        (() => {
          const { type, booking } = actionModal;
          const titleMap = {
            reject: isHindi ? 'बुकिंग अस्वीकार करें' : 'Reject Booking Request',
            start: isHindi ? 'सेवा शुरू करने की पुष्टि' : 'Start Machinery Service',
            complete: isHindi ? 'सेवा पूर्ण करने की पुष्टि' : 'Mark Service Completed',
            cancel: isHindi ? 'बुकिंग रद्द करें' : 'Cancel Booking',
          };
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-lifecycle-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setActionModal(null);
              }}
            >
              <div className="w-full max-w-md rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] p-5 space-y-4 shadow-2xl text-xs">
                <h4 id="yantra-lifecycle-modal-title" className="text-base font-extrabold">
                  {titleMap[type]} ({booking.bookingCode})
                </h4>
                <form onSubmit={handleConfirmLifecycleAction} className="space-y-3">
                  {(type === 'reject' || type === 'cancel' || type === 'complete') && (
                    <div>
                      <label className="block font-bold mb-1">
                        {type === 'reject'
                          ? isHindi ? 'अस्वीकृति कारण (अनिवार्य) *' : 'Rejection Reason (Required) *'
                          : type === 'cancel'
                            ? booking.status === 'ACCEPTED'
                              ? isHindi ? 'रद्द करने का कारण (अनिवार्य) *' : 'Cancellation Reason (Required) *'
                              : isHindi ? 'कारण (वैकल्पिक)' : 'Reason (Optional)'
                            : isHindi ? 'समापन टिप्पणी (वैकल्पिक)' : 'Completion Note (Optional)'}
                      </label>
                      <textarea
                        rows={3}
                        required={type === 'reject' || (type === 'cancel' && booking.status === 'ACCEPTED')}
                        maxLength={400}
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                  )}

                  {type === 'start' && (
                    <p className="text-slate-600 dark:text-[#B6C5B8]">
                      {isHindi
                        ? `क्या आप बुकिंग ${booking.bookingCode} की मशीन सेवा शुरू (IN_PROGRESS) करना चाहते हैं?`
                        : `Confirm starting service for ${booking.bookingCode}? Status will transition to IN_PROGRESS.`}
                    </p>
                  )}

                  {actionError && <ErrorMessage error={actionError} title={isHindi ? 'त्रुटि / सूचना' : 'Action Notice'} />}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActionModal(null)}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] font-bold"
                    >
                      {isHindi ? 'वापस जाएं' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingAction}
                      className={`px-4 py-2 rounded-xl text-white font-extrabold ${
                        type === 'reject' || type === 'cancel' ? 'bg-rose-600' : 'bg-[#075B35]'
                      }`}
                    >
                      {submittingAction
                        ? isHindi ? 'प्रक्रिया जारी...' : 'Processing...'
                        : isHindi ? 'पुष्टि करें' : 'Confirm'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}

      {/* Booking Details Modal (`GET /yantra/bookings/:id`) */}
      {(loadingDetail || detailError || detailBooking) &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-provider-booking-detail-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setDetailBooking(null);
                  setDetailError('');
                  setLoadingDetail(false);
                }
              }}
            >
              <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3] dark:bg-[#17251D] border-b border-[#d9ead3] dark:border-[#34483A]">
                  <h4 id="yantra-provider-booking-detail-title" className="text-base font-extrabold">
                    {detailBooking?.bookingCode || (isHindi ? 'बुकिंग विवरण' : 'Booking Details')}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailBooking(null);
                      setDetailError('');
                      setLoadingDetail(false);
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  {loadingDetail ? (
                    <LoadingSpinner label={isHindi ? 'विवरण लोड हो रहा है...' : 'Loading details...'} />
                  ) : detailError ? (
                    <ErrorMessage error={detailError} title={isHindi ? 'विवरण त्रुटि' : 'Details Error'} />
                  ) : detailBooking ? (
                    <>
                      <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-1">
                        <div className="font-extrabold text-sm">{detailBooking.listingId?.titleEn}</div>
                        <div>
                          {detailBooking.serviceDate} •{' '}
                          {formatHourWindowIst(detailBooking.startHour, detailBooking.endHour)}
                        </div>
                        {detailBooking.farmerNotes && (
                          <div className="italic text-slate-600 dark:text-[#B6C5B8]">
                            {isHindi ? 'किसान नोट्स:' : 'Farmer Notes:'} {detailBooking.farmerNotes}
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-1.5">
                        <div className="flex justify-between font-bold text-[#075B35] dark:text-[#8BCF63]">
                          <span>{isHindi ? 'सुरक्षित मूल्य स्नैपशॉट' : 'Immutable Price Snapshot'}</span>
                          <span>{detailBooking.priceSnapshot?.settlementMode}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{isHindi ? 'कुल अनुमानित राशि' : 'Total Estimated (INR)'}</span>
                          <strong>{formatInr(detailBooking.priceSnapshot?.totalEstimatedInr)}</strong>
                        </div>
                      </div>

                      {Array.isArray(detailBooking.statusHistory) && detailBooking.statusHistory.length > 0 && (
                        <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-2">
                          <span className="font-bold block">{isHindi ? 'स्थिति इतिहास' : 'Status History'}</span>
                          {detailBooking.statusHistory.map((h, i) => (
                            <div key={i} className="flex justify-between gap-2 border-b last:border-0 pb-1">
                              <span>
                                <strong>{h.toStatus}</strong> ({h.actorRole}) {h.reason ? `• ${h.reason}` : ''}
                              </span>
                              <span className="text-slate-400">{formatIstTimestamp(h.timestamp, isHindi)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}
    </div>
  );
}
