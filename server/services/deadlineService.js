// Live Deadline Calculation, Asia/Kolkata Formatting, Urgency Tiers, and Reminder Engine

const IST_TIMEZONE = 'Asia/Kolkata';

export function formatDateIST(dateInput, includeTime = false) {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(includeTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {})
    }).format(d) + (includeTime ? ' IST' : '');
  } catch {
    return d.toISOString().split('T')[0];
  }
}

export function getISTDateString(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(d);
  const y = parts.find(p => p.type === 'year')?.value;
  const m = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  return y && m && day ? `${y}-${m}-${day}` : null;
}

/**
 * Computes normalized deadline metadata using the current wall-clock time in Asia/Kolkata.
 * Never invents a deadline when none exists.
 */
export function evaluateDeadlineMetadata(opp = {}, nowMs = Date.now()) {
  const rawDeadline = opp.deadline || opp.applicationDeadline || null;
  const isEstimated = Boolean(
    opp.deadlineEstimated ||
    opp.deadlineConfidence === 'estimated' ||
    opp.deadlineSource === 'inferred'
  );

  if (!rawDeadline || String(rawDeadline).toLowerCase().includes('not specified')) {
    return {
      hasDeadline: false,
      deadlineAt: null,
      deadlineDisplayIST: 'Deadline not specified',
      deadlineStatus: 'UNSPECIFIED',
      deadlineConfidence: 'none',
      deadlineSource: opp.deadlineSource || 'none',
      urgencyTier: 'NO_DEADLINE',
      urgencyLabel: 'No deadline published',
      daysRemaining: null,
      hoursRemaining: null,
      isExpired: false,
      isClosingSoon: false
    };
  }

  // If date-only YYYY-MM-DD, treat end of day in IST (23:59:59+05:30)
  const str = String(rawDeadline).trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str);
  const parsed = isDateOnly ? new Date(`${str}T23:59:59+05:30`) : new Date(str);

  if (Number.isNaN(parsed.getTime())) {
    return {
      hasDeadline: false,
      deadlineAt: null,
      deadlineDisplayIST: str,
      deadlineStatus: 'UNSPECIFIED',
      deadlineConfidence: 'none',
      deadlineSource: opp.deadlineSource || 'unparsed',
      urgencyTier: 'NO_DEADLINE',
      urgencyLabel: 'No deadline published',
      daysRemaining: null,
      hoursRemaining: null,
      isExpired: false,
      isClosingSoon: false
    };
  }

  const deadlineMs = parsed.getTime();
  const diffMs = deadlineMs - nowMs;
  const hoursRemaining = Math.ceil(diffMs / (1000 * 60 * 60));

  const todayIST = getISTDateString(new Date(nowMs));
  const deadlineIST = getISTDateString(parsed);
  const dayDiff = (todayIST && deadlineIST)
    ? Math.round((new Date(`${deadlineIST}T00:00:00Z`).getTime() - new Date(`${todayIST}T00:00:00Z`).getTime()) / (1000 * 60 * 60 * 24))
    : Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const displayBase = formatDateIST(parsed, !isDateOnly);
  const deadlineDisplayIST = isEstimated ? `${displayBase} (Estimated)` : displayBase;

  if (diffMs < 0) {
    return {
      hasDeadline: true,
      deadlineAt: parsed.toISOString(),
      deadlineDisplayIST,
      deadlineStatus: 'EXPIRED',
      deadlineConfidence: isEstimated ? 'estimated' : 'employer_confirmed',
      deadlineSource: opp.deadlineSource || (isEstimated ? 'inferred' : 'employer'),
      urgencyTier: 'EXPIRED',
      urgencyLabel: 'Deadline passed',
      daysRemaining: dayDiff,
      hoursRemaining,
      isExpired: true,
      isClosingSoon: false
    };
  }

  let urgencyTier = 'OPEN';
  let urgencyLabel = `${dayDiff} days left`;
  if (dayDiff <= 0) {
    urgencyTier = 'CLOSING_TODAY';
    urgencyLabel = 'Closing today';
  } else if (dayDiff === 1) {
    urgencyTier = 'CLOSES_TOMORROW';
    urgencyLabel = 'Closes tomorrow';
  } else if (dayDiff <= 3) {
    urgencyTier = 'CLOSES_IN_3_DAYS';
    urgencyLabel = `Closes in ${dayDiff} days`;
  } else if (dayDiff <= 7) {
    urgencyTier = 'CLOSES_IN_7_DAYS';
    urgencyLabel = `Closes in ${dayDiff} days`;
  } else if (dayDiff <= 14) {
    urgencyTier = 'CLOSING_SOON';
    urgencyLabel = `Closing soon (${dayDiff}d)`;
  }

  return {
    hasDeadline: true,
    deadlineAt: parsed.toISOString(),
    deadlineDisplayIST,
    deadlineStatus: isEstimated ? 'ESTIMATED' : 'EXACT',
    deadlineConfidence: isEstimated ? 'estimated' : 'employer_confirmed',
    deadlineSource: opp.deadlineSource || (isEstimated ? 'inferred' : 'employer'),
    urgencyTier,
    urgencyLabel,
    daysRemaining: dayDiff,
    hoursRemaining,
    isExpired: false,
    isClosingSoon: dayDiff <= 14
  };
}

