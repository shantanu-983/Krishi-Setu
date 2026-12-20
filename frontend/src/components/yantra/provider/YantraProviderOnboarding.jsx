import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import {
  YANTRA_KYC_MIMES,
  formatIstTimestamp,
  getKycDocTypeLabel,
  getKycReadinessSummary,
  getProviderVerificationMeta,
  isValidIndianPhone,
  isValidIndianPin,
  validateUploadFile,
} from '../yantraUtils';

const KYC_DOC_TYPES = ['IDENTITY_ID', 'CHC_REGISTRATION', 'MACHINERY_RC', 'ADDRESS_PROOF', 'OTHER'];

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function YantraProviderOnboarding({
  user,
  provider,
  isHindi,
  onProviderChanged,
}) {
  const isNew = !provider;
  const isSuspended = provider?.verificationStatus === 'SUSPENDED';
  const isVerified = provider?.verificationStatus === 'VERIFIED';
  const isRejected = provider?.verificationStatus === 'REJECTED';
  const canDeleteKyc = provider && !isVerified && !isSuspended;

  // Profile / Registration Form State
  const [providerType, setProviderType] = useState(provider?.providerType || 'INDIVIDUAL_OWNER');
  const [ownerOrBusinessName, setOwnerOrBusinessName] = useState(
    provider?.ownerOrBusinessName || user?.name || ''
  );
  const [contactPhone, setContactPhone] = useState(provider?.contactPhone || user?.phone || '');
  const [altPhone, setAltPhone] = useState(provider?.altPhone || '');
  const [line1, setLine1] = useState(provider?.address?.line1 || '');
  const [stateVal, setStateVal] = useState(provider?.address?.state || user?.state || '');
  const [districtVal, setDistrictVal] = useState(provider?.address?.district || user?.district || '');
  const [tehsilVal, setTehsilVal] = useState(provider?.address?.tehsil || user?.tehsil || '');
  const [villageVal, setVillageVal] = useState(provider?.address?.village || user?.villageName || '');
  const [pinCode, setPinCode] = useState(provider?.address?.pinCode || user?.pinCode || '');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(provider?.serviceRadiusKm ?? 25);

  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // KYC Vault State
  const [kycDocs, setKycDocs] = useState(provider?.kycDocuments || []);
  const [loadingKyc, setLoadingKyc] = useState(false);
  const [kycError, setKycError] = useState('');
  const [kycDocType, setKycDocType] = useState('IDENTITY_ID');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState('');
  const fileInputRef = useRef(null);

  // Private KYC Preview Modal (Blob URL strictly revoked on close/unmount)
  const [previewDoc, setPreviewDoc] = useState(null); // { doc, blobUrl, mimeType }
  const [loadingPreviewId, setLoadingPreviewId] = useState('');
  const previewUrlRef = useRef(null);

  // Resubmission State
  const [resubmitNote, setResubmitNote] = useState('');
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitMsg, setResubmitMsg] = useState('');

  const revokeActivePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeActivePreviewUrl();
    };
  }, [revokeActivePreviewUrl]);

  // Escape key closes KYC preview modal
  useEffect(() => {
    if (!previewDoc) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        revokeActivePreviewUrl();
        setPreviewDoc(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [previewDoc, revokeActivePreviewUrl]);

  // Sync form fields when provider prop refreshes
  useEffect(() => {
    if (!provider) return;
    setProviderType(provider.providerType || 'INDIVIDUAL_OWNER');
    setOwnerOrBusinessName(provider.ownerOrBusinessName || '');
    setContactPhone(provider.contactPhone || '');
    setAltPhone(provider.altPhone || '');
    setLine1(provider.address?.line1 || '');
    setStateVal(provider.address?.state || '');
    setDistrictVal(provider.address?.district || '');
    setTehsilVal(provider.address?.tehsil || '');
    setVillageVal(provider.address?.village || '');
    setPinCode(provider.address?.pinCode || '');
    setServiceRadiusKm(provider.serviceRadiusKm ?? 25);
    if (Array.isArray(provider.kycDocuments)) {
      setKycDocs(provider.kycDocuments);
    }
  }, [provider]);

  // Pan-India States
  useEffect(() => {
    let active = true;
    api.getStates().then((res) => {
      if (active && res.ok && Array.isArray(res.data?.states)) {
        setStatesList(res.data.states);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Districts for State
  useEffect(() => {
    let active = true;
    if (!stateVal) {
      return () => {
        active = false;
      };
    }
    api.getDistricts(stateVal).then((res) => {
      if (active && res.ok && Array.isArray(res.data?.districts)) {
        setDistrictsList(res.data.districts);
      }
    });
    return () => {
      active = false;
    };
  }, [stateVal]);

  // Sub-Districts for District
  useEffect(() => {
    let active = true;
    if (!stateVal || !districtVal) {
      return () => {
        active = false;
      };
    }
    api.getSubDistricts(stateVal, districtVal).then((res) => {
      if (active && res.ok && Array.isArray(res.data?.subDistricts)) {
        setSubDistrictsList(res.data.subDistricts);
      }
    });
    return () => {
      active = false;
    };
  }, [stateVal, districtVal]);

  const refreshKycList = useCallback(async () => {
    if (!provider) return;
    setLoadingKyc(true);
    setKycError('');
    const res = await api.listMyYantraKycDocuments();
    if (res.ok && Array.isArray(res.data?.documents)) {
      setKycDocs(res.data.documents);
    } else if (!res.ok) {
      setKycError(res.error || (isHindi ? 'KYC दस्तावेज़ लोड नहीं हो सके।' : 'Unable to load KYC documents.'));
    }
    setLoadingKyc(false);
  }, [provider, isHindi]);

  useEffect(() => {
    if (provider && (!provider.kycDocuments || provider.kycDocuments.length === 0)) {
      const timer = setTimeout(() => {
        refreshKycList();
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [provider, refreshKycList]);

  async function handleSubmitProfile(e) {
    e.preventDefault();
    if (isSuspended || savingProfile) return;
    setProfileError('');
    setProfileSuccess('');

    if (ownerOrBusinessName.trim().length < 2) {
      setProfileError(
        isHindi ? 'कृपया मालिक या केंद्र का नाम कम से कम 2 अक्षरों में लिखें।' : 'Owner or business name must be at least 2 characters.'
      );
      return;
    }
    if (!isValidIndianPhone(contactPhone)) {
      setProfileError(
        isHindi ? 'कृपया सही 10-अंकीय भारतीय मोबाइल नंबर (6-9 से शुरू) दर्ज करें।' : 'Please enter a valid 10-digit Indian contact phone.'
      );
      return;
    }
    if (altPhone.trim() && !isValidIndianPhone(altPhone)) {
      setProfileError(
        isHindi ? 'वैकल्पिक मोबाइल नंबर 10 अंकों का होना चाहिए।' : 'Alternate phone must be a valid 10-digit Indian mobile number.'
      );
      return;
    }
    if (line1.trim().length < 3) {
      setProfileError(
        isHindi ? 'कृपया पता (कम से कम 3 अक्षर) दर्ज करें।' : 'Street/house address line 1 must be at least 3 characters.'
      );
      return;
    }
    if (!stateVal || !districtVal) {
      setProfileError(isHindi ? 'कृपया राज्य और जिला चुनें।' : 'Please select State and District.');
      return;
    }
    if (!isValidIndianPin(pinCode)) {
      setProfileError(isHindi ? 'कृपया सही 6-अंकीय पिन कोड दर्ज करें।' : 'Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    const payload = {
      providerType,
      ownerOrBusinessName: ownerOrBusinessName.trim(),
      contactPhone: contactPhone.trim(),
      ...(altPhone.trim() ? { altPhone: altPhone.trim() } : {}),
      address: {
        line1: line1.trim(),
        state: stateVal,
        district: districtVal,
        ...(tehsilVal ? { tehsil: tehsilVal } : {}),
        ...(villageVal.trim() ? { village: villageVal.trim() } : {}),
        pinCode: pinCode.trim(),
      },
      serviceRadiusKm: Number(serviceRadiusKm) || 25,
    };

    setSavingProfile(true);
    const res = isNew
      ? await api.registerYantraProvider(payload)
      : await api.updateMyYantraProvider(payload);
    setSavingProfile(false);

    if (res.ok && res.data) {
      setProfileSuccess(
        isNew
          ? isHindi
            ? 'प्रदाता पंजीकरण हो गया! अब नीचे KYC दस्तावेज़ अपलोड करें।'
            : 'Provider registered! Please upload required KYC documents below for verification.'
          : isHindi
            ? 'प्रदाता प्रोफ़ाइल सफलतापूर्वक अपडेट की गई।'
            : 'Provider profile updated successfully.'
      );
      onProviderChanged?.(res.data);
    } else {
      setProfileError(res.error || (isHindi ? 'प्रोफ़ाइल सहेजी नहीं जा सकी।' : 'Unable to save provider profile.'));
    }
  }

  async function handleUploadKyc(e) {
    e.preventDefault();
    if (!provider || isSuspended || uploadingKyc) return;
    setKycError('');

    const check = validateUploadFile(selectedFile, YANTRA_KYC_MIMES, undefined, isHindi);
    if (!check.valid) {
      setKycError(check.error);
      return;
    }

    setUploadingKyc(true);
    const res = await api.uploadMyYantraKycDocument(kycDocType, selectedFile);
    setUploadingKyc(false);

    if (res.ok && res.data) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await refreshKycList();
      onProviderChanged?.();
    } else {
      setKycError(res.error || (isHindi ? 'दस्तावेज़ अपलोड विफल रहा।' : 'KYC document upload failed.'));
    }
  }

  async function handlePreviewKyc(doc) {
    if (!doc?.docId || loadingPreviewId) return;
    setKycError('');
    setLoadingPreviewId(doc.docId);
    const res = await api.fetchMyYantraKycDocumentBlob(doc.docId);
    setLoadingPreviewId('');

    if (res.ok && res.data?.blob) {
      revokeActivePreviewUrl();
      const blobUrl = URL.createObjectURL(res.data.blob);
      previewUrlRef.current = blobUrl;
      setPreviewDoc({
        doc,
        blobUrl,
        mimeType: res.data.mimeType || doc.mimeType,
      });
    } else {
      setKycError(res.error || (isHindi ? 'दस्तावेज़ लोड नहीं हो सका।' : 'Unable to open private KYC document.'));
    }
  }

  async function handleDeleteKyc(docId) {
    if (!canDeleteKyc || deletingDocId) return;
    setKycError('');
    setDeletingDocId(docId);
    const res = await api.deleteMyYantraKycDocument(docId);
    setDeletingDocId('');

    if (res.ok) {
      await refreshKycList();
      onProviderChanged?.();
    } else {
      setKycError(res.error || (isHindi ? 'दस्तावेज़ हटाया नहीं जा सका।' : 'Unable to delete KYC document.'));
    }
  }

  async function handleResubmit() {
    if (!isRejected || resubmitting) return;
    setProfileError('');
    setResubmitMsg('');
    setResubmitting(true);
    const res = await api.resubmitYantraProvider({
      ...(resubmitNote.trim() ? { note: resubmitNote.trim() } : {}),
    });
    setResubmitting(false);

    if (res.ok && res.data) {
      setResubmitNote('');
      setResubmitMsg(
        isHindi
          ? 'आवेदन पुनः सत्यापन के लिए भेज दिया गया है।'
          : 'Application resubmitted for administrator verification.'
      );
      onProviderChanged?.(res.data);
    } else {
      setProfileError(res.error || (isHindi ? 'पुनः सबमिशन विफल रहा।' : 'Resubmission failed.'));
    }
  }

  const verificationMeta = provider
    ? getProviderVerificationMeta(provider.verificationStatus, isHindi)
    : null;
  const kycReadiness = getKycReadinessSummary(providerType, kycDocs, isHindi);

  return (
    <div className="space-y-6">
      {/* Status Banner when profile exists */}
      {provider && (
        <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] block">
                {isHindi ? 'प्रदाता सत्यापन स्थिति' : 'Provider Verification Status'}
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] mt-0.5">
                {provider.ownerOrBusinessName}
              </h3>
            </div>
            <span
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${verificationMeta.badgeClass}`}
            >
              <i className={verificationMeta.icon}></i>
              {verificationMeta.label}
            </span>
          </div>

          {provider.verificationStatus === 'PENDING' && (
            <div className="rounded-2xl bg-[#fdf3db]/70 dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] px-4 py-3 text-xs text-[#8a5500] dark:text-[#F0B429] space-y-1">
              <p className="font-bold">
                {isHindi
                  ? 'आपका प्रदाता आवेदन प्रशासकीय जांच में है।'
                  : 'Your provider profile is awaiting administrator verification.'}
              </p>
              <p>
                {kycReadiness.ready
                  ? isHindi
                    ? 'आवश्यक KYC दस्तावेज़ अपलोड हो चुके हैं। जब तक सत्यापन पूर्ण नहीं होता, आप नीचे ऑपरेटर जोड़ सकते हैं।'
                    : 'Required KYC documents are submitted. While verification is pending, you may set up operators in advance.'
                  : isHindi
                    ? `सत्यापन से पहले आवश्यक KYC दस्तावेज़ अपलोड करें: ${kycReadiness.missingLabels.join(', ')}`
                    : `Please upload required KYC documents before verification: ${kycReadiness.missingLabels.join(', ')}`}
              </p>
            </div>
          )}

          {isRejected && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 space-y-3">
              <div className="text-xs text-rose-800 dark:text-rose-200 space-y-1">
                <p className="font-extrabold">
                  {isHindi ? 'अस्वीकृति कारण:' : 'Rejection Reason:'}
                </p>
                <p>{provider.rejectionReason || (isHindi ? 'कोई विवरण नहीं दिया गया।' : 'No reason specified.')}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={resubmitNote}
                  onChange={(e) => setResubmitNote(e.target.value)}
                  maxLength={500}
                  placeholder={isHindi ? 'पुनः सबमिशन टिप्पणी (वैकल्पिक)' : 'Resubmission note (optional)'}
                  className="flex-1 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#101B16] text-xs"
                />
                <button
                  type="button"
                  disabled={resubmitting || !kycReadiness.ready}
                  onClick={handleResubmit}
                  className="px-4 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-xs font-extrabold transition shrink-0"
                >
                  {resubmitting
                    ? isHindi ? 'भेजा जा रहा है...' : 'Resubmitting...'
                    : isHindi ? 'सत्यापन के लिए पुनः भेजें' : 'Resubmit for Verification'}
                </button>
              </div>
              {!kycReadiness.ready && (
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {isHindi
                    ? `पुनः भेजने के लिए आवश्यक KYC अपलोड करें: ${kycReadiness.missingLabels.join(', ')}`
                    : `Upload required KYC before resubmitting: ${kycReadiness.missingLabels.join(', ')}`}
                </p>
              )}
            </div>
          )}

          {isSuspended && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 px-4 py-3 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <p className="font-extrabold">
                {isHindi ? 'यह प्रदाता खाता निलंबित है।' : 'This provider account is currently SUSPENDED.'}
              </p>
              <p>
                <strong>{isHindi ? 'कारण:' : 'Reason:'}</strong>{' '}
                {provider.suspensionReason || (isHindi ? 'कृपया प्रशासक से संपर्क करें।' : 'Contact Krishi Setu administration.')}
              </p>
            </div>
          )}

          {resubmitMsg && (
            <p className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63]">{resubmitMsg}</p>
          )}
        </div>
      )}

      {/* Main Profile / Registration Form */}
      <form
        onSubmit={handleSubmitProfile}
        className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 space-y-5 shadow-2xs"
      >
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
            <i className="ri-store-3-line text-[#075B35] dark:text-[#8BCF63]"></i>
            {isNew
              ? isHindi
                ? 'कृषि यंत्र प्रदाता के रूप में पंजीकरण करें'
                : 'Register as a Machinery Provider'
              : isHindi
                ? 'प्रदाता प्रोफ़ाइल विवरण'
                : 'Provider Business & Contact Profile'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#B6C5B8] mt-1">
            {isNew
              ? isHindi
                ? 'व्यक्तिगत मशीन मालिक या कस्टम हायरिंग केंद्र (CHC) अपने मौजूदा कृषि सेतु खाते से पंजीकरण कर सकते हैं।'
                : 'Individual machinery owners and Custom Hiring Centres (CHCs) onboard using their existing Krishi Setu account.'
              : isVerified
                ? isHindi
                  ? 'ध्यान दें: व्यवसाय प्रकार, नाम या पता बदलने पर खाता पुनः सत्यापन (PENDING) में जाएगा।'
                  : 'Note: Updating business type, legal name, or address requires admin re-verification (PENDING).'
                : isHindi
                  ? 'अपने सेवा क्षेत्र और संपर्क जानकारी की जांच व सुधार करें।'
                  : 'Review and keep your business details and service area accurate.'}
          </p>
        </div>

        <fieldset disabled={isSuspended || savingProfile} className="space-y-4 disabled:opacity-75">
          {/* Provider Type */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-2">
              {isHindi ? 'प्रदाता श्रेणी *' : 'Provider Type *'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  val: 'INDIVIDUAL_OWNER',
                  title: isHindi ? 'व्यक्तिगत मशीन मालिक' : 'Individual Machinery Owner',
                  desc: isHindi ? 'ट्रैक्टर/यंत्र मालिक (पहचान पत्र अनिवार्य)' : 'Own tractor/implement owner (Identity ID required)',
                },
                {
                  val: 'RENTAL_BUSINESS',
                  title: isHindi ? 'कस्टम हायरिंग केंद्र / किराया व्यवसाय' : 'Rental Business / Custom Hiring Centre',
                  desc: isHindi ? 'CHC या किराया फर्म (पहचान पत्र + CHC पंजीकरण अनिवार्य)' : 'CHC / Firm (Identity ID + CHC Registration required)',
                },
              ].map((opt) => (
                <label
                  key={opt.val}
                  className={`cursor-pointer rounded-2xl border p-3.5 flex items-start gap-3 transition ${
                    providerType === opt.val
                      ? 'border-[#075B35] bg-[#edf8e4]/70 dark:bg-[#1E3025] dark:border-[#65B832]'
                      : 'border-[#d9ead3] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]'
                  }`}
                >
                  <input
                    type="radio"
                    name="providerType"
                    value={opt.val}
                    checked={providerType === opt.val}
                    onChange={() => setProviderType(opt.val)}
                    className="mt-1 accent-[#075B35]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-[#F3F7F1]">{opt.title}</div>
                    <div className="text-[11px] text-slate-600 dark:text-[#B6C5B8] mt-0.5">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'मालिक / कस्टम हायरिंग केंद्र का नाम *' : 'Owner / Business Name *'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={ownerOrBusinessName}
                onChange={(e) => setOwnerOrBusinessName(e.target.value)}
                placeholder={isHindi ? 'जैसे: रामपाल कृषि सेवा केंद्र' : 'e.g. Rampal Agro Custom Hiring Centre'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'सेवा दायरा (किमी)' : 'Service Radius (km)'}
              </label>
              <input
                type="number"
                min={1}
                max={150}
                value={serviceRadiusKm}
                onChange={(e) => setServiceRadiusKm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'मुख्य मोबाइल नंबर *' : 'Contact Phone *'}
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit mobile"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'वैकल्पिक मोबाइल नंबर' : 'Alternate Phone'}
              </label>
              <input
                type="tel"
                maxLength={10}
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value.replace(/\D/g, ''))}
                placeholder={isHindi ? 'वैकल्पिक' : 'Optional'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'पिन कोड (6 अंक) *' : 'PIN Code (6 digits) *'}
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 226001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
              {isHindi ? 'पूरा पता (मकान / गली / मुख्य मार्ग) *' : 'Address Line 1 *'}
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={250}
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder={isHindi ? 'जैसे: पंचायत भवन के पास, मुख्य सड़क' : 'e.g. Near Krishi Upaj Mandi Road'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'राज्य / केंद्रशासित प्रदेश *' : 'State / UT *'}
              </label>
              <select
                required
                value={stateVal}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next === stateVal) return;
                  setStateVal(next);
                  setDistrictVal('');
                  setTehsilVal('');
                  setDistrictsList([]);
                  setSubDistrictsList([]);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              >
                <option value="">{isHindi ? 'राज्य चुनें' : 'Select State'}</option>
                {statesList.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'जिला *' : 'District *'}
              </label>
              <select
                required
                disabled={!stateVal}
                value={districtVal}
                onChange={(e) => {
                  setDistrictVal(e.target.value);
                  setTehsilVal('');
                  setSubDistrictsList([]);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm disabled:opacity-60"
              >
                <option value="">{isHindi ? 'जिला चुनें' : 'Select District'}</option>
                {districtsList.map((d) => {
                  const name = typeof d === 'string' ? d : d.name;
                  return (
                    <option key={d.code || name} value={name}>
                      {name}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'तहसील / उप-जिला' : 'Tehsil / Sub-district'}
              </label>
              {subDistrictsList.length > 0 ? (
                <select
                  value={tehsilVal}
                  onChange={(e) => setTehsilVal(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
                >
                  <option value="">{isHindi ? 'वैकल्पिक' : 'Optional'}</option>
                  {subDistrictsList.map((sd) => {
                    const name = typeof sd === 'string' ? sd : sd.name;
                    return (
                      <option key={sd.code || name} value={name}>
                        {name}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <input
                  type="text"
                  value={tehsilVal}
                  onChange={(e) => setTehsilVal(e.target.value)}
                  placeholder={isHindi ? 'वैकल्पिक' : 'Optional'}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                {isHindi ? 'गांव / कस्बा' : 'Village / Town'}
              </label>
              <input
                type="text"
                value={villageVal}
                onChange={(e) => setVillageVal(e.target.value)}
                placeholder={isHindi ? 'वैकल्पिक' : 'Optional'}
                className="w-full px-3 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm"
              />
            </div>
          </div>

          {profileError && <ErrorMessage error={profileError} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}
          {profileSuccess && (
            <div className="rounded-xl bg-[#edf8e4] dark:bg-[#1E3025] border border-[#cde7bd] dark:border-[#34483A] px-4 py-2.5 text-xs font-bold text-[#075B35] dark:text-[#8BCF63]">
              {profileSuccess}
            </div>
          )}

          {!isSuspended && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-sm font-extrabold shadow-xs transition flex items-center gap-2"
              >
                {savingProfile && <i className="ri-loader-4-line animate-spin"></i>}
                {isNew
                  ? isHindi
                    ? 'प्रदाता पंजीकरण जमा करें'
                    : 'Submit Provider Registration'
                  : isHindi
                    ? 'प्रोफ़ाइल सहेजें'
                    : 'Save Profile Changes'}
              </button>
            </div>
          )}
        </fieldset>
      </form>

      {/* Private KYC Vault (Only once Provider Profile is created) */}
      {provider && (
        <section className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <i className="ri-shield-keyhole-line text-[#075B35] dark:text-[#8BCF63]"></i>
                {isHindi ? 'गोपनीय KYC दस्तावेज़ वॉल्ट' : 'Private KYC Document Vault'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#B6C5B8] mt-1">
                {isHindi
                  ? 'स्वीकृत प्रकार: JPG, PNG, PDF (अधिकतम 2 MB प्रति फ़ाइल)। ये दस्तावेज़ सार्वजनिक गैलरी में कभी नहीं दिखते।'
                  : 'Accepted formats: JPG, PNG, PDF (max 2 MB per file). Files are stored privately and never exposed via public URLs.'}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                kycReadiness.ready
                  ? 'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]'
                  : 'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]'
              }`}
            >
              {kycReadiness.ready
                ? isHindi
                  ? 'अनिवार्य KYC पूर्ण'
                  : 'Required KYC Submitted'
                : isHindi
                  ? `बकाया: ${kycReadiness.missingLabels.join(', ')}`
                  : `Missing: ${kycReadiness.missingLabels.join(', ')}`}
            </span>
          </div>

          {!isSuspended && (
            <form
              onSubmit={handleUploadKyc}
              className="rounded-2xl bg-[#f6faf3] dark:bg-[#101B16] border border-[#d9ead3] dark:border-[#34483A] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'दस्तावेज़ प्रकार' : 'Document Type'}
                </label>
                <select
                  value={kycDocType}
                  onChange={(e) => setKycDocType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] text-xs sm:text-sm"
                >
                  {KYC_DOC_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {getKycDocTypeLabel(dt, isHindi)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'फ़ाइल चुनें (JPG / PNG / PDF, ≤ 2 MB)' : 'Select File (JPG / PNG / PDF, ≤ 2 MB)'}
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 dark:text-[#B6C5B8] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#edf8e4] file:text-[#075B35] file:font-bold"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={uploadingKyc || !selectedFile}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-xs font-extrabold transition flex items-center justify-center gap-1.5"
                >
                  {uploadingKyc && <i className="ri-loader-4-line animate-spin"></i>}
                  {uploadingKyc
                    ? isHindi ? 'अपलोड हो रहा है...' : 'Uploading...'
                    : isHindi ? 'KYC अपलोड करें' : 'Upload Document'}
                </button>
              </div>
            </form>
          )}

          {kycError && <ErrorMessage error={kycError} title={isHindi ? 'KYC त्रुटि' : 'KYC Notice'} />}

          {loadingKyc ? (
            <LoadingSpinner label={isHindi ? 'KYC सूची लोड हो रही है...' : 'Loading KYC documents...'} />
          ) : kycDocs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#B6C5B8] italic">
              {isHindi
                ? 'अभी कोई KYC दस्तावेज़ अपलोड नहीं हुआ है।'
                : 'No KYC documents uploaded yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {kycDocs.map((doc) => (
                <div
                  key={doc.docId}
                  className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63] truncate">
                      {getKycDocTypeLabel(doc.docType, isHindi)}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-[#F3F7F1] truncate">
                      {doc.originalName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                      {doc.mimeType} • {formatFileSize(doc.sizeBytes)} •{' '}
                      {formatIstTimestamp(doc.uploadedAt, isHindi)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={loadingPreviewId === doc.docId}
                      onClick={() => handlePreviewKyc(doc)}
                      className="px-3 py-1.5 rounded-xl bg-[#e7f3fe] dark:bg-[#152626] text-[#0D5C8A] dark:text-[#8FD1FA] text-xs font-bold hover:opacity-90"
                    >
                      {loadingPreviewId === doc.docId
                        ? isHindi ? 'खुल रहा...' : 'Opening...'
                        : isHindi ? 'देखें' : 'Preview'}
                    </button>
                    {canDeleteKyc && (
                      <button
                        type="button"
                        disabled={deletingDocId === doc.docId}
                        onClick={() => handleDeleteKyc(doc.docId)}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        {deletingDocId === doc.docId
                          ? '...'
                          : isHindi ? 'हटाएं' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Authenticated Private KYC Document Blob Preview Modal */}
      {previewDoc &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-kyc-preview-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  revokeActivePreviewUrl();
                  setPreviewDoc(null);
                }
              }}
            >
              <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#f6faf3] dark:bg-[#17251D] border-b border-[#d9ead3] dark:border-[#34483A]">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase text-[#075B35] dark:text-[#8BCF63] block">
                      {getKycDocTypeLabel(previewDoc.doc.docType, isHindi)}
                    </span>
                    <h4
                      id="yantra-kyc-preview-title"
                      className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1] truncate"
                    >
                      {previewDoc.doc.originalName}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={previewDoc.blobUrl}
                      download={previewDoc.doc.originalName}
                      className="px-3 py-1.5 rounded-xl bg-[#075B35] text-white text-xs font-bold"
                    >
                      {isHindi ? 'डाउनलोड' : 'Download'}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        revokeActivePreviewUrl();
                        setPreviewDoc(null);
                      }}
                      aria-label={isHindi ? 'बंद करें' : 'Close preview'}
                      className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] text-slate-600 dark:text-[#B6C5B8]"
                    >
                      <i className="ri-close-line text-lg"></i>
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-auto p-4 bg-slate-900/5 dark:bg-black/30 flex items-center justify-center min-h-[320px]">
                  {previewDoc.mimeType?.includes('pdf') ? (
                    <iframe
                      src={previewDoc.blobUrl}
                      title={previewDoc.doc.originalName}
                      className="w-full h-[65vh] rounded-xl border border-[#d9ead3] bg-white"
                    />
                  ) : (
                    <img
                      src={previewDoc.blobUrl}
                      alt={previewDoc.doc.originalName}
                      className="max-w-full max-h-[65vh] object-contain rounded-xl shadow-sm"
                    />
                  )}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}
    </div>
  );
}
