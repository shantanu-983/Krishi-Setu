import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  YANTRA_CATALOGUE_MACHINE_VISUALS,
  YANTRA_CATEGORY_VISUALS,
  resolveCategoryVisual,
  resolveMachineVisual,
} from './yantraVisuals.js';

import {
  YANTRA_COMPLAINT_CATEGORIES,
  YANTRA_KYC_MIMES,
  YANTRA_LISTING_IMAGE_MIMES,
  YANTRA_MAX_UPLOAD_BYTES,
  addDaysIst,
  canFarmerCancelBooking,
  canFarmerFileComplaint,
  canFarmerReviewBooking,
  canProviderFulfillBooking,
  evaluateOperatorEligibilityForBooking,
  formatHourWindowIst,
  formatInr,
  getAuditActionMeta,
  getBookingStatusMeta,
  getComplaintCategoryLabel,
  getComplaintStatusMeta,
  getKycDocTypeLabel,
  getKycReadinessSummary,
  getListingApprovalMeta,
  getLocationTrustMeta,
  getOperatorStatusMeta,
  getPricingUnitMeta,
  getProviderVerificationMeta,
  getReviewModerationMeta,
  getUnavailableSlotLabel,
  isValidIndianPhone,
  isValidIndianPin,
  resolveYantraImageUrl,
  validateUploadFile,
} from './yantraUtils.js';

