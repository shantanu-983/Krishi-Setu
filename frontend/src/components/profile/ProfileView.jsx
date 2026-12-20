import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../api/client';
import FeaturePageHeader from '../common/FeaturePageHeader';
import krishiHeroImg from '../../assets/krishi-hero-sunrise.jpg';

const FALLBACK_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export default function ProfileView() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const { language } = useLanguage();
  const isHindi = language === 'hi';

  const [statesList, setStatesList] = useState(FALLBACK_STATES);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [village, setVillage] = useState(user?.villageName || user?.village || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [block, setBlock] = useState(user?.block || '');
  const [landHolding, setLandHolding] = useState(
    user?.farmSizeAcres !== undefined ? String(user.farmSizeAcres) : ''
  );
  const [stateName, setStateName] = useState(user?.state || '');
  const [soilType, setSoilType] = useState(user?.soilType || '');
  const [waterSource, setWaterSource] = useState(user?.irrigationSource || '');
  const [primaryCrop, setPrimaryCrop] = useState(user?.primaryCrops?.[0] || '');
  const [farmerCategory, setFarmerCategory] = useState(user?.farmerCategory || '');

  // Extended Yojana Eligibility Fields (privacy-safe)
  const [landOwnershipStatus, setLandOwnershipStatus] = useState(user?.landOwnershipStatus || '');
  const [farmingType, setFarmingType] = useState(user?.farmingType || '');
  const [currentSeason, setCurrentSeason] = useState(user?.currentSeason || '');
  const [horticultureInput, setHorticultureInput] = useState(
    (user?.horticultureCrops || []).join(', ')
  );
  const [age, setAge] = useState(user?.age !== undefined ? String(user.age) : '');
  const [socialCategory, setSocialCategory] = useState(user?.socialCategory || '');
  const [livestockOwnership, setLivestockOwnership] = useState(Boolean(user?.livestockOwnership));
  const [dairyActivity, setDairyActivity] = useState(Boolean(user?.dairyActivity));
  const [fisheriesActivity, setFisheriesActivity] = useState(Boolean(user?.fisheriesActivity));
  const [fpoMembership, setFpoMembership] = useState(Boolean(user?.fpoMembership));
  const [hasBankAccount, setHasBankAccount] = useState(
    user?.hasBankAccount !== undefined ? Boolean(user.hasBankAccount) : true
  );
  const [pmKisanRegistered, setPmKisanRegistered] = useState(Boolean(user?.pmKisanRegistered));
  const [kccStatus, setKccStatus] = useState(user?.kccStatus || '');
  const [soilHealthCardAvailable, setSoilHealthCardAvailable] = useState(
    Boolean(user?.soilHealthCardAvailable)
  );
  const [hasElectricityConnection, setHasElectricityConnection] = useState(
    Boolean(user?.hasElectricityConnection)
  );
  const [isIncomeTaxPayer, setIsIncomeTaxPayer] = useState(
    user?.isIncomeTaxPayer !== undefined ? (user.isIncomeTaxPayer ? 'yes' : 'no') : ''
  );
  const [isGovtOrExcludedCategory, setIsGovtOrExcludedCategory] = useState(
    user?.isGovtOrExcludedCategory !== undefined
      ? user.isGovtOrExcludedCategory
        ? 'yes'
        : 'no'
      : ''
  );
  const [hasSocialSecurityCoverage, setHasSocialSecurityCoverage] = useState(
    user?.hasSocialSecurityCoverage !== undefined
      ? user.hasSocialSecurityCoverage
        ? 'yes'
        : 'no'
      : ''
  );
  const [landHeldBeforeFeb2019OrInherited, setLandHeldBeforeFeb2019OrInherited] = useState(
    user?.landHeldBeforeFeb2019OrInherited !== undefined
      ? user.landHeldBeforeFeb2019OrInherited
        ? 'yes'
        : 'no'
      : ''
  );
  const [landHeldBeforeAug2019, setLandHeldBeforeAug2019] = useState(
    user?.landHeldBeforeAug2019 !== undefined ? (user.landHeldBeforeAug2019 ? 'yes' : 'no') : ''
  );

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    api
      .getStates()
      .then((res) => {
        if (mounted && res.ok && Array.isArray(res.data) && res.data.length > 0) {
          setStatesList(res.data.map((s) => s.name));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setVillage(user.villageName || user.village || '');
      setDistrict(user.district || '');
      setBlock(user.block || '');
      setLandHolding(user.farmSizeAcres !== undefined ? String(user.farmSizeAcres) : '');
      setStateName(user.state || '');
      setSoilType(user.soilType || '');
      setWaterSource(user.irrigationSource || '');
      setPrimaryCrop(user.primaryCrops?.[0] || '');
      setFarmerCategory(user.farmerCategory || '');
      setLandOwnershipStatus(user.landOwnershipStatus || '');
      setFarmingType(user.farmingType || '');
      setCurrentSeason(user.currentSeason || '');
      setHorticultureInput((user.horticultureCrops || []).join(', '));
      setAge(user.age !== undefined ? String(user.age) : '');
      setSocialCategory(user.socialCategory || '');
      setLivestockOwnership(Boolean(user.livestockOwnership));
      setDairyActivity(Boolean(user.dairyActivity));
      setFisheriesActivity(Boolean(user.fisheriesActivity));
      setFpoMembership(Boolean(user.fpoMembership));
      setHasBankAccount(user.hasBankAccount !== undefined ? Boolean(user.hasBankAccount) : true);
      setPmKisanRegistered(Boolean(user.pmKisanRegistered));
      setKccStatus(user.kccStatus || '');
      setSoilHealthCardAvailable(Boolean(user.soilHealthCardAvailable));
      setHasElectricityConnection(Boolean(user.hasElectricityConnection));
      setIsIncomeTaxPayer(
        user.isIncomeTaxPayer !== undefined ? (user.isIncomeTaxPayer ? 'yes' : 'no') : ''
      );
      setIsGovtOrExcludedCategory(
        user.isGovtOrExcludedCategory !== undefined
          ? user.isGovtOrExcludedCategory
            ? 'yes'
            : 'no'
          : ''
      );
      setHasSocialSecurityCoverage(
        user.hasSocialSecurityCoverage !== undefined
          ? user.hasSocialSecurityCoverage
            ? 'yes'
            : 'no'
          : ''
      );
      setLandHeldBeforeFeb2019OrInherited(
        user.landHeldBeforeFeb2019OrInherited !== undefined
          ? user.landHeldBeforeFeb2019OrInherited
            ? 'yes'
            : 'no'
          : ''
      );
      setLandHeldBeforeAug2019(
        user.landHeldBeforeAug2019 !== undefined ? (user.landHeldBeforeAug2019 ? 'yes' : 'no') : ''
      );
    } else {
      // Load guest profile from localStorage if available
      try {
        const saved = localStorage.getItem('krishi_guest_profile');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.name) setName(parsed.name);
          if (parsed.state) setStateName(parsed.state);
          if (parsed.district) setDistrict(parsed.district);
          if (parsed.block) setBlock(parsed.block);
          if (parsed.villageName) setVillage(parsed.villageName);
          if (parsed.farmSizeAcres !== undefined) setLandHolding(String(parsed.farmSizeAcres));
          if (parsed.soilType) setSoilType(parsed.soilType);
          if (parsed.irrigationSource) setWaterSource(parsed.irrigationSource);
          if (parsed.primaryCrops?.[0]) setPrimaryCrop(parsed.primaryCrops[0]);
          if (parsed.farmerCategory) setFarmerCategory(parsed.farmerCategory);
          if (parsed.landOwnershipStatus) setLandOwnershipStatus(parsed.landOwnershipStatus);
          if (parsed.farmingType) setFarmingType(parsed.farmingType);
          if (parsed.currentSeason) setCurrentSeason(parsed.currentSeason);
          if (parsed.horticultureCrops) setHorticultureInput(parsed.horticultureCrops.join(', '));
          if (parsed.age !== undefined) setAge(String(parsed.age));
          if (parsed.socialCategory) setSocialCategory(parsed.socialCategory);
          if (parsed.livestockOwnership !== undefined) setLivestockOwnership(parsed.livestockOwnership);
          if (parsed.dairyActivity !== undefined) setDairyActivity(parsed.dairyActivity);
          if (parsed.fisheriesActivity !== undefined) setFisheriesActivity(parsed.fisheriesActivity);
          if (parsed.fpoMembership !== undefined) setFpoMembership(parsed.fpoMembership);
          if (parsed.hasBankAccount !== undefined) setHasBankAccount(parsed.hasBankAccount);
          if (parsed.pmKisanRegistered !== undefined) setPmKisanRegistered(parsed.pmKisanRegistered);
          if (parsed.kccStatus) setKccStatus(parsed.kccStatus);
          if (parsed.soilHealthCardAvailable !== undefined) {
            setSoilHealthCardAvailable(parsed.soilHealthCardAvailable);
          }
          if (parsed.hasElectricityConnection !== undefined) {
            setHasElectricityConnection(parsed.hasElectricityConnection);
          }
        }
      } catch {
        // Ignore
      }
    }
  }, [user]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError('');

    const parsedAcres = landHolding ? parseFloat(landHolding) : undefined;
    const parsedAge = age ? parseInt(age, 10) : undefined;
    const hortCrops = horticultureInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const payload = {
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(stateName ? { state: stateName } : {}),
      ...(district.trim() ? { district: district.trim() } : {}),
      ...(block.trim() ? { block: block.trim() } : {}),
      ...(village.trim() ? { villageName: village.trim() } : {}),
      ...(parsedAcres !== undefined && !Number.isNaN(parsedAcres)
        ? { farmSizeAcres: parsedAcres }
        : {}),
      ...(soilType ? { soilType } : {}),
      ...(waterSource ? { irrigationSource: waterSource } : {}),
      ...(primaryCrop ? { primaryCrops: [primaryCrop] } : {}),
      ...(farmerCategory ? { farmerCategory } : {}),
      ...(landOwnershipStatus ? { landOwnershipStatus } : {}),
      ...(farmingType ? { farmingType } : {}),
      ...(currentSeason ? { currentSeason } : {}),
      horticultureCrops: hortCrops,
      ...(parsedAge !== undefined && !Number.isNaN(parsedAge) ? { age: parsedAge } : {}),
      ...(socialCategory ? { socialCategory } : {}),
      livestockOwnership,
      dairyActivity,
      fisheriesActivity,
      fpoMembership,
      hasBankAccount,
      pmKisanRegistered,
      ...(kccStatus ? { kccStatus } : {}),
      soilHealthCardAvailable,
      hasElectricityConnection,
      ...(isIncomeTaxPayer ? { isIncomeTaxPayer: isIncomeTaxPayer === 'yes' } : {}),
      ...(isGovtOrExcludedCategory
        ? { isGovtOrExcludedCategory: isGovtOrExcludedCategory === 'yes' }
        : {}),
      ...(hasSocialSecurityCoverage
        ? { hasSocialSecurityCoverage: hasSocialSecurityCoverage === 'yes' }
        : {}),
      ...(landHeldBeforeFeb2019OrInherited
        ? { landHeldBeforeFeb2019OrInherited: landHeldBeforeFeb2019OrInherited === 'yes' }
        : {}),
      ...(landHeldBeforeAug2019
        ? { landHeldBeforeAug2019: landHeldBeforeAug2019 === 'yes' }
        : {}),
    };

    if (isAuthenticated && updateProfile) {
      const res = await updateProfile(payload);
      if (!res.success) {
        setSaveError(res.error || 'Profile update failed');
        setSaving(false);
        return;
      }
    } else {
      try {
        localStorage.setItem('krishi_guest_profile', JSON.stringify(payload));
      } catch {
        // Ignore storage errors
      }
    }

    setSaving(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3500);
  }

  return (
    <div className="space-y-6 pb-12">
      <FeaturePageHeader
        tone="green"
        image={krishiHeroImg}
        imageAlt={isHindi ? 'किसान व खेत प्रोफाइल' : 'Kisan and Farm Profile'}
        badge={isHindi ? 'किसान एवं खेत प्रोफाइल' : 'Kisan & Farm Profile'}
        statusText={
          isAuthenticated
            ? isHindi
              ? 'खाता सिंक है'
              : 'Synced Farmer Account'
            : isHindi
            ? 'अतिथि सत्र'
            : 'Guest Session'
        }
        title={isHindi ? 'आपका खेत। सही सरकारी सहायता।' : 'Your farm. Personalized scheme matching.'}
        subtitle={
          isHindi
            ? 'एक बार अपना बुनियादी कृषि विवरण दर्ज करें — कृषि सेतु इसी जानकारी से फसल आकलन और पात्र सरकारी योजनाएं खोजता है।'
            : 'Provide your farming details once — Krishi Setu uses them across Crop Assessment and Yojanaye to identify relevant Central & State schemes.'
        }
      />

      {/* Privacy Safeguard Banner */}
      <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl p-4 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
        <i className="ri-shield-user-line text-base shrink-0 mt-0.5"></i>
        <span>
          {isHindi
            ? 'गोपनीयता सुरक्षा: पात्रता जांचने के लिए कभी भी आधार नंबर, बैंक खाता नंबर, OTP या पासवर्ड दर्ज न करें। हम केवल न्यूनतम आवश्यक कृषि जानकारी सहेजते हैं।'
            : 'Privacy Protection: Never enter Aadhaar number, bank account number, OTP, or passwords here. Only minimal non-sensitive farming parameters are used for eligibility discovery.'}
        </span>
      </div>

      {/* Profile Summary Header Card */}
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-6 shadow-xs flex items-center gap-5 sm:gap-6">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#e6f3ee] dark:bg-emerald-950/60 flex items-center justify-center text-[#1a5b46] dark:text-emerald-300 text-2xl font-bold shrink-0">
          <i className="ri-user-smile-line"></i>
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F3F7F1]">
            {name || (isHindi ? 'किसान साथी' : 'Farmer Profile')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#B6C5B8] mt-0.5">
            {[village, district, stateName].filter(Boolean).join(', ') ||
              (isHindi ? 'स्थान अभी चयनित नहीं है' : 'Location not specified yet')}
          </p>
          <span className="inline-block mt-2 bg-[#e6f3ee] dark:bg-emerald-950/40 text-[#1a5b46] dark:text-emerald-300 text-xs font-semibold px-3 py-1 rounded-full">
            {isAuthenticated
              ? isHindi
                ? 'पंजीकृत खाता (डेटाबेस में सुरक्षित)'
                : 'Authenticated Account (Synced)'
              : isHindi
              ? 'अतिथि सत्र प्रोफाइल'
              : 'Guest Session Profile'}
          </span>
        </div>
      </div>

      {/* Farm Details Form */}
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Section 1: Location & Basic Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1] border-b border-slate-100 dark:border-[#34483A] pb-2">
              {isHindi ? '1. स्थान एवं बुनियादी विवरण' : '1. Location & Personal Details'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'किसान का नाम' : 'Farmer name'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isHindi ? 'आपका नाम' : 'Your full name'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'राज्य / केंद्र शासित प्रदेश' : 'State / Union Territory'}
                </label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- राज्य चुनें --' : '-- Select State/UT --'}</option>
                  {statesList.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'जिला' : 'District'}
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder={isHindi ? 'जैसे: इंदौर / लखनऊ' : 'e.g. Indore / Lucknow'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'ब्लॉक / तहसील' : 'Block / Tehsil'}
                </label>
                <input
                  type="text"
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                  placeholder={isHindi ? 'तहसील / ब्लॉक' : 'Block / Tehsil'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'गांव' : 'Village'}
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={isHindi ? 'गांव का नाम' : 'Village name'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'आयु (वर्ष — पेंशन योजना हेतु वैकल्पिक)' : 'Age (years — optional for pension schemes)'}
                </label>
                <input
                  type="number"
                  min="18"
                  max="100"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 34"
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Land & Crop Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1] border-b border-slate-100 dark:border-[#34483A] pb-2">
              {isHindi ? '2. भूमि एवं फसल विवरण' : '2. Land & Crop Information'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'भूमि स्वामित्व स्थिति' : 'Land Ownership Status'}
                </label>
                <select
                  value={landOwnershipStatus}
                  onChange={(e) => setLandOwnershipStatus(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                  <option value="OWNER">{isHindi ? 'स्वयं की भूमि (Owner)' : 'Land Owner'}</option>
                  <option value="TENANT">{isHindi ? 'पट्टेदार किसान (Tenant)' : 'Tenant Farmer'}</option>
                  <option value="SHARECROPPER">{isHindi ? 'बंटाईदार (Sharecropper)' : 'Sharecropper'}</option>
                  <option value="LEASED">{isHindi ? 'पंजीकृत लीज (Leased)' : 'Registered Lease'}</option>
                  <option value="LANDLESS">{isHindi ? 'भूमिहीन कृषि श्रमिक' : 'Landless'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'कुल कृषि भूमि (एकड़)' : 'Total Agricultural Land (acres)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={landHolding}
                  onChange={(e) => setLandHolding(e.target.value)}
                  placeholder="e.g. 2.5"
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'किसान श्रेणी' : 'Farmer Category'}
                </label>
                <select
                  value={farmerCategory}
                  onChange={(e) => setFarmerCategory(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- भूमि अनुसार स्वतः --' : '-- Auto from acreage --'}</option>
                  <option value="MARGINAL">{isHindi ? 'सीमांत किसान (1 हेक्टेयर से कम)' : 'Marginal (< 1 ha)'}</option>
                  <option value="SMALL">{isHindi ? 'लघु किसान (1–2 हेक्टेयर)' : 'Small (1–2 ha)'}</option>
                  <option value="SEMI_MEDIUM">{isHindi ? 'अर्ध-मध्यम (2–4 हेक्टेयर)' : 'Semi-Medium (2–4 ha)'}</option>
                  <option value="MEDIUM">{isHindi ? 'मध्यम (4–10 हेक्टेयर)' : 'Medium (4–10 ha)'}</option>
                  <option value="LARGE">{isHindi ? 'बड़ा किसान (>10 हेक्टेयर)' : 'Large (>10 ha)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'सिंचाई / जल स्रोत' : 'Irrigation / Water Source'}
                </label>
                <select
                  value={waterSource}
                  onChange={(e) => setWaterSource(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                  <option value="Borewell">{isHindi ? 'बोरवेल / ट्यूबवेल' : 'Borewell'}</option>
                  <option value="Canal">{isHindi ? 'नहर सिंचाई' : 'Canal'}</option>
                  <option value="Open Well">{isHindi ? 'कुआं' : 'Open Well'}</option>
                  <option value="Drip Irrigation">{isHindi ? 'ड्रिप / स्प्रिंकलर' : 'Drip / Sprinkler'}</option>
                  <option value="Rainfed">{isHindi ? 'वर्षा आधारित (असिंचित)' : 'Rainfed'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'मुख्य फसल' : 'Primary Crop'}
                </label>
                <input
                  type="text"
                  value={primaryCrop}
                  onChange={(e) => setPrimaryCrop(e.target.value)}
                  placeholder={isHindi ? 'जैसे: Wheat, Soybean, Paddy' : 'e.g. Wheat, Soybean, Paddy'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'खेती का तरीका' : 'Farming Type'}
                </label>
                <select
                  value={farmingType}
                  onChange={(e) => setFarmingType(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                  <option value="CONVENTIONAL">{isHindi ? 'पारंपरिक खेती' : 'Conventional'}</option>
                  <option value="ORGANIC">{isHindi ? 'जैविक खेती (Organic)' : 'Organic Farming'}</option>
                  <option value="NATURAL">{isHindi ? 'प्राकृतिक खेती (Natural)' : 'Natural Farming'}</option>
                  <option value="MIXED">{isHindi ? 'मिश्रित खेती' : 'Mixed'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'बागवानी फसलें (यदि हों)' : 'Horticulture Crops (optional)'}
                </label>
                <input
                  type="text"
                  value={horticultureInput}
                  onChange={(e) => setHorticultureInput(e.target.value)}
                  placeholder={isHindi ? 'जैसे: टमाटर, आम, प्याज' : 'e.g. Tomato, Mango, Onion'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'सामाजिक श्रेणी (सब्सिडी दर हेतु वैकल्पिक)' : 'Social Category (optional for subsidy slabs)'}
                </label>
                <select
                  value={socialCategory}
                  onChange={(e) => setSocialCategory(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Optional --'}</option>
                  <option value="GENERAL">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5">
                  {isHindi ? 'केसीसी (KCC) स्थिति' : 'KCC Status'}
                </label>
                <select
                  value={kccStatus}
                  onChange={(e) => setKccStatus(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                  <option value="ACTIVE">{isHindi ? 'सक्रिय केसीसी है' : 'Active KCC'}</option>
                  <option value="NONE">{isHindi ? 'केसीसी नहीं है' : 'No KCC'}</option>
                  <option value="APPLIED">{isHindi ? 'आवेदन किया है' : 'Applied'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Allied Activities & Registrations */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1] border-b border-slate-100 dark:border-[#34483A] pb-2">
              {isHindi ? '3. संबद्ध कृषि गतिविधियां एवं पंजीकरण' : '3. Allied Activities & Registrations'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  checked: livestockOwnership,
                  setter: setLivestockOwnership,
                  hi: 'पशुपालन (गाय/बकरी/मुर्गी)',
                  en: 'Livestock Ownership',
                },
                {
                  checked: dairyActivity,
                  setter: setDairyActivity,
                  hi: 'डेयरी / दुग्ध उत्पादन',
                  en: 'Dairy Farming Activity',
                },
                {
                  checked: fisheriesActivity,
                  setter: setFisheriesActivity,
                  hi: 'मत्स्य पालन',
                  en: 'Fisheries / Aquaculture',
                },
                {
                  checked: fpoMembership,
                  setter: setFpoMembership,
                  hi: 'FPO / सहकारी सदस्यता',
                  en: 'FPO / Cooperative Member',
                },
                {
                  checked: hasBankAccount,
                  setter: setHasBankAccount,
                  hi: 'डीबीटी हेतु बैंक खाता है',
                  en: 'Active Bank Account for DBT',
                },
                {
                  checked: pmKisanRegistered,
                  setter: setPmKisanRegistered,
                  hi: 'पीएम-किसान में पंजीकृत हैं',
                  en: 'Registered in PM-KISAN',
                },
                {
                  checked: soilHealthCardAvailable,
                  setter: setSoilHealthCardAvailable,
                  hi: 'मृदा स्वास्थ्य कार्ड उपलब्ध है',
                  en: 'Has Soil Health Card',
                },
                {
                  checked: hasElectricityConnection,
                  setter: setHasElectricityConnection,
                  hi: 'खेत पर बिजली कनेक्शन है',
                  en: 'Grid Electricity on Farm',
                },
              ].map((item, idx) => (
                <label
                  key={idx}
                  className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200/70 dark:border-[#34483A] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.setter(e.target.checked)}
                    className="rounded text-emerald-700 focus:ring-emerald-500"
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {isHindi ? item.hi : item.en}
                  </span>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs pt-2">
              {[
                {
                  val: isIncomeTaxPayer,
                  setter: setIsIncomeTaxPayer,
                  hi: 'क्या आयकर दाता हैं? (PM-KISAN अपवाद जांच)',
                  en: 'Income Tax Payer? (PM-KISAN exclusion)',
                  yesHi: 'हाँ (आयकर दाता)',
                  noHi: 'नहीं',
                },
                {
                  val: isGovtOrExcludedCategory,
                  setter: setIsGovtOrExcludedCategory,
                  hi: 'सरकारी/PSU कर्मी या ₹10k+ पेंशनभोगी?',
                  en: 'Govt/PSU Employee or ≥₹10k Pensioner?',
                  yesHi: 'हाँ (अपवाद श्रेणी)',
                  noHi: 'नहीं',
                },
                {
                  val: hasSocialSecurityCoverage,
                  setter: setHasSocialSecurityCoverage,
                  hi: 'NPS / EPFO / ESIC / PM-SYM सदस्य?',
                  en: 'Covered under NPS/EPFO/ESIC/PM-SYM?',
                  yesHi: 'हाँ',
                  noHi: 'नहीं',
                },
                {
                  val: landHeldBeforeFeb2019OrInherited,
                  setter: setLandHeldBeforeFeb2019OrInherited,
                  hi: 'भूमि 01.02.2019 से पूर्व / विरासत?',
                  en: 'Land Held ≤01.02.2019 or Inherited?',
                  yesHi: 'हाँ',
                  noHi: 'नहीं',
                },
                {
                  val: landHeldBeforeAug2019,
                  setter: setLandHeldBeforeAug2019,
                  hi: 'भूमि 01.08.2019 अभिलेखों में दर्ज?',
                  en: 'Land in 01.08.2019 State Records?',
                  yesHi: 'हाँ',
                  noHi: 'नहीं',
                },
              ].map((sel, i) => (
                <div key={i}>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? sel.hi : sel.en}
                  </label>
                  <select
                    value={sel.val}
                    onChange={(e) => sel.setter(e.target.value)}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Not Specified --'}</option>
                    <option value="no">{isHindi ? sel.noHi : 'No'}</option>
                    <option value="yes">{isHindi ? sel.yesHi : 'Yes'}</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={saving}
              className="bg-[#075B35] hover:bg-[#054528] text-white px-6 py-3 rounded-full text-xs font-bold shadow-xs transition inline-flex items-center gap-2"
            >
              <i className="ri-save-line text-sm text-emerald-300"></i>
              <span>
                {saving
                  ? isHindi
                    ? 'सहेज रहे हैं...'
                    : 'Saving...'
                  : isHindi
                  ? 'प्रोफाइल सहेजें व योजना पात्रता अपडेट करें'
                  : 'Save Profile & Update Eligibility'}
              </span>
            </button>

            {savedSuccess && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <i className="ri-checkbox-circle-fill text-emerald-600"></i>
                {isHindi ? 'प्रोफाइल सफलतापूर्वक सहेजी गई!' : 'Profile saved successfully!'}
              </span>
            )}
            {saveError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                {saveError}
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
