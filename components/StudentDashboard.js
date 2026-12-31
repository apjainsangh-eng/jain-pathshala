'use client';

import { sessionFetch } from '@/lib/sessionFetch';
import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useLanguage } from './LanguageContext';
import { usePathshala } from './PathshalaContext';
import Toasts from './Toast';
import { Toran, Lotus, IconBubble, TONES } from './Decor';
import YearCharts from './charts/YearCharts';
import ProfilePage from './student/ProfilePage';
import ProfileReminder from './student/ProfileReminder';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Edit2,
  Flame,
  HelpCircle,
  Home,
  Info,
  Loader,
  LogOut,
  Medal,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  Trophy,
  TrendingUp,
  Users,
  X as CloseIcon,
  Zap,
  Sparkles,
  UserCircle,
  ChevronUp,
  TrendingDown,
  BarChart3,
  ArrowRight,
  XCircle,
  Eye,
} from 'lucide-react';

// Import Achievement Components
import StudentAchievementPage, {
  calculateAchievementProgress,
  calculateTotalXP,
  getUserLevel,
  MONTHLY_ACHIEVEMENTS,
  XP_VALUES,
  DEFAULT_WORKING_DAYS,
  AchievementDetailModal,
  ACHIEVEMENT_COLORS,
  LEVELS,
} from './Student_achievement';

// ============================================
// CONFIGURATION & CONSTANTS
// ============================================

const API_BASE = '/api';
const DEFAULT_DATE_OPTIONS = { day: 'numeric', month: 'long', year: 'numeric' };

// Page Navigation
const PAGES = {
  HOME: 'home',
  STATS: 'stats',
  HISTORY: 'history',
  PENDING: 'pending',
  PROFILE: 'profile',
};

// Motivational Quotes
const QUOTES = [
  { text: "અહિંસા પરમો ધર્મઃ", meaning: "Non-violence is the supreme religion", emoji: "🙏", lang: "Sanskrit" },
  { text: "ક્ષમા વીરસ્ય ભૂષણમ્", meaning: "Forgiveness is the ornament of the brave", emoji: "💪", lang: "Sanskrit" },
  { text: "જીવો જીવસ્ય જીવનમ્", meaning: "Live and let live", emoji: "🌱", lang: "Sanskrit" },
  { text: "પરસ્પરોપગ્રહો જીવાનામ્", meaning: "Souls render service to one another", emoji: "🤝", lang: "Sanskrit" },
  { text: "ધર્મ એ જ શ્રેષ્ઠ મિત્ર છે", meaning: "Dharma is the best friend", emoji: "🙏", lang: "Gujarati" },
  { text: "સત્ય બોલો, પ્રિય બોલો", meaning: "Speak truth, speak pleasantly", emoji: "💬", lang: "Gujarati" },
  { text: "જ્ઞાન જ શક્તિ છે", meaning: "Knowledge is power", emoji: "📚", lang: "Gujarati" },
  { text: "મહેનતનો કોઈ વિકલ્પ નથી", meaning: "There is no substitute for hard work", emoji: "⭐", lang: "Gujarati" },
];

// ============================================
// HELPER UTILITIES
// ============================================

/** Count non-Sunday weekdays between two dates (inclusive) */
const countWeekdaysExcludingSundays = (startDate, endDate) => {
  let count = 0;
  const d = new Date(startDate);
  d.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  while (d <= end) {
    if (d.getDay() !== 0) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
};

/** Calculate days since last visit, excluding Sundays */
const daysSinceLastVisit = (attendanceHistory) => {
  if (!attendanceHistory || attendanceHistory.length === 0) return null;
  const sortedDates = attendanceHistory
    .map(r => r.date)
    .sort((a, b) => new Date(b) - new Date(a));
  const lastDate = new Date(sortedDates[0]);
  lastDate.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (lastDate.getTime() === today.getTime()) return 0;
  let count = 0;
  const d = new Date(lastDate);
  d.setDate(d.getDate() + 1);
  while (d <= today) {
    if (d.getDay() !== 0) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
};

/** Get absence message based on count */
const getAbsenceMessage = (absentDays, t) => {
  if (absentDays === 0) return { text: t('abs_perfect'), tone: 'positive' };
  if (absentDays <= 2) return { text: t('abs_great'), tone: 'good' };
  if (absentDays <= 5) return { text: t('abs_warn').replace('{n}', absentDays), tone: 'warning' };
  if (absentDays <= 10) return { text: t('abs_urgent').replace('{n}', absentDays), tone: 'urgent' };
  return { text: t('abs_critical').replace('{n}', absentDays), tone: 'critical' };
};

const coerceToDate = (input) => {
  if (input instanceof Date) return new Date(input.getTime());
  if (typeof input === 'number') return new Date(input);
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const isoLike = trimmed.length <= 10 ? `${trimmed}T00:00:00` : trimmed;
    const parsed = new Date(isoLike);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
};

export const formatLocalDateString = (input = new Date()) => {
  const parsed = coerceToDate(input);
  if (!parsed) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const formatDateIn = (input, options = DEFAULT_DATE_OPTIONS) => {
  const parsed = coerceToDate(input);
  if (!parsed) return '';
  return parsed.toLocaleDateString('en-IN', { ...DEFAULT_DATE_OPTIONS, ...options });
};

const getGreeting = (t) => {
  const hour = new Date().getHours();
  if (hour < 5) return { text: t('good_night'), emoji: '🌙', period: 'night' };
  if (hour < 12) return { text: t('good_morning'), emoji: '🌅', period: 'morning' };
  if (hour < 17) return { text: t('good_afternoon'), emoji: '☀️', period: 'afternoon' };
  if (hour < 21) return { text: t('good_evening'), emoji: '🌆', period: 'evening' };
  return { text: t('good_night'), emoji: '🌙', period: 'night' };
};

const getMotivationalMessage = (streak, attendance, gathas, t) => {
  if (streak >= 7) return { text: t('mot_streak_fire'), type: "streak" };
  if (attendance >= 50) return { text: t('mot_high_att'), type: "attendance" };
  if (gathas >= 25) return { text: t('mot_high_gatha'), type: "gatha" };
  if (streak >= 3) return { text: t('mot_streak_ok'), type: "streak" };
  if (attendance >= 10) return { text: t('mot_att_ok'), type: "attendance" };
  return { text: t('mot_start'), type: "motivation" };
};

// ============================================
// USER SWITCHER COMPONENT
// ============================================

const UserSwitcher = ({ groupMembers, activeUser, loggedInUser, onSwitch, isLoading }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useLanguage();

  if (!groupMembers || groupMembers.length <= 1) {
    return null;
  }

  const activeUserData = groupMembers.find(m => m._id === activeUser?._id || m.id === activeUser?.id || m.username === activeUser?.username) || activeUser;
  const isViewingOther = (activeUser?.username || activeUser?.name) !== (loggedInUser?.username || loggedInUser?.name);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isLoading}
        className={`w-full flex items-center justify-between gap-2 p-3 rounded-2xl border-2 transition-all ${
          isViewingOther
            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-300'
            : 'bg-white border-orange-200'
        } shadow-sm active:scale-[0.99]`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md flex-shrink-0 ${
            isViewingOther
              ? 'bg-gradient-to-br from-blue-400 to-indigo-500'
              : 'bg-gradient-to-br from-orange-400 to-amber-500'
          }`}>
            {(activeUserData?.name || activeUserData?.username || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="text-left min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-gray-800 text-sm truncate">
                {activeUserData?.name || activeUserData?.username}
              </p>
              {isViewingOther && (
                <span className="text-xs bg-blue-500 text-white px-2 py-0.5 rounded-full animate-pulse flex-shrink-0">
                  {t('viewing')}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500">
              {groupMembers.length} {t('members_tap')}
            </p>
          </div>
        </div>
        <div className={`p-2 rounded-lg transition-colors flex-shrink-0 ${isOpen ? 'bg-orange-100' : 'bg-gray-100'}`}>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-gray-600" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-600" />
          )}
        </div>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border-2 border-orange-200 shadow-xl z-50 overflow-hidden animate-in slide-in-from-top-2 duration-200">
            <div className="p-2 bg-orange-50 border-b border-orange-200">
              <p className="text-xs font-bold text-orange-800 flex items-center gap-2">
                <Users className="w-3 h-3" />
                {t('switch_account')}
              </p>
            </div>
            <div className="max-h-60 overflow-y-auto">
              {groupMembers.map((member) => {
                const memberUsername = member.username || member.name;
                const activeUsername = activeUser?.username || activeUser?.name;
                const loggedInUsername = loggedInUser?.username || loggedInUser?.name;
                const isActive = memberUsername === activeUsername;
                const isLoggedIn = memberUsername === loggedInUsername;

                return (
                  <button
                    key={memberUsername}
                    onClick={() => {
                      onSwitch(member);
                      setIsOpen(false);
                    }}
                    disabled={isLoading}
                    className={`w-full flex items-center gap-3 p-3 transition-all ${
                      isActive
                        ? 'bg-orange-100'
                        : 'hover:bg-gray-50 active:bg-gray-100'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md flex-shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-br from-orange-400 to-amber-500'
                        : 'bg-gradient-to-br from-gray-400 to-gray-500'
                    }`}>
                      {(member.name || member.username || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <p className="font-bold text-gray-800 text-sm truncate">
                        {member.name || member.username}
                      </p>
                      <p className="text-xs text-gray-500">
                        {member.username}
                        {isLoggedIn && ` • ${t('you_suffix')}`}
                      </p>
                    </div>
                    {isActive && (
                      <CheckCircle className="w-5 h-5 text-orange-500 flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="p-2 bg-gray-50 border-t border-gray-200">
              <p className="text-xs text-gray-500 text-center">
                💡 {t('member_tip')}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ============================================
// REUSABLE COMPONENTS
// ============================================

const ConfirmationModal = ({ title, message, onConfirm, onCancel, confirmText, confirmColor = "red" }) => {
  const { t } = useLanguage();
  if (!title) return null;

  return (
    <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-4 sm:p-6 animate-in zoom-in duration-200 my-auto">
        <div className="flex items-center mb-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-yellow-100 flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
            <AlertTriangle className="w-6 h-6 sm:w-7 sm:h-7 text-yellow-500" />
          </div>
          <div className="min-w-0">
            <h4 className="text-base sm:text-lg font-bold text-gray-800 truncate">{title}</h4>
            <p className="text-xs sm:text-sm text-gray-500">{t('cannot_undo')}</p>
          </div>
        </div>
        <p className="text-gray-600 mb-4 sm:mb-6 text-sm bg-gray-50 p-3 rounded-xl">{message}</p>
        <div className="flex gap-2 sm:gap-3">
          <button
            onClick={onCancel}
            className="flex-1 px-3 sm:px-4 py-3 bg-gray-100 text-gray-700 font-bold rounded-2xl active:scale-[0.98] transition-transform text-sm sm:text-base"
          >
            {t('cancel')}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 px-3 sm:px-4 py-3 ${confirmColor === 'red' ? 'bg-red-500' : 'bg-orange-500'} text-white font-bold rounded-2xl active:scale-[0.98] transition-transform shadow-lg text-sm sm:text-base`}
          >
            {confirmText || t('delete_btn')}
          </button>
        </div>
      </div>
    </div>
  );
};

const LangToggleButton = () => {
  const { t, toggleLang } = useLanguage();
  return (
    <button
      onClick={toggleLang}
      className="bg-orange-50 text-orange-600 border border-orange-200 px-2 sm:px-3 py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm active:scale-[0.98] transition-transform"
    >
      {t('lang_toggle')}
    </button>
  );
};

const StreakDisplay = ({ streak, maxStreak }) => {
  const { t } = useLanguage();
  const getStreakInfo = (s) => {
    if (s >= 30) return { label: t('streak_legendary'), tone: 'kesar', emoji: '🔥' };
    if (s >= 14) return { label: t('streak_amazing'), tone: 'rose', emoji: '⚡' };
    if (s >= 7) return { label: t('streak_great'), tone: 'lilac', emoji: '✨' };
    if (s >= 3) return { label: t('streak_good'), tone: 'mint', emoji: '🌟' };
    if (s >= 1) return { label: t('streak_started'), tone: 'sky', emoji: '🚀' };
    return { label: t('streak_start_today'), tone: 'sun', emoji: '💪' };
  };

  const info = getStreakInfo(streak);
  const tone = TONES[info.tone];

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <IconBubble icon={Flame} tone={info.tone} size="lg" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-500">{t('streak_current')}</p>
          <p className="leading-none mt-1">
            <span className="text-4xl font-extrabold text-gray-900 tabular-nums">{streak}</span>
            <span className="text-sm font-semibold text-gray-500 ml-1.5">{t('days')}</span>
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-base font-bold ${tone.text}`}>{info.emoji} {info.label}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-gray-600 bg-chandan-100 rounded-full px-2.5 py-1">
            <Trophy className="w-3 h-3 text-amber-500" /> {t('streak_best')}: {maxStreak}
          </p>
        </div>
      </div>
    </div>
  );
};

const QuickStatCard = ({ icon: Icon, value, label, color, sublabel }) => {
  const colorClasses = {
    green: 'bg-green-50 border-green-200 text-green-600',
    purple: 'bg-purple-50 border-purple-200 text-purple-600',
    blue: 'bg-blue-50 border-blue-200 text-blue-600',
    orange: 'bg-orange-50 border-orange-200 text-orange-600',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-600',
  };

  return (
    <div className={`rounded-2xl p-3 sm:p-4 border-2 ${colorClasses[color]} shadow-sm`}>
      <div className="flex items-center justify-between mb-2">
        <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
        {sublabel && (
          <span className={`text-xs px-2 py-0.5 rounded-full bg-white/80 font-bold`}>
            {sublabel}
          </span>
        )}
      </div>
      <p className="text-2xl sm:text-3xl font-bold text-gray-800">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
};

const HelpTooltip = ({ text }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-1 text-gray-400 hover:text-gray-600"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute z-50 bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-48 p-2 bg-gray-800 text-white text-xs rounded-lg shadow-lg">
            {text}
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-800" />
          </div>
        </>
      )}
    </div>
  );
};

// ============================================
// ABSENCE AWARENESS CARD
// ============================================

const AbsenceAwarenessCard = ({ attendanceHistory, todayMarked, heldDays, todayIso }) => {
  const { t } = useLanguage();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthStart = new Date(currentYear, currentMonth, 1);
  const todayDate = new Date(currentYear, currentMonth, now.getDate());
  const presentDates = new Set(
    attendanceHistory
      .filter(r => {
        const d = new Date(r.date);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      })
      .map(r => r.date)
  );
  // Working days = days the pathshala really held class before today, plus today once this student
  // is marked (today is never "absent" while there is still time to mark). Without the list from the
  // server it falls back to every day except Sundays.
  let workingCount;
  let presentCount;
  if (Array.isArray(heldDays)) {
    const counted = new Set(heldDays.filter(d => d < todayIso));
    if (todayMarked) counted.add(todayIso);
    workingCount = counted.size;
    presentCount = [...counted].filter(d => presentDates.has(d)).length;
  } else {
    const totalWeekdays = countWeekdaysExcludingSundays(monthStart, todayDate);
    presentCount = presentDates.size;
    workingCount = todayMarked ? totalWeekdays : Math.max(totalWeekdays - (now.getDay() !== 0 ? 1 : 0), 0);
  }
  const noDays = workingCount === 0;
  const absentDays = Math.max(workingCount - presentCount, 0);
  const absenceInfo = getAbsenceMessage(absentDays, t);
  const attendancePercentage = workingCount > 0 ? Math.round((presentCount / workingCount) * 100) : 0;
  // Status colour lives in the icon, the bar and the message chip; the card stays white
  const toneName = noDays ? 'sky' : absentDays === 0 ? 'mint' : absentDays <= 2 ? 'sky' : absentDays <= 5 ? 'sun' : 'rose';
  const tone = TONES[toneName];

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 card-animate card-animate-3">
      <div className="flex items-center gap-3 mb-4">
        <IconBubble icon={absentDays === 0 ? CheckCircle : TrendingDown} tone={toneName} />
        <span className="font-bold text-base text-gray-900 flex-1">{t('att_tracker')}</span>
        <span className="text-2xl">{noDays ? '🌱' : absentDays === 0 ? '🌟' : absentDays <= 2 ? '👍' : absentDays <= 5 ? '⚠️' : '🚨'}</span>
      </div>

      <div className="flex items-end gap-4 mb-3">
        <div className="flex-shrink-0">
          <p className="text-4xl sm:text-5xl font-extrabold text-gray-900 number-pop leading-none tabular-nums">{absentDays}</p>
          <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-1">{t('att_days_absent')}</p>
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-600 mb-1.5">
            <span>{presentCount} {t('att_present')}</span>
            <span>{workingCount} {t('att_working_days')}</span>
          </div>
          <div className="h-3 bg-chandan-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full progress-animate ${tone.bar}`}
              style={{ width: `${attendancePercentage}%` }}
            />
          </div>
          <p className={`text-xs font-bold mt-1 text-right ${tone.text}`}>{noDays ? '—' : `${attendancePercentage}%`}</p>
        </div>
      </div>

      <div className={`rounded-2xl p-3 ${tone.soft}`}>
        <p className={`text-sm font-semibold ${tone.text}`}>{noDays ? t('att_no_days') : absenceInfo.text}</p>
        <p className="text-xs text-gray-500 mt-1">{t(Array.isArray(heldDays) ? 'att_held_note' : 'att_sundays_note')}</p>
      </div>
    </div>
  );
};