describe('Krishi Yantra Phase 5 Frontend Utilities', () => {
  it('formats IST dates, hour windows, INR currency, and asset URLs reliably', () => {
    assert.equal(addDaysIst('2026-12-30', 3), '2027-01-02');
    assert.equal(formatHourWindowIst(8, 11), '08:00 – 11:00 IST');
    assert.equal(formatInr(2500), '₹2,500');
    assert.equal(isValidIndianPin('151001'), true);
    assert.equal(isValidIndianPin('051001'), false);
    assert.equal(isValidIndianPin('12345'), false);
    assert.equal(
      resolveYantraImageUrl('/uploads/yantra/listings/abc.png', 'http://localhost:3000/api/v1'),
      'http://localhost:3000/uploads/yantra/listings/abc.png'
    );
  });

  it('distinguishes GPS_VERIFIED vs ADMINISTRATIVE_AREA_ONLY locations honestly', () => {
    const gps = getLocationTrustMeta({ serviceLocation: { coordinatesVerified: true } }, false);
    assert.equal(gps.isGpsVerified, true);
    assert.match(gps.label, /GPS Verified/i);

    const adminOnlyEn = getLocationTrustMeta({ serviceLocation: { coordinatesVerified: false } }, false);
    assert.equal(adminOnlyEn.isGpsVerified, false);
    assert.match(adminOnlyEn.label, /Administrative Area Only/i);

    const adminOnlyHi = getLocationTrustMeta({ coordinatesVerified: false }, true);
    assert.equal(adminOnlyHi.isGpsVerified, false);
    assert.match(adminOnlyHi.label, /क्षेत्र आधारित/);
  });

  it('computes farmer cancellation window rules matching IST backend constraints', () => {
    const fixedNow = new Date('2026-12-12T10:00:00.000+05:30');

    // PENDING always cancellable by farmer
    assert.equal(
      canFarmerCancelBooking({ status: 'PENDING', serviceDate: '2026-12-13', startHour: 8 }, fixedNow).allowed,
      true
    );

    // ACCEPTED before scheduled IST start is cancellable
    assert.equal(
      canFarmerCancelBooking({ status: 'ACCEPTED', serviceDate: '2026-12-12', startHour: 11 }, fixedNow).allowed,
      true
    );

    // ACCEPTED at/after scheduled IST start blocks farmer self-cancellation
    const closed = canFarmerCancelBooking(
      { status: 'ACCEPTED', serviceDate: '2026-12-12', startHour: 10 },
      fixedNow
    );
    assert.equal(closed.allowed, false);
    assert.equal(closed.reason, 'window_closed');

    // IN_PROGRESS & COMPLETED cannot be cancelled
    assert.equal(canFarmerCancelBooking({ status: 'IN_PROGRESS' }, fixedNow).allowed, false);
    assert.equal(canFarmerCancelBooking({ status: 'COMPLETED' }, fixedNow).allowed, false);
  });

  it('provides bilingual Hindi & English labels for booking statuses, units, and unavailable slot reasons', () => {
    assert.match(getBookingStatusMeta('ACCEPTED', true).label, /स्वीकृत/);
    assert.match(getBookingStatusMeta('ACCEPTED', false).label, /Accepted/);
    assert.match(getPricingUnitMeta('ACRE', true).quantityLabel, /एकड़/);
    assert.match(getPricingUnitMeta('HOUR', false).unitLabel, /per Hour/i);
    assert.match(getUnavailableSlotLabel('OPERATOR_BUSY', false), /Operator Busy/i);
    assert.match(getUnavailableSlotLabel('NO_ELIGIBLE_OPERATOR', true), /कोई उपयुक्त ऑपरेटर/);
  });

  it('validates Indian phones, provider/listing/operator statuses, KYC readiness, operator eligibility & upload constraints', () => {
    assert.equal(isValidIndianPhone('9876543210'), true);
    assert.equal(isValidIndianPhone('5876543210'), false);
    assert.equal(isValidIndianPhone('98765432'), false);

    assert.match(getProviderVerificationMeta('VERIFIED', true).label, /सत्यापित/);
    assert.match(getListingApprovalMeta('PENDING_APPROVAL', false).label, /Pending/i);
    assert.match(getOperatorStatusMeta('ON_LEAVE', false).label, /Leave/i);
    assert.match(getKycDocTypeLabel('CHC_REGISTRATION', true), /कस्टम हायरिंग/);

    // KYC readiness
    assert.equal(
      getKycReadinessSummary('INDIVIDUAL_OWNER', [{ docType: 'IDENTITY_ID' }], false).ready,
      true
    );
    const businessMissing = getKycReadinessSummary(
      'RENTAL_BUSINESS',
      [{ docType: 'IDENTITY_ID' }],
      false
    );
    assert.equal(businessMissing.ready, false);
    assert.equal(businessMissing.missingLabels.length, 1);

    // Operator eligibility for booking acceptance
    const op = {
      status: 'ACTIVE',
      skilledCatalogueIds: [{ _id: 'cat1' }],
      blockedDates: [{ date: '2026-12-20', reason: 'Leave' }],
    };
    assert.equal(evaluateOperatorEligibilityForBooking(op, '2026-12-21', 'cat1', false).eligible, true);
    assert.equal(evaluateOperatorEligibilityForBooking(op, '2026-12-20', 'cat1', false).eligible, false);
    assert.equal(evaluateOperatorEligibilityForBooking(op, '2026-12-21', 'cat2', false).eligible, false);
    assert.equal(
      evaluateOperatorEligibilityForBooking({ ...op, status: 'ON_LEAVE' }, '2026-12-21', 'cat1', false)
        .eligible,
      false
    );

    // Upload MIME & 2 MB guards
    assert.equal(
      validateUploadFile({ type: 'application/pdf', size: 1024 }, YANTRA_KYC_MIMES).valid,
      true
    );
    assert.equal(
      validateUploadFile({ type: 'application/x-msdownload', size: 1024 }, YANTRA_LISTING_IMAGE_MIMES)
        .valid,
      false
    );
    assert.equal(
      validateUploadFile(
        { type: 'image/png', size: YANTRA_MAX_UPLOAD_BYTES + 1 },
        YANTRA_LISTING_IMAGE_MIMES
      ).valid,
      false
    );
  });

  it('provides Hindi and English metadata helpers for Admin Dashboard moderation, complaints, and audit actions', () => {
    assert.match(getReviewModerationMeta('HIDDEN_BY_ADMIN', true).label, /प्रशासक/);
    assert.match(getReviewModerationMeta('VISIBLE', false).label, /Visible/);
    assert.match(getComplaintStatusMeta('UNDER_REVIEW', false).label, /Under Review/);
    assert.match(getComplaintStatusMeta('RESOLVED', true).label, /सुलझाई/);
    assert.match(getComplaintCategoryLabel('OVERCHARGING', false), /Overcharging/);
    assert.match(getAuditActionMeta('LISTING_APPROVE', true), /स्वीकृत/);
    assert.match(getAuditActionMeta('REVIEW_MODERATE', false), /Review Moderated/);

    // Prompt 8 eligibility guards for farmer reviews & complaints
    assert.equal(canFarmerReviewBooking({ status: 'COMPLETED' }), true);
    assert.equal(canFarmerReviewBooking({ status: 'COMPLETED', myReview: { _id: 'r1' } }), false);
    assert.equal(canFarmerReviewBooking({ status: 'ACCEPTED' }), false);
    assert.equal(canFarmerReviewBooking({ status: 'PENDING' }), false);

    assert.equal(canFarmerFileComplaint({ status: 'ACCEPTED' }), true);
    assert.equal(canFarmerFileComplaint({ status: 'COMPLETED' }), true);
    assert.equal(canFarmerFileComplaint({ status: 'CANCELLED' }), true);
    assert.equal(canFarmerFileComplaint({ status: 'PENDING' }), false);
    assert.equal(YANTRA_COMPLAINT_CATEGORIES.length, 6);
  });

  it('mirrors suspended-provider pre-suspension booking fulfillment authorization strictly on frontend controls', () => {
    const suspendedAt = '2026-12-10T12:00:00.000Z';
    const preCreatedAt = '2026-12-10T09:00:00.000Z';
    const preAcceptedAt = '2026-12-10T10:00:00.000Z';
    const postCreatedAt = '2026-12-10T13:00:00.000Z';
    const postAcceptedAt = '2026-12-10T14:00:00.000Z';

    const verifiedProvider = { verificationStatus: 'VERIFIED' };
    const suspendedProvider = { verificationStatus: 'SUSPENDED', suspendedAt };
    const suspendedWithoutCutoff = { verificationStatus: 'SUSPENDED' };
    const pendingProvider = { verificationStatus: 'PENDING' };

    const preSuspendedAccepted = {
      status: 'ACCEPTED',
      createdAt: preCreatedAt,
      statusHistory: [{ toStatus: 'ACCEPTED', timestamp: preAcceptedAt }],
    };
    const preSuspendedInProgress = {
      status: 'IN_PROGRESS',
      createdAt: preCreatedAt,
      statusHistory: [
        { toStatus: 'ACCEPTED', timestamp: preAcceptedAt },
        { toStatus: 'IN_PROGRESS', timestamp: postAcceptedAt },
      ],
    };
    const postCreatedBooking = {
      status: 'ACCEPTED',
      createdAt: postCreatedAt,
      statusHistory: [{ toStatus: 'ACCEPTED', timestamp: postAcceptedAt }],
    };
    const preCreatedPostAcceptedBooking = {
      status: 'ACCEPTED',
      createdAt: preCreatedAt,
      statusHistory: [{ toStatus: 'ACCEPTED', timestamp: postAcceptedAt }],
    };

    // Verified provider follows normal lifecycle state rules
    assert.equal(canProviderFulfillBooking(verifiedProvider, preSuspendedAccepted, 'start'), true);
    assert.equal(canProviderFulfillBooking(verifiedProvider, preSuspendedAccepted, 'complete'), true);
    assert.equal(canProviderFulfillBooking(verifiedProvider, preSuspendedInProgress, 'start'), false);
    assert.equal(canProviderFulfillBooking(verifiedProvider, preSuspendedInProgress, 'complete'), true);
    assert.equal(canProviderFulfillBooking(verifiedProvider, { status: 'COMPLETED' }, 'complete'), false);
    assert.equal(canProviderFulfillBooking(verifiedProvider, { status: 'CANCELLED' }, 'start'), false);

    // Suspended provider allowed ONLY for pre-suspension created & accepted bookings
    assert.equal(canProviderFulfillBooking(suspendedProvider, preSuspendedAccepted, 'start'), true);
    assert.equal(canProviderFulfillBooking(suspendedProvider, preSuspendedAccepted, 'complete'), true);
    assert.equal(canProviderFulfillBooking(suspendedProvider, preSuspendedInProgress, 'start'), false);
    assert.equal(canProviderFulfillBooking(suspendedProvider, preSuspendedInProgress, 'complete'), true);

    // Blocked when created after suspension, accepted after suspension, or missing timestamps
    assert.equal(canProviderFulfillBooking(suspendedProvider, postCreatedBooking, 'start'), false);
    assert.equal(canProviderFulfillBooking(suspendedProvider, postCreatedBooking, 'complete'), false);
    assert.equal(
      canProviderFulfillBooking(suspendedProvider, preCreatedPostAcceptedBooking, 'start'),
      false
    );
    assert.equal(
      canProviderFulfillBooking(suspendedProvider, preCreatedPostAcceptedBooking, 'complete'),
      false
    );
    assert.equal(
      canProviderFulfillBooking(suspendedWithoutCutoff, preSuspendedAccepted, 'start'),
      false
    );
    assert.equal(
      canProviderFulfillBooking(
        suspendedProvider,
        { status: 'ACCEPTED', createdAt: preCreatedAt, statusHistory: [] },
        'start'
      ),
      false
    );

    // Pending / invalid verification status blocked
    assert.equal(canProviderFulfillBooking(pendingProvider, preSuspendedAccepted, 'start'), false);
  });

  // Sabhi 10 categories aur 24 machinery items ke photos, icons aur fallback verification tests
  it('provides distinct photographs, category icons, and future fallback visuals for all 10 categories & 24 catalogue items', () => {
    const categories = Object.keys(YANTRA_CATEGORY_VISUALS);
    const items = Object.entries(YANTRA_CATALOGUE_MACHINE_VISUALS);
    assert.equal(categories.length, 10);
    assert.equal(items.length, 24);

    // Confirm karein ki har 24 catalogue machine ko apni unique local photo aur icon mila hai
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.resolve(currentDir, '../../../public');
    const seenImages = new Set();

    for (const [code, meta] of items) {
      assert.ok(meta.image.startsWith('/yantra-machines/'), `Missing local image path for ${code}`);
      assert.ok(!seenImages.has(meta.image), `Duplicate image ${meta.image} assigned to ${code}`);
      seenImages.add(meta.image);

      const diskPath = path.join(publicDir, meta.image.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Image file missing on disk: ${diskPath}`);

      const resolved = resolveMachineVisual({ code, category: meta.category });
      assert.equal(resolved.primaryImage, meta.image);
      assert.equal(resolved.isRepresentativeImage, true);
      assert.equal(resolved.iconKey, meta.iconKey);
      assert.ok(resolved.categoryIconKey);
    }

    // Live uploaded image priority aur representative fallback verification
    const withUpload = resolveMachineVisual({
      code: 'ROTAVATOR',
      category: 'LAND_PREPARATION',
      uploadedImageUrl: '/uploads/yantra/listings/provider-rotavator.jpg',
      apiBaseUrl: 'http://localhost:3000/api/v1',
    });
    assert.equal(withUpload.primaryImage, 'http://localhost:3000/uploads/yantra/listings/provider-rotavator.jpg');
    assert.equal(withUpload.representativeImage, '/yantra-machines/rotavator.jpg');
    assert.equal(withUpload.isRepresentativeImage, false);

    // Future mein nayi custom machine add hone par keyword/category fallback check karein
    const futurePump = resolveMachineVisual({
      code: 'SOLAR_WATER_PUMP',
      category: 'IRRIGATION',
      nameEn: 'Solar Irrigation Pump',
    });
    assert.equal(futurePump.primaryImage, '/yantra-machines/diesel-water-pump.jpg');
    assert.equal(futurePump.categoryIconKey, 'irrigation');

    const unknownCustom = resolveMachineVisual({
      code: 'CUSTOM_NEW_DEVICE',
      category: 'POST_HARVEST',
      nameEn: 'Custom Post Harvest Unit',
    });
    assert.equal(unknownCustom.primaryImage, resolveCategoryVisual('POST_HARVEST').fallbackImage);
    assert.equal(unknownCustom.categoryIconKey, 'post-harvest');
  });
});
