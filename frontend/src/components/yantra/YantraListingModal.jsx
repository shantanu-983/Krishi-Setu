import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';
import { YantraIcon, YantraMachineMedia } from './YantraMedia';
import {
  formatHourIst,
  formatHourWindowIst,
  formatInr,
  formatIstTimestamp,
  getLocationTrustMeta,
  getMaxAdvanceIstDate,
  getPricingUnitMeta,
  getTomorrowIstDate,
  getUnavailableSlotLabel,
  isValidIndianPin,
  resolveYantraImageUrl,
} from './yantraUtils';

export default function YantraListingModal({
  listingSummary,
  isOpen,
  onClose,
  onOpenAuth,
  onBookingCreated,
}) {
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const isHindi = language === 'hi';

  const listingId = listingSummary?._id;

  const [detail, setDetail] = useState(listingSummary || null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Listing Visible Reviews
  const [reviewsData, setReviewsData] = useState(null);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Date & Availability
  const minDate = getTomorrowIstDate();
  const maxDate = getMaxAdvanceIstDate(90);
  const [serviceDate, setServiceDate] = useState(minDate);
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availError, setAvailError] = useState('');

  // Booking Inputs
  const [startHour, setStartHour] = useState(8);
  const [requestedUnits, setRequestedUnits] = useState(1);

  // Server Estimate
  const [estimate, setEstimate] = useState(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [estimateError, setEstimateError] = useState('');

  // Farm Location & Notes
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);
  const [farmState, setFarmState] = useState(user?.state || listingSummary?.serviceLocation?.state || '');
  const [farmDistrict, setFarmDistrict] = useState(
    user?.district || listingSummary?.serviceLocation?.district || ''
  );
  const [farmTehsil, setFarmTehsil] = useState(user?.tehsil || listingSummary?.serviceLocation?.tehsil || '');
  const [farmVillage, setFarmVillage] = useState(user?.village || user?.villageName || '');
  const [farmPin, setFarmPin] = useState(listingSummary?.serviceLocation?.pinCode || '');
  const [landmark, setLandmark] = useState('');
  const [farmerNotes, setFarmerNotes] = useState('');

  // Submit State
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdBooking, setCreatedBooking] = useState(null);

  // Close on Escape and lock body scroll while modal open
  useEffect(() => {
    if (!isOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  // Reset modal state cleanly when listing opens
  useEffect(() => {
    if (!isOpen || !listingSummary) return;
    setDetail(listingSummary);
    setActiveImageIdx(0);
    setServiceDate(getTomorrowIstDate());
    setStartHour(listingSummary.pricing?.unit === 'DAY' ? 0 : 8);
    setRequestedUnits(
      listingSummary.pricing?.unit === 'DAY'
        ? 1
        : Math.max(1, Number(listingSummary.pricing?.minBookingUnits || 1))
    );
    setEstimate(null);
    setEstimateError('');
    setSubmitError('');
    setCreatedBooking(null);
    setFarmState(user?.state || listingSummary.serviceLocation?.state || '');
    setFarmDistrict(user?.district || listingSummary.serviceLocation?.district || '');
    setFarmTehsil(user?.tehsil || listingSummary.serviceLocation?.tehsil || '');
    setFarmVillage(user?.village || user?.villageName || '');
    setFarmPin(user?.pinCode || listingSummary.serviceLocation?.pinCode || '');
    setLandmark('');
    setFarmerNotes('');
  }, [isOpen, listingSummary, user]);

  // Load fresh detail + visible public reviews from backend
  useEffect(() => {
    if (!isOpen || !listingId) return;
    let active = true;
    setLoadingDetail(true);
    setLoadingReviews(true);
    Promise.all([
      api.getYantraListingById(listingId),
      api.getYantraListingReviews(listingId, { page: 1, limit: 5 }),
    ])
      .then(([res, revRes]) => {
        if (!active) return;
        if (res.ok && res.data) {
          setDetail(res.data);
        }
        if (revRes.ok && revRes.data) {
          setReviewsData(revRes.data);
        } else {
          setReviewsData(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingDetail(false);
          setLoadingReviews(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, listingId]);

  // Load Pan-India 36 States/UTs for Farm Location
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    api.getStates().then((res) => {
      if (active && res.ok && Array.isArray(res.data?.states)) {
        setStatesList(res.data.states);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Load Districts when farmState changes
  useEffect(() => {
    if (!isOpen || !farmState) {
      setDistrictsList([]);
      return;
    }
    let active = true;
    api.getDistricts(farmState).then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data?.districts)) {
        setDistrictsList(res.data.districts);
      } else {
        setDistrictsList([]);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, farmState]);

  // Load Sub-districts when farmDistrict changes
  useEffect(() => {
    if (!isOpen || !farmState || !farmDistrict) {
      setSubDistrictsList([]);
      return;
    }
    let active = true;
    api.getSubDistricts(farmState, farmDistrict).then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data?.subDistricts)) {
        setSubDistrictsList(res.data.subDistricts);
      } else {
        setSubDistrictsList([]);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, farmState, farmDistrict]);

  // Load live operator-aware availability whenever date changes
  const pricingUnit = detail?.pricing?.unit;
  const fetchAvailability = useCallback(async () => {
    if (!isOpen || !listingId || !serviceDate) return;
    setLoadingAvail(true);
    setAvailError('');
    const res = await api.getYantraListingAvailability(listingId, serviceDate);
    if (res.ok && res.data) {
      setAvailability(res.data);
      // Snap startHour cleanly to first available slot if current selection is unavailable
      if (Array.isArray(res.data.availableHours) && res.data.availableHours.length > 0 && pricingUnit !== 'DAY') {
        setStartHour((prev) => {
          if (res.data.availableHours.includes(prev)) return prev;
          return res.data.availableHours.find((h) => h >= 6) ?? res.data.availableHours[0];
        });
      }
    } else {
      setAvailability(null);
      setAvailError(res.error || (isHindi ? 'उपलब्धता लोड नहीं हो सकी।' : 'Unable to load availability.'));
    }
    setLoadingAvail(false);
  }, [isOpen, listingId, serviceDate, pricingUnit, isHindi]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  // Auto-calculate real server estimate whenever parameters change
  useEffect(() => {
    if (!isOpen || !listingId || !serviceDate || !detail) return undefined;
    const unit = detail.pricing?.unit;
    const unitsNum = unit === 'DAY' ? 1 : Number(requestedUnits);
    if (!Number.isFinite(unitsNum) || unitsNum <= 0) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingEstimate(true);
      setEstimateError('');
      const payload = {
        listingId,
        serviceDate,
        requestedUnits: unitsNum,
        ...(unit !== 'DAY' ? { startHour: Number(startHour) } : {}),
      };
      const res = await api.estimateYantraBooking(payload);
      if (cancelled) return;
      if (res.ok && res.data) {
        setEstimate(res.data);
      } else {
        setEstimate(null);
        setEstimateError(res.error || (isHindi ? 'कीमत का अनुमान नहीं लग सका।' : 'Unable to compute estimate.'));
      }
      setLoadingEstimate(false);
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, listingId, serviceDate, startHour, requestedUnits, detail, isHindi]);

  if (!isOpen || !detail) return null;

  const pricing = detail.pricing || {};
  const unit = pricing.unit || 'HOUR';
  const unitMeta = getPricingUnitMeta(unit, isHindi);
  const locTrust = getLocationTrustMeta(detail, isHindi);
  const images = Array.isArray(detail.images) ? detail.images : [];

  const hourlySlots = Array.isArray(availability?.hourlySlots) ? availability.hourlySlots : [];
  const canBookOnSelectedDate =
    unit === 'DAY'
      ? Boolean(availability?.isFullDayAvailable)
      : Boolean(
          availability &&
            Array.isArray(availability.availableHours) &&
            availability.availableHours.length > 0
        );

  async function handleSubmitBooking(e) {
    e.preventDefault();
    setSubmitError('');

    if (!isAuthenticated) {
      onOpenAuth?.();
      return;
    }

    if (!farmState || !farmDistrict) {
      setSubmitError(isHindi ? 'कृपया खेत का राज्य और जिला चुनें।' : 'Please select your farm state and district.');
      return;
    }
    if (!isValidIndianPin(farmPin)) {
      setSubmitError(
        isHindi ? 'कृपया सही 6-अंकीय भारतीय पिन कोड दर्ज करें।' : 'Please enter a valid 6-digit Indian PIN code.'
      );
      return;
    }

    setSubmitting(true);
    const payload = {
      listingId,
      serviceDate,
      requestedUnits: unit === 'DAY' ? 1 : Number(requestedUnits),
      ...(unit !== 'DAY' ? { startHour: Number(startHour) } : {}),
      farmLocation: {
        state: farmState,
        district: farmDistrict,
        ...(farmTehsil ? { tehsil: farmTehsil } : {}),
        ...(farmVillage.trim() ? { village: farmVillage.trim() } : {}),
        pinCode: farmPin.trim(),
        ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
      },
      ...(farmerNotes.trim() ? { farmerNotes: farmerNotes.trim() } : {}),
    };

    const res = await api.createYantraBooking(payload);
    setSubmitting(false);

    if (res.ok && res.data) {
      setCreatedBooking(res.data);
      fetchAvailability();
      onBookingCreated?.(res.data);
    } else {
      setSubmitError(res.error || (isHindi ? 'बुकिंग अनुरोध विफल रहा।' : 'Booking request failed.'));
    }
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yantra-listing-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fdfcf8] dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] shadow-2xl">
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#f6faf3]/95 dark:bg-[#17251D]/95 backdrop-blur-md border-b border-[#d9ead3] dark:border-[#34483A]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#075B35] dark:text-[#8BCF63]">
              <i className="ri-verified-badge-fill"></i>
              {detail.provider?.ownerOrBusinessName || (isHindi ? 'सत्यापित प्रदाता' : 'Verified Provider')}
            </span>
            <h2
              id="yantra-listing-modal-title"
              className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#F3F7F1] truncate"
            >
              {isHindi && detail.titleHi ? detail.titleHi : detail.titleEn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHindi ? 'बंद करें' : 'Close dialog'}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] text-slate-600 dark:text-[#B6C5B8] hover:text-rose-600 transition shrink-0"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {loadingDetail && !detail && <LoadingSpinner message={isHindi ? 'मशीन विवरण लोड हो रहा है...' : 'Loading details...'} />}

          {/* Booking Confirmation Success Panel */}
          {createdBooking ? (
            <div className="rounded-3xl border border-[#65B832] bg-[#edf8e4] dark:bg-[#1E3025] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#075B35] text-white flex items-center justify-center text-2xl shrink-0">
                  <i className="ri-checkbox-circle-fill"></i>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                    {isHindi ? 'बुकिंग अनुरोध सफलतापूर्वक भेजा गया!' : 'Booking Request Submitted!'}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-[#F3F7F1] mt-1">
                    {isHindi
                      ? 'प्रदाता द्वारा ऑपरेटर की नियुक्ति और स्वीकृति के बाद आपकी बुकिंग पक्की हो जाएगी।'
                      : 'Your booking will be confirmed once the provider assigns an operator and accepts your request.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-2xl bg-white dark:bg-[#101B16] p-3 border border-[#cde7bd] dark:border-[#34483A]">
                  <span className="text-slate-500 dark:text-[#B6C5B8] block">
                    {isHindi ? 'बुकिंग कोड' : 'Booking Code'}
                  </span>
                  <strong className="text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                    {createdBooking.bookingCode}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#101B16] p-3 border border-[#cde7bd] dark:border-[#34483A]">
                  <span className="text-slate-500 dark:text-[#B6C5B8] block">
                    {isHindi ? 'सेवा तिथि व समय' : 'Service Date & Time'}
                  </span>
                  <strong className="text-slate-900 dark:text-[#F3F7F1]">
                    {createdBooking.serviceDate} •{' '}
                    {formatHourWindowIst(createdBooking.startHour, createdBooking.endHour)}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#101B16] p-3 border border-[#cde7bd] dark:border-[#34483A]">
                  <span className="text-slate-500 dark:text-[#B6C5B8] block">
                    {isHindi ? 'अनुमानित कुल राशि (सीधा भुगतान)' : 'Estimated Total (Offline Direct)'}
                  </span>
                  <strong className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {formatInr(createdBooking.priceSnapshot?.totalEstimatedInr)}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#101B16] p-3 border border-[#cde7bd] dark:border-[#34483A]">
                  <span className="text-slate-500 dark:text-[#B6C5B8] block">
                    {isHindi ? 'होल्ड समाप्ति समय' : 'Hold Expires At'}
                  </span>
                  <strong className="text-slate-900 dark:text-[#F3F7F1]">
                    {formatIstTimestamp(createdBooking.expiresAt, isHindi)}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onClose('go_bookings')}
                  className="px-5 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-sm font-bold transition"
                >
                  {isHindi ? 'मेरी बुकिंग देखें' : 'Track in My Bookings'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-sm font-semibold text-slate-700 dark:text-[#F3F7F1] hover:bg-white/60 transition"
                >
                  {isHindi ? 'बंद करें' : 'Close'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Machine Overview Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Gallery & Machine Specs */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Modal gallery mein live uploaded photo ya machine ki representative photo + icon fallback dikhayein */}
                  <YantraMachineMedia
                    code={detail.catalogueItem?.code}
                    category={detail.category}
                    nameEn={detail.titleEn || detail.catalogueItem?.nameEn}
                    nameHi={detail.titleHi || detail.catalogueItem?.nameHi}
                    uploadedImageUrl={images[activeImageIdx]?.url}
                    representativeImageUrl={detail.catalogueItem?.representativeImageUrl}
                    iconKey={detail.catalogueItem?.iconKey}
                    apiBaseUrl={api.baseUrl}
                    isHindi={isHindi}
                    alt={isHindi && detail.titleHi ? detail.titleHi : detail.titleEn}
                    aspectClass="aspect-[4/3]"
                    className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A]"
                  />

                  {images.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {images.map((img, idx) => {
                        const url = resolveYantraImageUrl(img.url, api.baseUrl);
                        return (
                          <button
                            key={img.fileKey || idx}
                            type="button"
                            onClick={() => setActiveImageIdx(idx)}
                            className={`w-16 h-12 rounded-xl overflow-hidden border-2 shrink-0 ${
                              idx === activeImageIdx
                                ? 'border-[#075B35] dark:border-[#65B832]'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img src={url} alt="" className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Technical & Service Details */}
                  <div className="rounded-2xl bg-[#f6faf3] dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`px-2.5 py-1 rounded-full border font-semibold ${locTrust.badgeClass}`}>
                        <i className="ri-map-pin-line mr-1"></i>
                        {locTrust.label}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] font-semibold inline-flex items-center gap-1.5">
                        <YantraIcon
                          category={detail.category}
                          iconKey={detail.catalogueItem?.iconKey}
                          className="w-3.5 h-3.5 text-[#075B35] dark:text-[#8BCF63]"
                        />
                        {detail.brand} • {detail.modelName} ({detail.manufacturingYear})
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-[#F3F7F1] leading-relaxed">
                      <strong>{isHindi ? 'सेवा क्षेत्र:' : 'Service Area:'}</strong>{' '}
                      {[
                        detail.serviceLocation?.village,
                        detail.serviceLocation?.tehsil,
                        detail.serviceLocation?.district,
                        detail.serviceLocation?.state,
                      ]
                        .filter(Boolean)
                        .join(', ')}{' '}
                      ({detail.serviceLocation?.pinCode}) •{' '}
                      {isHindi
                        ? `दायरा ${detail.serviceLocation?.serviceRadiusKm || 25} किमी`
                        : `${detail.serviceLocation?.serviceRadiusKm || 25} km radius`}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="rounded-xl bg-white dark:bg-[#101B16] p-2.5 border border-[#d9ead3] dark:border-[#34483A]">
                        <span className="text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'मुख्य किराया दर' : 'Base Rate'}
                        </span>
                        <strong className="text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                          {formatInr(pricing.rateInr)} / {unitMeta.shortUnit}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-[#101B16] p-2.5 border border-[#d9ead3] dark:border-[#34483A]">
                        <span className="text-slate-500 dark:text-[#B6C5B8] block">
                          {isHindi ? 'आवागमन शुल्क' : 'Transport Charge'}
                        </span>
                        <strong className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                          {formatInr(pricing.transportChargeInr || 0)}
                        </strong>
                      </div>
                    </div>

                    {(detail.descriptionHi || detail.descriptionEn) && (
                      <p className="text-slate-600 dark:text-[#B6C5B8] pt-1">
                        {isHindi && detail.descriptionHi ? detail.descriptionHi : detail.descriptionEn}
                      </p>
                    )}

                    {/* Prominent Operator + Offline Settlement Disclosures */}
                    <div className="space-y-2 pt-2">
                      <div className="rounded-xl bg-[#e7f3fe] dark:bg-[#152626] border border-[#c4e1fc] dark:border-[#244252] p-2.5 text-[#0D5C8A] dark:text-[#8FD1FA] font-semibold">
                        <i className="ri-user-star-line mr-1.5"></i>
                        {isHindi
                          ? 'ऑपरेटर/चालक सेवा बुकिंग की पुष्टि पर उपलब्ध कराई जाएगी।'
                          : 'Operator/driver service will be provided upon booking confirmation.'}
                      </div>
                      <div className="rounded-xl bg-[#fdf3db] dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] p-2.5 text-[#8a5500] dark:text-[#F0B429] font-semibold">
                        <i className="ri-hand-coin-line mr-1.5"></i>
                        {isHindi
                          ? 'भुगतान: मशीन सेवा प्रदाता को सीधे / Offline Direct Settlement.'
                          : 'Payment: Offline Direct Settlement with the service provider.'}
                      </div>
                    </div>

                    {/* Public Verified Farmer Reviews */}
                    <div className="pt-3 border-t border-[#e5f0dd] dark:border-[#34483A] space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-[#B6C5B8]">
                          {isHindi ? 'किसान समीक्षाएं' : 'Verified Farmer Reviews'}
                        </h4>
                        <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                          {Number(reviewsData?.ratingCount ?? detail.ratingCount ?? 0) > 0
                            ? `★ ${Number(reviewsData?.ratingAverage ?? detail.ratingAverage ?? 0).toFixed(1)} (${reviewsData?.ratingCount ?? detail.ratingCount})`
                            : isHindi
                              ? 'अभी कोई समीक्षा नहीं'
                              : 'No reviews yet'}
                        </span>
                      </div>

                      {loadingReviews ? (
                        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                          {isHindi ? 'समीक्षाएं लोड हो रही हैं...' : 'Loading reviews...'}
                        </p>
                      ) : Array.isArray(reviewsData?.reviews) && reviewsData.reviews.length > 0 ? (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {reviewsData.reviews.map((rev) => (
                            <div
                              key={rev._id}
                              className="rounded-xl bg-[#f8fbf6] dark:bg-[#101B16] border border-[#d9ead3] dark:border-[#34483A] p-2.5 text-[11px] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-800 dark:text-[#F3F7F1]">
                                  {rev.farmerName || (isHindi ? 'किसान' : 'Farmer')}
                                </span>
                                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                                  ★ {rev.overallRating}/5
                                </span>
                              </div>
                              {rev.comment && (
                                <p className="text-slate-600 dark:text-[#B6C5B8]">{rev.comment}</p>
                              )}
                              <p className="text-[10px] text-slate-400">
                                {isHindi ? 'मशीन' : 'Machine'}: {rev.machineRating}/5 •{' '}
                                {isHindi ? 'ऑपरेटर' : 'Operator'}: {rev.operatorRating}/5 •{' '}
                                {formatIstTimestamp(rev.createdAt, isHindi)}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] italic">
                          {isHindi
                            ? 'इस मशीन पर अभी कोई सार्वजनिक समीक्षा उपलब्ध नहीं है।'
                            : 'No public farmer reviews recorded for this machine yet.'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Availability & Booking Request Form */}
                <form onSubmit={handleSubmitBooking} className="lg:col-span-7 space-y-4">
                  {/* Step 1: Date & Live IST Hourly Availability */}
                  <div className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                          {isHindi ? '1. सेवा तिथि और लाइव स्लॉट जांचें (IST)' : '1. Service Date & Live Slot Availability (IST)'}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                          {isHindi
                            ? 'केवल मशीन और उपलब्ध ऑपरेटर दोनों खाली होने पर ही स्लॉट हरा दिखेगा।'
                            : 'Slots appear available only when both the machine and an eligible operator are free.'}
                        </p>
                      </div>
                      <input
                        type="date"
                        min={minDate}
                        max={maxDate}
                        value={serviceDate}
                        onChange={(e) => setServiceDate(e.target.value)}
                        aria-label={isHindi ? 'सेवा तिथि चुनें' : 'Select service date'}
                        className="px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm font-semibold text-slate-900 dark:text-[#F3F7F1]"
                      />
                    </div>

                    {loadingAvail ? (
                      <div className="py-4 text-center text-xs text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'लाइव उपलब्धता जांची जा रही है...' : 'Checking live machine & operator availability...'}
                      </div>
                    ) : availError ? (
                      <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200">
                        {availError}
                      </div>
                    ) : availability ? (
                      <div className="space-y-2.5">
                        {!availability.hasEligibleOperatorOnDate && (
                          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 font-medium">
                            <i className="ri-alert-line mr-1.5"></i>
                            {isHindi
                              ? 'इस तिथि पर प्रदाता के पास इस मशीन के लिए कोई सक्रिय/उपलब्ध ऑपरेटर नहीं है। कृपया दूसरी तिथि चुनें।'
                              : 'No active eligible operator is available for this machine on the selected date. Please pick another date.'}
                          </div>
                        )}
                        {unit === 'DAY' &&
                          availability.hasEligibleOperatorOnDate &&
                          !availability.isFullDayAvailable && (
                            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 font-medium">
                              <i className="ri-alert-line mr-1.5"></i>
                              {isHindi
                                ? 'इस तिथि के कुछ घंटे पहले से बुक हैं, इसलिए पूर्ण-दिवस बुकिंग उपलब्ध नहीं है। कृपया दूसरी तिथि चुनें।'
                                : 'Full-day rental is unavailable on this date because one or more slots are already reserved.'}
                            </div>
                          )}

                        {unit !== 'DAY' && hourlySlots.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                              <span>
                                {isHindi ? 'सुबह 05:00 से रात 22:00 के स्लॉट (या नीचे समय चुनें):' : 'Click an available IST hour below to set start time:'}
                              </span>
                              <span>
                                {availability.availableHours.length}/24 {isHindi ? 'उपलब्ध' : 'free'}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                              {hourlySlots.slice(5, 23).map((slot) => {
                                const isSelected =
                                  Number(startHour) === slot.hour ||
                                  (estimate?.slotHours || []).includes(slot.hour);
                                return (
                                  <button
                                    key={slot.hour}
                                    type="button"
                                    disabled={!slot.available}
                                    onClick={() => setStartHour(slot.hour)}
                                    title={
                                      slot.available
                                        ? `${formatHourIst(slot.hour)} IST`
                                        : getUnavailableSlotLabel(slot.unavailableReason, isHindi)
                                    }
                                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                      !slot.available
                                        ? 'bg-slate-100 dark:bg-[#101B16] text-slate-400 dark:text-slate-600 border-slate-200 dark:border-[#2a3b30] line-through cursor-not-allowed'
                                        : isSelected
                                          ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                                          : 'bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border-[#cde7bd] dark:border-[#34483A] hover:border-[#075B35]'
                                    }`}
                                  >
                                    {formatHourIst(slot.hour)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Quantity & Time Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {unit !== 'DAY' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                            {isHindi ? 'प्रारंभ समय (IST)' : 'Start Hour (IST)'}
                          </label>
                          <select
                            value={startHour}
                            onChange={(e) => setStartHour(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm font-semibold"
                          >
                            {Array.from({ length: 24 }, (_, h) => (
                              <option key={h} value={h}>
                                {formatHourIst(h)} IST
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                          {unitMeta.quantityLabel}
                        </label>
                        {unit === 'DAY' ? (
                          <div className="px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#edf8e4]/60 dark:bg-[#1E3025] text-sm font-bold text-[#075B35] dark:text-[#8BCF63]">
                            1 {unitMeta.shortUnit} (00:00 – 24:00 IST)
                          </div>
                        ) : (
                          <input
                            type="number"
                            min={pricing.minBookingUnits || 1}
                            max={unit === 'HOUR' ? 24 : 50}
                            step={unit === 'ACRE' ? '0.5' : '1'}
                            value={requestedUnits}
                            onChange={(e) => setRequestedUnits(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-sm font-semibold"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Real Server Price Estimate */}
                  <div className="rounded-2xl border border-[#cde7bd] dark:border-[#34483A] bg-[#edf8e4]/60 dark:bg-[#1E3025] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                        {isHindi ? '2. अनुमानित किराया विवरण (सरकारी/सिस्टम गणना)' : '2. Server-Calculated Price Estimate'}
                      </h3>
                      {loadingEstimate && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8]">
                          {isHindi ? 'गणना हो रही है...' : 'Calculating...'}
                        </span>
                      )}
                    </div>

                    {estimateError ? (
                      <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{estimateError}</p>
                    ) : estimate?.priceSnapshot ? (
                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-700 dark:text-[#F3F7F1]">
                          <span>
                            {isHindi ? 'मूल किराया' : 'Base Rental'} ({estimate.priceSnapshot.unitsBilled} ×{' '}
                            {formatInr(estimate.priceSnapshot.unitRateInr)})
                          </span>
                          <span className="font-bold">{formatInr(estimate.priceSnapshot.baseRentalInr)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                          <span>{isHindi ? 'परिवहन शुल्क' : 'Transport Charge'}</span>
                          <span>{formatInr(estimate.priceSnapshot.transportChargeInr)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                          <span>{isHindi ? 'ऑपरेटर शुल्क' : 'Operator Charge'}</span>
                          <span>{formatInr(estimate.priceSnapshot.operatorChargeInr)}</span>
                        </div>
                        {estimate.priceSnapshot.otherChargeInr > 0 && (
                          <div className="flex justify-between text-slate-600 dark:text-[#B6C5B8]">
                            <span>{isHindi ? 'अन्य शुल्क' : 'Other Charges'}</span>
                            <span>{formatInr(estimate.priceSnapshot.otherChargeInr)}</span>
                          </div>
                        )}
                        <div className="border-t border-[#cde7bd] dark:border-[#34483A] pt-2 mt-1 flex items-center justify-between text-sm font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                          <span>
                            {isHindi ? 'कुल अनुमानित राशि' : 'Total Estimated'} (
                            {formatHourWindowIst(estimate.startHour, estimate.endHour)})
                          </span>
                          <span>{formatInr(estimate.priceSnapshot.totalEstimatedInr)}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Step 3: Farm Service Location (All 36 Indian States/UTs) */}
                  <div className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                      {isHindi ? '3. खेत का स्थान (जहाँ मशीन चाहिए)' : '3. Farm Service Location'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                          {isHindi ? 'राज्य / केंद्र शासित प्रदेश *' : 'State / UT *'}
                        </label>
                        <select
                          required
                          value={farmState}
                          onChange={(e) => {
                            setFarmState(e.target.value);
                            setFarmDistrict('');
                            setFarmTehsil('');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                        >
                          <option value="">{isHindi ? 'राज्य चुनें' : 'Select State/UT'}</option>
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
                          value={farmDistrict}
                          onChange={(e) => {
                            setFarmDistrict(e.target.value);
                            setFarmTehsil('');
                          }}
                          disabled={!farmState}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm disabled:opacity-60"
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
                          {isHindi ? 'तहसील / ब्लॉक' : 'Tehsil / Sub-District'}
                        </label>
                        {subDistrictsList.length > 0 ? (
                          <select
                            value={farmTehsil}
                            onChange={(e) => setFarmTehsil(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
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
                            value={farmTehsil}
                            onChange={(e) => setFarmTehsil(e.target.value)}
                            placeholder={isHindi ? 'तहसील लिखें' : 'Enter tehsil'}
                            className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                          {isHindi ? 'पिन कोड (6 अंक) *' : 'PIN Code (6 digits) *'}
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={farmPin}
                          onChange={(e) => setFarmPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="e.g. 226001"
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                          {isHindi ? 'गांव / कस्बा' : 'Village / Town'}
                        </label>
                        <input
                          type="text"
                          value={farmVillage}
                          onChange={(e) => setFarmVillage(e.target.value)}
                          placeholder={isHindi ? 'गांव का नाम' : 'Village name'}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                          {isHindi ? 'नज़दीकी पहचान / नोट्स' : 'Landmark / Notes'}
                        </label>
                        <input
                          type="text"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          placeholder={isHindi ? 'जैसे: नहर पुलिया के पास' : 'e.g. Near canal road'}
                          className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#B6C5B8] mb-1">
                        {isHindi ? 'प्रदाता के लिए अतिरिक्त निर्देश (वैकल्पिक)' : 'Notes for Provider (Optional)'}
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={farmerNotes}
                        onChange={(e) => setFarmerNotes(e.target.value)}
                        placeholder={isHindi ? 'फसल या खेत के रास्ते की जानकारी...' : 'Crop or field access details...'}
                        className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  {submitError && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
                      <i className="ri-error-warning-line mr-1.5"></i>
                      {submitError}
                    </div>
                  )}

                  {!isAuthenticated ? (
                    <div className="rounded-2xl bg-[#fdf3db] dark:bg-[#2A2416] border border-[#f4dfaa] dark:border-[#4b3e1d] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-[#8a5500] dark:text-[#F0B429]">
                        {isHindi
                          ? 'बुकिंग अनुरोध भेजने के लिए कृपया अपने किसान खाते में लॉगिन करें।'
                          : 'Please sign in with your Krishi Setu farmer account to submit a booking request.'}
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="px-4 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs font-bold shrink-0 transition"
                      >
                        {isHindi ? 'लॉगिन / पंजीकरण करें' : 'Sign In / Register'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-sm font-semibold text-slate-700 dark:text-[#F3F7F1]"
                      >
                        {isHindi ? 'रद्द करें' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || !canBookOnSelectedDate || Boolean(estimateError)}
                        className="px-6 py-3 rounded-xl bg-[#075B35] hover:bg-[#054528] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-extrabold shadow-sm transition flex items-center gap-2"
                      >
                        {submitting && <i className="ri-loader-4-line animate-spin"></i>}
                        {isHindi ? 'बुकिंग अनुरोध भेजें' : 'Submit Booking Request'}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
