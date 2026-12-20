import React from 'react';

const TONE_MAP = {
  green: {
    container:
      'bg-gradient-to-br from-[#edf8e4] via-[#f6fbf2] to-white dark:from-[#17251D] dark:via-[#1E3025] dark:to-[#17251D] border-[#cde7bd] dark:border-[#34483A]',
    badge:
      'bg-[#075B35] text-white dark:bg-[#65B832] dark:text-[#101B16]',
    accentLine: 'bg-[#65B832] dark:bg-[#101B16]',
  },
  cream: {
    container:
      'bg-gradient-to-br from-[#fdf3db] via-[#fef9ed] to-white dark:from-[#1F2418] dark:via-[#1E3025] dark:to-[#17251D] border-[#f4dfaa] dark:border-[#34483A]',
    badge:
      'bg-[#9A6300] text-white dark:bg-[#F0B429] dark:text-[#101B16]',
    accentLine: 'bg-[#F0B429] dark:bg-[#101B16]',
  },
  sky: {
    container:
      'bg-gradient-to-br from-[#e7f3fe] via-[#f3f9ff] to-white dark:from-[#152626] dark:via-[#1E3025] dark:to-[#17251D] border-[#c4e1fc] dark:border-[#34483A]',
    badge:
      'bg-[#0D5C8A] text-white dark:bg-[#65B832] dark:text-[#101B16]',
    accentLine: 'bg-[#3898EC] dark:bg-[#101B16]',
  },
};

export default function FeaturePageHeader({
  badge,
  statusText,
  title,
  subtitle,
  image,
  imageAlt = '',
  tone = 'green',
  actions = null,
  extra = null,
}) {
  const styles = TONE_MAP[tone] || TONE_MAP.green;

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border p-5 sm:p-7 shadow-xs transition-colors ${styles.container}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4 sm:gap-5 min-w-0 flex-1">
          {image && (
            <div className="hidden sm:block w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden border border-white/80 dark:border-[#34483A] shadow-sm shrink-0 bg-white dark:bg-[#FDFCF8]/95">
              <img
                src={image}
                alt={imageAlt || title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {badge && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase shadow-2xs ${styles.badge}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${styles.accentLine}`} />
                  {badge}
                </span>
              )}
              {statusText && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/80 dark:bg-[#101B16]/70 text-[#075B35] dark:text-[#8BCF63] border border-[#075B35]/15 dark:border-[#34483A]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#65B832]" />
                  {statusText}
                </span>
              )}
            </div>

            <h1 className="font-sans font-extrabold text-2xl sm:text-3xl text-[#0b3320] dark:text-[#F3F7F1] tracking-tight leading-tight">
              {title}
            </h1>

            {subtitle && (
              <p className="text-slate-600 dark:text-[#B6C5B8] text-xs sm:text-sm leading-relaxed max-w-3xl">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-center">
            {actions}
          </div>
        )}
      </div>

      {extra && <div className="mt-4 pt-4 border-t border-black/5 dark:border-white/10">{extra}</div>}
    </section>
  );
}