/**
 * Generates in-app deadline reminders for saved, tracked, or eligible approaching-deadline opportunities.
 * Deduplicates by opportunityId + deadlineAt and respects dismissedReminders & profile preference.
 */
export function buildDeadlineReminders(db, scoredOpportunities = []) {
  if (db.profile?.deadlineRemindersEnabled === false) {
    return [];
  }
  const dismissedSet = new Set(db.dismissedDeadlineReminders || []);
  const trackedOppIds = new Set((db.applications || []).map(a => a.opportunityId).filter(Boolean));
  const appliedOppIds = new Set(
    (db.applications || [])
      .filter(a => ['Applied', 'Assessment', 'Interview', 'HR Round', 'Offer'].includes(a.stage))
      .map(a => a.opportunityId)
      .filter(Boolean)
  );

  const reminders = [];
  const seenKeys = new Set();

  for (const opp of scoredOpportunities) {
    const dm = opp.deadlineMetadata || evaluateDeadlineMetadata(opp);
    if (!dm.hasDeadline || dm.isExpired || dm.daysRemaining === null || dm.daysRemaining > 7) continue;
    if (appliedOppIds.has(opp.id)) continue;
    if (opp.verificationStatus === 'BROKEN_LINK' || opp.verificationStatus === 'VERIFIED_CLOSED') continue;

    const isRelevant = Boolean(opp.isSaved) || trackedOppIds.has(opp.id) || opp.eligibilityStatus === 'ELIGIBLE';
    if (!isRelevant) continue;

    const reminderKey = `${opp.id}::${dm.deadlineAt}`;
    if (seenKeys.has(reminderKey) || dismissedSet.has(reminderKey)) continue;
    seenKeys.add(reminderKey);

    reminders.push({
      id: reminderKey,
      opportunityId: opp.id,
      title: opp.title,
      company: opp.company,
      opportunityType: opp.opportunityType,
      isSaved: Boolean(opp.isSaved),
      isTracked: trackedOppIds.has(opp.id),
      eligibilityStatus: opp.eligibilityStatus || 'UNKNOWN',
      compatibilityScore: opp.compatibilityScore ?? opp.matchScore ?? 0,
      deadlineAt: dm.deadlineAt,
      deadlineDisplayIST: dm.deadlineDisplayIST,
      urgencyTier: dm.urgencyTier,
      urgencyLabel: dm.urgencyLabel,
      daysRemaining: dm.daysRemaining,
      actualApplicationUrl: opp.actualApplicationUrl || opp.originalListingUrl || null,
      originalListingUrl: opp.originalListingUrl || null,
      verificationStatus: opp.verificationStatus || 'UNKNOWN'
    });
  }

  reminders.sort((a, b) => {
    if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
    if (a.isSaved !== b.isSaved) return a.isSaved ? -1 : 1;
    return (b.compatibilityScore || 0) - (a.compatibilityScore || 0);
  });

  return reminders.slice(0, 20);
}
