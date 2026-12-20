import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import FeaturePageHeader from '../common/FeaturePageHeader';
import EmptyState from '../common/EmptyState';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import YantraListingModal from './YantraListingModal';
import YantraBookingsTab from './YantraBookingsTab';
import YantraProviderHub from './provider/YantraProviderHub';
import YantraAdminHub from './admin/YantraAdminHub';
import { YantraIcon, YantraMachineMedia } from './YantraMedia';
import featureCropImg from '../../assets/feature-crop.jpg';
import {
  formatInr,
  getLocationTrustMeta,
  getMaxAdvanceIstDate,
  getPricingUnitMeta,
  getTomorrowIstDate,
} from './yantraUtils';

export default function YantraEngine({ onOpenAuth }) {
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const isHindi = language === 'hi';
  const isAdminUser = Boolean(isAuthenticated && user?.role === 'admin');

  const [subTab, setSubTab] = useState('discover'); // 'discover' | 'bookings' | 'provider' | 'admin'
  const effectiveSubTab = subTab === 'admin' && !isAdminUser ? 'discover' : subTab;
  const [bookingsRefreshNonce, setBookingsRefreshNonce] = useState(0);

  // Reference Master Catalogue (default expanded taaki sabhi 24 machines ke photo/icon dikhein)
  const [catalogueData, setCatalogueData] = useState(null);
  const [loadingCatalogue, setLoadingCatalogue] = useState(true);
  const [showTemplateStrip, setShowTemplateStrip] = useState(true);

  // Pan-India Location Options
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);

  // Search Filters
  const prefilledRef = useRef(false);
  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedTehsil, setSelectedTehsil] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [category, setCategory] = useState('');
  const [catalogueItemId, setCatalogueItemId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [pricingUnit, setPricingUnit] = useState('');
  const [maxRateInr, setMaxRateInr] = useState('');
  const [availableDate, setAvailableDate] = useState('');

  // Optional GPS Filter
  const [useGps, setUseGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState(null); // { latitude, longitude }
  const [radiusKm, setRadiusKm] = useState(50);
  const [gpsMessage, setGpsMessage] = useState('');

  // Verified Search Results
  const [searchResult, setSearchResult] = useState(null);
  const [loadingListings, setLoadingListings] = useState(true);
  const [listingsError, setListingsError] = useState('');
  const [page, setPage] = useState(1);

  // Active Modal
  const [selectedListing, setSelectedListing] = useState(null);

  const minAvailDate = getTomorrowIstDate();
  const maxAvailDate = getMaxAdvanceIstDate(90);

  // Initial load: Catalogue + States
  useEffect(() => {
    let active = true;
    setLoadingCatalogue(true);
    Promise.all([api.getYantraCatalogue(), api.getStates()])
      .then(([catRes, stRes]) => {
        if (!active) return;
        if (catRes.ok && catRes.data) {
          setCatalogueData(catRes.data);
        }
        if (stRes.ok && Array.isArray(stRes.data?.states)) {
          setStatesList(stRes.data.states);
        }
      })
      .finally(() => {
        if (active) setLoadingCatalogue(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Prefill farmer profile State/District once when signed in
  useEffect(() => {
    if (!prefilledRef.current && user?.state) {
      prefilledRef.current = true;
      setSelectedState(user.state);
      if (user.district) {
        setSelectedDistrict(user.district);
      }
    }
  }, [user]);

  // Load Districts whenever State changes
  useEffect(() => {
    if (!selectedState) {
      setDistrictsList([]);
      setSubDistrictsList([]);
      return;
    }
    let active = true;
    api.getDistricts(selectedState).then((res) => {
      if (!active) return;
      setDistrictsList(res.ok && Array.isArray(res.data?.districts) ? res.data.districts : []);
    });
    return () => {
      active = false;
    };
  }, [selectedState]);

  // Load Sub-Districts whenever District changes
  useEffect(() => {
    if (!selectedState || !selectedDistrict) {
      setSubDistrictsList([]);
      return;
    }
    let active = true;
    api.getSubDistricts(selectedState, selectedDistrict).then((res) => {
      if (!active) return;
      setSubDistrictsList(
        res.ok && Array.isArray(res.data?.subDistricts) ? res.data.subDistricts : []
      );
    });
    return () => {
      active = false;
    };
  }, [selectedState, selectedDistrict]);

  const executeSearch = useCallback(
    async (pageOverride = page) => {
      setLoadingListings(true);
      setListingsError('');
      const params = {
        page: pageOverride,
        limit: 12,
        ...(selectedState ? { state: selectedState } : {}),
        ...(selectedDistrict ? { district: selectedDistrict } : {}),
        ...(selectedTehsil ? { tehsil: selectedTehsil } : {}),
        ...(pinCode.trim().length === 6 ? { pinCode: pinCode.trim() } : {}),
        ...(category ? { category } : {}),
        ...(catalogueItemId ? { catalogueItemId } : {}),
        ...(keyword.trim() ? { q: keyword.trim() } : {}),
        ...(pricingUnit ? { pricingUnit } : {}),
        ...(maxRateInr && Number(maxRateInr) > 0 ? { maxRateInr: Number(maxRateInr) } : {}),
        ...(availableDate ? { availableDate } : {}),
        ...(useGps && gpsCoords
          ? {
              latitude: gpsCoords.latitude,
              longitude: gpsCoords.longitude,
              radiusKm,
            }
          : {}),
      };

      const res = await api.searchYantraListings(params);
      if (res.ok && res.data) {
        setSearchResult(res.data);
      } else {
        setSearchResult(null);
        setListingsError(
          res.error || (isHindi ? 'मशीनें खोजने में त्रुटि हुई।' : 'Unable to search machinery listings.')
        );
      }
      setLoadingListings(false);
    },
    [
      page,
      selectedState,
      selectedDistrict,
      selectedTehsil,
      pinCode,
      category,
      catalogueItemId,
      keyword,
      pricingUnit,
      maxRateInr,
      availableDate,
      useGps,
      gpsCoords,
      radiusKm,
      isHindi,
    ]
  );

  useEffect(() => {
    executeSearch(page);
  }, [executeSearch, page]);

  function handleResetFilters() {
    setSelectedState('');
    setSelectedDistrict('');
    setSelectedTehsil('');
    setPinCode('');
    setCategory('');
    setCatalogueItemId('');
    setKeyword('');
    setPricingUnit('');
    setMaxRateInr('');
    setAvailableDate('');
    setUseGps(false);
    setGpsCoords(null);
    setGpsMessage('');
    setPage(1);
  }

  function handleToggleGps() {
    if (useGps) {
      setUseGps(false);
      setGpsCoords(null);
      setGpsMessage('');
      setPage(1);
      return;
    }

    if (!navigator.geolocation) {
      setGpsMessage(
        isHindi ? 'आपके ब्राउज़र में GPS उपलब्ध नहीं है।' : 'Geolocation is not supported in this browser.'
      );
      return;
    }

    setGpsMessage(isHindi ? 'स्थान प्राप्त किया जा रहा है...' : 'Requesting GPS permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
        setUseGps(true);
        setGpsMessage(
          isHindi
            ? 'GPS लागू: केवल सत्यापित GPS मशीनें दूरी के अनुसार दिखेंगी।'
            : 'GPS active: exact distance is computed only for GPS-verified listings.'
        );
        setPage(1);
      },
      () => {
        setUseGps(false);
        setGpsCoords(null);
        setGpsMessage(
          isHindi
            ? 'GPS अनुमति अस्वीकृत हुई। कृपया नीचे राज्य/जिला या पिन कोड से खोजें।'
            : 'GPS permission denied. Please use State, District, or PIN filters.'
        );
      },
      { timeout: 8000 }
    );
  }

  const categories = Array.isArray(catalogueData?.categories) ? catalogueData.categories : [];
  const catalogueItems = Array.isArray(catalogueData?.items) ? catalogueData.items : [];
  const visibleTemplates = category
    ? catalogueItems.filter((item) => item.category === category)
    : catalogueItems;

  const listings = Array.isArray(searchResult?.listings) ? searchResult.listings : [];
  const meta = searchResult?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div className="space-y-6 pb-8">
      {/* Page Banner */}
      <FeaturePageHeader
        tone="green"
        badge={isHindi ? 'कृषि यंत्र • केवल किराया सेवा' : 'KRISHI YANTRA • RENT ONLY'}
        statusText={
          isHindi
            ? 'ऑपरेटर सहित • सीधा भुगतान (Offline Direct)'
            : 'Operator Included • Offline Direct Settlement'
        }
        title={isHindi ? 'कृषि यंत्र किराया एवं बुकिंग बाजार' : 'Agricultural Machinery Rental Marketplace'}
        subtitle={
          isHindi
            ? 'पूरे भारत में सत्यापित मशीन मालिकों व कस्टम हायरिंग केंद्रों से ट्रैक्टर, रोटावेटर, हार्वेस्टर और अन्य कृषि यंत्र किराये पर बुक करें।'
            : 'Discover and book tractors, rotavators, harvesters, and farm implements with verified providers and mandatory operators across all Indian States & UTs.'
        }
        image={featureCropImg}
        imageAlt={isHindi ? 'कृषि यंत्र सेवा' : 'Agricultural Machinery'}
        actions={
          <div className="inline-flex flex-wrap rounded-2xl bg-white/90 dark:bg-[#101B16] p-1 border border-[#cde7bd] dark:border-[#34483A] shadow-2xs">
            <button
              type="button"
              onClick={() => setSubTab('discover')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                effectiveSubTab === 'discover'
                  ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                  : 'text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35]'
              }`}
            >
              <i className="ri-search-line"></i>
              {isHindi ? 'मशीन खोजें' : 'Find Machinery'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('bookings')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                effectiveSubTab === 'bookings'
                  ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                  : 'text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35]'
              }`}
            >
              <i className="ri-calendar-check-line"></i>
              {isHindi ? 'मेरी बुकिंग' : 'My Bookings'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('provider')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                effectiveSubTab === 'provider'
                  ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                  : 'text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35]'
              }`}
            >
              <i className="ri-store-3-line"></i>
              {isHindi ? 'प्रदाता केंद्र' : 'Provider Hub'}
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => setSubTab('admin')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                  effectiveSubTab === 'admin'
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                    : 'text-slate-700 dark:text-[#B6C5B8] hover:text-[#075B35]'
                }`}
              >
                <i className="ri-shield-user-line"></i>
                {isHindi ? 'प्रशासक कंसोल' : 'Admin Console'}
              </button>
            )}
          </div>
        }
      />

      {effectiveSubTab === 'admin' && isAdminUser ? (
        <YantraAdminHub onOpenAuth={onOpenAuth} />
      ) : effectiveSubTab === 'provider' ? (
        <YantraProviderHub catalogueData={catalogueData} onOpenAuth={onOpenAuth} />
      ) : effectiveSubTab === 'bookings' ? (
        <YantraBookingsTab
          onOpenAuth={onOpenAuth}
          onSwitchToDiscover={() => setSubTab('discover')}
          refreshTrigger={bookingsRefreshNonce}
        />
      ) : (
        <div className="space-y-6">
          {/* 1. Reference Master Catalogue Browser */}
          <section className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                  <i className="ri-apps-2-line text-[#075B35] dark:text-[#8BCF63]"></i>
                  {isHindi ? 'मशीन श्रेणियां और संदर्भ कैटलॉग' : 'Machinery Categories & Reference Catalogue'}
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8] mt-0.5">
                  {catalogueData
                    ? isHindi
                      ? catalogueData.noticeHi
                      : catalogueData.noticeEn
                    : isHindi
                      ? 'संदर्भ श्रेणियां लोड हो रही हैं...'
                      : 'Loading standardized machinery categories...'}
                </p>
              </div>
              {catalogueItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTemplateStrip((prev) => !prev)}
                  className="text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline shrink-0 self-start sm:self-auto"
                >
                  {showTemplateStrip
                    ? isHindi
                      ? 'मशीन सूची छुपाएं'
                      : 'Hide Machine Templates'
                    : isHindi
                      ? `संदर्भ यंत्र देखें (${visibleTemplates.length})`
                      : `Browse Machine Types (${visibleTemplates.length})`}
                </button>
              )}
            </div>

            {loadingCatalogue ? (
              <div className="text-xs text-slate-500 py-2">
                {isHindi ? 'कैटलॉग लोड हो रहा है...' : 'Loading catalogue...'}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('');
                      setCatalogueItemId('');
                      setPage(1);
                    }}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition inline-flex items-center gap-1.5 ${
                      !category && !catalogueItemId
                        ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                        : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A]'
                    }`}
                  >
                    <i className="ri-apps-line text-sm"></i>
                    {isHindi ? 'सभी श्रेणियां' : 'All Categories'}
                  </button>
                  {categories.map((cat) => {
                    const active = category === cat.code;
                    return (
                      <button
                        key={cat.code}
                        type="button"
                        onClick={() => {
                          setCategory(active ? '' : cat.code);
                          setCatalogueItemId('');
                          setPage(1);
                        }}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35] dark:border-[#65B832]'
                            : 'bg-[#f6faf3] dark:bg-[#101B16] text-slate-700 dark:text-[#B6C5B8] border-[#d9ead3] dark:border-[#34483A] hover:border-[#65B832]'
                        }`}
                      >
                        <YantraIcon
                          category={cat.code}
                          iconKey={cat.iconKey}
                          className="w-3.5 h-3.5 shrink-0"
                        />
                        <span>{isHindi ? cat.nameHi : cat.nameEn}</span>
                      </button>
                    );
                  })}
                </div>

                {showTemplateStrip && visibleTemplates.length > 0 && (
                  /* Har catalogue machine ko uske matching photo aur category icon ke saath grid mein dikhayein */
                  <div className="pt-3 border-t border-[#edf8e4] dark:border-[#34483A] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {visibleTemplates.map((item) => {
                      const active = catalogueItemId === item._id;
                      const matchedCat = categories.find((c) => c.code === item.category);
                      const unitLabels = (item.supportedUnits || [])
                        .map((u) => getPricingUnitMeta(u, isHindi).shortUnit)
                        .join(' • ');

                      return (
                        <button
                          key={item._id}
                          type="button"
                          onClick={() => {
                            setCatalogueItemId(active ? '' : item._id);
                            setPage(1);
                          }}
                          className={`group text-left rounded-2xl overflow-hidden border transition flex flex-col ${
                            active
                              ? 'bg-[#edf8e4] dark:bg-[#1E3025] border-[#075B35] dark:border-[#65B832] ring-2 ring-[#075B35]/30 dark:ring-[#65B832]/30'
                              : 'bg-[#fdfcf8] dark:bg-[#101B16] border-[#d9ead3] dark:border-[#34483A] hover:border-[#65B832] hover:shadow-xs'
                          }`}
                        >
                          <YantraMachineMedia
                            code={item.code}
                            category={item.category}
                            nameEn={item.nameEn}
                            nameHi={item.nameHi}
                            representativeImageUrl={item.representativeImageUrl}
                            iconKey={item.iconKey}
                            isHindi={isHindi}
                            aspectClass="aspect-[16/10] w-full"
                            imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            showCategoryBadge={false}
                          >
                            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#101B16]/75 text-white backdrop-blur-xs border border-white/15">
                              <YantraIcon
                                category={item.category}
                                iconKey={item.iconKey}
                                className="w-3 h-3 text-[#8BCF63]"
                              />
                              <span className="truncate max-w-[110px]">
                                {matchedCat
                                  ? isHindi
                                    ? matchedCat.nameHi
                                    : matchedCat.nameEn
                                  : item.category}
                              </span>
                            </span>
                            {active && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-[#65B832] text-[#101B16]">
                                {isHindi ? 'चयनित' : 'Selected'}
                              </span>
                            )}
                          </YantraMachineMedia>

                          <div className="p-2.5 flex-1 flex flex-col justify-between gap-1">
                            <div>
                              <h3 className="text-xs sm:text-[13px] font-extrabold text-slate-900 dark:text-[#F3F7F1] line-clamp-1">
                                {isHindi ? item.nameHi : item.nameEn}
                              </h3>
                              <p className="text-[10px] text-slate-500 dark:text-[#B6C5B8] line-clamp-1">
                                {isHindi ? item.nameEn : item.nameHi}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-1 pt-1 text-[10px] font-semibold text-[#075B35] dark:text-[#8BCF63]">
                              <span className="truncate">{unitLabels}</span>
                              <span className="shrink-0 text-slate-400 dark:text-[#7E9283] font-mono">
                                #{item.code}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>

          {/* 2. Pan-India Search & Budget Filter Panel */}
          <section className="rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <i className="ri-filter-3-line text-[#075B35] dark:text-[#8BCF63]"></i>
                {isHindi ? 'स्थान, तिथि और बजट के अनुसार खोजें (पूरा भारत)' : 'Search Verified Listings (All India)'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleGps}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
                    useGps
                      ? 'bg-[#075B35] text-white border-[#075B35]'
                      : 'bg-[#e7f3fe] dark:bg-[#152626] text-[#0D5C8A] dark:text-[#8FD1FA] border-[#c4e1fc] dark:border-[#244252]'
                  }`}
                >
                  <i className="ri-crosshair-2-line"></i>
                  {useGps
                    ? isHindi
                      ? 'GPS चालू है'
                      : 'GPS Active'
                    : isHindi
                      ? 'मेरे पास (GPS)'
                      : 'Near Me (GPS)'}
                </button>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] border border-[#cde7bd] dark:border-[#34483A] hover:opacity-90"
                >
                  {isHindi ? 'पूरा भारत / रीसेट' : 'All India / Reset'}
                </button>
              </div>
            </div>

            {gpsMessage && (
              <p className="text-xs font-medium text-[#0D5C8A] dark:text-[#8FD1FA] bg-[#e7f3fe]/70 dark:bg-[#152626] px-3 py-2 rounded-xl border border-[#c4e1fc] dark:border-[#244252]">
                {gpsMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Keyword */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'मशीन / ब्रांड खोजें' : 'Search Keyword'}
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => {
                    setKeyword(e.target.value);
                    setPage(1);
                  }}
                  placeholder={isHindi ? 'जैसे: ट्रैक्टर, रोटावेटर, महिंद्रा' : 'e.g. Tractor, Rotavator'}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                />
              </div>

              {/* State (All 36 States/UTs) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'राज्य / केंद्र शासित प्रदेश' : 'State / Union Territory'}
                </label>
                <select
                  value={selectedState}
                  onChange={(e) => {
                    setSelectedState(e.target.value);
                    setSelectedDistrict('');
                    setSelectedTehsil('');
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                >
                  <option value="">{isHindi ? 'सभी भारतीय राज्य / UT' : 'All 36 Indian States/UTs'}</option>
                  {statesList.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* District */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'जिला' : 'District'}
                </label>
                <select
                  value={selectedDistrict}
                  onChange={(e) => {
                    setSelectedDistrict(e.target.value);
                    setSelectedTehsil('');
                    setPage(1);
                  }}
                  disabled={!selectedState}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm disabled:opacity-60"
                >
                  <option value="">{isHindi ? 'सभी जिले' : 'All Districts'}</option>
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

              {/* Tehsil / PIN */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'तहसील' : 'Tehsil'}
                  </label>
                  <select
                    value={selectedTehsil}
                    onChange={(e) => {
                      setSelectedTehsil(e.target.value);
                      setPage(1);
                    }}
                    disabled={!selectedDistrict || subDistrictsList.length === 0}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs disabled:opacity-60"
                  >
                    <option value="">{isHindi ? 'सभी' : 'All'}</option>
                    {subDistrictsList.map((sd) => {
                      const name = typeof sd === 'string' ? sd : sd.name;
                      return (
                        <option key={sd.code || name} value={name}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'पिन कोड' : 'PIN Code'}
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => {
                      setPinCode(e.target.value.replace(/\D/g, ''));
                      setPage(1);
                    }}
                    placeholder={isHindi ? '6 अंक' : '6 digits'}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs"
                  />
                </div>
              </div>

              {/* Pricing Unit */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'किराया इकाई' : 'Pricing Unit'}
                </label>
                <select
                  value={pricingUnit}
                  onChange={(e) => {
                    setPricingUnit(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                >
                  <option value="">{isHindi ? 'सभी (घंटा / दिन / एकड़)' : 'All (Hour / Day / Acre)'}</option>
                  <option value="HOUR">{isHindi ? 'प्रति घंटा (HOUR)' : 'Per Hour'}</option>
                  <option value="DAY">{isHindi ? 'प्रति दिन (DAY)' : 'Per Day'}</option>
                  <option value="ACRE">{isHindi ? 'प्रति एकड़ (ACRE)' : 'Per Acre'}</option>
                </select>
              </div>

              {/* Max Budget */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'अधिकतम दर (₹)' : 'Max Budget Rate (₹)'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxRateInr}
                  onChange={(e) => {
                    setMaxRateInr(e.target.value);
                    setPage(1);
                  }}
                  placeholder={isHindi ? 'जैसे: 1500' : 'e.g. 1500'}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                />
              </div>

              {/* Available Date */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                  {isHindi ? 'उपलब्ध सेवा तिथि' : 'Service Date'}
                </label>
                <input
                  type="date"
                  min={minAvailDate}
                  max={maxAvailDate}
                  value={availableDate}
                  onChange={(e) => {
                    setAvailableDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-[#fdfcf8] dark:bg-[#101B16] text-xs sm:text-sm"
                />
              </div>

              {/* GPS Radius (shown when GPS active) or Search Refresh */}
              <div className="flex items-end">
                {useGps ? (
                  <div className="w-full">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] mb-1">
                      {isHindi ? `खोज दायरा: ${radiusKm} किमी` : `Radius: ${radiusKm} km`}
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={150}
                      step={5}
                      value={radiusKm}
                      onChange={(e) => {
                        setRadiusKm(Number(e.target.value));
                        setPage(1);
                      }}
                      className="w-full accent-[#075B35]"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => executeSearch(1)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2"
                  >
                    <i className="ri-search-line"></i>
                    {isHindi ? 'सत्यापित मशीनें खोजें' : 'Search Verified Machines'}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 3. Verified Search Results */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                {isHindi ? 'उपलब्ध सत्यापित कृषि यंत्र' : 'Verified Rental Machinery Listings'}
                {!loadingListings && (
                  <span className="ml-2 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63]">
                    {meta.total || 0}
                  </span>
                )}
              </h2>
            </div>

            {loadingListings ? (
              <LoadingSpinner
                message={isHindi ? 'सत्यापित मशीनें खोजी जा रही हैं...' : 'Loading verified machinery listings...'}
              />
            ) : listingsError ? (
              <ErrorMessage error={listingsError} onRetry={() => executeSearch(page)} />
            ) : listings.length === 0 ? (
              <EmptyState
                icon="ri-truck-line"
                title={
                  isHindi
                    ? 'अभी इस खोज के लिए कोई सत्यापित मशीन उपलब्ध नहीं है'
                    : 'No Verified Machinery Listings Found'
                }
                description={
                  (isHindi ? searchResult?.emptyStateNoticeHi : searchResult?.emptyStateNoticeEn) ||
                  (isHindi
                    ? 'चयनित फ़िल्टर के अनुसार कोई स्वीकृत प्रदाता मशीन नहीं मिली। नकली/असत्यापित मशीनें नहीं दिखाई जातीं।'
                    : 'No approved rental listings matched your selected location or filters.')
                }
                action={
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-5 py-2.5 rounded-xl bg-[#075B35] hover:bg-[#054528] text-white text-xs font-bold transition"
                  >
                    {isHindi ? 'सभी राज्यों में देखें' : 'Reset Filters (All India)'}
                  </button>
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {listings.map((item) => {
                    const unitMeta = getPricingUnitMeta(item.pricing?.unit, isHindi);
                    const locTrust = getLocationTrustMeta(item, isHindi);
                    const matchedCat = categories.find((c) => c.code === item.category);

                    return (
                      <article
                        key={item._id}
                        className="group rounded-3xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] overflow-hidden shadow-2xs hover:shadow-md hover:border-[#65B832] transition flex flex-col"
                      >
                        {/* Verified listing par provider photo ya matching machine photo + category icon fallback dikhayein */}
                        <YantraMachineMedia
                          code={item.catalogueItem?.code}
                          category={item.category}
                          nameEn={item.titleEn || item.catalogueItem?.nameEn}
                          nameHi={item.titleHi || item.catalogueItem?.nameHi}
                          uploadedImageUrl={item.images?.[0]?.url}
                          representativeImageUrl={item.catalogueItem?.representativeImageUrl}
                          iconKey={item.catalogueItem?.iconKey}
                          apiBaseUrl={api.baseUrl}
                          isHindi={isHindi}
                          alt={isHindi && item.titleHi ? item.titleHi : item.titleEn}
                          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        >
                          <span
                            className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold border shadow-xs ${locTrust.badgeClass}`}
                          >
                            <i className="ri-map-pin-line mr-1"></i>
                            {item.distanceKm != null
                              ? `${item.distanceKm} km • ${locTrust.label}`
                              : locTrust.label}
                          </span>
                        </YantraMachineMedia>

                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-[#075B35] dark:text-[#8BCF63] truncate">
                                <i className="ri-verified-badge-fill mr-1"></i>
                                {item.provider?.ownerOrBusinessName}
                              </span>
                              <span className="text-slate-500 dark:text-[#B6C5B8] shrink-0">
                                {item.ratingCount > 0
                                  ? `★ ${Number(item.ratingAverage).toFixed(1)} (${item.ratingCount})`
                                  : isHindi
                                    ? 'नया'
                                    : 'New'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#075B35] dark:text-[#8BCF63]">
                              <YantraIcon
                                category={item.category}
                                iconKey={item.catalogueItem?.iconKey}
                                className="w-3.5 h-3.5 shrink-0"
                              />
                              <span className="truncate">
                                {matchedCat
                                  ? isHindi
                                    ? matchedCat.nameHi
                                    : matchedCat.nameEn
                                  : isHindi
                                    ? item.catalogueItem?.nameHi
                                    : item.catalogueItem?.nameEn}
                              </span>
                            </div>

                            <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] line-clamp-2">
                              {isHindi && item.titleHi ? item.titleHi : item.titleEn}
                            </h3>

                            <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                              {item.brand} {item.modelName} ({item.manufacturingYear})
                            </p>

                            <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                              📍 {item.serviceLocation?.district}, {item.serviceLocation?.state} (
                              {item.serviceLocation?.pinCode})
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#edf8e4] dark:border-[#34483A] space-y-2.5">
                            <div className="flex items-baseline justify-between">
                              <div>
                                <span className="text-xl font-extrabold text-[#075B35] dark:text-[#8BCF63]">
                                  {formatInr(item.pricing?.rateInr)}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-[#B6C5B8] ml-1">
                                  / {unitMeta.shortUnit}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fdf3db] dark:bg-[#2A2416] text-[#8a5500] dark:text-[#F0B429]">
                                {isHindi ? 'ऑपरेटर सहित' : 'Operator Incl.'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedListing(item)}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#075B35] hover:bg-[#054528] dark:bg-[#65B832] dark:hover:bg-[#529e24] text-white dark:text-[#101B16] text-xs font-extrabold transition flex items-center justify-center gap-1.5"
                            >
                              <i className="ri-calendar-event-line"></i>
                              {isHindi ? 'उपलब्धता देखें व बुक करें' : 'Check Availability & Book'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Pagination */}
                {meta.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold disabled:opacity-50"
                    >
                      {isHindi ? 'पिछला' : 'Previous'}
                    </button>
                    <span className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8]">
                      {page} / {meta.totalPages}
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
              </>
            )}
          </section>
        </div>
      )}

      {/* Listing Details & Booking Modal */}
      <YantraListingModal
        listingSummary={selectedListing}
        isOpen={Boolean(selectedListing)}
        onClose={(nextAction) => {
          setSelectedListing(null);
          if (nextAction === 'go_bookings') {
            setSubTab('bookings');
            setBookingsRefreshNonce((n) => n + 1);
          }
        }}
        onOpenAuth={onOpenAuth}
        onBookingCreated={() => {
          setBookingsRefreshNonce((n) => n + 1);
        }}
      />
    </div>
  );
}
