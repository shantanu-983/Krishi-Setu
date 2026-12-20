import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  formatDateTimeIst,
  formatHourWindowIst,
  formatInr,
  getBookingStatusMeta,
  getPricingUnitMeta,
} from '../yantraUtils';

const BOOKING_STATUS_FILTERS = [
  'ALL',
  'PENDING',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
];

/**
 * Strictly READ-ONLY Booking Monitor for Administrators.
 * Exposes search, filters, price snapshot inspection, and status history ONLY.
 * No booking cancellation or state mutation controls are provided here.
 */
export default function YantraAdminBookings({ isHindi }) {
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [serviceDateFilter, setServiceDateFilter] = useState('');
  const [searchCode, setSearchCode] = useState('');
  const [providerFilterId, setProviderFilterId] = useState('');
  const [providerOptions, setProviderOptions] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Read-only detail modal
  const [detailId, setDetailId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    let active = true;
    api.getAdminYantraProviders({ limit: 50, page: 1 }).then((res) => {
      if (!active || !res.ok) return;
      if (Array.isArray(res.data?.providers)) {
        setProviderOptions(res.data.providers);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { page, limit: 15 };
    if (statusFilter !== 'ALL') params.status = statusFilter;
    if (serviceDateFilter) params.serviceDate = serviceDateFilter;
    if (searchCode.trim()) params.q = searchCode.trim();
    if (providerFilterId) params.providerId = providerFilterId;

    const res = await api.getAdminYantraBookings(params);
    if (!res.ok) {
      setError(res.error || (isHindi ? 'बुकिंग रिकॉर्ड लोड नहीं हो सके।' : 'Unable to load platform bookings.'));
      setLoading(false);
      return;
    }

    setBookings(Array.isArray(res.data?.bookings) ? res.data.bookings : []);
    setMeta(res.data?.meta || res.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 });
    setLoading(false);
  }, [page, statusFilter, serviceDateFilter, searchCode, providerFilterId, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadBookings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadBookings]);

  async function openReadOnlyDetails(id) {
    setDetailId(id);
    setDetailData(null);
    setDetailError('');
    setDetailLoading(true);

    const res = await api.getAdminYantraBookingById(id);
    if (!res.ok) {
      setDetailError(res.error || (isHindi ? 'बुकिंग विवरण लोड नहीं हो सका।' : 'Unable to load booking record.'));
      setDetailLoading(false);
      return;
    }
    setDetailData(res.data);
    setDetailLoading(false);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#101B16] border border-slate-300 dark:border-[#34483A] text-[11px] font-extrabold text-slate-700 dark:text-[#B6C5B8]">
            <i className="ri-lock-2-line text-[#075B35] dark:text-[#8BCF63]"></i>
            {isHindi
              ? 'केवल अवलोकन मोड (Read-Only Monitoring — प्रशासकीय बदलाव या रद्दीकरण अक्षम है)'
              : 'Strict Read-Only Monitoring (No Booking Mutations Allowed)'}
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setServiceDateFilter('');
              setSearchCode('');
              setProviderFilterId('');
              setPage(1);
            }}
            className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline"
          >
            {isHindi ? 'फ़िल्टर साफ़ करें' : 'Reset Filters'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'बुकिंग कोड खोजें' : 'Booking Code Search'}
            </label>
            <input
              type="text"
              value={searchCode}
              onChange={(e) => {
                setSearchCode(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. KY-..."
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'प्रदाता फ़िल्टर' : 'Filter by Provider'}
            </label>
            <select
              value={providerFilterId}
              onChange={(e) => {
                setProviderFilterId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            >
              <option value="">{isHindi ? 'सभी प्रदाता' : 'All Providers'}</option>
              {providerOptions.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.ownerOrBusinessName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'सेवा दिनांक (IST)' : 'Service Date (IST)'}
            </label>
            <input
              type="date"
              value={serviceDateFilter}
              onChange={(e) => {
                setServiceDateFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'बुकिंग स्थिति' : 'Booking Status'}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            >
              {BOOKING_STATUS_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st === 'ALL'
                    ? isHindi
                      ? 'सभी स्थितियाँ'
                      : 'All Statuses'
                    : getBookingStatusMeta(st, isHindi).label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <ErrorMessage error={error} />}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'बुकिंग रिकॉर्ड लोड हो रहे हैं...' : 'Loading bookings...'} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="ri-calendar-2-line"
          title={isHindi ? 'कोई बुकिंग नहीं मिली' : 'No Bookings Found'}
          description={
            isHindi
              ? 'चयनित फ़िल्टर के अनुसार कोई बुकिंग रिकॉर्ड उपलब्ध नहीं है।'
              : 'No bookings match your active filters.'
          }
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((bk) => {
            const stMeta = getBookingStatusMeta(bk.status, isHindi);
            const snap = bk.priceSnapshot || {};
            return (
              <div
                key={bk._id}
                className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      {bk.bookingCode}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stMeta.badgeClass}`}>
                      <i className={`${stMeta.icon} mr-1`}></i>
                      {stMeta.label}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {formatInr(snap.totalEstimatedInr || 0)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-[#F3F7F1] font-semibold">
                    {isHindi
                      ? bk.listingId?.titleHi || bk.listingId?.titleEn || '-'
                      : bk.listingId?.titleEn || '-'}{' '}
                    • <span className="text-slate-500 dark:text-[#B6C5B8]">{bk.providerId?.ownerOrBusinessName || '-'}</span>
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                    {isHindi ? 'किसान:' : 'Farmer:'} {bk.farmerUserId?.name || '-'} ({bk.farmerUserId?.phone || '-'}) •{' '}
                    {bk.serviceDate} ({formatHourWindowIst(bk.startHour, bk.endHour, isHindi)})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openReadOnlyDetails(bk._id)}
                  className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f8fbf6] dark:bg-[#101B16] text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63] shrink-0 hover:bg-[#edf8e4] dark:hover:bg-[#1E3025]"
                >
                  <i className="ri-file-list-3-line mr-1.5"></i>
                  {isHindi ? 'विवरण देखें' : 'Inspect Snapshot'}
                </button>
              </div>
            );
          })}

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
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

      {/* Read-Only Booking Detail Modal */}
      {detailId &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] font-mono">
                    {detailData?.bookingCode || (isHindi ? 'बुकिंग विवरण' : 'Booking Dossier')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi
                      ? 'अपरिवर्तनीय मूल्य स्नैपशॉट और स्थिति इतिहास (केवल पठनीय)'
                      : 'Immutable Price Snapshot & Status History (Read-Only)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailId(null)}
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center text-slate-600 dark:text-[#B6C5B8]"
                >
                  <i className="ri-close-line text-lg"></i>
                </button>
              </div>

              {detailError && <ErrorMessage error={detailError} />}

              {detailLoading ? (
                <LoadingSpinner message={isHindi ? 'बुकिंग विवरण लोड हो रहा है...' : 'Loading booking dossier...'} />
              ) : (
                detailData && (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 dark:bg-[#101B16] p-4 border border-slate-200 dark:border-[#34483A]">
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'किसान व खेत स्थान' : 'Farmer & Farm Location'}
                        </span>
                        <p className="mt-1 font-bold text-slate-900 dark:text-[#F3F7F1]">
                          {detailData.farmerUserId?.name} ({detailData.farmerUserId?.phone})
                        </p>
                        <p className="text-slate-600 dark:text-[#B6C5B8]">
                          {[
                            detailData.farmLocation?.village,
                            detailData.farmLocation?.tehsil,
                            detailData.farmLocation?.district,
                            detailData.farmLocation?.state,
                            detailData.farmLocation?.pinCode,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'मशीन, प्रदाता व ऑपरेटर' : 'Machinery, Provider & Operator'}
                        </span>
                        <p className="mt-1 font-bold text-slate-900 dark:text-[#F3F7F1]">
                          {isHindi ? detailData.listingId?.titleHi || detailData.listingId?.titleEn : detailData.listingId?.titleEn}
                        </p>
                        <p className="text-slate-600 dark:text-[#B6C5B8]">
                          {detailData.providerId?.ownerOrBusinessName} ({detailData.providerId?.contactPhone})
                        </p>
                        {detailData.operatorId && (
                          <p className="text-[#075B35] dark:text-[#8BCF63] font-semibold mt-0.5">
                            {isHindi ? 'नियुक्त ऑपरेटर:' : 'Assigned Operator:'} {detailData.operatorId.fullName} (
                            {detailData.operatorId.phone})
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Immutable Price Snapshot */}
                    {detailData.priceSnapshot && (
                      <div className="rounded-2xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f8fbf6] dark:bg-[#101B16] p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-800 dark:text-[#F3F7F1]">
                            {isHindi ? 'मूल्य स्नैपशॉट (Offline Direct)' : 'Immutable Price Snapshot'}
                          </span>
                          <span className="text-base font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                            {formatInr(detailData.priceSnapshot.totalEstimatedInr)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-[#B6C5B8]">
                          <div>
                            {isHindi ? 'इकाई:' : 'Unit:'}{' '}
                            {getPricingUnitMeta(detailData.priceSnapshot.unit, isHindi).unitLabel} ({detailData.priceSnapshot.unitsBilled})
                          </div>
                          <div>
                            {isHindi ? 'मूल किराया:' : 'Base Rental:'} {formatInr(detailData.priceSnapshot.baseRentalInr)}
                          </div>
                          <div>
                            {isHindi ? 'परिवहन शुल्क:' : 'Transport:'} {formatInr(detailData.priceSnapshot.transportChargeInr)}
                          </div>
                          <div>
                            {isHindi ? 'ऑपरेटर शुल्क:' : 'Operator:'} {formatInr(detailData.priceSnapshot.operatorChargeInr)}
                          </div>
                          <div>
                            {isHindi ? 'भुगतान मोड:' : 'Settlement:'} Offline Direct
                          </div>
                          <div>
                            {isHindi ? 'सेवा समय:' : 'Slot:'} {detailData.serviceDate} ({formatHourWindowIst(detailData.startHour, detailData.endHour, isHindi)})
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Status History */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold uppercase tracking-wider text-slate-700 dark:text-[#B6C5B8]">
                        {isHindi ? 'स्थिति परिवर्तन इतिहास' : 'Status History'}
                      </h4>
                      {!Array.isArray(detailData.statusHistory) || detailData.statusHistory.length === 0 ? (
                        <p className="text-slate-500 italic">{isHindi ? 'कोई इतिहास उपलब्ध नहीं' : 'No history entries.'}</p>
                      ) : (
                        <div className="space-y-1.5">
                          {detailData.statusHistory.map((h, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-slate-200 dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                            >
                              <div>
                                <span className="font-bold text-slate-900 dark:text-[#F3F7F1]">
                                  {h.fromStatus ? `${h.fromStatus} -> ` : ''}
                                  {h.toStatus}
                                </span>{' '}
                                <span className="text-slate-500 dark:text-[#B6C5B8]">({h.actorRole})</span>
                                {h.reason && <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">{h.reason}</p>}
                              </div>
                              <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                                {formatDateTimeIst(h.timestamp)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
