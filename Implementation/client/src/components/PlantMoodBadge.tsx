import React from 'react';

interface PlantMoodBadgeProps {
  plantName: string;
  species?: string;
  healthScore: number;
  isDueToday: boolean;
  suggestedMl: number;
  baseMl: number;
  reason?: string;
}

interface BotanicalStatus {
  title: string;
  colorClass: string;
  badgeBorder: string;
  insights: string[];
}

export const getBotanicalStatus = (
  species: string = '',
  healthScore: number,
  isDueToday: boolean,
  suggestedMl: number,
  baseMl: number
): BotanicalStatus => {
  const isSucculent = /cactus|succulent|aloe|sansevieria|snake plant|jade/i.test(species);
  const isSensitive = /calathea|ficus|fiddle|fern|peace lily|orchid/i.test(species);

  if (healthScore < 75) {
    return {
      title: 'Attention Needed (Missed/Delayed)',
      colorClass: 'bg-orange-100/90 dark:bg-orange-950/40 text-orange-950 dark:text-orange-200',
      badgeBorder: 'border-orange-400 dark:border-orange-600/70',
      insights: [
        'One or more scheduled waterings were missed or delayed recently.',
        'Consistency and punctuality scores decreased due to schedule irregularity.',
        'Follow upcoming scheduled watering times to restore optimal plant health.',
      ],
    };
  }

  if (isDueToday || suggestedMl > baseMl * 1.25) {
    return {
      title: 'Hydration Required',
      colorClass: 'bg-amber-100/80 dark:bg-stone-800 text-amber-950 dark:text-stone-200',
      badgeBorder: 'border-amber-400 dark:border-amber-600/70',
      insights: [
        'Substrate moisture has depleted below target threshold. Watering recommended.',
        'Elevated ambient temperatures have increased transpiration rate.',
        'Root zone moisture requires replenishment according to pot volume.',
      ],
    };
  }

  if (suggestedMl < baseMl * 0.75) {
    return {
      title: 'Moisture Retentive',
      colorClass: 'bg-sky-100/80 dark:bg-stone-800 text-sky-950 dark:text-stone-200',
      badgeBorder: 'border-sky-300 dark:border-slate-600/70',
      insights: [
        'Recent humidity or precipitation indicates sufficient soil moisture.',
        'Transpiration rate is currently low; postpone watering to avoid saturation.',
        'Substrate moisture is adequate; await next scheduled cycle.',
      ],
    };
  }

  if (isSucculent) {
    return {
      title: 'Drought Adapted',
      colorClass: 'bg-emerald-100/80 dark:bg-stone-800 text-emerald-950 dark:text-stone-200',
      badgeBorder: 'border-emerald-400 dark:border-emerald-600/50',
      insights: [
        'Arid species; efficiently stores water in specialized tissue.',
        'Requires extended dry intervals between water applications.',
        'Soil aeration and drainage remain optimal.',
      ],
    };
  }

  if (isSensitive) {
    return {
      title: 'Delicate Foliage',
      colorClass: 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-200',
      badgeBorder: 'border-stone-400 dark:border-stone-600',
      insights: [
        'Sensitive foliage; maintain steady soil moisture and avoid extremes.',
        'Prone to humidity fluctuations; follow calibrated volume recommendations.',
        'Inspect topsoil condition before executing scheduled pours.',
      ],
    };
  }

  if (healthScore >= 85) {
    return {
      title: 'Optimal Vitality',
      colorClass: 'bg-emerald-100/90 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200',
      badgeBorder: 'border-emerald-400 dark:border-emerald-600/60',
      insights: [
        'Chlorophyll synthesis and hydration are in optimal equilibrium.',
        'Foliage turgidity and transpiration indicate excellent vitality.',
        'Balanced moisture uptake supporting steady vegetative development.',
      ],
    };
  }

  return {
    title: 'Healthy & Balanced',
    colorClass: 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-200',
    badgeBorder: 'border-stone-300 dark:border-stone-700',
    insights: [
      'Steady vegetative condition with balanced hydration levels.',
      'Moisture levels remain aligned with current environmental conditions.',
      'Routine watering schedule is sufficient for ongoing maintenance.',
    ],
  };
};

export const PlantMoodBadge: React.FC<PlantMoodBadgeProps> = ({
  species,
  healthScore,
  isDueToday,
  suggestedMl,
  baseMl,
}) => {
  const status = getBotanicalStatus(species, healthScore, isDueToday, suggestedMl, baseMl);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border select-none shadow-2xs ${status.colorClass} ${status.badgeBorder}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-700 dark:bg-emerald-400" />
      <span className="text-[11px] font-bold tracking-tight">
        {status.title}
      </span>
    </span>
  );
};
