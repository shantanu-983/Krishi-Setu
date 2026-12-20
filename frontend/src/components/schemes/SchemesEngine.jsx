import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import {
  FALLBACK_CATEGORIES,
  INDIAN_STATES_UT,
  FIELD_TO_WIZARD_STEP,
  MANDATORY_ELIGIBILITY_DISCLAIMER,
  buildProfileFromSources,
  createEmptyProfileDraft,
  validateFarmerProfileForRecommendations,
} from './schemeConstants';
import FarmerProfileWizard from './FarmerProfileWizard';
import SchemeCard from './SchemeCard';
import SchemeDetailModal from './SchemeDetailModal';
import SchemeAdminPanel from './SchemeAdminPanel';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureSchemesImg from '../../assets/feature-schemes.jpg';

function schemeMatchesState(scheme, stateName) {
  if (!stateName) return true;
  if (!scheme.applicableStates || scheme.applicableStates.length === 0) return true;
  const target = stateName.trim().toLowerCase();
  return scheme.applicableStates.some((s) => s.trim().toLowerCase() === target);
}

export default function SchemesEngine() {
  const { language: globalLanguage, setLanguage: setGlobalLanguage } = useLanguage();
  const { user, isAuthenticated, updateProfile } = useAuth();

  // Default Yojanaye experience to simple Hindi unless user explicitly chose English
  const [localLanguage, setLocalLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem('krishi_schemes_language');
      if (saved === 'en' || saved === 'hi') return saved;
    } catch {
      // Ignore
    }
    return 'hi';
  });

  const prevGlobalLangRef = useRef(globalLanguage);
  useEffect(() => {
    if (prevGlobalLangRef.current !== globalLanguage) {
      prevGlobalLangRef.current = globalLanguage;
      const t = setTimeout(() => {
        setLocalLanguage(globalLanguage);
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [globalLanguage]);

  const isHindi = localLanguage === 'hi';

  function handleLanguageSwitch(lang) {
    setLocalLanguage(lang);
    try {
      localStorage.setItem('krishi_schemes_language', lang);
    } catch {
      // Ignore
    }
    if (setGlobalLanguage) setGlobalLanguage(lang);
  }

  // Progressive Farmer Profile Wizard State (no fabricated defaults)
  const [profileDraft, setProfileDraft] = useState(() => buildProfileFromSources(user));
  const [submittedProfile, setSubmittedProfile] = useState(() => {
    const initial = buildProfileFromSources(user);
    const check = validateFarmerProfileForRecommendations(initial);
    return check.valid ? check.payload : null;
  });
  const [isProfileStale, setIsProfileStale] = useState(false);
  const [profileValidationError, setProfileValidationError] = useState('');
  const [showProfileWizard, setShowProfileWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);

  const prevUserRef = useRef(user);
  useEffect(() => {
    if (prevUserRef.current !== user) {
      prevUserRef.current = user;
      const t = setTimeout(() => {
        const nextDraft = buildProfileFromSources(user);
        const check = validateFarmerProfileForRecommendations(nextDraft);
        setProfileDraft(nextDraft);
        setSubmittedProfile(check.valid ? check.payload : null);
        setIsProfileStale(false);
        setRecommendationResult(null);
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [user]);

  // Discovery, Tabs & Filter State
  const [activeTab, setActiveTab] = useState('all'); // all | eligible | potential | verification | not_eligible | admin
  const [showFilters, setShowFilters] = useState(true);
  const [showOtherStateSchemes, setShowOtherStateSchemes] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [selectedStateFilter, setSelectedStateFilter] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState('ALL');
  const [cropFilter, setCropFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [lifecycleStatusFilter, setLifecycleStatusFilter] = useState('ACTIVE');

  // API Data State
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [recommendationResult, setRecommendationResult] = useState(null);
  const [generalSchemes, setGeneralSchemes] = useState([]);
  const [lifecycleSchemes, setLifecycleSchemes] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal State
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const hasActiveVerifiedProfile = Boolean(submittedProfile && !isProfileStale);
  const sanitizedProfilePayload = useMemo(
    () => (hasActiveVerifiedProfile ? submittedProfile : {}),
    [hasActiveVerifiedProfile, submittedProfile]
  );

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const catRes = await api.getSchemeCategories();
      if (catRes.ok && Array.isArray(catRes.data) && catRes.data.length > 0) {
        setCategories(catRes.data);
      }

      if (hasActiveVerifiedProfile) {
        const recRes = await api.getSchemeRecommendations({
          farmerProfile: submittedProfile,
          state: selectedStateFilter || undefined,
          district: districtFilter.trim() || undefined,
          category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
          governmentLevel: selectedLevel !== 'ALL' ? selectedLevel : undefined,
          crop: cropFilter.trim() || undefined,
          eligibilityStatus: eligibilityFilter !== 'ALL' ? eligibilityFilter : undefined,
          search: searchTerm.trim() || undefined,
          includeExpiredOrInactive:
            lifecycleStatusFilter === 'EXPIRED' || lifecycleStatusFilter === 'UPCOMING',
          limit: 100,
        });

        if (recRes.ok && recRes.data) {
          setRecommendationResult(recRes.data);
          setGeneralSchemes([]);
        } else {
          setErrorMsg(recRes.error || (isHindi ? 'योजनाएं लोड नहीं हो सकीं' : 'Unable to load schemes'));
        }
      } else {
        setRecommendationResult(null);
        const genRes = await api.getSchemes({
          status:
            lifecycleStatusFilter === 'UNDER_VERIFICATION' ||
            lifecycleStatusFilter === 'UPCOMING' ||
            lifecycleStatusFilter === 'EXPIRED'
              ? lifecycleStatusFilter
              : undefined,
          state: selectedStateFilter || undefined,
          district: districtFilter.trim() || undefined,
          category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
          governmentLevel: selectedLevel !== 'ALL' ? selectedLevel : undefined,
          crop: cropFilter.trim() || undefined,
          search: searchTerm.trim() || undefined,
          limit: 100,
        });
        if (genRes.ok && Array.isArray(genRes.data)) {
          setGeneralSchemes(genRes.data);
        } else {
          setGeneralSchemes([]);
          setErrorMsg(genRes.error || (isHindi ? 'योजनाएं लोड नहीं हो सकीं' : 'Unable to load schemes'));
        }
      }

      if (
        hasActiveVerifiedProfile &&
        (lifecycleStatusFilter === 'UPCOMING' || lifecycleStatusFilter === 'EXPIRED')
      ) {
        const histRes = await api.getSchemes({
          status: lifecycleStatusFilter,
          state: selectedStateFilter || undefined,
          category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
          search: searchTerm.trim() || undefined,
          limit: 50,
        });
        if (histRes.ok && Array.isArray(histRes.data)) {
          setLifecycleSchemes(histRes.data);
        } else {
          setLifecycleSchemes([]);
        }
      } else {
        setLifecycleSchemes(null);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Network error while fetching schemes');
    } finally {
      setLoading(false);
    }
  }, [
    hasActiveVerifiedProfile,
    submittedProfile,
    selectedStateFilter,
    districtFilter,
    selectedCategory,
    selectedLevel,
    cropFilter,
    eligibilityFilter,
    searchTerm,
    lifecycleStatusFilter,
    isHindi,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDashboardData();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchDashboardData]);

  function handleDraftUpdate(updater) {
    setIsProfileStale(true);
    setRecommendationResult(null);
    setProfileValidationError('');
    setProfileDraft(updater);
  }

  function handleStartEditProfile() {
    if (showProfileWizard) {
      handleCancelWizard();
      return;
    }
    setProfileValidationError('');
    if (submittedProfile) {
      // Editing a previously submitted profile invalidates stale summary counts immediately
      setIsProfileStale(true);
      setRecommendationResult(null);
    }
    setShowProfileWizard(true);
  }

  function handleCancelWizard() {
    setShowProfileWizard(false);
    setProfileValidationError('');
    const savedSource = buildProfileFromSources(user);
    const check = validateFarmerProfileForRecommendations(savedSource);
    if (check.valid && submittedProfile) {
      setProfileDraft(savedSource);
      setSubmittedProfile(check.payload);
      setIsProfileStale(false);
    } else {
      setSubmittedProfile(null);
      setIsProfileStale(false);
      setRecommendationResult(null);
    }
  }

  function handleResetProfile() {
    setProfileDraft(createEmptyProfileDraft());
    setSubmittedProfile(null);
    setIsProfileStale(false);
    setRecommendationResult(null);
    setProfileValidationError('');
    setActiveTab('all');
    setEligibilityFilter('ALL');
    setWizardStep(0);
    try {
      localStorage.removeItem('krishi_guest_profile');
    } catch {
      // Ignore
    }
  }

  async function handleSaveWizardProfile(e) {
    e.preventDefault();
    const check = validateFarmerProfileForRecommendations(profileDraft);
    if (!check.valid) {
      setProfileValidationError(
        isHindi
          ? 'व्यक्तिगत पात्रता जांचने के लिए कृपया कम से कम अपना राज्य और भूमि स्वामित्व स्थिति चुनें (चरण 1 और 2)।'
          : 'Please select at least your State (Step 1) and Land Ownership Status (Step 2) to check personalized eligibility.'
      );
      setWizardStep(check.missingRequired[0] === 'landOwnershipStatus' ? 1 : 0);
      return;
    }

    setProfileValidationError('');
    setSavingProfile(true);
    const payload = { ...check.payload };
    if (isAuthenticated && updateProfile) {
      await updateProfile(payload);
    } else {
      try {
        localStorage.setItem('krishi_guest_profile', JSON.stringify(payload));
      } catch {
        // Ignore storage error
      }
    }
    setSubmittedProfile(payload);
    setIsProfileStale(false);
    setSavingProfile(false);
    setShowProfileWizard(false);
  }

  function handleOpenFieldInWizard(fieldKey) {
    const stepIdx = FIELD_TO_WIZARD_STEP[fieldKey] ?? 0;
    setWizardStep(stepIdx);
    setShowProfileWizard(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleOpenSchemeDetail(scheme) {
    setSelectedScheme(scheme);
    setLoadingDetail(true);
    try {
      const res = await api.getSchemeById(scheme.schemeCode || scheme.id);
      if (res.ok && res.data) {
        setSelectedScheme((prev) => ({
          ...res.data,
          eligibility: hasActiveVerifiedProfile
            ? prev?.eligibility || res.data.eligibilityEvaluation
            : undefined,
        }));
      }
    } catch {
      // Keep card snapshot if network call fails
    } finally {
      setLoadingDetail(false);
    }
  }

  function handleClearAllFilters() {
    setSearchTerm('');
    setSelectedCategory('ALL');
    setSelectedLevel('ALL');
    setSelectedStateFilter('');
    setEligibilityFilter('ALL');
    setCropFilter('');
    setDistrictFilter('');
    setLifecycleStatusFilter('ACTIVE');
    setActiveTab('all');
  }

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (selectedCategory !== 'ALL') count++;
    if (selectedLevel !== 'ALL') count++;
    if (selectedStateFilter) count++;
    if (eligibilityFilter !== 'ALL') count++;
    if (cropFilter.trim()) count++;
    if (districtFilter.trim()) count++;
    if (lifecycleStatusFilter !== 'ACTIVE') count++;
    return count;
  }, [
    searchTerm,
    selectedCategory,
    selectedLevel,
    selectedStateFilter,
    eligibilityFilter,
    cropFilter,
    districtFilter,
    lifecycleStatusFilter,
  ]);

  const isProfileEmpty = !hasActiveVerifiedProfile;

  const { primarySchemes, otherStateSchemes } = useMemo(() => {
    if (lifecycleSchemes) {
      return { primarySchemes: lifecycleSchemes, otherStateSchemes: [] };
    }

    if (!hasActiveVerifiedProfile) {
      return { primarySchemes: generalSchemes, otherStateSchemes: [] };
    }

    const list = recommendationResult?.schemes || [];
    const tabFiltered = list.filter((s) => {
      if (lifecycleStatusFilter === 'UNDER_VERIFICATION') {
        if (s.status !== 'UNDER_VERIFICATION' && s.status !== 'REQUIRES_VERIFICATION') {
          return false;
        }
      } else if (lifecycleStatusFilter === 'ACTIVE') {
        if (s.status === 'EXPIRED' || s.status === 'INACTIVE') return false;
      }

      if (activeTab === 'eligible') return s.eligibility?.eligibilityStatus === 'ELIGIBLE';
      if (activeTab === 'potential') {
        return s.eligibility?.eligibilityStatus === 'POTENTIALLY_ELIGIBLE';
      }
      if (activeTab === 'verification') {
        return s.eligibility?.eligibilityStatus === 'NEEDS_VERIFICATION';
      }
      if (activeTab === 'not_eligible') {
        return s.eligibility?.eligibilityStatus === 'NOT_ELIGIBLE';
      }
      return true;
    });

    const farmerState = submittedProfile?.state?.trim();
    // Prioritize schemes matching the farmer's selected state (State schemes first within same rank),
    // and separate unrelated state schemes from the primary view unless browsing another state explicitly.
    if (farmerState && !selectedStateFilter && activeTab !== 'not_eligible') {
      const relevant = [];
      const unrelatedState = [];

      for (const s of tabFiltered) {
        if (schemeMatchesState(s, farmerState)) {
          relevant.push(s);
        } else {
          unrelatedState.push(s);
        }
      }

      // Within primary results, bubble matching state-specific schemes before pan-India within same eligibility tier
      const rankWeight = {
        ELIGIBLE: 1,
        POTENTIALLY_ELIGIBLE: 2,
        NEEDS_VERIFICATION: 3,
        NOT_ELIGIBLE: 4,
      };
      relevant.sort((a, b) => {
        const rA = rankWeight[a.eligibility?.eligibilityStatus] ?? 9;
        const rB = rankWeight[b.eligibility?.eligibilityStatus] ?? 9;
        if (rA !== rB) return rA - rB;
        const stateBoostA = a.applicableStates?.length > 0 ? 0 : 1;
        const stateBoostB = b.applicableStates?.length > 0 ? 0 : 1;
        return stateBoostA - stateBoostB;
      });

      return { primarySchemes: relevant, otherStateSchemes: unrelatedState };
    }

    return { primarySchemes: tabFiltered, otherStateSchemes: [] };
  }, [
    hasActiveVerifiedProfile,
    generalSchemes,
    recommendationResult,
    lifecycleSchemes,
    activeTab,
    lifecycleStatusFilter,
    submittedProfile,
    selectedStateFilter,
  ]);

  const summary = hasActiveVerifiedProfile ? recommendationResult?.summary : null;
  const missingFields = hasActiveVerifiedProfile
    ? recommendationResult?.missingProfileFields || []
    : [];
  const totalVisibleCount = primarySchemes.length + otherStateSchemes.length;

  return (
    <div className="space-y-6 pb-12 min-w-0 max-w-full">
      <FeaturePageHeader
        tone="green"
        image={featureSchemesImg}
        imageAlt={isHindi ? 'सरकारी योजनाएं व किसान सहायता' : 'Government Schemes for Farmers'}
        badge={
          isHindi
            ? 'सरकारी योजनाएं एवं किसान सहायता'
            : 'Government Schemes & Support'
        }
        statusText={
          isHindi
            ? 'सत्यापित आधिकारिक पोर्टल दिशानिर्देश'
            : 'Verified Official Guidelines'
        }
        title={
          isHindi
            ? 'आपके खेत और जरूरत के अनुसार सरकारी योजनाएं'
            : 'Government schemes matched to your farm.'
        }
        subtitle={
          isHindi
            ? 'सही सरकारी योजना खोजें, अपनी प्रारंभिक पात्रता समझें और केवल सत्यापित आधिकारिक वेबसाइट के माध्यम से आवेदन करें।'
            : 'Discover eligible Central and State agriculture schemes, understand missing conditions clearly, and apply only on verified official portals.'
        }
        actions={
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex items-center rounded-full bg-white dark:bg-[#17251D] border border-[#cde7bd] dark:border-[#34483A] p-1 text-xs shadow-2xs"
          >
            <button
              type="button"
              onClick={() => handleLanguageSwitch('hi')}
              className={`px-3.5 py-1.5 rounded-full font-bold transition ${
                isHindi ? 'bg-[#075B35] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => handleLanguageSwitch('en')}
              className={`px-3.5 py-1.5 rounded-full font-bold transition ${
                !isHindi ? 'bg-[#075B35] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              English
            </button>
          </div>
        }
      />

      {/* Progressive Farmer Profile Card */}
      <section className="bg-white dark:bg-[#1E3025] rounded-3xl border border-[#d9ead3] dark:border-[#34483A] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#e6f3ee] dark:bg-emerald-950/60 text-[#143d35] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <i className="ri-user-location-line text-base"></i>
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                  {isProfileEmpty
                    ? isHindi
                      ? 'सटीक योजना मिलान के लिए अपनी खेती की जानकारी जोड़ें'
                      : 'Add basic farm details for personalized scheme matching'
                    : isHindi
                    ? 'आपकी सक्रिय किसान प्रोफाइल'
                    : 'Your Active Farmer Profile'}
                </h2>
                {!isProfileEmpty ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {[
                      profileDraft.state || (isHindi ? 'राज्य अज्ञात' : 'State not set'),
                      profileDraft.district,
                      profileDraft.landOwnershipStatus,
                      profileDraft.farmSizeAcres
                        ? `${profileDraft.farmSizeAcres} ${isHindi ? 'एकड़' : 'acres'}`
                        : null,
                      profileDraft.primaryCrop,
                      profileDraft.currentSeason,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi
                      ? '4 आसान चरणों में विवरण भरें — हर सवाल वैकल्पिक है।'
                      : 'Complete 4 simple guided steps — every field remains optional.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            {hasActiveVerifiedProfile && !showProfileWizard && (
              <button
                type="button"
                onClick={handleResetProfile}
                className="px-3.5 py-2.5 rounded-full text-xs font-semibold border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
              >
                {isHindi ? 'प्रोफाइल रीसेट करें' : 'Reset Profile'}
              </button>
            )}
            <button
              type="button"
              onClick={handleStartEditProfile}
              className="bg-[#075B35] hover:bg-[#054528] text-white px-4 py-2.5 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5 shadow-xs"
            >
              <i className={showProfileWizard ? 'ri-arrow-up-s-line' : 'ri-edit-2-line'}></i>
              <span>
                {showProfileWizard
                  ? isHindi
                    ? 'प्रोफाइल फॉर्म बंद करें'
                    : 'Close Profile Form'
                  : isProfileEmpty
                  ? isHindi
                    ? 'विवरण भरें (4 चरण)'
                    : 'Start Farm Profile (4 Steps)'
                  : isHindi
                  ? 'प्रोफाइल बदलें / पूरा करें'
                  : 'Edit Farm Details'}
              </span>
            </button>
          </div>
        </div>

        {/* Profile-First Notice Banner when no validated profile is active */}
        {!hasActiveVerifiedProfile && !showProfileWizard && (
          <div className="rounded-2xl bg-[#f4f9f6] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4 text-xs sm:text-sm text-[#143d35] dark:text-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <i className="ri-survey-line text-lg text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"></i>
              <div>
                <p className="font-bold">
                  {isProfileStale
                    ? isHindi
                      ? 'आपकी प्रोफाइल बदल दी गई है — सहेजने पर नई पात्रता दिखेगी।'
                      : 'Profile modified — save changes to calculate fresh personalized eligibility.'
                    : isHindi
                    ? 'व्यक्तिगत योजना पात्रता जानने के लिए 4-चरण किसान प्रोफाइल पूरा करें।'
                    : 'Complete the 4-step farmer profile to unlock personalized eligibility results.'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {isHindi
                    ? 'बिना प्रोफाइल के भी आप नीचे सभी सरकारी योजनाओं की सामान्य जानकारी देख और खोज सकते हैं।'
                    : 'You can freely browse and search all general government schemes below without submitting a profile.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Missing Information Pills */}
        {missingFields.length > 0 && !showProfileWizard && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-4 text-xs sm:text-sm space-y-2.5">
            <div className="font-semibold text-amber-950 dark:text-amber-200 flex items-center gap-2">
              <i className="ri-lightbulb-flash-line text-amber-700 dark:text-amber-400"></i>
              <span>
                {isHindi
                  ? 'निम्न छूटी हुई जानकारी जोड़ने पर संभावित योजनाओं की स्थिति स्पष्ट होगी:'
                  : 'Complete these missing details to unlock exact eligibility:'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {missingFields.slice(0, 6).map((mf) => (
                <button
                  key={mf.field}
                  type="button"
                  onClick={() => handleOpenFieldInWizard(mf.field)}
                  className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#17251D] border border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-100 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
                >
                  + {isHindi ? mf.labelHi : mf.labelEn} ({mf.unlocksSchemeCount})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Progressive 4-Step Profile Wizard */}
        {showProfileWizard && (
          <FarmerProfileWizard
            isHindi={isHindi}
            profileDraft={profileDraft}
            setProfileDraft={handleDraftUpdate}
            currentStep={wizardStep}
            setCurrentStep={setWizardStep}
            savingProfile={savingProfile}
            validationError={profileValidationError}
            onResetProfile={handleResetProfile}
            onSubmit={handleSaveWizardProfile}
            onClose={handleCancelWizard}
          />
        )}
      </section>

      {/* Four Truthful Summary Cards */}
      {summary && (
        <section aria-label="Eligibility summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('eligible')}
            className={`text-left p-4 rounded-2xl border transition hover:shadow-xs ${
              activeTab === 'eligible'
                ? 'bg-emerald-100/90 dark:bg-emerald-950/50 border-emerald-600 ring-2 ring-emerald-500/20'
                : 'bg-[#f1f8f4] dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-emerald-900 dark:text-emerald-200">
                ✓ {isHindi ? 'प्रारंभिक पात्र' : 'Eligible'}
              </span>
              <i className="ri-checkbox-circle-fill text-lg text-emerald-700 dark:text-emerald-400"></i>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-emerald-100 mt-1">
              {summary.eligibleCount}
            </div>
            <p className="text-xs text-emerald-950/85 dark:text-emerald-200/90 mt-1 leading-snug">
              {isHindi
                ? 'शर्तें पूरी (सरकारी स्वीकृति जांच के अधीन)'
                : 'Criteria matched; subject to department approval'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('potential')}
            className={`text-left p-4 rounded-2xl border transition hover:shadow-xs ${
              activeTab === 'potential'
                ? 'bg-amber-100/90 dark:bg-amber-950/50 border-amber-600 ring-2 ring-amber-500/20'
                : 'bg-[#fbf4ea] dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-amber-950 dark:text-amber-200">
                ! {isHindi ? 'संभावित पात्र' : 'Potentially Eligible'}
              </span>
              <i className="ri-information-fill text-lg text-amber-700 dark:text-amber-400"></i>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-amber-950 dark:text-amber-100 mt-1">
              {summary.potentiallyEligibleCount}
            </div>
            <p className="text-xs text-amber-950/85 dark:text-amber-200/90 mt-1 leading-snug">
              {isHindi
                ? 'पुष्टि के लिए कुछ और प्रोफाइल विवरण आवश्यक हैं'
                : 'Additional profile details needed to confirm'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('verification')}
            className={`text-left p-4 rounded-2xl border transition hover:shadow-xs ${
              activeTab === 'verification'
                ? 'bg-sky-100/90 dark:bg-sky-950/50 border-sky-600 ring-2 ring-sky-500/20'
                : 'bg-[#eef4f7] dark:bg-sky-950/20 border-sky-300 dark:border-sky-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-sky-950 dark:text-sky-200">
                ⚑ {isHindi ? 'सत्यापन आवश्यक' : 'Needs Verification'}
              </span>
              <i className="ri-shield-check-line text-lg text-sky-700 dark:text-sky-400"></i>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-sky-950 dark:text-sky-100 mt-1">
              {summary.needsVerificationCount}
            </div>
            <p className="text-xs text-sky-950/85 dark:text-sky-200/90 mt-1 leading-snug">
              {isHindi
                ? 'सरकारी पोर्टल या अधिसूचना से जांच आवश्यक'
                : 'Requires official notification or DPR check'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('not_eligible')}
            className={`text-left p-4 rounded-2xl border transition hover:shadow-xs ${
              activeTab === 'not_eligible'
                ? 'bg-rose-100/90 dark:bg-rose-950/50 border-rose-600 ring-2 ring-rose-500/20'
                : 'bg-rose-50/80 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-rose-950 dark:text-rose-200">
                ✕ {isHindi ? 'पात्र नहीं' : 'Not Eligible'}
              </span>
              <i className="ri-close-circle-fill text-lg text-rose-700 dark:text-rose-400"></i>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-rose-950 dark:text-rose-100 mt-1">
              {summary.notEligibleCount}
            </div>
            <p className="text-xs text-rose-950/85 dark:text-rose-200/90 mt-1 leading-snug">
              {isHindi
                ? 'वर्तमान विवरण के अनुसार पात्रता शर्त पूरी नहीं'
                : 'Does not meet scheme criteria or state limit'}
            </p>
          </button>
        </section>
      )}

      {/* Clean Navigation Tabs */}
      <nav aria-label="Scheme categories tabs" className="flex flex-wrap gap-2">
        {[
          {
            id: 'all',
            hi: `सभी योजनाएं (${summary ? summary.totalEvaluated : primarySchemes.length})`,
            en: `All Schemes (${summary ? summary.totalEvaluated : primarySchemes.length})`,
          },
          ...(hasActiveVerifiedProfile
            ? [
                { id: 'eligible', hi: 'पात्र', en: 'Eligible' },
                { id: 'potential', hi: 'संभावित पात्र', en: 'Potentially Eligible' },
                { id: 'verification', hi: 'सत्यापन आवश्यक', en: 'Needs Verification' },
                { id: 'not_eligible', hi: 'पात्र नहीं', en: 'Not Eligible' },
              ]
            : []),
          ...(user?.role === 'admin'
            ? [{ id: 'admin', hi: 'एडमिन प्रबंधन', en: 'Admin Management' }]
            : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
              activeTab === t.id
                ? 'bg-[#143d35] text-white shadow-xs'
                : 'bg-white dark:bg-[#1E3025] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#34483A] hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {isHindi ? t.hi : t.en}
          </button>
        ))}
      </nav>

      {/* Admin View vs Farmer Discovery View */}
      {activeTab === 'admin' && user?.role === 'admin' ? (
        <SchemeAdminPanel isHindi={isHindi} onSchemeMutated={fetchDashboardData} />
      ) : (
        <>
          {/* Discovery Search & Filters */}
          <section className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="relative flex-1">
                <i className="ri-search-line absolute left-3.5 top-3 text-slate-500"></i>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  aria-label={isHindi ? 'योजना खोजें' : 'Search schemes'}
                  placeholder={
                    isHindi
                      ? 'योजना का नाम, लाभ या शब्द खोजें (जैसे: किसान, सिंचाई, केसीसी)...'
                      : 'Search by scheme name, benefit, or keyword...'
                  }
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-10 pr-4 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1] placeholder:text-slate-500 dark:placeholder:text-slate-400"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFilters((f) => !f)}
                  className="px-4 py-2.5 rounded-2xl border border-slate-300 dark:border-[#34483A] bg-[#f8fafb] dark:bg-[#17251D] text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                >
                  <i className="ri-equalizer-line"></i>
                  <span>{isHindi ? 'फ़िल्टर' : 'Filters'}</span>
                  {activeFilterCount > 0 && (
                    <span className="bg-[#143d35] text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition"
                  >
                    {isHindi ? 'फ़िल्टर हटाएं' : 'Clear all'}
                  </button>
                )}
              </div>
            </div>

            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-[#34483A]">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'योजना श्रेणी' : 'Scheme Category'}
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="ALL">{isHindi ? 'सभी श्रेणियां' : 'All Categories'}</option>
                    {categories.map((cat) => (
                      <option key={cat.code} value={cat.code}>
                        {isHindi ? cat.labelHi : cat.labelEn}
                        {cat.activeCount !== undefined ? ` (${cat.activeCount})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'सरकार का स्तर (केंद्र / राज्य)' : 'Central / State Government'}
                  </label>
                  <select
                    value={selectedLevel}
                    onChange={(e) => setSelectedLevel(e.target.value)}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="ALL">{isHindi ? 'केंद्र एवं राज्य दोनों' : 'Central & State'}</option>
                    <option value="CENTRAL">{isHindi ? 'केवल केंद्रीय' : 'Central Government'}</option>
                    <option value="STATE">{isHindi ? 'केवल राज्य' : 'State Government'}</option>
                    <option value="UT">{isHindi ? 'केंद्र शासित प्रदेश' : 'Union Territory'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'राज्य फ़िल्टर' : 'State Filter'}
                  </label>
                  <select
                    value={selectedStateFilter}
                    onChange={(e) => setSelectedStateFilter(e.target.value)}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="">
                      {isHindi ? 'सभी राज्य / प्रोफाइल प्राथमिकता' : 'All States (Prioritize Profile)'}
                    </option>
                    {INDIAN_STATES_UT.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {hasActiveVerifiedProfile && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isHindi ? 'पात्रता स्थिति फ़िल्टर' : 'Eligibility Status'}
                    </label>
                    <select
                      value={eligibilityFilter}
                      onChange={(e) => setEligibilityFilter(e.target.value)}
                      className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1]"
                    >
                      <option value="ALL">{isHindi ? 'सभी पात्रता स्थितियां' : 'All Eligibility States'}</option>
                      <option value="ELIGIBLE">{isHindi ? 'प्रारंभिक पात्र (Eligible)' : 'Eligible'}</option>
                      <option value="POTENTIALLY_ELIGIBLE">
                        {isHindi ? 'संभावित पात्र' : 'Potentially Eligible'}
                      </option>
                      <option value="NEEDS_VERIFICATION">
                        {isHindi ? 'सत्यापन आवश्यक' : 'Needs Verification'}
                      </option>
                      <option value="NOT_ELIGIBLE">{isHindi ? 'पात्र नहीं' : 'Not Eligible'}</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'फसल फ़िल्टर' : 'Crop Filter'}
                  </label>
                  <input
                    type="text"
                    value={cropFilter}
                    onChange={(e) => setCropFilter(e.target.value)}
                    placeholder={isHindi ? 'जैसे: Wheat, Soybean' : 'e.g. Wheat, Soybean'}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1] placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'जिला फ़िल्टर' : 'District Filter'}
                  </label>
                  <input
                    type="text"
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    placeholder={isHindi ? 'जैसे: सीहोर, इंदौर' : 'e.g. Sehore, Indore'}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1] placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'योजना जीवनचक्र स्थिति' : 'Scheme Lifecycle'}
                  </label>
                  <select
                    value={lifecycleStatusFilter}
                    onChange={(e) => setLifecycleStatusFilter(e.target.value)}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="ACTIVE">{isHindi ? 'सक्रिय व सत्यापन योग्य' : 'Active & Open'}</option>
                    <option value="UNDER_VERIFICATION">
                      {isHindi ? 'सत्यापन के अधीन' : 'Under Verification'}
                    </option>
                    <option value="UPCOMING">{isHindi ? 'आगामी योजनाएं' : 'Upcoming'}</option>
                    <option value="EXPIRED">{isHindi ? 'समाप्त (ऐतिहासिक)' : 'Expired'}</option>
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {isHindi
                      ? `दिखाए गए परिणाम: ${primarySchemes.length}`
                      : `Showing ${primarySchemes.length} primary schemes`}
                    {otherStateSchemes.length > 0 &&
                      (isHindi
                        ? ` (+${otherStateSchemes.length} अन्य राज्य)`
                        : ` (+${otherStateSchemes.length} other states)`)}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Error Notice */}
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs border border-rose-200 dark:border-rose-900/50">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Schemes Results List */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-56 rounded-3xl bg-white dark:bg-[#1E3025] border border-slate-200/70 dark:border-[#34483A] animate-pulse p-6"
                />
              ))}
            </div>
          ) : totalVisibleCount === 0 ? (
            <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200 dark:border-[#34483A] p-8 text-center space-y-3">
              <i className="ri-file-search-line text-3xl text-slate-400"></i>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {isHindi
                  ? 'चयनित फ़िल्टर या खोज के अनुसार कोई योजना नहीं मिली।'
                  : 'No schemes matched your current filters or search.'}
              </p>
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="bg-[#143d35] text-white px-5 py-2 rounded-full text-xs font-bold hover:bg-[#0f3029] transition"
              >
                {isHindi ? 'सभी फ़िल्टर रीसेट करें' : 'Reset All Filters'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {primarySchemes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {primarySchemes.map((scheme) => (
                    <SchemeCard
                      key={scheme.id || scheme.schemeCode}
                      scheme={scheme}
                      isHindi={isHindi}
                      onOpenDetail={handleOpenSchemeDetail}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200 dark:border-[#34483A] p-6 text-center text-xs text-slate-500">
                  {isHindi
                    ? 'आपके राज्य की श्रेणी में इस टैब के अंतर्गत कोई योजना नहीं मिली। नीचे अन्य राज्यों की योजनाएं देख सकते हैं।'
                    : 'No matching schemes for your selected state under this tab. Expand other-state schemes below.'}
                </div>
              )}

              {/* Separate Section for Non-Matching State Schemes */}
              {otherStateSchemes.length > 0 && (
                <div className="rounded-3xl border border-slate-300/80 dark:border-[#34483A] bg-white/80 dark:bg-[#1E3025]/80 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {isHindi
                          ? `अन्य राज्यों की विशेष योजनाएं (${otherStateSchemes.length})`
                          : `State Schemes Outside ${profileDraft.state} (${otherStateSchemes.length})`}
                      </h3>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                        {isHindi
                          ? `ये योजनाएं आपके चयनित राज्य (${profileDraft.state}) से बाहर के राज्यों के लिए हैं।`
                          : `These programs apply specifically to states other than ${profileDraft.state}.`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOtherStateSchemes((prev) => !prev)}
                      className="px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#17251D] text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                    >
                      {showOtherStateSchemes
                        ? isHindi
                          ? 'छिपाएं'
                          : 'Hide'
                        : isHindi
                        ? 'देखें'
                        : 'Show'}
                    </button>
                  </div>

                  {showOtherStateSchemes && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {otherStateSchemes.map((scheme) => (
                        <SchemeCard
                          key={scheme.id || scheme.schemeCode}
                          scheme={scheme}
                          isHindi={isHindi}
                          onOpenDetail={handleOpenSchemeDetail}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Mandatory Non-Approval Disclaimer */}
          <div className="bg-[#fbf4ea] dark:bg-amber-950/30 text-[#8a5d28] dark:text-amber-300 border border-[#f3e5d0] dark:border-amber-900/50 rounded-2xl p-4 text-xs leading-relaxed">
            {isHindi ? MANDATORY_ELIGIBILITY_DISCLAIMER.hi : MANDATORY_ELIGIBILITY_DISCLAIMER.en}
          </div>
        </>
      )}

      {/* Scheme Detail Modal */}
      <SchemeDetailModal
        scheme={selectedScheme}
        loadingDetail={loadingDetail}
        isHindi={isHindi}
        farmerProfile={sanitizedProfilePayload}
        onClose={() => setSelectedScheme(null)}
        onFixMissingField={handleOpenFieldInWizard}
      />
    </div>
  );
}
