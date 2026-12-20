import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import { formatDateTimeIst, getAuditActionMeta } from '../yantraUtils';

const AUDIT_ACTION_FILTERS = [
  'PROVIDER_VERIFY',
  'PROVIDER_REJECT',
  'PROVIDER_SUSPEND',
  'LISTING_APPROVE',
  'LISTING_REJECT',
  'LISTING_SUSPEND',
  'CATALOGUE_CREATE',
  'CATALOGUE_UPDATE',
  'CATALOGUE_STATUS',
  'REVIEW_MODERATE',
  'COMPLAINT_UPDATE',
  'KYC_ACCESS',
  'BOOKING_TRANSITION',
];

const AUDIT_COLLECTION_FILTERS = [
  'MachineryProvider',
  'MachineryListing',
  'MachineryCategory',
  'MachineryCatalogueItem',
  'MachineryBooking',
  'YantraReview',
  'YantraComplaint',
];

export default function YantraAdminAuditLogs({ isHindi }) {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [actorRole, setActorRole] = useState('');
  const [actionType, setActionType] = useState('');
  const [targetCollection, setTargetCollection] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { page, limit: 20 };
    if (actorRole) params.actorRole = actorRole;
    if (actionType) params.actionType = actionType;
    if (targetCollection) params.targetCollection = targetCollection;
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;

    const res = await api.getAdminYantraAuditLogs(params);
    if (!res.ok) {
      setError(res.error || (isHindi ? 'ऑडिट लॉग लोड नहीं हो सके।' : 'Unable to fetch audit logs.'));
      setLoading(false);
      return;
    }

    setLogs(Array.isArray(res.data?.logs) ? res.data.logs : []);
    setMeta(res.data?.meta || res.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    setLoading(false);
  }, [actorRole, actionType, targetCollection, fromDate, toDate, page, isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadLogs();
    }, 0);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#101B16] border border-slate-300 dark:border-[#34483A] text-[11px] font-extrabold text-slate-700 dark:text-[#B6C5B8]">
            <i className="ri-shield-keyhole-line text-[#075B35] dark:text-[#8BCF63]"></i>
            {isHindi
              ? 'अपरिवर्तनीय सुरक्षा ऑडिट ट्रेल — सभी टोकन, कुंजियां और निजी KYC फ़ाइल-की स्वचालित रूप से संपादित (Redacted) हैं।'
              : 'Immutable Read-Only Audit Trail — Secrets, tokens, and private KYC fileKeys are redacted.'}
          </div>
          <button
            type="button"
            onClick={() => {
              setActorRole('');
              setActionType('');
              setTargetCollection('');
              setFromDate('');
              setToDate('');
              setPage(1);
            }}
            className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline"
          >
            {isHindi ? 'फ़िल्टर साफ़ करें' : 'Reset'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'भूमिका' : 'Actor Role'}
            </label>
            <select
              value={actorRole}
              onChange={(e) => {
                setActorRole(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            >
              <option value="">{isHindi ? 'सभी भूमिकाएं' : 'All Roles'}</option>
              <option value="admin">admin</option>
              <option value="provider">provider</option>
              <option value="farmer">farmer</option>
              <option value="system">system</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'कार्रवाई प्रकार' : 'Action Type'}
            </label>
            <select
              value={actionType}
              onChange={(e) => {
                setActionType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            >
              <option value="">{isHindi ? 'सभी कार्रवाइयां' : 'All Actions'}</option>
              {AUDIT_ACTION_FILTERS.map((act) => (
                <option key={act} value={act}>
                  {getAuditActionMeta(act, isHindi)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'लक्ष्य संग्रह' : 'Target Entity'}
            </label>
            <select
              value={targetCollection}
              onChange={(e) => {
                setTargetCollection(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            >
              <option value="">{isHindi ? 'सभी संग्रह' : 'All Entities'}</option>
              {AUDIT_COLLECTION_FILTERS.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'दिनांक से (IST)' : 'From Date'}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'दिनांक तक (IST)' : 'To Date'}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1]"
            />
          </div>
        </div>
      </div>

      {error && <ErrorMessage error={error} />}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'ऑडिट लॉग लोड हो रहे हैं...' : 'Loading audit logs...'} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon="ri-history-line"
          title={isHindi ? 'कोई ऑडिट लॉग नहीं मिला' : 'No Audit Events Match Filters'}
          description={
            isHindi
              ? 'चयनित फ़िल्टर के अनुसार कोई सुरक्षा घटना दर्ज नहीं है।'
              : 'No audit log entries match the selected filters.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <div
              key={log._id}
              className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-3.5 text-xs space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] font-extrabold text-[10px]">
                    {getAuditActionMeta(log.actionType, isHindi)}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-[#F3F7F1]">
                    {log.targetCollection} • {String(log.targetId || '').slice(-8)}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#101B16] text-slate-600 dark:text-[#B6C5B8]">
                    {log.actorRole}
                    {log.actorUserId?.name ? ` (${log.actorUserId.name})` : ''}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                  {formatDateTimeIst(log.timestamp)}
                </span>
              </div>
              {log.reason && (
                <p className="text-[11px] text-slate-700 dark:text-[#B6C5B8]">
                  <span className="font-bold">{isHindi ? 'कारण:' : 'Reason:'}</span> {log.reason}
                </p>
              )}
              {(log.previousValue || log.newValue) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                  {log.previousValue && (
                    <div className="rounded-xl bg-slate-50 dark:bg-[#101B16] p-2 border border-slate-200 dark:border-[#34483A] break-all">
                      <span className="font-bold text-slate-500">prev: </span>
                      {JSON.stringify(log.previousValue)}
                    </div>
                  )}
                  {log.newValue && (
                    <div className="rounded-xl bg-slate-50 dark:bg-[#101B16] p-2 border border-slate-200 dark:border-[#34483A] break-all">
                      <span className="font-bold text-[#075B35] dark:text-[#8BCF63]">next: </span>
                      {JSON.stringify(log.newValue)}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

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
    </div>
  );
}
