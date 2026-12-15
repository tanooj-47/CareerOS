import {
  addCalendarDays,
  getLearnedTopicKeys,
  getOrCreateTopicProgress,
  getTopicsByTrack,
  toLocalDateString,
  transitionTopicStatus
} from './learningEngineService.js';
import { DSA_PROBLEM_BANK } from '../data/dsaProblemBank.js';

/**
 * Topologically orders curriculum topics so prerequisites always appear before dependent topics.
 * Applies track/level/strength/weakness priority tie-breaking within dependency constraints.
 */
function topologicalOrderTopics(topics, { level = 'Intermediate', strengths = [], weaknesses = [], completedSet = new Set() } = {}) {
  const byKey = new Map(topics.map(t => [t.topicKey, t]));
  const indeg = new Map();
  const children = new Map();
  for (const t of topics) {
    indeg.set(t.topicKey, 0);
    children.set(t.topicKey, []);
  }
  for (const t of topics) {
    for (const pre of (t.prerequisites || [])) {
      if (byKey.has(pre)) {
        indeg.set(t.topicKey, (indeg.get(t.topicKey) || 0) + 1);
        children.get(pre).push(t.topicKey);
      }
    }
  }

  const weaknessLower = weaknesses.map(s => String(s).toLowerCase());
  const strengthLower = strengths.map(s => String(s).toLowerCase());

  const scoreReadyNode = (t) => {
    let score = t.moduleNumber * -10;
    const text = `${t.title} ${t.moduleName || t.subject || t.section || ''} ${(t.subtopics || []).join(' ')}`.toLowerCase();
    // Beginner strictly builds lower modules earlier; Advanced promotes advanced modules slightly within DAG constraints
    if (level === 'Beginner') score += (20 - t.moduleNumber) * 5;
    if (level === 'Advanced' && (t.minLevel === 'Advanced' || t.priorityTier === 'advanced')) score += 12;
    if (weaknessLower.some(w => text.includes(w))) score += 25;
    if (strengthLower.some(s => text.includes(s)) || completedSet.has(t.topicKey)) score -= 8;
    return score;
  };

  const ready = topics.filter(t => indeg.get(t.topicKey) === 0);
  const ordered = [];
  const seen = new Set();

  while (ready.length > 0) {
    ready.sort((a, b) => scoreReadyNode(b) - scoreReadyNode(a));
    const cur = ready.shift();
    if (seen.has(cur.topicKey)) continue;
    seen.add(cur.topicKey);
    ordered.push(cur);

    for (const nxtKey of (children.get(cur.topicKey) || [])) {
      indeg.set(nxtKey, indeg.get(nxtKey) - 1);
      if (indeg.get(nxtKey) === 0) {
        ready.push(byKey.get(nxtKey));
      }
    }
  }

  // Fallback safeguard for any remaining node
  for (const t of topics) {
    if (!seen.has(t.topicKey)) ordered.push(t);
  }
  return ordered;
}

function buildChecklistForDay(topicsInDay, { track, level, preferredLanguage, isAcceleratedExposure }) {
  const items = [];
  for (const t of topicsInDay) {
    items.push({
      id: `chk_${t.topicKey}_concept`,
      label: `Study ${t.title} concept, dry run & edge cases`,
      completed: false
    });
    if (track === 'dsa') {
      const linkedProbs = DSA_PROBLEM_BANK.filter(p => p.topicKey === t.topicKey);
      items.push({
        id: `chk_${t.topicKey}_code`,
        label: isAcceleratedExposure
          ? `Walk through ${preferredLanguage} template & complexity bounds (Accelerated)`
          : `Solve ${Math.max(1, linkedProbs.length)} practice problem(s) in ${preferredLanguage}`,
        completed: false
      });
    } else if (track === 'cs') {
      items.push({
        id: `chk_${t.topicKey}_quiz`,
        label: `Complete concept check & scenario questions for ${t.subject}`,
        completed: false
      });
    } else {
      items.push({
        id: `chk_${t.topicKey}_arch`,
        label: `Draw architecture data flow & analyze bottlenecks/trade-offs`,
        completed: false
      });
    }
  }
  return items;
}

