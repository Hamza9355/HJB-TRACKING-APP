const TIME_ZONE = 'Africa/Casablanca';
const DAY_INDEX = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6
};

const getLocalDayAndMinute = (date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    day: DAY_INDEX[values.weekday],
    minute: Number(values.hour) * 60 + Number(values.minute)
  };
};

const parseTime = (value) => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
};

const isWithinAllowedHours = (date, schedule) => {
  const days = Array.isArray(schedule?.allowedDays) ? schedule.allowedDays : [];
  const start = parseTime(schedule?.allowedStartTime);
  const end = parseTime(schedule?.allowedEndTime);
  if (days.length === 0 || start === null || end === null || start === end) return null;

  const { day, minute } = getLocalDayAndMinute(date);
  const previousDay = (day + 6) % 7;
  const currentDayAllowed = days.includes(day);
  const previousDayAllowed = days.includes(previousDay);

  if (start < end) return currentDayAllowed && minute >= start && minute < end;
  return (currentDayAllowed && minute >= start) ||
    (previousDayAllowed && minute < end);
};

const isMaintenanceDue = (maintenance, odometerKm, now = new Date()) => {
  const dateDue = maintenance.prochaine_maintenance &&
    new Date(maintenance.prochaine_maintenance).getTime() <= now.getTime();
  const odometerDue = Number.isFinite(maintenance.prochain_kilométrage) &&
    Number.isFinite(odometerKm) &&
    odometerKm >= maintenance.prochain_kilométrage;
  return Boolean(dateDue || odometerDue);
};

const isIdleThresholdReached = (idleSince, now, thresholdMinutes) => {
  const startedAt = idleSince ? new Date(idleSince).getTime() : Number.NaN;
  return Number.isFinite(startedAt) &&
    Number.isFinite(thresholdMinutes) &&
    now.getTime() - startedAt >= thresholdMinutes * 60000;
};

module.exports = {
  isIdleThresholdReached,
  isMaintenanceDue,
  isWithinAllowedHours
};
