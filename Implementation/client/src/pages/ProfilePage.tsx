import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { apiRequest } from '../api/client.js';
import {
  Check,
  Clock,
  Globe,
  ArrowLeft,
  Plus,
  Mail,
  Users,
  Trash2,
  AlertCircle,
} from 'lucide-react';

interface ProfilePageProps {
  onBack: () => void;
  onNavigateToPlants?: () => void;
}

interface CaretakerItem {
  _id: string;
  plantId: string;
  plantName: string;
  plantEmoji: string;
  name: string;
  email: string;
}

interface PlantOption {
  id: string;
  name: string;
  emoji: string;
}

const COMMON_TIMEZONES = [
  'UTC',
  'Europe/Zurich',
  'Europe/Berlin',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
];

export const ProfilePage: React.FC<ProfilePageProps> = ({ onBack, onNavigateToPlants }) => {
  const { user, updateProfile } = useAuth();

  // Profile preferences
  const [name, setName] = useState(user?.name || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'Europe/Zurich');
  const [reminderTime, setReminderTime] = useState(user?.reminderTime || '08:00');
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Edit your email section
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [emailNotice, setEmailNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Friends / Care Circle emails section
  const [caretakers, setCaretakers] = useState<CaretakerItem[]>([]);
  const [plantOptions, setPlantOptions] = useState<PlantOption[]>([]);
  const [isLoadingFriends, setIsLoadingFriends] = useState(true);
  const [friendEdits, setFriendEdits] = useState<Record<string, { name: string; email: string }>>({});
  const [savingFriendId, setSavingFriendId] = useState<string | null>(null);
  const [friendNotice, setFriendNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add friend form state
  const [selectedPlantId, setSelectedPlantId] = useState('');
  const [newFriendName, setNewFriendName] = useState('');
  const [newFriendEmail, setNewFriendEmail] = useState('');
  const [isAddingFriend, setIsAddingFriend] = useState(false);

  useEffect(() => {
    if (user?.email) {
      setEmailInput(user.email);
    }
    if (user?.name) {
      setName(user.name);
    }
  }, [user]);

  const fetchCaretakers = async () => {
    try {
      setIsLoadingFriends(true);
      const res = await apiRequest<{ caretakers: CaretakerItem[]; plants: PlantOption[] }>('/auth/caretakers');
      setCaretakers(res.caretakers || []);
      setPlantOptions(res.plants || []);
      if (res.plants && res.plants.length > 0 && !selectedPlantId) {
        setSelectedPlantId(res.plants[0].id);
      }
      const initialEdits: Record<string, { name: string; email: string }> = {};
      (res.caretakers || []).forEach((ct) => {
        initialEdits[ct._id] = { name: ct.name, email: ct.email };
      });
      setFriendEdits(initialEdits);
    } catch (err) {
      console.warn('Could not load Care Circle friends:', err);
    } finally {
      setIsLoadingFriends(false);
    }
  };

  useEffect(() => {
    fetchCaretakers();
  }, []);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await updateProfile({ name, timezone, reminderTime });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Error updating profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateUserEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setEmailNotice({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    try {
      setIsSavingEmail(true);
      setEmailNotice(null);
      await updateProfile({ email: cleaned });
      setEmailNotice({ type: 'success', text: `Your email was updated to ${cleaned}!` });
      setTimeout(() => setEmailNotice(null), 5000);
    } catch (err: any) {
      setEmailNotice({ type: 'error', text: err.message || 'Failed to update email address.' });
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleUpdateFriend = async (ctId: string) => {
    const edited = friendEdits[ctId];
    if (!edited || !edited.email.trim() || !edited.email.includes('@')) {
      setFriendNotice({ type: 'error', text: 'Please enter a valid friend email address.' });
      return;
    }
    try {
      setSavingFriendId(ctId);
      setFriendNotice(null);
      const res = await apiRequest<{ message: string; caretaker: CaretakerItem }>(`/auth/caretakers/${ctId}`, {
        method: 'PUT',
        body: JSON.stringify({ name: edited.name.trim(), email: edited.email.trim().toLowerCase() }),
      });
      setCaretakers((prev) =>
        prev.map((ct) =>
          ct._id === ctId ? { ...ct, name: res.caretaker.name, email: res.caretaker.email } : ct
        )
      );
      setFriendNotice({ type: 'success', text: res.message || 'Friend email updated!' });
      setTimeout(() => setFriendNotice(null), 4000);
    } catch (err: any) {
      setFriendNotice({ type: 'error', text: err.message || 'Failed to update friend email.' });
    } finally {
      setSavingFriendId(null);
    }
  };

  const handleDeleteFriend = async (ctId: string) => {
    try {
      setSavingFriendId(ctId);
      setFriendNotice(null);
      await apiRequest(`/auth/caretakers/${ctId}`, { method: 'DELETE' });
      setCaretakers((prev) => prev.filter((ct) => ct._id !== ctId));
      setFriendNotice({ type: 'success', text: 'Friend removed from Care Circle.' });
      setTimeout(() => setFriendNotice(null), 4000);
    } catch (err: any) {
      setFriendNotice({ type: 'error', text: err.message || 'Failed to remove friend.' });
    } finally {
      setSavingFriendId(null);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlantId) {
      setFriendNotice({ type: 'error', text: 'Please select a plant first.' });
      return;
    }
    if (!newFriendEmail.trim() || !newFriendEmail.includes('@')) {
      setFriendNotice({ type: 'error', text: 'Please enter a valid friend email address.' });
      return;
    }
    try {
      setIsAddingFriend(true);
      setFriendNotice(null);
      const res = await apiRequest<{ caretaker: CaretakerItem; message: string }>('/auth/caretakers', {
        method: 'POST',
        body: JSON.stringify({
          plantId: selectedPlantId,
          name: newFriendName.trim() || 'Friend',
          email: newFriendEmail.trim().toLowerCase(),
        }),
      });
      setCaretakers((prev) => [...prev, res.caretaker]);
      setFriendEdits((prev) => ({
        ...prev,
        [res.caretaker._id]: { name: res.caretaker.name, email: res.caretaker.email },
      }));
      setNewFriendName('');
      setNewFriendEmail('');
      setFriendNotice({ type: 'success', text: res.message });
      setTimeout(() => setFriendNotice(null), 4000);
    } catch (err: any) {
      setFriendNotice({ type: 'error', text: err.message || 'Failed to add friend.' });
    } finally {
      setIsAddingFriend(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-stone-900">
              Profile & Email Settings
            </h1>
            <p className="text-xs text-stone-500">
              Manage your personal preferences, email ID, and Care Circle friend recipients.
            </p>
          </div>
        </div>

        {onNavigateToPlants && (
          <button
            type="button"
            onClick={onNavigateToPlants}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Plant</span>
          </button>
        )}
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700" />
          <span>Profile preferences saved successfully!</span>
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleProfileSubmit} className="glass-card p-6 sm:p-8 rounded-2xl space-y-5 border border-stone-200">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 border-b border-stone-200 pb-3">
          <span>Personal Preferences</span>
        </h2>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Full Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-stone-400" />
              <span>Timezone</span>
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              <span>Default Reminder Time</span>
            </label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
          {onNavigateToPlants ? (
            <button
              type="button"
              onClick={onNavigateToPlants}
              className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-100 text-xs font-semibold cursor-pointer"
            >
              Go to Add Plant
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
          >
            {isSaving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>

      {/* Edit Your Email & Care Circle Friends' Mail IDs */}
      <div className="glass-card p-6 sm:p-8 rounded-2xl space-y-6 border border-stone-200">
        {/* Edit Your Email Section */}
        <div className="space-y-4">
          <div className="border-b border-stone-200 pb-3">
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-700" />
              <span>Edit Your Email Address</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Update the primary email ID where you receive watering reminders.
            </p>
          </div>

          <form onSubmit={handleUpdateUserEmail} className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              placeholder="your.email@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="flex-1 px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              disabled={isSavingEmail}
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer shadow-2xs disabled:opacity-50"
            >
              {isSavingEmail ? 'Updating...' : 'Update Email'}
            </button>
          </form>

          {emailNotice && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                emailNotice.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border border-red-200 text-red-900'
              }`}
            >
              {emailNotice.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{emailNotice.text}</span>
            </div>
          )}
        </div>

        {/* Friends' Mail IDs Section */}
        <div className="pt-4 border-t border-stone-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                <span>Friends' Email Addresses (Care Circle)</span>
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Edit or manage friend mail IDs included across your plants.
              </p>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {caretakers.length} Included
            </span>
          </div>

          {friendNotice && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                friendNotice.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border border-red-200 text-red-900'
              }`}
            >
              {friendNotice.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{friendNotice.text}</span>
            </div>
          )}

          {isLoadingFriends ? (
            <div className="text-xs text-stone-400 py-4 text-center">Loading friends list...</div>
          ) : caretakers.length === 0 ? (
            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500 text-center">
              No friends included yet. Add a friend's email below to include them in watering reminders.
            </div>
          ) : (
            <div className="space-y-2.5">
              {caretakers.map((ct) => {
                const editState = friendEdits[ct._id] || { name: ct.name, email: ct.email };
                const hasChanged =
                  editState.name.trim() !== ct.name ||
                  editState.email.trim().toLowerCase() !== ct.email.toLowerCase();

                return (
                  <div
                    key={ct._id}
                    className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        <span>{ct.plantEmoji}</span>
                        <span>{ct.plantName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteFriend(ct._id)}
                        disabled={savingFriendId === ct._id}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Remove friend"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Friend Name"
                        value={editState.name}
                        onChange={(e) =>
                          setFriendEdits((prev) => ({
                            ...prev,
                            [ct._id]: { ...editState, name: e.target.value },
                          }))
                        }
                        className="sm:w-36 px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-semibold text-stone-900"
                      />
                      <input
                        type="email"
                        placeholder="friend@example.com"
                        value={editState.email}
                        onChange={(e) =>
                          setFriendEdits((prev) => ({
                            ...prev,
                            [ct._id]: { ...editState, email: e.target.value },
                          }))
                        }
                        className="flex-1 px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-medium text-stone-900"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateFriend(ct._id)}
                        disabled={savingFriendId === ct._id || !hasChanged}
                        className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                      >
                        {savingFriendId === ct._id ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Friend Row */}
          {plantOptions.length > 0 && (
            <form onSubmit={handleAddFriend} className="pt-3 border-t border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-700">Add a Friend's Email ID:</div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={selectedPlantId}
                  onChange={(e) => setSelectedPlantId(e.target.value)}
                  className="sm:col-span-3 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-800"
                >
                  {plantOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.emoji} {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Friend Name"
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  className="sm:col-span-3 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900"
                />
                <input
                  type="email"
                  required
                  placeholder="Friend Email ID"
                  value={newFriendEmail}
                  onChange={(e) => setNewFriendEmail(e.target.value)}
                  className="sm:col-span-4 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-900"
                />
                <button
                  type="submit"
                  disabled={isAddingFriend}
                  className="sm:col-span-2 px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
