import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  formatInr,
  getListingApprovalMeta,
  getPricingUnitMeta,
  getProviderVerificationMeta,
  resolveYantraImageUrl,
} from '../yantraUtils';

const LISTING_APPROVAL_FILTERS = ['ALL', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED'];

export default function YantraAdminListings({ isHindi, onOverviewDirty }) {
  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, totalPages: 0 });
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { page, limit: 15 };
    if (approvalFilter !== 'ALL') params.approvalStatus = approvalFilter;
    if (searchQ.trim()) params.q = searchQ.trim();

    const res = await api.getAdminYantraListings(params);
    if (!res.ok) {
      setError(res.error || (isHindi ? 'मशीन सूचियाँ लोड नहीं हो सकीं।' : 'Unable to fetch machinery listings.'));
      setLoading(false);
      return;
    }

    setListings(Array.isArray(res.data?.listings) ? res.data.listings : []);
    setMeta(res.data?.meta || res.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 });
    setLoading(false);
  }, [page, approvalFilter, searchQ, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadListings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadListings]);

  async function openDetail(id) {
    setSelectedId(id);
    setDetail(null);
    setDetailError('');
    setReason('');
    setFeedback({ type: '', text: '' });
    setDetailLoading(true);

    const res = await api.getAdminYantraListingById(id);
    if (!res.ok) {
      setDetailError(res.error || (isHindi ? 'सूची विवरण लोड नहीं हो सका।' : 'Unable to load listing details.'));
      setDetailLoading(false);
      return;
    }
    setDetail(res.data);
    setDetailLoading(false);
  }

  async function handleDecision(approvalStatus) {
    if (!selectedId) return;
    const trimmed = reason.trim();
    if ((approvalStatus === 'REJECTED' || approvalStatus === 'SUSPENDED') && trimmed.length < 3) {
      setFeedback({
        type: 'error',
        text: isHindi
          ? 'अस्वीकृत या निलंबित करने के लिए कम से कम 3 अक्षरों का कारण लिखें।'
          : 'Please provide a reason (min 3 characters) to reject or suspend a listing.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', text: '' });

    const res = await api.approveAdminYantraListing(selectedId, {
      approvalStatus,
      ...(trimmed ? { reason: trimmed } : {}),
    });

    setSubmitting(false);
    if (!res.ok) {
      setFeedback({
        type: 'error',
        text:
          res.code === 'INELIGIBLE_PROVIDER'
            ? isHindi
              ? `प्रदाता सत्यापित (VERIFIED) नहीं है — पहले प्रदाता का सत्यापन करें। (${res.error})`
              : `Provider is not VERIFIED — verify provider before approving listings. (${res.error})`
            : res.error || (isHindi ? 'स्थिति अपडेट विफल।' : 'Failed to update listing approval status.'),
      });
      return;
    }

    setFeedback({
      type: 'success',
      text:
        approvalStatus === 'APPROVED'
          ? isHindi
            ? 'मशीन सूची स्वीकृत हो गई।'
            : 'Machinery listing approved for farmer discovery.'
          : approvalStatus === 'REJECTED'
          ? isHindi
            ? 'मशीन सूची अस्वीकृत दर्ज की गई।'
            : 'Machinery listing rejected.'
          : isHindi
          ? 'मशीन सूची निलंबित कर दी गई।'
          : 'Machinery listing suspended.',
    });
    setReason('');

    const refreshed = await api.getAdminYantraListingById(selectedId);
    if (refreshed.ok) {
      setDetail(refreshed.data);
    }
    await loadListings();
    onOverviewDirty?.();
  }

  const providerStatus = detail?.providerId?.verificationStatus;
  const providerIsVerified = providerStatus === 'VERIFIED';

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {LISTING_APPROVAL_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setApprovalFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  approvalFilter === st
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                    : 'bg-slate-50 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
                }`}
              >
                {st === 'ALL'
                  ? isHindi
                    ? 'सभी मशीनें'
                    : 'All Listings'
                  : getListingApprovalMeta(st, isHindi).label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={searchQ}
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
              placeholder={isHindi ? 'शीर्षक, ब्रांड या जिला खोजें...' : 'Search title, brand, district...'}
              className="w-full md:w-64 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
            <button
              type="button"
              onClick={loadListings}
              className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63]"
            >
              <i className="ri-refresh-line"></i>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
          {isHindi
            ? 'सुरक्षा नियम: केवल सत्यापित (VERIFIED) प्रदाता की मशीन सूची ही स्वीकृत (APPROVED) की जा सकती है।'
            : 'Eligibility guard: Only listings owned by a currently VERIFIED provider can be approved.'}
        </p>
      </div>

      {error && <ErrorMessage error={error} />}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'मशीन सूचियाँ लोड हो रही हैं...' : 'Loading machinery listings...'} />
      ) : listings.length === 0 ? (
        <EmptyState
          icon="ri-truck-line"
          title={isHindi ? 'कोई मशीन सूची नहीं मिली' : 'No Machinery Listings Found'}
          description={
            isHindi
              ? 'चयनित फ़िल्टर में कोई मशीन सूची उपलब्ध नहीं है।'
              : 'No machinery listings match your current filter.'
          }
        />
      ) : (
        <div className="space-y-3">
          {listings.map((item) => {
            const aMeta = getListingApprovalMeta(item.approvalStatus, isHindi);
            const pStatus = item.providerId?.verificationStatus;
            const pMeta = getProviderVerificationMeta(pStatus, isHindi);
            return (
              <div
                key={item._id}
                className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900 dark:text-[#F3F7F1] truncate">
                      {isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${aMeta.badgeClass}`}>
                      {aMeta.label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${pMeta.badgeClass}`}>
                      {isHindi ? 'प्रदाता:' : 'Provider:'} {pMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                    {item.providerId?.ownerOrBusinessName || '-'} • {item.brand} {item.modelName} •{' '}
                    {[item.serviceLocation?.district, item.serviceLocation?.state].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-[11px] font-semibold text-[#075B35] dark:text-[#8BCF63]">
                    {item.pricing?.rateInr !== undefined
                      ? `${formatInr(item.pricing.rateInr)} / ${
                          getPricingUnitMeta(item.pricing.unit, isHindi).shortUnit
                        }`
                      : '-'}
                    {item.pricing?.minBookingUnits > 1
                      ? ` • ${isHindi ? 'न्यूनतम' : 'Min'}: ${item.pricing.minBookingUnits}`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openDetail(item._id)}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold shrink-0 hover:opacity-95 transition"
                >
                  <i className="ri-eye-line mr-1.5"></i>
                  {isHindi ? 'समीक्षा करें' : 'Inspect & Moderate'}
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

      {selectedId &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {detail ? (isHindi ? detail.titleHi || detail.titleEn : detail.titleEn) : isHindi ? 'मशीन सूची विवरण' : 'Listing Inspection'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                    {detail?.brand} {detail?.modelName}{' '}
                    {detail?.manufacturingYear ? `(${detail.manufacturingYear})` : ''}
                    {detail?.condition ? ` • ${detail.condition}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center text-slate-600 dark:text-[#B6C5B8]"
                >
                  <i className="ri-close-line text-lg"></i>
                </button>
              </div>

              {detailError && <ErrorMessage error={detailError} />}

              {detailLoading ? (
                <LoadingSpinner message={isHindi ? 'विवरण लोड हो रहा है...' : 'Loading listing details...'} />
              ) : (
                detail && (
                  <div className="space-y-4">
                    {/* Provider Verification Eligibility Alert */}
                    {!providerIsVerified && (
                      <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                        <i className="ri-error-warning-line text-base shrink-0 mt-0.5"></i>
                        <div>
                          <p className="font-extrabold">
                            {isHindi
                              ? 'प्रदाता अभी सत्यापित (VERIFIED) नहीं है — सूची स्वीकृत नहीं की जा सकती।'
                              : 'Owner provider is not VERIFIED — Listing approval is blocked (HTTP 409 INELIGIBLE_PROVIDER).'}
                          </p>
                          <p className="mt-0.5">
                            {isHindi
                              ? `वर्तमान प्रदाता स्थिति: ${getProviderVerificationMeta(providerStatus, true).label}। कृपया पहले प्रदाता सत्यापन टैब से जांचें।`
                              : `Current provider status: ${providerStatus}. Verify the provider first before approving this listing.`}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Images */}
                    {Array.isArray(detail.images) && detail.images.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {detail.images.map((img, idx) => (
                          <img
                            key={img.fileKey || idx}
                            src={resolveYantraImageUrl(img.url, api.baseUrl)}
                            alt={img.caption || detail.titleEn}
                            className="w-full h-24 object-cover rounded-xl border border-slate-200 dark:border-[#34483A]"
                          />
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 dark:bg-[#101B16] p-4 border border-slate-200 dark:border-[#34483A] text-xs">
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'प्रदाता व स्थान' : 'Provider & Service Area'}
                        </span>
                        <p className="mt-1 font-bold text-slate-900 dark:text-[#F3F7F1]">
                          {detail.providerId?.ownerOrBusinessName}
                        </p>
                        <p className="text-slate-600 dark:text-[#B6C5B8]">
                          {[
                            detail.serviceLocation?.village,
                            detail.serviceLocation?.tehsil,
                            detail.serviceLocation?.district,
                            detail.serviceLocation?.state,
                            detail.serviceLocation?.pinCode,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'निर्धारित दरें व ऑपरेटर' : 'Pricing & Assigned Operators'}
                        </span>
                        <p className="mt-1 font-semibold text-[#075B35] dark:text-[#8BCF63]">
                          {detail.pricing?.rateInr !== undefined
                            ? `${formatInr(detail.pricing.rateInr)} / ${
                                getPricingUnitMeta(detail.pricing.unit, isHindi).unitLabel
                              }`
                            : '-'}
                          {detail.pricing?.transportChargeInr
                            ? ` • +${formatInr(detail.pricing.transportChargeInr)} ${isHindi ? 'परिवहन' : 'Transport'}`
                            : ''}
                          {detail.pricing?.operatorChargeInr
                            ? ` • +${formatInr(detail.pricing.operatorChargeInr)} ${isHindi ? 'ऑपरेटर' : 'Operator'}`
                            : ''}
                        </p>
                        <p className="text-slate-600 dark:text-[#B6C5B8] mt-1">
                          {isHindi ? 'संबद्ध ऑपरेटर:' : 'Operators:'}{' '}
                          {Array.isArray(detail.assignedOperatorIds) && detail.assignedOperatorIds.length > 0
                            ? detail.assignedOperatorIds.map((op) => op.fullName).join(', ')
                            : isHindi
                            ? 'कोई नहीं'
                            : 'None assigned'}
                        </p>
                      </div>
                    </div>

                    {/* Action Area */}
                    <div className="rounded-2xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f8fbf6] dark:bg-[#101B16] p-4 space-y-3">
                      {feedback.text && (
                        <div
                          className={`rounded-xl p-2.5 text-xs font-semibold ${
                            feedback.type === 'error'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                              : 'bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border border-[#cde7bd] dark:border-[#34483A]'
                          }`}
                        >
                          {feedback.text}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                          {isHindi
                            ? 'निर्णय टिप्पणी / कारण (अस्वीकार व निलंबन हेतु अनिवार्य)'
                            : 'Decision Note / Reason (required to Reject or Suspend)'}
                        </label>
                        <textarea
                          rows={2}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {detail.approvalStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            disabled={submitting || !providerIsVerified}
                            onClick={() => handleDecision('APPROVED')}
                            className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <i className="ri-check-double-line mr-1"></i>
                            {isHindi ? 'मशीन सूची स्वीकृत करें' : 'Approve Listing'}
                          </button>
                        )}
                        {detail.approvalStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleDecision('REJECTED')}
                            className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold disabled:opacity-60"
                          >
                            <i className="ri-close-circle-line mr-1"></i>
                            {isHindi ? 'अस्वीकृत करें' : 'Reject Listing'}
                          </button>
                        )}
                        {detail.approvalStatus !== 'SUSPENDED' && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleDecision('SUSPENDED')}
                            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold disabled:opacity-60"
                          >
                            <i className="ri-pause-circle-line mr-1"></i>
                            {isHindi ? 'निलंबित करें' : 'Suspend Listing'}
                          </button>
                        )}
                      </div>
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
