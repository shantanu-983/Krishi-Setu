const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function getCurrentIstDate(now = new Date()) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIst(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getTomorrowIstDate(now = new Date()) {
  return addDaysIst(getCurrentIstDate(now), 1);
}

export function getMaxAdvanceIstDate(days = 90, now = new Date()) {
  return addDaysIst(getCurrentIstDate(now), days);
}

export function formatHourIst(hour) {
  const h = Number(hour) || 0;
  return `${String(h).padStart(2, '0')}:00`;
}

export function formatHourWindowIst(startHour, endHour) {
  return `${formatHourIst(startHour)} – ${formatHourIst(endHour)} IST`;
}

export function formatIstTimestamp(isoString, isHindi = false) {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '—';
  try {
    return dt.toLocaleString(isHindi ? 'hi-IN' : 'en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export const formatDateTimeIst = formatIstTimestamp;

export function formatInr(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function isValidIndianPin(pin) {
  return /^[1-9]\d{5}$/.test(String(pin || '').trim());
}

export function resolveYantraImageUrl(relativeOrAbsoluteUrl, apiBaseUrl = '') {
  if (!relativeOrAbsoluteUrl) return null;
  if (/^https?:\/\//i.test(relativeOrAbsoluteUrl)) return relativeOrAbsoluteUrl;
  const origin = String(apiBaseUrl || '').replace(/\/api\/v1\/?$/, '');
  return `${origin}${relativeOrAbsoluteUrl.startsWith('/') ? '' : '/'}${relativeOrAbsoluteUrl}`;
}

export function getPricingUnitMeta(unit, isHindi = false) {
  const map = {
    HOUR: {
      unitLabel: isHindi ? 'प्रति घंटा' : 'per Hour',
      quantityLabel: isHindi ? 'किराया अवधि (घंटे)' : 'Duration (Hours)',
      shortUnit: isHindi ? 'घंटा' : 'hr',
    },
    DAY: {
      unitLabel: isHindi ? 'प्रति दिन (पूरा दिन)' : 'per Day (Full Day)',
      quantityLabel: isHindi ? 'दिनों की संख्या' : 'Days',
      shortUnit: isHindi ? 'दिन' : 'day',
    },
    ACRE: {
      unitLabel: isHindi ? 'प्रति एकड़' : 'per Acre',
      quantityLabel: isHindi ? 'खेत का क्षेत्रफल (एकड़)' : 'Farm Area (Acres)',
      shortUnit: isHindi ? 'एकड़' : 'acre',
    },
  };
  return (
    map[unit] || {
      unitLabel: unit,
      quantityLabel: isHindi ? 'मात्रा' : 'Units',
      shortUnit: unit,
    }
  );
}

export function getLocationTrustMeta(listing, isHindi = false) {
  const verified = Boolean(listing?.coordinatesVerified ?? listing?.serviceLocation?.coordinatesVerified);
  if (verified) {
    return {
      isGpsVerified: true,
      label: isHindi ? 'GPS सत्यापित स्थान' : 'GPS Verified',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
    };
  }
  return {
    isGpsVerified: false,
    label: isHindi ? 'केवल क्षेत्र आधारित (PIN/जिला)' : 'Administrative Area Only',
    badgeClass:
      'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
  };
}

export function getBookingStatusMeta(status, isHindi = false) {
  const map = {
    PENDING: {
      label: isHindi ? 'प्रतीक्षारत (प्रदाता स्वीकृति)' : 'Pending Confirmation',
      badgeClass:
        'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
      icon: 'ri-time-line',
    },
    ACCEPTED: {
      label: isHindi ? 'स्वीकृत (ऑपरेटर नियुक्त)' : 'Accepted (Operator Assigned)',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
      icon: 'ri-checkbox-circle-line',
    },
    IN_PROGRESS: {
      label: isHindi ? 'कार्य प्रगति पर' : 'In Progress',
      badgeClass:
        'bg-[#e7f3fe] text-[#0D5C8A] border-[#c4e1fc] dark:bg-[#152626] dark:text-[#6EC1F7] dark:border-[#244252]',
      icon: 'ri-loader-2-line',
    },
    COMPLETED: {
      label: isHindi ? 'सेवा पूर्ण' : 'Completed',
      badgeClass:
        'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      icon: 'ri-check-double-line',
    },
    REJECTED: {
      label: isHindi ? 'अस्वीकृत' : 'Rejected',
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      icon: 'ri-close-circle-line',
    },
    CANCELLED: {
      label: isHindi ? 'रद्द की गई' : 'Cancelled',
      badgeClass:
        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      icon: 'ri-forbid-2-line',
    },
    EXPIRED: {
      label: isHindi ? 'समय समाप्त (होल्ड खत्म)' : 'Expired',
      badgeClass:
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      icon: 'ri-hourglass-2-line',
    },
  };
  return (
    map[status] || {
      label: status,
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: 'ri-information-line',
    }
  );
}

/**
 * Determines whether the farmer owner can self-cancel a booking right now, matching backend IST rules:
 *  - PENDING: allowed anytime before expiration
 *  - ACCEPTED: allowed strictly before scheduled IST start hour
 *  - IN_PROGRESS / COMPLETED / REJECTED / CANCELLED / EXPIRED: blocked
 */
export function canFarmerCancelBooking(booking, now = new Date()) {
  if (!booking) return { allowed: false, reason: 'unavailable' };
  if (booking.status === 'PENDING') {
    return { allowed: true, reason: null };
  }
  if (booking.status === 'ACCEPTED') {
    const padHour = String(booking.startHour ?? 0).padStart(2, '0');
    const startUtcMs = Date.parse(`${booking.serviceDate}T${padHour}:00:00.000+05:30`);
    if (Number.isFinite(startUtcMs) && now.getTime() < startUtcMs) {
      return { allowed: true, reason: null };
    }
    return { allowed: false, reason: 'window_closed' };
  }
  return { allowed: false, reason: 'terminal_or_active' };
}

export function getUnavailableSlotLabel(reason, isHindi = false) {
  const map = {
    MACHINE_RESERVED: isHindi ? 'मशीन पहले से बुक है' : 'Machine Reserved',
    NO_ELIGIBLE_OPERATOR: isHindi ? 'कोई उपयुक्त ऑपरेटर उपलब्ध नहीं' : 'No Eligible Operator',
    OPERATOR_UNAVAILABLE_OR_ON_LEAVE: isHindi
      ? 'ऑपरेटर अवकाश पर / निष्क्रिय'
      : 'Operator Unavailable / On Leave',
    OPERATOR_BLOCKED_ON_DATE: isHindi
      ? 'इस तिथि पर ऑपरेटर उपलब्ध नहीं'
      : 'Operator Blocked on Date',
    OPERATOR_BUSY: isHindi ? 'ऑपरेटर अन्य बुकिंग में व्यस्त' : 'Operator Busy on Another Booking',
  };
  return map[reason] || (isHindi ? 'उपलब्ध नहीं' : 'Unavailable');
}

export const YANTRA_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const YANTRA_KYC_MIMES = ['image/jpeg', 'image/png', 'application/pdf'];
export const YANTRA_LISTING_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

export function isValidIndianPhone(phone) {
  return /^[6-9]\d{9}$/.test(String(phone || '').trim());
}

export function getProviderVerificationMeta(status, isHindi = false) {
  const map = {
    PENDING: {
      label: isHindi ? 'सत्यापन प्रतीक्षारत' : 'Pending Verification',
      badgeClass:
        'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
      icon: 'ri-time-line',
    },
    VERIFIED: {
      label: isHindi ? 'सत्यापित प्रदाता' : 'Verified Provider',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
      icon: 'ri-verified-badge-fill',
    },
    REJECTED: {
      label: isHindi ? 'अस्वीकृत — सुधार आवश्यक' : 'Rejected — Action Needed',
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      icon: 'ri-close-circle-line',
    },
    SUSPENDED: {
      label: isHindi ? 'खाता निलंबित' : 'Account Suspended',
      badgeClass:
        'bg-slate-200 text-slate-900 border-slate-400 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
      icon: 'ri-error-warning-fill',
    },
  };
  return (
    map[status] || {
      label: status || (isHindi ? 'अज्ञात' : 'Unknown'),
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: 'ri-information-line',
    }
  );
}

export function getListingApprovalMeta(status, isHindi = false) {
  const map = {
    PENDING_APPROVAL: {
      label: isHindi ? 'प्रशासकीय स्वीकृति प्रतीक्षारत' : 'Pending Admin Approval',
      badgeClass:
        'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
    },
    APPROVED: {
      label: isHindi ? 'स्वीकृत' : 'Approved',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
    },
    REJECTED: {
      label: isHindi ? 'अस्वीकृत' : 'Rejected',
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    },
    SUSPENDED: {
      label: isHindi ? 'निलंबित' : 'Suspended',
      badgeClass:
        'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    },
  };
  return (
    map[status] || {
      label: status,
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function getOperatorStatusMeta(status, isHindi = false) {
  const map = {
    ACTIVE: {
      label: isHindi ? 'सक्रिय' : 'Active',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
    },
    ON_LEAVE: {
      label: isHindi ? 'अवकाश पर' : 'On Leave',
      badgeClass:
        'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
    },
    INACTIVE: {
      label: isHindi ? 'निष्क्रिय' : 'Inactive',
      badgeClass:
        'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    },
  };
  return (
    map[status] || {
      label: status,
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function getKycDocTypeLabel(docType, isHindi = false) {
  const map = {
    IDENTITY_ID: isHindi ? 'पहचान पत्र (आधार/पैन/वोटर)' : 'Identity ID',
    MACHINERY_RC: isHindi ? 'मशीन / ट्रैक्टर RC' : 'Machinery RC',
    CHC_REGISTRATION: isHindi ? 'कस्टम हायरिंग केंद्र पंजीकरण' : 'CHC / Business Registration',
    ADDRESS_PROOF: isHindi ? 'पता प्रमाण पत्र' : 'Address Proof',
    OTHER: isHindi ? 'अन्य सहायक दस्तावेज़' : 'Other Supporting Document',
  };
  return map[docType] || docType;
}

export function getKycReadinessSummary(providerType, docs = [], isHindi = false) {
  const types = new Set((Array.isArray(docs) ? docs : []).map((d) => d.docType));
  const missing = [];
  if (!types.has('IDENTITY_ID')) {
    missing.push(getKycDocTypeLabel('IDENTITY_ID', isHindi));
  }
  if (providerType === 'RENTAL_BUSINESS' && !types.has('CHC_REGISTRATION')) {
    missing.push(getKycDocTypeLabel('CHC_REGISTRATION', isHindi));
  }
  return {
    ready: missing.length === 0,
    missingLabels: missing,
  };
}

export function evaluateOperatorEligibilityForBooking(
  operator,
  serviceDate,
  listingCatalogueItemId,
  isHindi = false
) {
  if (!operator) {
    return { eligible: false, reason: isHindi ? 'अमान्य ऑपरेटर' : 'Invalid operator' };
  }
  if (operator.status !== 'ACTIVE') {
    return {
      eligible: false,
      reason: isHindi
        ? `ऑपरेटर स्थिति: ${getOperatorStatusMeta(operator.status, true).label}`
        : `Operator status is ${operator.status}`,
    };
  }
  const skills = Array.isArray(operator.skilledCatalogueIds) ? operator.skilledCatalogueIds : [];
  const targetCatId = String(listingCatalogueItemId?._id || listingCatalogueItemId || '');
  const hasSkill = targetCatId
    ? skills.some((s) => String(s?._id || s) === targetCatId)
    : false;
  if (!hasSkill) {
    return {
      eligible: false,
      reason: isHindi
        ? 'इस मशीन प्रकार का कौशल दर्ज नहीं है'
        : 'Missing skill for this machine type',
    };
  }
  const blocked = Array.isArray(operator.blockedDates) ? operator.blockedDates : [];
  if (serviceDate && blocked.some((b) => b.date === serviceDate)) {
    return {
      eligible: false,
      reason: isHindi
        ? `${serviceDate} को अवकाश/ब्लॉक दर्ज है`
        : `Blocked / on leave on ${serviceDate}`,
    };
  }
  return { eligible: true, reason: null };
}

export function validateUploadFile(file, allowedMimes, maxBytes = YANTRA_MAX_UPLOAD_BYTES, isHindi = false) {
  if (!file) {
    return { valid: false, error: isHindi ? 'कृपया कोई फ़ाइल चुनें।' : 'Please select a file.' };
  }
  if (!allowedMimes.includes(file.type)) {
    return {
      valid: false,
      error: isHindi
        ? `अमान्य फ़ाइल प्रकार (${file.type || 'अज्ञात'})।`
        : `Unsupported file type (${file.type || 'unknown'}).`,
    };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: isHindi
        ? 'फ़ाइल का आकार 2 MB से अधिक नहीं होना चाहिए।'
        : 'File size must not exceed 2 MB.',
    };
  }
  return { valid: true, error: '' };
}

export function getReviewModerationMeta(status, isHindi = false) {
  const map = {
    VISIBLE: {
      label: isHindi ? 'सार्वजनिक (दृश्य)' : 'Visible',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
    },
    HIDDEN_BY_ADMIN: {
      label: isHindi ? 'प्रशासक द्वारा छुपाया गया' : 'Hidden by Admin',
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    },
  };
  return (
    map[status] || {
      label: status || (isHindi ? 'अज्ञात' : 'Unknown'),
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function getComplaintStatusMeta(status, isHindi = false) {
  const map = {
    OPEN: {
      label: isHindi ? 'खुली शिकायत' : 'Open',
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    },
    UNDER_REVIEW: {
      label: isHindi ? 'जाँच के अधीन' : 'Under Review',
      badgeClass:
        'bg-[#fdf3db] text-[#8a5500] border-[#f4dfaa] dark:bg-[#2A2416] dark:text-[#F0B429] dark:border-[#4b3e1d]',
    },
    RESOLVED: {
      label: isHindi ? 'सुलझाई गई' : 'Resolved',
      badgeClass:
        'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]',
    },
  };
  return (
    map[status] || {
      label: status || (isHindi ? 'अज्ञात' : 'Unknown'),
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function getComplaintCategoryLabel(category, isHindi = false) {
  const map = {
    MACHINE_CONDITION: isHindi ? 'मशीन की स्थिति' : 'Machine Condition',
    OPERATOR_NO_SHOW: isHindi ? 'ऑपरेटर अनुपस्थित' : 'Operator No-Show',
    OVERCHARGING: isHindi ? 'अधिक शुल्क मांगना' : 'Overcharging',
    SERVICE_DELAY: isHindi ? 'सेवा में देरी' : 'Service Delay',
    MISCONDUCT: isHindi ? 'दुर्व्यवहार' : 'Misconduct',
    OTHER: isHindi ? 'अन्य' : 'Other',
  };
  return map[category] || category || (isHindi ? 'अन्य' : 'Other');
}

export function getAuditActionMeta(actionType, isHindi = false) {
  const map = {
    PROVIDER_VERIFY: isHindi ? 'प्रदाता सत्यापित' : 'Provider Verified',
    PROVIDER_REJECT: isHindi ? 'प्रदाता अस्वीकृत' : 'Provider Rejected',
    PROVIDER_SUSPEND: isHindi ? 'प्रदाता निलंबित' : 'Provider Suspended',
    PROVIDER_REGISTER: isHindi ? 'प्रदाता पंजीकरण' : 'Provider Registered',
    PROVIDER_UPDATE: isHindi ? 'प्रदाता प्रोफ़ाइल अपडेट' : 'Provider Updated',
    PROVIDER_RESUBMIT: isHindi ? 'प्रदाता पुनः आवेदन' : 'Provider Resubmitted',
    LISTING_APPROVE: isHindi ? 'मशीन सूची स्वीकृत' : 'Listing Approved',
    LISTING_REJECT: isHindi ? 'मशीन सूची अस्वीकृत' : 'Listing Rejected',
    LISTING_SUSPEND: isHindi ? 'मशीन सूची निलंबित' : 'Listing Suspended',
    LISTING_CREATE: isHindi ? 'मशीन सूची निर्मित' : 'Listing Created',
    LISTING_IMAGE_DELETE: isHindi ? 'सूची छवि हटाई गई' : 'Listing Image Deleted',
    LISTING_RESUBMIT: isHindi ? 'सूची पुनः प्रस्तुत' : 'Listing Resubmitted',
    CATALOGUE_CREATE: isHindi ? 'कैटलॉग यंत्र जोड़ा गया' : 'Catalogue Created',
    CATALOGUE_UPDATE: isHindi ? 'कैटलॉग / श्रेणी अपडेट' : 'Catalogue / Category Updated',
    CATALOGUE_STATUS: isHindi ? 'श्रेणी / कैटलॉग स्थिति बदली' : 'Catalogue Status Changed',
    BOOKING_TRANSITION: isHindi ? 'बुकिंग स्थिति परिवर्तन' : 'Booking Transition',
    REVIEW_MODERATE: isHindi ? 'समीक्षा मॉडरेशन' : 'Review Moderated',
    COMPLAINT_UPDATE: isHindi ? 'शिकायत अद्यतन' : 'Complaint Updated',
    KYC_UPLOAD: isHindi ? 'KYC अपलोड' : 'KYC Uploaded',
    KYC_ACCESS: isHindi ? 'KYC निजी अवलोकन' : 'KYC Accessed',
    KYC_DELETE: isHindi ? 'KYC हटाया गया' : 'KYC Deleted',
    OPERATOR_CREATE: isHindi ? 'ऑपरेटर जोड़ा गया' : 'Operator Created',
    OPERATOR_UPDATE: isHindi ? 'ऑपरेटर अपडेट' : 'Operator Updated',
    OPERATOR_STATUS: isHindi ? 'ऑपरेटर स्थिति बदली' : 'Operator Status Changed',
  };
  return map[actionType] || actionType || '-';
}

export const YANTRA_COMPLAINT_CATEGORIES = [
  'MACHINE_CONDITION',
  'OPERATOR_NO_SHOW',
  'OVERCHARGING',
  'SERVICE_DELAY',
  'MISCONDUCT',
  'OTHER',
];

export function canFarmerReviewBooking(booking) {
  return Boolean(booking && booking.status === 'COMPLETED' && !booking.myReview);
}

export function canFarmerFileComplaint(booking) {
  return Boolean(
    booking && ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(booking.status)
  );
}

/**
 * Mirrors backend `assertProviderCanFulfillPreSuspensionBooking()` eligibility strictly:
 * - VERIFIED providers may start ACCEPTED and complete ACCEPTED/IN_PROGRESS bookings.
 * - SUSPENDED providers may ONLY start/complete bookings that were BOTH created AND accepted
 *   at or before `provider.suspendedAt` (fails closed when cutoff/history timestamps are missing).
 * - PENDING / REJECTED providers are blocked. Backend authorization remains authoritative.
 */
export function canProviderFulfillBooking(provider, booking, action = 'start') {
  if (!provider || !booking) return false;

  const validStates = action === 'complete' ? ['ACCEPTED', 'IN_PROGRESS'] : ['ACCEPTED'];
  if (!validStates.includes(booking.status)) {
    return false;
  }

  if (provider.verificationStatus === 'VERIFIED') {
    return true;
  }

  if (provider.verificationStatus !== 'SUSPENDED') {
    return false;
  }

  const cutoffMs = provider.suspendedAt ? new Date(provider.suspendedAt).getTime() : NaN;
  const createdMs = booking.createdAt ? new Date(booking.createdAt).getTime() : NaN;
  const history = Array.isArray(booking.statusHistory) ? booking.statusHistory : [];
  const acceptedEntry = history.find((h) => h && h.toStatus === 'ACCEPTED');
  const acceptedMs = acceptedEntry?.timestamp ? new Date(acceptedEntry.timestamp).getTime() : NaN;

  if (!Number.isFinite(cutoffMs) || !Number.isFinite(createdMs) || !Number.isFinite(acceptedMs)) {
    return false;
  }

  return createdMs <= cutoffMs && acceptedMs <= cutoffMs;
}
