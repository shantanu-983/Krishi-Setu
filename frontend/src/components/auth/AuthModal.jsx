import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../api/client';
import {
  INDIAN_STATES_36,
  normalizeIndianPhone,
  validateLoginForm,
  validateRegistrationForm,
} from './authValidation';

export default function AuthModal({ isOpen, onClose, initialTab = 'login' }) {
  const { login, register, sessionNotice, clearSessionNotice } = useAuth();
  const { language } = useLanguage();
  const isHindi = language === 'hi';

  const [tab, setTab] = useState(initialTab); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Login form state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regState, setRegState] = useState('');
  const [regDistrict, setRegDistrict] = useState('');
  const [regCustomDistrict, setRegCustomDistrict] = useState('');
  const [regVillage, setRegVillage] = useState('');

  // Dynamic States & Districts from LGD location API
  const [statesList, setStatesList] = useState(INDIAN_STATES_36);
  const [districtsList, setDistrictsList] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    api.getStates().then((res) => {
      if (active && res.ok && Array.isArray(res.data?.states) && res.data.states.length > 0) {
        setStatesList(res.data.states.map((s) => s.name));
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !regState) {
      return undefined;
    }
    let active = true;
    async function loadDistricts() {
      setLoadingDistricts(true);
      try {
        const res = await api.getDistricts(regState);
        if (!active) return;
        if (res.ok && Array.isArray(res.data?.districts)) {
          setDistrictsList(res.data.districts.map((d) => d.name));
        } else {
          setDistrictsList([]);
        }
      } catch {
        if (active) setDistrictsList([]);
      } finally {
        if (active) setLoadingDistricts(false);
      }
    }
    loadDistricts();
    return () => {
      active = false;
    };
  }, [isOpen, regState]);

  if (!isOpen) return null;

  function switchTab(nextTab) {
    setTab(nextTab);
    setError('');
    if (nextTab === 'register') setSuccessMessage('');
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    if (clearSessionNotice) clearSessionNotice();

    const check = validateLoginForm({ phone: loginPhone, password: loginPassword }, isHindi);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    const res = await login(check.phone, loginPassword);
    setLoading(false);

    if (res.success) {
      setLoginPassword('');
      onClose();
    } else {
      setError(
        res.error ||
          (isHindi
            ? 'लॉगिन विफल रहा। कृपया मोबाइल नंबर और पासवर्ड जांचें।'
            : 'Login failed. Please check your mobile number and password.')
      );
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const effectiveDistrict =
      regDistrict === '__OTHER__' ? regCustomDistrict : regDistrict || regCustomDistrict;

    const check = validateRegistrationForm(
      {
        name: regName,
        phone: regPhone,
        password: regPassword,
        confirmPassword: regConfirmPassword,
        state: regState,
        district: effectiveDistrict,
        villageName: regVillage,
      },
      isHindi
    );

    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    const res = await register(check.payload, { autoLogin: false });
    setLoading(false);

    if (res.success) {
      // Account persisted in MongoDB; switch to Sign In tab with mobile prefilled
      setLoginPhone(check.payload.phone);
      setLoginPassword('');
      setRegPassword('');
      setRegConfirmPassword('');
      setTab('login');
      setSuccessMessage(
        isHindi
          ? `खाता सफलतापूर्वक बन गया (${res.user?.name || check.payload.name})! अब अपने मोबाइल नंबर और पासवर्ड से लॉगिन करें।`
          : `Account created successfully (${res.user?.name || check.payload.name})! Please sign in with your mobile number and password.`
      );
    } else {
      setError(
        res.error ||
          (isHindi ? 'पंजीकरण विफल रहा। कृपया पुनः प्रयास करें।' : 'Registration failed. Please try again.')
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="krishi-auth-modal-title"
    >
      <div className="bg-white dark:bg-[#1E3025] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-[#34483A] relative my-8">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={isHindi ? 'बंद करें' : 'Close'}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <i className="ri-close-line text-xl"></i>
        </button>

        {/* Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-2xl mb-3 shadow-xs">
            <i className="ri-user-smile-line"></i>
          </div>
          <h3
            id="krishi-auth-modal-title"
            className="text-xl font-extrabold text-slate-900 dark:text-[#F3F7F1]"
          >
            {tab === 'login'
              ? isHindi
                ? 'किसान साइन इन'
                : 'Farmer Sign In'
              : isHindi
              ? 'नया किसान पंजीकरण'
              : 'Create Farmer Account'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#B6C5B8] mt-1">
            {isHindi
              ? 'अपनी खेती कार्यतालिका, बुकिंग और प्रोफ़ाइल को सुरक्षित रूप से सहेजें।'
              : 'Access your farming schedule, machinery bookings, and personalized advisories.'}
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex bg-slate-100 dark:bg-[#17251D] p-1 rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => switchTab('login')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              tab === 'login'
                ? 'bg-white dark:bg-[#1E3025] text-slate-900 dark:text-[#F3F7F1] shadow-xs'
                : 'text-slate-500 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isHindi ? 'साइन इन' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => switchTab('register')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              tab === 'register'
                ? 'bg-white dark:bg-[#1E3025] text-slate-900 dark:text-[#F3F7F1] shadow-xs'
                : 'text-slate-500 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isHindi ? 'पंजीकरण (नया खाता)' : 'Register (New Farmer)'}
          </button>
        </div>

        {/* Session Expired Banner */}
        {sessionNotice === 'expired' && !error && !successMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
            <i className="ri-time-line text-base shrink-0"></i>
            <span>
              {isHindi
                ? 'आपका सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।'
                : 'Your session expired. Please sign in again.'}
            </span>
          </div>
        )}

        {/* Success Feedback */}
        {successMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2">
            <i className="ri-checkbox-circle-line text-base text-emerald-600 shrink-0 mt-0.5"></i>
            <span>{successMessage}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
            <i className="ri-error-warning-line text-base text-rose-600 shrink-0 mt-0.5"></i>
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        {tab === 'login' && (
          <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="auth-login-phone"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
              >
                {isHindi ? 'मोबाइल नंबर' : 'Mobile Number'}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-mono">+91</span>
                <input
                  id="auth-login-phone"
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(normalizeIndianPhone(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-12 pr-4 py-2.5 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-login-password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
              >
                {isHindi ? 'पासवर्ड' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="auth-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  placeholder={isHindi ? 'अपना पासवर्ड दर्ज करें' : 'Enter your password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-4 pr-11 py-2.5 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <i className={showLoginPassword ? 'ri-eye-off-line' : 'ri-eye-line'}></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#075B35] hover:bg-[#054528] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition disabled:opacity-50 mt-2 shadow-sm cursor-pointer"
            >
              {loading
                ? isHindi
                  ? 'सत्यापन हो रहा है...'
                  : 'Signing in...'
                : isHindi
                ? 'साइन इन करें'
                : 'Sign In'}
            </button>
          </form>
        )}

        {/* Register Form */}
        {tab === 'register' && (
          <form
            onSubmit={handleRegisterSubmit}
            noValidate
            className="space-y-3.5 max-h-[62vh] overflow-y-auto pr-1"
          >
            <div>
              <label
                htmlFor="auth-reg-name"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
              >
                {isHindi ? 'पूरा नाम *' : 'Full Name *'}
              </label>
              <input
                id="auth-reg-name"
                type="text"
                required
                placeholder={isHindi ? 'रमेश पटेल' : 'Ramesh Patel'}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-reg-phone"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
              >
                {isHindi ? 'मोबाइल नंबर (10 अंक) *' : 'Mobile Number (10 digits) *'}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-mono">+91</span>
                <input
                  id="auth-reg-phone"
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={regPhone}
                  onChange={(e) => setRegPhone(normalizeIndianPhone(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-12 pr-4 py-2 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="auth-reg-password"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isHindi ? 'पासवर्ड *' : 'Password *'}
                </label>
                <div className="relative">
                  <input
                    id="auth-reg-password"
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-3.5 pr-9 py-2 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((s) => !s)}
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <i className={showRegPassword ? 'ri-eye-off-line' : 'ri-eye-line'}></i>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-reg-confirm"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isHindi ? 'पासवर्ड पुष्टि *' : 'Confirm Password *'}
                </label>
                <div className="relative">
                  <input
                    id="auth-reg-confirm"
                    type={showRegConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl pl-3.5 pr-9 py-2 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirm((s) => !s)}
                    aria-label={showRegConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <i className={showRegConfirm ? 'ri-eye-off-line' : 'ri-eye-line'}></i>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="auth-reg-state"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isHindi ? 'राज्य / केंद्र शासित प्रदेश *' : 'State / UT *'}
                </label>
                <select
                  id="auth-reg-state"
                  value={regState}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setRegState(nextState);
                    setRegDistrict('');
                    setRegCustomDistrict('');
                    if (!nextState) setDistrictsList([]);
                  }}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">{isHindi ? '-- राज्य चुनें --' : '-- Select State --'}</option>
                  {statesList.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="auth-reg-district"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isHindi ? 'ज़िला *' : 'District *'}
                </label>
                {districtsList.length > 0 ? (
                  <select
                    id="auth-reg-district"
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    disabled={loadingDistricts}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="">
                      {loadingDistricts
                        ? isHindi
                          ? 'ज़िले लोड हो रहे हैं...'
                          : 'Loading districts...'
                        : isHindi
                        ? '-- ज़िला चुनें --'
                        : '-- Select District --'}
                    </option>
                    {districtsList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value="__OTHER__">
                      {isHindi ? 'अन्य ज़िला दर्ज करें...' : 'Other (type district)...'}
                    </option>
                  </select>
                ) : (
                  <input
                    id="auth-reg-district"
                    type="text"
                    placeholder={
                      !regState
                        ? isHindi
                          ? 'पहले राज्य चुनें'
                          : 'Select state first'
                        : isHindi
                        ? 'अपना ज़िला लिखें'
                        : 'Enter District'
                    }
                    disabled={!regState}
                    value={regCustomDistrict}
                    onChange={(e) => setRegCustomDistrict(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:opacity-60"
                  />
                )}
              </div>
            </div>

            {regDistrict === '__OTHER__' && (
              <div>
                <label
                  htmlFor="auth-reg-custom-district"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isHindi ? 'ज़िले का नाम दर्ज करें *' : 'Enter District Name *'}
                </label>
                <input
                  id="auth-reg-custom-district"
                  type="text"
                  placeholder={isHindi ? 'उदा. सीतापुर' : 'e.g. Sitapur'}
                  value={regCustomDistrict}
                  onChange={(e) => setRegCustomDistrict(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-xs text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-reg-village"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1"
              >
                {isHindi ? 'गाँव (वैकल्पिक)' : 'Village (Optional)'}
              </label>
              <input
                id="auth-reg-village"
                type="text"
                placeholder={isHindi ? 'उदा. सांवेर' : 'e.g. Sanwer'}
                value={regVillage}
                onChange={(e) => setRegVillage(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-xs text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#075B35] hover:bg-[#054528] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition disabled:opacity-50 mt-2 shadow-sm cursor-pointer"
            >
              {loading
                ? isHindi
                  ? 'खाता बन रहा है...'
                  : 'Creating Account...'
                : isHindi
                ? 'किसान खाता बनाएं'
                : 'Create Farmer Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
