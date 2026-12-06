import React, { useState, useEffect } from 'react';
import { Pot, CareInfo } from '../types/index.js';
import { apiRequest } from '../api/client.js';
import {
  Sparkles,
  Calendar,
  Users,
  Droplet,
  Check,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Trash2,
  Plus,
  Clock,
  Mail,
  Sliders,
  ChevronDown,
  Pencil,
  CheckCircle2,
} from 'lucide-react';

interface CreatePlantPageProps {
  onBack: () => void;
  onSuccess: (newPlantId: string) => void;
}

interface CatalogEntry {
  plantName: string;
  waterMlPerLitre: number;
  daysPerWeek: number;
  hasSensorDataset: boolean;
  datasetRecordsCount?: number;
}

const EMOJI_OPTIONS = ['🌸', '🍅', '🌿', '🪴', '🌱', '🌵', '🌴', '🌳', '🌾', '🌺', '🍀', '🍃', '🌻'];
const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_OF_WEEK_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const getDayOffsetFromToday = (dayIndex: number, baseDate: Date = new Date()): number => {
  return (dayIndex - baseDate.getDay() + 7) % 7;
};

const getUpcomingDateForWeekday = (dayIndex: number, baseDate: Date = new Date()): Date => {
  const result = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  result.setDate(result.getDate() + getDayOffsetFromToday(dayIndex, baseDate));
  return result;
};

const toLocalIsoDate = (d: Date): string => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatShortDate = (d: Date): string => {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
};

const formatFullDate = (d: Date): string => {
  return `${formatShortDate(d)}/${d.getFullYear()}`;
};

