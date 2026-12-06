import React, { useState, useEffect } from 'react';
import { PlantDetail, Caretaker, ScheduleItem, WaterLogItem, HealthScore, PlantSummary } from '../types/index.js';
import { HealthGauge } from '../components/HealthGauge.js';
import { FuzzyExplainerModal } from '../components/FuzzyExplainerModal.js';
import { WaterNowModal } from '../components/WaterNowModal.js';
import { apiRequest } from '../api/client.js';
import {
  ArrowLeft,
  Calendar,
  Droplet,
  Thermometer,
  Clock,
  Trash2,
  CheckCircle,
  HelpCircle,
  MapPin,
  Sparkles,
  Check,
  Mail,
  Users,
  Bell,
  Sprout,
  Droplets,
} from 'lucide-react';

interface PlantDetailPageProps {
  plantId: string;
  onBack: () => void;
}

export const PlantDetailPage: React.FC<PlantDetailPageProps> = ({
  plantId,
  onBack,
}) => {
  const getDaysLeftInfo = (dateStr: string) => {
    const target = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    const diffDays = Math.round((targetDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return { label: 'Today • 0 days left', tone: 'today' as const };
    }
    if (diffDays === 1) {
      return { label: 'Tomorrow • 1 day left', tone: 'tomorrow' as const };
    }
    if (diffDays > 1) {
      return { label: `${diffDays} days left`, tone: 'upcoming' as const };
    }
    if (diffDays === -1) {
      return { label: '1 day overdue', tone: 'overdue' as const };
    }
    return { label: `${Math.abs(diffDays)} days overdue`, tone: 'overdue' as const };
  };
  const [plant, setPlant] = useState<PlantDetail | null>(null);
  const [caretakers, setCaretakers] = useState<Caretaker[]>([]);
  const [upcomingSchedules, setUpcomingSchedules] = useState<ScheduleItem[]>([]);
  const [completedSchedules, setCompletedSchedules] = useState<ScheduleItem[]>([]);
  const [logs, setLogs] = useState<WaterLogItem[]>([]);
  const [health, setHealth] = useState<HealthScore | null>(null);
  const [fuzzyEval, setFuzzyEval] = useState<any>(null);
  const [sensorReading, setSensorReading] = useState<any>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [showFuzzyModal, setShowFuzzyModal] = useState(false);
  const [showWaterModal, setShowWaterModal] = useState(false);
  const [wateredJustNow, setWateredJustNow] = useState(false);
  const [isWateredToday, setIsWateredToday] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [emailConfirmation, setEmailConfirmation] = useState<{
    recipients: string[];
    suggestedMl: number;
    crispFactor: number;
    verbalSuggestion: string;
    reason: string;
    sensorSnapshot?: any;
  } | null>(null);

  const [isSendingReminder, setIsSendingReminder] = useState(false);

  const fetchDetails = async () => {
    try {
      setIsLoading(true);
      const res = await apiRequest<{
        plant: PlantDetail;
        caretakers: Caretaker[];
        upcomingSchedules: ScheduleItem[];
        completedSchedules?: ScheduleItem[];
        recentLogs: WaterLogItem[];
        health: HealthScore;
        isWateredToday?: boolean;
        canWaterNow?: boolean;
        fuzzyEvaluation?: any;
        sensorReading?: any;
      }>(`/plants/${plantId}`);

      setPlant(res.plant);
      setCaretakers(res.caretakers);
      setUpcomingSchedules(res.upcomingSchedules || []);
      setCompletedSchedules(res.completedSchedules || []);
      setLogs(res.recentLogs);
      setHealth(res.health);
      setIsWateredToday(Boolean(res.isWateredToday));
      if (res.fuzzyEvaluation) setFuzzyEval(res.fuzzyEvaluation);
      if (res.sensorReading) setSensorReading(res.sensorReading);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [plantId]);

  // Push watering reminder email with exact ml, fuzzy words, and crisp values
  const handleSendReminder = async () => {
    try {
      setIsSendingReminder(true);
      const res = await apiRequest<{
        success: boolean;
        message: string;
        recipients: { email: string; name: string; delivered: boolean }[];
        deliveredEmails: string[];
        suggestedMl: number;
        crispFactor: number;
        verbalSuggestion: string;
        reason: string;
        sensorSnapshot: any;
      }>(`/plants/${plantId}/send-reminder`, {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const recipientList =
        res.deliveredEmails && res.deliveredEmails.length > 0
          ? res.deliveredEmails
          : res.recipients && res.recipients.length > 0
            ? res.recipients.map((r) => r.email)
            : caretakers.map((c) => c.email);

      setEmailConfirmation({
        recipients: recipientList.length > 0 ? recipientList : ['Friend (Care Circle)'],
        suggestedMl: res.suggestedMl || currentSuggestedMl,
        crispFactor: res.crispFactor || currentFactor,
        verbalSuggestion: res.verbalSuggestion || currentVerbal,
        reason: res.reason || fuzzyEval?.reason || 'Calculated via 27-Rule Mamdani Inference',
        sensorSnapshot: res.sensorSnapshot,
      });

      setActionMessage(
        res.message ||
        'Watering reminder email dispatched! Contains exact ml, fuzzy words, crisp values, and app login link.'
      );
      setTimeout(() => setActionMessage(null), 8000);
    } catch (err: any) {
      alert(err.message || 'Failed to dispatch watering reminder');
    } finally {
      setIsSendingReminder(false);
    }
  };

  const handleDeletePlant = async () => {
    try {
      setIsDeleting(true);
      await apiRequest(`/plants/${plantId}`, { method: 'DELETE' });
      setShowDeleteModal(false);
      onBack();
    } catch (err: any) {
      alert(err.message || 'Error deleting plant profile');
      setIsDeleting(false);
    }
  };

  if (isLoading || !plant) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-stone-500">Loading plant profile & sensor data...</p>
      </div>
    );
  }

  // Find next pending schedule
  const nextSchedule =
    upcomingSchedules.find((s) => s.status === 'pending' || s.status === 'snoozed') ||
    upcomingSchedules[0];

  const isToday = Boolean(
    nextSchedule && new Date(nextSchedule.date).toDateString() === new Date().toDateString()
  );
  const isScheduleDue = isToday;

  const isWatered = Boolean(isWateredToday || wateredJustNow);
  const canWater = Boolean(!isWatered && isToday);

  // Current values (prioritizes dynamic fuzzy evaluation from Dataset 2)
  const currentBaseMl = plant.baseWaterMl || 250;
  const currentSuggestedMl =
    fuzzyEval?.suggestedWaterMl || (nextSchedule ? nextSchedule.suggestedMl : currentBaseMl);
  const currentDiffMl = currentSuggestedMl - currentBaseMl;
  const currentFactor =
    fuzzyEval?.finalFuzzyFactor || (nextSchedule?.fuzzyFactor ? nextSchedule.fuzzyFactor : 1.0);
  const currentVerbal =
    fuzzyEval?.verbalSuggestion ||
    (currentDiffMl < -75
      ? 'Drastically reduce water (minimal pour)'
      : currentDiffMl < -25
        ? 'Reduce it moderately'
        : currentDiffMl < -5
          ? 'Reduce it slightly'
          : currentDiffMl <= 5
            ? 'Maintain standard hydration'
            : currentDiffMl <= 25
              ? 'Increase it slightly'
              : currentDiffMl <= 75
                ? 'Increase it moderately'
                : 'Substantially increase water');

  const currentCrispText =
    fuzzyEval?.crispBracketText ||
    (currentDiffMl < 0
      ? `[Reduce by ${Math.abs(currentDiffMl)} ml, Crisp target: ${currentSuggestedMl} ml]`
      : currentDiffMl > 0
        ? `[Increase by ${currentDiffMl} ml, Crisp target: ${currentSuggestedMl} ml]`
        : `[Standard pour, Crisp target: ${currentSuggestedMl} ml]`);

  const currentBadge = fuzzyEval?.badge || {
    temp: sensorReading ? `${sensorReading.temp}°C` : '24°C',
    humidity: sensorReading ? `${sensorReading.humidity}%` : '50%',
    soilMoisture: sensorReading ? `${sensorReading.soil_moisture}%` : '35%',
    emoji: '🌿',
  };

  const plantSummaryForModal: PlantSummary = {
    id: plant._id,
    name: plant.name,
    emoji: plant.emoji || '🌿',
    pot: plant.pot,
    location: plant.location || { city: 'Botanical Garden', lat: 0, lon: 0 },
    environment: plant.environment || 'indoor',
    baseWaterMl: currentBaseMl,
    nextWateringDate: nextSchedule ? nextSchedule.date : null,
    todaySuggestion: {
      suggestedMl: currentSuggestedMl,
      baseMl: currentBaseMl,
      reason: fuzzyEval?.reason || nextSchedule?.fuzzyTrace?.reason || 'Dataset sensor evaluated',
      fuzzyFactor: currentFactor,
      verbalSuggestion: currentVerbal,
      crispBracketText: currentCrispText,
      crispDeltaMl: currentDiffMl,
      badge: currentBadge,
      shouldSkipOrMinimal: currentFactor < 0.4,
      sensorSnapshot: fuzzyEval?.sensorSnapshot || (sensorReading
        ? {
          temp: sensorReading.temp,
          humidity: sensorReading.humidity,
          soilMoisture: sensorReading.soil_moisture,
        }
        : undefined),
      rulesFired: fuzzyEval?.rulesFired,
      sourceDataset: sensorReading?.sourceDataset,
    },
    health: health || {
      score: 90,
      label: 'Thriving',
      emoji: '🌿',
      color: 'emerald',
      breakdown: { consistencyPoints: 30, punctualityPoints: 30, adherencePoints: 30 },
    },
    pourDaysOfWeek: plant.pourDaysOfWeek || [1],
    isWateredToday: isWatered,
    canWaterNow: canWater,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Plants</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Send Reminder Email Button */}
          <button
            onClick={handleSendReminder}
            disabled={isSendingReminder}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
            title="Dispatch email reminder with exact ml, fuzzy words & crisp values"
          >
            <Mail className="w-4 h-4" />
            <span>{isSendingReminder ? 'Sending...' : 'Send Reminder Email'}</span>
          </button>

          {/* Delete Plant Profile Button */}
          <button
            onClick={() => setShowDeleteModal(true)}
            className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
            title="Delete Plant Profile"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-300 rounded-2xl text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Hero Plant Banner */}
      <div className="glass-card px-5 py-4 rounded-3xl relative overflow-hidden border border-stone-200/80 dark:border-stone-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-100 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/40 border border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-center text-3xl shadow-sm select-none shrink-0">
              {plant.emoji || '🌿'}
            </div>
            <div className="space-y-0.5">
              <h1 className="text-2xl font-black text-stone-900 dark:text-stone-100 leading-tight">
                {plant.name}
              </h1>
              <div className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                Pot: {plant.pot.volumeL} L ({plant.pot.material})
              </div>
            </div>
          </div>

          {/* Compact Horizontal Health Gauge */}
          {health && (
            <div className="shrink-0 bg-white/70 dark:bg-stone-800/70 px-4 py-2.5 rounded-2xl border border-stone-200/60 dark:border-stone-700 flex items-center gap-4">
              <HealthGauge health={health} size="sm" showDetails={false} />
              {health.breakdown && (
                <div className="text-[11px] text-stone-500 dark:text-stone-400 space-y-0.5 border-l border-stone-200 dark:border-stone-700 pl-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Consistency:</span>
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      {Math.round((health.breakdown.consistencyPoints / 40) * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Punctuality:</span>
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      {Math.round((health.breakdown.punctualityPoints / 30) * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Fuzzy Adherence:</span>
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      {Math.round((health.breakdown.adherencePoints / 30) * 100)}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Quick Action Card: Live Fuzzy Suggestion from Dataset 2 Sensors */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {isWatered ? 'Next Scheduled Pour:' : isScheduleDue ? 'Watering Due Now:' : 'Next Scheduled Pour:'}
            </span>
            <span className="text-xs font-black text-stone-900 dark:text-stone-100">
              {nextSchedule
                ? `${new Date(nextSchedule.date).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })} at ${new Date(nextSchedule.date).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
                : 'Today (08:00)'}
            </span>
            <span className="text-xs text-stone-500">
              (Care circle: {caretakers.length} friends notified)
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-800 dark:text-emerald-200 font-mono">
              {currentSuggestedMl} ml
            </span>
            <span className="text-sm font-semibold text-emerald-700/80 dark:text-emerald-400">
              (base: {currentBaseMl} ml)
            </span>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
              Factor z*: {currentFactor}x
            </span>
          </div>

          {/* Live Sensor Snapshot Badges */}
          <div className="flex items-center gap-3 text-xs font-bold pt-0.5 flex-wrap">
            <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400">
              <Sprout className="w-3.5 h-3.5 text-amber-600" />
              Soil: {currentBadge.soilMoisture || '35%'}
            </span>
            <span>&bull;</span>
            <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <Thermometer className="w-3.5 h-3.5 text-rose-500" />
              Temp: {currentBadge.temp || '24°C'}
            </span>
            <span>&bull;</span>
            <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400">
              <Droplets className="w-3.5 h-3.5 text-sky-500" />
              Humidity: {currentBadge.humidity || '50%'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-emerald-900 dark:text-emerald-200 italic font-medium">
              "{fuzzyEval?.reason || nextSchedule?.fuzzyTrace?.reason || 'Calculated via 27-Rule Mamdani Inference'}"
            </span>
            <button
              type="button"
              onClick={() => setShowFuzzyModal(true)}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How?</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isWatered ? (
            <button
              disabled
              className="px-6 py-3 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-extrabold text-xs shadow-xs cursor-not-allowed opacity-90 flex items-center gap-2"
              title="This plant was already watered today! Next schedule is active."
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Today Watered ✓</span>
            </button>
          ) : !canWater ? (
            <button
              disabled
              className="px-6 py-3 rounded-2xl bg-stone-100 dark:bg-stone-800/60 text-stone-400 dark:text-stone-500 border border-stone-200 dark:border-stone-700 font-extrabold text-xs cursor-not-allowed opacity-70 flex items-center gap-2"
              title="Available only on the scheduled watering day (today)."
            >
              <Droplet className="w-4 h-4" />
              <span>Log Water Pour Now</span>
            </button>
          ) : (
            <button
              onClick={() => setShowWaterModal(true)}
              className="px-6 py-3 rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:scale-95 text-white font-extrabold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer"
              title="Click to log pour with fuzzy suggestion"
            >
              <Droplet className="w-4 h-4 fill-white" />
              <span>Log Water Pour Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid: Care Team, Upcoming Schedule & Completion History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Left Column: Care Team & Friend Email Circle */}
        <div className="glass-card p-6 rounded-3xl flex flex-col justify-between gap-4 border border-stone-200/80 dark:border-stone-800 h-full">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                <span>Care Team & Notification Circle</span>
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {caretakers.length + 1} Members
              </span>
            </div>

            {/* Email automation rules overview */}
            <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/60 dark:border-stone-800/80 text-xs text-stone-600 dark:text-stone-300 space-y-2">
              <div className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-emerald-700" />
                <span>Scheduled Friend Reminder Dispatch:</span>
              </div>
              <ul className="space-y-1 text-[11px] list-disc list-inside text-stone-500 dark:text-stone-400">
                <li>
                  Dispatched only on the selected watering date at{' '}
                  <strong>{plant.wateringTime || '08:00'}</strong>.
                </li>
                <li>
                  Includes: <strong>Total Water Quantity in ml</strong>,{' '}
                  <strong>Fuzzy logic explanation in words</strong>, and{' '}
                  <strong>crisp values (z*, Soil Moisture %, Temp °C, Humidity %)</strong>.
                </li>
                <li>
                  Tells friend to click and log in on the application once watered, recording who
                  watered it.
                </li>
              </ul>
            </div>

            {/* Caretakers list */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-700 dark:text-stone-300">
                Active Recipients:
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/60 dark:border-stone-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="font-bold text-stone-900 dark:text-stone-100">Plant Owner</span>
                    <span className="text-stone-400 text-[11px]">(Primary Account)</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    Primary
                  </span>
                </div>

                {caretakers.map((ct) => (
                  <div
                    key={ct._id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/60 dark:border-stone-800 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-teal-500" />
                      <span className="font-bold text-stone-900 dark:text-stone-100">{ct.name}</span>
                      <span className="text-stone-400 text-[11px]">({ct.email})</span>
                    </div>
                    <span className="text-[10px] font-semibold text-stone-500">Friend / Caretaker</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Action button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleSendReminder}
              disabled={isSendingReminder}
              className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>
                {isSendingReminder ? 'Dispatching Reminder...' : 'Send Reminder Email to Friend'}
              </span>
            </button>
          </div>
        </div>

        {/* Right Column: Upcoming Watering Schedule */}
        <div className="glass-card p-6 rounded-3xl flex flex-col gap-4 border border-stone-200/80 dark:border-stone-800 h-full">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Upcoming Watering Schedule</span>
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
              {upcomingSchedules.length} upcoming
            </span>
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
            {upcomingSchedules.length === 0 ? (
              <div className="text-center py-6 space-y-1">
                <p className="text-xs font-semibold text-stone-500">
                  No pending schedules. Plant is on active care blueprint.
                </p>
              </div>
            ) : (
              upcomingSchedules.map((sch) => {
                const schDate = new Date(sch.date);
                const countdown = getDaysLeftInfo(sch.date);
                const badgeClass =
                  countdown.tone === 'today'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : countdown.tone === 'tomorrow'
                      ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30'
                      : countdown.tone === 'overdue'
                        ? 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30'
                        : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';

                return (
                  <div
                    key={sch._id}
                    className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/60 dark:border-stone-800/80 flex items-center justify-between gap-3 text-xs hover:border-emerald-500/30 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="font-black text-stone-900 dark:text-stone-100 flex items-center gap-2 flex-wrap">
                        <span>
                          {schDate.toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                          at{' '}
                          {schDate.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{countdown.label}</span>
                        </span>
                        <span className="text-[11px] text-stone-500">
                          Assigned: {sch.assignedTo?.name || 'Owner'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right space-y-1 shrink-0">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 block">
                        {sch.suggestedMl} ml{' '}
                        <span className="text-stone-400 text-[10px]">({sch.baseMl} ml)</span>
                      </span>
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] uppercase font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        Pending
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Full Width Bottom Row: Completed Schedules & History */}
        <div className="md:col-span-2 glass-card p-6 rounded-3xl space-y-4 border border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Watering Log & Completion History</span>
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              {logs.length} logged
            </span>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {logs.length === 0 ? (
              <p className="text-xs text-stone-500 text-center py-6">
                No watering logs recorded yet. Water your plant to log the first completion!
              </p>
            ) : (
              logs.map((lg) => {
                const pourDate = new Date(lg.pouredAt);
                const isMissed = lg.status === 'missed';
                const isDelayed = lg.status === 'delayed';
                const cardClass = isMissed
                  ? 'bg-rose-500/5 dark:bg-rose-950/20 border-rose-500/25'
                  : isDelayed
                    ? 'bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/25'
                    : 'bg-emerald-500/5 dark:bg-emerald-950/20 border-emerald-500/20';

                return (
                  <div
                    key={lg._id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${cardClass}`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                        {isMissed ? (
                          <Clock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        ) : isDelayed ? (
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : (
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <span>
                          {pourDate.toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="text-[11px] text-stone-400">
                          ({pourDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-emerald-400/70">
                        {isMissed ? 'Status: ' : 'Watered by: '}
                        <strong className="text-stone-700 dark:text-emerald-300">
                          {lg.personName || lg.pouredBy || 'Sophia Miller'}
                        </strong>
                      </div>
                      {lg.notes && (
                        <div className="text-[11px] text-stone-400 italic">"{lg.notes}"</div>
                      )}
                    </div>

                    <div className="text-right space-y-1">
                      <span
                        className={`font-mono font-bold block ${isMissed
                            ? 'text-rose-600 dark:text-rose-400'
                            : isDelayed
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                      >
                        {lg.amountMl} ml{' '}
                        <span className="text-stone-400 text-[10px]">
                          ({lg.baseAmountMl || plant.baseWaterMl} ml base)
                        </span>
                      </span>
                      {isMissed ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] uppercase font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                          Missed
                        </span>
                      ) : isDelayed ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] uppercase font-black bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                          Delayed
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] uppercase font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          Watered
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Delete Plant Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="glass-card max-w-md w-full p-6 rounded-3xl border border-red-500/30 space-y-4 shadow-2xl animate-in zoom-in-95 bg-white dark:bg-[#07241a]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-500 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-stone-900 dark:text-white">
                  Delete Plant Profile?
                </h3>
                <p className="text-xs text-stone-500 dark:text-emerald-400/80">Permanent removal</p>
              </div>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Are you sure you want to delete{' '}
              <strong className="text-stone-900 dark:text-white font-bold">{plant.name}</strong>?
              This action will permanently remove this plant profile and its historical watering
              records.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePlant}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-red-500/20 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Profile</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Water Now Modal */}
      {plantSummaryForModal && (
        <WaterNowModal
          isOpen={showWaterModal}
          onClose={() => setShowWaterModal(false)}
          plant={plantSummaryForModal}
          onSuccess={() => {
            setWateredJustNow(true);
            fetchDetails();
          }}
        />
      )}

      {/* Fuzzy Explainer Modal */}
      <FuzzyExplainerModal
        isOpen={showFuzzyModal}
        onClose={() => setShowFuzzyModal(false)}
        plantName={plant.name}
        plantEmoji={plant.emoji}
        todaySuggestion={{
          suggestedMl: currentSuggestedMl,
          baseMl: currentBaseMl,
          reason:
            fuzzyEval?.reason ||
            nextSchedule?.fuzzyTrace?.reason ||
            'Calculated via 27-Rule Mamdani Inference',
          fuzzyFactor: currentFactor,
          badge: currentBadge,
          shouldSkipOrMinimal: currentFactor < 0.4,
          verbalSuggestion: currentVerbal,
          crispBracketText: currentCrispText,
          sensorSnapshot: fuzzyEval?.sensorSnapshot || (sensorReading
            ? {
              temp: sensorReading.temp,
              humidity: sensorReading.humidity,
              soilMoisture: sensorReading.soil_moisture,
            }
            : undefined),
          rulesFired: fuzzyEval?.rulesFired || [],
          sourceDataset: sensorReading?.sourceDataset,
        }}
      />

      {/* EMAIL CONFIRMATION MODAL */}
      {emailConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-stone-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-5 shadow-2xl relative animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto text-2xl font-bold shadow-inner">
                ✓
              </div>
              <h2 className="text-xl font-black text-stone-900 dark:text-stone-100">
                Watering Reminder Delivered!
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                The watering instructions and fuzzy logic evaluation were pushed to your friend's inbox.
              </p>
            </div>

            {/* Recipient Details */}
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs space-y-1">
              <div className="text-[10px] uppercase font-black tracking-wider text-emerald-800 dark:text-emerald-300">
                Delivered To:
              </div>
              <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 flex-wrap">
                {emailConfirmation.recipients.map((em) => (
                  <span
                    key={em}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 font-mono text-[11px] flex items-center gap-1"
                  >
                    <span>{em}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Content Included in the Email */}
            <div className="p-4 bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 rounded-2xl space-y-3 text-xs">
              <div className="text-[10px] uppercase font-black text-stone-500 dark:text-stone-400">
                Contents Included in the Notification:
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-stone-200 dark:border-stone-700">
                <span className="text-stone-600 dark:text-stone-400">Total Water Quantity:</span>
                <span className="text-sm font-black text-emerald-700 dark:text-emerald-300 font-mono">
                  {emailConfirmation.suggestedMl} ml
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-stone-200 dark:border-stone-700">
                <span className="text-stone-600 dark:text-stone-400">Fuzzy Logic Multiplier:</span>
                <span className="font-bold text-stone-800 dark:text-stone-200 font-mono">
                  {emailConfirmation.crispFactor?.toFixed(2)}x
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-stone-200 dark:border-stone-700">
                <span className="text-stone-600 dark:text-stone-400">Botanical Suggestion:</span>
                <span className="font-bold text-emerald-800 dark:text-emerald-300">
                  {emailConfirmation.verbalSuggestion}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-stone-600 dark:text-stone-400 block font-semibold">
                  Fuzzy Logic Reasoning:
                </span>
                <p className="text-[11px] text-stone-600 dark:text-stone-300 italic bg-white dark:bg-stone-800 p-2.5 rounded-xl border border-stone-200 dark:border-stone-700">
                  "{emailConfirmation.reason}"
                </p>
              </div>
              <div className="pt-1 text-[11px] text-stone-500 dark:text-stone-400">
                A direct login link was included so your friend can log into the app and record the watering action under their name.
              </div>
            </div>

            {/* Done button */}
            <button
              type="button"
              onClick={() => setEmailConfirmation(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              Done & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
