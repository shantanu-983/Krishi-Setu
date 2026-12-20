/**
 * Krishi Yantra Visual UI Components (Custom SVG Icons & Fallback-Safe Image Card Media)
 *
 * Yeh file sabhi 10 machinery categories aur 24+ machinery types ke liye clean SVG icons
 * (`YantraIcon`) aur broken/missing image handling wala image container (`YantraMachineMedia`)
 * provide karti hai taaki har machine card par sahi photo ya matching category icon dikhe.
 */
import React, { useState } from 'react';
import { resolveMachineVisual, resolveCategoryVisual } from './yantraVisuals';

/**
 * Machine type ya category code ke aadhar par recognizable agricultural SVG icon render karta hai
 */
export function YantraIcon({ iconKey, category, className = 'w-4 h-4' }) {
  const resolvedKey =
    iconKey || resolveCategoryVisual(category).categoryIconKey || 'tractor';

  // Common stroke properties taaki light aur dark theme dono mein saaf dikhe
  const svgProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.85',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': true,
  };

  switch (resolvedKey) {
    case 'tractor':
    case 'mini-tractor':
    case 'four-wd-tractor':
      return (
        <svg {...svgProps}>
          <circle cx="7" cy="17" r={resolvedKey === 'mini-tractor' ? '3' : '3.7'} />
          <circle
            cx="17.5"
            cy={resolvedKey === 'four-wd-tractor' ? '16.8' : '17.5'}
            r={resolvedKey === 'four-wd-tractor' ? '3' : '2.2'}
          />
          <path d="M5 13V8h5l2.5 4h5v3" />
          <path d="M7 8V5h4" />
          <path d="M15 8v4" />
          <path d="M10.7 17h4.6" />
        </svg>
      );

    case 'tractor-trolley':
    case 'transport':
      return (
        <svg {...svgProps}>
          <path d="M3 14V7h13v7H3z" />
          <path d="M16 12h4l1 2h-5" />
          <circle cx="7" cy="17.5" r="2.2" />
          <circle cx="13" cy="17.5" r="2.2" />
          <path d="M3 11h13" />
        </svg>
      );

    case 'rotavator':
    case 'land-prep':
      return (
        <svg {...svgProps}>
          <path d="M4 9h16l-1.5 4H5.5L4 9z" />
          <path d="M12 5v4" />
          <path d="M7 13v3l-1.5 2" />
          <path d="M10.5 13v3.5l-1 1.5" />
          <path d="M14 13v3l-1.5 2" />
          <path d="M17 13v3l-1 2" />
        </svg>
      );

    case 'cultivator':
      return (
        <svg {...svgProps}>
          <path d="M3 8h18" />
          <path d="M12 4v4" />
          <path d="M6 8c0 5-2 7-2 9h2" />
          <path d="M10 8c0 5-1.5 7-1.5 9h2" />
          <path d="M14 8c0 5 1 7 1 9h2" />
          <path d="M18 8c0 5 1.5 7 1.5 9h2" />
        </svg>
      );

    case 'disc-plough':
      return (
        <svg {...svgProps}>
          <path d="M4 8l14 3" />
          <circle cx="7" cy="14" r="3" />
          <circle cx="12.5" cy="15" r="3" />
          <circle cx="18" cy="16" r="2.5" />
          <path d="M9 6l2 2" />
        </svg>
      );

    case 'laser-leveler':
      return (
        <svg {...svgProps}>
          <path d="M12 4v9" />
          <circle cx="12" cy="4" r="1.3" />
          <path d="M6 7l3-1M18 7l-3-1" />
          <path d="M5 13h14v4H5z" />
          <path d="M3 19h18" />
        </svg>
      );

    case 'seed-drill':
    case 'zero-till':
    case 'sowing':
      return (
        <svg {...svgProps}>
          <path d="M4 6h16l-2 5H6L4 6z" />
          <path d="M8 11v5l-1 2" />
          <path d="M12 11v5l-1 2" />
          <path d="M16 11v5l-1 2" />
          <circle cx="5" cy="16" r="2" />
          <path d="M3 20h18" />
        </svg>
      );

    case 'paddy-transplanter':
    case 'horticulture':
      return (
        <svg {...svgProps}>
          <path d="M4 10h13l2 4H6L4 10z" />
          <path d="M8 14v4M12 14v4M16 14v4" />
          <path d="M8 6c-1 1.5-1 2.5 0 4M12 6c1 1.5 1 2.5 0 4" />
          <path d="M3 19.5c2-1 4-1 6 0s4 1 6 0 4-1 6 0" />
        </svg>
      );

    case 'potato-planter':
      return (
        <svg {...svgProps}>
          <path d="M5 5h6v5H5zM13 5h6v5h-6z" />
          <path d="M8 10v5M16 10v5" />
          <ellipse cx="8" cy="17.5" rx="2.5" ry="1.6" />
          <ellipse cx="16" cy="17.5" rx="2.5" ry="1.6" />
        </svg>
      );

    case 'combine-harvester':
    case 'harvesting':
      return (
        <svg {...svgProps}>
          <path d="M3 14l3-4h3v4" />
          <circle cx="4.5" cy="14" r="2.2" />
          <path d="M9 14h9l2-5h-7l-2 5" />
          <path d="M16 6l4-2" />
          <circle cx="11.5" cy="17.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="1.8" />
        </svg>
      );

    case 'reaper':
    case 'straw-reaper':
      return (
        <svg {...svgProps}>
          <circle cx="7.5" cy="12" r="4" />
          <path d="M7.5 8v8M3.5 12h8" />
          <path d="M11.5 13H19l1.5 3.5H12" />
          <circle cx="17" cy="18" r="1.8" />
        </svg>
      );

    case 'baler':
      return (
        <svg {...svgProps}>
          <rect x="4" y="7" width="12" height="9" rx="2" />
          <circle cx="10" cy="11.5" r="2.5" />
          <path d="M16 12h4v4h-4" />
          <circle cx="8" cy="18" r="2" />
          <circle cx="15" cy="18" r="2" />
        </svg>
      );

    case 'water-pump':
    case 'irrigation':
      return (
        <svg {...svgProps}>
          <circle cx="10" cy="13" r="4.5" />
          <circle cx="10" cy="13" r="1.5" />
          <path d="M10 8.5V4h7" />
          <path d="M14.5 13H20" />
          <path d="M19 6c1.5 2 2 3.5 0 5" />
          <path d="M4 18.5h13" />
        </svg>
      );

    case 'power-sprayer':
    case 'spraying':
      return (
        <svg {...svgProps}>
          <rect x="5" y="7" width="7" height="11" rx="2" />
          <path d="M7 7V5h3v2" />
          <path d="M12 14h4l4-5" />
          <path d="M20 7l1.5-1.5M20.5 9.5H22M19 5.5L18.5 4" />
        </svg>
      );

    case 'boom-sprayer':
      return (
        <svg {...svgProps}>
          <rect x="9" y="5" width="6" height="6" rx="1.5" />
          <path d="M2 13h20" />
          <path d="M4 13v3M8 13v3M12 13v3M16 13v3M20 13v3" />
          <path d="M4 18.5v.5M8 18.5v.5M12 18.5v.5M16 18.5v.5M20 18.5v.5" />
        </svg>
      );

    case 'power-weeder':
    case 'weeding':
      return (
        <svg {...svgProps}>
          <path d="M17 5l-4 5H8" />
          <path d="M14 5h4" />
          <circle cx="8" cy="15" r="3" />
          <path d="M8 10v10M4 15h8" />
          <path d="M3 19.5h15" />
        </svg>
      );

    case 'thresher':
    case 'post-harvest':
      return (
        <svg {...svgProps}>
          <path d="M4 6h5l2 4h8v7H5V9z" />
          <circle cx="11" cy="13.5" r="2.5" />
          <circle cx="8" cy="19" r="1.8" />
          <circle cx="16.5" cy="19" r="1.8" />
          <path d="M19 10l2-2" />
        </svg>
      );

    case 'chaff-cutter':
      return (
        <svg {...svgProps}>
          <circle cx="13" cy="12" r="5" />
          <path d="M13 7v10M8 12h10" />
          <path d="M3 10h5v4H3z" />
          <path d="M9 18l-2 2M17 18l2 2" />
        </svg>
      );

    case 'maize-sheller':
      return (
        <svg {...svgProps}>
          <path d="M7 4h10l-1.5 6h-7L7 4z" />
          <rect x="7" y="10" width="10" height="7" rx="1.5" />
          <path d="M10 17v3M14 17v3" />
          <circle cx="12" cy="13.5" r="1.5" />
        </svg>
      );

    case 'grain-cleaner':
      return (
        <svg {...svgProps}>
          <path d="M6 4h12l-2 4H8L6 4z" />
          <path d="M5 11h14M6 14.5h12" />
          <path d="M7 8v9h10V8" />
          <path d="M9 17v3M15 17v3" />
        </svg>
      );

    default:
      return (
        <svg {...svgProps}>
          <circle cx="7.5" cy="16.5" r="3" />
          <circle cx="17.5" cy="17" r="2" />
          <path d="M5 13V8h5l2.5 4h5v3" />
        </svg>
      );
  }
}

