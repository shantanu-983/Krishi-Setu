import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import {
  getCurrentIstDate,
  getOperatorStatusMeta,
  isValidIndianPhone,
} from '../yantraUtils';

const OPERATOR_STATUSES = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'];

export default function YantraProviderOperators({
  provider,
  catalogueData,
  isHindi,
  onOperatorsUpdated,
}) {
  const canManage =
    provider &&
    provider.verificationStatus !== 'SUSPENDED' &&
    provider.verificationStatus !== 'REJECTED';

  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create/Edit Operator Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingOp, setEditingOp] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [experienceYears, setExperienceYears] = useState(1);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState([]);
  const [savingOp, setSavingOp] = useState(false);
  const [editorError, setEditorError] = useState('');

  // Availability & Blocked Dates Modal
  const [availOp, setAvailOp] = useState(null);
  const [nextStatus, setNextStatus] = useState('ACTIVE');
  const [newBlockDate, setNewBlockDate] = useState(getCurrentIstDate());
  const [newBlockReason, setNewBlockReason] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);
  const [availError, setAvailError] = useState('');

  const catalogueItems = Array.isArray(catalogueData?.items) ? catalogueData.items : [];
  const categories = Array.isArray(catalogueData?.categories) ? catalogueData.categories : [];

  const loadOperators = useCallback(
    async (notifyOverview = false) => {
      setLoading(true);
      setError('');
      const res = await api.getYantraOperators();
      if (res.ok && res.data) {
        const list = Array.isArray(res.data.operators) ? res.data.operators : [];
        setOperators(list);
        if (notifyOverview) {
          onOperatorsUpdated?.(list, true);
        }
      } else {
        setError(res.error || (isHindi ? 'ऑपरेटर सूची लोड नहीं हो सकी।' : 'Unable to load operators.'));
      }
      setLoading(false);
    },
    [isHindi, onOperatorsUpdated]
  );

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      if (!active) return;
      setLoading(true);
      setError('');
      const res = await api.getYantraOperators();
      if (!active) return;
      if (res.ok && res.data) {
        setOperators(Array.isArray(res.data.operators) ? res.data.operators : []);
      } else {
        setError(res.error || (isHindi ? 'ऑपरेटर सूची लोड नहीं हो सकी।' : 'Unable to load operators.'));
      }
      setLoading(false);
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [isHindi]);

  useEffect(() => {
    if (!editorOpen && !availOp) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setEditorOpen(false);
        setAvailOp(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [editorOpen, availOp]);

  function openCreateModal() {
    setEditingOp(null);
    setFullName('');
    setPhone('');
    setExperienceYears(2);
    setLicenseNumber('');
    setSelectedSkillIds([]);
    setEditorError('');
    setEditorOpen(true);
  }

  function openEditModal(op) {
    setEditingOp(op);
    setFullName(op.fullName || '');
    setPhone(op.phone || '');
    setExperienceYears(op.experienceYears ?? 0);
    setLicenseNumber('');
    setSelectedSkillIds(
      (op.skilledCatalogueIds || []).map((s) => String(s?._id || s))
    );
    setEditorError('');
    setEditorOpen(true);
  }

  function toggleSkill(itemId) {
    setSelectedSkillIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  }

  function toggleCategorySkills(catCode) {
    const idsInCat = catalogueItems
      .filter((item) => item.category === catCode)
      .map((item) => String(item._id));
    if (idsInCat.length === 0) return;
    const allSelected = idsInCat.every((id) => selectedSkillIds.includes(id));
    setSelectedSkillIds((prev) =>
      allSelected
        ? prev.filter((id) => !idsInCat.includes(id))
        : Array.from(new Set([...prev, ...idsInCat]))
    );
  }

  async function handleSaveOperator(e) {
    e.preventDefault();
    if (!canManage || savingOp) return;
    setEditorError('');

    if (fullName.trim().length < 2) {
      setEditorError(isHindi ? 'ऑपरेटर का नाम कम से कम 2 अक्षरों का हो।' : 'Full name must be at least 2 characters.');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      setEditorError(isHindi ? 'सही 10-अंकीय मोबाइल नंबर दर्ज करें।' : 'Enter a valid 10-digit Indian phone number.');
      return;
    }
    if (selectedSkillIds.length === 0) {
      setEditorError(
        isHindi ? 'कृपया कम से कम 1 मशीन कौशल चुनें।' : 'Please select at least 1 machinery skill.'
      );
      return;
    }

    const payload = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      experienceYears: Number(experienceYears) || 0,
      ...(licenseNumber.trim().length >= 3 ? { licenseNumber: licenseNumber.trim() } : {}),
      skilledCatalogueIds: selectedSkillIds,
    };

    setSavingOp(true);
    const res = editingOp
      ? await api.updateYantraOperator(editingOp._id, payload)
      : await api.createYantraOperator(payload);
    setSavingOp(false);

    if (res.ok && res.data) {
      setEditorOpen(false);
      await loadOperators(true);
    } else {
      setEditorError(res.error || (isHindi ? 'ऑपरेटर सहेजा नहीं जा सका।' : 'Unable to save operator.'));
    }
  }

  function openAvailModal(op) {
    setAvailOp(op);
    setNextStatus(op.status || 'ACTIVE');
    setNewBlockDate(getCurrentIstDate());
    setNewBlockReason('');
    setAvailError('');
  }

  async function handleUpdateStatusOnly(statusValue) {
    if (!availOp || !canManage || savingAvail) return;
    setAvailError('');
    setSavingAvail(true);
    const res = await api.updateYantraOperatorAvailability(availOp._id, { status: statusValue });
    setSavingAvail(false);
    if (res.ok && res.data) {
      setAvailOp(res.data);
      setNextStatus(res.data.status);
      await loadOperators(true);
    } else {
      setAvailError(res.error || (isHindi ? 'स्थिति अपडेट नहीं हो सकी।' : 'Unable to update operator status.'));
    }
  }

  async function handleAddBlockedDate(e) {
    e.preventDefault();
    if (!availOp || !canManage || savingAvail || !newBlockDate) return;
    setAvailError('');
    setSavingAvail(true);
    const res = await api.updateYantraOperatorAvailability(availOp._id, {
      addBlockedDates: [
        {
          date: newBlockDate,
          ...(newBlockReason.trim() ? { reason: newBlockReason.trim() } : {}),
        },
      ],
    });
    setSavingAvail(false);
    if (res.ok && res.data) {
      setAvailOp(res.data);
      setNewBlockReason('');
      await loadOperators(true);
    } else {
      setAvailError(res.error || (isHindi ? 'अवकाश तिथि जोड़ी नहीं जा सकी।' : 'Unable to block date.'));
    }
  }

  async function handleRemoveBlockedDate(dateStr) {
    if (!availOp || !canManage || savingAvail) return;
    setAvailError('');
    setSavingAvail(true);
    const res = await api.updateYantraOperatorAvailability(availOp._id, {
      removeBlockedDates: [dateStr],
    });
    setSavingAvail(false);
    if (res.ok && res.data) {
      setAvailOp(res.data);
      await loadOperators(true);
    } else {
      setAvailError(res.error || (isHindi ? 'तिथि हटाई नहीं जा सकी।' : 'Unable to unblock date.'));
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
            <i className="ri-user-star-line text-[#075B35] dark:text-[#8BCF63]"></i>
            {isHindi ? 'ऑपरेटर व कौशल प्रबंधन' : 'Operator & Skill Management'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#B6C5B8] mt-1">
            {isHindi
              ? 'हर पुष्ट बुकिंग के लिए कम से कम 1 सक्रिय व प्रशिक्षित ऑपरेटर आवश्यक है। लाइसेंस नंबर किसानों से हमेशा गोपनीय रहता है।'
              : 'Every accepted booking requires a verified, active operator with the matching machine skill. License numbers stay private.'}
          </p>
        </div>

        <button
          type="button"
          disabled={!canManage}
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-xs font-extrabold shadow-xs transition flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <i className="ri-user-add-line"></i>
          {isHindi ? 'नया ऑपरेटर जोड़ें' : 'Add Operator'}
        </button>
      </div>

      {!canManage && (
        <div className="rounded-2xl bg-[#fdf3db]/80 dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] px-4 py-3 text-xs font-semibold text-[#8a5500] dark:text-[#F0B429]">
          {isHindi
            ? `खाता स्थिति (${provider?.verificationStatus}) के कारण ऑपरेटर जोड़ना या बदलना अभी प्रतिबंधित है।`
            : `Operator creation and edits are disabled while account status is ${provider?.verificationStatus}.`}
        </div>
      )}

      {error && <ErrorMessage error={error} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}

      {loading ? (
        <LoadingSpinner label={isHindi ? 'ऑपरेटर लोड हो रहे हैं...' : 'Loading operators...'} />
      ) : operators.length === 0 ? (
        <EmptyState
          title={isHindi ? 'अभी कोई ऑपरेटर पंजीकृत नहीं है' : 'No Operators Added Yet'}
          description={
            isHindi
              ? 'मशीन बुकिंग स्वीकार करने के लिए कम से कम एक ऑपरेटर जोड़ें और उनका मशीन कौशल चुनें।'
              : 'Add at least one operator and assign their machinery skills before accepting farmer bookings.'
          }
          actionLabel={canManage ? (isHindi ? 'पहला ऑपरेटर जोड़ें' : 'Add First Operator') : undefined}
          onAction={canManage ? openCreateModal : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {operators.map((op) => {
            const stMeta = getOperatorStatusMeta(op.status, isHindi);
            const skills = Array.isArray(op.skilledCatalogueIds) ? op.skilledCatalogueIds : [];
            const blocked = Array.isArray(op.blockedDates) ? op.blockedDates : [];

            return (
              <div
                key={op._id}
                className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 flex flex-col justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                        {op.fullName}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                        📞 {op.phone} • {op.experienceYears ?? 0}{' '}
                        {isHindi ? 'वर्ष अनुभव' : 'yrs experience'}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${stMeta.badgeClass}`}
                    >
                      {stMeta.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`px-2.5 py-1 rounded-lg font-semibold ${
                        op.hasLicenseOnFile
                          ? 'bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63]'
                          : 'bg-slate-100 dark:bg-[#101B16] text-slate-500 dark:text-[#B6C5B8]'
                      }`}
                    >
                      <i className="ri-shield-user-line mr-1"></i>
                      {op.hasLicenseOnFile
                        ? isHindi
                          ? 'लाइसेंस दर्ज (गोपनीय)'
                          : 'License On File (Private)'
                        : isHindi
                          ? 'लाइसेंस दर्ज नहीं'
                          : 'No License Number Entered'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-[#B6C5B8] block mb-1.5">
                      {isHindi ? 'मशीन संचालन कौशल:' : 'Machine Skills:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((s, idx) => (
                        <span
                          key={s?._id || idx}
                          className="px-2.5 py-1 rounded-lg bg-[#f6faf3] dark:bg-[#101B16] border border-[#d9ead3] dark:border-[#34483A] text-[11px] font-semibold text-slate-700 dark:text-[#B6C5B8]"
                        >
                          {isHindi && s?.nameHi ? s.nameHi : s?.nameEn || s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {blocked.length > 0 && (
                    <div className="text-[11px] text-amber-800 dark:text-[#F0B429] bg-[#fdf3db]/60 dark:bg-[#2A2416] rounded-xl px-3 py-2 border border-[#f4dfaa] dark:border-[#4b3e1d]">
                      <strong>{isHindi ? 'ब्लॉक / अवकाश तिथियां:' : 'Blocked Dates:'}</strong>{' '}
                      {blocked
                        .slice(0, 4)
                        .map((b) => (b.reason ? `${b.date} (${b.reason})` : b.date))
                        .join(', ')}
                      {blocked.length > 4 ? ` (+${blocked.length - 4})` : ''}
                    </div>
                  )}
                </div>

                {canManage && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#edf8e4] dark:border-[#34483A]">
                    <button
                      type="button"
                      onClick={() => openEditModal(op)}
                      className="px-3.5 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:bg-[#edf8e4]/60"
                    >
                      <i className="ri-edit-line mr-1"></i>
                      {isHindi ? 'विवरण संपादित करें' : 'Edit Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openAvailModal(op)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#f6faf3] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-slate-800 dark:text-[#F3F7F1] hover:opacity-90"
                    >
                      <i className="ri-calendar-event-line mr-1"></i>
                      {isHindi ? 'स्थिति व अवकाश तिथियां' : 'Status & Blocked Dates'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Operator Modal */}
      {editorOpen &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-operator-editor-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setEditorOpen(false);
              }}
            >
              <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3]/95 dark:bg-[#17251D]/95 border-b border-[#d9ead3] dark:border-[#34483A]">
                  <h4
                    id="yantra-operator-editor-title"
                    className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {editingOp
                      ? isHindi
                        ? 'ऑपरेटर विवरण संपादित करें'
                        : 'Edit Operator'
                      : isHindi
                        ? 'नया ऑपरेटर जोड़ें'
                        : 'Add New Operator'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <form onSubmit={handleSaveOperator} className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                        {isHindi ? 'पूरा नाम *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                        {isHindi ? 'मोबाइल नंबर (10 अंक) *' : 'Mobile Number (10 digits) *'}
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                        {isHindi ? 'अनुभव (वर्ष)' : 'Experience (Years)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                        {isHindi ? 'लाइसेंस नंबर (वैकल्पिक व गोपनीय)' : 'License Number (Optional & Private)'}
                      </label>
                      <input
                        type="text"
                        maxLength={50}
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder={
                          editingOp?.hasLicenseOnFile
                            ? isHindi
                              ? 'नया डालने पर ही बदलेगा'
                              : 'Leave blank to keep existing'
                            : 'e.g. UP32-2020...'
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] text-sm"
                      />
                    </div>
                  </div>

                  {/* Machinery Skills Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8]">
                      {isHindi ? 'मशीन कौशल चुनें (कम से कम 1) *' : 'Select Machinery Skills (at least 1) *'}
                    </label>
                    <div className="max-h-60 overflow-y-auto rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-3 space-y-3">
                      {categories.map((cat) => {
                        const items = catalogueItems.filter((i) => i.category === cat.code);
                        if (items.length === 0) return null;
                        return (
                          <div key={cat.code} className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-extrabold text-[#075B35] dark:text-[#8BCF63] uppercase">
                                {isHindi ? cat.nameHi : cat.nameEn}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleCategorySkills(cat.code)}
                                className="text-[11px] font-bold text-slate-500 hover:text-[#075B35]"
                              >
                                {isHindi ? 'सभी चुनें/हटाएं' : 'Toggle All'}
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {items.map((item) => {
                                const id = String(item._id);
                                const checked = selectedSkillIds.includes(id);
                                return (
                                  <label
                                    key={id}
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                      checked
                                        ? 'border-[#65B832] bg-[#edf8e4]/70 dark:bg-[#1E3025]'
                                        : 'border-slate-200 dark:border-[#34483A]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleSkill(id)}
                                      className="accent-[#075B35]"
                                    />
                                    <span className="truncate">
                                      {isHindi ? item.nameHi : item.nameEn}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {editorError && <ErrorMessage error={editorError} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold"
                    >
                      {isHindi ? 'रद्द करें' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingOp}
                      className="px-5 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-xs font-extrabold"
                    >
                      {savingOp
                        ? isHindi ? 'सहेजा जा रहा...' : 'Saving...'
                        : isHindi ? 'सहेजें' : 'Save Operator'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}

      {/* Operator Availability & Blocked Dates Modal */}
      {availOp &&
        (() => {
          const blocked = Array.isArray(availOp.blockedDates) ? availOp.blockedDates : [];
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-operator-avail-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setAvailOp(null);
              }}
            >
              <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3] dark:bg-[#17251D] border-b border-[#d9ead3] dark:border-[#34483A]">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#075B35] dark:text-[#8BCF63] block">
                      {isHindi ? 'ऑपरेटर उपलब्धता' : 'Operator Availability'}
                    </span>
                    <h4 id="yantra-operator-avail-title" className="text-base font-extrabold">
                      {availOp.fullName}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAvailOp(null)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <div className="p-5 space-y-5 text-xs">
                  {/* Status Switcher */}
                  <div className="space-y-2">
                    <label className="font-bold text-slate-700 dark:text-[#B6C5B8] block">
                      {isHindi ? 'कार्य स्थिति बदलें' : 'Operator Status'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {OPERATOR_STATUSES.map((st) => {
                        const meta = getOperatorStatusMeta(st, isHindi);
                        const active = nextStatus === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={savingAvail}
                            onClick={() => handleUpdateStatusOnly(st)}
                            className={`px-3.5 py-2 rounded-xl font-bold border transition ${
                              active
                                ? 'bg-[#075B35] text-white border-[#075B35]'
                                : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Add Blocked Date */}
                  <form onSubmit={handleAddBlockedDate} className="space-y-2 pt-3 border-t border-[#d9ead3] dark:border-[#34483A]">
                    <label className="font-bold text-slate-700 dark:text-[#B6C5B8] block">
                      {isHindi ? 'अवकाश / अनुपलब्ध तिथि जोड़ें' : 'Block Leave / Unavailable Date'}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        required
                        min={getCurrentIstDate()}
                        value={newBlockDate}
                        onChange={(e) => setNewBlockDate(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                      <input
                        type="text"
                        maxLength={200}
                        value={newBlockReason}
                        onChange={(e) => setNewBlockReason(e.target.value)}
                        placeholder={isHindi ? 'कारण (वैकल्पिक)' : 'Reason (optional)'}
                        className="px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingAvail}
                      className="px-4 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white font-bold"
                    >
                      {isHindi ? 'तिथि ब्लॉक करें' : 'Add Blocked Date'}
                    </button>
                  </form>

                  {/* Existing Blocked Dates */}
                  <div className="space-y-2 pt-2">
                    <span className="font-bold text-slate-700 dark:text-[#B6C5B8] block">
                      {isHindi ? 'दर्ज अवकाश तिथियां' : 'Blocked Dates List'}
                    </span>
                    {blocked.length === 0 ? (
                      <p className="text-slate-500 italic">
                        {isHindi ? 'कोई तिथि ब्लॉक नहीं है।' : 'No blocked dates configured.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {blocked.map((entry) => (
                          <div
                            key={entry.date}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] px-3 py-2"
                          >
                            <div>
                              <strong>{entry.date}</strong>
                              {entry.reason && (
                                <span className="text-slate-500 dark:text-[#B6C5B8] ml-2">
                                  • {entry.reason}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={savingAvail}
                              onClick={() => handleRemoveBlockedDate(entry.date)}
                              className="text-rose-700 dark:text-rose-300 font-bold hover:underline"
                            >
                              {isHindi ? 'हटाएं' : 'Unblock'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {availError && <ErrorMessage error={availError} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}
    </div>
  );
}
