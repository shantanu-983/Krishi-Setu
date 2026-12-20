import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  formatDateTimeIst,
  getComplaintCategoryLabel,
  getComplaintStatusMeta,
  getReviewModerationMeta,
} from '../yantraUtils';

export default function YantraAdminModeration({ isHindi, onOverviewDirty }) {
  const [activeSub, setActiveSub] = useState('reviews'); // 'reviews' | 'complaints'

  // Reviews State
  const [reviews, setReviews] = useState([]);
  const [revMeta, setRevMeta] = useState({ page: 1, total: 0, totalPages: 0 });
  const [revFilter, setRevFilter] = useState('ALL');
  const [revPage, setRevPage] = useState(1);
  const [revLoading, setRevLoading] = useState(true);
  const [revError, setRevError] = useState('');

  // Moderate Review Modal
  const [editingReview, setEditingReview] = useState(null);
  const [revModStatus, setRevModStatus] = useState('HIDDEN_BY_ADMIN');
  const [revReason, setRevReason] = useState('');
  const [revSaving, setRevSaving] = useState(false);
  const [revFeedback, setRevFeedback] = useState('');

  // Complaints State
  const [complaints, setComplaints] = useState([]);
  const [compMeta, setCompMeta] = useState({ page: 1, total: 0, totalPages: 0 });
  const [compFilter, setCompFilter] = useState('ALL');
  const [compPage, setCompPage] = useState(1);
  const [compLoading, setCompLoading] = useState(true);
  const [compError, setCompError] = useState('');

  // Update Complaint Modal
  const [editingComplaint, setEditingComplaint] = useState(null);
  const [compNextStatus, setCompNextStatus] = useState('UNDER_REVIEW');
  const [compNotes, setCompNotes] = useState('');
  const [compSaving, setCompSaving] = useState(false);
  const [compFeedback, setCompFeedback] = useState('');

  const loadReviews = useCallback(async () => {
    setRevLoading(true);
    setRevError('');
    const params = { page: revPage, limit: 15 };
    if (revFilter !== 'ALL') params.moderationStatus = revFilter;

    const res = await api.getAdminYantraReviews(params);
    if (!res.ok) {
      setRevError(res.error || (isHindi ? 'समीक्षाएं लोड नहीं हो सकीं।' : 'Failed to load reviews.'));
      setRevLoading(false);
      return;
    }
    setReviews(Array.isArray(res.data?.reviews) ? res.data.reviews : []);
    setRevMeta(res.data?.meta || res.pagination || { page: 1, total: 0, totalPages: 0 });
    setRevLoading(false);
  }, [revFilter, revPage, isHindi]);

  const loadComplaints = useCallback(async () => {
    setCompLoading(true);
    setCompError('');
    const params = { page: compPage, limit: 15 };
    if (compFilter !== 'ALL') params.status = compFilter;

    const res = await api.getAdminYantraComplaints(params);
    if (!res.ok) {
      setCompError(res.error || (isHindi ? 'शिकायतें लोड नहीं हो सकीं।' : 'Failed to load complaints.'));
      setCompLoading(false);
      return;
    }
    setComplaints(Array.isArray(res.data?.complaints) ? res.data.complaints : []);
    setCompMeta(res.data?.meta || res.pagination || { page: 1, total: 0, totalPages: 0 });
    setCompLoading(false);
  }, [compFilter, compPage, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadReviews();
    }, 0);
    return () => clearTimeout(t);
  }, [loadReviews]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadComplaints();
    }, 0);
    return () => clearTimeout(t);
  }, [loadComplaints]);

  function openReviewModal(rev) {
    setEditingReview(rev);
    setRevModStatus(rev.moderationStatus === 'VISIBLE' ? 'HIDDEN_BY_ADMIN' : 'VISIBLE');
    setRevReason(rev.moderationReason || '');
    setRevFeedback('');
  }

  async function submitReviewModeration(e) {
    e.preventDefault();
    if (!editingReview) return;
    const trimmed = revReason.trim();
    if (revModStatus === 'HIDDEN_BY_ADMIN' && trimmed.length < 3) {
      setRevFeedback(
        isHindi
          ? 'समीक्षा छुपाने के लिए कम से कम 3 अक्षरों का कारण दर्ज करें।'
          : 'Moderation reason (min 3 characters) is required when hiding a review.'
      );
      return;
    }

    setRevSaving(true);
    setRevFeedback('');
    const res = await api.moderateAdminYantraReview(editingReview._id, {
      moderationStatus: revModStatus,
      ...(trimmed ? { moderationReason: trimmed } : {}),
    });
    setRevSaving(false);

    if (!res.ok) {
      setRevFeedback(res.error || (isHindi ? 'मॉडरेशन सहेजा नहीं जा सका।' : 'Unable to save review moderation.'));
      return;
    }

    setEditingReview(null);
    await loadReviews();
    onOverviewDirty?.();
  }

  function openComplaintModal(comp) {
    setEditingComplaint(comp);
    setCompNextStatus(comp.status === 'OPEN' ? 'UNDER_REVIEW' : 'RESOLVED');
    setCompNotes(comp.adminNotes || '');
    setCompFeedback('');
  }

  async function submitComplaintUpdate(e) {
    e.preventDefault();
    if (!editingComplaint) return;
    const trimmed = compNotes.trim();
    if (compNextStatus === 'RESOLVED' && trimmed.length < 3) {
      setCompFeedback(
        isHindi
          ? 'शिकायत सुलझाने के लिए प्रशासकीय नोट्स (कम से कम 3 अक्षर) अनिवार्य हैं।'
          : 'Resolution admin notes (min 3 characters) are required to mark RESOLVED.'
      );
      return;
    }

    setCompSaving(true);
    setCompFeedback('');
    const res = await api.updateAdminYantraComplaint(editingComplaint._id, {
      status: compNextStatus,
      ...(trimmed ? { adminNotes: trimmed } : {}),
    });
    setCompSaving(false);

    if (!res.ok) {
      setCompFeedback(res.error || (isHindi ? 'शिकायत अपडेट विफल।' : 'Unable to update complaint status.'));
      return;
    }

    setEditingComplaint(null);
    await loadComplaints();
    onOverviewDirty?.();
  }

  return (
    <div className="space-y-4">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-3 shadow-2xs">
        <div className="inline-flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSub('reviews')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeSub === 'reviews'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-slate-50 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            <i className="ri-star-half-line mr-1.5"></i>
            {isHindi ? `समीक्षा मॉडरेशन (${revMeta.total})` : `Reviews (${revMeta.total})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveSub('complaints')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeSub === 'complaints'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-slate-50 dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            <i className="ri-feedback-line mr-1.5"></i>
            {isHindi ? `शिकायत प्रबंधन (${compMeta.total})` : `Complaints (${compMeta.total})`}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
          {activeSub === 'reviews'
            ? isHindi
              ? 'मूल रेटिंग/टिप्पणी सुरक्षित रहती है; छुपाने पर औसत रेटिंग स्वतः पुनः गणना होती है।'
              : 'Original rating/comment is preserved; visible averages recalculate automatically.'
            : isHindi
            ? 'शिकायत अवस्था: OPEN -> UNDER_REVIEW -> RESOLVED'
            : 'Allowed workflow: OPEN -> UNDER_REVIEW -> RESOLVED'}
        </p>
      </div>

      {activeSub === 'reviews' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'VISIBLE', 'HIDDEN_BY_ADMIN'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setRevFilter(st);
                  setRevPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  revFilter === st
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                    : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
                }`}
              >
                {st === 'ALL'
                  ? isHindi
                    ? 'सभी समीक्षाएं'
                    : 'All Reviews'
                  : getReviewModerationMeta(st, isHindi).label}
              </button>
            ))}
          </div>

          {revError && <ErrorMessage error={revError} />}

          {revLoading ? (
            <LoadingSpinner message={isHindi ? 'समीक्षाएं लोड हो रही हैं...' : 'Loading reviews...'} />
          ) : reviews.length === 0 ? (
            <EmptyState
              icon="ri-chat-check-line"
              title={isHindi ? 'कोई समीक्षा उपलब्ध नहीं है' : 'No Farmer Reviews Recorded Yet'}
              description={
                isHindi
                  ? 'पूर्ण की गई बुकिंग पर किसानों द्वारा समीक्षा सबमिट करने के बाद वे यहाँ दिखेंगी।'
                  : 'Submitted reviews for completed machinery bookings will appear here when present.'
              }
            />
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => {
                const mMeta = getReviewModerationMeta(rev.moderationStatus, isHindi);
                return (
                  <div
                    key={rev._id}
                    className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                          ★ {rev.overallRating}/5 ({isHindi ? 'मशीन' : 'Machine'}: {rev.machineRating},{' '}
                          {isHindi ? 'ऑपरेटर' : 'Operator'}: {rev.operatorRating})
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${mMeta.badgeClass}`}>
                          {mMeta.label}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-[#F3F7F1]">
                        {rev.listingId?.titleEn || rev.listingId?.titleHi || '-'} •{' '}
                        <span className="text-slate-500 dark:text-[#B6C5B8]">{rev.providerId?.ownerOrBusinessName}</span>
                      </p>
                      {rev.comment && (
                        <p className="text-xs text-slate-700 dark:text-[#B6C5B8] bg-slate-50 dark:bg-[#101B16] rounded-xl p-2.5 border border-slate-200 dark:border-[#34483A]">
                          “{rev.comment}”
                        </p>
                      )}
                      {rev.moderationReason && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300">
                          {isHindi ? 'मॉडरेशन कारण:' : 'Moderation Note:'} {rev.moderationReason}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'किसान:' : 'By:'} {rev.farmerUserId?.name || '-'} •{' '}
                        {rev.bookingId?.bookingCode || '-'} • {formatDateTimeIst(rev.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openReviewModal(rev)}
                      className="px-3.5 py-2 rounded-xl bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] text-xs font-extrabold shrink-0"
                    >
                      {isHindi ? 'मॉडरेट करें' : 'Moderate'}
                    </button>
                  </div>
                );
              })}

              {revMeta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={revPage <= 1}
                    onClick={() => setRevPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
                  >
                    {isHindi ? 'पिछला' : 'Previous'}
                  </button>
                  <span className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8]">
                    {revPage} / {revMeta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={revPage >= revMeta.totalPages}
                    onClick={() => setRevPage((p) => Math.min(revMeta.totalPages, p + 1))}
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
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'OPEN', 'UNDER_REVIEW', 'RESOLVED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setCompFilter(st);
                  setCompPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  compFilter === st
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                    : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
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

          {compError && <ErrorMessage error={compError} />}

          {compLoading ? (
            <LoadingSpinner message={isHindi ? 'शिकायतें लोड हो रही हैं...' : 'Loading complaints...'} />
          ) : complaints.length === 0 ? (
            <EmptyState
              icon="ri-shield-check-line"
              title={isHindi ? 'कोई शिकायत दर्ज नहीं है' : 'No Complaints Filed Yet'}
              description={
                isHindi
                  ? 'वर्तमान फ़िल्टर के अनुसार कोई किसान या प्रदाता शिकायत उपलब्ध नहीं है।'
                  : 'There are currently no submitted machinery rental complaints matching this filter.'
              }
            />
          ) : (
            <div className="space-y-3">
              {complaints.map((comp) => {
                const cMeta = getComplaintStatusMeta(comp.status, isHindi);
                return (
                  <div
                    key={comp._id}
                    className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                          {getComplaintCategoryLabel(comp.category, isHindi)}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cMeta.badgeClass}`}>
                          {cMeta.label}
                        </span>
                        {comp.bookingId?.bookingCode && (
                          <span className="font-mono text-[11px] font-bold text-[#075B35] dark:text-[#8BCF63]">
                            {comp.bookingId.bookingCode}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 dark:text-[#F3F7F1]">{comp.description}</p>
                      {comp.adminNotes && (
                        <p className="text-[11px] text-[#075B35] dark:text-[#8BCF63] bg-[#f8fbf6] dark:bg-[#101B16] rounded-xl p-2 border border-[#cde7bd] dark:border-[#34483A]">
                          {isHindi ? 'प्रशासक नोट्स:' : 'Admin Notes:'} {comp.adminNotes}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'शिकायतकर्ता:' : 'Reporter:'} {comp.reporterUserId?.name || '-'} (
                        {comp.reporterUserId?.phone || '-'}) •{' '}
                        {comp.againstProviderId?.ownerOrBusinessName
                          ? `${isHindi ? 'प्रदाता:' : 'Provider:'} ${comp.againstProviderId.ownerOrBusinessName} • `
                          : ''}
                        {formatDateTimeIst(comp.createdAt)}
                      </p>
                    </div>
                    {comp.status !== 'RESOLVED' && (
                      <button
                        type="button"
                        onClick={() => openComplaintModal(comp)}
                        className="px-3.5 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold shrink-0"
                      >
                        {isHindi ? 'कार्रवाई करें' : 'Update Status'}
                      </button>
                    )}
                  </div>
                );
              })}

              {compMeta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={compPage <= 1}
                    onClick={() => setCompPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
                  >
                    {isHindi ? 'पिछला' : 'Previous'}
                  </button>
                  <span className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8]">
                    {compPage} / {compMeta.totalPages}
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
      )}

      {/* Review Moderation Modal */}
      {editingReview &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <form
              onSubmit={submitReviewModeration}
              className="w-full max-w-lg rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#34483A] pb-3">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'समीक्षा मॉडरेशन' : 'Moderate Review'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              {revFeedback && <ErrorMessage error={revFeedback} />}
              <div className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                {isHindi ? 'मूल टिप्पणी (अपरिवर्तनीय):' : 'Original Comment (Preserved):'}{' '}
                <span className="font-semibold text-slate-900 dark:text-[#F3F7F1]">
                  {editingReview.comment || '-'}
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'मॉडरेशन स्थिति' : 'Moderation Status'}
                </label>
                <select
                  value={revModStatus}
                  onChange={(e) => setRevModStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                >
                  <option value="VISIBLE">{getReviewModerationMeta('VISIBLE', isHindi).label}</option>
                  <option value="HIDDEN_BY_ADMIN">{getReviewModerationMeta('HIDDEN_BY_ADMIN', isHindi).label}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi
                    ? 'कारण (छुपाने पर अनिवार्य)'
                    : 'Moderation Reason (required when hiding)'}
                </label>
                <textarea
                  rows={2}
                  value={revReason}
                  onChange={(e) => setRevReason(e.target.value)}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={revSaving}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                >
                  {revSaving ? (isHindi ? 'सहेजें...' : 'Saving...') : isHindi ? 'सहेजें' : 'Apply Moderation'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Complaint Update Modal */}
      {editingComplaint &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <form
              onSubmit={submitComplaintUpdate}
              className="w-full max-w-lg rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#34483A] pb-3">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'शिकायत अद्यतन' : 'Update Complaint Status'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingComplaint(null)}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              {compFeedback && <ErrorMessage error={compFeedback} />}
              <div className="text-xs text-slate-700 dark:text-[#B6C5B8]">{editingComplaint.description}</div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'अगली स्थिति' : 'Target Status'}
                </label>
                <select
                  value={compNextStatus}
                  onChange={(e) => setCompNextStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                >
                  <option value="UNDER_REVIEW">{getComplaintStatusMeta('UNDER_REVIEW', isHindi).label}</option>
                  <option value="RESOLVED">{getComplaintStatusMeta('RESOLVED', isHindi).label}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'प्रशासक नोट्स (सुलझाने पर अनिवार्य)' : 'Admin Notes (mandatory when resolving)'}
                </label>
                <textarea
                  rows={3}
                  value={compNotes}
                  onChange={(e) => setCompNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={compSaving}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                >
                  {compSaving ? (isHindi ? 'सहेजें...' : 'Saving...') : isHindi ? 'स्थिति अपडेट करें' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
