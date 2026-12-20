import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { formatDisplayDate } from './SchemeDetailModal';

const CATEGORY_OPTIONS = [
  'INCOME_SUPPORT',
  'CROP_INSURANCE',
  'AGRICULTURAL_SUBSIDY',
  'IRRIGATION_WATER',
  'FARM_MACHINERY',
  'SEEDS_FERTILIZERS',
  'HORTICULTURE_ORGANIC',
  'SOIL_HEALTH',
  'CREDIT_FINANCE',
  'DAIRY_LIVESTOCK',
  'FISHERIES',
  'FPO_COOPERATIVES',
  'AGRI_INFRASTRUCTURE',
  'WELFARE_PENSION',
  'STATE_ASSISTANCE',
  'OTHER_ASSISTANCE',
];

export default function SchemeAdminPanel({ isHindi, onSchemeMutated }) {
  const [subTab, setSubTab] = useState('queue'); // queue | manage | create | audit
  const [queueData, setQueueData] = useState(null);
  const [allSchemes, setAllSchemes] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Create / Edit Form State
  const [editingCode, setEditingCode] = useState(null);
  const [formState, setFormState] = useState({
    schemeCode: '',
    schemeName: '',
    schemeNameHi: '',
    category: 'INCOME_SUPPORT',
    governmentLevel: 'CENTRAL',
    ministry: '',
    applicableStatesText: '',
    benefitType: '',
    benefitDescription: '',
    eligibilitySummary: '',
    officialUrl: '',
    applicationUrl: '',
    documentUrl: '',
    officialSourceName: '',
    publicationDate: 'UNKNOWN',
    programmeType: 'OTHER',
    accessType: 'NOT_ESTABLISHED',
    evidenceLevel: 'UNDER_VERIFICATION',
    status: 'UNDER_VERIFICATION',
    adminNotes: '',
  });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [queueRes, allRes, auditRes] = await Promise.all([
        api.adminGetSchemeVerificationQueue(),
        api.adminGetAllSchemes({ limit: 100 }),
        api.adminGetSchemeAuditLogs({ limit: 30 }),
      ]);
      if (queueRes.ok) setQueueData(queueRes.data);
      if (allRes.ok && Array.isArray(allRes.data)) setAllSchemes(allRes.data);
      if (auditRes.ok && Array.isArray(auditRes.data)) setAuditLogs(auditRes.data);
      if (!queueRes.ok) setErrorMessage(queueRes.error || 'Admin permission check failed.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleStatusAction(schemeId, status, markVerified = false) {
    setErrorMessage('');
    setStatusMessage('');
    const res = await api.adminUpdateSchemeStatus(schemeId, {
      status,
      markVerified,
      note: markVerified ? 'Verified and activated via Admin UI' : `Status set to ${status}`,
    });
    if (res.ok) {
      setStatusMessage(
        isHindi ? 'योजना की स्थिति सफलतापूर्वक अपडेट की गई।' : 'Scheme status updated successfully.'
      );
      await loadAdminData();
      if (onSchemeMutated) onSchemeMutated();
    } else {
      setErrorMessage(res.error || 'Status update failed');
    }
  }

  function startEdit(scheme) {
    setEditingCode(scheme.id || scheme.schemeCode);
    setFormState({
      schemeCode: scheme.schemeCode || '',
      schemeName: scheme.schemeName || '',
      schemeNameHi: scheme.schemeNameHi || '',
      category: scheme.category || 'OTHER_ASSISTANCE',
      governmentLevel: scheme.governmentLevel || 'CENTRAL',
      ministry: scheme.ministry || '',
      applicableStatesText: (scheme.applicableStates || []).join(', '),
      benefitType: scheme.benefitType || '',
      benefitDescription: scheme.benefitDescription || '',
      eligibilitySummary: scheme.eligibilitySummary || '',
      officialUrl: scheme.officialUrl || '',
      applicationUrl: scheme.applicationUrl || '',
      documentUrl: scheme.documentUrl || '',
      officialSourceName: scheme.officialSourceName || '',
      publicationDate: scheme.publicationDate || 'UNKNOWN',
      programmeType: scheme.programmeType || 'OTHER',
      accessType: scheme.accessType || 'NOT_ESTABLISHED',
      evidenceLevel: scheme.evidenceLevel || 'UNDER_VERIFICATION',
      status: scheme.status || 'UNDER_VERIFICATION',
      adminNotes: scheme.adminNotes || '',
    });
    setSubTab('create');
  }

  function resetForm() {
    setEditingCode(null);
    setFormState({
      schemeCode: '',
      schemeName: '',
      schemeNameHi: '',
      category: 'INCOME_SUPPORT',
      governmentLevel: 'CENTRAL',
      ministry: '',
      applicableStatesText: '',
      benefitType: '',
      benefitDescription: '',
      eligibilitySummary: '',
      officialUrl: '',
      applicationUrl: '',
      documentUrl: '',
      officialSourceName: '',
      publicationDate: 'UNKNOWN',
      programmeType: 'OTHER',
      accessType: 'NOT_ESTABLISHED',
      evidenceLevel: 'UNDER_VERIFICATION',
      status: 'UNDER_VERIFICATION',
      adminNotes: '',
    });
  }

  async function handleSaveScheme(e) {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const applicableStates = formState.applicableStatesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      schemeCode: formState.schemeCode.trim().toUpperCase(),
      schemeName: formState.schemeName.trim(),
      ...(formState.schemeNameHi.trim() ? { schemeNameHi: formState.schemeNameHi.trim() } : {}),
      category: formState.category,
      governmentLevel: formState.governmentLevel,
      ministry: formState.ministry.trim(),
      applicableStates,
      benefitType: formState.benefitType.trim(),
      benefitDescription: formState.benefitDescription.trim(),
      eligibilitySummary: formState.eligibilitySummary.trim(),
      officialUrl: formState.officialUrl.trim(),
      ...(formState.applicationUrl.trim() ? { applicationUrl: formState.applicationUrl.trim() } : {}),
      ...(formState.documentUrl.trim() ? { documentUrl: formState.documentUrl.trim() } : {}),
      ...(formState.officialSourceName.trim()
        ? { officialSourceName: formState.officialSourceName.trim() }
        : {}),
      ...(formState.publicationDate.trim()
        ? { publicationDate: formState.publicationDate.trim() }
        : {}),
      programmeType: formState.programmeType,
      accessType: formState.accessType,
      evidenceLevel: formState.evidenceLevel,
      status: formState.status,
      ...(formState.adminNotes.trim() ? { adminNotes: formState.adminNotes.trim() } : {}),
    };

    const res = editingCode
      ? await api.adminUpdateScheme(editingCode, { ...payload, auditNote: 'Updated via Admin UI' })
      : await api.adminCreateScheme(payload);

    if (res.ok) {
      setStatusMessage(
        editingCode
          ? isHindi
            ? 'योजना रिकॉर्ड अपडेट हो गया!'
            : 'Scheme updated successfully!'
          : isHindi
          ? 'नई योजना सफलतापूर्वक जोड़ी गई!'
          : 'New scheme created successfully!'
      );
      resetForm();
      setSubTab('manage');
      await loadAdminData();
      if (onSchemeMutated) onSchemeMutated();
    } else {
      setErrorMessage(res.error || 'Failed to save scheme');
    }
  }

  return (
    <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200 dark:border-[#34483A] p-5 sm:p-7 space-y-6 shadow-xs">
      {/* Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-[#34483A] pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#d97736]">
            {isHindi ? 'एडमिन योजना प्रबंधन एवं सत्यापन' : 'ADMIN SCHEME MANAGEMENT & VERIFICATION'}
          </span>
          <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-[#F3F7F1]">
            {isHindi ? 'सत्यापन कतार, रिकॉर्ड संपादन व ऑडिट लॉग' : 'Verification Queue, Registry CRUD & Audit Trail'}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'queue', label: isHindi ? `सत्यापन कतार (${queueData?.dueForVerificationCount ?? 0})` : `Verification Queue (${queueData?.dueForVerificationCount ?? 0})` },
            { id: 'manage', label: isHindi ? `सभी योजनाएं (${allSchemes.length})` : `All Schemes (${allSchemes.length})` },
            { id: 'create', label: editingCode ? (isHindi ? 'योजना संपादित करें' : 'Edit Scheme') : (isHindi ? '+ नई योजना जोड़ें' : '+ Add Scheme') },
            { id: 'audit', label: isHindi ? 'ऑडिट लॉग' : 'Audit Trail' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== 'create') resetForm();
                setSubTab(tab.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                subTab === tab.id
                  ? 'bg-[#143d35] text-white'
                  : 'bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
          ✓ {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs font-semibold">
          ⚠️ {errorMessage}
        </div>
      )}
      {loading && (
        <div className="text-xs text-slate-500">
          {isHindi ? 'एडमिन डेटा लोड हो रहा है...' : 'Loading admin registry...'}
        </div>
      )}

      {/* Subtab 1: Verification Queue */}
      {subTab === 'queue' && queueData && (
        <div className="space-y-4">
          {queueData.potentialDuplicates?.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
              <strong>{isHindi ? 'संभावित डुप्लिकेट चेतावनी:' : 'Potential Duplicate Warnings:'}</strong>
              <ul className="list-disc pl-5 mt-1">
                {queueData.potentialDuplicates.map((d, i) => (
                  <li key={i}>
                    {d.normalizedName}: {d.schemeCodes.join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {queueData.queue?.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              {isHindi
                ? 'सभी योजनाएं वर्तमान में सत्यापित और अद्यतन हैं।'
                : 'All schemes in the registry are currently verified and fresh.'}
            </p>
          ) : (
            <div className="space-y-3">
              {queueData.queue.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                        {item.schemeCode}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        {item.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {item.schemeName}
                    </h4>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      {(item.queueReasons || []).join(' • ')}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate max-w-md">
                      URL: {item.officialUrl}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStatusAction(item.id, 'ACTIVE', true)}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition"
                    >
                      {isHindi ? 'सत्यापित व सक्रिय करें' : 'Mark Verified & Active'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="px-3.5 py-1.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-[#F3F7F1] text-xs font-semibold transition"
                    >
                      {isHindi ? 'संपादित करें' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusAction(item.id, 'INACTIVE', false)}
                      className="px-3.5 py-1.5 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold transition"
                    >
                      {isHindi ? 'निष्क्रिय करें' : 'Deactivate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Subtab 2: All Schemes List */}
      {subTab === 'manage' && (
        <div className="space-y-3">
          {allSchemes.map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-2xl bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700">{s.schemeCode}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{s.status}</span>
                  <span className="text-slate-400">
                    Verified: {formatDisplayDate(s.lastVerifiedAt || s.sourceVerifiedAt, isHindi)}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1] mt-1">
                  {isHindi && s.schemeNameHi ? s.schemeNameHi : s.schemeName}
                </h4>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(s)}
                  className="px-3 py-1 rounded-full bg-slate-200 dark:bg-slate-700 text-xs font-semibold"
                >
                  {isHindi ? 'संपादित करें' : 'Edit'}
                </button>
                {s.status !== 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => handleStatusAction(s.id, 'ACTIVE', true)}
                    className="px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {isHindi ? 'सक्रिय करें' : 'Activate'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStatusAction(s.id, 'UNDER_VERIFICATION', false)}
                    className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold"
                  >
                    {isHindi ? 'सत्यापन में डालें' : 'Mark Under Verification'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleStatusAction(s.id, 'EXPIRED', false)}
                  className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold"
                >
                  {isHindi ? 'समाप्त चिह्नित करें' : 'Mark Expired'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subtab 3: Create / Edit Form */}
      {subTab === 'create' && (
        <form onSubmit={handleSaveScheme} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Scheme Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingCode)}
                value={formState.schemeCode}
                onChange={(e) => setFormState({ ...formState, schemeCode: e.target.value })}
                placeholder="e.g. MP-BHAVANTAR"
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Scheme Name (EN) *</label>
              <input
                type="text"
                required
                value={formState.schemeName}
                onChange={(e) => setFormState({ ...formState, schemeName: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Scheme Name (HI)</label>
              <input
                type="text"
                value={formState.schemeNameHi}
                onChange={(e) => setFormState({ ...formState, schemeNameHi: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Category</label>
              <select
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Government Level</label>
              <select
                value={formState.governmentLevel}
                onChange={(e) => setFormState({ ...formState, governmentLevel: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                <option value="CENTRAL">CENTRAL</option>
                <option value="STATE">STATE</option>
                <option value="UT">UT</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">
                Applicable States (comma separated; blank = All India)
              </label>
              <input
                type="text"
                value={formState.applicableStatesText}
                onChange={(e) => setFormState({ ...formState, applicableStatesText: e.target.value })}
                placeholder="e.g. Madhya Pradesh"
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Ministry / Department *</label>
              <input
                type="text"
                required
                value={formState.ministry}
                onChange={(e) => setFormState({ ...formState, ministry: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Benefit Type *</label>
              <input
                type="text"
                required
                value={formState.benefitType}
                onChange={(e) => setFormState({ ...formState, benefitType: e.target.value })}
                placeholder="e.g. Subsidy / Direct Income"
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Status</label>
              <select
                value={formState.status}
                onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                <option value="UNDER_VERIFICATION">UNDER_VERIFICATION</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="UPCOMING">UPCOMING</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Official Portal URL *</label>
              <input
                type="url"
                required
                value={formState.officialUrl}
                onChange={(e) => setFormState({ ...formState, officialUrl: e.target.value })}
                placeholder="https://..."
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Direct Application URL</label>
              <input
                type="url"
                value={formState.applicationUrl}
                onChange={(e) => setFormState({ ...formState, applicationUrl: e.target.value })}
                placeholder="https://..."
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Official Source Name</label>
              <input
                type="text"
                value={formState.officialSourceName}
                onChange={(e) => setFormState({ ...formState, officialSourceName: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Documentary Evidence URL</label>
              <input
                type="url"
                value={formState.documentUrl}
                onChange={(e) => setFormState({ ...formState, documentUrl: e.target.value })}
                placeholder="https://.../guideline.pdf"
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Publication Date (YYYY-MM-DD / UNKNOWN)</label>
              <input
                type="text"
                value={formState.publicationDate}
                onChange={(e) => setFormState({ ...formState, publicationDate: e.target.value })}
                placeholder="YYYY-MM-DD or UNKNOWN"
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Programme Type</label>
              <select
                value={formState.programmeType}
                onChange={(e) => setFormState({ ...formState, programmeType: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                <option value="OTHER">OTHER</option>
                <option value="DIRECT_FARMER_SCHEME">DIRECT_FARMER_SCHEME</option>
                <option value="INSTITUTIONAL_SUPPORT">INSTITUTIONAL_SUPPORT</option>
                <option value="INFRASTRUCTURE_PROGRAMME">INFRASTRUCTURE_PROGRAMME</option>
                <option value="GOVERNMENT_PORTAL">GOVERNMENT_PORTAL</option>
                <option value="FARMER_REGISTRY">FARMER_REGISTRY</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Access Type</label>
              <select
                value={formState.accessType}
                onChange={(e) => setFormState({ ...formState, accessType: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                <option value="NOT_ESTABLISHED">NOT_ESTABLISHED</option>
                <option value="DIRECT_APPLICATION">DIRECT_APPLICATION</option>
                <option value="BANK_OR_INSTITUTION_MEDIATED">BANK_OR_INSTITUTION_MEDIATED</option>
                <option value="FPO_OR_CLUSTER">FPO_OR_CLUSTER</option>
                <option value="PORTAL_ONLY">PORTAL_ONLY</option>
                <option value="INVITE_ONLY">INVITE_ONLY</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Evidence Level</label>
              <select
                value={formState.evidenceLevel}
                onChange={(e) => setFormState({ ...formState, evidenceLevel: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 font-semibold"
              >
                <option value="UNDER_VERIFICATION">UNDER_VERIFICATION</option>
                <option value="OFFICIAL_LISTING">OFFICIAL_LISTING</option>
                <option value="VERIFIED_OFFICIAL">VERIFIED_OFFICIAL</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-amber-900 dark:text-amber-200">
            {isHindi
              ? 'सुरक्षा नियम: बिना पूर्ण दस्तावेजी प्रमाण (VERIFIED_OFFICIAL, दिनांकित प्रकाशन तिथि, आधिकारिक स्रोत व गैर-होमपेज दस्तावेज़/आवेदन URL) के ACTIVE जोड़ने पर योजना स्वतः UNDER_VERIFICATION के रूप में सहेजी जाएगी।'
              : 'Verification guard: Submitting Status = ACTIVE without complete documentary proof (Evidence Level = VERIFIED_OFFICIAL, dated Publication Date, Official Source Name, and a direct non-homepage document/application URL) will automatically save the record as UNDER_VERIFICATION.'}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Benefit Description *</label>
              <textarea
                rows={2}
                required
                value={formState.benefitDescription}
                onChange={(e) => setFormState({ ...formState, benefitDescription: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Eligibility Summary *</label>
              <textarea
                rows={2}
                required
                value={formState.eligibilitySummary}
                onChange={(e) => setFormState({ ...formState, eligibilitySummary: e.target.value })}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2"
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-[#143d35] text-white font-semibold hover:bg-[#0f3029] transition"
            >
              {editingCode ? (isHindi ? 'बदलाव सहेजें' : 'Save Updates') : (isHindi ? 'योजना जोड़ें' : 'Create Scheme')}
            </button>
            {editingCode && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-full bg-slate-200 dark:bg-slate-700 font-semibold"
              >
                {isHindi ? 'रद्द करें' : 'Cancel'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Subtab 4: Audit Trail */}
      {subTab === 'audit' && (
        <div className="space-y-2.5 max-h-96 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isHindi ? 'कोई ऑडिट लॉग उपलब्ध नहीं है।' : 'No audit logs recorded yet.'}
            </p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-2xl bg-[#f8fafb] dark:bg-[#17251D]/50 border border-slate-200/70 dark:border-[#34483A] text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-[#F3F7F1]">
                    [{log.action}] {log.schemeCode} — {log.schemeName}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatDisplayDate(log.timestamp, isHindi)} • {log.changedBy}
                  </span>
                </div>
                {log.note && <p className="text-slate-600 dark:text-[#B6C5B8]">{log.note}</p>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