// ============================================
// MONTHLY WEEK STRIP
// ============================================

const MonthlyWeekStrip = ({ attendanceHistory, todayIso, heldDays }) => {
  const { t } = useLanguage();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const stripRef = useRef(null);
  const presentDates = useMemo(() => {
    const set = new Set();
    attendanceHistory.forEach(r => {
      const d = new Date(r.date);
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        set.add(r.date);
      }
    });
    return set;
  }, [attendanceHistory, currentYear, currentMonth]);
  useEffect(() => {
    if (stripRef.current) {
      const todayEl = stripRef.current.querySelector('[data-today="true"]');
      if (todayEl) {
        todayEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }, []);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(currentYear, currentMonth, day);
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isSunday = date.getDay() === 0;
    const isToday = dateStr === todayIso;
    const isFuture = date > now;
    const isPresent = presentDates.has(dateStr);
    // Absent = a past day the pathshala really held class and this student wasn't marked. Today is never
    // absent (there is still time to mark), and days with no pathshala stay neutral.
    const wasHeld = Array.isArray(heldDays) ? heldDays.includes(dateStr) : !isSunday;
    const isAbsent = !isFuture && !isPresent && dateStr < todayIso && wasHeld;
    days.push({ day, dateStr, isSunday, isToday, isFuture, isPresent, isAbsent, dayName: dayNames[date.getDay()] });
  }

  return (
    <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-orange-200 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm sm:text-base">
          <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
          {t('month_glance')}
        </h3>
        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-bold">
          {new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' })}
        </span>
      </div>
      <div ref={stripRef} className="flex gap-1.5 overflow-x-auto pb-2 week-strip-scroll">
        {days.map(d => (
          <div
            key={d.day}
            data-today={d.isToday ? "true" : "false"}
            className={`day-cell flex-shrink-0 w-9 sm:w-10 flex flex-col items-center rounded-lg p-1 sm:p-1.5 text-center cursor-default
              ${d.isToday ? 'ring-2 ring-orange-400 ring-offset-1' : ''}
              ${d.isPresent ? 'bg-gradient-to-b from-green-400 to-green-500 text-white shadow-md' : ''}
              ${d.isAbsent ? 'bg-gradient-to-b from-red-100 to-red-200 text-red-600' : ''}
              ${d.isSunday && !d.isPresent && !d.isAbsent ? 'bg-gray-100 text-gray-400' : ''}
              ${d.isFuture && !d.isSunday ? 'bg-gray-50 text-gray-300' : ''}
              ${!d.isPresent && !d.isAbsent && !d.isSunday && !d.isFuture ? 'bg-gray-50 text-gray-400' : ''}
            `}
          >
            <span className="text-[9px] sm:text-[10px] font-medium leading-tight">{d.dayName}</span>
            <span className="text-xs sm:text-sm font-bold leading-tight">{d.day}</span>
            <span className="text-[10px] leading-tight">
              {d.isPresent ? '✓' : d.isAbsent ? '✗' : d.isSunday ? '—' : ''}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-3 sm:gap-4 mt-2 text-xs flex-wrap">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-gradient-to-b from-green-400 to-green-500" />
          <span className="text-gray-500">{t('present')}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-gradient-to-b from-red-100 to-red-200" />
          <span className="text-gray-500">{t('absent')}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-gray-100" />
          <span className="text-gray-500">{t('sunday')}</span>
        </div>
      </div>
    </div>
  );
};

// ============================================
// LAST VISIT / ACTIVITY SUMMARY CARD
// ============================================

const LastVisitCard = ({ attendanceHistory, gathaEntries, currentStreak, statsForCurrentMonth, onGoToStats }) => {
  const { t } = useLanguage();
  const daysSince = daysSinceLastVisit(attendanceHistory);
  const lastVisitInfo = useMemo(() => {
    if (!attendanceHistory || attendanceHistory.length === 0) return null;
    const sorted = [...attendanceHistory].sort((a, b) => new Date(b.date) - new Date(a.date));
    const lastDate = sorted[0]?.date;
    if (!lastDate) return null;
    const dayGathas = gathaEntries.filter(g => {
      const gDate = g.created_at ? new Date(g.created_at).toISOString().split('T')[0] : null;
      return gDate === lastDate;
    });
    const totalGathasOnDay = dayGathas.reduce((sum, g) => sum + (g.total_gatha || 0), 0);
    return { date: lastDate, gathaCount: totalGathasOnDay, gathaDetails: dayGathas };
  }, [attendanceHistory, gathaEntries]);
  const nextMilestone = useMemo(() => {
    const monthlyAtt = statsForCurrentMonth?.monthlyAttendance || 0;
    const milestones = [4, 10, 20, 25];
    for (const m of milestones) {
      if (monthlyAtt < m) return { target: m, remaining: m - monthlyAtt, label: m === 4 ? 'Week Regular' : m === 10 ? 'Dedicated Student' : m === 20 ? 'Star Student' : 'Perfect Month' };
    }
    return null;
  }, [statsForCurrentMonth]);

  if (!lastVisitInfo) return null;

  return (
    <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-indigo-200 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm sm:text-base">
          <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500" />
          {t('your_activity')}
        </h3>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-3 bg-indigo-50 rounded-xl p-3 border border-indigo-200">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-200 rounded-xl flex items-center justify-center flex-shrink-0">
            <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-700" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-gray-800 text-sm">{t('last_visited')}</p>
            <p className="text-xs text-gray-500">
              {new Date(lastVisitInfo.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              {daysSince !== null && daysSince > 0 && (
                <span className={`ml-2 font-bold ${daysSince > 3 ? 'text-red-500' : 'text-orange-500'}`}>
                  ({t('days_ago').replace('{n}', daysSince).replace('{day}', t('days'))})
                </span>
              )}
              {daysSince === 0 && <span className="ml-2 font-bold text-green-500">({t('today_mark')})</span>}
            </p>
          </div>
          {lastVisitInfo.gathaCount > 0 && (
            <div className="text-right flex-shrink-0">
              <p className="text-lg font-bold text-purple-600">{lastVisitInfo.gathaCount}</p>
              <p className="text-xs text-gray-400">gathas</p>
            </div>
          )}
        </div>
        {nextMilestone && (
          <button
            onClick={onGoToStats}
            className="w-full flex items-center gap-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-3 border border-green-200 active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-200 rounded-xl flex items-center justify-center flex-shrink-0">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-green-700" />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="font-bold text-gray-800 text-sm">{t('next_badge')}: {nextMilestone.label}</p>
              <p className="text-xs text-green-600">
                {t('days_to_unlock').replace('{n}', nextMilestone.remaining).replace('{day}', t('days'))}
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-green-500 flex-shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================
// PAGE TRANSITION WRAPPER
// ============================================

const PageTransitionWrapper = ({ pageKey, children }) => {
  const [animClass, setAnimClass] = useState('page-enter');
  const prevKeyRef = useRef(pageKey);
  useEffect(() => {
    if (prevKeyRef.current !== pageKey) {
      setAnimClass('page-enter');
      prevKeyRef.current = pageKey;
    }
  }, [pageKey]);
  return (
    <div key={pageKey} className={animClass}>
      {children}
    </div>
  );
};

// ============================================
// LEVEL DETAILS MODAL
// ============================================

const LevelDetailsModal = ({ isOpen, onClose, currentXP, xpBreakdown, userLevel, stats }) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const allLevels = LEVELS || [
    { level: 1, name: 'Beginner', minXP: 0, icon: '🌱' },
    { level: 2, name: 'Learner', minXP: 50, icon: '📚' },
    { level: 3, name: 'Student', minXP: 150, icon: '✨' },
    { level: 4, name: 'Scholar', minXP: 300, icon: '⭐' },
    { level: 5, name: 'Expert', minXP: 500, icon: '🏆' },
    { level: 6, name: 'Master', minXP: 800, icon: '👑' },
    { level: 7, name: 'Guru', minXP: 1200, icon: '🔱' },
    { level: 8, name: 'Legend', minXP: 2000, icon: '💎' },
  ];

  return (
    <div
      className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-50 overflow-y-auto"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-4 sm:p-5 text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-t-3xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white/20 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl flex-shrink-0">
                  {userLevel.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-bold">{t('level_progress')}</h3>
                  <p className="text-sm opacity-80">{t('xp_journey')}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors flex-shrink-0"
              >
                <CloseIcon size={24} />
              </button>
            </div>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            <div className="p-4 bg-gradient-to-r from-indigo-50 to-purple-50 border-b">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm text-gray-600">{t('current_level')}</p>
                  <p className="text-xl sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl">{userLevel.icon}</span>
                    {userLevel.name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">{t('total_xp')}</p>
                  <p className="text-2xl sm:text-3xl font-bold text-indigo-600">{currentXP}</p>
                </div>
              </div>

              {userLevel.nextLevel && (
                <div className="bg-white rounded-xl p-3 border border-indigo-200">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-gray-600">Next: {userLevel.nextLevel.name} {userLevel.nextLevel.icon}</span>
                    <span className="font-bold text-indigo-600">{userLevel.xpToNextLevel - userLevel.xpInCurrentLevel} XP needed</span>
                  </div>
                  <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-400 to-purple-500 rounded-full transition-all duration-500"
                      style={{ width: `${userLevel.progressToNext * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-b">
              <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2 text-sm sm:text-base">
                <Zap className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                {t('how_earned_xp')}
              </h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-200">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-green-200 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-green-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-800 text-sm">Attendance</p>
                      <p className="text-xs text-gray-500">{stats?.monthlyAttendance || 0} days × {XP_VALUES.attendance} XP</p>
                    </div>
                  </div>
                  <p className="font-bold text-green-600 text-sm flex-shrink-0">+{(stats?.monthlyAttendance || 0) * XP_VALUES.attendance} XP</p>
                </div>

                <div className="flex items-center justify-between p-3 bg-purple-50 rounded-xl border border-purple-200">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-purple-200 rounded-lg flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-purple-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-800 text-sm">New Gathas</p>
                      <p className="text-xs text-gray-500">{stats?.monthlyNewGathas || 0} × {XP_VALUES.new_gatha || 2} XP</p>
                    </div>
                  </div>
                  <p className="font-bold text-purple-600 text-sm flex-shrink-0">+{(stats?.monthlyNewGathas || 0) * (XP_VALUES.new_gatha || 2)} XP</p>
                </div>

                {(xpBreakdown?.other > 0 || stats?.monthlyOtherXP > 0) && (
                  <div className="flex items-center justify-between p-3 bg-orange-50 rounded-xl border border-orange-200">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 bg-orange-200 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-orange-700" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 text-sm">Other Activities</p>
                        <p className="text-xs text-gray-500">Special activities this month</p>
                      </div>
                    </div>
                    <p className="font-bold text-orange-600 text-sm flex-shrink-0">+{xpBreakdown?.other || 0} XP</p>
                  </div>
                )}

                <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-xl border border-yellow-200">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-yellow-200 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-800 text-sm">Achievements</p>
                      <p className="text-xs text-gray-500">Badges unlocked</p>
                    </div>
                  </div>
                  <p className="font-bold text-yellow-600 text-sm flex-shrink-0">+{xpBreakdown?.achievements || 0} XP</p>
                </div>
              </div>
            </div>

            <div className="p-4">
              <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2 text-sm sm:text-base">
                <TrendingUp className="w-5 h-5 text-blue-500 flex-shrink-0" />
                {t('all_levels')}
              </h4>
              <div className="space-y-2">
                {allLevels.map((level, index) => {
                  const isCurrentLevel = level.level === userLevel.level;
                  const isUnlocked = currentXP >= level.minXP;
                  const isNext = !isUnlocked && (index === 0 || currentXP >= allLevels[index - 1].minXP);

                  return (
                    <div
                      key={level.level}
                      className={`flex items-center justify-between p-2 sm:p-3 rounded-xl border-2 transition-all ${
                        isCurrentLevel
                          ? 'bg-gradient-to-r from-indigo-100 to-purple-100 border-indigo-400 shadow-md'
                          : isUnlocked
                          ? 'bg-green-50 border-green-200'
                          : isNext
                          ? 'bg-blue-50 border-blue-300 border-dashed'
                          : 'bg-gray-50 border-gray-200 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0 ${
                          isCurrentLevel ? 'bg-indigo-200' : isUnlocked ? 'bg-green-200' : 'bg-gray-200'
                        }`}>
                          {level.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                            <p className="font-bold text-gray-800 text-sm">Lv.{level.level} {level.name}</p>
                            {isCurrentLevel && (
                              <span className="text-xs bg-indigo-500 text-white px-1.5 py-0.5 rounded">YOU</span>
                            )}
                            {isNext && (
                              <span className="text-xs bg-blue-500 text-white px-1.5 py-0.5 rounded">NEXT</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">
                            {level.minXP === 0 ? t('starting_level') : `${level.minXP} XP`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        {isUnlocked ? (
                          <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 text-green-500" />
                        ) : (
                          <p className="text-xs sm:text-sm font-bold text-gray-400">
                            {level.minXP - currentXP} XP
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 bg-gray-50 border-t rounded-b-3xl">
            <button
              onClick={onClose}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold py-3 sm:py-3.5 rounded-xl active:scale-[0.98] transition-transform shadow-lg text-sm sm:text-base"
            >
              {t('got_it')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// LEADERBOARD COMPONENT (WITH YEAR/MONTH PROPS)
// ============================================

const LeaderboardSection = ({ currentUserId, currentUserName, year, month }) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('attendance');
  const [leaderboardData, setLeaderboardData] = useState({ attendanceLeaders: [], gathaLeaders: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLeaderboard = useCallback(async () => {
    const token = localStorage.getItem('jainPathshalaToken');
    setIsLoading(true);
    setError(null);

    try {
      const startOfMonth = new Date(year, month - 1, 1);
      const endOfMonth = new Date(year, month, 0);

      let res = await sessionFetch(
        `${API_BASE}/leaderboard?startDate=${formatLocalDateString(startOfMonth)}&endDate=${formatLocalDateString(endOfMonth)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.ok) {
        const data = await res.json();
        setLeaderboardData(data);
      } else {
        res = await sessionFetch(
          `${API_BASE}/analytics/leaderboard?startDate=${formatLocalDateString(startOfMonth)}&endDate=${formatLocalDateString(endOfMonth)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.ok) {
          const data = await res.json();
          setLeaderboardData({
            attendanceLeaders: data.attendanceLeaders || data.topAttendance || [],
            gathaLeaders: data.gathaLeaders || data.topGathas || [],
          });
        } else {
          throw new Error('Could not load leaderboard data');
        }
      }
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
      setError('Unable to load leaderboard');
    } finally {
      setIsLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const getRankIcon = (rank) => {
    switch (rank) {
      case 1: return <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />;
      case 2: return <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />;
      case 3: return <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />;
      default: return <span className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center text-xs sm:text-sm font-bold text-gray-500">#{rank}</span>;
    }
  };

  const getRankBg = (rank, isCurrentUser) => {
    if (isCurrentUser) return 'bg-gradient-to-r from-orange-100 to-amber-100 border-orange-400';
    switch (rank) {
      case 1: return 'bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-300';
      case 2: return 'bg-gray-50 border-gray-300';
      case 3: return 'bg-amber-50 border-amber-300';
      default: return 'bg-white border-gray-200';
    }
  };

  const getRankEmoji = (rank) => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return '';
    }
  };

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const attendanceLeaders = leaderboardData?.attendanceLeaders || [];
  const gathaLeaders = leaderboardData?.gathaLeaders || [];

  return (
    <div className="bg-white rounded-2xl border-2 border-blue-200 shadow-sm overflow-hidden">
      <div className="p-4 flex items-center gap-3">
        <IconBubble icon={Trophy} tone="sun" />
        <div className="flex-1 min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-gray-900">Leaderboard</h3>
          <p className="text-xs font-semibold text-gray-500">{monthNames[month - 1]} {year}</p>
        </div>
        <button
          onClick={fetchLeaderboard}
          disabled={isLoading}
          aria-label="Refresh"
          className="p-2.5 bg-chandan-100 text-kesar-700 rounded-xl"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex p-2 bg-gray-100 gap-2">
        <button
          onClick={() => setActiveTab('attendance')}
          className={`flex-1 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1 sm:gap-2 ${
            activeTab === 'attendance' ? 'bg-green-500 text-white shadow-lg' : 'text-gray-600 bg-white'
          }`}
        >
          <Calendar className="w-3 h-3 sm:w-4 sm:h-4" /> {t('attendance_label')}
        </button>
        <button
          onClick={() => setActiveTab('gatha')}
          className={`flex-1 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1 sm:gap-2 ${
            activeTab === 'gatha' ? 'bg-purple-500 text-white shadow-lg' : 'text-gray-600 bg-white'
          }`}
        >
          <BookOpen className="w-3 h-3 sm:w-4 sm:h-4" /> {t('new_gathas')}
        </button>
      </div>

      <div className="p-3 sm:p-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-8">
            <RefreshCw className="w-8 h-8 sm:w-10 sm:h-10 animate-spin text-blue-500 mb-3" />
            <p className="text-gray-500 text-sm">Loading leaderboard...</p>
          </div>
        ) : error ? (
          <div className="text-center py-8">
            <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">{error}</p>
            <button
              onClick={fetchLeaderboard}
              className="mt-3 px-4 py-2 bg-blue-100 text-blue-700 rounded-xl font-medium text-sm"
            >
              Try Again
            </button>
          </div>
        ) : activeTab === 'attendance' ? (
          attendanceLeaders.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 font-medium text-sm">No data for {monthNames[month - 1]} {year}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {attendanceLeaders.slice(0, 5).map((user, index) => {
                const odometer = user.userId || user._id || user.id || user.username;
                const isCurrentUser = odometer === currentUserId || user.name === currentUserName || user.username === currentUserId;
                const rank = index + 1;

                return (
                  <div
                    key={odometer || index}
                    className={`flex items-center justify-between p-2 sm:p-3 rounded-xl border-2 transition-all ${getRankBg(rank, isCurrentUser)}`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {getRankIcon(rank)}
                        <span className="text-base sm:text-lg">{getRankEmoji(rank)}</span>
                      </div>
                      <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center text-white font-bold shadow-md flex-shrink-0 text-sm">
                        {(user.name || user.username || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 text-sm flex items-center gap-1 sm:gap-2 flex-wrap">
                          <span className="truncate">{user.name || user.username}</span>
                          {isCurrentUser && (
                            <span className="text-xs bg-orange-500 text-white px-1.5 py-0.5 rounded animate-pulse flex-shrink-0">You</span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500">{user.totalAttendance || user.count || 0} days present</p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xl sm:text-2xl font-bold text-green-600">{user.totalAttendance || user.count || 0}</p>
                      <p className="text-xs text-gray-400">days</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          gathaLeaders.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 font-medium text-sm">No data for {monthNames[month - 1]} {year}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {gathaLeaders.slice(0, 5).map((user, index) => {
                const odometer = user.userId || user._id || user.id || user.username;
                const isCurrentUser = odometer === currentUserId || user.name === currentUserName || user.username === currentUserId;
                const rank = index + 1;

                return (
                  <div
                    key={odometer || index}
                    className={`flex items-center justify-between p-2 sm:p-3 rounded-xl border-2 transition-all ${getRankBg(rank, isCurrentUser)}`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {getRankIcon(rank)}
                        <span className="text-base sm:text-lg">{getRankEmoji(rank)}</span>
                      </div>
                      <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-purple-400 to-purple-600 rounded-full flex items-center justify-center text-white font-bold shadow-md flex-shrink-0 text-sm">
                        {(user.name || user.username || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 text-sm flex items-center gap-1 sm:gap-2 flex-wrap">
                          <span className="truncate">{user.name || user.username}</span>
                          {isCurrentUser && (
                            <span className="text-xs bg-orange-500 text-white px-1.5 py-0.5 rounded animate-pulse flex-shrink-0">You</span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500">{user.totalGathas || user.count || 0} new gathas</p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xl sm:text-2xl font-bold text-purple-600">{user.totalGathas || user.count || 0}</p>
                      <p className="text-xs text-gray-400">gathas</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      <div className="px-3 sm:px-4 pb-3 sm:pb-4">
        <div className="bg-blue-50 rounded-xl p-2 sm:p-3 border border-blue-200">
          <p className="text-xs text-blue-700 text-center">
            <Sparkles className="w-3 h-3 inline mr-1" />
            Leaderboard updates when you change month/year 🌟
          </p>
        </div>
      </div>
    </div>
  );
};

// Read-only dropdown for student Other tab (no add/delete)
function StudentOtherDropdown({ value, onChange, options, doneTodayNames }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectedOpt = options.find(o => o.name === value);

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 border-2 border-orange-200 rounded-xl text-sm bg-white font-medium text-gray-700 focus:outline-none focus:border-orange-400"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className={`flex-1 text-left truncate ${!value ? 'text-gray-400' : ''}`}>
            {value || 'Select activity…'}
          </span>
          {selectedOpt?.xpPoints > 0 && (
            <span className="text-xs font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full shrink-0">
              +{selectedOpt.xpPoints} XP
            </span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 ml-2 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border-2 border-orange-200 rounded-xl shadow-lg overflow-hidden">
          {options.map(opt => {
            const done = doneTodayNames?.includes(opt.name);
            return (
              <button key={opt.id || opt.name} type="button"
                onClick={() => { if (!done) { onChange(opt.name); setOpen(false); } }}
                disabled={done}
                className={`w-full flex items-center justify-between px-4 py-3 text-sm ${
                  done
                    ? 'opacity-50 cursor-not-allowed bg-gray-50'
                    : value === opt.name
                    ? 'bg-orange-100 text-orange-700 font-semibold hover:bg-orange-100'
                    : 'text-gray-700 hover:bg-orange-50'
                }`}>
                <span>{opt.name}</span>
                <div className="flex items-center gap-1.5">
                  {opt.xpPoints > 0 && !done && (
                    <span className="text-xs font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">
                      +{opt.xpPoints} XP
                    </span>
                  )}
                  {done && (
                    <span className="text-xs font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3" /> Done today
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          <button type="button"
            onClick={() => { onChange('Other'); setOpen(false); }}
            className={`w-full text-left px-4 py-3 text-sm hover:bg-orange-50 border-t border-orange-100 ${value === 'Other' ? 'bg-orange-100 text-orange-700 font-semibold' : 'text-gray-500'}`}>
            Other (free text)
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================
// GATHA ENTRY MODAL
// ============================================

// Next gatha after the last one recorded: "1-3" -> "4", "7" -> "8"; anything else -> ''
const nextGathaAfter = (which) => {
  const nums = String(which || '').match(/\d+/g);
  return nums ? String(Number(nums[nums.length - 1]) + 1) : '';
};

const GathaEntryModal = ({ isOpen, onClose, onSubmit, isSubmitting, editData, activeUserName, todayGathas, recentEntries = [] }) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState(() => {
    if (editData?.type === 'revision') return 'revision';
    if (editData?.type && editData.type !== 'new' && editData.type !== 'revision') return 'other';
    return 'new';
  });
  const [otherSubTypes, setOtherSubTypes] = useState([]);
  const [selectedOtherSubType, setSelectedOtherSubType] = useState('');
  const [customActivityDescription, setCustomActivityDescription] = useState('');
  const [form, setForm] = useState({
    sutraName: editData?.sutra_name || '',
    whichGatha: editData?.which_gatha || '',
    totalGatha: editData?.total_gatha?.toString() || '',
  });

  useEffect(() => {
    if (!isOpen) return;
    const token = localStorage.getItem('jainPathshalaToken');
    sessionFetch(`${API_BASE}/activity-types`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setOtherSubTypes(data); })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (editData) {
      setActiveTab(editData.type === 'revision' ? 'revision' : (editData.type === 'new' || !editData.type) ? 'new' : 'other');
      setCustomActivityDescription(editData.customActivityDescription || '');
      setSelectedOtherSubType(editData.activityTypeName || '');
      setForm({
        sutraName: editData.sutra_name || '',
        whichGatha: editData.which_gatha || '',
        totalGatha: editData.total_gatha?.toString() || '',
      });
    } else {
      setActiveTab('new');
      setCustomActivityDescription('');
      setSelectedOtherSubType('');
      setForm({ sutraName: '', whichGatha: '', totalGatha: '' });
    }
  }, [editData]);

  if (!isOpen) return null;

  const handleSubmit = () => {
    const isOther = activeTab === 'other';
    const selectedType = isOther
      ? otherSubTypes.find(t => t.name === selectedOtherSubType)
      : null;
    onSubmit({
      type: isOther ? 'other' : activeTab,
      activityTypeName: activeTab === 'new' ? 'New Learning' : activeTab === 'revision' ? 'Revision' : (selectedOtherSubType || 'Other'),
      customActivityDescription: isOther && selectedOtherSubType === 'Other' ? customActivityDescription : null,
      xpPoints: selectedType?.xpPoints || 0,
      sutra_name: isOther ? '' : form.sutraName,
      which_gatha: isOther ? '' : form.whichGatha,
      total_gatha: isOther ? 0 : Number(form.totalGatha),
    });
  };

  // Names of Other-type activities already submitted today (approved or pending)
  const doneTodayNames = (todayGathas || [])
    .filter(g => g.type !== 'new' && g.type !== 'revision' && g.activityTypeName && g.activityTypeName !== 'Other')
    .map(g => g.activityTypeName);

  const isOtherValid = activeTab !== 'other' || (
    selectedOtherSubType &&
    (selectedOtherSubType !== 'Other' || customActivityDescription.trim()) &&
    !doneTodayNames.includes(selectedOtherSubType)
  );
  const isValid = activeTab === 'other'
    ? isOtherValid
    : (form.sutraName && form.whichGatha && form.totalGatha);
  const commonSutras = ['નવકાર', 'પંચ પરમેષ્ઠી', 'લોગસ્સ', 'ઉવસગ્ગહરં', 'ભક્તામર'];
  // The student's own recent sutras first (newest first), each remembering where they reached
  const lastBySutra = {};
  [...recentEntries]
    .filter((e) => e.sutra_name && (e.type === 'new' || e.type === 'revision'))
    .sort((a, b) => String(b.created_at || b.date || '').localeCompare(String(a.created_at || a.date || '')))
    .forEach((e) => { if (!lastBySutra[e.sutra_name]) lastBySutra[e.sutra_name] = e; });
  const mySutras = Object.keys(lastBySutra).slice(0, 4);
  const sutraChips = [...mySutras, ...commonSutras.filter((c) => !mySutras.includes(c))];
  const pickSutra = (sutra) => {
    const last = lastBySutra[sutra];
    setForm((f) => ({
      ...f,
      sutraName: sutra,
      // New learning continues from where they stopped; revision keeps what they typed
      whichGatha: activeTab === 'new' && last && !f.whichGatha ? nextGathaAfter(last.which_gatha) : f.whichGatha,
    }));
  };
  const count = Number(form.totalGatha) || 0;
  const setCount = (n) => setForm((f) => ({ ...f, totalGatha: n > 0 ? String(n) : '' }));

  const headerGradient = activeTab === 'new'
    ? 'bg-gradient-to-r from-purple-500 to-indigo-600'
    : activeTab === 'revision'
    ? 'bg-gradient-to-r from-blue-500 to-cyan-600'
    : 'bg-gradient-to-r from-orange-500 to-amber-500';

  return (
    <div
      className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-50 overflow-y-auto"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className={`p-4 sm:p-5 text-white rounded-t-3xl ${headerGradient}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-bold">{editData ? t('edit_entry') : t('add_gatha_title')}</h3>
                  <p className="text-xs sm:text-sm opacity-80">
                    {activeUserName ? `${t('for_user')}: ${activeUserName}` : t('record_progress')}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors flex-shrink-0"
              >
                <CloseIcon size={24} />
              </button>
            </div>
          </div>

          {!editData && (
            <div className="flex p-2 bg-gray-100 gap-1.5">
              <button
                onClick={() => setActiveTab('new')}
                className={`flex-1 py-2.5 sm:py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1 sm:gap-2 ${
                  activeTab === 'new' ? 'bg-purple-500 text-white shadow-lg' : 'text-gray-600 bg-white'
                }`}
              >
                <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> {t('new_learning')}
              </button>
              <button
                onClick={() => setActiveTab('revision')}
                className={`flex-1 py-2.5 sm:py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1 sm:gap-2 ${
                  activeTab === 'revision' ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-600 bg-white'
                }`}
              >
                <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5" /> {t('revision')}
              </button>
              <button
                onClick={() => setActiveTab('other')}
                className={`flex-1 py-2.5 sm:py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1 sm:gap-2 ${
                  activeTab === 'other' ? 'bg-orange-500 text-white shadow-lg' : 'text-gray-600 bg-white'
                }`}
              >
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" /> {t('other_tab')}
              </button>
            </div>
          )}

          {/* Other tab — custom dropdown + conditional description */}
          {activeTab === 'other' && !editData && (
            <div className="px-4 sm:px-5 pt-4 space-y-3">
              <div>
                <label className="text-sm font-bold text-gray-700 mb-2 block">{t('other_subtype_label')}</label>
                <StudentOtherDropdown
                  value={selectedOtherSubType}
                  onChange={v => { setSelectedOtherSubType(v); setCustomActivityDescription(''); }}
                  options={otherSubTypes.filter(at => !['New Learning', 'Revision', 'Other'].includes(at.name))}
                  doneTodayNames={doneTodayNames}
                />
              </div>
              {selectedOtherSubType === 'Other' && (
                <div>
                  <label className="text-sm font-bold text-gray-700 mb-2 block">{t('describe_activity_label')}</label>
                  <textarea
                    value={customActivityDescription}
                    onChange={e => setCustomActivityDescription(e.target.value.slice(0, 500))}
                    placeholder={t('describe_activity_placeholder')}
                    rows={3}
                    className="w-full px-4 py-3 border-2 border-orange-200 rounded-xl focus:border-orange-400 focus:outline-none text-sm font-medium resize-none"
                  />
                  <p className="text-xs text-gray-400 text-right mt-1">{customActivityDescription.length}/500</p>
                </div>
              )}
            </div>
          )}

          {activeTab !== 'other' && <div className="max-h-[60vh] overflow-y-auto p-4 sm:p-5 space-y-5">
            <div>
              <label className="text-sm font-bold text-gray-700 mb-2 block flex items-center gap-2">
                {t('sutra_name')}
                <HelpTooltip text={t('sutra_help')} />
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {sutraChips.map((sutra) => (
                  <button
                    key={sutra}
                    type="button"
                    onClick={() => pickSutra(sutra)}
                    className={`px-3 py-2 rounded-full text-sm font-semibold transition-all border ${
                      form.sutraName === sutra
                        ? 'bg-kumkum-600 text-white border-kumkum-600 shadow'
                        : mySutras.includes(sutra)
                          ? 'bg-kesar-50 text-kesar-800 border-kesar-200 hover:bg-kesar-100'
                          : 'bg-chandan-100 text-gray-700 border-chandan-300 hover:bg-chandan-200'
                    }`}
                  >
                    {mySutras.includes(sutra) && <span className="mr-1">↻</span>}
                    {sutra}
                    {mySutras.includes(sutra) && lastBySutra[sutra]?.which_gatha && (
                      <span className="ml-1 text-[11px] opacity-75">({lastBySutra[sutra].which_gatha})</span>
                    )}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={form.sutraName}
                onChange={(e) => setForm({ ...form, sutraName: e.target.value })}
                className="w-full px-4 py-3.5 bg-chandan-50 border-2 border-chandan-300 rounded-2xl focus:border-kumkum-500 focus:bg-white focus:outline-none text-base font-medium"
                placeholder={t('sutra_placeholder')}
              />
            </div>

            <div>
              <label className="text-sm font-bold text-gray-700 mb-2 block flex items-center gap-2">
                {t('which_gatha')}
                <HelpTooltip text={t('gatha_help')} />
              </label>
              <input
                type="text"
                value={form.whichGatha}
                onChange={(e) => setForm({ ...form, whichGatha: e.target.value })}
                className="w-full px-4 py-3.5 bg-chandan-50 border-2 border-chandan-300 rounded-2xl focus:border-kumkum-500 focus:bg-white focus:outline-none text-base font-medium"
                placeholder={t('which_gatha_placeholder')}
              />
            </div>

            <div>
              <label className="text-sm font-bold text-gray-700 mb-2 block flex items-center gap-2">
                {t('total_count')}
                <HelpTooltip text={t('total_help')} />
              </label>
              <div className="flex items-center gap-3 mb-3">
                <button
                  type="button"
                  onClick={() => setCount(Math.max(0, count - 1))}
                  className="w-12 h-12 rounded-2xl bg-chandan-100 border border-chandan-300 text-2xl font-bold text-kumkum-700 active:scale-95"
                  aria-label="−1"
                >−</button>
                <input
                  type="number"
                  inputMode="numeric"
                  value={form.totalGatha}
                  onChange={(e) => setForm({ ...form, totalGatha: e.target.value })}
                  className="flex-1 min-w-0 h-12 text-center text-2xl font-bold border-2 border-chandan-300 rounded-2xl focus:border-kumkum-500 focus:outline-none tabular-nums"
                  placeholder="0"
                  min="1"
                />
                <button
                  type="button"
                  onClick={() => setCount(count + 1)}
                  className="w-12 h-12 rounded-2xl bg-kumkum-600 text-white text-2xl font-bold active:scale-95 shadow"
                  aria-label="+1"
                >+</button>
              </div>
              <div className="flex gap-2">
                {[1, 3, 5, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setForm({ ...form, totalGatha: num.toString() })}
                    className={`flex-1 py-2.5 sm:py-3 rounded-xl font-bold text-sm transition-all ${
                      form.totalGatha === num.toString()
                        ? 'bg-purple-500 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>}

          <div className="p-4 sm:p-5 border-t bg-gray-50 rounded-b-3xl">
            <div className="flex gap-2 sm:gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl active:scale-[0.98] transition-transform text-sm"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !isValid}
                className={`flex-1 py-3 font-bold rounded-xl text-white shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform text-sm ${
                  activeTab === 'revision' ? 'bg-gradient-to-r from-blue-500 to-blue-600'
                  : activeTab === 'other' ? 'bg-gradient-to-r from-orange-500 to-amber-500'
                  : 'bg-gradient-to-r from-purple-500 to-purple-600'
                }`}
              >
                {isSubmitting ? (
                  <Loader className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
                {editData ? t('save') : t('submit')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// HISTORY PAGE COMPONENT
// ============================================

const HistoryPage = ({ activeUserId }) => {
  const { t } = useLanguage();
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [historyData, setHistoryData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);

  const monthNames = [
    t('month_jan'), t('month_feb'), t('month_mar'), t('month_apr'),
    t('month_may'), t('month_jun'), t('month_jul'), t('month_aug'),
    t('month_sep'), t('month_oct'), t('month_nov'), t('month_dec'),
  ];

  const fetchHistory = useCallback(async (year, month) => {
    setIsLoading(true);
    setError(null);
    const token = localStorage.getItem('jainPathshalaToken');

    try {
      const userParam = activeUserId ? `?studentId=${activeUserId}` : '';
      const url = `${API_BASE}/history/${year}/${month}${userParam}`;
      const res = await sessionFetch(url, { headers: { Authorization: `Bearer ${token}` } });

      if (!res.ok) throw new Error('Failed to load history.');
      const data = await res.json();
      setHistoryData(data);
    } catch (err) {
      setError(err.message || 'Failed to load history.');
      setHistoryData(null);
    } finally {
      setIsLoading(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    fetchHistory(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, fetchHistory]);

  const handleMonthChange = (direction) => {
    let newMonth = selectedMonth + direction;
    let newYear = selectedYear;

    if (newMonth > 12) { newMonth = 1; newYear += 1; }
    else if (newMonth < 1) { newMonth = 12; newYear -= 1; }

    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();

    if (newYear > currentYear || (newYear === currentYear && newMonth > currentMonth)) return;

    setSelectedYear(newYear);
    setSelectedMonth(newMonth);
  };

  const activityData = useMemo(() => historyData?.dailyActivity ?? {}, [historyData?.dailyActivity]);
  const todayIso = formatLocalDateString(today);

  const monthlySummary = useMemo(() => {
    let presentCount = 0, newGathas = 0, revisionGathas = 0, otherActivities = 0;

    Object.entries(activityData).forEach(([_, activity]) => {
      const normalized = activity || {};
      const gathas = normalized.gathas || { new: 0, revision: 0, other: 0 };
      if (normalized.present) presentCount += 1;
      newGathas += Number(gathas.new || 0);
      revisionGathas += Number(gathas.revision || 0);
      otherActivities += Number(gathas.other || 0);
    });

    return { presentDays: presentCount, newGathas, revisionGathas, otherActivities };
  }, [activityData]);

  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const firstDayOfMonth = new Date(selectedYear, selectedMonth - 1, 1).getDay();

  // Count absent weekdays
  const absentWeekdays = useMemo(() => {
    const todayNow = new Date();
    let count = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(selectedYear, selectedMonth - 1, day);
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (date <= todayNow && date.getDay() !== 0) {
        const activity = activityData[dateStr];
        if (!activity?.present) count++;
      }
    }
    return count;
  }, [activityData, daysInMonth, selectedYear, selectedMonth]);

  const renderCalendar = () => {
    const days = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="h-9 sm:h-11" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const activity = activityData[dateStr];
      const isPresent = activity?.present === true;
      const isToday = dateStr === todayIso;
      const isFuture = new Date(dateStr) > today;
      const hasNewRevGathas = (activity?.gathas?.new || 0) + (activity?.gathas?.revision || 0) > 0;
      const hasOtherActivity = (activity?.gathas?.other || 0) > 0;
      const hasAnyGatha = hasNewRevGathas || hasOtherActivity;
      const isClickable = (isPresent || hasAnyGatha) && !isFuture;
      const isSunday = new Date(dateStr).getDay() === 0;
      const isPastWeekday = !isFuture && !isSunday && new Date(dateStr) <= today;
      const isAbsentWeekday = isPastWeekday && !isPresent;

      days.push(
        <button
          key={day}
          onClick={() => isClickable && setSelectedDay({ dateStr, activity })}
          disabled={!isClickable}
          className={`h-9 w-9 sm:h-11 sm:w-11 rounded-lg sm:rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold transition-all ${
            isPresent
              ? 'bg-gradient-to-br from-green-400 to-green-600 text-white shadow-md active:scale-95'
              : hasAnyGatha && !isPresent
              ? 'bg-orange-100 text-orange-700 border-2 border-orange-300 active:scale-95'
              : isToday && !isPresent
              ? 'bg-orange-100 text-orange-600 border-2 border-orange-400 ring-2 ring-orange-200'
              : isSunday
              ? 'bg-red-50 text-red-300'
              : isAbsentWeekday
              ? 'bg-red-100 text-red-500 border border-red-300'
              : isFuture
              ? 'text-gray-200'
              : 'text-gray-400 hover:bg-gray-100'
          }`}
        >
          <div className="relative">
            {isAbsentWeekday && !hasAnyGatha ? <span className="text-red-400">✗</span> : day}
            {hasNewRevGathas && isPresent && (
              <span className="absolute -top-1 -right-2 w-2 h-2 bg-purple-500 rounded-full" />
            )}
            {hasOtherActivity && (
              <span className="absolute -top-1 -right-2 w-2 h-2 bg-orange-500 rounded-full" />
            )}
          </div>
        </button>
      );
    }

    return days;
  };

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 sm:p-4 flex items-start gap-2 sm:gap-3">
        <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-blue-800">
            {activeUserId ? t('viewing_history').replace('{name}', activeUserId) : t('my_history')}
          </p>
          <p className="text-xs text-blue-600 mt-1">
            {t('history_hint')}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-orange-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => handleMonthChange(-1)}
            className="p-2 sm:p-3 rounded-xl bg-orange-50 active:scale-95 transition-transform"
          >
            <ChevronLeft size={20} className="text-orange-600 sm:w-6 sm:h-6" />
          </button>
          <div className="text-center">
            <h3 className="text-lg sm:text-xl font-bold text-gray-800">{monthNames[selectedMonth - 1]} {selectedYear}</h3>
          </div>
          <button
            onClick={() => handleMonthChange(1)}
            disabled={selectedMonth === today.getMonth() + 1 && selectedYear === today.getFullYear()}
            className="p-2 sm:p-3 rounded-xl bg-orange-50 active:scale-95 transition-transform disabled:opacity-40"
          >
            <ChevronRight size={20} className="text-orange-600 sm:w-6 sm:h-6" />
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <RefreshCw className="w-10 h-10 sm:w-12 sm:h-12 animate-spin text-orange-500 mx-auto" />
            <p className="mt-4 text-gray-600 font-medium text-sm sm:text-base">{t('loading_history')}</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4 sm:p-6 text-center">
            <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12 text-red-400 mx-auto mb-3" />
            <p className="text-red-700 font-medium text-sm">{error}</p>
            <button
              onClick={() => fetchHistory(selectedYear, selectedMonth)}
              className="mt-3 px-4 py-2 bg-red-100 text-red-700 rounded-xl font-medium text-sm"
            >
              {t('try_again')}
            </button>
          </div>
        ) : (
          <>
            <div className="bg-gray-50 rounded-xl p-2 sm:p-3 mb-4">
              <div className="grid grid-cols-7 gap-1 mb-2">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <div key={i} className={`h-6 sm:h-8 flex items-center justify-center text-xs font-bold ${i === 0 ? 'text-red-400' : 'text-gray-400'}`}>
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">{renderCalendar()}</div>
            </div>

            <div className="flex items-center justify-center gap-3 sm:gap-4 text-xs mb-4 flex-wrap">
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-gradient-to-br from-green-400 to-green-600" />
                <span className="text-gray-600">{t('present')} ({monthlySummary.presentDays})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-red-100 border border-red-300" />
                <span className="text-gray-600">{t('absent')} ({absentWeekdays})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-red-50 border border-red-200" />
                <span className="text-gray-600">{t('sunday')}</span>
              </div>
              {monthlySummary.otherActivities > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="relative w-4 h-4 sm:w-5 sm:h-5">
                    <div className="w-full h-full rounded-md bg-gradient-to-br from-green-400 to-green-600" />
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-orange-500 rounded-full" />
                  </div>
                  <span className="text-gray-600">Other activity</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <div className="bg-green-50 border-2 border-green-200 rounded-xl p-2 sm:p-3 text-center">
                <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-green-500 mx-auto mb-1" />
                <p className="text-xl sm:text-2xl font-bold text-green-600">{monthlySummary.presentDays}</p>
                <p className="text-xs text-gray-500">{t('present')}</p>
              </div>
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-2 sm:p-3 text-center">
                <XCircle className="w-5 h-5 sm:w-6 sm:h-6 text-red-500 mx-auto mb-1" />
                <p className="text-xl sm:text-2xl font-bold text-red-500">{absentWeekdays}</p>
                <p className="text-xs text-gray-500">{t('absent')}</p>
              </div>
              <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-2 sm:p-3 text-center">
                <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-purple-500 mx-auto mb-1" />
                <p className="text-xl sm:text-2xl font-bold text-purple-600">{monthlySummary.newGathas}</p>
                <p className="text-xs text-gray-500">{t('new_gathas_hist')}</p>
              </div>
              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-2 sm:p-3 text-center">
                <RefreshCw className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 mx-auto mb-1" />
                <p className="text-xl sm:text-2xl font-bold text-blue-600">{monthlySummary.revisionGathas}</p>
                <p className="text-xs text-gray-500">{t('revisions')}</p>
              </div>
              {monthlySummary.otherActivities > 0 && (
                <div className="col-span-2 bg-orange-50 border-2 border-orange-200 rounded-xl p-2 sm:p-3 text-center">
                  <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500 mx-auto mb-1" />
                  <p className="text-xl sm:text-2xl font-bold text-orange-600">{monthlySummary.otherActivities}</p>
                  <p className="text-xs text-gray-500">Other Activities</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Day Detail Modal */}
      {selectedDay && (
        <div
          className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-50 overflow-y-auto"
          onClick={() => setSelectedDay(null)}
        >
          <div className="min-h-full flex items-center justify-center p-4 py-8">
            <div
              className="bg-white rounded-3xl p-4 sm:p-6 w-full max-w-md shadow-2xl animate-in zoom-in duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center flex-shrink-0 ${selectedDay.activity?.present ? 'bg-green-100' : 'bg-orange-100'}`}>
                    {selectedDay.activity?.present
                      ? <Check className="w-6 h-6 sm:w-7 sm:h-7 text-green-600" />
                      : <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-orange-600" />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-gray-800 text-base sm:text-lg">
                      {formatDateIn(selectedDay.dateStr, { weekday: 'short', day: 'numeric', month: 'short' })}
                    </h3>
                    {selectedDay.activity?.present
                      ? <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">{t('present_badge')}</span>
                      : <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-bold">Other Activity</span>}
                  </div>
                </div>
                <button onClick={() => setSelectedDay(null)} className="p-2 bg-gray-100 rounded-xl flex-shrink-0">
                  <CloseIcon size={20} />
                </button>
              </div>

              <div className="space-y-3 max-h-[50vh] overflow-y-auto">
                {(selectedDay.activity.details || []).length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4">{t('no_new_gathas')}</p>
                ) : (
                  (selectedDay.activity.details || []).map((entry, idx) => {
                    const isOtherType = entry.type !== 'new' && entry.type !== 'revision';
                    const typeName = entry.activityTypeName || (entry.type === 'new' ? 'New Learning' : entry.type === 'revision' ? 'Revision' : entry.type);
                    return (
                      <div key={idx} className={`rounded-xl p-3 border ${isOtherType ? 'bg-orange-50 border-orange-200' : 'bg-purple-50 border-purple-200'}`}>
                        <div className="flex items-center justify-between mb-2">
                          <p className={`text-xs font-bold uppercase tracking-wide ${isOtherType ? 'text-orange-600' : 'text-purple-600'}`}>{typeName}</p>
                          {entry.status === 'pending' && (
                            <span className="text-[10px] font-bold bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" /> Pending
                            </span>
                          )}
                        </div>
                        {isOtherType ? (
                          <>
                            {entry.activityTypeName && entry.activityTypeName !== 'Other' && (
                              <p className="text-sm font-semibold text-gray-800">{entry.activityTypeName}</p>
                            )}
                            {entry.customActivityDescription && (
                              <p className="text-sm text-gray-600 italic">"{entry.customActivityDescription}"</p>
                            )}
                            {entry.xpPoints > 0 && (
                              <p className="text-xs font-bold text-orange-600 mt-1">+{entry.xpPoints} XP</p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="text-sm"><strong>{t('sutra_label')}:</strong> {entry.sutra_name}</p>
                            <p className="text-sm"><strong>{t('gatha_label')}:</strong> {entry.which_gatha}</p>
                            <p className={`text-sm font-bold ${isOtherType ? 'text-orange-700' : 'text-purple-700'}`}>{t('count_label')}: {entry.total_gatha}</p>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <button
                onClick={() => setSelectedDay(null)}
                className="w-full mt-4 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold py-3 rounded-xl active:scale-[0.98] transition-transform text-sm sm:text-base"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// PENDING PAGE COMPONENT
// ============================================

const PendingPage = ({ pendingStatus, onRefresh, onEdit, onDelete, isSubmitting }) => {
  const { t } = useLanguage();
  const PendingBadge = ({ status }) => {
    const badges = {
      pending: { className: 'text-yellow-700 bg-yellow-100 border-yellow-200', icon: Clock, label: t('pending_badge') },
      approved: { className: 'text-green-700 bg-green-100 border-green-200', icon: Check, label: t('approved_badge') },
      rejected: { className: 'text-red-700 bg-red-100 border-red-200', icon: CloseIcon, label: t('rejected_badge') },
    };
    const badge = badges[status];
    if (!badge) return null;
    const Icon = badge.icon;
    return (
      <span className={`inline-flex items-center gap-1 font-bold rounded-full border text-xs px-2 py-0.5 ${badge.className}`}>
        <Icon className={`w-3 h-3 ${status === 'pending' ? 'animate-pulse' : ''}`} />
        {badge.label}
      </span>
    );
  };

  const allPending = [
    ...(pendingStatus.attendance?.filter((p) => p.status === 'pending').map((p) => ({ ...p, itemType: 'attendance' })) || []),
    ...(pendingStatus.gatha?.filter((p) => p.status === 'pending').map((p) => ({ ...p, itemType: 'gatha' })) || []),
  ];

  const allRejected = [
    ...(pendingStatus.attendance?.filter((p) => p.status === 'rejected').map((p) => ({ ...p, itemType: 'attendance' })) || []),
    ...(pendingStatus.gatha?.filter((p) => p.status === 'rejected').map((p) => ({ ...p, itemType: 'gatha' })) || []),
  ];

  const totalPendingCount = allPending.length;

  return (
    <div className="space-y-4">
      <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-3 sm:p-4 flex items-start gap-2 sm:gap-3">
        <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-yellow-800">{t('pending_info_title')}</p>
          <p className="text-xs text-yellow-700 mt-1">
            {t('pending_info_desc')}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <IconBubble icon={Clock} tone={totalPendingCount === 0 ? 'mint' : 'sun'} size="lg" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-500">{t('pending_approvals')}</p>
            <p className="text-4xl font-extrabold text-gray-900 leading-none mt-1 tabular-nums">{totalPendingCount}</p>
            <p className={`text-xs font-semibold mt-1 ${totalPendingCount === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
              {totalPendingCount === 0 ? t('all_caught_up_big') : t('items_waiting')}
            </p>
          </div>
          <button
            onClick={onRefresh}
            disabled={isSubmitting}
            aria-label="Refresh"
            className="p-2.5 bg-chandan-100 text-kesar-700 rounded-xl"
          >
            <RefreshCw className={`w-5 h-5 ${isSubmitting ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {totalPendingCount === 0 ? (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border-2 border-green-200 text-center shadow-sm">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10 text-green-500" />
          </div>
          <p className="text-lg sm:text-xl font-bold text-gray-800">{t('all_caught_up_big')}</p>
          <p className="text-sm text-gray-500 mt-2">{t('no_pending_approvals')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-yellow-200 shadow-sm">
          <h3 className="font-bold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2 text-sm sm:text-base">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
            {t('awaiting_approval')}
          </h3>
          <div className="space-y-2 sm:space-y-3">
            {allPending.map((item, index) => (
              <div
                key={index}
                className={`p-3 sm:p-4 rounded-xl border-2 ${
                  item.itemType === 'attendance' ? 'bg-blue-50 border-blue-200' : 'bg-purple-50 border-purple-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 sm:gap-3 min-w-0">
                    <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      item.itemType === 'attendance' ? 'bg-blue-200' : 'bg-purple-200'
                    }`}>
                      {item.itemType === 'attendance' ? (
                        <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-blue-700" />
                      ) : (
                        <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-purple-700" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-800 text-sm">
                        {item.itemType === 'attendance' ? t('attendance_label') : (item.activityTypeName || (item.type === 'new' ? t('gatha_type_new') : t('gatha_type_revision')))}
                      </p>
                      <p className="text-xs sm:text-sm text-gray-600">{formatDateIn(item.date)}</p>
                      {item.itemType === 'gatha' && (
                        <p className="text-xs text-gray-500 mt-1 truncate">
                          {item.sutra_name} • {item.total_gatha} gathas
                        </p>
                      )}
                      {item.itemType === 'gatha' && item.customActivityDescription && (
                        <p className="text-xs text-gray-500 italic truncate">"{item.customActivityDescription}"</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <PendingBadge status="pending" />
                    {item.itemType === 'gatha' && onEdit && onDelete && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => onEdit(item)}
                          className="p-1.5 sm:p-2 bg-blue-100 rounded-lg text-blue-600 active:scale-95 transition-transform"
                        >
                          <Edit2 size={12} className="sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          onClick={() => onDelete(item)}
                          className="p-1.5 sm:p-2 bg-red-100 rounded-lg text-red-600 active:scale-95 transition-transform"
                        >
                          <Trash2 size={12} className="sm:w-3.5 sm:h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {allRejected.length > 0 && (
        <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-red-200 shadow-sm">
          <h3 className="font-bold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2 text-sm sm:text-base">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-red-500" />
            {t('rejected_section')} ({allRejected.length})
          </h3>
          <div className="space-y-2 sm:space-y-3">
            {allRejected.map((item, index) => (
              <div key={index} className="p-3 sm:p-4 rounded-xl bg-red-50 border-2 border-red-200">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-red-200 rounded-lg flex items-center justify-center flex-shrink-0">
                    {item.itemType === 'attendance' ? (
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-red-700" />
                    ) : (
                      <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-red-700" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 text-sm">
                      {item.itemType === 'attendance' ? t('attendance_label') : (item.activityTypeName || (item.type === 'new' ? t('gatha_type_new') : t('gatha_type_revision')))}
                    </p>
                    <p className="text-xs sm:text-sm text-gray-600">{formatDateIn(item.date)}</p>
                    {item.rejection_reason && (
                      <p className="text-xs text-red-600 mt-1 bg-red-100 px-2 py-1 rounded truncate">
                        {t('reason_label')}: {item.rejection_reason}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold rounded-full border text-xs px-2 py-0.5 text-red-700 bg-red-100 border-red-200">
                    <CloseIcon className="w-3 h-3" />
                    {t('rejected_badge')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// RECENT BADGES COMPONENT
// ============================================

const RecentBadges = ({ stats, onBadgeClick }) => {
  const { t } = useLanguage();
  const recentlyUnlocked = useMemo(() => {
    return MONTHLY_ACHIEVEMENTS
      .filter((a) => calculateAchievementProgress(a, stats).unlocked)
      .slice(0, 4);
  }, [stats]);

  if (recentlyUnlocked.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-4 sm:p-6 text-center border-2 border-gray-200">
        <Award className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-2" />
        <p className="text-gray-500 text-sm">{t('no_badges_yet')}</p>
        <p className="text-gray-400 text-xs mt-1">{t('keep_learning')}</p>
      </div>
    );
  }

  return (
    <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2">
      {recentlyUnlocked.map((achievement) => {
        const Icon = achievement.icon;
        const colors = ACHIEVEMENT_COLORS[achievement.color];

        return (
          <button
            key={achievement.id}
            onClick={() => onBadgeClick?.(achievement)}
            className="flex-shrink-0 w-16 sm:w-20 p-2 bg-white rounded-xl border-2 border-gray-200 shadow-sm active:scale-95 transition-transform"
          >
            <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full mx-auto mb-1 flex items-center justify-center bg-gradient-to-br ${colors.bg}`}>
              <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <p className="text-xs font-bold text-gray-800 text-center truncate">{achievement.title}</p>
            <p className="text-xs text-center">{colors.icon}</p>
          </button>
        );
      })}
    </div>
  );
};

// ============================================
// NEXT BADGES COMPONENT
// ============================================

const NextBadges = ({ stats, onBadgeClick }) => {
  const { t } = useLanguage();
  const nextAchievements = useMemo(() => {
    return MONTHLY_ACHIEVEMENTS
      .map((a) => ({ ...a, ...calculateAchievementProgress(a, stats) }))
      .filter((a) => !a.unlocked && a.progress > 0)
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 2);
  }, [stats]);

  if (nextAchievements.length === 0) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-3 sm:p-4 border-2 border-green-200">
      <h4 className="font-bold text-green-800 mb-3 flex items-center gap-2 text-sm sm:text-base">
        <Target className="w-4 h-4 sm:w-5 sm:h-5" />
        {t('almost_there')}
      </h4>
      <div className="space-y-2 sm:space-y-3">
        {nextAchievements.map((achievement) => {
          const Icon = achievement.icon;
          const colors = ACHIEVEMENT_COLORS[achievement.color];

          return (
            <button
              key={achievement.id}
              onClick={() => onBadgeClick?.(achievement)}
              className="w-full flex items-center gap-2 sm:gap-3 bg-white rounded-xl p-2 sm:p-3 border border-green-200 text-left active:scale-[0.98] transition-transform"
            >
              <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center bg-gradient-to-br ${colors.bg} flex-shrink-0`}>
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-gray-800 text-xs sm:text-sm truncate">{achievement.title}</p>
                <p className="text-xs text-gray-500 truncate">({achievement.subtitle})</p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-1.5 sm:h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${colors.bg} rounded-full`}
                      style={{ width: `${achievement.progress * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-500 flex-shrink-0">
                    {achievement.current}/{achievement.target}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================
// MAIN STUDENT DASHBOARD COMPONENT
// Module-level normalizeEntry — no component state needed
const normalizeEntry = (entry) => ({
  id: entry.id ?? entry._id ?? null,
  type: entry.type,
  activityTypeName: entry.activityTypeName ?? null,
  customActivityDescription: entry.customActivityDescription ?? null,
  xpPoints: parseInt(entry.xpPoints) || 0,
  sutra_name: entry.sutra_name ?? entry.sutraName ?? '',
  which_gatha: entry.which_gatha ?? entry.whichGatha ?? '',
  total_gatha: Number(entry.total_gatha ?? entry.totalGatha ?? 0),
  date: entry.date ?? null,
  status: entry.status ?? null,
  created_at: entry.created_at ?? entry.date ?? null,
});

// ============================================

export default function StudentDashboard({ user, onLogout }) {
  const { t } = useLanguage();
  const pathshala = usePathshala();
  const [currentPage, setCurrentPage] = useState(PAGES.HOME);

  // Group/Account Switching States
  const [groupMembers, setGroupMembers] = useState([]);
  const [activeUser, setActiveUser] = useState(user);
  const [isLoadingSwitch, setIsLoadingSwitch] = useState(false);
  const activeUserRef = useRef(activeUser);

  useEffect(() => {
    activeUserRef.current = activeUser;
  }, [activeUser]);

  // Data states
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [gathaEntries, setGathaEntries] = useState([]);
  const [pendingStatus, setPendingStatus] = useState({ attendance: [], gatha: [] });
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Stats
  const [monthlyAttendance, setMonthlyAttendance] = useState(0);
  const [monthlyNewGathas, setMonthlyNewGathas] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0); // Global
  const [maxStreak, setMaxStreak] = useState(0); // Global
  const [workingDays] = useState(DEFAULT_WORKING_DAYS);

  // Selected period for stats
  const [statsMonth, setStatsMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  // UI states
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [showGathaModal, setShowGathaModal] = useState(false);
  const [editingGatha, setEditingGatha] = useState(null);
  const [selectedAchievement, setSelectedAchievement] = useState(null);
  const [showLevelModal, setShowLevelModal] = useState(false);

  const todayIso = formatLocalDateString(new Date());
  const greeting = getGreeting(t);
  const [dailyQuote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)]);

  const activeUsername = activeUser?.username || activeUser?.name;
  const loggedInUsername = user?.username || user?.name;
  const isViewingOther = activeUsername !== loggedInUsername;

  // Inactive students can log in and look at their history, but can't add attendance or gatha
  const [activeUserInactive, setActiveUserInactive] = useState(false);
  // Profile details still to fill for the member being viewed (drives the reminder popup)
  const [profileMissing, setProfileMissing] = useState([]);
  const [monthHeldDays, setMonthHeldDays] = useState(null); // days this month the pathshala held class
  const [niyamEnabled, setNiyamEnabled] = useState(false); // this pathshala has Niyam Yatra (single login tab)
  const [openingNiyam, setOpeningNiyam] = useState(false);
  const [statusVersion, setStatusVersion] = useState(0);
  useEffect(() => {
    if (!activeUsername) return;
    let cancelled = false;
    sessionFetch(`${API_BASE}/student/status?username=${encodeURIComponent(activeUsername)}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('jainPathshalaToken')}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setActiveUserInactive(data.isActive === false);
        setProfileMissing(Array.isArray(data.missingFields) ? data.missingFields : []);
        setMonthHeldDays(Array.isArray(data.monthHeldDays) ? data.monthHeldDays : null);
        setNiyamEnabled(!!data.niyamEnabled);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeUsername, statusVersion]);

  // Opens Niyam Yatra already signed in as this family (no second password), on the member being viewed
  const openNiyam = async () => {
    setOpeningNiyam(true);
    try {
      const res = await sessionFetch(`${API_BASE}/niyam/handoff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('jainPathshalaToken')}` },
        body: JSON.stringify({ selected: activeUsername }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || t('niyam_open_failed'));
      window.location.assign(data.url);
    } catch (err) {
      setGlobalError(err.message || t('niyam_open_failed'));
      setOpeningNiyam(false);
    }
  };

  const handleProfileSaved = (username, newName) => {
    setStatusVersion((v) => v + 1);
    if (!newName) return;
    if (activeUser?.username === username) setActiveUser((u) => ({ ...u, name: newName }));
    setGroupMembers((members) => members.map((m) => (m.username === username ? { ...m, name: newName } : m)));
    if (user?.username === username) {
      try {
        const saved = JSON.parse(localStorage.getItem('jainPathshalaUser') || 'null');
        if (saved) localStorage.setItem('jainPathshalaUser', JSON.stringify({ ...saved, name: newName }));
      } catch { /* ignore */ }
    }
  };

  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  // ============================================
  // FIXED STREAK CALCULATION (SUNDAY-SAFE)
  // ============================================
  const calculateStreak = useCallback((history) => {
    const sortedDates = history
      .map((r) => formatLocalDateString(r.date))
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort((a, b) => new Date(b) - new Date(a));

    if (sortedDates.length === 0) return { current: 0, max: 0 };

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let current = 0;
    let max = 0;
    let tempStreak = 1;
    let streakBroken = false;

    // Check if streak is still active from today
    const lastDate = new Date(sortedDates[0]);
    lastDate.setHours(0, 0, 0, 0);
    const diffFromToday = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));

    if (diffFromToday === 0) {
      streakBroken = false;
    } else if (diffFromToday === 1) {
      streakBroken = false;
    } else if (diffFromToday === 2) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      if (yesterday.getDay() === 0) {
        streakBroken = false; 
      } else {
        streakBroken = true;
      }
    } else {
      streakBroken = true;
    }

    // Count the streak
    for (let i = 0; i < sortedDates.length; i++) {
      if (i === 0) {
        tempStreak = 1;
        if (!streakBroken) current = 1;
        continue;
      }

      const currentDate = new Date(sortedDates[i - 1]);
      const prevDate = new Date(sortedDates[i]);
      const diff = Math.floor((currentDate - prevDate) / (1000 * 60 * 60 * 24));

      if (diff === 1) {
        tempStreak++;
        if (!streakBroken) current = tempStreak;
      } else if (diff === 2) {
        const gapDay = new Date(prevDate);
        gapDay.setDate(gapDay.getDate() + 1);
        if (gapDay.getDay() === 0) {
          tempStreak++;
          if (!streakBroken) current = tempStreak;
        } else {
          max = Math.max(max, tempStreak);
          tempStreak = 1;
          streakBroken = true;
        }
      } else {
        max = Math.max(max, tempStreak);
        tempStreak = 1;
        streakBroken = true;
      }
    }

    max = Math.max(max, tempStreak);
    if (streakBroken) current = 0;

    return { current, max };
  }, []);

  // NEW: Calculate streak ONLY within a specific month
  const calculateMonthlyStats = useCallback((year, month, history, gathas) => {
    // 1. Filter dates for this month
    const monthDates = history
      .map(r => new Date(r.date))
      .filter(d => d.getFullYear() === year && d.getMonth() + 1 === month)
      .map(d => d.getDate())
      .sort((a, b) => b - a); // Descending

    const monthlyAttendance = monthDates.length;

    // 2. Calculate max streak within this month
    let maxMonthStreak = 0;
    let tempMonthStreak = 0;
    
    if (monthDates.length > 0) {
        tempMonthStreak = 1;
        maxMonthStreak = 1;
        for (let i = 0; i < monthDates.length - 1; i++) {
            const currentDay = monthDates[i];
            const nextDay = monthDates[i+1]; // Note: iterating backwards effectively
            const diff = currentDay - nextDay;
            
            if (diff === 1) {
                tempMonthStreak++;
            } else if (diff === 2) {
               // Check if gap was Sunday
               // Need full date for Sunday check
               const d = new Date(year, month - 1, currentDay - 1);
               if (d.getDay() === 0) {
                   tempMonthStreak++;
               } else {
                   maxMonthStreak = Math.max(maxMonthStreak, tempMonthStreak);
                   tempMonthStreak = 1;
               }
            } else {
                maxMonthStreak = Math.max(maxMonthStreak, tempMonthStreak);
                tempMonthStreak = 1;
            }
        }
        maxMonthStreak = Math.max(maxMonthStreak, tempMonthStreak);
    }

    // 3. Filter gathas
    const monthlyNewGathas = gathaEntries
      .filter(e => {
        const d = new Date(e.created_at);
        return d.getFullYear() === year && d.getMonth() + 1 === month && e.type === 'new';
      })
      .reduce((sum, e) => sum + (e.total_gatha || 0), 0);

    const monthlyOtherXP = gathaEntries
      .filter(e => {
        const d = new Date(e.created_at);
        return d.getFullYear() === year && d.getMonth() + 1 === month
          && e.type !== 'new' && e.type !== 'revision';
      })
      .reduce((sum, e) => sum + (parseInt(e.xpPoints) || 0), 0);

    return {
        monthlyAttendance,
        monthlyNewGathas,
        monthlyOtherXP,
        maxStreak: maxMonthStreak // This is monthly scoped!
    };
  }, [gathaEntries]);

  // ============================================
  // API CALLS
  // ============================================

  const fetchGroupMembers = useCallback(async () => {
    const token = localStorage.getItem('jainPathshalaToken');
    try {
      const res = await sessionFetch(`${API_BASE}/family-members`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const members = data.familyMembers || [];
        if (members.length > 0) {
          const formattedMembers = members.map(m => ({
            _id: m.username,
            id: m.username,
            username: m.username,
            name: m.name || m.username,
            isCurrent: m.isCurrent
          }));
          setGroupMembers(formattedMembers);
        } else {
          setGroupMembers([]);
        }
      }
    } catch (error) {
      console.warn('Error fetching family members:', error);
    }
  }, []);

  const fetchPendingStatus = useCallback(async () => {
    const token = localStorage.getItem('jainPathshalaToken');
    try {
      const res = await sessionFetch(`${API_BASE}/student/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setPendingStatus(await res.json());
    } catch (error) {
      console.warn('Error fetching pending:', error);
    }
  }, []);

  const fetchAttendance = useCallback(async () => {
    const token = localStorage.getItem('jainPathshalaToken');
    try {
      const res = await sessionFetch(`${API_BASE}/attendance`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAttendanceHistory(Array.isArray(data) ? data : []);
        // Global streak calculation
        const streakData = calculateStreak(data);
        setCurrentStreak(streakData.current);
        setMaxStreak(streakData.max);

        // Initial monthly stats for current month
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        const monthlyCount = data.filter((r) => {
          const date = new Date(r.date);
          return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        }).length;
        setMonthlyAttendance(monthlyCount);
      }
    } catch (error) {
      console.warn('Error fetching attendance:', error);
    }
  }, [calculateStreak]);

  const fetchGathas = useCallback(async () => {
    const token = localStorage.getItem('jainPathshalaToken');
    try {
      const res = await sessionFetch(`${API_BASE}/gatha`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const entries = Array.isArray(data) ? data.map(normalizeEntry) : [];
        setGathaEntries(entries);

        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        const monthlyNew = entries
          .filter((e) => {
            const date = new Date(e.created_at);
            return date.getMonth() === currentMonth && date.getFullYear() === currentYear && e.type === 'new';
          })
          .reduce((sum, e) => sum + (e.total_gatha || 0), 0);
        setMonthlyNewGathas(monthlyNew);
      }
    } catch (error) {
      console.warn('Error fetching gathas:', error);
    }
  }, []);

  // const fetchMonthlyStats = useCallback(async (year, month) => {
  //   // We rely on local calculation now for accuracy on switch
  // }, []);

  const loadUserData = useCallback(async (username) => {
    setIsLoadingSwitch(true);
    setGlobalError('');
    const token = localStorage.getItem('jainPathshalaToken');

    try {
      const res = await sessionFetch(`${API_BASE}/family-member/${username}/data`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to load data (${res.status})`);
      }

      const data = await res.json();
      const recentAttendance = data.recentAttendance || [];
      const recentGathas = (data.recentGathas || []).map(normalizeEntry);

      setAttendanceHistory(recentAttendance);
      setGathaEntries(recentGathas);
      setPendingStatus({
        attendance: data.pendingAttendance || [],
        gatha: data.pendingGathas || []
      });

      // Recalculate everything locally
      const streakData = calculateStreak(recentAttendance);
      setCurrentStreak(streakData.current);
      setMaxStreak(streakData.max);
      
      return true;
    } catch (error) {
      console.error('Error loading user data:', error);
      setGlobalError(`Failed to load data: ${error.message}`);
      return false;
    } finally {
      setIsLoadingSwitch(false);
    }
  }, [calculateStreak]);

  const handleUserSwitch = useCallback(async (newUser) => {
    const newUsername = newUser.username || newUser.name;
    const currentActiveUsername = activeUserRef.current?.username || activeUserRef.current?.name;

    if (newUsername === currentActiveUsername) return;

    setActiveUser(newUser);

    if (newUsername === loggedInUsername) {
      setIsLoadingSwitch(true);
      try {
        await Promise.all([
          fetchAttendance(),
          fetchGathas(),
          fetchPendingStatus(),
        ]);
        showSuccess('Switched back to your dashboard');
      } finally {
        setIsLoadingSwitch(false);
      }
    } else {
      const success = await loadUserData(newUsername);
      if (success) {
        showSuccess(`Switched to ${newUser.name || newUsername}'s dashboard`);
      } else {
        setActiveUser(activeUserRef.current);
      }
    }
  }, [loggedInUsername, loadUserData, fetchAttendance, fetchGathas, fetchPendingStatus]);

  const handleStatsMonthChange = useCallback((year, month) => {
    setStatsMonth({ year, month });
  }, []);

  // Track online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([
        fetchGroupMembers(),
        fetchAttendance(),
        fetchGathas(),
        fetchPendingStatus(),
      ]);
      setIsLoading(false);
    };
    loadData();

    const pollInterval = setInterval(() => {
      if (navigator.onLine && !isViewingOther) {
        fetchPendingStatus();
        fetchAttendance();
        fetchGathas();
      }
    }, 30000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isViewingOther) {
        fetchPendingStatus();
        fetchAttendance();
        fetchGathas();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchAttendance, fetchGathas, fetchPendingStatus, fetchGroupMembers, isViewingOther]);

  useEffect(() => {
    setActiveUser(user);
  }, [user]);

  // ============================================
  // DERIVED DATA
  // ============================================

  // Calculate monthly specific stats for the Achievements Page
  const statsForSelectedMonth = useMemo(() => {
    const { year, month } = statsMonth;
    return {
        ...calculateMonthlyStats(year, month, attendanceHistory, gathaEntries),
        workingDays
    };
  }, [statsMonth, attendanceHistory, gathaEntries, workingDays, calculateMonthlyStats]);

  // For homepage display (current month)
  // Note: maxStreak comes from calculateMonthlyStats (monthly scoped) — do NOT override with global
  const statsForCurrentMonth = useMemo(() => {
    const now = new Date();
    return {
        ...calculateMonthlyStats(now.getFullYear(), now.getMonth() + 1, attendanceHistory, gathaEntries),
        workingDays,
        currentStreak, // Global current streak for flame icon only
    };
  }, [attendanceHistory, gathaEntries, workingDays, currentStreak, calculateMonthlyStats]);

  const todayAttendanceMarked = useMemo(
    () => attendanceHistory.some((r) => formatLocalDateString(r.date) === todayIso),
    [attendanceHistory, todayIso]
  );

  const todayPendingAttendance = useMemo(
    () => pendingStatus.attendance?.find((p) => formatLocalDateString(p.date) === todayIso && p.status === 'pending'),
    [pendingStatus.attendance, todayIso]
  );

  const todayAttendanceStatus = useMemo(() => {
    if (todayAttendanceMarked) return 'approved';
    if (todayPendingAttendance) return 'pending';
    return 'not_marked';
  }, [todayAttendanceMarked, todayPendingAttendance]);

  const todaysApprovedGathas = useMemo(
    () => gathaEntries.filter((e) => e.created_at && formatLocalDateString(e.created_at) === todayIso),
    [gathaEntries, todayIso]
  );

  const todaysPendingGathas = useMemo(
    () => (pendingStatus.gatha?.filter((p) => formatLocalDateString(p.date) === todayIso && p.status === 'pending') || [])
      .map(p => normalizeEntry(p)),
    [pendingStatus.gatha, todayIso]
  );

  const totalPendingCount = useMemo(() => {
    const att = pendingStatus.attendance?.filter((p) => p.status === 'pending').length || 0;
    const gatha = pendingStatus.gatha?.filter((p) => p.status === 'pending').length || 0;
    return att + gatha;
  }, [pendingStatus]);

  const xpBreakdown = useMemo(
    () => calculateTotalXP(statsForCurrentMonth, MONTHLY_ACHIEVEMENTS),
    [statsForCurrentMonth]
  );

  const userLevel = useMemo(() => getUserLevel(xpBreakdown.total), [xpBreakdown.total]);

  const unlockedBadgesCount = useMemo(
    () => MONTHLY_ACHIEVEMENTS.filter((a) => calculateAchievementProgress(a, statsForCurrentMonth).unlocked).length,
    [statsForCurrentMonth]
  );

  const motivationalMessage = useMemo(
    () => getMotivationalMessage(currentStreak, statsForCurrentMonth.monthlyAttendance, statsForCurrentMonth.monthlyNewGathas, t),
    [currentStreak, statsForCurrentMonth, t]
  );

  // ============================================
  // HANDLERS
  // ============================================

  const markAttendance = async () => {
    if (todayAttendanceStatus !== 'not_marked') return;

    setGlobalError('');
    setIsSubmitting(true);
    const token = localStorage.getItem('jainPathshalaToken');

    try {
      const endpoint = isViewingOther
        ? `${API_BASE}/attendance/mark-for`
        : `${API_BASE}/attendance/mark`;

      const body = isViewingOther
        ? { forUsername: activeUsername }
        : {};

      const res = await sessionFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to mark attendance');

      showSuccess(data.message || '✅ Attendance submitted! Waiting for approval.');

      if (isViewingOther) {
        await loadUserData(activeUsername);
      } else {
        await fetchPendingStatus();
        await fetchAttendance();
      }
    } catch (error) {
      setGlobalError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitGatha = async (formData) => {
    const token = localStorage.getItem('jainPathshalaToken');
    setIsSubmitting(true);
    setGlobalError('');

    try {
      let url, bodyData;

      if (editingGatha) {
        url = `${API_BASE}/gatha/pending/${editingGatha.id}`;
        bodyData = formData;
      } else if (isViewingOther) {
        url = `${API_BASE}/gatha-for`;
        bodyData = { ...formData, forUsername: activeUsername };
      } else {
        url = `${API_BASE}/gatha`;
        bodyData = formData;
      }

      const res = await sessionFetch(url, {
        method: editingGatha ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(bodyData),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to submit gatha');
      }

      const data = await res.json();
      showSuccess(data.message || (editingGatha ? '✅ Gatha updated!' : '✅ Gatha submitted!'));
      setShowGathaModal(false);
      setEditingGatha(null);

      if (isViewingOther) {
        await loadUserData(activeUsername);
      } else {
        await Promise.all([fetchPendingStatus(), fetchGathas()]);
      }
    } catch (error) {
      setGlobalError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const deletePendingGatha = async (id) => {
    setConfirmAction(null);
    const token = localStorage.getItem('jainPathshalaToken');
    setIsSubmitting(true);

    try {
      const res = await sessionFetch(`${API_BASE}/gatha/pending/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete');
      showSuccess('🗑️ Entry deleted successfully');
      await Promise.all([fetchPendingStatus(), fetchGathas()]);
    } catch (error) {
      setGlobalError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ==================== RENDER HOME PAGE ====================
  const renderHome = () => (
    <div className="space-y-4">
      {!isOnline && (
        <div className="bg-red-100 border border-red-300 rounded-xl p-3 text-center">
          <p className="text-red-700 text-sm font-medium">{t('offline_msg')}</p>
        </div>
      )}

      {activeUserInactive && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 flex items-start gap-3">
          <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-800">{t('inactive_title')}</p>
            <p className="text-xs text-amber-700 mt-0.5">{t('inactive_desc')}</p>
          </div>
        </div>
      )}

      {groupMembers.length > 1 && (
        <UserSwitcher
          groupMembers={groupMembers}
          activeUser={activeUser}
          loggedInUser={user}
          onSwitch={handleUserSwitch}
          isLoading={isLoadingSwitch}
        />
      )}

      {isViewingOther && (
        <div className="bg-blue-100 border-2 border-blue-300 rounded-2xl p-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center text-white font-bold">
              {(activeUser?.name || activeUsername || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
                            <p className="font-bold text-blue-800 text-sm">
                {t('viewing')}: {activeUser?.name || activeUsername}
              </p>
              <p className="text-xs text-blue-600">
                {t('actions_for_user')}
              </p>
            </div>
          </div>
          <button
            onClick={() => handleUserSwitch(user)}
            className="px-3 py-2 bg-blue-500 text-white text-xs font-bold rounded-xl"
          >
            {t('back_to_me')}
          </button>
        </div>
      )}

      {isLoadingSwitch && (
        <div className="bg-white rounded-2xl p-6 border-2 border-orange-200 text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-orange-500 mx-auto mb-2" />
          <p className="text-gray-600 text-sm">{t('loading_dashboard')} ({activeUser?.name || activeUsername})</p>
        </div>
      )}

      {/* Welcome Card */}
      <button
        onClick={() => setShowLevelModal(true)}
        className="w-full text-left bg-gradient-to-br from-kesar-500 via-kesar-600 to-kumkum-600 rounded-3xl p-4 sm:p-5 pt-6 sm:pt-7 text-white shadow-temple relative overflow-hidden active:scale-[0.99] transition-transform"
      >
        <Toran className="absolute top-0 left-0 right-0" />
        <Lotus className="absolute -right-6 -bottom-6 w-36 h-36 opacity-15" />
        <div className="absolute top-0 right-0 w-32 sm:w-40 h-32 sm:h-40 bg-white/10 rounded-full -mr-16 sm:-mr-20 -mt-16 sm:-mt-20" />

        <div className="relative z-10">
          <div className="flex items-start justify-between mb-3 sm:mb-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl sm:text-3xl">{greeting.emoji}</span>
                <span className="text-orange-100 text-xs sm:text-sm font-medium">{greeting.text}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold truncate">
                {activeUser?.name || activeUsername}
                {isViewingOther && <span className="text-sm opacity-80 ml-2">({t('viewing')})</span>}
              </h1>
              <p className="text-orange-100 text-xs sm:text-sm mt-1">{motivationalMessage.text}</p>
            </div>
            <div className="flex flex-col items-center flex-shrink-0 ml-2">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 backdrop-blur rounded-xl sm:rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shadow-lg">
                {userLevel.icon}
              </div>
              <span className="text-xs mt-1 bg-white/20 px-2 py-0.5 rounded-full font-bold">
                Lv.{userLevel.level}
              </span>
            </div>
          </div>

          <div className="bg-white/20 backdrop-blur rounded-xl p-2 sm:p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs sm:text-sm font-bold">{userLevel.name}</span>
              <span className="text-xs flex items-center gap-1">
                {xpBreakdown.total} XP
                <Info className="w-3 h-3 opacity-60" />
              </span>
            </div>
            {userLevel.nextLevel && (
              <div className="h-1.5 sm:h-2 bg-white/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-500"
                  style={{ width: `${userLevel.progressToNext * 100}%` }}
                />
              </div>
            )}
            <p className="text-xs text-orange-100 mt-1 text-center">{t('tap_level')}</p>
          </div>
        </div>
      </button>

      {/* Absence Awareness Card */}
      <AbsenceAwarenessCard
        attendanceHistory={attendanceHistory}
        todayMarked={todayAttendanceMarked}
        heldDays={monthHeldDays}
        todayIso={todayIso}
      />

      {/* Monthly Week Strip */}
      <div className="card-animate card-animate-4">
        <MonthlyWeekStrip
          attendanceHistory={attendanceHistory}
          todayIso={todayIso}
          heldDays={monthHeldDays}
        />
      </div>

      {/* Global Streak Display */}
      <div className="card-animate card-animate-5">
        <StreakDisplay streak={currentStreak} maxStreak={maxStreak} />
      </div>

      {/* Today's Quick Actions */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-orange-200 shadow-sm card-animate card-animate-6">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm sm:text-base">
            <Target className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
            {t('today_goals')}
            {isViewingOther && (
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                {t('for_user')} {(activeUser?.name || activeUsername)?.split(' ')[0]}
              </span>
            )}
          </h3>
          <span className="text-xs bg-orange-100 text-orange-700 px-2 sm:px-3 py-1 rounded-full font-bold">
            {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <button
            onClick={markAttendance}
            disabled={todayAttendanceStatus !== 'not_marked' || isSubmitting}
            className={`p-3 sm:p-4 rounded-2xl transition-all active:scale-[0.97] ${
              todayAttendanceStatus === 'approved'
                ? 'bg-green-100 border-2 border-green-300'
                : todayAttendanceStatus === 'pending'
                ? 'bg-yellow-100 border-2 border-yellow-300'
                : 'bg-gradient-to-br from-kesar-400 to-kesar-600 text-white'
            }`}
          >
            {todayAttendanceStatus === 'approved' ? (
              <>
                <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10 mx-auto mb-1 sm:mb-2 text-green-600" />
                <p className="font-bold text-green-700 text-sm">{t('present_check')}</p>
                <p className="text-xs text-green-600">+{XP_VALUES.attendance} {t('xp_earned')}</p>
              </>
            ) : todayAttendanceStatus === 'pending' ? (
              <>
                <Clock className="w-8 h-8 sm:w-10 sm:h-10 mx-auto mb-1 sm:mb-2 text-yellow-600 animate-pulse" />
                <p className="font-bold text-yellow-700 text-sm">{t('pending_dots')}</p>
                <p className="text-xs text-yellow-600">{t('waiting_approval')}</p>
              </>
            ) : (
              <>
                <Calendar className="w-8 h-8 sm:w-10 sm:h-10 mx-auto mb-1 sm:mb-2" />
                <p className="font-bold text-sm">{t('mark_present')}</p>
                <p className="text-xs opacity-80">+{XP_VALUES.attendance} XP</p>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setEditingGatha(null);
              setShowGathaModal(true);
            }}
            className="relative p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-kumkum-400 to-kumkum-600 text-white active:scale-[0.97] transition-transform"
          >
            <BookOpen className="w-8 h-8 sm:w-10 sm:h-10 mx-auto mb-1 sm:mb-2" />
            <p className="font-bold text-sm">{t('add_gatha')}</p>
            <p className="text-xs opacity-80">{t('record_learning')}</p>
            {todaysApprovedGathas.length + todaysPendingGathas.length > 0 && (
              <span className="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-5 h-5 sm:w-7 sm:h-7 bg-green-500 rounded-full flex items-center justify-center text-xs font-bold shadow-lg">
                {todaysApprovedGathas.length + todaysPendingGathas.length}
              </span>
            )}
          </button>
        </div>

        {(todaysApprovedGathas.length > 0 || todaysPendingGathas.length > 0) && (
          <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t-2 border-gray-100">
            <p className="text-xs sm:text-sm font-bold text-gray-700 mb-2 sm:mb-3 flex items-center gap-2">
              <BookMarked className="w-3 h-3 sm:w-4 sm:h-4" />
              {t('today_gathas')} ({todaysApprovedGathas.length + todaysPendingGathas.length})
            </p>
            <div className="space-y-2 max-h-40 sm:max-h-48 overflow-y-auto">
              {[
                ...todaysApprovedGathas.map((e) => ({ ...e, status: 'approved' })),
                ...todaysPendingGathas.map((e) => ({ ...e, status: 'pending' })),
              ].map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between p-2 sm:p-3 rounded-xl ${
                    entry.status === 'approved' ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      entry.type === 'new' ? 'bg-purple-200' : entry.type === 'revision' ? 'bg-blue-200' : 'bg-orange-200'
                    }`}>
                      {entry.type === 'new'
                        ? <Plus className="w-4 h-4 sm:w-5 sm:h-5 text-purple-700" />
                        : entry.type === 'revision'
                        ? <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-blue-700" />
                        : <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-orange-700" />}
                    </div>
                    <div className="min-w-0">
                      {(entry.type === 'new' || entry.type === 'revision') ? (
                        <>
                          <p className="text-xs sm:text-sm font-bold text-gray-800 truncate">
                            <span className={`text-[10px] font-bold mr-1 px-1.5 py-0.5 rounded-full ${entry.type === 'new' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                              {entry.type === 'new' ? t('new_learning') : t('revision')}
                            </span>
                            {entry.sutra_name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{entry.total_gatha} gathas • {entry.which_gatha}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs sm:text-sm font-bold text-gray-800 truncate">
                            <span className="text-[10px] font-bold mr-1 px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-700">Other</span>
                            {entry.activityTypeName && entry.activityTypeName !== 'Other'
                              ? entry.activityTypeName
                              : (entry.customActivityDescription || 'Activity')}
                          </p>
                          {entry.customActivityDescription && entry.activityTypeName === 'Other' && (
                            <p className="text-xs text-gray-500 truncate italic">"{entry.customActivityDescription}"</p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                    <span className={`inline-flex items-center gap-1 font-bold rounded-full border text-xs px-2 py-0.5 ${
                      entry.status === 'approved' 
                        ? 'text-green-700 bg-green-100 border-green-200' 
                        : 'text-yellow-700 bg-yellow-100 border-yellow-200'
                    }`}>
                      {entry.status === 'approved' ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3 animate-pulse" />}
                      {entry.status === 'approved' ? t('approved_badge') : t('pending_badge')}
                    </span>
                    {entry.status === 'pending' && !isViewingOther && (
                      <div className="flex gap-1">
                        <button onClick={() => { setEditingGatha(entry); setShowGathaModal(true); }} className="p-1 sm:p-1.5 bg-blue-100 rounded-lg text-blue-600">
                          <Edit2 size={10} className="sm:w-3 sm:h-3" />
                        </button>
                        <button onClick={() => setConfirmAction({ title: 'Delete Gatha', message: 'Are you sure you want to delete this entry?', handler: () => deletePendingGatha(entry.id) })} className="p-1 sm:p-1.5 bg-red-100 rounded-lg text-red-600">
                          <Trash2 size={10} className="sm:w-3 sm:h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 card-animate card-animate-7">
        <QuickStatCard icon={CalendarDays} value={monthlyAttendance} label={t('days_present')} color="green" sublabel={t('this_month')} />
        <QuickStatCard icon={BookMarked} value={monthlyNewGathas} label={t('new_gathas')} color="purple" sublabel={t('this_month')} />
      </div>

      {/* Last Visit Card */}
      <div className="card-animate card-animate-8">
        <LastVisitCard
          attendanceHistory={attendanceHistory}
          gathaEntries={gathaEntries}
          currentStreak={currentStreak}
          statsForCurrentMonth={statsForCurrentMonth}
          onGoToStats={() => setCurrentPage(PAGES.STATS)}
        />
      </div>

      <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-yellow-200 shadow-sm card-animate card-animate-9">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm sm:text-base">
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
            {isViewingOther ? `${(activeUser?.name || activeUsername)?.split(' ')[0]}'s Badges` : t('your_badges')}
          </h3>
          <button onClick={() => setCurrentPage(PAGES.STATS)} className="text-xs bg-yellow-100 text-yellow-700 px-2 sm:px-3 py-1 rounded-full font-bold flex items-center gap-1">
            {t('view_all')} <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <RecentBadges stats={statsForCurrentMonth} onBadgeClick={setSelectedAchievement} />
      </div>

      <NextBadges stats={statsForCurrentMonth} onBadgeClick={setSelectedAchievement} />

      {/* Thought for the day */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 relative overflow-hidden">
        <Lotus className="absolute -right-4 -bottom-4 w-24 h-24 opacity-10" />
        <div className="relative flex items-start gap-3">
          <IconBubble tone="sun" size="lg"><span className="text-2xl">{dailyQuote.emoji}</span></IconBubble>
          <div className="min-w-0">
            <p className="font-display text-lg sm:text-xl font-bold text-kumkum-800 leading-snug">{dailyQuote.text}</p>
            <p className="text-sm text-gray-600 mt-1">{dailyQuote.meaning}</p>
            <p className="text-xs font-semibold text-kesar-700 mt-2">— {dailyQuote.lang} {t('proverb_suffix')}</p>
          </div>
        </div>
      </div>
    </div>
  );

  // ==================== RENDER STATS PAGE ====================
  const renderStats = () => (
    <div className="space-y-4">
      {!isOnline && (
        <div className="bg-red-100 border border-red-300 rounded-xl p-3 text-center">
          <p className="text-red-700 text-sm font-medium">{t('offline_short')}</p>
        </div>
      )}

      {isViewingOther && (
        <div className="bg-blue-100 border-2 border-blue-300 rounded-2xl p-3 flex items-center gap-3">
          <UserCircle className="w-8 h-8 text-blue-600" />
          <div className="flex-1">
            <p className="font-bold text-blue-800 text-sm">
              {t('viewing')}: {activeUser?.name || activeUsername}
            </p>
            <p className="text-xs text-blue-600">
              {t('leaderboard_tip')}
            </p>
          </div>
        </div>
      )}

      <StudentAchievementPage
        stats={statsForSelectedMonth}
        onMonthChange={handleStatsMonthChange}
        workingDays={workingDays}
        key={`stats-${activeUsername}-${statsMonth.year}-${statsMonth.month}`}
      />

      <YearCharts attendanceHistory={attendanceHistory} gathaEntries={gathaEntries} />

      <LeaderboardSection
        currentUserId={activeUsername}
        currentUserName={activeUser?.name || activeUsername}
        year={statsMonth.year}
        month={statsMonth.month}
      />
    </div>
  );

  // ==================== RENDER CONTENT ====================
  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="bg-white rounded-2xl p-12 sm:p-16 text-center border-2 border-orange-200 shadow-sm">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <RefreshCw className="w-8 h-8 sm:w-10 sm:h-10 animate-spin text-orange-500" />
          </div>
          <p className="text-gray-600 font-medium text-base sm:text-lg">{t('loading_dashboard')}</p>
        </div>
      );
    }

    let pageContent;
    switch (currentPage) {
      case PAGES.HOME:
        pageContent = renderHome();
        break;
      case PAGES.STATS:
        pageContent = renderStats();
        break;
      case PAGES.HISTORY:
        pageContent = <HistoryPage activeUserId={isViewingOther ? activeUsername : null} />;
        break;
      case PAGES.PROFILE:
        pageContent = (
          <ProfilePage
            key={activeUsername}
            username={activeUsername}
            isViewingOther={isViewingOther}
            onSaved={handleProfileSaved}
            onError={(msg) => setGlobalError(msg)}
            onSuccess={showSuccess}
          />
        );
        break;
      case PAGES.PENDING:
        pageContent = (
          <PendingPage
            pendingStatus={pendingStatus}
            onRefresh={fetchPendingStatus}
            onEdit={(item) => { setEditingGatha(item); setShowGathaModal(true); }}
            onDelete={(item) => setConfirmAction({ title: 'Delete Gatha', message: 'Are you sure you want to delete this entry?', handler: () => deletePendingGatha(item.id) })}
            isSubmitting={isSubmitting}
          />
        );
        break;
      default:
        pageContent = renderHome();
    }
    
    return (
      <PageTransitionWrapper pageKey={currentPage}>
        {pageContent}
      </PageTransitionWrapper>
    );
  };

  // ==================== MAIN RETURN ====================
  return (
    <div className="clay-ui min-h-screen bg-pathshala pb-24">
      <Toasts error={globalError} success={successMessage}
        onCloseError={() => setGlobalError('')} onCloseSuccess={() => setSuccessMessage('')} />

      <div className="sticky top-0 z-40 bg-[#fffdf8]/95 backdrop-blur-sm rounded-b-[1.75rem] shadow-[0_10px_24px_rgba(150,80,30,0.16)] overflow-hidden">
      <div className="px-3 sm:px-4 py-2 sm:py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-chandan-100 ring-2 ring-sona-400/60 rounded-full flex items-center justify-center shadow flex-shrink-0">
              <Lotus className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-kumkum-800 text-sm sm:text-base truncate">{pathshala.name}</h1>
              {isViewingOther && (
                <p className="text-xs text-blue-600 flex items-center gap-1">
                  <UserCircle className="w-3 h-3" />
                  {t('viewing')}: {(activeUser?.name || activeUsername)?.split(' ')[0]}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <button
              onClick={() => setCurrentPage(PAGES.PROFILE)}
              title={t('pf_title')}
              aria-label={t('pf_title')}
              className={`p-2 sm:p-2.5 rounded-lg sm:rounded-xl border transition-colors ${
                currentPage === PAGES.PROFILE ? 'bg-kumkum-600 border-kumkum-600 text-white' : 'bg-chandan-100 border-chandan-300 text-kumkum-700'
              }`}
            >
              <UserCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <LangToggleButton />
            <button
              onClick={onLogout}
              className="flex items-center gap-1 sm:gap-2 bg-red-50 text-red-600 px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm active:scale-[0.98] transition-transform border border-red-200"
            >
              <LogOut className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">{t('logout')}</span>
            </button>
          </div>
        </div>
      </div>
      <Toran />
      </div>

      <div className="max-w-lg mx-auto px-3 sm:px-4 py-3 sm:py-4">
        <div className={`grid ${niyamEnabled ? 'grid-cols-5' : 'grid-cols-4'} gap-1 sm:gap-2 mb-3 sm:mb-4`}>
          {[
            { key: PAGES.HOME, icon: Home, label: t('nav_home') },
            { key: PAGES.STATS, icon: Award, label: t('nav_stats'), badge: unlockedBadgesCount },
            { key: PAGES.HISTORY, icon: Calendar, label: t('nav_history') },
            { key: PAGES.PENDING, icon: Clock, label: t('nav_pending'), badge: totalPendingCount, badgeColor: 'red' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setCurrentPage(tab.key)}
              className={`relative flex flex-col items-center gap-0.5 sm:gap-1 p-2 sm:p-3 rounded-xl sm:rounded-2xl font-bold text-xs transition-all active:scale-[0.97] ${
                currentPage === tab.key
                  ? 'bg-gradient-to-br from-kesar-500 to-kumkum-600 text-white'
                  : 'bg-white text-kumkum-800'
              }`}
            >
              <tab.icon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-xs">{tab.label}</span>
              {tab.badge > 0 && (
                <span className={`absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-xs font-bold shadow ${tab.badgeColor === 'red' ? 'bg-red-500 text-white animate-pulse' : 'bg-yellow-500 text-white'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
          {niyamEnabled && (
            <button
              onClick={openNiyam}
              disabled={openingNiyam}
              className="relative flex flex-col items-center gap-0.5 sm:gap-1 p-2 sm:p-3 rounded-xl sm:rounded-2xl font-bold text-xs transition-all active:scale-[0.97] bg-white text-kumkum-800 disabled:opacity-60"
            >
              {openingNiyam ? <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <BookMarked className="w-4 h-4 sm:w-5 sm:h-5" />}
              <span className="text-xs">{t('nav_niyam')}</span>
            </button>
          )}
        </div>

        {renderContent()}

        <div className="mt-6 sm:mt-8 text-center py-4">
          {pathshala.sanghName && <p className="text-gray-400 text-xs">© {new Date().getFullYear()} {pathshala.sanghName}</p>}
        </div>
      </div>

      {/* Please complete your details */}
      {profileMissing.length > 0 && currentPage !== PAGES.PROFILE && (
        <ProfileReminder
          name={activeUser?.name || activeUsername}
          missing={profileMissing}
          onFill={() => setCurrentPage(PAGES.PROFILE)}
        />
      )}

      <GathaEntryModal
        isOpen={showGathaModal}
        onClose={() => { setShowGathaModal(false); setEditingGatha(null); }}
        onSubmit={submitGatha}
        isSubmitting={isSubmitting}
        editData={editingGatha}
        activeUserName={isViewingOther ? (activeUser?.name || activeUsername) : null}
        todayGathas={[
          ...todaysApprovedGathas,
          ...todaysPendingGathas,
        ]}
        recentEntries={gathaEntries}
      />

      <ConfirmationModal
        title={confirmAction?.title}
        message={confirmAction?.message}
        onConfirm={confirmAction?.handler}
        onCancel={() => setConfirmAction(null)}
      />

      <AchievementDetailModal
        achievement={selectedAchievement}
        stats={statsForCurrentMonth}
        onClose={() => setSelectedAchievement(null)}
      />

      <LevelDetailsModal
        isOpen={showLevelModal}
        onClose={() => setShowLevelModal(false)}
        currentXP={xpBreakdown.total}
        xpBreakdown={xpBreakdown}
        userLevel={userLevel}
        stats={statsForCurrentMonth}
      />
    </div>
  );
}
