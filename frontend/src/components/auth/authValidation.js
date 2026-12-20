/**
 * Krishi Setu — Bilingual Authentication & Schedule Validation Helpers
 * Pure functions tested with node --test.
 */

export const INDIAN_STATES_36 = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const INDIAN_PHONE_RX = /^[6-9]\d{9}$/;

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits.slice(0, 10);
}

export function validateLoginForm({ phone, password }, isHindi = false) {
  const cleanPhone = String(phone || '').trim();
  if (!INDIAN_PHONE_RX.test(cleanPhone)) {
    return {
      valid: false,
      error: isHindi
        ? 'कृपया 6-9 से शुरू होने वाला मान्य 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।'
        : 'Please enter a valid 10-digit Indian mobile number starting with 6–9.',
    };
  }
  if (!password || String(password).length === 0) {
    return {
      valid: false,
      error: isHindi ? 'कृपया अपना पासवर्ड दर्ज करें।' : 'Please enter your password.',
    };
  }
  return { valid: true, phone: cleanPhone };
}

export function validateRegistrationForm(
  { name, phone, password, confirmPassword, state, district, villageName },
  isHindi = false
) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) {
    return {
      valid: false,
      error: isHindi
        ? 'कृपया कम से कम 2 अक्षरों का पूरा नाम दर्ज करें।'
        : 'Please enter your full name (at least 2 characters).',
    };
  }

  const cleanPhone = String(phone || '').trim();
  if (!INDIAN_PHONE_RX.test(cleanPhone)) {
    return {
      valid: false,
      error: isHindi
        ? 'कृपया 6-9 से शुरू होने वाला मान्य 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।'
        : 'Please enter a valid 10-digit Indian mobile number starting with 6–9.',
    };
  }

  if (!password || String(password).length < 6) {
    return {
      valid: false,
      error: isHindi
        ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
        : 'Password must be at least 6 characters long.',
    };
  }

  if (password !== confirmPassword) {
    return {
      valid: false,
      error: isHindi
        ? 'पासवर्ड और पासवर्ड की पुष्टि मेल नहीं खाती।'
        : 'Password and Confirm Password do not match.',
    };
  }

  const cleanState = String(state || '').trim();
  if (!cleanState) {
    return {
      valid: false,
      error: isHindi
        ? 'कृपया अपना राज्य या केंद्र शासित प्रदेश चुनें।'
        : 'Please select your State or Union Territory.',
    };
  }

  const cleanDistrict = String(district || '').trim();
  if (!cleanDistrict) {
    return {
      valid: false,
      error: isHindi ? 'कृपया अपना ज़िला चुनें या दर्ज करें।' : 'Please select or enter your District.',
    };
  }

  return {
    valid: true,
    payload: {
      name: cleanName,
      phone: cleanPhone,
      password,
      state: cleanState,
      district: cleanDistrict,
      ...(String(villageName || '').trim() ? { villageName: String(villageName).trim() } : {}),
    },
  };
}