function allocateTopicsAcrossDays(orderedTopics, {
  track,
  level,
  totalDays,
  dailyStudyMinutes,
  preferredLanguage,
  strengths,
  weaknesses,
  completedSet,
  intensity,
  startDateStr,
  existingCompletedDays = []
}) {
  const startDayOffset = existingCompletedDays.length;
  const remainingTargetDays = Math.max(1, Number(totalDays) - startDayOffset);

  const strengthLower = strengths.map(s => String(s).toLowerCase());
  const weaknessLower = weaknesses.map(s => String(s).toLowerCase());

  // Compute target study minutes needed per remaining topic based on user level & prior mastery
  const pendingTopics = orderedTopics.filter(t => !existingCompletedDays.some(d => (d.topicKeys || []).includes(t.topicKey)));

  const intensityMultiplier = intensity === 'Intensive' ? 1.2 : intensity === 'Relaxed' ? 0.85 : 1.0;
  const effectiveDailyMins = Math.max(30, Math.round(Number(dailyStudyMinutes || 90) * intensityMultiplier));

  const weighted = pendingTopics.map(t => {
    const text = `${t.title} ${t.moduleName || t.subject || t.section || ''}`.toLowerCase();
    const isStrength = strengthLower.some(s => text.includes(s)) || completedSet.has(t.topicKey);
    const isWeakness = weaknessLower.some(w => text.includes(w));

    let weight = t.recommendedMinutes || 90;
    if (level === 'Beginner') weight = Math.round(weight * (t.priorityTier === 'specialized' ? 0.9 : 1.15));
    if (level === 'Intermediate' && isStrength) weight = Math.max(25, Math.round(weight * 0.35));
    if (level === 'Advanced' && (t.minLevel === 'Beginner' || isStrength)) weight = Math.max(20, Math.round(weight * 0.25));
    if (isWeakness) weight = Math.round(weight * 1.35);

    const isOptionalSpec = t.priorityTier === 'optional_specialization';
    const isAcceleratedRequired = t.priorityTier === 'specialized' || isOptionalSpec || (t.minLevel === 'Advanced' && level === 'Beginner');
    return { topic: t, weight, isStrength, isWeakness, isAcceleratedRequired, isOptionalSpec };
  });

  // Pack all pendingTopics into remainingTargetDays WITHOUT ever silently dropping any topic!
  const buckets = Array.from({ length: remainingTargetDays }, () => []);

  if (weighted.length <= remainingTargetDays) {
    // Spread larger/weaker topics across more than 1 day if slack exists!
    let cursorDay = 0;
    const totalWeight = weighted.reduce((s, w) => s + w.weight, 0) || 1;
    let remainingDaysPool = remainingTargetDays;

    for (let idx = 0; idx < weighted.length; idx++) {
      const item = weighted[idx];
      const remainingItems = weighted.length - idx - 1;
      const maxDaysForItem = Math.max(1, remainingDaysPool - remainingItems);
      const proportionalDays = Math.max(1, Math.min(2, Math.round((item.weight / totalWeight) * remainingTargetDays)));
      const span = Math.min(maxDaysForItem, item.isWeakness || item.topic.isCaseStudy ? Math.max(1, proportionalDays) : 1);

      for (let k = 0; k < span && cursorDay < remainingTargetDays; k++) {
        buckets[cursorDay].push({ ...item, partNumber: span > 1 ? k + 1 : null, partTotal: span > 1 ? span : null });
        cursorDay++;
      }
      remainingDaysPool -= span;
    }
    // Any remaining unassigned days become targeted mixed revision/weakness reinforcement days
    while (cursorDay < remainingTargetDays) {
      const focusItem = weighted.find(w => w.isWeakness) || weighted[cursorDay % Math.max(1, weighted.length)];
      if (focusItem) {
        buckets[cursorDay].push({ ...focusItem, isReinforcementDay: true });
      }
      cursorDay++;
    }
  } else {
    // Compressed short-duration schedule: combine adjacent topological topics cleanly without dropping ANY curriculum module
    const chunkSize = Math.ceil(weighted.length / remainingTargetDays);
    let idx = 0;
    for (let d = 0; d < remainingTargetDays && idx < weighted.length; d++) {
      const remainingTopicsCount = weighted.length - idx;
      const daysLeft = remainingTargetDays - d;
      const take = Math.max(1, Math.ceil(remainingTopicsCount / daysLeft));
      for (let c = 0; c < take && idx < weighted.length; c++) {
        buckets[d].push(weighted[idx++]);
      }
    }
  }

  const isShortDuration = remainingTargetDays < weighted.length || totalDays <= 30;
  const acceleratedTopics = [];
  const masteryFocusTopics = [];
  const optionalSpecTopics = [];
  const compressedTopicKeys = [];

  const generatedDays = buckets.map((bucketItems, offset) => {
    const dayNumber = startDayOffset + offset + 1;
    const scheduledDate = addCalendarDays(startDateStr, dayNumber - 1);
    const topicsInDay = bucketItems.map(b => b.topic);
    const uniqueTopics = [];
    const seenKeys = new Set();
    for (const t of topicsInDay) {
      if (!seenKeys.has(t.topicKey)) {
        seenKeys.add(t.topicKey);
        uniqueTopics.push(t);
      }
    }

    const primary = uniqueTopics[0];
    const hasAccelerated = isShortDuration && (bucketItems.length > 1 || bucketItems.some(b => b.isAcceleratedRequired));
    const allOptionalSpec = bucketItems.length > 0 && bucketItems.every(b => b.isOptionalSpec);
    const coverageDepth = bucketItems.some(b => b.isReinforcementDay)
      ? 'Reinforcement & Mock Drill'
      : allOptionalSpec
        ? 'Optional Advanced Specialization'
        : hasAccelerated
          ? 'Accelerated Exposure (Further Practice Required)'
          : (bucketItems.some(b => b.isWeakness) ? 'Core Learning & Weak-Area Focus' : 'Core Learning Mastery');

    uniqueTopics.forEach(t => {
      if (t.priorityTier === 'optional_specialization') optionalSpecTopics.push(t.title);
      if (hasAccelerated) {
        acceleratedTopics.push(t.title);
        compressedTopicKeys.push(t.topicKey);
      } else {
        masteryFocusTopics.push(t.title);
      }
    });

    const prerequisites = Array.from(new Set(uniqueTopics.flatMap(t => t.prerequisites || [])));
    const linkedPracticeIds = track === 'dsa'
      ? DSA_PROBLEM_BANK.filter(p => seenKeys.has(p.topicKey)).map(p => p.id)
      : [];

    const firstPart = bucketItems.find(b => b.partTotal > 1);
    const titleSuffix = firstPart ? ` (Part ${firstPart.partNumber}/${firstPart.partTotal})` : '';
    const dayTitle = uniqueTopics.length === 1
      ? `${uniqueTopics[0].title}${titleSuffix}`
      : `${uniqueTopics.map(t => t.moduleName || t.subject || t.section || t.title).slice(0, 2).join(' + ')}${uniqueTopics.length > 2 ? ` (+${uniqueTopics.length - 2})` : ''}`;

    const totalEstimatedMins = Math.min(
      effectiveDailyMins + 30,
      bucketItems.reduce((sum, b) => sum + b.weight, 0)
    );

    return {
      dayNumber,
      scheduledDate,
      title: dayTitle,
      primaryTopicKey: primary?.topicKey || null,
      topicKeys: Array.from(seenKeys),
      subtopics: uniqueTopics.flatMap(t => (t.subtopics || []).slice(0, 5)),
      learningObjectives: uniqueTopics.flatMap(t => t.learningObjectives || [`Understand core mechanics & trade-offs of ${t.title}`]),
      prerequisites,
      coverageDepth,
      isAcceleratedExposure: hasAccelerated,
      needsFurtherPractice: hasAccelerated || bucketItems.some(b => b.isWeakness),
      estimatedMinutes: totalEstimatedMins || effectiveDailyMins,
      preferredLanguage,
      linkedProblemIds: linkedPracticeIds,
      conceptualChallenge: primary?.conceptualChallenge || null,
      checklist: buildChecklistForDay(uniqueTopics, {
        track,
        level,
        preferredLanguage,
        isAcceleratedExposure: hasAccelerated
      }),
      revisionTargetDate: addCalendarDays(scheduledDate, 3),
      completed: false,
      completedAt: null
    };
  });

  const totalHoursAvailable = Math.round(((totalDays * effectiveDailyMins) / 60) * 10) / 10;
  const totalRecommendedHours = Math.round((orderedTopics.reduce((s, t) => s + (t.recommendedMinutes || 90), 0) / 60) * 10) / 10;

  let realismNotice = '';
  if (totalHoursAvailable < totalRecommendedHours) {
    realismNotice = `Honest Timeline Check (${totalDays} days / ~${totalHoursAvailable}h vs ~${totalRecommendedHours}h full curriculum depth): Zero core topics were deleted. High-frequency interview foundations stay at Core Mastery depth, while compressed/advanced modules (${Array.from(new Set(acceleratedTopics)).slice(0, 5).join(', ') || 'specialized extensions'}) are tagged as "Accelerated Exposure" requiring additional follow-up practice beyond this timeline.`;
  } else {
    realismNotice = `Balanced Timeline (${totalDays} days / ~${totalHoursAvailable}h): Covers every required module in dependency order with dedicated depth on weaknesses (${weaknesses.join(', ') || 'core interview themes'}) and automatic 3-day spaced revision checkpoints.`;
  }

  return {
    days: [...existingCompletedDays, ...generatedDays],
    realismNotice,
    coverageSummary: {
      totalTopicsCovered: orderedTopics.length,
      acceleratedTopicsCount: new Set(acceleratedTopics).size,
      masteryFocusTopicsCount: new Set(masteryFocusTopics).size,
      optionalSpecializationCount: new Set(optionalSpecTopics).size,
      compressedTopics: Array.from(new Set(acceleratedTopics)),
      furtherPracticeRequiredTopics: Array.from(new Set(acceleratedTopics)),
      compressedTopicKeys: Array.from(new Set(compressedTopicKeys)),
      optionalSpecializationTopics: Array.from(new Set(optionalSpecTopics)),
      totalHoursAvailable,
      totalRecommendedHours
    }
  };
}

