import React, { useState } from 'react';
import {
  buildRainfallChartModel,
  buildTempChartModel,
  formatRainfall,
  formatTemperature,
} from './weatherUtils';

export default function WeatherCharts({ forecastDays = [], lang = 'hi' }) {
  const isHi = lang === 'hi';
  const [activeRainIdx, setActiveRainIdx] = useState(null);
  const [activeTempIdx, setActiveTempIdx] = useState(null);

  if (!Array.isArray(forecastDays) || forecastDays.length === 0) {
    return null;
  }

  const rainModel = buildRainfallChartModel(forecastDays);
  const tempModel = buildTempChartModel(forecastDays);

  const labelStep = forecastDays.length > 10 ? 3 : forecastDays.length > 7 ? 2 : 1;

  const selectedRain = activeRainIdx !== null ? rainModel.bars[activeRainIdx] : null;
  const selectedTemp = activeTempIdx !== null ? tempModel.points[activeTempIdx] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" data-testid="weather-charts">
      {/* 1. Daily Rainfall Bar Chart */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-[#34483A] bg-white dark:bg-[#1E3025] p-5 sm:p-6 shadow-xs space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
              <i className="ri-rainy-line text-sky-600 dark:text-sky-400"></i>
              {isHi ? 'दैनिक वर्षा का विवरण (मिमी)' : 'Daily Rainfall Chart (mm)'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] mt-0.5">
              {isHi
                ? 'उपलब्ध न होने पर बार खाली/N/A दिखता है (0 मिमी नहीं माना जाता)'
                : 'Missing days show N/A marker and are never converted to 0 mm'}
            </p>
          </div>
          {selectedRain ? (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
              {selectedRain.date}: {formatRainfall(selectedRain.value, lang)}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {isHi ? 'तारीख पर टैप/होवर करें' : 'Tap/hover a day'}
            </span>
          )}
        </div>

        {!rainModel.hasAnyData ? (
          <div className="h-44 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-dashed border-slate-300 dark:border-[#34483A] flex flex-col items-center justify-center text-xs text-slate-500 dark:text-[#B6C5B8] px-4 text-center">
            <i className="ri-cloud-off-line text-2xl mb-1 text-slate-400"></i>
            {isHi
              ? 'इन तारीखों के लिए वर्षा माप उपलब्ध नहीं है।'
              : 'Rainfall measurements are unavailable for this period.'}
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${rainModel.width} ${rainModel.height}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label={isHi ? 'दैनिक वर्षा ग्राफ़' : 'Daily rainfall chart'}
            >
              {/* Horizontal Grid Lines */}
              {[0, 0.5, 1].map((frac) => {
                const gy =
                  rainModel.pad.top +
                  (1 - frac) * (rainModel.height - rainModel.pad.top - rainModel.pad.bottom);
                const val = Math.round(frac * rainModel.maxY);
                return (
                  <g key={frac}>
                    <line
                      x1={rainModel.pad.left}
                      y1={gy}
                      x2={rainModel.width - rainModel.pad.right}
                      y2={gy}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeDasharray={frac === 0 ? undefined : '3 3'}
                      strokeWidth="1"
                    />
                    <text
                      x={rainModel.pad.left - 6}
                      y={gy + 3}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {rainModel.bars.map((bar, idx) => (
                <g
                  key={bar.date || idx}
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveRainIdx(idx)}
                  onMouseLeave={() => setActiveRainIdx(null)}
                  onClick={() => setActiveRainIdx(activeRainIdx === idx ? null : idx)}
                >
                  {/* Invisible wider hit target for mobile touch */}
                  <rect
                    x={bar.centerX - bar.barW / 2 - 4}
                    y={rainModel.pad.top}
                    width={bar.barW + 8}
                    height={bar.baseY - rainModel.pad.top}
                    fill="transparent"
                  />

                  {bar.isMissing ? (
                    <g>
                      <rect
                        x={bar.x}
                        y={bar.baseY - 18}
                        width={bar.barW}
                        height={18}
                        rx="4"
                        fill="none"
                        stroke="currentColor"
                        strokeDasharray="2 2"
                        className="text-amber-500"
                        strokeWidth="1.2"
                      />
                      <text
                        x={bar.centerX}
                        y={bar.baseY - 6}
                        textAnchor="middle"
                        className="fill-amber-600 dark:fill-amber-400 text-[8px] font-bold"
                      >
                        N/A
                      </text>
                    </g>
                  ) : bar.isZero ? (
                    <line
                      x1={bar.x}
                      y1={bar.baseY - 1}
                      x2={bar.x + bar.barW}
                      y2={bar.baseY - 1}
                      stroke="currentColor"
                      className="text-emerald-500"
                      strokeWidth="2.5"
                    />
                  ) : (
                    <rect
                      x={bar.x}
                      y={bar.y}
                      width={bar.barW}
                      height={bar.barH}
                      rx="4"
                      className={
                        activeRainIdx === idx
                          ? 'fill-sky-700 dark:fill-sky-300'
                          : 'fill-sky-500 dark:fill-sky-400'
                      }
                    />
                  )}

                  {idx % labelStep === 0 && (
                    <text
                      x={bar.centerX}
                      y={bar.baseY + 16}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[9.5px]"
                    >
                      {bar.shortDate}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-[#B6C5B8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block"></span>
            {isHi ? 'बारिश (मिमी)' : 'Rainfall (mm)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-500 inline-block"></span>
            {isHi ? '0 मिमी (सूखा)' : '0 mm (Dry)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 border border-dashed border-amber-500 inline-block rounded-xs"></span>
            {isHi ? 'N/A (डेटा उपलब्ध नहीं)' : 'N/A (Missing)'}
          </span>
        </div>
      </div>

      {/* 2. Max / Min Temperature Line Chart */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-[#34483A] bg-white dark:bg-[#1E3025] p-5 sm:p-6 shadow-xs space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
              <i className="ri-temp-hot-line text-amber-500"></i>
              {isHi ? 'अधिकतम व न्यूनतम तापमान (°C)' : 'Max / Min Temperature Chart (°C)'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] mt-0.5">
              {isHi
                ? 'अधिकतम और न्यूनतम तापमान में अंतर देखें (डेटा न होने पर रेखा टूटती है)'
                : 'Daily temperature range (lines break cleanly on missing values)'}
            </p>
          </div>
          {selectedTemp ? (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
              {selectedTemp.date}: {formatTemperature(selectedTemp.maxTempC, lang)} /{' '}
              {formatTemperature(selectedTemp.minTempC, lang)}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {isHi ? 'तारीख पर टैप/होवर करें' : 'Tap/hover a day'}
            </span>
          )}
        </div>

        {!tempModel.hasAnyData ? (
          <div className="h-44 rounded-2xl bg-slate-50 dark:bg-[#17251D] border border-dashed border-slate-300 dark:border-[#34483A] flex flex-col items-center justify-center text-xs text-slate-500 dark:text-[#B6C5B8] px-4 text-center">
            <i className="ri-temp-cold-line text-2xl mb-1 text-slate-400"></i>
            {isHi
              ? 'इन तारीखों के लिए तापमान डेटा उपलब्ध नहीं है।'
              : 'Temperature observations are unavailable for this period.'}
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${tempModel.width} ${tempModel.height}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label={isHi ? 'तापमान ग्राफ़' : 'Max and min temperature chart'}
            >
              {[0, 0.5, 1].map((frac) => {
                const gy =
                  tempModel.pad.top +
                  (1 - frac) * (tempModel.height - tempModel.pad.top - tempModel.pad.bottom);
                const val = Math.round(tempModel.minY + frac * (tempModel.maxY - tempModel.minY));
                return (
                  <g key={frac}>
                    <line
                      x1={tempModel.pad.left}
                      y1={gy}
                      x2={tempModel.width - tempModel.pad.right}
                      y2={gy}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeDasharray={frac === 0 ? undefined : '3 3'}
                      strokeWidth="1"
                    />
                    <text
                      x={tempModel.pad.left - 6}
                      y={gy + 3}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px]"
                    >
                      {val}°
                    </text>
                  </g>
                );
              })}

              {/* Max Temp Segments */}
              {tempModel.maxSegments.map((seg, sIdx) =>
                seg.length > 1 ? (
                  <polyline
                    key={`max-${sIdx}`}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={seg.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                  />
                ) : null
              )}

              {/* Min Temp Segments */}
              {tempModel.minSegments.map((seg, sIdx) =>
                seg.length > 1 ? (
                  <polyline
                    key={`min-${sIdx}`}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={seg.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                  />
                ) : null
              )}

              {/* Points + Interactive Hit Targets */}
              {tempModel.points.map((pt, idx) => (
                <g
                  key={pt.date || idx}
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveTempIdx(idx)}
                  onMouseLeave={() => setActiveTempIdx(null)}
                  onClick={() => setActiveTempIdx(activeTempIdx === idx ? null : idx)}
                >
                  <rect
                    x={pt.cx - 12}
                    y={tempModel.pad.top}
                    width={24}
                    height={tempModel.height - tempModel.pad.top - tempModel.pad.bottom}
                    fill="transparent"
                  />
                  {pt.maxY !== null && (
                    <circle
                      cx={pt.cx}
                      cy={pt.maxY}
                      r={activeTempIdx === idx ? 5 : 3.5}
                      fill="#d97706"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  )}
                  {pt.minY !== null && (
                    <circle
                      cx={pt.cx}
                      cy={pt.minY}
                      r={activeTempIdx === idx ? 5 : 3.5}
                      fill="#0284c7"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  )}
                  {idx % labelStep === 0 && (
                    <text
                      x={pt.cx}
                      y={tempModel.height - tempModel.pad.bottom + 16}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[9.5px]"
                    >
                      {pt.shortDate}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-[#B6C5B8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block"></span>
            {isHi ? 'अधिकतम तापमान (Max)' : 'Max Temp (°C)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block"></span>
            {isHi ? 'न्यूनतम तापमान (Min)' : 'Min Temp (°C)'}
          </span>
        </div>
      </div>
    </div>
  );
}
