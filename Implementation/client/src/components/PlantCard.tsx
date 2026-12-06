import React, { useState } from 'react';
import { PlantSummary } from '../types/index.js';
import { HealthGauge } from './HealthGauge.js';
import { PlantMoodBadge } from './PlantMoodBadge.js';
import { WaterNowModal } from './WaterNowModal.js';
import { Calendar, ArrowUpRight, Droplet, Check } from 'lucide-react';

interface PlantCardProps {
  plant: PlantSummary;
  onOpen: (id: string) => void;
  onRefresh?: () => void;
}

export const PlantCard: React.FC<PlantCardProps> = ({ plant, onOpen, onRefresh }) => {
  const [showWaterModal, setShowWaterModal] = useState(false);
  const [wateredJustNow, setWateredJustNow] = useState(false);

  const {
    id,
    name,
    species,
    emoji,
    nextWateringDate,
    todaySuggestion,
    health,
  } = plant;

  const safeHealth = health || {
    score: 95,
    label: 'Thriving' as const,
    emoji: '🌿',
    color: '#10b981',
    breakdown: { consistencyPoints: 35, punctualityPoints: 30, adherencePoints: 30 },
  };

  // Format next watering date & time
  const formatNextDate = (dateStr: string | null) => {
    if (!dateStr) return 'No schedule set';
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = new Date(date);
    target.setHours(0, 0, 0, 0);

    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const timeFormatted = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (diffDays === 0) return `Today (${timeFormatted})`;
    if (diffDays === 1) return `Tomorrow (${timeFormatted})`;
    if (diffDays === -1) return `Yesterday (${timeFormatted}) - Overdue`;
    if (diffDays < 0) return `${Math.abs(diffDays)} days ago - Overdue`;
    return `In ${diffDays} days (${date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} at ${timeFormatted})`;
  };

  const isScheduledToday = Boolean(
    nextWateringDate &&
    new Date(nextWateringDate).toDateString() === new Date().toDateString()
  );
  const isWatered = Boolean(plant.isWateredToday || wateredJustNow);
  const canWater = Boolean(!isWatered && isScheduledToday);
  const isToday = isScheduledToday;
  const isOverdue = Boolean(
    nextWateringDate && formatNextDate(nextWateringDate).includes('Overdue')
  );

  return (
    <>
      <div
        className={`glass-card rounded-3xl p-5 hover:shadow-2xl hover:shadow-emerald-500/10 transition-all duration-300 flex flex-col justify-between group border relative overflow-hidden ${
          isOverdue
            ? 'border-orange-500/50 shadow-orange-500/10'
            : isToday
            ? 'border-emerald-500/40 hover:border-emerald-400/80 shadow-emerald-500/5'
            : 'border-stone-200/80 dark:border-emerald-950/60'
        }`}
      >
        {/* Subtle decorative glow orb */}
        <div className="absolute -top-16 -right-16 w-32 h-32 bg-emerald-500/10 dark:bg-emerald-400/10 rounded-full blur-2xl pointer-events-none group-hover:scale-150 transition-transform duration-500" />

        <div>
          {/* Header row: Emoji, Name + Status Pill, and Health Circle */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-100 to-teal-50 dark:from-emerald-900/60 dark:to-teal-950/40 border border-emerald-300/60 dark:border-emerald-500/30 flex items-center justify-center text-3xl shadow-inner select-none cursor-pointer shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300"
                title="Click to see plant profile"
                onClick={() => onOpen(id)}
              >
                <span className="group-hover:animate-plant-wiggle inline-block">
                  {emoji || '🌿'}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  onClick={() => onOpen(id)}
                  className="font-black text-xl text-stone-950 dark:text-emerald-50 leading-tight truncate hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {name}
                </h3>
                <div>
                  <PlantMoodBadge
                    plantName={name}
                    species={species}
                    healthScore={safeHealth.score}
                    isDueToday={Boolean(isToday || isOverdue)}
                    suggestedMl={todaySuggestion.suggestedMl}
                    baseMl={todaySuggestion.baseMl}
                    reason={todaySuggestion.reason}
                  />
                </div>
              </div>
            </div>

            {/* Health Mini Gauge */}
            <div className="shrink-0">
              <HealthGauge health={safeHealth} size="sm" showLabel={false} />
            </div>
          </div>

          {/* Next Watering Date Alert */}
          <div className="mt-4 px-3.5 py-2.5 rounded-2xl bg-stone-50/90 dark:bg-emerald-950/25 border border-stone-200/70 dark:border-emerald-900/40 flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-600 dark:text-emerald-400/80 flex items-center gap-1.5 font-semibold shrink-0">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isWatered ? 'Next Schedule:' : 'Next Watering:'}</span>
            </span>
            <span
              className={`font-black px-2.5 py-0.5 rounded-full text-[11px] truncate ${
                isOverdue
                  ? 'text-orange-600 dark:text-orange-400 bg-orange-500/15 border border-orange-500/30 animate-pulse'
                  : isWatered
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/20 border border-emerald-500/30'
                  : isToday
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/20 border border-emerald-500/30'
                  : 'text-stone-700 dark:text-emerald-200/90'
              }`}
            >
              {formatNextDate(nextWateringDate)}
            </span>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="mt-4 pt-3 border-t border-stone-200/60 dark:border-emerald-900/40 flex items-center gap-2">
          {/* Quick-Water Action Button - only enabled when water schedule time occurred exactly */}
          {isWatered ? (
            <button
              disabled
              className="flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-not-allowed opacity-90 shadow-xs"
              title="This plant was already watered today! Next schedule is active."
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Today Watered ✓</span>
            </button>
          ) : !canWater ? (
            <button
              disabled
              className="flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all bg-stone-100 dark:bg-stone-800/60 text-stone-400 dark:text-stone-500 border border-stone-200 dark:border-stone-700 cursor-not-allowed opacity-70"
              title={
                nextWateringDate
                  ? `Water Now is only enabled on the scheduled day (${formatNextDate(nextWateringDate)})`
                  : 'No watering scheduled for today.'
              }
            >
              <Droplet className="w-3.5 h-3.5" />
              <span>Water Now</span>
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowWaterModal(true);
              }}
              className="flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white shadow-md shadow-emerald-500/25 cursor-pointer"
              title="Water schedule time occurred! Click to log pour with fuzzy suggestion"
            >
              <Droplet className="w-3.5 h-3.5 fill-current animate-pulse" />
              <span>Water Now</span>
            </button>
          )}

          {/* Open Full Profile Button */}
          <button
            onClick={() => onOpen(id)}
            className="flex-1 py-2 px-3 rounded-xl bg-stone-900 text-white dark:bg-emerald-400 dark:text-[#04140e] text-xs font-black flex items-center justify-center gap-1.5 hover:bg-emerald-600 dark:hover:bg-emerald-300 transition-colors shadow-xs cursor-pointer"
          >
            <span>Profile</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Water Now Pop-up Modal with live fuzzy suggestion, crisp values, and name input */}
      <WaterNowModal
        isOpen={showWaterModal}
        onClose={() => setShowWaterModal(false)}
        plant={plant}
        onSuccess={() => {
          setWateredJustNow(true);
          if (onRefresh) onRefresh();
        }}
      />
    </>
  );
};
