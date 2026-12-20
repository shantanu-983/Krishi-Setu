import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  formatDateTimeIst,
  getKycDocTypeLabel,
  getProviderVerificationMeta,
} from '../yantraUtils';

const VERIFICATION_FILTER_OPTIONS = ['ALL', 'PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'];

export default function YantraAdminProviders({ isHindi, onOverviewDirty }) {
  const [providers, setProviders] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Detail & Moderation Modal
  const [selectedId, setSelectedId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionFeedback, setActionFeedback] = useState({ type: '', text: '' });

  // Authorized Private KYC Blob Preview
  const [kycPreview, setKycPreview] = useState(null); // { url, mimeType, title }
  const [loadingDocId, setLoadingDocId] = useState('');
  const activeBlobUrlRef = useRef('');

  const revokeActiveBlob = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = '';
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeActiveBlob();
    };
  }, [revokeActiveBlob]);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { page, limit: 15 };
    if (statusFilter !== 'ALL') params.verificationStatus = statusFilter;
    if (searchQ.trim()) params.q = searchQ.trim();

    const res = await api.getAdminYantraProviders(params);
    if (!res.ok) {
      setError(res.error || (isHindi ? 'प्रदाता सूची लोड नहीं हो सकी।' : 'Failed to load provider applications.'));
      setLoading(false);
      return;
    }

    setProviders(Array.isArray(res.data?.providers) ? res.data.providers : []);
    setMeta(res.data?.meta || res.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 });
    setLoading(false);
  }, [page, statusFilter, searchQ, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadProviders();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProviders]);

  async function openProviderDetails(id) {
    setSelectedId(id);
    setDetailData(null);
    setDetailError('');
    setActionReason('');
    setActionFeedback({ type: '', text: '' });
    revokeActiveBlob();
    setKycPreview(null);
    setDetailLoading(true);

    const res = await api.getAdminYantraProviderById(id);
    if (!res.ok) {
      setDetailError(res.error || (isHindi ? 'प्रदाता विवरण नहीं मिला।' : 'Unable to fetch provider details.'));
      setDetailLoading(false);
      return;
    }
    setDetailData(res.data);
    setDetailLoading(false);
  }

  function closeModal() {
    revokeActiveBlob();
    setKycPreview(null);
    setSelectedId(null);
    setDetailData(null);
    setActionReason('');
    setActionFeedback({ type: '', text: '' });
  }

  async function handleViewPrivateKyc(doc) {
    if (!selectedId || !doc?.docId) return;
    setLoadingDocId(doc.docId);
    setActionFeedback({ type: '', text: '' });
    revokeActiveBlob();
    setKycPreview(null);

    const res = await api.fetchAdminYantraKycDocumentBlob(selectedId, doc.docId);
    setLoadingDocId('');
    if (!res.ok) {
      setActionFeedback({
        type: 'error',
        text: res.error || (isHindi ? 'KYC दस्तावेज़ लोड नहीं हो सका।' : 'Unable to load private KYC document.'),
      });
      return;
    }

    const objectUrl = URL.createObjectURL(res.data.blob);
    activeBlobUrlRef.current = objectUrl;
    setKycPreview({
      url: objectUrl,
      mimeType: res.data.mimeType,
      title: `${getKycDocTypeLabel(doc.docType, isHindi)}${doc.originalName ? ` — ${doc.originalName}` : ''}`,
    });
  }

  async function handleVerificationTransition(nextStatus) {
    if (!selectedId) return;
    const trimmed = actionReason.trim();
    if ((nextStatus === 'REJECTED' || nextStatus === 'SUSPENDED') && trimmed.length < 3) {
      setActionFeedback({
        type: 'error',
        text: isHindi
          ? 'अस्वीकार या निलंबित करने के लिए कारण लिखना अनिवार्य है।'
          : 'Please enter a clear reason (min 3 characters) to reject or suspend.',
      });
      return;
    }

    setSubmittingAction(true);
    setActionFeedback({ type: '', text: '' });

    const res = await api.verifyAdminYantraProvider(selectedId, {
      verificationStatus: nextStatus,
      ...(trimmed ? { reason: trimmed } : {}),
    });

    setSubmittingAction(false);
    if (!res.ok) {
      setActionFeedback({
        type: 'error',
        text: res.error || (isHindi ? 'सत्यापन स्थिति अपडेट नहीं हो सकी।' : 'Failed to update verification status.'),
      });
      return;
    }

    setActionFeedback({
      type: 'success',
      text:
        nextStatus === 'VERIFIED'
          ? isHindi
            ? 'प्रदाता सफलतापूर्वक सत्यापित हो गया।'
            : 'Provider verified successfully.'
          : nextStatus === 'REJECTED'
          ? isHindi
            ? 'प्रदाता आवेदन अस्वीकृत दर्ज किया गया।'
            : 'Provider application rejected.'
          : isHindi
          ? 'प्रदाता खाता निलंबित कर दिया गया।'
          : 'Provider account suspended.',
    });

    setActionReason('');
    const refreshed = await api.getAdminYantraProviderById(selectedId);
    if (refreshed.ok) {
      setDetailData(refreshed.data);
    }
    await loadProviders();
    onOverviewDirty?.();
  }

  const providerProfile = detailData;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {VERIFICATION_FILTER_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  statusFilter === st
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                    : 'bg-slate-50 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
                }`}
              >
                {st === 'ALL'
                  ? isHindi
                    ? 'सभी प्रदाता'
                    : 'All Providers'
                  : getProviderVerificationMeta(st, isHindi).label}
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
              placeholder={isHindi ? 'नाम, फ़ोन या जिला खोजें...' : 'Search name, phone, district...'}
              className="w-full md:w-64 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
            <button
              type="button"
              onClick={loadProviders}
              className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:bg-[#edf8e4] dark:hover:bg-[#1E3025]"
            >
              <i className="ri-refresh-line"></i>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
          {isHindi
            ? 'नियम: प्रदाता सत्यापन और मशीन सूची स्वीकृति अलग हैं। सत्यापित प्रदाता की मशीनें भी सार्वजनिक खोज से पहले अलग से स्वीकृत होनी चाहिए।'
            : 'Separation rule: Provider verification and listing approval are independent. Verified providers still need per-listing approval.'}
        </p>
      </div>

      {error && <ErrorMessage error={error} />}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'प्रदाता आवेदन लोड हो रहे हैं...' : 'Loading provider applications...'} />
      ) : providers.length === 0 ? (
        <EmptyState
          icon="ri-user-search-line"
          title={isHindi ? 'कोई प्रदाता आवेदन नहीं मिला' : 'No Provider Applications Found'}
          description={
            isHindi
              ? 'चयनित फ़िल्टर के अनुसार कोई प्रदाता रिकॉर्ड उपलब्ध नहीं है।'
              : 'No machinery providers match the active verification filter.'
          }
        />
      ) : (
        <div className="space-y-3">
          {providers.map((prov) => {
            const vMeta = getProviderVerificationMeta(prov.verificationStatus, isHindi);
            const kycCount =
              prov.kycDocumentCount ?? (Array.isArray(prov.kycDocuments) ? prov.kycDocuments.length : 0);
            return (
              <div
                key={prov._id}
                className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900 dark:text-[#F3F7F1] truncate">
                      {prov.ownerOrBusinessName}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${vMeta.badgeClass}`}>
                      <i className={`${vMeta.icon} mr-1`}></i>
                      {vMeta.label}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8]">
                      {prov.providerType === 'RENTAL_BUSINESS'
                        ? isHindi
                          ? 'CHC / किराया व्यवसाय'
                          : 'CHC / Rental Business'
                        : isHindi
                        ? 'व्यक्तिगत मालिक'
                        : 'Individual Owner'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                    <i className="ri-phone-line mr-1"></i>
                    {prov.contactPhone} • <i className="ri-map-pin-line mr-1"></i>
                    {[prov.address?.district, prov.address?.state, prov.address?.pinCode].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi ? `KYC दस्तावेज़: ${kycCount}` : `KYC Documents: ${kycCount}`} •{' '}
                    {isHindi ? 'पंजीकृत:' : 'Submitted:'} {formatDateTimeIst(prov.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openProviderDetails(prov._id)}
                    className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold hover:opacity-95 transition"
                  >
                    <i className="ri-shield-check-line mr-1.5"></i>
                    {isHindi ? 'KYC जांचें व निर्णय लें' : 'Inspect KYC & Review'}
                  </button>
                </div>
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

      {/* Provider Detail & Private KYC Review Modal */}
      {selectedId &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {providerProfile?.ownerOrBusinessName || (isHindi ? 'प्रदाता समीक्षा' : 'Provider Review')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi
                      ? 'निजी KYC दस्तावेज़ केवल अधिकृत प्रशासक के लिए सुरक्षित Blob स्ट्रीम द्वारा लोड होते हैं।'
                      : 'Private KYC documents stream via authenticated Blob endpoints (no public static URLs).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center text-slate-600 dark:text-[#B6C5B8] hover:bg-slate-100 dark:hover:bg-[#101B16]"
                >
                  <i className="ri-close-line text-lg"></i>
                </button>
              </div>

              {detailError && <ErrorMessage error={detailError} />}

              {detailLoading ? (
                <LoadingSpinner message={isHindi ? 'प्रदाता विवरण लोड हो रहा है...' : 'Loading provider dossier...'} />
              ) : (
                providerProfile && (
                  <div className="space-y-5">
                    {/* Profile Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 dark:bg-[#101B16] p-4 border border-slate-200 dark:border-[#34483A] text-xs">
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'वर्तमान सत्यापन स्थिति' : 'Verification Status'}
                        </span>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full border font-bold ${
                            getProviderVerificationMeta(providerProfile.verificationStatus, isHindi).badgeClass
                          }`}
                        >
                          {getProviderVerificationMeta(providerProfile.verificationStatus, isHindi).label}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'संपर्क और पता' : 'Contact & Service Address'}
                        </span>
                        <p className="mt-1 font-semibold text-slate-800 dark:text-[#F3F7F1]">
                          {providerProfile.contactPhone}
                          {providerProfile.altPhone ? ` / ${providerProfile.altPhone}` : ''}
                        </p>
                        <p className="text-slate-600 dark:text-[#B6C5B8]">
                          {providerProfile.address?.line1}, {providerProfile.address?.district},{' '}
                          {providerProfile.address?.state} - {providerProfile.address?.pinCode}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'पंजीकृत उपयोगकर्ता' : 'Account Owner'}
                        </span>
                        <p className="mt-1 text-slate-800 dark:text-[#F3F7F1] font-semibold">
                          {providerProfile.user?.name || '-'} ({providerProfile.user?.phone || '-'})
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'प्रदाता सारांश' : 'Associated Entities'}
                        </span>
                        <p className="mt-1 text-slate-800 dark:text-[#F3F7F1]">
                          {isHindi
                            ? `मशीन सूचियाँ: ${providerProfile.listingsCount ?? 0} • ऑपरेटर: ${providerProfile.operatorsCount ?? 0}`
                            : `Listings: ${providerProfile.listingsCount ?? 0} • Operators: ${providerProfile.operatorsCount ?? 0}`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                          {providerProfile.coordinatesVerified
                            ? isHindi
                              ? 'GPS निर्देशांक सत्यापित'
                              : 'GPS Verified'
                            : isHindi
                            ? 'केवल प्रशासनिक क्षेत्र आधारित स्थान (GPS असत्यापित)'
                            : 'Administrative area only (GPS unverified)'}
                        </p>
                      </div>
                    </div>

                    {(providerProfile.rejectionReason || providerProfile.suspensionReason) && (
                      <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
                        <span className="font-extrabold">
                          {isHindi ? 'पूर्व कारण:' : 'Recorded Reason:'}{' '}
                        </span>
                        {providerProfile.rejectionReason || providerProfile.suspensionReason}
                      </div>
                    )}

                    {/* Private KYC Document Inspection */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-[#B6C5B8]">
                        {isHindi ? 'अपलोड किए गए निजी KYC दस्तावेज़' : 'Private KYC Documents'}
                      </h4>
                      {!Array.isArray(providerProfile.kycDocuments) || providerProfile.kycDocuments.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-[#B6C5B8] italic">
                          {isHindi ? 'अभी तक कोई KYC दस्तावेज़ अपलोड नहीं हुआ है।' : 'No KYC documents uploaded yet.'}
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {providerProfile.kycDocuments.map((doc) => (
                            <div
                              key={doc.docId}
                              className="rounded-2xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] p-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-[#F3F7F1] truncate">
                                  {getKycDocTypeLabel(doc.docType, isHindi)}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] truncate">
                                  {doc.originalName || doc.mimeType} •{' '}
                                  {doc.uploadedAt ? formatDateTimeIst(doc.uploadedAt) : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={loadingDocId === doc.docId}
                                onClick={() => handleViewPrivateKyc(doc)}
                                className="px-3 py-1.5 rounded-xl bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] text-xs font-extrabold shrink-0 hover:opacity-90"
                              >
                                {loadingDocId === doc.docId
                                  ? isHindi
                                    ? 'लोड...'
                                    : 'Loading...'
                                  : isHindi
                                  ? 'देखें'
                                  : 'Preview'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {kycPreview && (
                        <div className="rounded-2xl border border-[#075B35]/30 dark:border-[#65B832]/40 bg-slate-50 dark:bg-[#101B16] p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-[#F3F7F1]">
                              {kycPreview.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                revokeActiveBlob();
                                setKycPreview(null);
                              }}
                              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                            >
                              {isHindi ? 'पूर्वावलोकन बंद करें' : 'Close Preview'}
                            </button>
                          </div>
                          {kycPreview.mimeType.includes('pdf') ? (
                            <iframe
                              title={kycPreview.title}
                              src={kycPreview.url}
                              className="w-full h-72 rounded-xl border border-slate-200 dark:border-[#34483A] bg-white"
                            />
                          ) : (
                            <img
                              src={kycPreview.url}
                              alt={kycPreview.title}
                              className="max-h-72 rounded-xl border border-slate-200 dark:border-[#34483A] mx-auto object-contain"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {/* Verification Action Panel */}
                    <div className="rounded-2xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f8fbf6] dark:bg-[#101B16] p-4 space-y-3">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-[#F3F7F1]">
                        {isHindi ? 'प्रशासकीय सत्यापन कार्रवाई' : 'Administrative Verification Decision'}
                      </h4>

                      {actionFeedback.text && (
                        <div
                          className={`rounded-xl p-2.5 text-xs font-semibold ${
                            actionFeedback.type === 'error'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                              : 'bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border border-[#cde7bd] dark:border-[#34483A]'
                          }`}
                        >
                          {actionFeedback.text}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                          {isHindi
                            ? 'टिप्पणी / अस्वीकृति या निलंबन कारण (अस्वीकार/निलंबन हेतु अनिवार्य)'
                            : 'Admin Note / Reason (mandatory for Rejection or Suspension)'}
                        </label>
                        <textarea
                          rows={2}
                          value={actionReason}
                          onChange={(e) => setActionReason(e.target.value)}
                          placeholder={
                            isHindi
                              ? 'उदा. KYC दस्तावेज़ स्पष्ट हैं / आधार धुंधला है पुनः अपलोड करें...'
                              : 'e.g., KYC verified / Aadhaar unclear, please re-upload...'
                          }
                          className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {providerProfile.verificationStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => handleVerificationTransition('VERIFIED')}
                            className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                          >
                            <i className="ri-checkbox-circle-line mr-1"></i>
                            {providerProfile.verificationStatus === 'SUSPENDED'
                              ? isHindi
                                ? 'पुनः सक्रिय एवं सत्यापित करें'
                                : 'Reactivate & Verify'
                              : isHindi
                              ? 'प्रदाता सत्यापित करें'
                              : 'Approve & Verify'}
                          </button>
                        )}
                        {providerProfile.verificationStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => handleVerificationTransition('REJECTED')}
                            className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold disabled:opacity-60"
                          >
                            <i className="ri-close-circle-line mr-1"></i>
                            {isHindi ? 'अस्वीकृत करें' : 'Reject Application'}
                          </button>
                        )}
                        {providerProfile.verificationStatus !== 'SUSPENDED' && (
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => handleVerificationTransition('SUSPENDED')}
                            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold disabled:opacity-60"
                          >
                            <i className="ri-forbid-2-line mr-1"></i>
                            {isHindi ? 'खाता निलंबित करें' : 'Suspend Provider'}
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
