import React, { useState, useEffect, useRef, useMemo } from 'react';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureMandiImg from '../../assets/feature-mandi.jpg';
import {
  INITIAL_LOCATION_STATE,
  applyLocationCascade,
  filterCommodities,
  mergeMandiResults,
  sortMandiResults,
} from './mandiUtils';

export default function MandiEngine({ onSelectTab }) {
  const { language } = useLanguage();
  const { user } = useAuth();
  const isHindi = language === 'hi';

  // Commodity state (strictly populated from live mandiprices via /mandi-prices/commodities)
  const [allCommodities, setAllCommodities] = useState([]);
  const [commoditiesLoading, setCommoditiesLoading] = useState(true);
  const [commoditiesError, setCommoditiesError] = useState('');
  const [commoditySearch, setCommoditySearch] = useState('');
  const [selectedCropId, setSelectedCropId] = useState('');
  const [includeSynthetic, setIncludeSynthetic] = useState(false);

  // Quantity & Search Mode
  const [quantity, setQuantity] = useState(10);
  const [searchScope, setSearchScope] = useState('LOCAL'); // 'LOCAL' | 'ALL_INDIA'

  // Hierarchical Location State (State -> District -> Sub-District -> Optional Village)
  const [location, setLocation] = useState(() => ({
    ...INITIAL_LOCATION_STATE,
    state: user?.state || '',
    district: user?.district || '',
    villageName: user?.village || '',
  }));
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);
  const [subDistrictLabel, setSubDistrictLabel] = useState('Tehsil / Sub-District');

  const [loadingStates, setLoadingStates] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingSubDistricts, setLoadingSubDistricts] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [gpsStatus, setGpsStatus] = useState({ state: 'idle', message: '' });

  // Search results & filtering state
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [inputsChangedAfterSearch, setInputsChangedAfterSearch] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [rawResults, setRawResults] = useState([]);
  const [emptyMessage, setEmptyMessage] = useState('');
  const [searchDisclosure, setSearchDisclosure] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [sortBy, setSortBy] = useState('RECOMMENDED');
  const [exportNotice, setExportNotice] = useState(false);
  const [isLiveEngine, setIsLiveEngine] = useState(false);

  // Confirmation state (lazy-initialized from localStorage)
  const [confirmingId, setConfirmingId] = useState(null);
  const [confirmedMandiId, setConfirmedMandiId] = useState(() => {
    try {
      const stored = localStorage.getItem('krishi_confirmed_decision');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed?.mandiId || parsed?.mandiName || null;
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });
  const [confirmedNotice, setConfirmedNotice] = useState(null);

  const searchRequestIdRef = useRef(0);

  // Selected crop object derived dynamically from loaded commodities
  const selectedCrop = useMemo(
    () => allCommodities.find((c) => c.cropId === selectedCropId) || null,
    [allCommodities, selectedCropId]
  );

  // Filtered commodity list for dropdown
  const filteredCommodities = useMemo(() => {
    const base = includeSynthetic
      ? allCommodities
      : allCommodities.filter((c) => (c.officialRecords ?? c.totalRecords ?? 0) > 0 || c.cropId === selectedCropId);
    return filterCommodities(base, commoditySearch);
  }, [allCommodities, commoditySearch, includeSynthetic, selectedCropId]);

  // Dynamic quick-pick popular commodities derived strictly from top live coverage counts
  const quickPickCommodities = useMemo(() => {
    return [...allCommodities]
      .filter((c) => (c.officialRecords ?? 0) > 0)
      .sort((a, b) => (b.officialRecords ?? 0) - (a.officialRecords ?? 0))
      .slice(0, 6);
  }, [allCommodities]);

  // Filtered & sorted result rows
  const displayedMandis = useMemo(() => {
    const q = marketFilter.trim().toLowerCase();
    const filtered = q
      ? rawResults.filter(
          (m) =>
            String(m.name || '').toLowerCase().includes(q) ||
            String(m.district || '').toLowerCase().includes(q) ||
            String(m.state || '').toLowerCase().includes(q)
        )
      : rawResults;
    return sortMandiResults(filtered, sortBy);
  }, [rawResults, marketFilter, sortBy]);

  // 1. Load dynamic commodities from mandiprices & all 36 States/UTs on mount
  useEffect(() => {
    let mounted = true;
    async function loadInitial() {
      setCommoditiesLoading(true);
      setLoadingStates(true);
      setCommoditiesError('');
      setLocationError('');

      try {
        const [commRes, statesRes] = await Promise.all([
          api.getMandiCommodities({ includeSynthetic: 'true' }),
          api.getStates(),
        ]);
        if (!mounted) return;

        if (commRes.ok && Array.isArray(commRes.data?.commodities)) {
          setAllCommodities(commRes.data.commodities);
        } else {
          // Fallback to /crops only if commodity aggregation fails unexpectedly
          const fallbackRes = await api.getCrops({ limit: 250 });
          if (!mounted) return;
          if (fallbackRes.ok && Array.isArray(fallbackRes.data)) {
            setAllCommodities(
              fallbackRes.data.map((c) => ({
                cropId: c._id,
                name: c.name,
                localName: c.localName,
                category: c.category,
                totalRecords: null,
                officialRecords: null,
                syntheticRecords: 0,
              }))
            );
          } else {
            setCommoditiesError(
              isHindi
                ? 'उपलब्ध मंडी फसलों की सूची लोड नहीं हो सकी।'
                : 'Could not load available mandi commodities.'
            );
          }
        }

        if (statesRes.ok && Array.isArray(statesRes.data?.states)) {
          setStatesList(statesRes.data.states);
        } else {
          setLocationError(
            isHindi
              ? 'राज्यों और केंद्र शासित प्रदेशों की सूची लोड नहीं हो सकी।'
              : 'Could not load States and Union Territories list.'
          );
        }
      } catch {
        if (mounted) {
          setCommoditiesError(
            isHindi
              ? 'मंडी डेटा लोड करते समय नेटवर्क त्रुटि हुई।'
              : 'Network error while loading Smart Mandi reference data.'
          );
        }
      } finally {
        if (mounted) {
          setCommoditiesLoading(false);
          setLoadingStates(false);
        }
      }
    }
    loadInitial();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Load Districts whenever State changes (merged LGD + active mandi districts)
  useEffect(() => {
    if (!location.state) {
      return;
    }

    let mounted = true;
    async function loadDistricts() {
      setLoadingDistricts(true);
      setLocationError('');
      try {
        const [mandiDistRes, lgdDistRes] = await Promise.all([
          api.getMandiDistricts(location.state),
          api.getDistricts(location.state),
        ]);
        if (!mounted) return;

        if (lgdDistRes.ok && lgdDistRes.data?.subDistrictLabel) {
          setSubDistrictLabel(lgdDistRes.data.subDistrictLabel);
        }

        if (mandiDistRes.ok && Array.isArray(mandiDistRes.data?.districts)) {
          setDistrictsList(mandiDistRes.data.districts);
        } else if (lgdDistRes.ok && Array.isArray(lgdDistRes.data?.districts)) {
          setDistrictsList(
            lgdDistRes.data.districts.map((d) => ({ name: d.name, source: 'LGD' }))
          );
        } else {
          setDistrictsList([]);
          setLocationError(
            isHindi
              ? 'चयनित राज्य के लिए ज़िले लोड नहीं हो सके।'
              : 'Could not load districts for the selected state.'
          );
        }
      } catch {
        if (mounted) {
          setDistrictsList([]);
          setLocationError(
            isHindi
              ? 'ज़िलों की सूची लोड करते समय त्रुटि हुई।'
              : 'Error loading district options.'
          );
        }
      } finally {
        if (mounted) setLoadingDistricts(false);
      }
    }
    loadDistricts();
    return () => {
      mounted = false;
    };
  }, [location.state, isHindi]);

  // 3. Load Sub-Districts from /api/v1/locations/sub-districts whenever District changes
  useEffect(() => {
    if (!location.state || !location.district) {
      return;
    }

    let mounted = true;
    async function loadSubDistricts() {
      setLoadingSubDistricts(true);
      try {
        const res = await api.getSubDistricts(location.state, location.district);
        if (!mounted) return;
        if (res.ok && Array.isArray(res.data?.subDistricts)) {
          setSubDistrictsList(res.data.subDistricts);
          if (res.data.subDistrictLabel) {
            setSubDistrictLabel(res.data.subDistrictLabel);
          }
        } else {
          // Many Agmarknet districts are outside LGD's 194-district subset; fail softly
          setSubDistrictsList([]);
        }
      } catch {
        if (mounted) setSubDistrictsList([]);
      } finally {
        if (mounted) setLoadingSubDistricts(false);
      }
    }
    loadSubDistricts();
    return () => {
      mounted = false;
    };
  }, [location.state, location.district]);

  function markInputsModified() {
    if (hasSearched) setInputsChangedAfterSearch(true);
  }

  function handleStateChange(e) {
    const nextState = e.target.value;
    setLocation((prev) => applyLocationCascade(prev, 'state', nextState));
    if (!nextState) {
      setDistrictsList([]);
      setSubDistrictsList([]);
      setSubDistrictLabel(isHindi ? 'तहसील / उप-ज़िला' : 'Tehsil / Sub-District');
    } else {
      setSubDistrictsList([]);
    }
    setGpsStatus({ state: 'idle', message: '' });
    setValidationError('');
    markInputsModified();
  }

  function handleDistrictChange(e) {
    const nextDistrict = e.target.value;
    setLocation((prev) => applyLocationCascade(prev, 'district', nextDistrict));
    if (!nextDistrict) {
      setSubDistrictsList([]);
    }
    setValidationError('');
    markInputsModified();
  }

  function handleSubDistrictChange(e) {
    setLocation((prev) => applyLocationCascade(prev, 'subDistrict', e.target.value));
    markInputsModified();
  }

  function handleVillageChange(e) {
    setLocation((prev) => applyLocationCascade(prev, 'villageName', e.target.value));
    markInputsModified();
  }

  function handleSearchScopeChange(scope) {
    setSearchScope(scope);
    setValidationError('');
    markInputsModified();
  }

  function handleCropSelect(cropId) {
    setSelectedCropId(cropId);
    setValidationError('');
    markInputsModified();
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setGpsStatus({
        state: 'error',
        message: isHindi
          ? 'इस ब्राउज़र में GPS उपलब्ध नहीं है। आप ऊपर राज्य और ज़िला चुन सकते हैं।'
          : 'GPS is not supported in this browser. You can select State & District above.',
      });
      return;
    }

    setGpsStatus({
      state: 'loading',
      message: isHindi ? 'GPS निर्देशांक प्राप्त किए जा रहे हैं...' : 'Reading GPS coordinates...',
    });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        setLocation((prev) => ({
          ...prev,
          gpsOrigin: {
            latitude: lat,
            longitude: lon,
            label:
              [prev.villageName, prev.district, prev.state].filter(Boolean).join(', ') ||
              `GPS (${lat}, ${lon})`,
          },
        }));
        setGpsStatus({
          state: 'ready',
          message: isHindi
            ? `GPS स्थान जुड़ा (${lat}, ${lon})`
            : `GPS coordinates attached (${lat}, ${lon})`,
        });
        markInputsModified();
      },
      (err) => {
        const denied = err?.code === 1;
        setGpsStatus({
          state: 'error',
          message: denied
            ? isHindi
              ? 'GPS अनुमति अस्वीकार की गई। कृपया ऊपर राज्य और ज़िला चुनकर खोजें।'
              : 'GPS permission denied. Please select your State & District above.'
            : isHindi
            ? 'GPS लोकेशन नहीं मिल सकी। कृपया राज्य और ज़िला चुनें।'
            : 'Could not read GPS location. Select your State & District manually.',
        });
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }

  // 4. Execute Search (supports both LOCAL and ALL_INDIA modes cleanly)
  async function executeSearch(overrideScope = searchScope) {
    setValidationError('');
    setEmptyMessage('');
    setSearchDisclosure('');

    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      setValidationError(
        isHindi
          ? 'कृपया शून्य से अधिक मान्य मात्रा (क्विंटल में) दर्ज करें।'
          : 'Please enter a valid quantity greater than 0 quintals.'
      );
      return;
    }

    if (!selectedCrop) {
      setValidationError(
        isHindi ? 'कृपया सूची से एक फसल चुनें।' : 'Please select a commodity from the list.'
      );
      return;
    }

    if (overrideScope === 'LOCAL' && !location.state && !location.gpsOrigin) {
      setValidationError(
        isHindi
          ? 'कृपया अपना राज्य चुनें, या "पूरे भारत में खोजें" विकल्प चुनें।'
          : 'Please select your State, or switch to "Search across India".'
      );
      return;
    }

    setRawResults([]);
    setIsSearching(true);
    setInputsChangedAfterSearch(false);
    const currentRequestId = ++searchRequestIdRef.current;

    try {
      const effectiveState =
        overrideScope === 'LOCAL' ? location.state || undefined : location.state || undefined;
      const effectiveDistrict =
        overrideScope === 'LOCAL' ? location.district || undefined : location.district || undefined;

      const decisionPayload = {
        cropId: selectedCrop.cropId,
        quantityQuintals: qty,
        searchScope: overrideScope,
        ...(effectiveState ? { state: effectiveState } : {}),
        ...(effectiveDistrict ? { district: effectiveDistrict } : {}),
        ...(location.subDistrict ? { subDistrict: location.subDistrict } : {}),
        ...(location.villageName?.trim() ? { villageName: location.villageName.trim() } : {}),
        ...(location.gpsOrigin ? { origin: location.gpsOrigin } : {}),
        scenario: 'AVERAGE',
        allowSynthetic: includeSynthetic,
      };

      const latestParams = {
        cropId: selectedCrop.cropId,
        ...(effectiveState ? { state: effectiveState } : {}),
        ...(effectiveDistrict ? { district: effectiveDistrict } : {}),
        ...(location.subDistrict ? { subDistrict: location.subDistrict } : {}),
        includeSynthetic: includeSynthetic ? 'true' : 'false',
        fallbackToState: overrideScope === 'LOCAL' ? 'true' : 'false',
        limit: 120,
      };

      const [decisionRes, latestRes] = await Promise.all([
        api.executeMandiDecision(decisionPayload),
        api.getMandiPricesLatest(latestParams),
      ]);

      if (searchRequestIdRef.current !== currentRequestId) return;

      setHasSearched(true);
      setIsSearching(false);

      const decisionMandis = decisionRes.ok && Array.isArray(decisionRes.data?.mandis)
        ? decisionRes.data.mandis
        : [];
      const latestPrices = latestRes.ok && Array.isArray(latestRes.data) ? latestRes.data : [];

      const merged = mergeMandiResults({
        decisionMandis,
        latestPrices,
        quantityQuintals: qty,
      });

      const locCtx = decisionRes.data?.locationContext || latestRes.meta?.locationContext;
      const disclosureNotes = [];
      if (locCtx?.disclosure) {
        disclosureNotes.push(locCtx.disclosure);
      } else if (locCtx?.effectiveLevel === 'STATE_FALLBACK' && location.district) {
        disclosureNotes.push(
          isHindi
            ? `${location.district} ज़िले में ${selectedCrop.name} के भाव नहीं मिले; ${location.state} राज्य की अन्य मंडियां दिखाई जा रही हैं।`
            : `No price records found for ${selectedCrop.name} in ${location.district}; showing available markets across ${location.state}.`
        );
      }
      if (location.subDistrict && !locCtx?.disclosure) {
        disclosureNotes.push(
          isHindi
            ? 'सरकारी मंडी डेटा में तहसील स्तर अलग से दर्ज नहीं है; चुने गए ज़िले के अनुसार मंडी भाव दिखाए गए हैं।'
            : 'Mandi datasets index State and District only (no sub-district boundary); showing available District markets.'
        );
      }
      if (disclosureNotes.length > 0) {
        setSearchDisclosure(disclosureNotes.join(' '));
      }

      if (merged.length === 0) {
        setIsLiveEngine(false);
        const onlySyntheticAvailable =
          !includeSynthetic &&
          (selectedCrop.officialRecords ?? 1) === 0 &&
          (selectedCrop.syntheticRecords ?? 0) > 0;

        if (onlySyntheticAvailable) {
          setEmptyMessage(
            isHindi
              ? `${selectedCrop.name} के लिए कोई आधिकारिक OGD मंडी भाव उपलब्ध नहीं है (केवल ${selectedCrop.syntheticRecords} सांकेतिक/डेमो रिकॉर्ड उपलब्ध हैं)।`
              : `No official OGD mandi prices are available for ${selectedCrop.name} (only ${selectedCrop.syntheticRecords} demo reference records exist).`
          );
        } else if (overrideScope === 'LOCAL' && location.state) {
          setEmptyMessage(
            isHindi
              ? `${location.district ? `${location.district}, ` : ''}${location.state} में ${selectedCrop.name} के लिए कोई मंडी भाव रिकॉर्ड नहीं मिला। आप "पूरे भारत में खोजें" आज़मा सकते हैं।`
              : `No mandi price records found for ${selectedCrop.name} in ${
                  location.district ? `${location.district}, ` : ''
                }${location.state}. Try searching across India.`
          );
        } else {
          setEmptyMessage(
            isHindi
              ? `${selectedCrop.name} के लिए कोई मंडी भाव उपलब्ध नहीं है।`
              : `No mandi price data available for ${selectedCrop.name}.`
          );
        }
        return;
      }

      setIsLiveEngine(true);
      setRawResults(merged);
    } catch {
      if (searchRequestIdRef.current === currentRequestId) {
        setIsSearching(false);
        setHasSearched(true);
        setEmptyMessage(
          isHindi
            ? 'मंडी डेटा लोड करने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
            : 'Error loading mandi price data. Please try again.'
        );
      }
    }
  }

  // 5. Confirm Decision Function
  async function handleConfirmDecision(mandi) {
    if (!mandi || !selectedCrop) return;
    setConfirmingId(mandi.id);
    const qty = Math.max(1, parseFloat(quantity) || 1);
    const transportPerQ = mandi.transportPerQ ?? 0;
    const netPerQ = mandi.netPerQ ?? mandi.quotedPricePerQ;
    const netTotalInr = mandi.netTotal ?? Math.round(mandi.quotedPricePerQ * qty);
    const originSummary =
      [location.villageName, location.subDistrict, location.district, location.state]
        .filter(Boolean)
        .join(', ') || 'India';

    const payload = {
      cropName: selectedCrop.name,
      cropId: selectedCrop.cropId,
      quantityQuintals: qty,
      mandiName: mandi.name,
      mandiId: mandi.dbId || undefined,
      district: mandi.district || '',
      state: mandi.state || '',
      vehicleType: mandi.vehicleName || 'Standard Market Transport',
      distanceKm: mandi.distanceKm ?? null,
      quotedPricePerQ: mandi.quotedPricePerQ,
      transportPerQ,
      netRealizationPerQ: netPerQ,
      netTotalInr,
      villageName: originSummary,
    };

    try {
      const res = await api.confirmMandiDecision(payload);
      setConfirmingId(null);
      setConfirmedMandiId(mandi.id);

      const savedData =
        res.ok && res.data ? res.data : { ...payload, confirmedAt: new Date().toISOString() };
      try {
        localStorage.setItem('krishi_confirmed_decision', JSON.stringify(savedData));
      } catch {
        // Ignore storage error
      }

      setConfirmedNotice({
        mandiName: mandi.name,
        cropName: selectedCrop.name,
        netTotal: netTotalInr,
        hasTransportDeduction: mandi.netTotal != null,
      });

      setTimeout(() => {
        setConfirmedNotice(null);
      }, 6000);
    } catch {
      setConfirmingId(null);
    }
  }

  const qtyNumber = Math.max(1, parseFloat(quantity) || 1);
  // Only highlight Recommended Banner when verified road transport & net realization are computed
  const recommended = useMemo(
    () => displayedMandis.find((m) => m.netTotal != null) || null,
    [displayedMandis]
  );

  // CSV Export (null-safe for price-only rows)
  function handleExport() {
    if (displayedMandis.length === 0 || !selectedCrop) return;
    setExportNotice(true);
    const headers =
      'Rank,Mandi,District,State,Crop,Modal Price (INR/Q),Min Price,Max Price,Transport (INR/Q),Net (INR/Q),Estimated Total (INR),Distance,Observation Date,Data Type\n';
    const rows = displayedMandis
      .map((m, i) => {
        const obsDate = m.observationDate
          ? new Date(m.observationDate).toISOString().slice(0, 10)
          : '';
        const estTotal = m.netTotal != null ? m.netTotal : m.grossTotal;
        return `${i + 1},"${m.name}","${m.district || ''}","${m.state || ''}","${
          selectedCrop.name
        }",${m.quotedPricePerQ},${m.minPriceInr ?? ''},${m.maxPriceInr ?? ''},${
          m.transportPerQ ?? 'N/A'
        },${m.netPerQ ?? 'N/A'},${estTotal},"${
          m.distanceKm != null ? `${m.distanceKm} km` : 'Unavailable'
        }","${obsDate}","${m.dataType}"`;
      })
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Krishi_Setu_Mandi_Comparison_${selectedCrop.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${qtyNumber}Q.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setExportNotice(false), 3000);
  }

  return (
    <div className="space-y-6 pb-12 max-w-full overflow-x-hidden">
      <FeaturePageHeader
        tone="green"
        image={featureMandiImg}
        imageAlt={isHindi ? 'स्मार्ट मंडी निर्णय इंजन' : 'Smart Mandi Decision Engine'}
        badge={isHindi ? 'स्मार्ट मंडी निर्णय इंजन' : 'Smart Mandi Decision Engine'}
        statusText={
          isLiveEngine
            ? isHindi
              ? 'सजीव OGD एवं OSRM मार्ग'
              : 'Live OGD Rates & Road Routing'
            : isHindi
            ? 'अखिल भारतीय मंडी भाव व शुद्ध आय'
            : 'Pan-India Mandi Prices & Net Realization'
        }
        title={
          isHindi
            ? 'सर्वश्रेष्ठ भाव हमेशा सर्वोत्तम लाभ नहीं होता।'
            : "The best price isn't always the best profit."
        }
        subtitle={
          isHindi
            ? 'अपने राज्य व ज़िले की मंडियां या पूरे भारत के ताज़ा मंडी भाव खोजें, और जहां सड़क मार्ग उपलब्ध हो वहां परिवहन खर्च के बाद शुद्ध आय की तुलना करें।'
            : 'Explore mandi prices in your State & District or across India, and compare net earnings after road transport wherever market coordinates are verified.'
        }
        actions={
          displayedMandis.length > 0 ? (
            <button
              type="button"
              onClick={handleExport}
              className="border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] hover:bg-[#edf8e4] dark:hover:bg-slate-700/80 text-[#075B35] dark:text-slate-200 rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
            >
              <i className="ri-download-2-line"></i>
              <span>
                {exportNotice
                  ? isHindi
                    ? 'डाउनलोड हुआ ✓'
                    : 'Exported ✓'
                  : isHindi
                  ? 'तुलना निर्यात करें'
                  : 'Export comparison'}
              </span>
            </button>
          ) : null
        }
      />

      {/* Confirmation Success Toast Banner */}
      {confirmedNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 p-4 rounded-2xl flex items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
              ✓
            </span>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
                {isHindi
                  ? `निर्णय सफलतापूर्वक सुरक्षित: ${confirmedNotice.mandiName}!`
                  : `Target Market Saved: ${confirmedNotice.mandiName}!`}
              </h4>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                {isHindi
                  ? `${confirmedNotice.cropName} के लिए ₹${confirmedNotice.netTotal.toLocaleString('en-IN')} (${
                      confirmedNotice.hasTransportDeduction ? 'शुद्ध आय' : 'सकल मूल्य'
                    }) सुरक्षित हो गया है।`
                  : `Saved for ${confirmedNotice.cropName} with estimated ₹${confirmedNotice.netTotal.toLocaleString(
                      'en-IN'
                    )} (${confirmedNotice.hasTransportDeduction ? 'net realization' : 'gross market value'}).`}
              </p>
            </div>
          </div>
          {onSelectTab && (
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-full transition shadow-xs shrink-0 cursor-pointer"
            >
              {isHindi ? 'होम डैशबोर्ड देखें →' : 'View on Home Dashboard →'}
            </button>
          )}
        </div>
      )}

      {/* Main Search Panel */}
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-5 sm:p-6 shadow-xs space-y-5">
        {/* Search Scope Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#34483A]/70">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] block">
              {isHindi ? 'खोज का दायरा चुनें' : 'Search Scope'}
            </span>
            <p className="text-[11px] text-slate-400 dark:text-slate-400">
              {searchScope === 'LOCAL'
                ? isHindi
                  ? 'अपने राज्य / ज़िले की मंडियों में भाव और सड़क दूरी देखें'
                  : 'Find mandis near your selected State & District (no GPS required)'
                : isHindi
                ? 'पूरे भारत के सभी रिपोर्टिंग राज्यों में इस फसल के भाव देखें'
                : 'View reported mandi prices for this crop across all Indian states'}
            </p>
          </div>

          <div
            role="group"
            aria-label={isHindi ? 'खोज का दायरा' : 'Search Scope'}
            className="inline-flex rounded-full bg-slate-100 dark:bg-[#17251D] p-1 border border-slate-200 dark:border-[#34483A] self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => handleSearchScopeChange('LOCAL')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                searchScope === 'LOCAL'
                  ? 'bg-[#075B35] text-white dark:bg-emerald-600 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              📍 {isHindi ? 'मेरे स्थान के पास' : 'Near My Location'}
            </button>
            <button
              type="button"
              onClick={() => handleSearchScopeChange('ALL_INDIA')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                searchScope === 'ALL_INDIA'
                  ? 'bg-[#075B35] text-white dark:bg-emerald-600 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              🇮🇳 {isHindi ? 'पूरे भारत में खोजें' : 'Search Across India'}
            </button>
          </div>
        </div>

        {/* Hierarchical Location Selection (State -> District -> Sub-District -> Optional Village) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-[#B6C5B8]">
              {isHindi ? '1. आपका स्थान चुनें' : '1. Select Your Location'}
              {searchScope === 'ALL_INDIA' && (
                <span className="ml-1.5 font-normal lowercase text-slate-400">
                  ({isHindi ? 'अखिल भारतीय मोड में वैकल्पिक फ़िल्टर' : 'optional filter in All-India mode'})
                </span>
              )}
            </span>

            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsStatus.state === 'loading'}
              className="text-[11px] font-semibold px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 text-[#075B35] dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer inline-flex items-center gap-1"
            >
              <i className="ri-crosshair-2-line"></i>
              <span>
                {gpsStatus.state === 'loading'
                  ? isHindi
                    ? 'GPS पढ़ रहा है...'
                    : 'Reading GPS...'
                  : isHindi
                  ? 'GPS का उपयोग करें (वैकल्पिक)'
                  : 'Use GPS (Optional)'}
              </span>
            </button>
          </div>

          {gpsStatus.message && (
            <p
              className={`text-[11px] font-medium ${
                gpsStatus.state === 'error'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {gpsStatus.message}
            </p>
          )}

          {locationError && (
            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {locationError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* State / UT */}
            <div>
              <label
                htmlFor="mandi-state-select"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'राज्य / केंद्र शासित प्रदेश' : 'State / Union Territory'}
              </label>
              <select
                id="mandi-state-select"
                value={location.state}
                onChange={handleStateChange}
                disabled={loadingStates}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition cursor-pointer"
              >
                <option value="">
                  {loadingStates
                    ? isHindi
                      ? 'राज्य लोड हो रहे हैं...'
                      : 'Loading states...'
                    : isHindi
                    ? '-- सभी राज्य / राज्य चुनें --'
                    : '-- Select State / UT --'}
                </option>
                {statesList.map((st) => (
                  <option key={st.code || st.name} value={st.name}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            {/* District */}
            <div>
              <label
                htmlFor="mandi-district-select"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'ज़िला' : 'District'}
              </label>
              <select
                id="mandi-district-select"
                value={location.district}
                onChange={handleDistrictChange}
                disabled={!location.state || loadingDistricts}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition cursor-pointer disabled:opacity-60"
              >
                <option value="">
                  {!location.state
                    ? isHindi
                      ? 'पहले राज्य चुनें'
                      : 'Select state first'
                    : loadingDistricts
                    ? isHindi
                      ? 'ज़िले लोड हो रहे हैं...'
                      : 'Loading districts...'
                    : isHindi
                    ? '-- सभी ज़िले / ज़िला चुनें --'
                    : '-- All Districts / Select --'}
                </option>
                {districtsList.map((dist) => (
                  <option key={dist.name} value={dist.name}>
                    {dist.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Tehsil / Sub-District */}
            <div>
              <label
                htmlFor="mandi-subdistrict-select"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {subDistrictLabel}
                <span className="font-normal text-slate-400 ml-1">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <select
                id="mandi-subdistrict-select"
                value={location.subDistrict}
                onChange={handleSubDistrictChange}
                disabled={!location.district || loadingSubDistricts || subDistrictsList.length === 0}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition cursor-pointer disabled:opacity-60"
              >
                <option value="">
                  {!location.district
                    ? isHindi
                      ? 'पहले ज़िला चुनें'
                      : 'Select district first'
                    : loadingSubDistricts
                    ? isHindi
                      ? 'लोड हो रहा है...'
                      : 'Loading...'
                    : subDistrictsList.length === 0
                    ? isHindi
                      ? 'इस ज़िले की तहसील सूची उपलब्ध नहीं'
                      : 'Sub-districts not catalogued'
                    : isHindi
                    ? `-- ${subDistrictLabel} चुनें --`
                    : `-- Select ${subDistrictLabel} --`}
                </option>
                {subDistrictsList.map((sd) => (
                  <option key={sd.code || sd.name} value={sd.name}>
                    {sd.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Optional Village */}
            <div>
              <label
                htmlFor="mandi-village-input"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'गाँव / कस्बा (वैकल्पिक)' : 'Village / Origin (Optional)'}
              </label>
              <input
                id="mandi-village-input"
                type="text"
                value={location.villageName}
                onChange={handleVillageChange}
                placeholder={isHindi ? 'उदा. रामपुर' : 'e.g. Rampur'}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition"
              />
            </div>
          </div>
        </div>

        {/* Commodity & Quantity Selection */}
        <div className="pt-3 border-t border-slate-100 dark:border-[#34483A]/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-[#B6C5B8]">
              {isHindi ? '2. फसल और मात्रा चुनें' : '2. Select Commodity & Quantity'}
            </span>
            <span className="text-[11px] text-slate-400">
              {commoditiesLoading
                ? isHindi
                  ? 'फसलें लोड हो रही हैं...'
                  : 'Loading live commodities...'
                : isHindi
                ? `${filteredCommodities.length} उपलब्ध मंडी फसलें`
                : `${filteredCommodities.length} available mandi commodities`}
            </span>
          </div>

          {commoditiesError && (
            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {commoditiesError}
            </p>
          )}

          {/* Dynamic quick-pick chips derived from highest live OGD coverage */}
          {quickPickCommodities.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-slate-400 mr-1">
                {isHindi ? 'प्रमुख:' : 'Top reported:'}
              </span>
              {quickPickCommodities.map((c) => (
                <button
                  key={c.cropId}
                  type="button"
                  onClick={() => handleCropSelect(c.cropId)}
                  className={`text-[11px] px-2.5 py-0.5 rounded-full border transition cursor-pointer ${
                    selectedCropId === c.cropId
                      ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                      : 'bg-slate-50 dark:bg-[#17251D] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#34483A] hover:border-emerald-400'
                  }`}
                >
                  {c.name}
                  {c.marketCount ? ` (${c.marketCount})` : ''}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Filterable Search Input for 180+ Commodities */}
            <div>
              <label
                htmlFor="mandi-crop-search"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'फसल नाम से खोजें' : 'Filter Commodities'}
              </label>
              <div className="relative">
                <input
                  id="mandi-crop-search"
                  type="text"
                  value={commoditySearch}
                  onChange={(e) => setCommoditySearch(e.target.value)}
                  placeholder={isHindi ? 'जैसे Tomato, Paddy, Gram...' : 'Type e.g. Tomato, Paddy, Gram...'}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl pl-8 pr-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition"
                />
                <i className="ri-search-line absolute left-3 top-2.5 text-slate-400 text-xs"></i>
              </div>
            </div>

            {/* Dynamic Complete Commodity Dropdown */}
            <div>
              <label
                htmlFor="mandi-crop-select"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'फसल चुनें' : 'Select Commodity'}
              </label>
              <select
                id="mandi-crop-select"
                value={selectedCropId}
                onChange={(e) => handleCropSelect(e.target.value)}
                disabled={commoditiesLoading}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition cursor-pointer"
              >
                <option value="">
                  {commoditiesLoading
                    ? isHindi
                      ? 'लोड हो रहा है...'
                      : 'Loading commodities...'
                    : filteredCommodities.length === 0
                    ? isHindi
                      ? 'कोई फसल नहीं मिली'
                      : 'No matching commodities'
                    : isHindi
                    ? `-- फसल चुनें (${filteredCommodities.length}) --`
                    : `-- Select Commodity (${filteredCommodities.length}) --`}
                </option>
                {filteredCommodities.map((crop) => (
                  <option key={crop.cropId} value={crop.cropId}>
                    {crop.name}
                    {crop.totalRecords != null
                      ? ` — ${crop.officialRecords ?? crop.totalRecords} ${
                          isHindi ? 'दरें' : 'records'
                        }${crop.stateCount ? ` (${crop.stateCount} ${isHindi ? 'राज्य' : 'states'})` : ''}`
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity Input */}
            <div>
              <label
                htmlFor="mandi-quantity-input"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] mb-1.5"
              >
                {isHindi ? 'मात्रा (क्विंटल)' : 'Quantity (quintals)'}
              </label>
              <input
                id="mandi-quantity-input"
                type="number"
                min="0.1"
                step="any"
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  markInputsModified();
                }}
                className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500 transition"
                placeholder="10"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#B6C5B8] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={includeSynthetic}
              onChange={(e) => {
                setIncludeSynthetic(e.target.checked);
                markInputsModified();
              }}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              {isHindi
                ? 'आधिकारिक OGD भाव न होने पर सांकेतिक (DEMO) संदर्भ रिकॉर्ड भी शामिल करें'
                : 'Include sample/demo reference prices (SYNTHETIC_DEMO) in addition to official OGD records'}
            </span>
          </label>
        </div>

        {/* Validation Error */}
        {validationError && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <i className="ri-error-warning-line"></i>
            <span>{validationError}</span>
          </div>
        )}

        {/* Modified Inputs Notice */}
        {inputsChangedAfterSearch && hasSearched && (
          <div className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-3.5 py-2 rounded-xl flex items-center gap-2">
            <i className="ri-information-line"></i>
            <span>
              {isHindi
                ? 'इनपुट बदले गए हैं। नए परिणाम देखने के लिए "मंडियां खोजें" पर क्लिक करें।'
                : 'Inputs modified. Click "Search Mandis" to update results.'}
            </span>
          </div>
        )}

        {/* Search Action Row */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#34483A]/70">
          <div className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
            {selectedCrop
              ? isHindi
                ? `चयनित: ${selectedCrop.name} • मात्रा: ${qtyNumber} क्विंटल`
                : `Selected: ${selectedCrop.name} • Load: ${qtyNumber} Quintals`
              : isHindi
              ? 'शुरू करने के लिए ऊपर से फसल चुनें'
              : 'Select a commodity above to search mandi prices'}
          </div>

          <button
            type="button"
            onClick={() => executeSearch(searchScope)}
            disabled={isSearching}
            className={`w-full sm:w-auto px-6 py-2.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer ${
              isSearching
                ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                : 'bg-[#075B35] hover:bg-[#054528] text-white dark:bg-emerald-600 dark:hover:bg-emerald-500'
            }`}
          >
            {isSearching ? (
              <>
                <i className="ri-loader-4-line animate-spin"></i>
                <span>{isHindi ? 'मंडियां खोजी जा रही हैं...' : 'Searching Mandis...'}</span>
              </>
            ) : (
              <>
                <i className="ri-search-line"></i>
                <span>{isHindi ? 'मंडियां खोजें' : 'Search Mandis'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Loading Indicator */}
      {isSearching && (
        <div className="text-center py-12 space-y-3">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-emerald-600 border-t-transparent"></div>
          <p className="text-xs font-medium text-slate-500 dark:text-[#B6C5B8]">
            {isHindi
              ? `${selectedCrop?.name || ''} के लिए उपलब्ध मंडी भाव और मार्ग खोजे जा रहे हैं...`
              : `Loading mandi prices and route calculations for ${selectedCrop?.name || 'selected crop'}...`}
          </p>
        </div>
      )}

      {/* Honest Empty State */}
      {!isSearching && emptyMessage && (
        <div className="bg-slate-50 dark:bg-[#17251D]/70 border border-slate-200 dark:border-[#34483A] rounded-3xl p-8 sm:p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-400 flex items-center justify-center text-2xl">
            🌾
          </div>
          <h3 className="font-serif font-bold text-lg text-slate-800 dark:text-slate-200">
            {isHindi ? 'मंडी भाव उपलब्ध नहीं' : 'No matching mandi price records'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#B6C5B8] max-w-md mx-auto">
            {emptyMessage}
          </p>
          {searchScope === 'LOCAL' && selectedCrop && (
            <button
              type="button"
              onClick={() => {
                setSearchScope('ALL_INDIA');
                executeSearch('ALL_INDIA');
              }}
              className="mt-2 inline-flex items-center gap-1.5 bg-[#075B35] hover:bg-[#054528] text-white text-xs font-bold px-4 py-2 rounded-full transition cursor-pointer"
            >
              <span>🇮🇳</span>
              <span>
                {isHindi
                  ? `पूरे भारत में ${selectedCrop.name} के भाव देखें`
                  : `Search ${selectedCrop.name} Across India`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Initial Guidance State Before Searching */}
      {!hasSearched && !isSearching && !emptyMessage && (
        <div className="bg-slate-50 dark:bg-[#17251D]/30 border border-dashed border-slate-300 dark:border-[#34483A] rounded-3xl p-10 text-center space-y-2">
          <div className="text-3xl mb-1">🔍</div>
          <h3 className="font-semibold text-sm text-slate-700 dark:text-slate-300">
            {isHindi
              ? 'तुलना शुरू करने के लिए स्थान और फसल चुनें'
              : 'Choose Your Location & Commodity to View Mandi Prices'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#B6C5B8] max-w-md mx-auto">
            {isHindi
              ? 'राज्य/ज़िला चुनें या "पूरे भारत में खोजें" चुनें, अपनी फसल व मात्रा दर्ज करें और "मंडियां खोजें" दबाएं।'
              : 'Select your State/District or switch to "Search Across India", pick any reported commodity and quantity, and click "Search Mandis".'}
          </p>
        </div>
      )}

      {/* Location Fallback / Dataset Scope Disclosure Banner */}
      {!isSearching && searchDisclosure && (
        <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 px-4 py-3 rounded-2xl text-xs text-sky-900 dark:text-sky-200 flex items-start gap-2.5">
          <i className="ri-information-line text-base shrink-0 mt-0.5"></i>
          <span>{searchDisclosure}</span>
        </div>
      )}

      {/* Recommended Mandi Highlight Banner (Shown ONLY when verified routing & Net Realization are computed) */}
      {!isSearching && recommended && recommended.netTotal != null && (
        <div className="bg-[#edf8e4] dark:bg-[#17251D]/90 border border-[#cde7bd] dark:border-emerald-800/60 p-6 sm:p-7 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold tracking-widest text-[#075B35] dark:text-emerald-400 uppercase">
                {isHindi ? 'अनुशंसित मंडी (शुद्ध आय के आधार पर)' : 'RECOMMENDED MANDI (NET REALIZATION)'}
              </span>
              <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                🌾 {selectedCrop?.name}
              </span>
            </div>

            <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 dark:text-[#F3F7F1] flex flex-wrap items-center gap-2 sm:gap-3">
              <span>{recommended.name}</span>
              {recommended.vehicleName && (
                <span className="text-xs bg-white/70 dark:bg-[#17251D]/70 text-slate-700 dark:text-slate-300 font-sans font-semibold px-2.5 py-1 rounded-full border border-slate-300/60 dark:border-slate-600">
                  🚛 {recommended.vehicleName}
                  {recommended.tripsNeeded > 1 ? ` (${recommended.tripsNeeded} trips)` : ''}
                </span>
              )}
            </h2>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              {[recommended.district, recommended.state].filter(Boolean).join(', ')}
              {recommended.distanceKm != null &&
                ` • ${recommended.distanceKm} ${
                  isHindi ? 'किमी • सड़क मार्ग' : 'km • road route'
                }`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-[#3d6067] dark:text-[#B6C5B8] uppercase block mb-0.5 md:text-right">
                {isHindi
                  ? `${qtyNumber} क्विंटल के लिए अनुमानित शुद्ध आय`
                  : `ESTIMATED NET FOR ${qtyNumber} QUINTALS`}
              </span>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#143d35] dark:text-emerald-400 md:text-right">
                ₹{recommended.netTotal.toLocaleString('en-IN')}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleConfirmDecision(recommended)}
              disabled={confirmingId === recommended.id}
              className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer ${
                confirmedMandiId === recommended.id
                  ? 'bg-emerald-700 text-white cursor-default'
                  : 'bg-[#143d35] hover:bg-[#1a4a42] text-white dark:bg-emerald-600 dark:hover:bg-emerald-500'
              }`}
            >
              <i
                className={
                  confirmedMandiId === recommended.id
                    ? 'ri-check-line text-sm'
                    : 'ri-checkbox-circle-line text-sm'
                }
              ></i>
              <span>
                {confirmingId === recommended.id
                  ? isHindi
                    ? 'सुरक्षित हो रहा है...'
                    : 'Confirming...'
                  : confirmedMandiId === recommended.id
                  ? isHindi
                    ? 'निर्णय पक्का हुआ ✓'
                    : 'Decision Confirmed ✓'
                  : isHindi
                  ? 'यह निर्णय पक्का करें'
                  : 'Confirm Decision'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Results Filter & Sort Bar + Comparison Cards */}
      {!isSearching && rawResults.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-[#17251D]/60 border border-slate-200/80 dark:border-[#34483A] p-3.5 rounded-2xl">
            <div className="text-[11px] font-bold text-slate-600 dark:text-[#B6C5B8] uppercase tracking-wider">
              {isHindi
                ? `परिणाम (${displayedMandis.length} / ${rawResults.length} मंडियां)`
                : `Results (${displayedMandis.length} of ${rawResults.length} Markets)`}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={marketFilter}
                onChange={(e) => setMarketFilter(e.target.value)}
                placeholder={isHindi ? 'मंडी / ज़िला / राज्य फ़िल्टर...' : 'Filter market, district, state...'}
                aria-label={isHindi ? 'परिणाम फ़िल्टर करें' : 'Filter results'}
                className="bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] rounded-full px-3 py-1.5 text-xs text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label={isHindi ? 'परिणाम क्रमबद्ध करें' : 'Sort results'}
                className="bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="RECOMMENDED">
                  {isHindi ? 'क्रम: अनुशंसित (शुद्ध आय / उच्चतम भाव)' : 'Sort: Recommended (Net / Price)'}
                </option>
                <option value="PRICE_DESC">
                  {isHindi ? 'भाव: अधिक से कम' : 'Modal Price: High to Low'}
                </option>
                <option value="PRICE_ASC">
                  {isHindi ? 'भाव: कम से अधिक' : 'Modal Price: Low to High'}
                </option>
                <option value="LATEST_DATE">
                  {isHindi ? 'नवीनतम तिथि' : 'Latest Observation Date'}
                </option>
              </select>
            </div>
          </div>

          {displayedMandis.map((mandi, idx) => {
            const hasNet = mandi.netTotal != null;
            return (
              <div
                key={mandi.id}
                className="bg-white dark:bg-[#1E3025] rounded-2xl border border-slate-200/80 dark:border-[#34483A] p-5 sm:p-6 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition"
              >
                {/* Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-[#34483A]/70">
                  <div className="flex items-start sm:items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F3F7F1] flex flex-wrap items-center gap-2">
                        <span>{mandi.name}</span>
                        {mandi.vehicleName && (
                          <span className="text-[10px] bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-normal">
                            🚛 {mandi.vehicleName}
                            {mandi.tripsNeeded > 1 ? ` (${mandi.tripsNeeded} trips)` : ''}
                          </span>
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                        {[mandi.district, mandi.state].filter(Boolean).join(', ')}
                        {mandi.variety ? ` • ${mandi.variety}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] bg-slate-100 dark:bg-[#17251D] px-2.5 py-0.5 rounded-full">
                      🌾 {selectedCrop?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleConfirmDecision(mandi)}
                      disabled={confirmingId === mandi.id}
                      className={`text-[11px] font-semibold px-3 py-1 rounded-full transition flex items-center gap-1 cursor-pointer ${
                        confirmedMandiId === mandi.id
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-[#17251D] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <i
                        className={
                          confirmedMandiId === mandi.id
                            ? 'ri-check-line text-xs'
                            : 'ri-checkbox-circle-line text-xs'
                        }
                      ></i>
                      <span>
                        {confirmedMandiId === mandi.id
                          ? isHindi
                            ? 'पक्का हुआ ✓'
                            : 'Confirmed ✓'
                          : isHindi
                          ? 'चुनें'
                          : 'Select'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 4-Column Breakdown Table (null-safe for route-unavailable markets) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                      {isHindi ? 'मंडी मोडल भाव / क्विंटल' : 'MODAL PRICE / Q'}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                      ₹{Number(mandi.quotedPricePerQ).toLocaleString('en-IN')}
                    </span>
                    {mandi.minPriceInr != null && mandi.maxPriceInr != null && (
                      <span className="block text-[10px] text-slate-400">
                        ₹{Number(mandi.minPriceInr).toLocaleString('en-IN')} – ₹
                        {Number(mandi.maxPriceInr).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                      {isHindi ? 'परिवहन खर्च / क्विंटल' : 'TRANSPORT / Q'}
                    </span>
                    {mandi.transportPerQ != null ? (
                      <span className="text-sm sm:text-base font-bold text-slate-600 dark:text-[#B6C5B8]">
                        - ₹{Number(mandi.transportPerQ).toLocaleString('en-IN')}
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        {isHindi ? 'दूरी अनुपलब्ध' : 'Route unavailable'}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                      {hasNet
                        ? isHindi
                          ? 'शुद्ध आय / क्विंटल'
                          : 'NET / Q'
                        : isHindi
                        ? 'सकल मूल्य / क्विंटल'
                        : 'GROSS / Q'}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-[#143d35] dark:text-emerald-400">
                      ₹{Number(hasNet ? mandi.netPerQ : mandi.quotedPricePerQ).toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                      {hasNet
                        ? isHindi
                          ? 'अनुमानित शुद्ध कुल'
                          : 'EST. NET TOTAL'
                        : isHindi
                        ? 'सकल मूल्य (परिवहन रहित)'
                        : 'GROSS (EXCL. TRANSPORT)'}
                    </span>
                    <span className="text-base sm:text-lg font-bold text-[#143d35] dark:text-emerald-400">
                      ₹{Number(hasNet ? mandi.netTotal : mandi.grossTotal).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Subtext info (Distance, Date, Provenance, Honest Route Disclosure) */}
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#34483A]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      📍{' '}
                      {mandi.distanceKm != null
                        ? `${mandi.distanceKm} km`
                        : isHindi
                        ? 'सड़क दूरी अनुपलब्ध (निर्देशांक असत्यापित)'
                        : 'Distance unavailable (market coordinates unverified)'}
                    </span>
                    {mandi.observationDate && (
                      <span className="font-mono text-slate-400">
                        • {new Date(mandi.observationDate).toISOString().slice(0, 10)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {mandi.isPriceStale && (
                      <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                        ⚠ {isHindi ? 'पुरानी दर (>72 घंटे)' : 'Stale Price (>72h)'}
                      </span>
                    )}
                    {mandi.dataType === 'OFFICIAL_OGD' ? (
                      <span className="bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                        ✓ {isHindi ? 'सरकारी दर (OGD)' : 'OFFICIAL OGD'}
                      </span>
                    ) : (
                      <span className="bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-[#B6C5B8] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                        {isHindi ? 'सांकेतिक' : 'DEMO'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