/**
 * Har machinery card ya listing modal ke liye visual image + automatic fallback renderer:
 * 1) Uploaded listing photo (agar available ho)
 * 2) Catalogue machine type ki matching photograph (`/yantra-machines/*.jpg`)
 * 3) Agar koi image load na ho sake (broken/missing) -> matching category icon fallback UI
 */
export function YantraMachineMedia({
  code,
  category,
  nameEn,
  nameHi,
  uploadedImageUrl,
  representativeImageUrl,
  iconKey,
  apiBaseUrl = '',
  isHindi = false,
  alt,
  aspectClass = 'aspect-[16/10]',
  className = '',
  imgClassName = 'w-full h-full object-cover',
  showCategoryBadge = true,
  children,
}) {
  const visual = resolveMachineVisual({
    code,
    category,
    nameEn,
    representativeImageUrl,
    iconKey,
    uploadedImageUrl,
    apiBaseUrl,
  });

  // Source badalne par automatic reset bina extra useEffect ke
  const visualKey = `${visual.primaryImage || ''}::${visual.representativeImage || ''}`;
  const [fallbackState, setFallbackState] = useState({ key: visualKey, tier: 0 });
  const tier = fallbackState.key === visualKey ? fallbackState.tier : 0;

  let currentSrc = null;
  let usingRepresentativeFallback = visual.isRepresentativeImage;

  if (tier === 0) {
    currentSrc = visual.primaryImage;
  } else if (tier === 1 && visual.uploadedImage && visual.representativeImage) {
    currentSrc = visual.representativeImage;
    usingRepresentativeFallback = true;
  }

  function handleImageError() {
    if (tier === 0 && visual.uploadedImage && visual.representativeImage) {
      setFallbackState({ key: visualKey, tier: 1 });
    } else {
      setFallbackState({ key: visualKey, tier: 2 });
    }
  }

  const displayName = (isHindi ? nameHi : nameEn) || nameEn || visual.categoryLabelEn;

  return (
    <div
      className={`${aspectClass} bg-[#edf8e4] dark:bg-[#1E3025] relative overflow-hidden flex items-center justify-center ${className}`}
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt={alt || displayName}
          loading="lazy"
          onError={handleImageError}
          className={imgClassName}
        />
      ) : (
        /* Broken ya missing image par matching category/machine SVG icon fallback */
        <div
          className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#edf8e4] to-[#dcefd1] dark:from-[#1E3025] dark:to-[#132018] text-[#075B35] dark:text-[#8BCF63]"
          data-testid="yantra-icon-fallback"
        >
          <div className="w-14 h-14 rounded-2xl bg-white/80 dark:bg-[#101B16]/80 border border-[#cde7bd] dark:border-[#34483A] flex items-center justify-center shadow-xs mb-2">
            <YantraIcon
              iconKey={visual.iconKey || visual.categoryIconKey}
              category={category}
              className="w-8 h-8"
            />
          </div>
          <span className="text-xs font-extrabold text-slate-800 dark:text-[#F3F7F1] line-clamp-1">
            {displayName}
          </span>
          <span className="text-[10px] font-semibold text-[#075B35]/80 dark:text-[#8BCF63]/80 mt-0.5">
            {isHindi ? visual.categoryLabelHi : visual.categoryLabelEn}
          </span>
        </div>
      )}

      {/* Matching Category / Machine Icon Chip (hamesha visual identification dikhata hai) */}
      {showCategoryBadge && currentSrc && (
        <span
          title={isHindi ? visual.categoryLabelHi : visual.categoryLabelEn}
          className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#101B16]/75 text-white backdrop-blur-xs border border-white/20 shadow-xs"
        >
          <YantraIcon iconKey={visual.iconKey} category={category} className="w-3.5 h-3.5 text-[#8BCF63]" />
          <span className="truncate max-w-[140px]">
            {usingRepresentativeFallback
              ? isHindi
                ? 'प्रतिनिधि चित्र'
                : 'Sample Photo'
              : isHindi
                ? 'असली फ़ोटो'
                : 'Live Photo'}
          </span>
        </span>
      )}

      {children}
    </div>
  );
}
