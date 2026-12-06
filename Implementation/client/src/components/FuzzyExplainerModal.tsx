import React from 'react';
import { TodaySuggestion } from '../types/index.js';
import { X, Sparkles, Sprout, Thermometer, Droplets } from 'lucide-react';

interface FuzzyExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  plantName: string;
  plantEmoji: string;
  todaySuggestion: TodaySuggestion;
  fuzzyTrace?: any;
}

export const FuzzyExplainerModal: React.FC<FuzzyExplainerModalProps> = ({
  isOpen,
  onClose,
  plantName,
  plantEmoji,
  todaySuggestion,
}) => {
  if (!isOpen) return null;

  const { suggestedMl, baseMl, reason, fuzzyFactor, badge, rulesFired = [], sensorSnapshot } = todaySuggestion as any;
  const percentDiff = Math.round((fuzzyFactor - 1.0) * 100);

  const tempVal = sensorSnapshot?.temp || parseFloat(badge?.temp) || 24.0;
  const humVal = sensorSnapshot?.humidity || parseFloat(badge?.humidity) || 50.0;
  const smVal = sensorSnapshot?.soilMoisture || parseFloat(badge?.soilMoisture) || 35.0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md px-6 py-4 border-b border-stone-200/80 dark:border-stone-800 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{plantEmoji}</span>
            <div>
              <h3 className="font-bold text-lg text-stone-900 dark:text-stone-100 flex items-center gap-2">
                Fuzzy Logic Inference Breakdown
                <Sparkles className="w-4 h-4 text-emerald-500" />
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                27-Rule Mamdani Inference for {plantName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Top Result Banner */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-5 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Final Suggested Water
            </div>
            <div className="text-4xl font-black text-emerald-700 dark:text-emerald-300 my-1">
              {suggestedMl} ml
            </div>
            <div className="text-sm font-semibold text-emerald-800/80 dark:text-emerald-400">
              Base: {baseMl} ml &bull; {percentDiff >= 0 ? `+${percentDiff}%` : `${percentDiff}%`} adjustment factor ({fuzzyFactor}×)
            </div>
            <p className="mt-2 text-xs text-emerald-900 dark:text-emerald-200 italic">
              "{reason}"
            </p>
          </div>

          {/* Step 1: Crisp Sensor Inputs */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
              <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center text-xs font-extrabold">1</span>
              <span>Input Readings (Randomly Picked from Dataset 2)</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-amber-50/80 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200/70 dark:border-amber-800/50">
                <div className="flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 font-semibold mb-1">
                  <Sprout className="w-3.5 h-3.5 text-amber-600" />
                  <span>Soil Moisture</span>
                </div>
                <span className="text-lg font-black text-stone-900 dark:text-stone-100">{smVal}%</span>
              </div>
              <div className="bg-rose-50/80 dark:bg-rose-950/30 p-3 rounded-xl border border-rose-200/70 dark:border-rose-800/50">
                <div className="flex items-center gap-1.5 text-[11px] text-rose-800 dark:text-rose-300 font-semibold mb-1">
                  <Thermometer className="w-3.5 h-3.5 text-rose-600" />
                  <span>Temperature</span>
                </div>
                <span className="text-lg font-black text-stone-900 dark:text-stone-100">{tempVal}°C</span>
              </div>
              <div className="bg-sky-50/80 dark:bg-sky-950/30 p-3 rounded-xl border border-sky-200/70 dark:border-sky-800/50">
                <div className="flex items-center gap-1.5 text-[11px] text-sky-800 dark:text-sky-300 font-semibold mb-1">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" />
                  <span>Humidity</span>
                </div>
                <span className="text-lg font-black text-stone-900 dark:text-stone-100">{humVal}%</span>
              </div>
            </div>
          </div>

          {/* Step 2: Triggered Mamdani Rules */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
              <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center text-xs font-extrabold">2</span>
              <span>Active Fired Rules (From 27 Mamdani Rule Base)</span>
            </div>
            {rulesFired && rulesFired.length > 0 ? (
              <div className="space-y-2">
                {rulesFired.map((r: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200/60 dark:border-stone-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 mr-2">{r.ruleId || `Rule ${idx + 1}`}:</span>
                      <span className="text-stone-800 dark:text-stone-200">{r.description || r}</span>
                    </div>
                    {r.strength && (
                      <span className="ml-2 font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 shrink-0">
                        α = {r.strength}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl text-xs text-stone-500">
                Evaluated across the 27 Mamdani IF-THEN rules linking Soil Moisture, Temperature, and Humidity.
              </div>
            )}
          </div>

          {/* Step 3: Centroid Defuzzification */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
              <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center text-xs font-extrabold">3</span>
              <span>Centroid (Center of Area) Defuzzification</span>
            </div>
            <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200/60 dark:border-stone-800 space-y-2 text-xs">
              <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
                Active rule consequents were clipped by their firing degrees α and aggregated. The center of area was calculated via Riemann integration:
              </p>
              <div className="p-2.5 bg-white dark:bg-stone-900 rounded-lg border border-stone-200 dark:border-stone-800 font-mono text-center font-bold text-emerald-700 dark:text-emerald-300">
                Crisp Factor z* = {fuzzyFactor.toFixed(2)} &bull; Suggested Pour = {baseMl} ml × {fuzzyFactor.toFixed(2)} = {suggestedMl} ml
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-stone-50 dark:bg-stone-900 border-t border-stone-200/80 dark:border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors"
          >
            Close Breakdown
          </button>
        </div>
      </div>
    </div>
  );
};
