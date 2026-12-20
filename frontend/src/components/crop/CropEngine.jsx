import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureCropImg from '../../assets/feature-crop.jpg';

export default function CropEngine() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const isHindi = language === 'hi';

  // ── 1. Farmer Form State (Simple & Practical) ────────────────────────────────
  const [landArea, setLandArea] = useState(2.5);
  const [landAreaUnit, setLandAreaUnit] = useState('Acre');
  
  // Location
  const [useGps, setUseGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState(
    user?.latitude && user?.longitude ? [user.longitude, user.latitude] : null
  );
  const [gpsLoading, setGpsLoading] = useState(false);

  // Administrative Hierarchy State (Authoritative GOI LGD)
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [subDistrictsList, setSubDistrictsList] = useState([]);
  const [state, setState] = useState(user?.state || 'Uttar Pradesh');
  const [district, setDistrict] = useState(user?.district || 'Lucknow');
  const [subDistrict, setSubDistrict] = useState('');
  const [village, setVillage] = useState(user?.village || '');
  const [subDistrictLabel, setSubDistrictLabel] = useState('Tehsil');
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingSubDistricts, setLoadingSubDistricts] = useState(false);
  const [locationError, setLocationError] = useState('');

  // Water
  const [waterSource, setWaterSource] = useState(user?.irrigationSource || 'Borewell');
  const [waterAvailability, setWaterAvailability] = useState('Assured irrigation');

  // Season
  const [season, setSeason] = useState('Rabi');

  // Execution & Results State
  const [loading, setLoading] = useState(false);
  const [assessmentResponse, setAssessmentResponse] = useState(null);
  const [selectedCropModal, setSelectedCropModal] = useState(null);

  // Optional Lab Report / SHC Override Modal
  const [showLabModal, setShowLabModal] = useState(false);
  const [submittingLab, setSubmittingLab] = useState(false);
  const [labForm, setLabForm] = useState({
    soilHealthCardNumber: '',
    laboratoryName: '',
    ph: 7.2,
    organicCarbonPercent: 0.6,
    availableNitrogenKgHa: 220,
    availablePhosphorusKgHa: 18,
    availablePotassiumKgHa: 240,
  });

  // ── 1. Load All 28 States & 8 UTs from Backend (GOI LGD) ───────────────────
  useEffect(() => {
    let active = true;
    async function fetchStates() {
      setLoadingStates(true);
      try {
        const res = await api.getStates();
        if (res.ok && res.data?.states && active) {
          setStatesList(res.data.states);
          const found = res.data.states.find(
            (s) => s.name.toLowerCase() === (state || '').toLowerCase()
          );
          if (found?.subDistrictLabel) {
            setSubDistrictLabel(found.subDistrictLabel);
          }
        }
      } catch (err) {
        console.error('Error fetching states:', err);
      } finally {
        if (active) setLoadingStates(false);
      }
    }
    fetchStates();
    return () => { active = false; };
  }, []);

  // ── 2. Load Districts whenever State changes ─────────────────────────────────
  useEffect(() => {
    if (!state) {
      setDistrictsList([]);
      setDistrict('');
      setSubDistrictsList([]);
      setSubDistrict('');
      return;
    }

    let active = true;
    async function fetchDistricts() {
      setLoadingDistricts(true);
      try {
        const res = await api.getDistricts(state);
        if (res.ok && res.data?.districts && active) {
          setDistrictsList(res.data.districts);
          if (res.data.subDistrictLabel) {
            setSubDistrictLabel(res.data.subDistrictLabel);
          }
          const match = res.data.districts.find(
            (d) => d.name.toLowerCase() === (district || '').toLowerCase()
          );
          if (match) {
            setDistrict(match.name);
          } else {
            setDistrict('');
            setSubDistrictsList([]);
            setSubDistrict('');
          }
        }
      } catch (err) {
        console.error('Error fetching districts:', err);
      } finally {
        if (active) setLoadingDistricts(false);
      }
    }
    fetchDistricts();
    return () => { active = false; };
  }, [state]);

  // ── 3. Load Sub-districts / Tehsils whenever District changes ────────────────
  useEffect(() => {
    if (!state || !district) {
      setSubDistrictsList([]);
      setSubDistrict('');
      return;
    }

    let active = true;
    async function fetchSubDistricts() {
      setLoadingSubDistricts(true);
      try {
        const res = await api.getSubDistricts(state, district);
        if (res.ok && res.data?.subDistricts && active) {
          setSubDistrictsList(res.data.subDistricts);
          if (res.data.subDistrictLabel) {
            setSubDistrictLabel(res.data.subDistrictLabel);
          }
          const match = res.data.subDistricts.find(
            (s) => s.name.toLowerCase() === (subDistrict || '').toLowerCase()
          );
          if (match) {
            setSubDistrict(match.name);
          } else {
            setSubDistrict('');
          }
        }
      } catch (err) {
        console.error('Error fetching sub-districts:', err);
      } finally {
        if (active) setLoadingSubDistricts(false);
      }
    }
    fetchSubDistricts();
    return () => { active = false; };
  }, [state, district]);

  // ── State / District / Sub-district Change Handlers ──────────────────────────
  const handleStateChange = (e) => {
    const newState = e.target.value;
    setState(newState);
    setDistrict('');
    setSubDistrict('');
    setSubDistrictsList([]);
    setLocationError('');
    const found = statesList.find((s) => s.name === newState);
    if (found?.subDistrictLabel) {
      setSubDistrictLabel(found.subDistrictLabel);
    }
  };

  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value;
    setDistrict(newDistrict);
    setSubDistrict('');
    setLocationError('');
  };

  const handleSubDistrictChange = (e) => {
    setSubDistrict(e.target.value);
    setLocationError('');
  };

  // ── GPS Geolocation Handler ──────────────────────────────────────────────────
  const handleGetGps = () => {
    if (!navigator.geolocation) {
      alert(isHindi ? 'आपके ब्राउज़र में GPS उपलब्ध नहीं है।' : 'GPS Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.longitude, pos.coords.latitude];
        setGpsCoords(coords);
        setUseGps(true);
        setGpsLoading(false);
        setLocationError('');
      },
      (err) => {
        console.warn('GPS location error:', err);
        alert(isHindi ? 'GPS स्थान प्राप्त करने में असमर्थ। कृपया राज्य और जिला चुनें।' : 'Unable to acquire GPS location. Please select State and District manually.');
        setGpsLoading(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // ── Query Engine: Find Suitable Crops ─────────────────────────────────────────
  const handleFindCrops = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setLocationError('');

    try {
      const payload = {
        season: season.toUpperCase(),
        landArea: Number(landArea) > 0 ? Number(landArea) : 1,
        landAreaUnit,
        waterSource,
        waterAvailability,
      };

      if (useGps && gpsCoords) {
        payload.lon = gpsCoords[0];
        payload.lat = gpsCoords[1];
      } else {
        if (!state) {
          setLocationError(isHindi ? 'कृपया राज्य चुनें।' : 'Please select a State or Union Territory.');
          setLoading(false);
          return;
        }
        if (!district) {
          setLocationError(isHindi ? 'कृपया जिला चुनें।' : 'Please select a District.');
          setLoading(false);
          return;
        }
        payload.state = state;
        payload.district = district;
        if (subDistrict) payload.subDistrict = subDistrict;
        if (village) payload.village = village;
      }

      const res = await api.assessCrops(payload);
      if (res.ok && res.data) {
        setAssessmentResponse(res.data);
      } else {
        setLocationError(res.error || (isHindi ? 'फसल मूल्यांकन विफल रहा।' : 'Crop evaluation failed.'));
      }
    } catch (err) {
      console.error('Failed to evaluate crops:', err);
      setLocationError(err.message || 'An unexpected error occurred during crop evaluation.');
    } finally {
      setLoading(false);
    }
  };

  // Run initial assessment on mount with user default location
  useEffect(() => {
    handleFindCrops();
  }, []);

  // ── Handle Lab Report Submission ─────────────────────────────────────────────
  const handleLabSubmit = async (e) => {
    e.preventDefault();
    setSubmittingLab(true);
    try {
      const payload = {
        soilHealthCardNumber: labForm.soilHealthCardNumber || 'SHC-MANUAL-ENTRY',
        laboratoryName: labForm.laboratoryName || 'District Soil Testing Laboratory',
        coordinates: gpsCoords || [80.9462, 26.8467],
        state: state || 'Uttar Pradesh',
        district: district || 'Lucknow',
        village: village || 'Kukrail',
        ph: Number(labForm.ph),
        organicCarbonPercent: Number(labForm.organicCarbonPercent),
        availableNitrogenKgHa: Number(labForm.availableNitrogenKgHa),
        availablePhosphorusKgHa: Number(labForm.availablePhosphorusKgHa),
        availablePotassiumKgHa: Number(labForm.availablePotassiumKgHa),
      };

      const res = await api.submitSoilLabReport(payload);
      if (res.ok && res.data) {
        setShowLabModal(false);
        // Re-run assessment with new lab profile
        handleFindCrops();
      }
    } catch (err) {
      console.error('Failed to submit lab report:', err);
    } finally {
      setSubmittingLab(false);
    }
  };

  // Convenience helper for badge colors
  const getSuitabilityBadge = (status) => {
    switch (status) {
      case 'Highly Suitable':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      case 'Suitable':
        return 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30';
      case 'Conditionally Suitable':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30';
      case 'Insufficient Data':
        return 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30';
      case 'Not Suitable':
      default:
        return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30';
    }
  };

  const getSuitabilityIcon = (status) => {
    switch (status) {
      case 'Highly Suitable':
        return '✓✓';
      case 'Suitable':
        return '✓';
      case 'Conditionally Suitable':
        return '⚠️';
      case 'Insufficient Data':
        return 'ℹ';
      case 'Not Suitable':
      default:
        return '✕';
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <FeaturePageHeader
        tone="cream"
        image={featureCropImg}
        imageAlt={isHindi ? 'फसल व मृदा अनुशंसा' : 'Crop and Soil Recommendation'}
        badge={isHindi ? 'फसल व मृदा इंजन' : 'Crop & Soil Engine'}
        statusText={
          isHindi
            ? 'राष्ट्रीय मृदा डेटाबेस एकीकृत'
            : 'National Soil Baseline Integrated'
        }
        title={isHindi ? 'अपने खेत के लिए उपयुक्त फसल चुनें' : 'Find Suitable Crops for Your Farm'}
        subtitle={
          isHindi
            ? 'अपनी जमीन, स्थान, जल स्रोत और मौसम दर्ज करें। मृदा (NPK/pH) और जलवायु डेटा स्वचालित रूप से प्राप्त किया जाता है।'
            : 'Enter your land area, location, water source, and season. Soil properties and agro-climatic parameters are matched automatically.'
        }
        actions={
          <button
            type="button"
            onClick={() => setShowLabModal(true)}
            className="px-4 py-2.5 rounded-full bg-white dark:bg-[#17251D] border border-[#f4dfaa] dark:border-amber-700/60 text-[#075B35] dark:text-amber-300 hover:bg-[#fdf3db] dark:hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <i className="ri-flask-line text-sm"></i>
            <span>{isHindi ? 'मृदा स्वास्थ्य कार्ड जोड़ें' : 'Add Soil Health Card'}</span>
          </button>
        }
      />

      {/* ── 1. Farmer Input Form (Simple, Practical, Location-Aware) ──────────── */}
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl border border-[#e8e2d0] dark:border-[#34483A] p-6 sm:p-7 shadow-xs">
        <form onSubmit={handleFindCrops} className="space-y-5">
          {/* Top Form Controls: Land Area, Water, Season */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {/* 1. Land Area */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isHindi ? '1. जमीन का आकार' : '1. Land Area'}
              </label>
              <div className="flex rounded-2xl border border-slate-200 dark:border-[#34483A] bg-[#f8fafb] dark:bg-[#17251D] overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="1000"
                  required
                  value={landArea}
                  onChange={(e) => setLandArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] bg-transparent focus:outline-none"
                  placeholder="2.5"
                />
                <select
                  value={landAreaUnit}
                  onChange={(e) => setLandAreaUnit(e.target.value)}
                  className="bg-slate-200/60 dark:bg-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border-l border-slate-200 dark:border-[#34483A] focus:outline-none cursor-pointer"
                >
                  <option value="Acre">{isHindi ? 'एकड़' : 'Acre'}</option>
                  <option value="Hectare">{isHindi ? 'हेक्टेयर' : 'Hectare'}</option>
                </select>
              </div>
            </div>

            {/* 2. Season */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isHindi ? '2. फसल मौसम' : '2. Season'}
              </label>
              <div className="flex gap-2">
                {['Kharif', 'Rabi', 'Zaid'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeason(s)}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-2xl border transition ${
                      season === s
                        ? 'bg-[#075B35] text-white border-[#075B35] shadow-sm'
                        : 'bg-[#f8fafb] dark:bg-[#17251D] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#34483A] hover:border-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Water Source & Availability */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isHindi ? '3. जल स्रोत व उपलब्धता' : '3. Water Source & Availability'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={waterSource}
                  onChange={(e) => setWaterSource(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-2.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Borewell">Borewell</option>
                  <option value="Canal">Canal</option>
                  <option value="Rainfed">Rainfed</option>
                  <option value="Open Well">Open Well</option>
                  <option value="River">River</option>
                  <option value="Other">Other</option>
                </select>

                <select
                  value={waterAvailability}
                  onChange={(e) => setWaterAvailability(e.target.value)}
                  className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-2 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Assured irrigation">Assured irrigation</option>
                  <option value="Limited irrigation">Limited irrigation</option>
                  <option value="Rainfed only">Rainfed only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Location Hierarchy Card (State -> District -> Tehsil -> Village) */}
          <div className="pt-2 border-t border-slate-100 dark:border-[#34483A]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                {isHindi ? '4. प्रशासनिक स्थान चयन' : '4. Location Hierarchy'}
                <span className="ml-2 font-normal text-[11px] text-slate-400">
                  ({isHindi ? 'राज्य → जिला → तहसील → गाँव' : 'State → District → Tehsil / Sub-District → Village'})
                </span>
              </label>

              <button
                type="button"
                onClick={handleGetGps}
                disabled={gpsLoading}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                {gpsLoading ? (
                  <>
                    <i className="ri-loader-4-line animate-spin"></i>
                    <span>Locating...</span>
                  </>
                ) : useGps ? (
                  <>
                    <span>✓ GPS Active</span>
                  </>
                ) : (
                  <>
                    <span>📍 {isHindi ? 'GPS स्थान उपयोग करें' : 'Use Live GPS'}</span>
                  </>
                )}
              </button>
            </div>

            {useGps && gpsCoords ? (
              <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-2xl px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-2">
                  <span className="text-base">📍</span>
                  <span>
                    GPS Coordinates Active: <strong>{gpsCoords[1].toFixed(4)}°N, {gpsCoords[0].toFixed(4)}°E</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => { setUseGps(false); setGpsCoords(null); }}
                  className="text-xs uppercase font-bold text-slate-500 hover:text-rose-600 underline cursor-pointer"
                >
                  {isHindi ? 'मैनुअल चयन पर जाएं' : 'Switch to Administrative Dropdowns'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {/* 1. State / UT Dropdown */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'राज्य / केंद्र शासित प्रदेश (28+8)' : 'State / UT (28 States, 8 UTs)'}
                  </span>
                  <select
                    value={state}
                    onChange={handleStateChange}
                    disabled={loadingStates}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer disabled:opacity-50"
                  >
                    <option value="">{loadingStates ? 'Loading States...' : '-- Select State/UT --'}</option>
                    {statesList.map((st) => (
                      <option key={st.code} value={st.name}>
                        {st.name} ({st.type})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. District Dropdown */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'जिला' : 'District'}
                  </span>
                  <select
                    value={district}
                    onChange={handleDistrictChange}
                    disabled={loadingDistricts || !state || districtsList.length === 0}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer disabled:opacity-50"
                  >
                    <option value="">
                      {loadingDistricts
                        ? 'Loading Districts...'
                        : !state
                        ? '-- Select State First --'
                        : '-- Select District --'}
                    </option>
                    {districtsList.map((dist) => (
                      <option key={dist.code} value={dist.name}>
                        {dist.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Tehsil / Sub-District Dropdown */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {subDistrictLabel || 'Tehsil'} {isHindi ? '(तहसील)' : ''}
                  </span>
                  <select
                    value={subDistrict}
                    onChange={handleSubDistrictChange}
                    disabled={loadingSubDistricts || !district || subDistrictsList.length === 0}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer disabled:opacity-50"
                  >
                    <option value="">
                      {loadingSubDistricts
                        ? 'Loading...'
                        : !district
                        ? `-- Select District First --`
                        : subDistrictsList.length === 0
                        ? `-- Not Catalogued --`
                        : `-- Select ${subDistrictLabel} --`}
                    </option>
                    {subDistrictsList.map((sub) => (
                      <option key={sub.code} value={sub.name}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 4. Village (Optional) */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-[#B6C5B8] mb-1">
                    {isHindi ? 'गाँव (वैकल्पिक)' : 'Village (Optional)'}
                  </span>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder={isHindi ? 'उदा. गाँव का नाम' : 'e.g. Village name'}
                    className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {locationError && (
              <div className="mt-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <span>⚠️</span>
                <span>{locationError}</span>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#34483A]">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              🌱 {isHindi ? 'मृदा गुण स्वतः भू-स्थान से प्राप्त होते हैं।' : 'Soil properties are auto-detected from National Soil baselines.'}
            </span>

            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#075B35] hover:bg-[#054528] text-white font-bold text-xs tracking-wide transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-sm"></i>
                  <span>{isHindi ? 'मूल्यांकन जारी है...' : 'Evaluating Crops...'}</span>
                </>
              ) : (
                <>
                  <i className="ri-compass-3-line text-sm"></i>
                  <span>{isHindi ? 'उपयुक्त फसलें खोजें' : 'Find Suitable Crops'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ── 2. Identified Geographical Region & Retrieved Soil Profile ──────── */}
      {assessmentResponse && (
        <div className="space-y-4">
          {/* Geographical Region & Data Provenance Banner */}
          <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/30 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-lg">
                  🗺️
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-slate-900 dark:text-[#F3F7F1]">
                      {assessmentResponse.geographicalRegion}
                    </h3>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                      {assessmentResponse.location?.resolution || 'Verified Location'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#B6C5B8] mt-0.5">
                    {assessmentResponse.location?.village && `${assessmentResponse.location.village}, `}
                    {assessmentResponse.location?.subDistrict && `${assessmentResponse.location.subDistrict}, `}
                    {assessmentResponse.location?.district && `${assessmentResponse.location.district}, `}
                    {assessmentResponse.location?.state} • Season: {assessmentResponse.season} • Water: {assessmentResponse.waterAvailability}
                  </p>
                </div>
              </div>

              {assessmentResponse.farmerInput?.landArea && (
                <div className="bg-white/80 dark:bg-[#17251D] px-3.5 py-1.5 rounded-2xl border border-slate-200 dark:border-[#34483A] text-xs font-semibold text-slate-700 dark:text-slate-200">
                  🚜 Farm Size: {assessmentResponse.farmerInput.landArea} {assessmentResponse.farmerInput.landAreaUnit}
                </div>
              )}
            </div>

            {/* Retrieved Soil Parameters Strip */}
            {assessmentResponse.soilProfile && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-emerald-500/20">
                <div className="bg-white/80 dark:bg-[#17251D] rounded-2xl p-2.5 text-center border border-slate-100 dark:border-[#34483A]/60">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">Soil Type</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {assessmentResponse.soilProfile.soilType}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] rounded-2xl p-2.5 text-center border border-slate-100 dark:border-[#34483A]/60">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">Reaction (pH)</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {assessmentResponse.soilProfile.ph.toFixed(2)}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] rounded-2xl p-2.5 text-center border border-slate-100 dark:border-[#34483A]/60">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">Texture Class</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {assessmentResponse.soilProfile.textureClass}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] rounded-2xl p-2.5 text-center border border-slate-100 dark:border-[#34483A]/60">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">Organic Carbon</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {assessmentResponse.soilProfile.organicCarbonPercent}%
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#17251D] rounded-2xl p-2.5 text-center border border-slate-100 dark:border-[#34483A]/60 col-span-2 sm:col-span-1">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">Data Confidence</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {(assessmentResponse.soilProfile.confidenceScore * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Warnings Banner if any */}
          {assessmentResponse.warnings && assessmentResponse.warnings.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <span className="text-base leading-none">⚠️</span>
              <div>
                <span className="font-bold">Notice: </span>
                <span>{assessmentResponse.warnings.join(' ')}</span>
              </div>
            </div>
          )}

          {/* ── 3. Ranked Crop Recommendation Cards ─────────────────────────── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-[#F3F7F1]">
                {isHindi ? 'रैंक की गई फसल सिफारिशें' : 'Ranked Crop Recommendations'}
              </h2>
              <span className="text-xs font-semibold text-slate-400">
                {assessmentResponse.recommendations?.length || 0} {isHindi ? 'फसलें मूल्यांकित' : 'crops evaluated'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {assessmentResponse.recommendations?.map((crop, idx) => (
                <div
                  key={crop.cropId || idx}
                  className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-6 sm:p-7 shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    {/* Top Row: Rank & Suitability Status Badge */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        <span
                          className={`font-bold text-xs rounded-full px-3 py-1 border flex items-center gap-1.5 ${getSuitabilityBadge(
                            crop.suitability
                          )}`}
                        >
                          <span>{getSuitabilityIcon(crop.suitability)}</span>
                          <span>{crop.suitability}</span>
                        </span>
                      </div>

                      <span className="text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8] uppercase tracking-wider">
                        {crop.category}
                      </span>
                    </div>

                    {/* Crop Name */}
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 dark:text-[#F3F7F1] tracking-tight">
                        {crop.cropName} {crop.localName ? `(${crop.localName})` : ''}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          💧 {crop.waterRequirementCategory} water demand
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span className="text-xs font-medium text-slate-500">
                          {crop.seasons?.join(', ')} season
                        </span>
                      </div>
                    </div>

                    {/* Why Recommended (Explainability) */}
                    {crop.reasons && crop.reasons.length > 0 && (
                      <div className="bg-slate-50 dark:bg-[#17251D] rounded-2xl p-3.5 space-y-1.5 border border-slate-100 dark:border-[#34483A]/60">
                        <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Why Recommended:
                        </span>
                        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          {crop.reasons.map((r, rIdx) => (
                            <li key={rIdx} className="flex items-start gap-1.5">
                              <span className="text-emerald-600 shrink-0">●</span>
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Soil Compatibility */}
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Soil Fit: </span>
                      <span>{crop.soilCompatibility}</span>
                    </div>

                    {/* Remediation Advice Callout if conditional */}
                    {crop.remediationAdvice && crop.remediationAdvice.length > 0 && (
                      <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                        <span className="font-bold flex items-center gap-1">
                          ⚠️ Agronomic Management Needed:
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                          {crop.remediationAdvice.map((rem, mIdx) => (
                            <li key={mIdx}>{rem}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Area Calculation info */}
                    {crop.areaCalculation && (
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        {crop.areaCalculation.notes}
                      </div>
                    )}
                  </div>

                  {/* Modal Trigger */}
                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-[#34483A] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedCropModal(crop)}
                      className="border border-slate-300 dark:border-[#34483A] bg-white dark:bg-[#17251D] hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-full px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                    >
                      <span>{isHindi ? 'विस्तृत कारक देखें ↗' : 'View Factor Breakdown ↗'}</span>
                    </button>
                    <span className="text-[11px] text-slate-400">
                      {crop.conditionsVerified ? '✓ Verified Source' : 'ICAR Reference'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Disclaimer */}
            <div className="pt-4 text-xs text-slate-400 dark:text-slate-500 leading-relaxed border-t border-slate-200/60 dark:border-[#34483A]">
              ℹ️ {assessmentResponse.disclaimer}
            </div>
          </div>
        </div>
      )}

      {/* ── Factor Breakdown Modal ────────────────────────────────────────── */}
      {selectedCropModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#34483A] pb-3">
              <div>
                <h3 className="font-bold text-xl text-slate-900 dark:text-[#F3F7F1]">
                  {selectedCropModal.cropName} {selectedCropModal.localName ? `(${selectedCropModal.localName})` : ''}
                </h3>
                <span className={`inline-block mt-1 font-bold text-xs rounded-full px-2.5 py-0.5 border ${getSuitabilityBadge(selectedCropModal.suitability)}`}>
                  {selectedCropModal.suitability}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCropModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                Deterministic Agronomic Factor Evaluation:
              </h4>
              <div className="space-y-2">
                {selectedCropModal.factorResults?.map((factor, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-slate-100 dark:border-[#34483A]/60 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200 block">
                        {factor.factor}
                      </span>
                      <span className="text-slate-500 dark:text-[#B6C5B8] text-[11px] block mt-0.5">
                        {factor.note}
                      </span>
                      {factor.remediation && (
                        <span className="text-amber-700 dark:text-amber-300 text-[11px] font-medium block mt-1">
                          💡 Remediation: {factor.remediation}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        factor.matchLevel === 'MATCH'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : factor.matchLevel === 'PARTIAL_MATCH'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                          : factor.matchLevel === 'UNKNOWN'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {factor.matchLevel}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-[#34483A] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCropModal(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Soil Health Card (SHC) Lab Override Modal ────────────────────── */}
      {showLabModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#34483A] pb-3">
              <h3 className="font-bold text-lg text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <span>🧪</span>
                <span>{isHindi ? 'मृदा स्वास्थ्य कार्ड (SHC) जोड़ें' : 'Enter Soil Health Card (SHC)'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowLabModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleLabSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    SHC Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UP-LKO-2026-981"
                    value={labForm.soilHealthCardNumber}
                    onChange={(e) => setLabForm({ ...labForm, soilHealthCardNumber: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Testing Lab Name
                  </label>
                  <input
                    type="text"
                    placeholder="KVK / District Lab"
                    value={labForm.laboratoryName}
                    onChange={(e) => setLabForm({ ...labForm, laboratoryName: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    pH (0-14)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="3"
                    max="11"
                    required
                    value={labForm.ph}
                    onChange={(e) => setLabForm({ ...labForm, ph: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Organic Carbon %
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="5"
                    required
                    value={labForm.organicCarbonPercent}
                    onChange={(e) => setLabForm({ ...labForm, organicCarbonPercent: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Avail. N (kg/ha)
                  </label>
                  <input
                    type="number"
                    value={labForm.availableNitrogenKgHa}
                    onChange={(e) => setLabForm({ ...labForm, availableNitrogenKgHa: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Avail. P (kg/ha)
                  </label>
                  <input
                    type="number"
                    value={labForm.availablePhosphorusKgHa}
                    onChange={(e) => setLabForm({ ...labForm, availablePhosphorusKgHa: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Avail. K (kg/ha)
                  </label>
                  <input
                    type="number"
                    value={labForm.availablePotassiumKgHa}
                    onChange={(e) => setLabForm({ ...labForm, availablePotassiumKgHa: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#34483A]">
                <button
                  type="button"
                  onClick={() => setShowLabModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-[#B6C5B8] hover:bg-slate-100 dark:hover:bg-slate-800 transition font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingLab}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingLab ? 'Saving...' : 'Save & Recalculate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
