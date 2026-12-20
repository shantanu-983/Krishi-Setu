import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import EmptyState from '../../common/EmptyState';
import { YantraMachineMedia } from '../YantraMedia';
import {
  YANTRA_LISTING_IMAGE_MIMES,
  formatInr,
  getListingApprovalMeta,
  getLocationTrustMeta,
  getPricingUnitMeta,
  isValidIndianPin,
  resolveYantraImageUrl,
  validateUploadFile,
} from '../yantraUtils';

const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR'];

export default function YantraProviderListings({
  provider,
  catalogueData,
  operators = [],
  isHindi,
  onListingsChanged,
}) {
  const isVerified = provider?.verificationStatus === 'VERIFIED';

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [resubmittingId, setResubmittingId] = useState('');

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingListing, setEditingListing] = useState(null);
  const [catalogueItemId, setCatalogueItemId] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [brand, setBrand] = useState('');
  const [modelName, setModelName] = useState('');
  const [manufacturingYear, setManufacturingYear] = useState(new Date().getFullYear());
  const [condition, setCondition] = useState('EXCELLENT');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionHi, setDescriptionHi] = useState('');
  const [pricingUnit, setPricingUnit] = useState('HOUR');
  const [rateInr, setRateInr] = useState('');
  const [minBookingUnits, setMinBookingUnits] = useState(1);
  const [transportChargeInr, setTransportChargeInr] = useState(0);
  const [operatorChargeInr, setOperatorChargeInr] = useState(0);
  const [otherChargeInr, setOtherChargeInr] = useState(0);
  const [otherChargeNote, setOtherChargeNote] = useState('');
  const [hoursPerAcre, setHoursPerAcre] = useState(1.5);
  const [serviceArrangementNoteEn, setServiceArrangementNoteEn] = useState('');
  const [serviceArrangementNoteHi, setServiceArrangementNoteHi] = useState('');
  const [locState, setLocState] = useState(provider?.address?.state || '');
  const [locDistrict, setLocDistrict] = useState(provider?.address?.district || '');
  const [locTehsil, setLocTehsil] = useState(provider?.address?.tehsil || '');
  const [locVillage, setLocVillage] = useState(provider?.address?.village || '');
  const [locPin, setLocPin] = useState(provider?.address?.pinCode || '');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(provider?.serviceRadiusKm ?? 25);
  const [assignedOperatorIds, setAssignedOperatorIds] = useState([]);
  const [savingListing, setSavingListing] = useState(false);
  const [editorError, setEditorError] = useState('');

  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);

  // Images Manager Modal
  const [imageModalListing, setImageModalListing] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [imageCaption, setImageCaption] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [deletingFileKey, setDeletingFileKey] = useState('');
  const [imageError, setImageError] = useState('');
  const imageInputRef = useRef(null);

  // Resubmit Rejected Listing Modal
  const [resubmitListing, setResubmitListing] = useState(null);
  const [resubmitNote, setResubmitNote] = useState('');
  const [resubmitError, setResubmitError] = useState('');

  const catalogueItems = Array.isArray(catalogueData?.items) ? catalogueData.items : [];
  const selectedCatalogueItem = catalogueItems.find(
    (item) => String(item._id) === String(catalogueItemId)
  );
  const allowedUnits = selectedCatalogueItem?.supportedUnits || ['HOUR', 'DAY', 'ACRE'];

  const loadListings = useCallback(
    async (notifyOverview = false) => {
      setLoading(true);
      setError('');
      const res = await api.getYantraProviderListings();
      if (res.ok && res.data) {
        const list = Array.isArray(res.data.listings) ? res.data.listings : [];
        setListings(list);
        if (notifyOverview) {
          onListingsChanged?.(list);
        }
      } else {
        setError(res.error || (isHindi ? 'मशीन सूची लोड नहीं हो सकी।' : 'Unable to load machinery listings.'));
      }
      setLoading(false);
    },
    [isHindi, onListingsChanged]
  );

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      if (!active) return;
      setLoading(true);
      setError('');
      const res = await api.getYantraProviderListings();
      if (!active) return;
      if (res.ok && res.data) {
        setListings(Array.isArray(res.data.listings) ? res.data.listings : []);
      } else {
        setError(res.error || (isHindi ? 'मशीन सूची लोड नहीं हो सकी।' : 'Unable to load machinery listings.'));
      }
      setLoading(false);
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [isHindi]);

  useEffect(() => {
    api.getStates().then((res) => {
      if (res.ok && Array.isArray(res.data?.states)) setStatesList(res.data.states);
    });
  }, []);

  useEffect(() => {
    if (!editorOpen || !locState) return undefined;
    let active = true;
    api.getDistricts(locState).then((res) => {
      if (active && res.ok && Array.isArray(res.data?.districts)) setDistrictsList(res.data.districts);
    });
    return () => {
      active = false;
    };
  }, [editorOpen, locState]);

  useEffect(() => {
    if (!editorOpen || !locState || !locDistrict) return undefined;
    let active = true;
    api.getSubDistricts(locState, locDistrict).then((res) => {
      if (active && res.ok && Array.isArray(res.data?.subDistricts)) {
        setSubDistrictsList(res.data.subDistricts);
      }
    });
    return () => {
      active = false;
    };
  }, [editorOpen, locState, locDistrict]);

  useEffect(() => {
    if (!editorOpen && !imageModalListing && !resubmitListing) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setEditorOpen(false);
        setImageModalListing(null);
        setResubmitListing(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [editorOpen, imageModalListing, resubmitListing]);

  function openCreateModal() {
    const firstCat = catalogueItems[0];
    setEditingListing(null);
    setCatalogueItemId(firstCat ? String(firstCat._id) : '');
    setTitleEn('');
    setTitleHi('');
    setBrand('');
    setModelName('');
    setManufacturingYear(new Date().getFullYear());
    setCondition('EXCELLENT');
    setDescriptionEn('');
    setDescriptionHi('');
    setPricingUnit(firstCat?.supportedUnits?.[0] || 'HOUR');
    setRateInr('');
    setMinBookingUnits(1);
    setTransportChargeInr(0);
    setOperatorChargeInr(0);
    setOtherChargeInr(0);
    setOtherChargeNote('');
    setHoursPerAcre(firstCat?.defaultHoursPerAcre || 1.5);
    setServiceArrangementNoteEn('');
    setServiceArrangementNoteHi('');
    setLocState(provider?.address?.state || '');
    setLocDistrict(provider?.address?.district || '');
    setLocTehsil(provider?.address?.tehsil || '');
    setLocVillage(provider?.address?.village || '');
    setLocPin(provider?.address?.pinCode || '');
    setServiceRadiusKm(provider?.serviceRadiusKm ?? 25);
    setAssignedOperatorIds([]);
    setEditorError('');
    setEditorOpen(true);
  }

  function openEditModal(item) {
    setEditingListing(item);
    const catId = String(item.catalogueItemId?._id || item.catalogueItemId || '');
    setCatalogueItemId(catId);
    setTitleEn(item.titleEn || '');
    setTitleHi(item.titleHi || '');
    setBrand(item.brand || '');
    setModelName(item.modelName || '');
    setManufacturingYear(item.manufacturingYear || new Date().getFullYear());
    setCondition(item.condition || 'GOOD');
    setDescriptionEn(item.descriptionEn || '');
    setDescriptionHi(item.descriptionHi || '');
    setPricingUnit(item.pricing?.unit || 'HOUR');
    setRateInr(item.pricing?.rateInr ?? '');
    setMinBookingUnits(item.pricing?.minBookingUnits ?? 1);
    setTransportChargeInr(item.pricing?.transportChargeInr ?? 0);
    setOperatorChargeInr(item.pricing?.operatorChargeInr ?? 0);
    setOtherChargeInr(item.pricing?.otherChargeInr ?? 0);
    setOtherChargeNote(item.pricing?.otherChargeNote || '');
    setHoursPerAcre(item.pricing?.hoursPerAcre ?? 1.5);
    setServiceArrangementNoteEn(item.serviceArrangementNoteEn || '');
    setServiceArrangementNoteHi(item.serviceArrangementNoteHi || '');
    setLocState(item.serviceLocation?.state || '');
    setLocDistrict(item.serviceLocation?.district || '');
    setLocTehsil(item.serviceLocation?.tehsil || '');
    setLocVillage(item.serviceLocation?.village || '');
    setLocPin(item.serviceLocation?.pinCode || '');
    setServiceRadiusKm(item.serviceLocation?.serviceRadiusKm ?? 25);
    setAssignedOperatorIds((item.assignedOperatorIds || []).map((id) => String(id?._id || id)));
    setEditorError('');
    setEditorOpen(true);
  }

  function handleCatalogueChange(newCatId) {
    setCatalogueItemId(newCatId);
    const cat = catalogueItems.find((i) => String(i._id) === String(newCatId));
    if (cat) {
      if (!cat.supportedUnits.includes(pricingUnit)) {
        setPricingUnit(cat.supportedUnits[0]);
      }
      if (cat.defaultHoursPerAcre) {
        setHoursPerAcre(cat.defaultHoursPerAcre);
      }
    }
  }

  function toggleAssignedOp(opId) {
    setAssignedOperatorIds((prev) =>
      prev.includes(opId) ? prev.filter((id) => id !== opId) : [...prev, opId]
    );
  }

  async function handleSaveListing(e) {
    e.preventDefault();
    if (!isVerified || savingListing) return;
    setEditorError('');

    if (!catalogueItemId) {
      setEditorError(isHindi ? 'कृपया संदर्भ कैटलॉग मशीन चुनें।' : 'Please select a machinery template.');
      return;
    }
    if (titleEn.trim().length < 3 || brand.trim().length < 2 || !modelName.trim()) {
      setEditorError(
        isHindi ? 'मशीन का नाम, ब्रांड और मॉडल दर्ज करें।' : 'Title, brand, and model name are required.'
      );
      return;
    }
    if (!(Number(rateInr) > 0)) {
      setEditorError(isHindi ? 'किराया दर ₹0 से अधिक होनी चाहिए।' : 'Rental rate must be greater than ₹0.');
      return;
    }
    if (!locState || !locDistrict || !isValidIndianPin(locPin)) {
      setEditorError(
        isHindi ? 'मान्य राज्य, जिला और 6-अंकीय पिन कोड दर्ज करें।' : 'Valid state, district, and 6-digit PIN are required.'
      );
      return;
    }

    // S1 security: never send coordinatesVerified: true from client
    const payload = {
      catalogueItemId,
      titleEn: titleEn.trim(),
      ...(titleHi.trim() ? { titleHi: titleHi.trim() } : {}),
      brand: brand.trim(),
      modelName: modelName.trim(),
      manufacturingYear: Number(manufacturingYear),
      condition,
      ...(descriptionEn.trim() ? { descriptionEn: descriptionEn.trim() } : {}),
      ...(descriptionHi.trim() ? { descriptionHi: descriptionHi.trim() } : {}),
      pricing: {
        unit: pricingUnit,
        rateInr: Number(rateInr),
        minBookingUnits: Number(minBookingUnits) || 1,
        transportChargeInr: Number(transportChargeInr) || 0,
        operatorChargeInr: Number(operatorChargeInr) || 0,
        otherChargeInr: Number(otherChargeInr) || 0,
        ...(otherChargeNote.trim() ? { otherChargeNote: otherChargeNote.trim() } : {}),
        ...(pricingUnit === 'ACRE' ? { hoursPerAcre: Number(hoursPerAcre) || 1.5 } : {}),
      },
      ...(serviceArrangementNoteEn.trim()
        ? { serviceArrangementNoteEn: serviceArrangementNoteEn.trim() }
        : {}),
      ...(serviceArrangementNoteHi.trim()
        ? { serviceArrangementNoteHi: serviceArrangementNoteHi.trim() }
        : {}),
      serviceLocation: {
        state: locState,
        district: locDistrict,
        ...(locTehsil ? { tehsil: locTehsil } : {}),
        ...(locVillage.trim() ? { village: locVillage.trim() } : {}),
        pinCode: locPin.trim(),
        serviceRadiusKm: Number(serviceRadiusKm) || 25,
      },
      assignedOperatorIds,
    };

    setSavingListing(true);
    const res = editingListing
      ? await api.updateYantraProviderListing(editingListing._id, payload)
      : await api.createYantraProviderListing(payload);
    setSavingListing(false);

    if (res.ok && res.data) {
      setEditorOpen(false);
      await loadListings(true);
    } else {
      setEditorError(res.error || (isHindi ? 'लिस्टिंग सहेजी नहीं जा सकी।' : 'Unable to save listing.'));
    }
  }

  async function handleToggleAvailability(item) {
    if (!isVerified || togglingId) return;
    setError('');
    setTogglingId(item._id);
    const res = await api.toggleYantraProviderListingAvailability(
      item._id,
      !item.isAvailableForBooking
    );
    setTogglingId('');
    if (res.ok) {
      await loadListings(true);
    } else {
      setError(res.error || (isHindi ? 'उपलब्धता बदली नहीं जा सकी।' : 'Failed to toggle availability.'));
    }
  }

  async function handleUploadImages(e) {
    e.preventDefault();
    if (!imageModalListing || !isVerified || uploadingImages) return;
    setImageError('');

    const files = Array.from(selectedFiles || []);
    if (files.length === 0) {
      setImageError(isHindi ? 'कम से कम 1 फ़ोटो चुनें।' : 'Please select at least 1 image file.');
      return;
    }
    const existingCount = (imageModalListing.images || []).length;
    if (existingCount + files.length > 5) {
      setImageError(
        isHindi
          ? `अधिकतम 5 फ़ोटो अनुमत हैं (अभी ${existingCount} हैं)।`
          : `Maximum 5 photos allowed per listing (currently ${existingCount}).`
      );
      return;
    }
    for (const file of files) {
      const check = validateUploadFile(file, YANTRA_LISTING_IMAGE_MIMES, undefined, isHindi);
      if (!check.valid) {
        setImageError(`${file.name}: ${check.error}`);
        return;
      }
    }

    setUploadingImages(true);
    const res = await api.uploadYantraListingImages(imageModalListing._id, files, imageCaption);
    setUploadingImages(false);

    if (res.ok && res.data) {
      setSelectedFiles([]);
      setImageCaption('');
      if (imageInputRef.current) imageInputRef.current.value = '';
      setImageModalListing(res.data);
      await loadListings(true);
    } else {
      setImageError(res.error || (isHindi ? 'फ़ोटो अपलोड विफल रहा।' : 'Image upload failed.'));
    }
  }

  async function handleDeleteImage(fileKey) {
    if (!imageModalListing || !isVerified || deletingFileKey) return;
    setImageError('');
    setDeletingFileKey(fileKey);
    const res = await api.deleteYantraListingImage(imageModalListing._id, fileKey);
    setDeletingFileKey('');

    if (res.ok && res.data) {
      setImageModalListing(res.data);
      await loadListings(true);
    } else {
      setImageError(res.error || (isHindi ? 'फ़ोटो हटाया नहीं जा सका।' : 'Unable to delete image.'));
    }
  }

  async function handleConfirmResubmit(e) {
    e.preventDefault();
    if (!resubmitListing || !isVerified || resubmittingId) return;
    setResubmitError('');
    setResubmittingId(resubmitListing._id);
    const res = await api.resubmitYantraProviderListing(resubmitListing._id, {
      ...(resubmitNote.trim() ? { note: resubmitNote.trim() } : {}),
    });
    setResubmittingId('');

    if (res.ok && res.data) {
      setResubmitListing(null);
      setResubmitNote('');
      await loadListings(true);
    } else {
      setResubmitError(res.error || (isHindi ? 'पुनः सबमिशन विफल रहा।' : 'Resubmission failed.'));
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
            <i className="ri-truck-line text-[#075B35] dark:text-[#8BCF63]"></i>
            {isHindi ? 'मेरी किराया मशीन लिस्टिंग' : 'My Machinery Rental Listings'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#B6C5B8] mt-1">
            {isHindi
              ? 'नए यंत्र जोड़ें, किराया दर व फ़ोटो संभालें। किसानों को दिखने से पहले प्रशासक स्वीकृति अनिवार्य है।'
              : 'Create and maintain real rental machinery listings. Listings go live in search only after admin approval.'}
          </p>
        </div>
        <button
          type="button"
          disabled={!isVerified}
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white text-xs font-extrabold shadow-xs transition flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <i className="ri-add-circle-line"></i>
          {isHindi ? 'नई मशीन जोड़ें' : 'Add Machinery Listing'}
        </button>
      </div>

      {!isVerified && (
        <div className="rounded-2xl bg-[#fdf3db]/80 dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] px-4 py-3 text-xs font-semibold text-[#8a5500] dark:text-[#F0B429]">
          {isHindi
            ? `खाता स्थिति "${provider?.verificationStatus}" होने के कारण आप अपनी लिस्टिंग केवल पढ़ सकते हैं। बदलाव के लिए प्रदाता सत्यापन आवश्यक है।`
            : `Read-only view: provider account is "${provider?.verificationStatus}". Creating or editing listings requires VERIFIED status.`}
        </div>
      )}

      {error && <ErrorMessage error={error} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}

      {loading ? (
        <LoadingSpinner label={isHindi ? 'मशीन लिस्टिंग लोड हो रही हैं...' : 'Loading your listings...'} />
      ) : listings.length === 0 ? (
        <EmptyState
          title={isHindi ? 'अभी कोई मशीन लिस्टिंग नहीं है' : 'No Machinery Listings Yet'}
          description={
            isVerified
              ? isHindi
                ? 'संदर्भ कैटलॉग से मशीन प्रकार चुनकर अपनी वास्तविक किराया मशीन जोड़ें।'
                : 'Select a machine type from the reference catalogue to publish your first rental listing.'
              : isHindi
                ? 'खाता सत्यापित होते ही आप यहां मशीनें जोड़ सकेंगे।'
                : 'Once your provider profile is verified, you can add and manage your machinery listings here.'
          }
          actionLabel={isVerified ? (isHindi ? 'पहली मशीन जोड़ें' : 'Add First Listing') : undefined}
          onAction={isVerified ? openCreateModal : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {listings.map((item) => {
            const approvalMeta = getListingApprovalMeta(item.approvalStatus, isHindi);
            const locTrust = getLocationTrustMeta(item, isHindi);
            const unitMeta = getPricingUnitMeta(item.pricing?.unit, isHindi);

            return (
              <div
                key={item._id}
                className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] overflow-hidden flex flex-col justify-between shadow-2xs"
              >
                <div>
                  {/* Provider dashboard mein bhi machine photo ya category fallback visual dikhayein */}
                  <YantraMachineMedia
                    code={item.catalogueItemId?.code || item.catalogueItem?.code}
                    category={item.category}
                    nameEn={item.titleEn}
                    nameHi={item.titleHi}
                    uploadedImageUrl={item.images?.[0]?.url}
                    apiBaseUrl={api.baseUrl}
                    isHindi={isHindi}
                    aspectClass="aspect-[16/9]"
                  >
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold border ${approvalMeta.badgeClass}`}
                    >
                      {approvalMeta.label}
                    </span>
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/65 text-white">
                      📷 {(item.images || []).length}/5
                    </span>
                  </YantraMachineMedia>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                          {isHindi && item.titleHi ? item.titleHi : item.titleEn}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                          {item.brand} {item.modelName} ({item.manufacturingYear}) • {item.condition}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                          {formatInr(item.pricing?.rateInr)}
                        </div>
                        <div className="text-[11px] text-slate-500">/ {unitMeta.shortUnit}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={`px-2 py-0.5 rounded-full border font-bold ${locTrust.badgeClass}`}>
                        {locTrust.label}
                      </span>
                      <span className="text-slate-600 dark:text-[#B6C5B8]">
                        {item.serviceLocation?.district}, {item.serviceLocation?.state} ({item.serviceLocation?.pinCode})
                      </span>
                    </div>

                    {item.approvalStatus === 'REJECTED' && (
                      <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                        <strong>{isHindi ? 'अस्वीकृति कारण:' : 'Rejection Reason:'}</strong>{' '}
                        {item.rejectionReason || (isHindi ? 'प्रशासक द्वारा अस्वीकृत।' : 'Rejected by admin.')}
                      </div>
                    )}

                    {item.approvalStatus === 'SUSPENDED' && item.suspensionReason && (
                      <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                        <strong>{isHindi ? 'निलंबन कारण:' : 'Suspension Reason:'}</strong>{' '}
                        {item.suspensionReason}
                      </div>
                    )}
                  </div>
                </div>

                {isVerified && (
                  <div className="px-4 pb-4 pt-2 border-t border-[#edf8e4] dark:border-[#34483A] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63]"
                    >
                      <i className="ri-edit-line mr-1"></i>
                      {isHindi ? 'संपादित करें' : 'Edit'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setImageModalListing(item);
                        setSelectedFiles([]);
                        setImageCaption('');
                        setImageError('');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-slate-700 dark:text-[#F3F7F1]"
                    >
                      <i className="ri-image-line mr-1"></i>
                      {isHindi ? 'फ़ोटो प्रबंधन' : 'Manage Photos'}
                    </button>

                    <button
                      type="button"
                      disabled={togglingId === item._id}
                      onClick={() => handleToggleAvailability(item)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        item.isAvailableForBooking
                          ? 'bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border-[#cde7bd]'
                          : 'bg-slate-100 dark:bg-[#101B16] text-slate-600 dark:text-[#B6C5B8] border-slate-300 dark:border-[#34483A]'
                      }`}
                    >
                      {item.isAvailableForBooking
                        ? isHindi
                          ? '● बुकिंग चालू'
                          : '● Available'
                        : isHindi
                          ? '○ बुकिंग बंद'
                          : '○ Paused'}
                    </button>

                    {item.approvalStatus === 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setResubmitListing(item);
                          setResubmitNote('');
                          setResubmitError('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#075B35] text-white text-xs font-extrabold ml-auto"
                      >
                        {isHindi ? 'पुनः सबमिट करें' : 'Resubmit for Approval'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Listing Modal */}
      {editorOpen &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-listing-editor-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setEditorOpen(false);
              }}
            >
              <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3]/95 dark:bg-[#17251D]/95 border-b border-[#d9ead3] dark:border-[#34483A]">
                  <div>
                    <h4 id="yantra-listing-editor-title" className="text-base font-extrabold">
                      {editingListing
                        ? isHindi
                          ? 'मशीन लिस्टिंग संपादित करें'
                          : 'Edit Machinery Listing'
                        : isHindi
                          ? 'नई किराया मशीन जोड़ें'
                          : 'Create Machinery Rental Listing'}
                    </h4>
                    {editingListing?.approvalStatus === 'APPROVED' && (
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-[#F0B429]">
                        {isHindi
                          ? 'नाम, मॉडल या स्थान बदलने पर लिस्टिंग पुनः प्रशासकीय स्वीकृति में जाएगी।'
                          : 'Editing title, brand, model, catalogue type, or main location triggers admin re-approval.'}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <form onSubmit={handleSaveListing} className="p-5 space-y-4 text-xs">
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#17251D] p-3 border border-[#d9ead3] dark:border-[#34483A]">
                    <label className="block font-bold text-[#075B35] dark:text-[#8BCF63] mb-1">
                      {isHindi
                        ? 'संदर्भ कैटलॉग से मशीन प्रकार चुनें (टेम्पलेट) *'
                        : 'Select Machine Template from Master Catalogue *'}
                    </label>
                    <select
                      required
                      value={catalogueItemId}
                      onChange={(e) => handleCatalogueChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] text-xs sm:text-sm"
                    >
                      {catalogueItems.map((c) => (
                        <option key={c._id} value={c._id}>
                          {isHindi ? `${c.nameHi} (${c.nameEn})` : c.nameEn} — [{c.supportedUnits.join('/')}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">
                        {isHindi ? 'लिस्टिंग नाम (English) *' : 'Listing Title (English) *'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={150}
                        value={titleEn}
                        onChange={(e) => setTitleEn(e.target.value)}
                        placeholder="e.g. John Deere 5050D Tractor"
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">
                        {isHindi ? 'लिस्टिंग नाम (हिन्दी, वैकल्पिक)' : 'Listing Title (Hindi, Optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={150}
                        value={titleHi}
                        onChange={(e) => setTitleHi(e.target.value)}
                        placeholder="जैसे: जॉन डियर 5050D ट्रैक्टर"
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">{isHindi ? 'ब्रांड *' : 'Brand *'}</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">{isHindi ? 'मॉडल *' : 'Model *'}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={modelName}
                        onChange={(e) => setModelName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">
                        {isHindi ? 'निर्माण वर्ष *' : 'Manufacturing Year *'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1980}
                        max={2030}
                        value={manufacturingYear}
                        onChange={(e) => setManufacturingYear(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">{isHindi ? 'स्थिति *' : 'Condition *'}</label>
                      <select
                        value={condition}
                        onChange={(e) => setCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                      >
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Pricing Grid */}
                  <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-3">
                    <h5 className="font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      {isHindi ? 'किराया व शुल्क विवरण (INR)' : 'Rental Pricing & Charges (INR)'}
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'किराया इकाई *' : 'Pricing Unit *'}</label>
                        <select
                          value={pricingUnit}
                          onChange={(e) => setPricingUnit(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        >
                          {allowedUnits.map((u) => (
                            <option key={u} value={u}>
                              {getPricingUnitMeta(u, isHindi).unitLabel} ({u})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'मूल दर (₹) *' : 'Base Rate (₹) *'}</label>
                        <input
                          type="number"
                          required
                          min={1}
                          step="any"
                          value={rateInr}
                          onChange={(e) => setRateInr(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">
                          {isHindi ? 'न्यूनतम बुकिंग इकाई' : 'Min Booking Units'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={minBookingUnits}
                          onChange={(e) => setMinBookingUnits(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">
                          {isHindi ? 'परिवहन शुल्क (₹)' : 'Transport Charge (₹)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={transportChargeInr}
                          onChange={(e) => setTransportChargeInr(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">
                          {isHindi ? 'ऑपरेटर शुल्क (₹)' : 'Operator Charge (₹)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={operatorChargeInr}
                          onChange={(e) => setOperatorChargeInr(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">
                          {isHindi ? 'अन्य शुल्क (₹)' : 'Other Charge (₹)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={otherChargeInr}
                          onChange={(e) => setOtherChargeInr(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                    </div>

                    {pricingUnit === 'ACRE' && (
                      <div className="sm:w-1/2">
                        <label className="block font-bold mb-1">
                          {isHindi ? 'अनुमानित समय प्रति एकड़ (घंटे)' : 'Estimated Hours per Acre'}
                        </label>
                        <input
                          type="number"
                          min={0.5}
                          max={12}
                          step="0.5"
                          value={hoursPerAcre}
                          onChange={(e) => setHoursPerAcre(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Service Location */}
                  <div className="rounded-2xl bg-white dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-3">
                    <h5 className="font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                      {isHindi ? 'सेवा क्षेत्र (पूरा भारत)' : 'Service Area (All India)'}
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'राज्य *' : 'State *'}</label>
                        <select
                          required
                          value={locState}
                          onChange={(e) => {
                            setLocState(e.target.value);
                            setLocDistrict('');
                            setLocTehsil('');
                            setDistrictsList([]);
                            setSubDistrictsList([]);
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        >
                          <option value="">{isHindi ? 'चुनें' : 'Select'}</option>
                          {statesList.map((s) => (
                            <option key={s.name} value={s.name}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'जिला *' : 'District *'}</label>
                        <select
                          required
                          disabled={!locState}
                          value={locDistrict}
                          onChange={(e) => {
                            setLocDistrict(e.target.value);
                            setLocTehsil('');
                            setSubDistrictsList([]);
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        >
                          <option value="">{isHindi ? 'चुनें' : 'Select'}</option>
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
                        <label className="block font-bold mb-1">{isHindi ? 'तहसील' : 'Tehsil'}</label>
                        {subDistrictsList.length > 0 ? (
                          <select
                            value={locTehsil}
                            onChange={(e) => setLocTehsil(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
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
                            value={locTehsil}
                            onChange={(e) => setLocTehsil(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'पिन कोड (6 अंक) *' : 'PIN Code *'}</label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={locPin}
                          onChange={(e) => setLocPin(e.target.value.replace(/\D/g, ''))}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'गांव / कस्बा' : 'Village / Town'}</label>
                        <input
                          type="text"
                          value={locVillage}
                          onChange={(e) => setLocVillage(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">{isHindi ? 'दायरा (किमी)' : 'Radius (km)'}</label>
                        <input
                          type="number"
                          min={1}
                          max={150}
                          value={serviceRadiusKm}
                          onChange={(e) => setServiceRadiusKm(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Assigned Operators Checkboxes */}
                  {operators.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block font-bold">
                        {isHindi ? 'संबद्ध ऑपरेटर (वैकल्पिक)' : 'Assigned Operators (Optional)'}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {operators.map((op) => {
                          const checked = assignedOperatorIds.includes(String(op._id));
                          return (
                            <label
                              key={op._id}
                              className={`px-3 py-1.5 rounded-xl border cursor-pointer flex items-center gap-1.5 ${
                                checked
                                  ? 'bg-[#edf8e4] border-[#65B832] dark:bg-[#1E3025]'
                                  : 'bg-white dark:bg-[#17251D] border-[#d9ead3] dark:border-[#34483A]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAssignedOp(String(op._id))}
                                className="accent-[#075B35]"
                              />
                              <span>{op.fullName}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {editorError && <ErrorMessage error={editorError} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] font-bold"
                    >
                      {isHindi ? 'रद्द करें' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingListing}
                      className="px-5 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white font-extrabold"
                    >
                      {savingListing
                        ? isHindi ? 'सहेजा जा रहा...' : 'Saving...'
                        : editingListing
                          ? isHindi ? 'बदलाव सहेजें' : 'Update Listing'
                          : isHindi ? 'लिस्टिंग सबमिट करें' : 'Create Listing'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}

      {/* Listing Photos Upload & Delete Modal (G1) */}
      {imageModalListing &&
        (() => {
          const imgs = Array.isArray(imageModalListing.images) ? imageModalListing.images : [];
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-listing-photos-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setImageModalListing(null);
              }}
            >
              <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#f6faf3] dark:bg-[#17251D] border-b border-[#d9ead3] dark:border-[#34483A]">
                  <h4 id="yantra-listing-photos-title" className="text-base font-extrabold truncate">
                    {isHindi ? 'मशीन फ़ोटो गैलरी' : 'Machinery Photos'} — {imageModalListing.titleEn}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setImageModalListing(null)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3]"
                  >
                    <i className="ri-close-line text-lg"></i>
                  </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  {imgs.length === 0 ? (
                    <p className="text-slate-500 italic">
                      {isHindi ? 'कोई फ़ोटो अपलोड नहीं है।' : 'No photos uploaded yet.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {imgs.map((img) => {
                        const url = resolveYantraImageUrl(img.url, api.baseUrl);
                        return (
                          <div
                            key={img.fileKey}
                            className="rounded-2xl overflow-hidden border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] flex flex-col"
                          >
                            <img src={url} alt={img.caption || imageModalListing.titleEn} className="w-full h-28 object-cover" />
                            <div className="p-2 flex items-center justify-between gap-1">
                              <span className="truncate text-[10px] text-slate-500">{img.caption || img.fileKey}</span>
                              <button
                                type="button"
                                disabled={deletingFileKey === img.fileKey}
                                onClick={() => handleDeleteImage(img.fileKey)}
                                className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold text-[10px]"
                              >
                                {deletingFileKey === img.fileKey
                                  ? '...'
                                  : isHindi ? 'हटाएं' : 'Remove'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {imgs.length < 5 && (
                    <form
                      onSubmit={handleUploadImages}
                      className="rounded-2xl bg-[#f6faf3] dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-3"
                    >
                      <label className="block font-bold">
                        {isHindi
                          ? `नए फ़ोटो जोड़ें (JPG/PNG/WebP, ≤ 2 MB, शेष: ${5 - imgs.length})`
                          : `Add Photos (JPG/PNG/WebP, ≤ 2 MB, remaining slots: ${5 - imgs.length})`}
                      </label>
                      <input
                        ref={imageInputRef}
                        type="file"
                        multiple
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                        className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#edf8e4] file:text-[#075B35] file:font-bold"
                      />
                      <input
                        type="text"
                        maxLength={150}
                        value={imageCaption}
                        onChange={(e) => setImageCaption(e.target.value)}
                        placeholder={isHindi ? 'कैप्शन (वैकल्पिक)' : 'Caption (optional)'}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16]"
                      />
                      <button
                        type="submit"
                        disabled={uploadingImages || selectedFiles.length === 0}
                        className="px-4 py-2 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 text-white font-extrabold"
                      >
                        {uploadingImages
                          ? isHindi ? 'अपलोड हो रहा...' : 'Uploading...'
                          : isHindi ? 'फ़ोटो अपलोड करें' : 'Upload Photos'}
                      </button>
                    </form>
                  )}

                  {imageError && <ErrorMessage error={imageError} title={isHindi ? 'फ़ोटो त्रुटि' : 'Photo Upload Notice'} />}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}

      {/* Resubmit Rejected Listing Modal (G2) */}
      {resubmitListing &&
        (() => {
          const modal = (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yantra-listing-resubmit-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setResubmitListing(null);
              }}
            >
              <div className="w-full max-w-md rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] p-5 space-y-4 shadow-2xl text-xs">
                <h4 id="yantra-listing-resubmit-title" className="text-base font-extrabold">
                  {isHindi ? 'लिस्टिंग पुनः स्वीकृति के लिए भेजें' : 'Resubmit Rejected Listing'}
                </h4>
                <p className="text-slate-600 dark:text-[#B6C5B8]">
                  <strong>{resubmitListing.titleEn}</strong>:{' '}
                  {isHindi
                    ? 'सुनिश्चित करें कि आपने अस्वीकृति कारण के अनुसार विवरण या फ़ोटो सुधार लिए हैं।'
                    : 'Confirm you have addressed the rejection reason before requesting a new admin review.'}
                </p>
                <form onSubmit={handleConfirmResubmit} className="space-y-3">
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={resubmitNote}
                    onChange={(e) => setResubmitNote(e.target.value)}
                    placeholder={isHindi ? 'किए गए सुधार का विवरण (वैकल्पिक)' : 'Correction note for reviewer (optional)'}
                    className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D]"
                  />
                  {resubmitError && <ErrorMessage error={resubmitError} title={isHindi ? 'त्रुटि / सूचना' : 'Notice'} />}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setResubmitListing(null)}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] font-bold"
                    >
                      {isHindi ? 'रद्द करें' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={Boolean(resubmittingId)}
                      className="px-4 py-2 rounded-xl bg-[#075B35] text-white font-extrabold"
                    >
                      {resubmittingId
                        ? isHindi ? 'भेजा जा रहा...' : 'Submitting...'
                        : isHindi ? 'पुनः सबमिट करें' : 'Confirm Resubmit'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
        })()}
    </div>
  );
}
