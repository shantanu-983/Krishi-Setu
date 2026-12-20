import React, { useState } from 'react';
import { formatDisplayDate } from './schemeConstants';
import { resolveSchemeApplyCta } from './applyCtaPolicy';

export default function SchemeCard({
  scheme,
  isHindi,
  onOpenDetail,
}) {
  const [expandedQuickPreview, setExpandedQuickPreview] = useState(false);

  const ctaDecision = resolveSchemeApplyCta(scheme);

  const title = isHindi && scheme.schemeNameHi ? scheme.schemeNameHi : scheme.schemeName;
  const shortDesc =
    isHindi && scheme.shortDescriptionHi
      ? scheme.shortDescriptionHi
      : scheme.shortDescription ||
        (isHindi && scheme.eligibilitySummaryHi
          ? scheme.eligibilitySummaryHi
          : scheme.eligibilitySummary);
  const benefit =
    isHindi && scheme.benefitDescriptionHi
      ? scheme.benefitDescriptionHi
      : scheme.benefitDescription;
  const ministry = isHindi && scheme.ministryHi ? scheme.ministryHi : scheme.ministry;
  const categoryLabel = isHindi
    ? scheme.categoryLabelHi || scheme.benefitTypeHi || scheme.benefitType
    : scheme.categoryLabelEn || scheme.benefitType;
  const sourceName = scheme.officialSourceName || ministry;

  const docs =
    isHindi && scheme.documentsRequiredHi?.length > 0
      ? scheme.documentsRequiredHi
      : scheme.documentsRequired || [];

  const verifiedDateStr = formatDisplayDate(
    scheme.lastVerifiedAt || scheme.sourceVerifiedAt,
    isHindi
  );

  return (
    <article className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200 dark:border-[#34483A]/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4 hover:border-emerald-400 dark:hover:border-emerald-600 transition min-w-0">
      <div className="space-y-3.5 min-w-0">
        {/* 1 & 2. State / Central Applicability & Scheme Category (No Eligibility Verdict Shown on Card) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="bg-[#eef4f7] dark:bg-[#17251D] text-slate-800 dark:text-slate-100 text-xs font-bold px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-[#34483A]">
            {scheme.governmentLevel === 'CENTRAL'
              ? isHindi
                ? 'केंद्रीय / अखिल भारतीय'
                : 'Central (All India)'
              : (scheme.applicableStates || []).join(', ') || (isHindi ? 'राज्य योजना' : 'State')}
          </span>
          {categoryLabel && (
            <span className="bg-slate-100 dark:bg-[#17251D]/90 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-1 rounded-full">
              {categoryLabel}
            </span>
          )}
        </div>

        {/* Scheme Name */}
        <h3 className="text-lg font-bold text-slate-900 dark:text-[#F3F7F1] leading-snug">
          {title}
        </h3>

        {/* Short Description */}
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-2">
          {shortDesc}
        </p>

        {/* Main Benefit */}
        <div className="rounded-2xl bg-[#f4f9f6] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 px-4 py-3">
          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300 block mb-0.5">
            {isHindi ? 'मुख्य लाभ' : 'Main Benefit'}
          </span>
          <p className="text-sm font-semibold text-[#143d35] dark:text-emerald-100 leading-relaxed line-clamp-2">
            {benefit}
          </p>
        </div>

        {/* Neutral Secondary Metadata inside Expandable Quick Preview (No Eligibility Verdict) */}
        {expandedQuickPreview && (
          <div className="rounded-2xl bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-2 leading-relaxed">
            <div>
              <strong className="text-slate-900 dark:text-[#F3F7F1]">
                {isHindi ? 'मंत्रालय / विभाग: ' : 'Ministry / Dept: '}
              </strong>
              <span>{ministry}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'आधिकारिक स्रोत: ' : 'Official Source: '}
                </strong>
                <span>{sourceName}</span>
              </span>
              <span>
                <strong className="text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'सत्यापन तिथि: ' : 'Verified: '}
                </strong>
                <span>{verifiedDateStr}</span>
              </span>
            </div>
            {docs.length > 0 && (
              <div>
                <strong className="text-slate-900 dark:text-[#F3F7F1] block mb-0.5">
                  {isHindi ? 'प्रमुख दस्तावेज:' : 'Key Documents:'}
                </strong>
                <p>{docs.slice(0, 3).join(' • ')}</p>
              </div>
            )}
            <div>
              <strong className="text-slate-900 dark:text-[#F3F7F1] block mb-0.5">
                {isHindi ? 'आवेदन मार्ग:' : 'Application Route:'}
              </strong>
              <p>{isHindi ? ctaDecision.noticeHi : ctaDecision.noticeEn}</p>
            </div>
          </div>
        )}
      </div>

      {/* Card Actions Footer */}
      <div className="pt-3 border-t border-slate-100 dark:border-[#34483A] flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpandedQuickPreview((prev) => !prev)}
          className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white inline-flex items-center gap-1 py-1.5 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <i className={expandedQuickPreview ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}></i>
          <span>
            {expandedQuickPreview
              ? isHindi
                ? 'कम देखें'
                : 'Hide Preview'
              : isHindi
              ? 'संक्षिप्त विवरण व स्रोत'
              : 'Quick Preview & Source'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(scheme)}
          className="bg-[#143d35] hover:bg-[#0f3029] text-white px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition shadow-xs"
        >
          <span>{isHindi ? 'विवरण व पात्रता देखें' : 'View Details & Eligibility'}</span>
          <i className="ri-arrow-right-up-line"></i>
        </button>
      </div>
    </article>
  );
}
