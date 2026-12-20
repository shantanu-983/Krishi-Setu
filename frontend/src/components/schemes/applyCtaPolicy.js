/**
 * Deterministic 9-Scenario Apply CTA Policy (Yojana Phase 4A)
 *
 * Implements strict priority-ordered rules ensuring farmers NEVER see a misleading
 * direct "Apply" button on under-verification, expired, historical, invite-only,
 * cluster-only, portal-only, registry-only, advisory, or bank-mediated records.
 */

export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hasVerifiedDatedEvidence(scheme = {}) {
  if (scheme.evidenceLevel !== 'VERIFIED_OFFICIAL') return false;
  const pub = String(scheme.publicationDate || '').trim();
  if (!pub || pub.toUpperCase() === 'UNKNOWN') return false;
  return !Number.isNaN(Date.parse(pub)) || /^\d{4}-\d{2}-\d{2}/.test(pub);
}

export function hasConfirmedSeasonalWindow(scheme = {}) {
  if (scheme.currentWindowConfirmed === true || scheme.isCurrentWindowOpen === true) {
    return true;
  }
  if (scheme.windowStartDate && scheme.windowEndDate) {
    const now = Date.now();
    const start = Date.parse(scheme.windowStartDate);
    const end = Date.parse(scheme.windowEndDate);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      return now >= start && now <= end;
    }
  }
  return false;
}

export function normalizeCanonicalAvailability(scheme = {}) {
  if (scheme.canonicalAvailability) return scheme.canonicalAvailability;
  switch (scheme.applicationAvailability) {
    case 'OPEN':
    case 'OPEN_CONFIRMED':
      return 'OPEN_CONFIRMED';
    case 'SEASONAL_WINDOW':
    case 'STATE_NOTIFIED':
    case 'PERIODIC_OR_WINDOW_BASED':
      return 'PERIODIC_OR_WINDOW_BASED';
    case 'INVITE_ONLY':
      return 'INVITE_ONLY';
    case 'CLOSED':
    case 'NOT_OPEN':
      return 'NOT_OPEN';
    case 'NOT_APPLICABLE':
      return 'NOT_APPLICABLE';
    case 'CHECK_PORTAL':
    case 'UNKNOWN':
    default:
      return 'UNKNOWN';
  }
}

export function normalizeOperationalStatus(scheme = {}) {
  if (scheme.operationalStatus) return scheme.operationalStatus;
  switch (scheme.status) {
    case 'ACTIVE':
      return 'ACTIVE_CONFIRMED';
    case 'EXPIRED':
    case 'INACTIVE':
      return 'EXPIRED_OR_CLOSED';
    case 'UNDER_VERIFICATION':
    case 'REQUIRES_VERIFICATION':
      return 'UNDER_VERIFICATION';
    case 'UPCOMING':
    default:
      return 'UNKNOWN';
  }
}

const KNOWN_DEGRADED_DOMAINS = [
  {
    hostFragment: 'jaivikkheti.in',
    en: 'Portal notice: jaivikkheti.in failed SSL certificate verification. Use pgsindia-ncof.gov.in or Regional Council routes.',
    hi: 'पोर्टल सूचना: jaivikkheti.in पर SSL प्रमाणपत्र त्रुटि मिली। pgsindia-ncof.gov.in या क्षेत्रीय परिषद से संपर्क करें।',
    avoidDirectLink: true,
  },
  {
    hostFragment: 'enam.gov.in',
    en: 'Technical portal notice: www.enam.gov.in showed an expired TLS certificate in checks. Register directly at your nearest APMC mandi desk.',
    hi: 'तकनीकी पोर्टल सूचना: www.enam.gov.in पर SSL प्रमाणपत्र त्रुटि मिली। नजदीकी APMC मंडी डेस्क पर भी पंजीकरण करा सकते हैं।',
    avoidDirectLink: false,
  },
  {
    hostFragment: 'seednet.gov.in',
    en: 'Technical portal notice: seednet.gov.in returned HTTP 503 during checks; use KVK or State Seed Corporation offices.',
    hi: 'तकनीकी पोर्टल सूचना: seednet.gov.in परीक्षण में अनुपलब्ध (503) रहा; KVK या राज्य बीज निगम से संपर्क करें।',
    avoidDirectLink: false,
  },
  {
    hostFragment: 'agrimachinery.nic.in',
    en: 'Technical portal notice: agrimachinery.nic.in can be intermittently unreachable; check your State DBT portal too.',
    hi: 'तकनीकी पोर्टल सूचना: agrimachinery.nic.in कभी-कभी अस्थायी रूप से धीमा/अनुपलब्ध रहता है; राज्य DBT पोर्टल भी देखें।',
    avoidDirectLink: false,
  },
];

