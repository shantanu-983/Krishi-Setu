/**
 * Smart Mandi Decision Engine — Frontend Pure Helpers
 *
 * Keeps cascading location resets, dynamic commodity filtering, and safe
 * merging of decision-engine & latest-price rows deterministic and testable.
 */

export const INITIAL_LOCATION_STATE = {
  state: '',
  district: '',
  subDistrict: '',
  villageName: '',
  gpsOrigin: null,
};

/**
 * Applies cascading reset rules when the parent State or District changes.
 */
export function applyLocationCascade(prev, field, value) {
  if (field === 'state') {
    return {
      ...prev,
      state: value,
      district: '',
      subDistrict: '',
      gpsOrigin: null,
    };
  }
  if (field === 'district') {
    return {
      ...prev,
      district: value,
      subDistrict: '',
    };
  }
  return {
    ...prev,
    [field]: value,
  };
}

/**
 * Filters dynamically loaded mandi commodities by optional search query
 * while preserving exact original names from `mandiprices`.
 */
export function filterCommodities(commodities = [], query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return commodities;
  return commodities.filter((c) => {
    const nameMatch = String(c.name || '').toLowerCase().includes(q);
    const localMatch = String(c.localName || '').toLowerCase().includes(q);
    const catMatch = String(c.category || '').toLowerCase().includes(q);
    return nameMatch || localMatch || catMatch;
  });
}

/**
 * Merges Smart Mandi Decision Engine breakdowns (which include road distance
 * and vehicle transport deduction when coordinates are verified) with latest
 * mandi price quotes from `/mandi-prices/latest`.
 *
 * Strictly preserves null distance/net values when routing is unavailable.
 */
export function mergeMandiResults({
  decisionMandis = [],
  latestPrices = [],
  quantityQuintals = 10,
}) {
  const qty = Math.max(0.1, Number(quantityQuintals) || 1);
  const byId = new Map();

  for (const sm of decisionMandis) {
    if (!sm || sm.modalPriceInr == null || sm.status === 'NO_PRICE_DATA') continue;
    const id = String(sm.mandiId || '');
    if (!id) continue;

    const hasNet =
      typeof sm.estimatedNetRealizationInr === 'number' &&
      !Number.isNaN(sm.estimatedNetRealizationInr);

    const transportPerQ =
      hasNet && sm.vehicleRecommendation?.costPerQuintalInr != null
        ? Math.round(sm.vehicleRecommendation.costPerQuintalInr)
        : hasNet && sm.totalTransportCostInr != null
        ? Math.round(sm.totalTransportCostInr / qty)
        : null;

    byId.set(id, {
      id,
      dbId: sm.mandiId,
      name: sm.mandiName,
      district: sm.district,
      state: sm.state,
      distanceKm: sm.distanceKm != null ? Math.round(sm.distanceKm * 10) / 10 : null,
      quotedPricePerQ: sm.modalPriceInr,
      minPriceInr: sm.minPriceInr ?? null,
      maxPriceInr: sm.maxPriceInr ?? null,
      grossTotal:
        sm.grossSaleValueInr != null
          ? sm.grossSaleValueInr
          : Math.round(sm.modalPriceInr * qty),
      transportPerQ,
      netPerQ: sm.netRealizationPerQuintalInr ?? null,
      netTotal: sm.estimatedNetRealizationInr ?? null,
      dataType: sm.priceDataType || 'OFFICIAL_OGD',
      observationDate: sm.priceObservationDate || null,
      isPriceStale: Boolean(sm.isPriceStale),
      vehicleName:
        sm.vehicleRecommendation?.vehicleType && sm.vehicleRecommendation.vehicleType !== 'NONE'
          ? sm.vehicleRecommendation.displayName
          : null,
      tripsNeeded: sm.vehicleRecommendation?.tripsNeeded || 0,
      coordinatesVerified: Boolean(sm.coordinatesVerified),
      status: sm.status || (hasNet ? 'COMPLETE' : 'INCOMPLETE'),
      routingProvider: sm.routingProvider || null,
      disclosures: Array.isArray(sm.qualityDisclosures) ? sm.qualityDisclosures : [],
    });
  }

  for (const lp of latestPrices) {
    if (!lp || lp.modalPriceInr == null || lp.modalPriceInr <= 0) continue;
    const id = String(lp.mandiId || '');
    if (!id || byId.has(id)) continue;

    byId.set(id, {
      id,
      dbId: lp.mandiId,
      name: lp.mandiName || 'Unknown',
      district: lp.district || '',
      state: lp.state || '',
      distanceKm: null,
      quotedPricePerQ: lp.modalPriceInr,
      minPriceInr: lp.minPriceInr ?? null,
      maxPriceInr: lp.maxPriceInr ?? null,
      grossTotal: Math.round(lp.modalPriceInr * qty),
      transportPerQ: null,
      netPerQ: null,
      netTotal: null,
      dataType: lp.dataType || 'OFFICIAL_OGD',
      observationDate: lp.observationDate || null,
      isPriceStale: false,
      variety: lp.variety || null,
      grade: lp.grade || null,
      sourceName: lp.sourceName || null,
      vehicleName: null,
      tripsNeeded: 0,
      coordinatesVerified: Boolean(lp.coordinatesVerified),
      status: 'PRICE_ONLY',
      routingProvider: lp.coordinatesVerified ? 'not_evaluated' : 'unverified_coordinates',
      disclosures: [],
    });
  }

  return Array.from(byId.values());
}

/**
 * Sorts merged mandi rows deterministically by selected criterion.
 */
export function sortMandiResults(rows = [], sortBy = 'RECOMMENDED') {
  const copy = [...rows];
  if (sortBy === 'PRICE_DESC') {
    return copy.sort((a, b) => (b.quotedPricePerQ ?? 0) - (a.quotedPricePerQ ?? 0));
  }
  if (sortBy === 'PRICE_ASC') {
    return copy.sort((a, b) => (a.quotedPricePerQ ?? 0) - (b.quotedPricePerQ ?? 0));
  }
  if (sortBy === 'LATEST_DATE') {
    return copy.sort((a, b) => {
      const ta = a.observationDate ? new Date(a.observationDate).getTime() : 0;
      const tb = b.observationDate ? new Date(b.observationDate).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return (b.quotedPricePerQ ?? 0) - (a.quotedPricePerQ ?? 0);
    });
  }
  // RECOMMENDED: Net Realization (highest first), then Modal Price (highest first)
  return copy.sort((a, b) => {
    const aNet = a.netTotal != null ? a.netTotal : -1;
    const bNet = b.netTotal != null ? b.netTotal : -1;
    if (aNet >= 0 && bNet >= 0) return bNet - aNet;
    if (aNet >= 0) return -1;
    if (bNet >= 0) return 1;
    return (b.quotedPricePerQ ?? 0) - (a.quotedPricePerQ ?? 0);
  });
}
