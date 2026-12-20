import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';
import ErrorMessage from '../common/ErrorMessage';
import Disclaimer from '../common/Disclaimer';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureClimateImg from '../../assets/feature-climate.jpg';
import WeatherCharts from './WeatherCharts';
import FarmerSafetyAdvisories from './FarmerSafetyAdvisories';
import {
  PILOT_PRESETS,
  resolveDistrictCoordinates,
  mapGeolocationError,
} from './weatherLocation';
import {
  getWeatherStatusMeta,
  resolveDataStatus,
  formatRainfall,
  formatHumidity,
  formatTemperature,
  formatWind,
  formatEt0,
  getWmoDescription,
  formatObservationDayLabel,
  localizeAdvisory,
  isValidNum,
} from './weatherUtils';

export default function WeatherEngine() {
  const { language: globalLanguage, setLanguage: setGlobalLanguage } = useLanguage();
  const { user } = useAuth();

  // Read-only farmer profile context (optional crop + irrigation mode)
  const initialCrop = Array.isArray(user?.primaryCrops) && user.primaryCrops[0] ? user.primaryCrops[0] : '';
  const profileIrrigated =
    user?.isIrrigated === false || user?.irrigationSource === 'Rainfed'
      ? false
      : user?.isIrrigated === true || (user?.irrigationSource && user.irrigationSource !== 'Rainfed')
      ? true
      : undefined;

  // Hindi ('hi') is the default Weather Dashboard language; stays in sync if Header toggle changes
  const [lang, setLang] = useState('hi');
  const [syncedGlobalLang, setSyncedGlobalLang] = useState(globalLanguage);

  if (globalLanguage !== syncedGlobalLang) {
    setSyncedGlobalLang(globalLanguage);
    setLang(globalLanguage);
  }

  const handleToggleLang = (nextLang) => {
    setLang(nextLang);
    setSyncedGlobalLang(nextLang);
    setGlobalLanguage(nextLang);
  };

  const isHindi = lang === 'hi';

  // ── Location Selection State (Preset / GPS / Manual State & District) ─────
  const [locationMode, setLocationMode] = useState('preset'); // 'preset' | 'gps' | 'district'
  const [selectedPreset, setSelectedPreset] = useState(PILOT_PRESETS[0].label);
  const [latitude, setLatitude] = useState(PILOT_PRESETS[0].lat);
  const [longitude, setLongitude] = useState(PILOT_PRESETS[0].lon);
  const [locationLabel, setLocationLabel] = useState(PILOT_PRESETS[0].label);
  const [locationLabelHi, setLocationLabelHi] = useState(PILOT_PRESETS[0].labelHi);
  const [locationAccuracyType, setLocationAccuracyType] = useState('PILOT_CENTER'); // 'GPS' | 'DISTRICT_REF' | 'PILOT_CENTER'

  // GPS states
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  // Manual LGD State & District states
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [selectedState, setSelectedState] = useState('Madhya Pradesh');
  const [selectedDistrict, setSelectedDistrict] = useState('Indore');
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [coordsUnavailableMsg, setCoordsUnavailableMsg] = useState('');
  const [villagesCache, setVillagesCache] = useState([]);
  const [mandisByState, setMandisByState] = useState({});

  // ── Weather Observation Mode & Query Params ───────────────────────────────
  const [mode, setMode] = useState('forecast'); // 'forecast' | 'historical'
  const [days, setDays] = useState(7);
  const [startDate, setStartDate] = useState('2026-10-01');
  const [endDate, setEndDate] = useState('2026-10-07');
  const [rangeError, setRangeError] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [weatherData, setWeatherData] = useState(null);
  const [cropsList, setCropsList] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState(initialCrop);
  const [cropManuallySelected, setCropManuallySelected] = useState(false);
  const [selectedGrowthStage, setSelectedGrowthStage] = useState('');

  // Derive active crop so async AuthContext profile loading syncs cleanly without effect-driven setState
  const activeCrop = cropManuallySelected ? selectedCrop : selectedCrop || initialCrop;

  const handleSelectCrop = (val) => {
    setCropManuallySelected(true);
    setSelectedCrop(val);
  };

  // Load LGD States, pilot villages, and read-only crop names once on mount
  useEffect(() => {
    let active = true;
    async function loadBaseLocations() {
      setLoadingStates(true);
      try {
        const [stRes, vilRes, cropRes] = await Promise.all([
          api.getStates(),
          api.getVillages(),
          api.getCrops({ limit: 50 }),
        ]);
        if (!active) return;
        if (stRes.ok && Array.isArray(stRes.data?.states)) {
          setStatesList(stRes.data.states);
        }
        if (vilRes.ok && Array.isArray(vilRes.data)) {
          setVillagesCache(vilRes.data);
        }
        const cropItems = Array.isArray(cropRes.data?.crops)
          ? cropRes.data.crops
          : Array.isArray(cropRes.data)
          ? cropRes.data
          : [];
        if (cropRes.ok && cropItems.length > 0) {
          setCropsList(cropItems);
        }
      } catch {
        // Silently degrade; preset & GPS remain functional
      } finally {
        if (active) setLoadingStates(false);
      }
    }
    loadBaseLocations();
    return () => {
      active = false;
    };
  }, []);

  // Load districts when state changes
  useEffect(() => {
    if (!selectedState) return;
    let active = true;
    async function loadDistricts() {
      setLoadingDistricts(true);
      try {
        const [distRes, mandiRes] = await Promise.all([
          api.getDistricts(selectedState),
          mandisByState[selectedState]
            ? Promise.resolve({ ok: true, data: { mandis: mandisByState[selectedState] } })
            : api.getMandis({ state: selectedState, limit: 100 }),
        ]);
        if (!active) return;
        if (distRes.ok && Array.isArray(distRes.data?.districts)) {
          setDistrictsList(distRes.data.districts);
        }
        if (mandiRes.ok && Array.isArray(mandiRes.data?.mandis || mandiRes.data)) {
          const list = Array.isArray(mandiRes.data?.mandis)
            ? mandiRes.data.mandis
            : mandiRes.data;
          setMandisByState((prev) => ({ ...prev, [selectedState]: list }));
        }
      } catch {
        // Ignore district load error
      } finally {
        if (active) setLoadingDistricts(false);
      }
    }
    loadDistricts();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedState]);

  const executeWeatherFetch = useCallback(async () => {
    if (latitude === null || longitude === null) return;

    if (mode === 'historical') {
      const sMs = Date.parse(`${startDate}T00:00:00.000Z`);
      const eMs = Date.parse(`${endDate}T00:00:00.000Z`);
      if (Number.isNaN(sMs) || Number.isNaN(eMs) || sMs > eMs) {
        setRangeError(
          isHindi
            ? 'शुरुआती तारीख, अंतिम तारीख से पहले या बराबर होनी चाहिए।'
            : 'Start date must be before or equal to end date.'
        );
        return;
      }
      const span = Math.round((eMs - sMs) / (1000 * 60 * 60 * 24)) + 1;
      if (span > 90) {
        setRangeError(
          isHindi
            ? 'ऐतिहासिक मौसम जांच के लिए अधिकतम 90 दिनों की अवधि चुनें।'
            : 'Maximum historical date range is 90 days.'
        );
        return;
      }
    }

    setRangeError('');
    setLoading(true);
    setError(null);

    const res =
      mode === 'forecast'
        ? await api.getWeather({
            latitude,
            longitude,
            days,
            locationLabel,
            ...(activeCrop ? { crop: activeCrop } : {}),
            ...(selectedGrowthStage ? { growthStage: selectedGrowthStage } : {}),
            ...(profileIrrigated !== undefined ? { isIrrigated: String(profileIrrigated) } : {}),
          })
        : await api.getWeatherHistorical({
            latitude,
            longitude,
            startDate,
            endDate,
            locationLabel,
          });

    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      setWeatherData(null);
    } else {
      setWeatherData(res.data);
    }
  }, [latitude, longitude, days, mode, startDate, endDate, locationLabel, isHindi, activeCrop, selectedGrowthStage, profileIrrigated]);

  // Auto-fetch on coordinate, days, mode, or optional crop/stage context change
  useEffect(() => {
    if (latitude === null || longitude === null || coordsUnavailableMsg) return undefined;
    const timerId = setTimeout(() => {
      void executeWeatherFetch();
    }, 0);
    return () => clearTimeout(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude, days, mode, activeCrop, selectedGrowthStage]);

  // ── Location Handlers ─────────────────────────────────────────────────────
  function handlePresetChange(e) {
    const p = PILOT_PRESETS.find((item) => item.label === e.target.value);
    if (p) {
      setLocationMode('preset');
      setCoordsUnavailableMsg('');
      setGpsError('');
      setSelectedPreset(p.label);
      setLatitude(p.lat);
      setLongitude(p.lon);
      setLocationLabel(p.label);
      setLocationLabelHi(p.labelHi);
      setLocationAccuracyType('PILOT_CENTER');
    }
  }

  function handleRequestGps() {
    setLocationMode('gps');
    setGpsError('');
    setCoordsUnavailableMsg('');

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError(mapGeolocationError({ code: 0 }, lang));
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        setGpsLoading(false);
        setLatitude(lat);
        setLongitude(lon);
        setLocationLabel(`GPS (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`);
        setLocationLabelHi(`GPS स्थान (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`);
        setLocationAccuracyType('GPS');
      },
      (geoErr) => {
        setGpsLoading(false);
        setGpsError(mapGeolocationError(geoErr, lang));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function handleApplyDistrict() {
    setLocationMode('district');
    setGpsError('');
    const resolved = resolveDistrictCoordinates({
      stateName: selectedState,
      districtName: selectedDistrict,
      villages: villagesCache,
      mandis: mandisByState[selectedState] || [],
    });

    if (!resolved.found) {
      setWeatherData(null);
      setError(null);
      setLatitude(null);
      setLongitude(null);
      setCoordsUnavailableMsg(
        isHindi
          ? `"${selectedDistrict}, ${selectedState}" के लिए सत्यापित निर्देशांक उपलब्ध नहीं हैं। कृपया GPS लोकेशन का उपयोग करें या कोई समर्थित ज़िला / पायलट केंद्र चुनें।`
          : `Verified coordinates are currently unavailable for "${selectedDistrict}, ${selectedState}". Please use GPS location or choose a supported district / pilot center.`
      );
      return;
    }

    setCoordsUnavailableMsg('');
    setLatitude(resolved.lat);
    setLongitude(resolved.lon);
    setLocationLabel(resolved.locationLabel);
    setLocationLabelHi(`${selectedDistrict}, ${selectedState}`);
    setLocationAccuracyType('DISTRICT_REF');
  }

  function getWeatherIcon(desc = '', code = null) {
    if (code === 0 || code === 1) return 'ri-sun-line text-amber-500';
    if (code === 2 || code === 3) return 'ri-cloudy-line text-slate-400';
    if (code === 45 || code === 48) return 'ri-foggy-line text-slate-400';
    if (code === 95 || code === 96 || code === 99) return 'ri-thunderstorms-line text-amber-500';
    if (code >= 51 && code <= 82) return 'ri-rainy-line text-blue-500';
    const d = (desc || '').toLowerCase();
    if (d.includes('rain') || d.includes('drizzle') || d.includes('shower')) {
      return 'ri-rainy-line text-blue-500';
    }
    if (d.includes('thunder')) return 'ri-thunderstorms-line text-amber-500';
    if (d.includes('cloud') || d.includes('overcast')) return 'ri-cloudy-line text-slate-400';
    if (d.includes('snow')) return 'ri-snowy-line text-sky-400';
    if (d.includes('fog')) return 'ri-foggy-line text-slate-400';
    return 'ri-sun-line text-amber-500';
  }

  const resolvedStatus = resolveDataStatus(weatherData);
  const statusMeta = getWeatherStatusMeta(weatherData, lang);
  const isHistoricalResponse = mode === 'historical' || resolvedStatus === 'HISTORICAL';
  const forecastList = Array.isArray(weatherData?.forecastDays) ? weatherData.forecastDays : [];
  const activeAdvisories =
    !isHistoricalResponse && Array.isArray(weatherData?.advisories)
      ? weatherData.advisories.map((adv) => localizeAdvisory(adv, lang))
      : [];

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      <FeaturePageHeader
        tone="sky"
        image={featureClimateImg}
        imageAlt={isHindi ? 'मौसम व जलवायु जानकारी' : 'Climate Risk Engine'}
        badge={isHindi ? 'मौसम व जलवायु' : 'Climate & Weather Risk'}
        statusText={
          isHindi
            ? 'Open-Meteo पूर्वानुमान एवं ERA5 ऐतिहासिक रिकॉर्ड'
            : 'Open-Meteo Live & ERA5 Archives'
        }
        title={
          isHindi
            ? 'सिंचाई, छिड़काव और बुवाई की सही योजना बनाएं।'
            : 'Plan every spray, sowing, and irrigation with confidence.'
        }
        subtitle={
          isHindi
            ? 'आपकी भाषा में मौसम पूर्वानुमान, वर्षा व तापमान चार्ट और सरल कृषि सावधानियां।'
            : 'Open-Meteo forecasts, rainfall & temperature charts, and deterministic agronomic advisories.'
        }
      />

      {/* Controls, Language Switcher & Location Configuration */}
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-[#c4e1fc] dark:border-[#34483A] p-4 sm:p-7 shadow-xs space-y-5">
        {/* Top Row: Weather Language Toggle + Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#34483A]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B6C5B8]">
              {isHindi ? 'भाषा चुनें:' : 'Language:'}
            </span>
            <div
              className="inline-flex rounded-xl bg-slate-100 dark:bg-[#17251D] p-1 border border-slate-200 dark:border-[#34483A]"
              role="group"
              aria-label="Weather language toggle"
            >
              <button
                type="button"
                onClick={() => handleToggleLang('hi')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  isHindi
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => handleToggleLang('en')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  !isHindi
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Mode Selector (Forecast vs Historical) */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-[#17251D] p-1 rounded-2xl w-full sm:w-auto sm:min-w-[290px]">
            <button
              type="button"
              onClick={() => {
                setMode('forecast');
                setRangeError('');
              }}
              className={`py-2 px-3 text-xs font-bold rounded-xl transition ${
                mode === 'forecast'
                  ? 'bg-white dark:bg-[#23382B] text-slate-900 dark:text-[#F3F7F1] shadow-xs'
                  : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isHindi ? 'पूर्वानुमान (1–16 दिन)' : 'Forecast (1–16d)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('historical');
                setRangeError('');
              }}
              className={`py-2 px-3 text-xs font-bold rounded-xl transition ${
                mode === 'historical'
                  ? 'bg-white dark:bg-[#23382B] text-slate-900 dark:text-[#F3F7F1] shadow-xs'
                  : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isHindi ? 'पिछला मौसम (ERA5)' : 'ERA5 Historical'}
            </button>
          </div>
        </div>

        {/* Location Method Selector */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {isHindi ? 'स्थान चुनने का तरीका' : 'Location Selection Method'}
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRequestGps}
                disabled={gpsLoading}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  locationMode === 'gps'
                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                    : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100'
                }`}
              >
                <i className="ri-gps-line"></i>
                {gpsLoading
                  ? isHindi
                    ? 'GPS खोज रहे हैं...'
                    : 'Locating GPS...'
                  : isHindi
                  ? 'मेरी GPS लोकेशन'
                  : 'Use My GPS'}
              </button>

              <button
                type="button"
                onClick={() => setLocationMode('district')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  locationMode === 'district'
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 dark:bg-[#17251D] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#34483A] hover:bg-slate-100'
                }`}
              >
                <i className="ri-map-2-line"></i>
                {isHindi ? 'राज्य व ज़िला चुनें' : 'State & District'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const p = PILOT_PRESETS.find((item) => item.label === selectedPreset) || PILOT_PRESETS[0];
                  setLocationMode('preset');
                  setCoordsUnavailableMsg('');
                  setGpsError('');
                  setLatitude(p.lat);
                  setLongitude(p.lon);
                  setLocationLabel(p.label);
                  setLocationLabelHi(p.labelHi);
                  setLocationAccuracyType('PILOT_CENTER');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  locationMode === 'preset'
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 dark:bg-[#17251D] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#34483A] hover:bg-slate-100'
                }`}
              >
                <i className="ri-community-line"></i>
                {isHindi ? 'पायलट केंद्र' : 'Pilot Center'}
              </button>
            </div>
          </div>

          {gpsError && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
            >
              <i className="ri-gps-off-line text-base text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"></i>
              <span>{gpsError}</span>
            </div>
          )}

          {/* Location Picker Inputs + Forecast Days / Historical Range */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {locationMode === 'district' ? (
              <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'राज्य / केंद्रशासित प्रदेश' : 'State / UT'}
                  </label>
                  <select
                    value={selectedState}
                    disabled={loadingStates}
                    onChange={(e) => {
                      setSelectedState(e.target.value);
                      setSelectedDistrict('');
                    }}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    {statesList.length === 0 && (
                      <option value={selectedState}>{selectedState}</option>
                    )}
                    {statesList.map((st) => (
                      <option key={st.code} value={st.name}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'ज़िला' : 'District'}
                  </label>
                  <select
                    value={selectedDistrict}
                    disabled={loadingDistricts}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="">
                      {loadingDistricts
                        ? isHindi
                          ? 'ज़िले लोड हो रहे हैं...'
                          : 'Loading...'
                        : isHindi
                        ? 'ज़िला चुनें'
                        : 'Select District'}
                    </option>
                    {districtsList.map((d) => (
                      <option key={d.code} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!selectedState || !selectedDistrict}
                  onClick={handleApplyDistrict}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-2xl text-xs font-bold transition shadow-xs"
                >
                  {isHindi ? 'ज़िले का मौसम देखें' : 'Load District Weather'}
                </button>
              </div>
            ) : (
              <div className="md:col-span-7">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHindi ? 'तुरंत पायलट केंद्र चुनें' : 'Select Pilot Location'}
                </label>
                <select
                  value={selectedPreset}
                  onChange={handlePresetChange}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  {PILOT_PRESETS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {(isHindi ? p.labelHi : p.label)} ({p.lat.toFixed(2)}°N, {p.lon.toFixed(2)}°E)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Forecast Days Slider or Historical Date Range */}
            <div className="md:col-span-5">
              {mode === 'forecast' ? (
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {isHindi ? 'पूर्वानुमान अवधि' : 'Forecast Window'}
                    </label>
                    <span className="text-xs font-bold text-sky-700 dark:text-sky-400 font-mono bg-sky-50 dark:bg-sky-950/60 px-2.5 py-0.5 rounded-full border border-sky-200 dark:border-sky-800">
                      {days} {isHindi ? 'दिन' : 'Days'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="16"
                    value={days}
                    onChange={(e) => setDays(parseInt(e.target.value, 10))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                    <span>{isHindi ? '1 दिन' : '1 day'}</span>
                    <span>{isHindi ? '7 दिन (सुझावित)' : '7 days (Recommended)'}</span>
                    <span>{isHindi ? '16 दिन' : '16 days'}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'प्रारंभिक तारीख' : 'Start Date'}
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-[#F3F7F1] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'अंतिम तारीख' : 'End Date'}
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-[#F3F7F1] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={executeWeatherFetch}
                    disabled={loading || latitude === null}
                    className="w-full px-4 py-2 bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
                  >
                    {isHindi ? 'पिछला मौसम रिकॉर्ड देखें' : 'Fetch Historical Range'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {rangeError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200">
              {rangeError}
            </div>
          )}

          {/* Active Location Indicator & Regional Reference Disclaimer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#34483A] text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-[#F3F7F1]">
                <i className="ri-map-pin-2-fill text-emerald-600 dark:text-emerald-400"></i>
                {isHindi ? 'चयनित स्थान:' : 'Selected Location:'}{' '}
                {latitude !== null
                  ? isHindi
                    ? locationLabelHi || locationLabel
                    : locationLabel
                  : isHindi
                  ? 'निर्देशांक उपलब्ध नहीं'
                  : 'Coordinates Unavailable'}
              </span>
              {latitude !== null && longitude !== null && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-[#B6C5B8] ml-1">
                  ({latitude.toFixed(2)}°N, {longitude.toFixed(2)}°E)
                </span>
              )}
            </div>

            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold w-fit ${
                locationAccuracyType === 'GPS'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
              }`}
            >
              {locationAccuracyType === 'GPS'
                ? isHindi
                  ? 'GPS स्थान आधारित मौसम'
                  : 'GPS Coordinate Weather'
                : isHindi
                ? 'ज़िला/केंद्र संदर्भ डेटा (सटीक खेत-स्तरीय नहीं)'
                : 'District/Center Reference (Not Exact Farm-Level)'}
            </span>
          </div>
        </div>
      </div>

      {/* Unavailable Coordinates State (for unmapped district) */}
      {coordsUnavailableMsg && (
        <div
          data-testid="coords-unavailable-banner"
          className="rounded-3xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-6 text-sm text-amber-950 dark:text-amber-200 space-y-2"
        >
          <h4 className="font-bold flex items-center gap-2 text-base">
            <i className="ri-map-pin-line text-amber-600 dark:text-amber-400"></i>
            {isHindi ? 'चयनित ज़िले के निर्देशांक उपलब्ध नहीं हैं' : 'Coordinates Unavailable for District'}
          </h4>
          <p className="text-xs leading-relaxed">{coordsUnavailableMsg}</p>
        </div>
      )}

      {/* Loading & Error States */}
      {loading && (
        <LoadingSpinner
          message={
            isHindi
              ? 'Open-Meteo से मौसम जानकारी प्राप्त की जा रही है...'
              : 'Fetching meteorological observations from Open-Meteo...'
          }
        />
      )}
      {error && (
        <ErrorMessage
          title={isHindi ? 'मौसम सेवा अभी उपलब्ध नहीं है' : 'Open-Meteo Weather Unavailable'}
          error={error}
          onRetry={executeWeatherFetch}
        />
      )}

      {/* Weather Content Display */}
      {weatherData && !loading && !coordsUnavailableMsg && (
        <div className="space-y-6 pt-1">
          {/* Status Badge + Attribution Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 dark:bg-[#1E3025] p-4 rounded-2xl border border-slate-200/80 dark:border-[#34483A] text-xs text-slate-600 dark:text-[#B6C5B8]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                data-testid="weather-status-badge"
                className={`inline-flex items-center gap-1.5 font-bold px-3 py-1 rounded-full border text-[11px] ${statusMeta.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`}></span>
                {statusMeta.badgeText}
              </span>
              <span className="text-slate-500 dark:text-[#B6C5B8]">
                {isHindi ? 'समय क्षेत्र:' : 'Timezone:'} {weatherData.timezone || 'Asia/Kolkata'}
              </span>
            </div>

            <div className="shrink-0 text-sky-700 dark:text-sky-400 font-medium">
              {isHindi ? 'डेटा स्रोत:' : 'Attribution:'}{' '}
              <a
                href={weatherData.sourceUrl || 'https://open-meteo.com/'}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-sky-950 dark:hover:text-sky-200 font-semibold"
              >
                {weatherData.attribution || 'Weather data by Open-Meteo.com'} (CC BY 4.0)
              </a>
            </div>
          </div>

          {/* Explicit Stale / Degraded Fallback Warning Banner */}
          {resolvedStatus === 'STALE_FALLBACK' && (
            <div
              data-testid="stale-fallback-banner"
              role="alert"
              className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-3"
            >
              <i className="ri-alert-fill text-xl text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"></i>
              <div className="space-y-1">
                <div className="font-bold text-sm">
                  {isHindi
                    ? 'पुराना डेटा दिखाया जा रहा है (लाइव सेवा अस्थायी रूप से बंद)'
                    : 'Showing Stale Cached Data (Live Weather Refresh Failed)'}
                </div>
                <p className="leading-relaxed">{statusMeta.detailText}</p>
              </div>
            </div>
          )}

          {/* UNAVAILABLE Data Status State */}
          {(resolvedStatus === 'UNAVAILABLE' || forecastList.length === 0) && (
            <div
              data-testid="weather-unavailable-state"
              className="rounded-3xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 p-6 text-center space-y-2"
            >
              <i className="ri-cloud-off-line text-3xl text-rose-500"></i>
              <h4 className="font-bold text-base text-rose-950 dark:text-rose-200">
                {isHindi ? 'इस अवधि का मौसम डेटा उपलब्ध नहीं है' : 'Weather Records Unavailable'}
              </h4>
              <p className="text-xs text-rose-800 dark:text-rose-300 max-w-xl mx-auto leading-relaxed">
                {isHistoricalResponse
                  ? isHindi
                    ? 'ERA5 ऐतिहासिक डेटा में हाल के लगभग 5 दिनों की देरी होती है। कृपया 5 दिन से पुरानी तारीख चुनें।'
                    : 'Open-Meteo ERA5 archive typically lags ~5 days behind real time. Please select dates at least 5 days earlier.'
                  : statusMeta.detailText}
              </p>
            </div>
          )}

          {/* Current Live Weather Card (Forecast modes only when current != null) */}
          {!isHistoricalResponse && weatherData.current && (
            <div className="bg-gradient-to-br from-white to-sky-50/50 dark:from-[#1E3025] dark:to-[#17251D] rounded-3xl border border-sky-200/80 dark:border-[#34483A] p-5 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sky-100 dark:border-[#34483A]">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-900/60 flex items-center justify-center text-sky-600 dark:text-sky-300 text-2xl shrink-0">
                    <i
                      className={getWeatherIcon(
                        weatherData.current.weatherDescription,
                        weatherData.current.weatherCode
                      )}
                    ></i>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-sky-600 dark:text-sky-400 uppercase">
                      {resolvedStatus === 'STALE_FALLBACK'
                        ? isHindi
                          ? 'अंतिम सहेजी गई मौसम स्थिति (पुरानी)'
                          : 'Last Saved Conditions (Stale)'
                        : isHindi
                        ? 'वर्तमान मौसम स्थिति'
                        : 'Current Weather Conditions'}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {getWmoDescription(
                        weatherData.current.weatherCode,
                        weatherData.current.weatherDescription,
                        lang
                      )}
                    </h3>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {formatTemperature(weatherData.current.temperatureC, lang)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                    {weatherData.current.isDay === true
                      ? isHindi
                        ? 'दिन का समय ☀️'
                        : 'Daytime ☀️'
                      : weatherData.current.isDay === false
                      ? isHindi
                        ? 'रात का समय 🌙'
                        : 'Nighttime 🌙'
                      : isHindi
                      ? 'समय उपलब्ध नहीं'
                      : 'Time N/A'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-4">
                <div className="bg-white/80 dark:bg-[#17251D] p-3 rounded-2xl border border-slate-200/60 dark:border-[#34483A]">
                  <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block font-medium">
                    {isHindi ? 'नमी (आर्द्रता)' : 'Relative Humidity'}
                  </span>
                  <span
                    data-testid="current-humidity"
                    className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {formatHumidity(weatherData.current.relativeHumidityPercent, lang)}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] p-3 rounded-2xl border border-slate-200/60 dark:border-[#34483A]">
                  <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block font-medium">
                    {isHindi ? 'वर्तमान बारिश' : 'Current Rainfall'}
                  </span>
                  <span
                    data-testid="current-rainfall"
                    className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {formatRainfall(weatherData.current.precipitationMm, lang)}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] p-3 rounded-2xl border border-slate-200/60 dark:border-[#34483A]">
                  <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block font-medium">
                    {isHindi ? 'हवा की गति' : 'Wind Speed'}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                    {formatWind(weatherData.current.windspeedKmh, lang)}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] p-3 rounded-2xl border border-slate-200/60 dark:border-[#34483A]">
                  <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block font-medium">
                    {isHindi ? 'WMO मौसम कोड' : 'WMO Code'}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                    {isValidNum(weatherData.current.weatherCode)
                      ? weatherData.current.weatherCode
                      : isHindi
                      ? 'उपलब्ध नहीं'
                      : 'Unavailable'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Historical Summary Card (ONLY when historical & daysWithData > 0) */}
          {isHistoricalResponse &&
            weatherData.historicalSummary &&
            weatherData.historicalSummary.daysWithData > 0 && (
              <div
                data-testid="historical-summary-card"
                className="bg-white dark:bg-[#1E3025] rounded-3xl border border-indigo-200 dark:border-[#34483A] p-5 sm:p-7 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                      <i className="ri-history-line text-indigo-600 dark:text-indigo-400"></i>
                      {isHindi
                        ? `ऐतिहासिक मौसम सारांश (${weatherData.historicalSummary.startDate} से ${weatherData.historicalSummary.endDate})`
                        : `Historical Weather Summary (${weatherData.historicalSummary.startDate} to ${weatherData.historicalSummary.endDate})`}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-[#B6C5B8] mt-1">
                      {isHindi
                        ? 'पिछले अवलोकन डेटा पर खेत की लाइव चेतावनी नहीं दिखाई जाती; केवल वास्तविक सारांश दिखाया गया है।'
                        : weatherData.historicalSummary.note}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                    {weatherData.historicalSummary.daysWithData} /{' '}
                    {weatherData.historicalSummary.totalDaysRequested}{' '}
                    {isHindi ? 'दिन उपलब्ध' : 'days recorded'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-slate-200/70 dark:border-[#34483A]">
                    <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block">
                      {isHindi ? 'कुल वर्षा' : 'Total Rainfall'}
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {formatRainfall(weatherData.historicalSummary.totalRainfallMm, lang)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-slate-200/70 dark:border-[#34483A]">
                    <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block">
                      {isHindi ? 'बारिश के दिन (IMD >=2.5 मिमी)' : 'Rainy Days (IMD >=2.5 mm)'}
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {isValidNum(weatherData.historicalSummary.rainyDaysCount)
                        ? `${weatherData.historicalSummary.rainyDaysCount} ${isHindi ? 'दिन' : 'days'}`
                        : isHindi
                        ? 'उपलब्ध नहीं'
                        : 'Unavailable'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-slate-200/70 dark:border-[#34483A]">
                    <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block">
                      {isHindi ? 'उच्चतम / न्यूनतम तापमान' : 'Peak Max / Lowest Min'}
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {formatTemperature(weatherData.historicalSummary.maxTemperatureC, lang)} /{' '}
                      {formatTemperature(weatherData.historicalSummary.minTemperatureC, lang)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-slate-200/70 dark:border-[#34483A]">
                    <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] block">
                      {isHindi ? 'कुल वाष्पीकरण (ET₀)' : 'Cumulative ET₀'}
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                      {isValidNum(weatherData.historicalSummary.totalEt0Mm)
                        ? `${weatherData.historicalSummary.totalEt0Mm} ${isHindi ? 'मिमी' : 'mm'}`
                        : isHindi
                        ? 'उपलब्ध नहीं'
                        : 'Unavailable'}
                    </span>
                  </div>
                </div>
              </div>
            )}

          {/* Prominent Weather-Based Farming Guidance & Disaster Preparedness Section (Suppressed in Historical/Unavailable Mode) */}
          {!isHistoricalResponse &&
            resolvedStatus !== 'UNAVAILABLE' &&
            forecastList.length > 0 &&
            Array.isArray(weatherData.farmerSafetyAdvisories) &&
            weatherData.farmerSafetyAdvisories.length > 0 && (
              <FarmerSafetyAdvisories
                advisories={weatherData.farmerSafetyAdvisories}
                weatherGuidance={weatherData.weatherGuidance}
                officialDisasterAlerts={weatherData.officialDisasterAlerts}
                lang={lang}
                isStale={resolvedStatus === 'STALE_FALLBACK'}
                ageHours={weatherData.freshness?.ageHours}
                cropsList={cropsList}
                selectedCrop={activeCrop}
                onSelectCrop={handleSelectCrop}
                selectedGrowthStage={selectedGrowthStage}
                onSelectGrowthStage={setSelectedGrowthStage}
                farmerIrrigationNote={
                  profileIrrigated === false
                    ? isHindi
                      ? 'प्रोफ़ाइल: असिंचित / वर्षा आधारित'
                      : 'Profile: Rainfed Farm'
                    : profileIrrigated === true
                    ? isHindi
                      ? `प्रोफ़ाइल: सिंचित (${user?.irrigationSource || 'उपलब्ध'})`
                      : `Profile: Irrigated (${user?.irrigationSource || 'Available'})`
                    : null
                }
              />
            )}

          {/* Responsive Rainfall & Temperature Charts */}
          {forecastList.length > 0 && <WeatherCharts forecastDays={forecastList} lang={lang} />}

          {/* Actionable Agronomic Advisories (Suppressed in Historical Mode) */}
          {!isHistoricalResponse && activeAdvisories.length > 0 && (
            <div
              data-testid="weather-advisories"
              className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-5 sm:p-8 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                  <i className="ri-shield-check-line text-emerald-600 dark:text-emerald-400"></i>
                  {isHindi
                    ? 'खेती के लिए मौसम सावधानियां और सलाह'
                    : 'Actionable Agronomic Advisories & Precautions'}
                </h4>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                  {activeAdvisories.length} {isHindi ? 'सक्रिय सलाह' : 'Active Advisories'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                {isHindi
                  ? 'यह सलाह तापमान, बारिश, ET₀ और हवा की गति के पारदर्शी नियमों से बनती है (डेटा न होने पर कोई चेतावनी नहीं दी जाती)।'
                  : 'Deterministic advisories computed from verified temperature, rainfall, ET₀, and wind thresholds (missing data never triggers alerts).'}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeAdvisories.map((adv) => {
                  const isAlert = adv.severity === 'ALERT';
                  const isWarn = adv.severity === 'WARNING';
                  const bgClass = isAlert
                    ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                    : isWarn
                    ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60';

                  const badgeClass = isAlert
                    ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300'
                    : isWarn
                    ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300'
                    : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300';

                  const iconClass = isAlert
                    ? 'ri-alarm-warning-line text-rose-600 dark:text-rose-400'
                    : isWarn
                    ? 'ri-alert-line text-amber-600 dark:text-amber-400'
                    : 'ri-checkbox-circle-line text-emerald-600 dark:text-emerald-400';

                  return (
                    <div
                      key={adv.id}
                      className={`rounded-2xl border p-4.5 space-y-3 flex flex-col justify-between shadow-xs ${bgClass}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full tracking-wider ${badgeClass}`}
                          >
                            {adv.severity} • {adv.id}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-[#B6C5B8] font-mono">
                            {adv.applicableDates?.length || 0}{' '}
                            {isHindi ? 'दिन प्रभावित' : 'date(s) impacted'}
                          </span>
                        </div>

                        <h5 className="font-bold text-sm flex items-start gap-1.5 text-slate-900 dark:text-[#F3F7F1]">
                          <i className={`${iconClass} text-base mt-0.5 shrink-0`}></i>
                          <span>{adv.title}</span>
                        </h5>

                        <p className="text-xs opacity-90 mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                          {adv.description}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="pt-2 border-t border-black/5 dark:border-white/5 bg-white/70 dark:bg-[#17251D]/70 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-200">
                          <span className="font-bold text-slate-900 dark:text-[#F3F7F1] block mb-0.5">
                            {isHindi ? '🌱 सुझाव:' : '🌱 Recommended Action:'}
                          </span>
                          {adv.actionableAdvice}
                        </div>

                        {adv.thresholdSource && (
                          <p className="text-[10.5px] text-slate-500 dark:text-[#B6C5B8] leading-snug">
                            <span className="font-semibold">
                              {isHindi ? 'आधार व मानक:' : 'Basis & Source:'}
                            </span>{' '}
                            {adv.thresholdSource}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daily Observation / Forecast Timeline Cards */}
          {forecastList.length > 0 && (
            <div
              data-testid="weather-daily-cards"
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
            >
              {forecastList.map((day, idx) => (
                <div
                  key={day.date || idx}
                  className="rounded-3xl border border-slate-200/80 dark:border-[#34483A] bg-white dark:bg-[#1E3025] p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#B6C5B8] mb-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatObservationDayLabel(
                          day.date,
                          idx,
                          isHistoricalResponse || day.recordType === 'HISTORICAL',
                          lang
                        )}
                      </span>
                      <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#17251D] px-2 py-0.5 rounded-full text-slate-600 dark:text-[#B6C5B8]">
                        {day.recordType === 'HISTORICAL'
                          ? isHindi
                            ? 'ऐतिहासिक'
                            : 'HISTORICAL'
                          : isHindi
                          ? 'पूर्वानुमान'
                          : 'FORECAST'}
                      </span>
                    </div>

                    {/* Weather Icon & Condition */}
                    <div className="flex items-center gap-3 my-3">
                      <i
                        className={`${getWeatherIcon(day.weatherDescription, day.weatherCode)} text-4xl shrink-0`}
                      ></i>
                      <div className="min-w-0">
                        <h5 className="font-bold text-slate-900 dark:text-[#F3F7F1] text-sm truncate">
                          {getWmoDescription(day.weatherCode, day.weatherDescription, lang)}
                        </h5>
                        <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                          {isHindi ? 'कोड:' : 'WMO Code:'}{' '}
                          {isValidNum(day.weatherCode) ? day.weatherCode : isHindi ? 'उपलब्ध नहीं' : 'N/A'}
                        </p>
                      </div>
                    </div>

                    {/* Temperature */}
                    <div className="flex items-baseline justify-between gap-2 py-2 border-t border-b border-slate-100 dark:border-[#34483A] my-2">
                      <span className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                        {isHindi ? 'अधिकतम / न्यूनतम:' : 'Max / Min:'}
                      </span>
                      <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                        {formatTemperature(day.maxTempC, lang)}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          / {formatTemperature(day.minTempC, lang)}
                        </span>
                      </span>
                    </div>

                    {/* Agro-meteorological metrics */}
                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <i className="ri-drop-line text-blue-500"></i>
                          {isHindi ? 'बारिश:' : 'Precipitation:'}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                          {formatRainfall(day.precipitationSumMm, lang)}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <i className="ri-water-percent-line text-teal-600"></i>
                          {isHindi ? 'वाष्पीकरण:' : 'ET₀:'}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                          {formatEt0(day.et0FaoEvapotranspirationMm, lang)}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <i className="ri-windy-line text-slate-400"></i>
                          {isHindi ? 'हवा गति:' : 'Max Wind:'}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                          {formatWind(day.windspeedMaxKmh, lang)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-[#34483A] text-right font-mono">
                    {day.date}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Limitations & Legal Disclaimer */}
          <Disclaimer
            type="weather"
            text={
              isHindi
                ? 'ध्यान दें: 7 दिन से अधिक के पूर्वानुमान की सटीकता स्वाभाविक रूप से कम होती जाती है। यह डेटा ज़िला या निर्देशांक बिंदु आधारित मौसम जानकारी है, सटीक खेत-स्तरीय सूक्ष्म मौसम नहीं। कोई भी समग्र जोखिम स्कोर (CRI/MOS/COS) या बिना प्रमाणित कीटनाशक मात्रा नहीं दी गई है।'
                : 'Notice: Forecasts beyond 7 days carry natural uncertainty. Data reflects a coordinate or district reference point — not exact micro-farm weather. No composite Climate Risk Index (CRI/MOS/COS) or chemical dosage recommendations are computed.'
            }
            attribution={weatherData.attribution}
            attributionUrl={weatherData.sourceUrl}
          />
        </div>
      )}
    </div>
  );
}