function detectTechnicalAdvisory(scheme = {}, targetUrl = '') {
  if (scheme.portalAvailabilityNote) {
    return {
      en: scheme.portalAvailabilityNote,
      hi: scheme.portalAvailabilityNoteHi || scheme.portalAvailabilityNote,
      avoidDirectLink: String(targetUrl).toLowerCase().includes('jaivikkheti.in'),
    };
  }
  const lowerUrl = String(targetUrl || scheme.officialUrl || '').toLowerCase();
  const matched = KNOWN_DEGRADED_DOMAINS.find((d) => lowerUrl.includes(d.hostFragment));
  if (matched) return matched;
  return null;
}

/**
 * Resolves the deterministic CTA & UI behavior for a scheme record.
 */
export function resolveSchemeApplyCta(scheme = {}) {
  const avail = normalizeCanonicalAvailability(scheme);
  const opStatus = normalizeOperationalStatus(scheme);
  const progType = scheme.programmeType || 'OTHER';
  const accessType = scheme.accessType || 'NOT_ESTABLISHED';
  const beneficiaryUnit = scheme.beneficiaryUnit || 'UNKNOWN';
  const altRoutes = Array.isArray(scheme.alternativeRoutes) ? scheme.alternativeRoutes : [];

  const rawAppUrl =
    !scheme.applicationUrlBroken && isSafeHttpUrl(scheme.applicationUrl)
      ? scheme.applicationUrl.trim()
      : null;
  const rawOffUrl = isSafeHttpUrl(scheme.officialUrl) ? scheme.officialUrl.trim() : null;
  const targetUrl = rawAppUrl || rawOffUrl;

  const tech = detectTechnicalAdvisory(scheme, scheme.applicationUrl || targetUrl || rawOffUrl || '');
  const safeTargetUrl =
    (tech?.avoidDirectLink || scheme.applicationUrlBroken) && rawOffUrl && rawOffUrl !== rawAppUrl
      ? rawOffUrl
      : targetUrl;

  const seasonalParts = [];
  if (Array.isArray(scheme.applicableSeasons) && scheme.applicableSeasons.length > 0) {
    seasonalParts.push(`Seasons: ${scheme.applicableSeasons.join(', ')}`);
  }
  if (scheme.applicationDeadline) {
    seasonalParts.push(scheme.applicationDeadline);
  }
  const seasonWindowTextEn =
    seasonalParts.join(' • ') ||
    'Applications open in seasonal/state-notified batches. Confirm active district dates before applying.';
  const seasonWindowTextHi =
    scheme.applicationDeadlineHi ||
    'आवेदन केवल राज्य/मौसम-अधिसूचित समय विंडो में खुलते हैं। आवेदन से पहले जिले की सक्रिय तिथि जांचें।';

  const missingAppRoute = !rawAppUrl && rawOffUrl;

  // Priority 1: Closed / Expired / Historical / Target-Cap Reached
  if (
    opStatus === 'EXPIRED_OR_CLOSED' ||
    opStatus === 'HISTORICAL' ||
    scheme.status === 'EXPIRED' ||
    scheme.status === 'INACTIVE' ||
    avail === 'NOT_OPEN'
  ) {
    const isHistorical = opStatus === 'HISTORICAL';
    return {
      mode: 'DISABLED_CLOSED',
      priority: 1,
      showPrimaryApplyCta: false,
      actionKind: 'NONE',
      actionUrl: null,
      ctaLabelEn: 'Applications Closed',
      ctaLabelHi: 'आवेदन बंद हैं',
      noticeEn: isHistorical
        ? 'Historical cutoff programme only — not open for new applications.'
        : avail === 'NOT_OPEN'
        ? 'Scheme milestone/quota reached or applications not open currently.'
        : 'This scheme is closed, expired, or superseded — do not apply.',
      noticeHi: isHistorical
        ? 'यह केवल ऐतिहासिक कट-ऑफ योजना है — नए आवेदन खुले नहीं हैं।'
        : avail === 'NOT_OPEN'
        ? 'लक्ष्य/कोटा पूरा होने या विंडो बंद होने के कारण वर्तमान में आवेदन खुले नहीं हैं।'
        : 'यह योजना बंद, समाप्त या प्रतिस्थापित हो चुकी है — आवेदन न करें।',
      badgeLabelEn: isHistorical ? 'Historical Only' : 'Closed / Not Open',
      badgeLabelHi: isHistorical ? 'ऐतिहासिक' : 'बंद / अनुपलब्ध',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: null,
      windowConditionHi: null,
    };
  }

  // Priority 2: Under Verification / Stale / Unverified Evidence
  if (
    opStatus === 'UNDER_VERIFICATION' ||
    scheme.status === 'UNDER_VERIFICATION' ||
    scheme.status === 'REQUIRES_VERIFICATION' ||
    scheme.verificationStatus === 'UNVERIFIED' ||
    scheme.verificationStatus === 'STALE' ||
    scheme.evidenceLevel === 'UNDER_VERIFICATION' ||
    scheme.freshness?.isStale === true
  ) {
    return {
      mode: 'UNDER_VERIFICATION',
      priority: 2,
      showPrimaryApplyCta: false,
      actionKind: rawOffUrl ? 'REFERENCE_ONLY' : 'NONE',
      actionUrl: rawOffUrl,
      ctaLabelEn: 'View Reference Source (Under Verification)',
      ctaLabelHi: 'संदर्भ स्रोत देखें (सत्यापन लंबित)',
      noticeEn:
        'Guidelines, renewal beyond FY 2025–26, or state portal intake is currently under verification. Confirm latest official circular before applying.',
      noticeHi:
        'योजना के नियम, नवीनीकरण या आवेदन विंडो वर्तमान में सत्यापन के अधीन हैं। आवेदन से पहले आधिकारिक परिपत्र की पुष्टि करें।',
      badgeLabelEn: 'Under Verification',
      badgeLabelHi: 'सत्यापन लंबित',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: null,
      windowConditionHi: null,
    };
  }

  // Priority 3: Invite-Only or NGO Partner Selection
  if (
    avail === 'INVITE_ONLY' ||
    accessType === 'INVITE_ONLY' ||
    accessType === 'NGO_PARTNERSHIP'
  ) {
    return {
      mode: 'INVITE_ONLY',
      priority: 3,
      showPrimaryApplyCta: false,
      actionKind: rawOffUrl ? 'REFERENCE_ONLY' : 'NONE',
      actionUrl: rawOffUrl,
      ctaLabelEn: 'View Programme Information',
      ctaLabelHi: 'कार्यक्रम विवरण देखें',
      noticeEn:
        'Implemented only in partner-selected clusters or villages by invitation — individual online applications are unavailable.',
      noticeHi:
        'यह कार्यक्रम केवल चयनित क्लस्टर/साझेदार NGO द्वारा आमंत्रण के आधार पर चलता है — व्यक्तिगत ऑनलाइन आवेदन उपलब्ध नहीं है।',
      badgeLabelEn: 'Invite / Partner Only',
      badgeLabelHi: 'केवल क्लस्टर / आमंत्रण',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: null,
      windowConditionHi: null,
    };
  }

  // Priority 4: Cluster / FPO / SHG-Gated Access
  if (
    accessType === 'FPO_OR_CLUSTER' ||
    (beneficiaryUnit === 'COLLECTIVE_FPO_SHG' &&
      accessType !== 'GOVERNMENT_IMPLEMENTED' &&
      progType !== 'INFRASTRUCTURE_PROGRAMME')
  ) {
    return {
      mode: 'CLUSTER_ONLY',
      priority: 4,
      showPrimaryApplyCta: false,
      actionKind: safeTargetUrl ? 'CLUSTER_GUIDE' : 'NONE',
      actionUrl: safeTargetUrl,
      ctaLabelEn: 'View Cluster / FPO Joining Guide',
      ctaLabelHi: 'क्लस्टर / FPO जुड़ने की प्रक्रिया देखें',
      noticeEn:
        'Individual solo applications are not accepted directly — farmers participate through an FPO, Women SHG, Cooperative, or Regional Council cluster.',
      noticeHi:
        'व्यक्तिगत एकल आवेदन स्वीकार नहीं होते — किसान FPO, महिला SHG, सहकारी समिति या क्लस्टर (क्षेत्रीय परिषद) के माध्यम से जुड़ सकते हैं।',
      badgeLabelEn: 'Cluster / FPO Access',
      badgeLabelHi: 'क्लस्टर / समूह आधारित',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextEn : null,
      windowConditionHi: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextHi : null,
    };
  }

  // Priority 5: Government Portals, Farmer Registries, Advisory Services & Gov-Implemented Infra
  if (
    progType === 'GOVERNMENT_PORTAL' ||
    progType === 'FARMER_REGISTRY' ||
    progType === 'OTHER' ||
    progType === 'INFRASTRUCTURE_PROGRAMME' ||
    accessType === 'GOVERNMENT_IMPLEMENTED' ||
    avail === 'NOT_APPLICABLE'
  ) {
    const isRegistry = progType === 'FARMER_REGISTRY';
    const isPortal = progType === 'GOVERNMENT_PORTAL';
    return {
      mode: 'PORTAL_OR_ADVISORY',
      priority: 5,
      showPrimaryApplyCta: false,
      actionKind: safeTargetUrl ? 'PORTAL_GATEWAY' : 'NONE',
      actionUrl: safeTargetUrl,
      ctaLabelEn: isRegistry
        ? 'Open Farmer Registry Portal'
        : isPortal
        ? 'Open Official Portal Gateway'
        : 'View Official Guide / Portal',
      ctaLabelHi: isRegistry
        ? 'किसान रजिस्ट्री पोर्टल खोलें'
        : isPortal
        ? 'आधिकारिक पोर्टल खोलें'
        : 'आधिकारिक जानकारी व पोर्टल देखें',
      noticeEn: isRegistry
        ? 'Digital identity / land-mapping registry (not a standalone cash subsidy scheme).'
        : isPortal
        ? 'Single-window official portal hosting multiple seasonal lotteries/services rather than a standalone direct grant.'
        : 'Government-delivered advisory, infrastructure, or extension service — no direct cash grant form.',
      noticeHi: isRegistry
        ? 'डिजिटल किसान पहचान रजिस्ट्री (यह सीधे नकद अनुदान योजना नहीं है)।'
        : isPortal
        ? 'यह कई योजनाओं/लॉटरी सेवाओं वाला एकीकृत सरकारी पोर्टल है।'
        : 'यह सरकारी सलाह, जांच या अवसंरचना सेवा है — इसमें नकद अनुदान का एकल फॉर्म नहीं होता।',
      badgeLabelEn: isRegistry ? 'Farmer Registry' : isPortal ? 'Official Portal' : 'Advisory / Service',
      badgeLabelHi: isRegistry ? 'किसान रजिस्ट्री' : isPortal ? 'सरकारी पोर्टल' : 'सलाह / सेवा',
      technicalAdvisoryEn:
        tech?.en ||
        (missingAppRoute
          ? 'Dedicated application sub-portal URL missing; verify active route via department/KVK.'
          : null),
      technicalAdvisoryHi:
        tech?.hi ||
        (missingAppRoute
          ? 'सीधे आवेदन का अलग लिंक उपलब्ध नहीं; विभाग या KVK से सक्रिय प्रक्रिया जांचें।'
          : null),
      alternativeRoutes: altRoutes,
      windowConditionEn: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextEn : null,
      windowConditionHi: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextHi : null,
    };
  }

  // Priority 6: Unknown Application Availability or Invalid URL
  if (avail === 'UNKNOWN' || !safeTargetUrl) {
    return {
      mode: 'UNKNOWN_AVAILABILITY',
      priority: 6,
      showPrimaryApplyCta: false,
      actionKind: safeTargetUrl ? 'REFERENCE_ONLY' : 'NONE',
      actionUrl: safeTargetUrl,
      ctaLabelEn: 'Verify Intake Status on Official Website',
      ctaLabelHi: 'आधिकारिक वेबसाइट पर आवेदन स्थिति जांचें',
      noticeEn:
        'Current application window availability could not be confirmed automatically. Check official portal notices.',
      noticeHi:
        'आवेदन विंडो अभी खुली है या नहीं, इसकी पुष्टि आधिकारिक वेबसाइट की सूचना से करें।',
      badgeLabelEn: 'Check Portal Window',
      badgeLabelHi: 'पोर्टल पर जांचें',
      technicalAdvisoryEn: tech?.en || (!safeTargetUrl ? 'Official portal URL missing or invalid.' : null),
      technicalAdvisoryHi:
        tech?.hi || (!safeTargetUrl ? 'आधिकारिक पोर्टल लिंक उपलब्ध या मान्य नहीं है।' : null),
      alternativeRoutes: altRoutes,
      windowConditionEn: null,
      windowConditionHi: null,
    };
  }

  // Priority 7: Bank or Institution-Mediated Application
  if (accessType === 'BANK_OR_INSTITUTION_MEDIATED') {
    return {
      mode: 'BANK_MEDIATED',
      priority: 7,
      showPrimaryApplyCta: false,
      actionKind: 'BANK_PROCESS',
      actionUrl: safeTargetUrl,
      ctaLabelEn:
        avail === 'PERIODIC_OR_WINDOW_BASED'
          ? 'Check Bank / Agency Window & Apply'
          : 'View Bank / Institution Application Process',
      ctaLabelHi:
        avail === 'PERIODIC_OR_WINDOW_BASED'
          ? 'बैंक / विभाग अवधि जांचें व प्रक्रिया देखें'
          : 'बैंक / संस्थागत आवेदन प्रक्रिया देखें',
      noticeEn:
        'Routed through an intermediary institution (lending bank branch, PACS, CSC/insurer, or state department DPR approval) rather than solo instant DBT.',
      noticeHi:
        'इस योजना में आवेदन सीधे पोर्टल से न होकर बैंक शाखा, PACS, बीमा कंपनी, या विभाग के DPR मूल्यांकन के माध्यम से होता है।',
      badgeLabelEn: 'Bank / Agency Mediated',
      badgeLabelHi: 'बैंक / संस्था माध्यम',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextEn : null,
      windowConditionHi: avail === 'PERIODIC_OR_WINDOW_BASED' ? seasonWindowTextHi : null,
    };
  }

  // Priority 8: Direct Application (Seasonal / State Window — requires dated proof + open window confirmation)
  if (
    progType === 'DIRECT_FARMER_SCHEME' &&
    accessType === 'DIRECT_APPLICATION' &&
    opStatus === 'ACTIVE_CONFIRMED' &&
    avail === 'PERIODIC_OR_WINDOW_BASED'
  ) {
    if (hasVerifiedDatedEvidence(scheme) && hasConfirmedSeasonalWindow(scheme)) {
      return {
        mode: 'DIRECT_SEASONAL',
        priority: 8,
        showPrimaryApplyCta: true,
        actionKind: 'SEASONAL_APPLY',
        actionUrl: safeTargetUrl,
        ctaLabelEn: 'Apply During Active Window',
        ctaLabelHi: 'सक्रिय अवधि में आवेदन करें',
        noticeEn: seasonWindowTextEn,
        noticeHi: seasonWindowTextHi,
        badgeLabelEn: 'Seasonal Window Open',
        badgeLabelHi: 'मौसमी विंडो खुली',
        technicalAdvisoryEn:
          tech?.en ||
          (scheme.applicationUrlBroken && rawOffUrl
            ? 'Direct application link unavailable; check the fallback official website.'
            : null),
        technicalAdvisoryHi:
          tech?.hi ||
          (scheme.applicationUrlBroken && rawOffUrl
            ? 'सीधा आवेदन लिंक अनुपलब्ध है; वैकल्पिक आधिकारिक वेबसाइट देखें।'
            : null),
        alternativeRoutes: altRoutes,
        windowConditionEn: seasonWindowTextEn,
        windowConditionHi: seasonWindowTextHi,
      };
    }

    return {
      mode: 'SEASONAL_CHECK_WINDOW',
      priority: 8,
      showPrimaryApplyCta: false,
      actionKind: safeTargetUrl ? 'PORTAL_GATEWAY' : 'NONE',
      actionUrl: safeTargetUrl,
      ctaLabelEn: 'Check Current Window on Official Portal',
      ctaLabelHi: 'आधिकारिक पोर्टल पर वर्तमान आवेदन विंडो देखें',
      noticeEn:
        'Applications open only during notified seasonal or state-level windows. Current open window dates are not confirmed by dated evidence — verify on the official portal before applying.',
      noticeHi:
        'आवेदन केवल राज्य या मौसम-वार अधिसूचित अवधि में खुलते हैं। वर्तमान विंडो की दिनांकित पुष्टि उपलब्ध नहीं है — आवेदन से पहले आधिकारिक पोर्टल पर सक्रिय तिथि अवश्य जांचें।',
      badgeLabelEn: 'Seasonal — Check Window',
      badgeLabelHi: 'मौसमी — विंडो जांचें',
      technicalAdvisoryEn:
        tech?.en ||
        (scheme.applicationUrlBroken && rawOffUrl
          ? 'Direct application link is temporarily unavailable; use the informational official portal link below.'
          : null),
      technicalAdvisoryHi:
        tech?.hi ||
        (scheme.applicationUrlBroken && rawOffUrl
          ? 'सीधा आवेदन लिंक अस्थायी रूप से अनुपलब्ध है; नीचे दिए आधिकारिक सूचना पोर्टल का उपयोग करें।'
          : null),
      alternativeRoutes: altRoutes,
      windowConditionEn: seasonWindowTextEn,
      windowConditionHi: seasonWindowTextHi,
    };
  }

  // Priority 9: Confirmed Active & Open Direct Application
  if (
    progType === 'DIRECT_FARMER_SCHEME' &&
    accessType === 'DIRECT_APPLICATION' &&
    opStatus === 'ACTIVE_CONFIRMED' &&
    avail === 'OPEN_CONFIRMED'
  ) {
    return {
      mode: 'DIRECT_OPEN',
      priority: 9,
      showPrimaryApplyCta: true,
      actionKind: 'PRIMARY_APPLY',
      actionUrl: safeTargetUrl,
      ctaLabelEn: 'Apply on Official Website',
      ctaLabelHi: 'आधिकारिक वेबसाइट पर आवेदन करें',
      noticeEn: 'Verified open official direct-application route.',
      noticeHi: 'सत्यापित और वर्तमान में खुला सीधा आधिकारिक आवेदन लिंक।',
      badgeLabelEn: 'Direct Apply Open',
      badgeLabelHi: 'सीधा आवेदन खुला',
      technicalAdvisoryEn: tech?.en || null,
      technicalAdvisoryHi: tech?.hi || null,
      alternativeRoutes: altRoutes,
      windowConditionEn: null,
      windowConditionHi: null,
    };
  }

  // Safe Conservative Fallback
  return {
    mode: 'UNKNOWN_AVAILABILITY',
    priority: 6,
    showPrimaryApplyCta: false,
    actionKind: safeTargetUrl ? 'REFERENCE_ONLY' : 'NONE',
    actionUrl: safeTargetUrl,
    ctaLabelEn: 'Verify Official Route',
    ctaLabelHi: 'आधिकारिक प्रक्रिया जांचें',
    noticeEn: 'Confirm eligibility and application route on the official portal before applying.',
    noticeHi: 'आवेदन से पहले आधिकारिक पोर्टल पर पात्रता व प्रक्रिया की पुष्टि करें।',
    badgeLabelEn: 'Check Portal',
    badgeLabelHi: 'पोर्टल जांचें',
    technicalAdvisoryEn: tech?.en || null,
    technicalAdvisoryHi: tech?.hi || null,
    alternativeRoutes: altRoutes,
    windowConditionEn: null,
    windowConditionHi: null,
  };
}