export function createLearningPlan(db, {
  track = 'dsa',
  level = 'Intermediate',
  totalDays = 30,
  dailyStudyMinutes = 90,
  preferredLanguage = 'C++',
  strengths = [],
  weaknesses = [],
  completedTopicKeys = [],
  targetDate = null,
  intensity = 'Balanced',
  timezoneOffsetMinutes = null
}) {
  const validTrack = ['dsa', 'cs', 'system_design'].includes(track) ? track : 'dsa';
  const topics = getTopicsByTrack(validTrack);
  if (topics.length === 0) throw new Error(`No curriculum topics registered for track: ${validTrack}`);

  const daysInt = Math.max(5, Math.min(180, Number(totalDays) || 30));
  const minsInt = Math.max(20, Math.min(480, Number(dailyStudyMinutes) || 90));
  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const startDateStr = toLocalDateString(new Date(), tz);

  // Sync explicitly known prior completed topics into shared progress ledger cleanly
  const learnedExisting = new Set(getLearnedTopicKeys(db, validTrack));
  for (const tk of (completedTopicKeys || [])) {
    learnedExisting.add(tk);
    transitionTopicStatus(db, tk, 'Learned', {
      timezoneOffsetMinutes: tz,
      evidenceNote: `Marked already understood when initializing ${validTrack.toUpperCase()} plan`,
      triggerReason: 'Prior knowledge baseline check (+3 day revision)'
    });
  }

  // Weaknesses flagged upfront mark topic Needs Practice if introduced later or track prioritization
  const ordered = topologicalOrderTopics(topics, {
    level,
    strengths,
    weaknesses,
    completedSet: learnedExisting
  });

  // Archive/pause previous active plan for the same track without destroying any completed progress
  db.learningPlans = Array.isArray(db.learningPlans) ? db.learningPlans : [];
  for (const p of db.learningPlans) {
    if (p.track === validTrack && p.status === 'active') {
      p.status = 'paused';
      p.updatedAt = new Date().toISOString();
    }
  }

  const allocated = allocateTopicsAcrossDays(ordered, {
    track: validTrack,
    level,
    totalDays: daysInt,
    dailyStudyMinutes: minsInt,
    preferredLanguage,
    strengths,
    weaknesses,
    completedSet: learnedExisting,
    intensity,
    startDateStr
  });

  const planTitleMap = {
    dsa: `DSA Master Curriculum (${daysInt}-Day ${level} Plan · ${preferredLanguage})`,
    cs: `Core CS Fundamentals (${daysInt}-Day ${level} Plan)`,
    system_design: `System Design Architecture (${daysInt}-Day ${level} Plan)`
  };

  const plan = {
    id: `plan_${validTrack}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    track: validTrack,
    title: planTitleMap[validTrack],
    level,
    totalDays: daysInt,
    dailyStudyMinutes: minsInt,
    preferredLanguage,
    strengths: Array.isArray(strengths) ? strengths : [],
    weaknesses: Array.isArray(weaknesses) ? weaknesses : [],
    completedTopicsOnInit: Array.from(learnedExisting),
    targetDate: targetDate || null,
    intensity,
    timezoneOffsetMinutes: tz,
    status: 'active',
    startDate: startDateStr,
    days: allocated.days,
    realismNotice: allocated.realismNotice,
    coverageSummary: allocated.coverageSummary,
    scheduleAdjustmentLog: [
      {
        timestamp: new Date().toISOString(),
        action: 'CREATED',
        summary: `Initialized ${daysInt}-day ${level} plan (${minsInt} min/day) covering all ${topics.length} ${validTrack.toUpperCase()} modules.`
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.learningPlans.unshift(plan);
  return plan;
}

export function replanExistingPlan(db, planId, updates = {}) {
  const plan = (db.learningPlans || []).find(p => p.id === planId);
  if (!plan) throw new Error('Learning plan not found.');

  const completedDays = (plan.days || []).filter(d => d.completed);
  const completedKeysSet = new Set([
    ...getLearnedTopicKeys(db, plan.track),
    ...completedDays.flatMap(d => d.topicKeys || [])
  ]);

  const newTotalDays = Math.max(
    completedDays.length + 1,
    Math.min(180, Number(updates.totalDays ?? plan.totalDays))
  );
  const newDailyMins = Math.max(20, Math.min(480, Number(updates.dailyStudyMinutes ?? plan.dailyStudyMinutes)));
  const newLevel = updates.level || plan.level;
  const newIntensity = updates.intensity || plan.intensity;
  const newStrengths = Array.isArray(updates.strengths) ? updates.strengths : plan.strengths;
  const newWeaknesses = Array.isArray(updates.weaknesses) ? updates.weaknesses : plan.weaknesses;
  const newLang = updates.preferredLanguage || plan.preferredLanguage || 'C++';

  const topics = getTopicsByTrack(plan.track);
  const ordered = topologicalOrderTopics(topics, {
    level: newLevel,
    strengths: newStrengths,
    weaknesses: newWeaknesses,
    completedSet: completedKeysSet
  });

  const pendingCountBefore = Math.max(0, (plan.days || []).length - completedDays.length);
  const reallocated = allocateTopicsAcrossDays(ordered, {
    track: plan.track,
    level: newLevel,
    totalDays: newTotalDays,
    dailyStudyMinutes: newDailyMins,
    preferredLanguage: newLang,
    strengths: newStrengths,
    weaknesses: newWeaknesses,
    completedSet: completedKeysSet,
    intensity: newIntensity,
    startDateStr: plan.startDate,
    existingCompletedDays: completedDays
  });

  plan.totalDays = newTotalDays;
  plan.dailyStudyMinutes = newDailyMins;
  plan.level = newLevel;
  plan.intensity = newIntensity;
  plan.strengths = newStrengths;
  plan.weaknesses = newWeaknesses;
  plan.preferredLanguage = newLang;
  plan.days = reallocated.days;
  plan.realismNotice = reallocated.realismNotice;
  plan.coverageSummary = reallocated.coverageSummary;
  plan.updatedAt = new Date().toISOString();

  const remainingAfter = plan.days.length - completedDays.length;
  plan.scheduleAdjustmentLog = [
    {
      timestamp: plan.updatedAt,
      action: 'REPLANNED',
      summary: `Rescheduled remaining tasks across ${remainingAfter} days (was ${pendingCountBefore} remaining) at ${newDailyMins} min/day while preserving all ${completedDays.length} completed day(s) and spaced revision history.`
    },
    ...(plan.scheduleAdjustmentLog || [])
  ].slice(0, 15);

  return plan;
}

export function managePlanLifecycle(db, planId, action, { confirmedRestart = false, timezoneOffsetMinutes = null } = {}) {
  const plan = (db.learningPlans || []).find(p => p.id === planId);
  if (!plan) throw new Error('Learning plan not found.');

  if (action === 'pause') {
    plan.status = 'paused';
    plan.updatedAt = new Date().toISOString();
    return plan;
  }
  if (action === 'resume') {
    for (const p of (db.learningPlans || [])) {
      if (p.track === plan.track && p.id !== plan.id && p.status === 'active') p.status = 'paused';
    }
    plan.status = 'active';
    plan.updatedAt = new Date().toISOString();
    return plan;
  }
  if (action === 'restart') {
    if (!confirmedRestart) {
      throw new Error('Plan restart requires explicit user confirmation (confirmedRestart: true) so historical learning logs remain safe.');
    }
    plan.status = 'restarted';
    plan.updatedAt = new Date().toISOString();
    // Create fresh active plan preserving global topicProgress and revisionSchedules untouched!
    return createLearningPlan(db, {
      track: plan.track,
      level: plan.level,
      totalDays: plan.totalDays,
      dailyStudyMinutes: plan.dailyStudyMinutes,
      preferredLanguage: plan.preferredLanguage,
      strengths: plan.strengths,
      weaknesses: plan.weaknesses,
      targetDate: plan.targetDate,
      intensity: plan.intensity,
      timezoneOffsetMinutes: timezoneOffsetMinutes ?? plan.timezoneOffsetMinutes
    });
  }
  throw new Error(`Unsupported lifecycle action: ${action}`);
}

export function completePlanDayAndTopics(db, planId, dayNumber, { timezoneOffsetMinutes = null, confidenceRating = 3 } = {}) {
  const plan = (db.learningPlans || []).find(p => p.id === planId);
  if (!plan) throw new Error('Learning plan not found.');
  const day = (plan.days || []).find(d => Number(d.dayNumber) === Number(dayNumber));
  if (!day) throw new Error(`Day ${dayNumber} not found in plan.`);

  const nowIso = new Date().toISOString();
  day.completed = true;
  day.completedAt = nowIso;
  if (Array.isArray(day.checklist)) {
    day.checklist.forEach(c => { c.completed = true; });
  }

  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : plan.timezoneOffsetMinutes;

  const createdRevisions = [];
  for (const tk of (day.topicKeys || [])) {
    const res = transitionTopicStatus(db, tk, 'Learned', {
      timestamp: nowIso,
      timezoneOffsetMinutes: tz,
      confidenceRating,
      practiceDone: true,
      evidenceNote: `Completed Day ${day.dayNumber} of ${plan.title}`,
      triggerReason: `Day ${day.dayNumber} completion -> automatic 3-day spaced revision`
    });
    if (res.revisionSchedule) {
      createdRevisions.push(res.revisionSchedule);
    }
  }

  // Mark plan completed if all days finished
  if ((plan.days || []).every(d => d.completed)) {
    plan.status = 'completed';
  }
  plan.updatedAt = nowIso;

  return { plan, day, scheduledRevisions: createdRevisions };
}