const formatTime12h = (time24: string): string => {
  const [hStr, mStr] = (time24 || '08:00').split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr || '00'} ${period}`;
};

const sortDaysChronologically = (days: number[]): number[] => {
  const now = new Date();
  return [...days].sort((a, b) => getDayOffsetFromToday(a, now) - getDayOffsetFromToday(b, now));
};

export const CreatePlantPage: React.FC<CreatePlantPageProps> = ({ onBack, onSuccess }) => {
  // Catalog state from Dataset 1
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  // Form state
  const [name, setName] = useState('Jasmine');
  const [emoji, setEmoji] = useState('🌸');

  // Pot state - simplified pot volume in Litres (no complex 3D geometry)
  const [pot, setPot] = useState<Pot>({
    volumeL: 2.0,
    material: 'plastic',
    drainage: true,
  });

  // Botanical Care info state from Dataset 1
  const [careInfo, setCareInfo] = useState<CareInfo>({
    shortDescription: 'Jasmine care profile calibrated from botanical catalog.',
    idealTempMin: 18,
    idealTempMax: 28,
    criticalMinTemp: 10,
    criticalMaxTemp: 35,
    light: 'Bright indirect light',
    humidity: 'Moderate (40-60%)',
    soilType: 'Well-draining aerated potting mix',
    wateringNeeds: 'Standard base is 220 ml per 1L pot size.',
    waterMlPerPotLitre: 220,
    recommendedFrequencyPerWeek: 3,
    droughtTolerance: 'medium',
    overwateringSensitivity: 'medium',
    commonProblems: ['Dry soil leaf drop', 'Overwatering root stress'],
    tips: ['Keep in sunny spot', 'Check soil moisture before each pour'],
  });

  // Schedule Days & Individual Time per Day
  const [pourDays, setPourDays] = useState<number[]>(() => sortDaysChronologically([1, 3, 5]));
  const [dayTimes, setDayTimes] = useState<Record<number, string>>({
    1: '08:00',
    3: '08:00',
    5: '08:00',
  });
  const [isScheduleFinalized, setIsScheduleFinalized] = useState(false);

  // Care Circle (Friends who will receive reminders with fuzzy breakdown)
  const [caretakers, setCaretakers] = useState<{ name: string; email: string }[]>([
    { name: 'Alex Carter', email: 'alex.carter@example.com' },
  ]);
  const [newCaretakerName, setNewCaretakerName] = useState('');
  const [newCaretakerEmail, setNewCaretakerEmail] = useState('');

  // Submit & Loading state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Fetch catalog on mount
  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        setIsLoadingCatalog(true);
        const res = await apiRequest<{ catalog: CatalogEntry[]; supportedSensorPlants: string[] }>(
          '/plants/catalog'
        );
        if (res.catalog && res.catalog.length > 0) {
          setCatalog(res.catalog);
          // Auto-load default Jasmine profile
          loadPlantSpecs('Jasmine', 2.0);
        }
      } catch (err) {
        console.error('Failed to load plant catalog:', err);
      } finally {
        setIsLoadingCatalog(false);
      }
    };
    fetchCatalog();
  }, []);

  // Handler to load specs from Dataset 1
  const loadPlantSpecs = async (plantName: string, potVol: number = pot.volumeL) => {
    try {
      const res = await apiRequest<{ careInfo: CareInfo; spec: any; baseWaterMl: number }>(
        '/plants/care-preview',
        {
          method: 'POST',
          body: JSON.stringify({ name: plantName, potVolumeL: potVol }),
        }
      );
      if (res.careInfo) {
        setCareInfo(res.careInfo);
        const freq = res.careInfo.recommendedFrequencyPerWeek || 2;
        let defaultDays: number[] = [];
        if (freq === 1) defaultDays = [1];
        else if (freq === 2) defaultDays = [1, 4];
        else if (freq === 3) defaultDays = [1, 3, 5];
        else if (freq === 4) defaultDays = [1, 3, 5, 6];
        else if (freq === 5) defaultDays = [1, 2, 3, 4, 5];
        else if (freq >= 6) defaultDays = [0, 1, 2, 3, 4, 5, 6].slice(0, freq);
        else defaultDays = [1, 3, 5];

        const sortedDefaults = sortDaysChronologically(defaultDays);
        setPourDays(sortedDefaults);
        setIsScheduleFinalized(false);
        setDayTimes((prev) => {
          const next: Record<number, string> = {};
          sortedDefaults.forEach((d) => {
            next[d] = prev[d] || '08:00';
          });
          return next;
        });
      }
    } catch (err) {
      console.warn('Could not fetch care preview:', err);
    }
  };

  // Select plant from catalog
  const handleSelectPlant = (plantName: string) => {
    setName(plantName);
    if (plantName.toLowerCase().includes('jasmine')) setEmoji('🌸');
    else if (plantName.toLowerCase().includes('tomato')) setEmoji('🍅');
    else if (plantName.toLowerCase().includes('aloe') || plantName.toLowerCase().includes('succulent'))
      setEmoji('🌵');
    else setEmoji('🌿');

    loadPlantSpecs(plantName, pot.volumeL);
    setSuccessNotice(`Loaded specs for "${plantName}" from Dataset 1!`);
    setTimeout(() => setSuccessNotice(null), 3000);
  };

  // Change pot volume
  const handleVolumeChange = (newVol: number) => {
    const vol = Math.max(0.2, Math.min(50, Math.round(newVol * 10) / 10));
    setPot((prev) => ({ ...prev, volumeL: vol }));
  };

  // Base Water Quantity calculation:
  // Base Water (ml) = (ml per 1L pot from Dataset 1) * pot volume (L)
  const baseWaterPerPour = Math.round(careInfo.waterMlPerPotLitre * pot.volumeL);
  const poursPerWeek = pourDays.length;
  const totalWeeklyWater = baseWaterPerPour * poursPerWeek;

  // Toggle Day of week - strictly enforce exact recommended count
  const toggleDay = (dayIndex: number) => {
    const requiredCount = careInfo.recommendedFrequencyPerWeek || 3;
    if (pourDays.includes(dayIndex)) {
      // Allow deselecting so user can pick a different day
      const updated = sortDaysChronologically(pourDays.filter((d) => d !== dayIndex));
      setPourDays(updated);
      setDayTimes((prev) => {
        const next = { ...prev };
        delete next[dayIndex];
        return next;
      });
      setErrorMessage(null);
    } else {
      // Check if user is trying to select more than the recommended count
      if (pourDays.length >= requiredCount) {
        setErrorMessage(
          `You cannot select more than ${requiredCount} schedule dates (Recomended watering: ${requiredCount}x / week). Please unselect a day first to change your schedule.`
        );
        return;
      }
      setErrorMessage(null);
      const updated = sortDaysChronologically([...pourDays, dayIndex]);
      setPourDays(updated);
      setDayTimes((prev) => ({
        ...prev,
        [dayIndex]: prev[dayIndex] || '08:00',
      }));
    }
  };

  // Update time for a specific day
  const handleDayTimeChange = (dayIndex: number, newTime: string) => {
    setDayTimes((prev) => ({
      ...prev,
      [dayIndex]: newTime,
    }));
  };

  const handleFinalizeSchedule = () => {
    const requiredCount = careInfo.recommendedFrequencyPerWeek || 3;
    if (pourDays.length !== requiredCount) {
      setErrorMessage(
        `Please select exactly ${requiredCount} watering days (Recomended watering: ${requiredCount}x / week) before finalizing.`
      );
      return;
    }
    setErrorMessage(null);
    setIsScheduleFinalized(true);
  };

  // Add Caretaker / Friend
  const handleAddCaretaker = () => {
    if (!newCaretakerName.trim() || !newCaretakerEmail.trim()) {
      alert('Please enter friend name and a valid email address');
      return;
    }
    setCaretakers([
      ...caretakers,
      { name: newCaretakerName.trim(), email: newCaretakerEmail.toLowerCase().trim() },
    ]);
    setNewCaretakerName('');
    setNewCaretakerEmail('');
  };

  const handleRemoveCaretaker = (idx: number) => {
    setCaretakers(caretakers.filter((_, i) => i !== idx));
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Plant name is required');
      return;
    }

    const requiredCount = careInfo.recommendedFrequencyPerWeek || 3;
    if (pourDays.length !== requiredCount) {
      setErrorMessage(
        `Please select exactly ${requiredCount} watering days (Recomended watering: ${requiredCount}x / week). Currently selected: ${pourDays.length}.`
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const daySchedules = pourDays.map((d) => ({
        dayIndex: d,
        dayName: DAYS_OF_WEEK_FULL[d],
        date: toLocalIsoDate(getUpcomingDateForWeekday(d)),
        time: dayTimes[d] || '08:00',
      }));

      const firstWateringDate =
        pourDays.length > 0
          ? toLocalIsoDate(getUpcomingDateForWeekday(pourDays[0]))
          : toLocalIsoDate(new Date());

      const payload = {
        name: name.trim(),
        emoji,
        pot,
        careInfo,
        pourDaysOfWeek: pourDays,
        dayTimes,
        daySchedules,
        wateringTime: dayTimes[pourDays[0]] || '08:00',
        firstWateringDate,
        caretakers,
      };

      const res = await apiRequest<{ plant: any }>('/plants', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onSuccess(res.plant._id);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create plant profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      {/* Back button and title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black text-stone-900 dark:text-stone-100">
            Create Plant Profile
          </h1>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successNotice && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Plant selection */}
        <div className="glass-card p-6 rounded-3xl space-y-5 border border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-black">
                1
              </span>
              <span>Select Plant</span>
            </h2>
          </div>

          {/* Plant selection dropdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="select-plant-dropdown"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Select a Plant:
              </label>
              <select
                id="select-plant-dropdown"
                aria-label="Select a plant"
                value={name}
                disabled={isLoadingCatalog && catalog.length === 0}
                onChange={(e) => {
                  if (e.target.value) handleSelectPlant(e.target.value);
                }}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {catalog.length === 0 ? (
                  <option value={name}>{name}</option>
                ) : (
                  catalog.map((c) => (
                    <option key={c.plantName} value={c.plantName}>
                      {c.plantName} ({c.waterMlPerLitre} ml/L &bull; {c.daysPerWeek}x/wk)
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Emoji Selection */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Plant Icon:
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {EMOJI_OPTIONS.slice(0, 7).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-transform cursor-pointer ${
                      emoji === em
                        ? 'bg-emerald-800 text-white scale-110 shadow-sm'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:scale-105'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Pot volume & base water calculation */}
        <div className="glass-card p-6 rounded-3xl space-y-5 border border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-black">
                2
              </span>
              <span>Pot Size & Base Water Quantity Calculation</span>
            </h2>
            <span className="text-[11px] text-stone-500 font-medium">Simple Litre Volume</span>
          </div>

          {/* Pot Volume Slider & Presets */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-emerald-600" />
                <span>Pot Volume in Litres (L):</span>
              </label>
              <div className="text-2xl font-black text-stone-900 dark:text-emerald-300 font-mono">
                {pot.volumeL.toFixed(1)} <span className="text-sm font-semibold">Litres</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-stone-500 font-medium mr-1">Quick Select:</span>
              {[1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 10.0].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleVolumeChange(v)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    pot.volumeL === v
                      ? 'bg-emerald-800 text-white shadow-2xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
                  }`}
                >
                  {v} L
                </button>
              ))}
            </div>

            {/* Slider */}
            <input
              type="range"
              min="0.5"
              max="15.0"
              step="0.5"
              value={pot.volumeL}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-stone-200 dark:bg-stone-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />

            {/* Live Base Water Quantity Calculation Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-cyan-500/10 border border-emerald-500/30 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Droplet className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                  <span>Calculated Base Water Quantity:</span>
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-stone-900 dark:text-white font-mono">
                  {baseWaterPerPour} ml
                </span>
                <span className="text-xs font-bold text-stone-600 dark:text-emerald-300/80">
                  per pour ({totalWeeklyWater} ml weekly across {poursPerWeek} days)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Watering schedule */}
        <div className="glass-card p-6 rounded-3xl space-y-5 border border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-black">
                3
              </span>
              <span>Watering Schedule</span>
            </h2>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              Recommended watering: {careInfo.recommendedFrequencyPerWeek}x / week
            </span>
          </div>

          {!isScheduleFinalized ? (
            <div className="space-y-4">
              {/* Preferred Days */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    Select Watering Days:
                  </label>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      pourDays.length === careInfo.recommendedFrequencyPerWeek
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                    }`}
                  >
                    {pourDays.length} of {careInfo.recommendedFrequencyPerWeek} days selected{' '}
                    {pourDays.length === careInfo.recommendedFrequencyPerWeek
                      ? '✓'
                      : `(Select exactly ${careInfo.recommendedFrequencyPerWeek})`}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {DAYS_OF_WEEK.map((day, idx) => {
                    const isSelected = pourDays.includes(idx);
                    const isMaxReached =
                      pourDays.length >= careInfo.recommendedFrequencyPerWeek && !isSelected;
                    const upcomingDate = getUpcomingDateForWeekday(idx);
                    const shortDate = formatShortDate(upcomingDate);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`px-3 py-2 min-w-[4.5rem] rounded-xl transition-all cursor-pointer flex flex-col items-center justify-center leading-tight ${
                          isSelected
                            ? 'bg-emerald-800 text-white shadow-2xs scale-105'
                            : isMaxReached
                            ? 'bg-stone-100/60 dark:bg-stone-800/40 text-stone-400 dark:text-stone-500 hover:border-amber-400'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                        title={
                          isMaxReached
                            ? `Already selected ${careInfo.recommendedFrequencyPerWeek} days. Unselect a day to choose ${day} (${formatFullDate(upcomingDate)}).`
                            : `${DAYS_OF_WEEK_FULL[idx]} (${formatFullDate(upcomingDate)})`
                        }
                      >
                        <span className="text-xs font-black">{day}</span>
                        <span
                          className={`text-[10px] font-semibold mt-0.5 ${
                            isSelected ? 'text-emerald-200' : 'text-stone-400 dark:text-stone-500'
                          }`}
                        >
                          ({shortDate})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Individual Time of Day per Selected Day */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>Set Time for Each Day Individually:</span>
                  </label>
                  <span className="text-[11px] text-stone-500 font-medium">
                    Flexible time per day
                  </span>
                </div>

                {pourDays.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                    Please select {careInfo.recommendedFrequencyPerWeek} days above to configure individual watering times.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {pourDays.map((dayIdx) => {
                      const cardDate = getUpcomingDateForWeekday(dayIdx);
                      return (
                        <div
                          key={dayIdx}
                          className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700 space-y-1.5 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-xs text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                              <span>
                                {DAYS_OF_WEEK_FULL[dayIdx]}{' '}
                                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                  ({formatFullDate(cardDate)})
                                </span>
                              </span>
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                              Schedule #{pourDays.indexOf(dayIdx) + 1}
                            </span>
                          </div>
                          <div className="pt-1">
                            <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
                              Reminder Time:
                            </label>
                            <input
                              type="time"
                              value={dayTimes[dayIdx] || '08:00'}
                              onChange={(e) => handleDayTimeChange(dayIdx, e.target.value)}
                              className="w-full px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Finalize Schedule Action */}
              <div className="pt-3 border-t border-stone-200/70 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Review your selected watering days and times, then click to confirm.
                </p>
                <button
                  type="button"
                  onClick={handleFinalizeSchedule}
                  disabled={pourDays.length !== careInfo.recommendedFrequencyPerWeek}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Finalize Schedule</span>
                </button>
              </div>
            </div>
          ) : (
            /* Finalized Schedule Summary View with Edit Button */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                      Finalized Watering Schedule ({pourDays.length}x / week)
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {baseWaterPerPour} ml base pour scheduled on each confirmed day
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsScheduleFinalized(false)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Schedule</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {pourDays.map((dayIdx, index) => {
                  const finalizedDate = getUpcomingDateForWeekday(dayIdx);
                  const rawTime = dayTimes[dayIdx] || '08:00';
                  return (
                    <div
                      key={dayIdx}
                      className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-emerald-500/30 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Schedule #{index + 1}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Confirmed ✓
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-sm font-black text-stone-900 dark:text-stone-100">
                        <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {DAYS_OF_WEEK_FULL[dayIdx]}{' '}
                          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                            ({formatFullDate(finalizedDate)})
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-stone-200/70 dark:border-stone-700 text-xs">
                        <span className="flex items-center gap-1 text-stone-600 dark:text-stone-300 font-bold">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{formatTime12h(rawTime)}</span>
                        </span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                          {baseWaterPerPour} ml
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Care Circle (Friends / Caretakers) */}
        <div className="glass-card p-6 rounded-3xl space-y-5 border border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-black">
                4
              </span>
              <span>Care Circle (Friend Email Reminders)</span>
            </h2>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {caretakers.length} Friends Added
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-stone-100/80 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300 space-y-1">
            <p className="font-bold text-stone-800 dark:text-stone-100">
              How Friend Reminders Work:
            </p>
            <p>
              When a watering reminder is triggered on the scheduled date, an email will be pushed to
              your friends containing:
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-stone-600 dark:text-stone-300 pt-1">
              <li>
                <strong>Total Water Quantity:</strong> Exact suggested amount in ml.
              </li>
              <li>
                <strong>Fuzzy Logic Explanation:</strong> Explanation in words alongside crisp
                values (factor z*, sensor readings: Soil Moisture %, Temp °C, Humidity %).
              </li>
              <li>
                <strong>Log Prompt:</strong> Prompts the recipient to log into the application once
                watered, recording the session under their name!
              </li>
            </ul>
          </div>

          {/* Add Friend Input Row */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Friend Name (e.g. Alex Carter)"
              value={newCaretakerName}
              onChange={(e) => setNewCaretakerName(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <input
              type="email"
              placeholder="Friend Email (e.g. alex@example.com)"
              value={newCaretakerEmail}
              onChange={(e) => setNewCaretakerEmail(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <button
              type="button"
              onClick={handleAddCaretaker}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Friend</span>
            </button>
          </div>

          {/* Friends List */}
          <div className="space-y-2">
            {caretakers.map((ct, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/60 dark:border-stone-700 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-bold text-stone-900 dark:text-stone-100">{ct.name}</span>
                  <span className="text-stone-400 text-[11px]">({ct.email})</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCaretaker(idx)}
                  className="p-1 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  title="Remove friend"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-stone-200/60 dark:border-stone-800">
          <div>
            {pourDays.length !== careInfo.recommendedFrequencyPerWeek && (
              <span className="text-xs text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Please select exactly {careInfo.recommendedFrequencyPerWeek} schedule dates ({pourDays.length} selected)
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || pourDays.length !== careInfo.recommendedFrequencyPerWeek}
              className="px-7 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Plant Profile...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Create Plant Profile</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
