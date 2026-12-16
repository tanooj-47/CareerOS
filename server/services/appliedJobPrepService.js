import {
  diffCalendarDays,
  evaluateEvidenceRubric,
  recordPrepWeaknessSignal,
  toLocalDateString
} from './learningEngineService.js';

export const PREP_QUESTION_CATEGORIES = [
  'Company & Role Understanding',
  'Technical Fundamentals',
  'DSA & Coding',
  'Programming Language Concepts',
  'Backend / Frontend Concepts',
  'Database & SQL',
  'Operating Systems',
  'Computer Networks',
  'DBMS',
  'Object-Oriented Programming',
  'System Design',
  'Project-Based Questions',
  'Resume-Based Questions',
  'Behavioral Questions',
  'Practical Debugging & Problem-Solving',
  'Job-Description Stack Specific'
];

export const CONFIGURABLE_INTERVIEW_ROUNDS = [
  'Online Assessment',
  'Coding Round',
  'Technical Interview 1',
  'Technical Interview 2',
  'Project Deep Dive',
  'System Design',
  'HR / Behavioral'
];

const STAGE_PRIORITY_WEIGHT = {
  'Interview': 100,
  'HR Round': 95,
  'Assessment': 85,
  'Applied': 70,
  'Preparing': 60,
  'Saved': 45,
  'Interested': 35,
  'Offer': 10,
  'Rejected': 0,
  'Withdrawn': 0
};

export function splitRequiredVsPreferredSkills(opp = {}) {
  const skills = Array.isArray(opp.skills) ? opp.skills : [];
  const desc = String(opp.description || '').toLowerCase();
  const required = [];
  const preferred = [];

  for (const s of skills) {
    const sl = s.toLowerCase();
    const prefWindow = desc.indexOf(sl) !== -1
      ? desc.slice(Math.max(0, desc.indexOf(sl) - 60), desc.indexOf(sl) + 20)
      : '';
    if (/(preferred|bonus|nice to have|plus|good to have|optional)/.test(prefWindow)) {
      preferred.push(s);
    } else {
      required.push(s);
    }
  }
  return { required, preferred };
}

export function getPrioritizedAppliedJobs(db, timezoneOffsetMinutes = null) {
  const todayLocal = toLocalDateString(new Date(), timezoneOffsetMinutes);
  const weakKeys = new Set((db.topicProgress || []).filter(p => p.status === 'Needs Practice').map(p => p.title.toLowerCase()));
  const workspaces = db.jobPrepWorkspaces || [];

  return (db.applications || [])
    .map(appItem => {
      const opp = (db.opportunities || []).find(o => o.id === appItem.opportunityId) || {};
      const archive = appItem.submittedResumeArchiveId
        ? (db.submittedResumeArchives || []).find(a => a.id === appItem.submittedResumeArchiveId) || null
        : null;
      const ws = workspaces.find(w => w.applicationId === appItem.id) || null;

      // Never invent an interviewDate if none exists on real application record
      const interviewDate = appItem.interviewDate ? String(appItem.interviewDate).split('T')[0] : null;
      const daysUntilInterview = interviewDate ? diffCalendarDays(todayLocal, interviewDate) : null;

      let priorityScore = STAGE_PRIORITY_WEIGHT[appItem.stage] ?? 40;
      if (daysUntilInterview !== null) {
        if (daysUntilInterview >= 0 && daysUntilInterview <= 3) priorityScore += 120;
        else if (daysUntilInterview > 3 && daysUntilInterview <= 14) priorityScore += 80;
        else if (daysUntilInterview > 14) priorityScore += 40;
      }
      const { required, preferred } = splitRequiredVsPreferredSkills(opp);
      const matchesWeakSkill = required.some(s => Array.from(weakKeys).some(w => w.includes(s.toLowerCase())));
      if (matchesWeakSkill) priorityScore += 15;

      const questionsTotal = ws?.questions?.length || 0;
      const questionsPracticed = ws ? ws.questions.filter(q => q.status && q.status !== 'unattempted').length : 0;

      return {
        applicationId: appItem.id,
        opportunityId: appItem.opportunityId || null,
        company: appItem.company || opp.company || 'Employer',
        jobTitle: appItem.title || opp.title || 'Software Engineer Role',
        stage: appItem.stage || 'Saved',
        applicationStatus: appItem.stage || 'Saved',
        interviewDate,
        daysUntilInterview,
        priorityScore,
        location: appItem.location || opp.location || 'Not disclosed',
        experienceRequired: opp.experience || 'Not disclosed',
        roleCategory: opp.roleCategory || (appItem.opportunityType === 'internship' ? 'Internship' : 'Software Engineering'),
        requiredSkills: required,
        preferredSkills: preferred,
        descriptionExcerpt: opp.description ? opp.description.slice(0, 500) : 'Full job description not archived on source listing.',
        hasSubmittedResumeArchive: Boolean(archive),
        submittedResumeInfo: archive ? {
          archiveId: archive.id,
          filename: archive.submittedFilename,
          submittedAt: archive.submittedAt
        } : null,
        workspaceSummary: ws ? {
          workspaceId: ws.id,
          preferredLanguage: ws.preferredLanguage,
          questionsTotal,
          questionsPracticed,
          progressPercent: Math.round((questionsPracticed / Math.max(1, questionsTotal)) * 100)
        } : null
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

function makeStarterSnippet(lang = 'C++', fnName = 'solve', signatureHint = 'const vector<int>& nums') {
  if (lang === 'Python') return `def ${fnName}(nums):\n    # Write optimal Python solution\n    pass\n`;
  if (lang === 'Java') return `class Solution {\n    public int ${fnName}(int[] nums) {\n        // Write optimal Java solution\n        return 0;\n    }\n}\n`;
  if (lang === 'JavaScript') return `function ${fnName}(nums) {\n  // Write optimal JavaScript solution\n}\n`;
  return `#include <bits/stdc++.h>\nusing namespace std;\n\n// Preferred C++ Starter\nint ${fnName}(${signatureHint}) {\n    // State time & space complexity cleanly\n    return 0;\n}\n`;
}

export function deriveRoleAndDomainProfile(appItem = {}, opp = {}, db = {}) {
  const jobTitle = appItem.title || opp.title || 'Software Engineer';
  const roleCat = String(opp.roleCategory || '').toLowerCase();
  const textBlob = `${jobTitle} ${roleCat} ${opp.department || ''} ${opp.description || ''} ${(opp.skills || []).join(' ')}`.toLowerCase();

  let roleArchetype = 'core_sde';
  if (roleCat.includes('ai') || /\b(ml|llm|pytorch|tensorflow|nlp|transformer|embedding|rag|data scientist|deep learning)\b/.test(textBlob)) {
    roleArchetype = 'ai_ml';
  } else if (roleCat.includes('frontend') || /\b(frontend|react|next\.js|vue|angular|css|dom|browser|ui engineer|web vitals)\b/.test(textBlob)) {
    roleArchetype = 'frontend';
  } else if (roleCat.includes('full') || (/\breact|frontend\b/.test(textBlob) && /\bnode|postgres|sql|redis|api|backend\b/.test(textBlob))) {
    roleArchetype = 'fullstack';
  } else if (roleCat.includes('backend') || /\b(backend|distributed|microservice|kafka|postgres|redis|go|spring|grpc|api|payment)\b/.test(textBlob)) {
    roleArchetype = 'backend';
  }

  const domainSignals = [];
  if (/(payment|fintech|ledger|stripe|razorpay|checkout|wallet|billing)/.test(textBlob)) domainSignals.push('fintech_payments');
  if (/(kafka|queue|worker|rate limit|cache|redis|shard|scale|high throughput|distributed)/.test(textBlob)) domainSignals.push('high_scale_distributed');
  if (/(llm|embedding|vector|pytorch|inference|model|rag)/.test(textBlob)) domainSignals.push('ml_systems');
  if (/(react|hydration|accessibility|web vitals|dom|canvas|bundle)/.test(textBlob)) domainSignals.push('browser_ui_perf');
  if (/(kubernetes|docker|terraform|observability|ci\/cd|linux)/.test(textBlob)) domainSignals.push('cloud_infra');

  const profile = db?.profile || {};
  const candidateSkills = Array.isArray(profile.skills) ? profile.skills : [];
  const candidateEducation = [profile.degree, profile.institution, profile.graduationYear].filter(Boolean).join(' · ');

  return {
    roleArchetype,
    domainSignals,
    isFrontend: roleArchetype === 'frontend',
    isAiMl: roleArchetype === 'ai_ml',
    isBackendLike: roleArchetype === 'backend' || roleArchetype === 'fullstack',
    isIntern: appItem.opportunityType === 'internship' || /intern/i.test(jobTitle),
    candidateSkills,
    candidateEducation
  };
}

export function collectPriorPrepHistory(db, currentApplicationId = null) {
  const seenConcepts = new Set();
  const seenIntents = new Set();
  const weakConceptCounts = new Map();

  for (const ws of (db.jobPrepWorkspaces || [])) {
    if (ws.applicationId === currentApplicationId) continue;
    for (const q of (ws.questions || [])) {
      if (q.conceptKey) seenConcepts.add(q.conceptKey);
      if (q.intentKey) seenIntents.add(q.intentKey);
    }
  }

  for (const sim of (db.interviewSimulations || [])) {
    if (sim.applicationId === currentApplicationId) continue;
    for (const t of (sim.turns || [])) {
      if (t.conceptKey) {
        seenConcepts.add(t.conceptKey);
        if ((t.scores?.overall ?? 100) < 60) {
          weakConceptCounts.set(t.conceptKey, (weakConceptCounts.get(t.conceptKey) || 0) + 1);
        }
      }
      if (t.intentKey) seenIntents.add(t.intentKey);
    }
  }

  return { seenConcepts, seenIntents, weakConceptCounts };
}

function pickDistinctVariant(candidates, { seenConcepts, seenIntents, weakConceptCounts, revisitFundamentals = false }) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const annotated = candidates.map((c, idx) => {
    const usedConcept = Boolean(c.conceptKey && seenConcepts.has(c.conceptKey));
    const usedIntent = Boolean(c.intentKey && seenIntents.has(c.intentKey));
    const priorWeak = Boolean(c.conceptKey && weakConceptCounts.has(c.conceptKey));
    let priority = 0;
    if (revisitFundamentals) {
      priority = priorWeak ? 120 : usedConcept ? 60 : 20;
    } else {
      if (!usedConcept && !usedIntent) priority += 100;
      else if (!usedIntent) priority += 40;
      if (priorWeak) priority += 15;
    }
    return { item: c, priority, usedConcept, usedIntent, priorWeak, idx };
  }).sort((a, b) => (b.priority - a.priority) || (a.idx - b.idx));

  const chosen = annotated[0];
  const wasRevisited = chosen.usedConcept || chosen.usedIntent;
  return {
    ...chosen.item,
    isRevisit: wasRevisited,
    revisitReason: !wasRevisited
      ? null
      : revisitFundamentals
        ? (chosen.priorWeak ? 'Intentional Review: Re-practicing previously weak concept.' : 'Intentional Revisit Fundamentals mode enabled.')
        : 'Role-specific variant re-framed across prior applications (limited variant pool).'
  };
}

export function mapCategoryToCurriculumTopic(category, linkedTopicKey = null) {
  if (linkedTopicKey) return linkedTopicKey;
  const map = {
    'Operating Systems': 'cs_os_sync_mutex_deadlocks',
    DBMS: 'cs_dbms_transactions_acid_indexing',
    'Database & SQL': 'cs_dbms_transactions_acid_indexing',
    'Computer Networks': 'cs_cn_http_tcp_dns_tls',
    'Object-Oriented Programming': 'cs_oop_design_principles',
    'Programming Language Concepts': 'cs_oop_design_principles',
    'Backend / Frontend Concepts': 'sd_foundations_requirements_cap_tradeoffs',
    'Job-Description Stack Specific': 'sd_foundations_requirements_cap_tradeoffs',
    'System Design': 'sd_foundations_requirements_cap_tradeoffs',
    'DSA & Coding': 'dsa_arrays_prefix_two_pointers',
    'Practical Debugging & Problem-Solving': 'dsa_searching_sorting',
    'Technical Fundamentals': 'dsa_complexity_foundations'
  };
  return map[category] || null;
}

function buildRoleVariantBanks({ company, jobTitle, roleProfile, primaryLang, focusTech, secondaryTech, allJobTechs }) {
  const { roleArchetype, isFrontend, isAiMl, isIntern, domainSignals } = roleProfile;
  const scaleLabel = domainSignals.includes('fintech_payments')
    ? 'idempotent payment ledgers and strict balance invariants'
    : domainSignals.includes('ml_systems')
      ? 'low-latency model serving and batch inference queues'
      : domainSignals.includes('browser_ui_perf')
        ? '60fps main-thread responsiveness and hydration budgets'
        : `${company}'s core production workflows`;

  const dsaVariants = {
    backend: [
      {
        conceptKey: 'sliding_window_rate_limiter',
        intentKey: 'dsa_stream_latency_window',
        linkedTopicKey: 'dsa_stacks_queues_monotonic',
        topic: 'Sliding Window P95 Latency & Concurrent Request Limit',
        prompt: `Given a stream of API requests [timestamp, durationMs] for ${company}'s ${focusTech} backend, compute maximum concurrent active requests and sliding T-second window ceiling cleanly in ${primaryLang}.`,
        expectedConcepts: ['deque', 'min-heap', 'complexity', 'o(n log n)', 'boundary'],
        evaluationCriteria: ['Maintains sorted active expiry boundaries', 'Handles inclusive/exclusive window edge timestamps'],
        starterFn: ['analyzeRequestWindow', 'const vector<pair<int,int>>& events, int T'],
        solution: 'Maintain expiry min-heap or sorted start/end sweep events in O(N log N) time; verify strict `<` vs `<=` tie-breaking at boundary T.'
      },
      {
        conceptKey: 'lru_eviction_cache',
        intentKey: 'dsa_o1_cache_design',
        linkedTopicKey: 'dsa_linked_lists',
        topic: 'O(1) Thread-Safe Cache Eviction & Key Frequency Promotion',
        prompt: `Design an O(1) \`get\` / \`put\` bounded cache in ${primaryLang} suitable for caching ${focusTech} hot responses while preventing stale reads on key overwrite.`,
        expectedConcepts: ['hash map', 'doubly linked list', 'o(1)', 'eviction', 'iterator'],
        evaluationCriteria: ['Combines hash lookup with O(1) doubly-linked node splice', 'Updates existing key order without leaking node count'],
        starterFn: ['simulateLru', 'int capacity, const vector<vector<int>>& ops'],
        solution: 'Pair hash map `key -> list iterator` with doubly-linked list MRU/LRU ends so promote & evict execute in O(1).'
      }
    ],
    frontend: [
      {
        conceptKey: 'virtual_scroll_binary_search',
        intentKey: 'dsa_ui_viewport_search',
        linkedTopicKey: 'dsa_searching_sorting',
        topic: 'Variable-Height Virtualized List Binary Search',
        prompt: `In a ${focusTech} feed rendering 50,000 variable-height rows, compute prefix offsets and use binary search in ${primaryLang} to find the exact visible index slice \`[startIdx..endIdx]\` for scroll offset \`scrollTop\` and viewport height \`H\`.`,
        expectedConcepts: ['prefix sum', 'binary search', 'o(log n)', 'boundary', 'viewport'],
        evaluationCriteria: ['Maintains monotonic cumulative height prefix array', 'Handles binary search lower-bound for off-screen start/end indices'],
        starterFn: ['findVisibleRange', 'const vector<int>& heights, int scrollTop, int viewportH'],
        solution: 'Maintain prefix sum `cumHeight[i]` of item bottoms; run upper/lower-bound binary search in O(log N) on every scroll frame.'
      },
      {
        conceptKey: 'async_task_pool_scheduler',
        intentKey: 'dsa_frontend_concurrency_limit',
        linkedTopicKey: 'dsa_heaps_priority_queues',
        topic: 'Bounded Concurrency Request Pool With Priority Cancellation',
        prompt: `Implement a client request dispatcher in ${primaryLang} running at most \`K\` concurrent UI fetches (e.g., prefetching visible tiles while deprioritizing offscreen items).`,
        expectedConcepts: ['queue', 'concurrency', 'priority', 'cancellation', 'amortized'],
        evaluationCriteria: ['Caps in-flight tasks strictly <= K', 'Promotes high-priority visible tasks ahead of background fetches'],
        starterFn: ['scheduleTasks', 'const vector<int>& durations, int k'],
        solution: 'Use a priority queue / FIFO waiting queue with atomic active slot counters decremented cleanly inside finally/completion hooks.'
      }
    ],
    ai_ml: [
      {
        conceptKey: 'top_k_beam_merge',
        intentKey: 'dsa_topk_candidate_merge',
        linkedTopicKey: 'dsa_heaps_priority_queues',
        topic: 'Top-K Beam Candidate Stream Merge (Min-Heap O(N log K))',
        prompt: `Merge \`M\` sorted log-probability token candidate lists returning top-K global hypotheses in O(K log M) without sorting all N candidates in ${primaryLang}.`,
        expectedConcepts: ['min-heap', 'priority_queue', 'o(k log m)', 'frontier', 'boundary'],
        evaluationCriteria: ['Pushes initial head of each beam without exhausting lists', 'Maintains O(log M) heap pop/push invariant'],
        starterFn: ['mergeTopBeams', 'const vector<vector<int>>& beams, int k'],
        solution: 'Seed heap with index 0 of each sorted list (`score, listId, idx`) and extract-push up to K times in O((M + K) log M).'
      },
      {
        conceptKey: 'prefix_cdf_sampling',
        intentKey: 'dsa_weighted_cdf_search',
        linkedTopicKey: 'dsa_arrays_prefix_two_pointers',
        topic: 'Logit Probability Weighted Sampling via Prefix CDF Binary Search',
        prompt: `Given unnormalized token weights \`w[0..N-1]\`, build a cumulative weight array in O(N) and sample exact token indices in O(log N) per generated token.`,
        expectedConcepts: ['prefix sum', 'binary search', 'o(log n)', 'precision', 'invariant'],
        evaluationCriteria: ['Uses strict upper/lower bound alignment against `[0, totalSum)`', 'Handles zero-weight entries without false selection'],
        starterFn: ['sampleIndex', 'const vector<double>& prefixWeights, double target'],
        solution: 'Accumulate strictly non-decreasing prefix sums and apply `lower_bound` / first element `> target` avoiding zero-weight bins.'
      }
    ],
    core_sde: [
      {
        conceptKey: 'interval_merge_conflicts',
        intentKey: 'dsa_sweep_intervals',
        linkedTopicKey: 'dsa_greedy',
        topic: 'Overlapping Deployment Window Merging & Gap Analysis',
        prompt: `Given scheduled rollout intervals \`[start, end]\`, compute the minimum number of overlapping windows to remove (or machines needed) cleanly in ${primaryLang}.`,
        expectedConcepts: ['sort', 'greedy', 'end time', 'overlap', 'o(n log n)'],
        evaluationCriteria: ['Sorts by end time (for removals) or start+heap (for rooms)', 'Distinguishes touching boundary `[a, b]` vs `[b, c]`'],
        starterFn: ['minConflicts', 'vector<vector<int>>& intervals'],
        solution: 'Sort by earliest finish time `b[1]` and greedily retain non-overlapping slots (`nextStart >= curEnd`), costing O(N log N).'
      },
      {
        conceptKey: 'dag_dependency_order',
        intentKey: 'dsa_kahn_topological_cycle',
        linkedTopicKey: 'dsa_graphs_traversals_topo',
        topic: 'Build Task DAG Execution Order & Cycle Detection',
        prompt: `Resolve build/service dependencies across \`N\` modules with directed prerequisite pairs \`[u, v]\`, returning valid execution order or detecting cycles in O(V + E).`,
        expectedConcepts: ['indegree', 'kahn', 'queue', 'cycle', 'o(v + e)'],
        evaluationCriteria: ['Tracks indegree counters accurately', 'Verifies emitted count equals N to flag cycle cleanly'],
        starterFn: ['resolveDependencies', 'int n, const vector<vector<int>>& edges'],
        solution: "Run Kahn's BFS from all `indegree == 0` nodes; if fewer than N nodes emit, a dependency cycle exists."
      }
    ]
  };

  const debugVariants = {
    backend: [
      {
        conceptKey: 'dbg_binary_search_loop',
        intentKey: 'debug_bsearch_boundary',
        linkedTopicKey: 'dsa_searching_sorting',
        topic: 'Binary Search Capacity Allocator Infinite Loop & Overflow',
        prompt: `Debug why \`while (lo <= hi) { mid=(lo+hi)/2; if (ok(mid)) hi=mid; else lo=mid+1; }\` freezes on ${company} worker sizing inputs in ${primaryLang}; trace the exact 2-element failing state and fix both loop invariant and integer overflow.`,
        expectedConcepts: ['infinite loop', 'lo == hi', 'lo < hi', 'lo + (hi - lo) / 2', 'overflow'],
        evaluationCriteria: ['Shows exact `lo == hi` non-shrinking step', 'Replaces `(lo+hi)/2` with overflow-safe midpoint + `lo < hi`'],
        starterFn: ['findMinCapacity', 'int lo, int hi'],
        solution: 'With `hi = mid` and `lo <= hi`, `lo == hi == mid` repeats endlessly whenever `ok(mid)` is true; switch guard to `lo < hi` and midpoint `lo + (hi - lo) / 2`.'
      },
      {
        conceptKey: 'dbg_cache_stampede_race',
        intentKey: 'debug_stampede_thundering_herd',
        linkedTopicKey: 'sd_caching_redis_cdns',
        topic: 'Thundering Herd Cache Stampede & Stale Write Race',
        prompt: `Production CPU spikes to 100% every 60s when a popular cache key expires under ${focusTech}. Trace the check-then-set race condition causing DB collapse and design a singleflight/lock fix.`,
        expectedConcepts: ['thundering herd', 'singleflight', 'ttl jitter', 'race condition', 'stale'],
        evaluationCriteria: ['Traces simultaneous cache miss DB pile-up', 'Applies request coalescing (singleflight) or mutex/jittered TTL'],
        starterFn: ['coalesceFetch', 'const string& key'],
        solution: 'Concurrent cache misses rebuild identical expensive queries simultaneously; deduplicate concurrent loads via singleflight mutex + TTL random jitter.'
      }
    ],
    frontend: [
      {
        conceptKey: 'dbg_react_stale_closure',
        intentKey: 'debug_async_race_closure',
        linkedTopicKey: 'dsa_recursion_backtracking',
        topic: 'Stale Closure & Out-of-Order Search Fetch Race in React',
        prompt: `Users typing fast in a React search box intermittently see older search results overwrite newer ones. Trace the async response race and stale closure cause, then fix cleanly using AbortController or cleanup flags.`,
        expectedConcepts: ['abortcontroller', 'cleanup', 'race condition', 'stale closure', 'useeffect'],
        evaluationCriteria: ['Explains earlier slower network response resolving last', 'Uses Effect cleanup abort/ignore flag so stale responses discard'],
        starterFn: ['reconcileQueryResult', 'int latestSeq, int resSeq'],
        solution: 'Earlier network call finishing late mutates state with stale results; pass `AbortController` signal or track latest request sequence ID in Effect cleanup.'
      },
      {
        conceptKey: 'dbg_react_index_key_bug',
        intentKey: 'debug_reconciliation_key',
        linkedTopicKey: 'dsa_arrays_prefix_two_pointers',
        topic: 'Array-Index Key State Corruption & Unnecessary DOM Re-render',
        prompt: `Prepending a row to a React list with \`key={index}\` copies text input state onto the wrong item. Trace React Fiber reconciliation behavior and explain the exact structural fix.`,
        expectedConcepts: ['reconciliation', 'stable id', 'fiber', 'index key', 'dom'],
        evaluationCriteria: ['Traces React matching shifted index `0` to previous node state', 'Switches key to immutable entity ID'],
        starterFn: ['diffStableKeys', 'const vector<string>& oldIds, const vector<string>& newIds'],
        solution: 'Index keys bind positional child component state to shifted elements during prepend/delete; always supply stable unique entity IDs.'
      }
    ],
    ai_ml: [
      {
        conceptKey: 'dbg_ml_train_val_leak',
        intentKey: 'debug_pipeline_leakage',
        linkedTopicKey: 'dsa_hashing',
        topic: 'Normalization Data Leakage & Offline/Online Feature Skew',
        prompt: `An ML classifier scores 98% validation AUC offline on ${scaleLabel} yet degrades sharply in production. Debug how scaler fitting BEFORE train/val split or look-ahead time features corrupt metrics.`,
        expectedConcepts: ['data leakage', 'fit_transform', 'train split', 'feature skew', 'distribution'],
        evaluationCriteria: ['Identifies `fit()` run on combined/validation statistics', 'Separates fit strictly on train split & point-in-time feature logging'],
        starterFn: ['auditSplitOverlap', 'const vector<int>& trainIds, const vector<int>& valIds'],
        solution: 'Fitting normalizers/encoders across full dataset leaks validation mean/variance into training; wrap normalization inside training pipeline fit strictly on train folds.'
      },
      {
        conceptKey: 'dbg_ml_gradient_nan',
        intentKey: 'debug_numerical_stability',
        linkedTopicKey: 'dsa_math_number_theory_geometry',
        topic: 'Softmax Overflow / Cross-Entropy Log-Zero NaN Explosion',
        prompt: `Training loss flips to \`NaN\` after step 400 on mixed-precision batches. Trace why naive \`exp(x) / sum(exp(x))\` overflows FP16/FP32 and show the log-sum-exp stabilization fix.`,
        expectedConcepts: ['overflow', 'log-sum-exp', 'max shift', 'epsilon', 'nan'],
        evaluationCriteria: ['Identifies `exp(logit)` overflow above ~88 in FP32', 'Subtracts `max(logits)` before exponentiating + epsilon clipping'],
        starterFn: ['stableSoftmax', 'const vector<double>& logits'],
        solution: 'Subtract `maxLogit` from every element before `exp` (`x - max(x) <= 0`) and clamp probabilities cleanly away from `log(0)`.'
      }
    ],
    core_sde: [
      {
        conceptKey: 'dbg_bfs_visited_timing',
        intentKey: 'debug_graph_visited_queue',
        linkedTopicKey: 'dsa_graphs_traversals_topo',
        topic: 'BFS Enqueue vs Pop Visited-Timing Memory Explosion',
        prompt: `Grid shortest-path BFS works on 10x10 graphs yet times out and exhausts memory on 500x500 grids in ${primaryLang}. Identify why marking \`visited[v] = true\` upon \`pop()\` causes exponential duplicates and fix it.`,
        expectedConcepts: ['enqueue', 'duplicate', 'o(v + e)', 'exponential', 'visited'],
        evaluationCriteria: ['Shows shared neighbor queued repeatedly before first pop', 'Moves `visited[v] = true` strictly to enqueue check'],
        starterFn: ['shortestGridPath', 'const vector<vector<int>>& grid'],
        solution: 'Marking visited only at pop permits multiple predecessors to enqueue the same cell repeatedly; always set `visited[nx] = true` immediately upon pushing to the queue.'
      }
    ]
  };

  const rolePoolDsa = dsaVariants[roleArchetype] || dsaVariants.backend;
  const rolePoolDbg = debugVariants[roleArchetype] || debugVariants.backend;

  const backendFrontendCandidates = isFrontend ? [
    {
      conceptKey: 'fe_critical_render_path',
      intentKey: 'domain_frontend_perf',
      linkedTopicKey: 'dsa_trees_core',
      topic: 'Critical Rendering Path, Layout Thrashing & React Reconciliation',
      prompt: `For ${company}'s "${jobTitle}" UI using ${focusTech}, trace the Critical Rendering Path (DOM -> CSSOM -> Layout -> Paint -> Composite), explain how interleaved DOM reads/writes trigger layout thrashing, and how React batching protects 60fps interaction.`,
      expectedConcepts: ['layout', 'paint', 'reconciliation', 'reflow', 'compositing'],
      evaluationCriteria: ['Separates costly Layout/Reflow from GPU Compositing', 'Explains batching reads before writes & stable reconciliation keys'],
      solution: 'Batch DOM reads separately from mutations, animate GPU properties (`transform`/`opacity`), and virtualize large lists to avoid forced synchronous layouts.'
    },
    {
      conceptKey: 'fe_caching_cors_hydration',
      intentKey: 'domain_frontend_network_state',
      linkedTopicKey: 'cs_cn_http_tcp_dns_tls',
      topic: 'Asset Caching Headers, Stale-While-Revalidate & SSR Hydration',
      prompt: `How do you design asset caching (\`Cache-Control\`, ETag, content-hashed bundles) and handle hydration mismatch errors when shipping updates frequently at ${company}?`,
      expectedConcepts: ['cache-control', 'etag', 'hydration', 'immutable', 'stale-while-revalidate'],
      evaluationCriteria: ['Differentiates `no-cache`/short HTML vs immutable hashed JS assets', 'Explains client/server DOM divergence fixing'],
      solution: 'Keep HTML `no-cache` with ETag revalidation while caching hashed JS/CSS `max-age=31536000, immutable`, and avoid non-deterministic `Date.now()`/`window` markup during SSR.'
    }
  ] : isAiMl ? [
    {
      conceptKey: 'aiml_serving_batching_rag',
      intentKey: 'domain_aiml_prod',
      linkedTopicKey: 'sd_caching_redis_cdns',
      topic: 'Dynamic Inference Batching, KV Cache Latency & Evaluation Harness',
      prompt: `Deploying a ${focusTech} model into ${company}'s production pipeline: contrast throughput-vs-tail-latency with dynamic batching, quantization/memory bottlenecks, and how to detect distribution drift.`,
      expectedConcepts: ['batching', 'tail latency', 'throughput', 'drift', 'trade-off'],
      evaluationCriteria: ['Quantifies batch timeout vs GPU saturation trade-off', 'Monitors p95 latency alongside precision/drift signals'],
      solution: 'Bound dynamic batch assembly wait windows (e.g., 5-15ms), cache deterministic embeddings/prefix computations, and trigger shadow evaluations on distribution drift.'
    }
  ] : [
    {
      conceptKey: 'be_idempotency_pool_backpressure',
      intentKey: 'domain_backend_reliability',
      linkedTopicKey: 'sd_foundations_requirements_cap_tradeoffs',
      topic: `API Idempotency, Connection Pooling & Backpressure (${scaleLabel})`,
      prompt: `Design a safe mutation endpoint at ${company} handling flaky client retries and bursts over ${focusTech}: explain DB connection pool starvation cascades, timeout budgets, and atomic Idempotency-Key deduplication.`,
      expectedConcepts: ['idempotency', 'unique constraint', 'connection pool', 'timeout', 'backpressure'],
      evaluationCriteria: ['Uses DB transactional unique lock for Idempotency-Key', 'Protects upstream with bounded pool sizes, deadlines, and jittered retries'],
      solution: 'Store `idempotency_key` inside the same ACID commit, bound client/pool timeouts explicitly, and shed excess load via 429 + Retry-After jitter.'
    },
    {
      conceptKey: 'be_outbox_async_consistency',
      intentKey: 'domain_backend_events',
      linkedTopicKey: 'cs_dbms_transactions_acid_indexing',
      topic: 'Transactional Outbox vs Dual-Write Race Condition',
      prompt: `Why does writing to Postgres AND publishing a Kafka/Redis event inside the same request fail silently under crashes, and how does the Transactional Outbox pattern guarantee at-least-once delivery for ${company}?`,
      expectedConcepts: ['dual write', 'outbox', 'transaction', 'idempotent consumer', 'at-least-once'],
      evaluationCriteria: ['Explains crash window between DB commit & broker ack', 'Writes event in same local ACID txn + relays asynchronously to idempotent consumers'],
      solution: 'Persist the domain mutation and an `outbox_events` row in one atomic DB commit; an asynchronous relay publishes to Kafka, while consumers deduplicate by event ID.'
    }
  ];

  const osVariants = isFrontend ? [
    {
      conceptKey: 'os_browser_processes_threads',
      intentKey: 'os_concurrency_execution',
      linkedTopicKey: 'cs_os_processes_threads_cpu',
      topic: 'Browser Multi-Process Sandbox, Event Loop vs Worker Threads',
      prompt: 'Contrast OS Processes vs Worker Threads in browser/Node architectures: explain memory isolation overhead, main-thread UI starvation under CPU tasks, and when Web Workers / IPC offload heavy computation cleanly.',
      expectedConcepts: ['process isolation', 'address space', 'event loop', 'worker', 'ipc'],
      evaluationCriteria: ['Contrasts isolated process memory vs shared worker/message-passing', 'Explains why CPU-bound JS blocks rendering frames'],
      solution: 'Each browser tab runs isolated OS virtual memory preventing crashes/leaks from spilling across sites; heavy CPU transforms belong in Web Workers communicating via structured clones/SharedArrayBuffer.'
    }
  ] : [
    {
      conceptKey: 'os_context_switch_deadlock',
      intentKey: 'os_mutex_deadlock',
      linkedTopicKey: 'cs_os_sync_mutex_deadlocks',
      topic: 'Process vs Thread Switch (CR3/TLB), Mutex vs Semaphore & Deadlocks',
      prompt: 'Contrast Process vs Thread context-switch costs (virtual memory CR3 & TLB misses), distinguish Mutex vs Counting Semaphore, and show how strict lock ordering eliminates deadlocks cleanly.',
      expectedConcepts: ['tlb', 'virtual address', 'mutex', 'semaphore', 'circular wait', 'lock ordering'],
      evaluationCriteria: ['Explains TLB flush impact on process switch', 'Links strict lock ordering to breaking Circular Wait'],
      solution: 'Threads retain the shared page table (TLB warm); ordering lock acquisition monotonically eliminates the Circular Wait Coffman condition.'
    }
  ];

  const cnVariants = isFrontend ? [
    {
      conceptKey: 'cn_http2_cors_quic',
      intentKey: 'cn_web_delivery',
      linkedTopicKey: 'cs_cn_http_tcp_dns_tls',
      topic: 'TLS 1.3 Round Trips, HTTP/2 vs HTTP/3 QUIC HOL Blocking & CORS',
      prompt: 'Trace latency from DNS -> TCP -> TLS 1.3 -> HTTP for frontend API/asset fetches, contrast TCP HTTP/2 packet-loss HOL blocking vs HTTP/3 QUIC streams, and explain when CORS preflight `OPTIONS` adds latency.',
      expectedConcepts: ['dns', 'tls', 'head-of-line', 'quic', 'preflight', 'cors'],
      evaluationCriteria: ['Pinpoints HTTP/2 TCP single-stream HOL stall fixed by QUIC UDP streams', 'Explains custom headers/methods triggering OPTIONS preflight'],
      solution: 'TLS 1.3 trims handshake to 1-RTT; QUIC avoids single-TCP-connection packet-loss stalling all parallel asset streams; preflight caching cuts OPTIONS overhead.'
    }
  ] : [
    {
      conceptKey: 'cn_tcp_timewait_loadbalancer',
      intentKey: 'cn_socket_exhaustion',
      linkedTopicKey: 'cs_cn_http_tcp_dns_tls',
      topic: 'TCP Handshake, Ephemeral Port TIME_WAIT Exhaustion & QUIC',
      prompt: `Trace how short-lived microservice HTTP calls at ${company} exhaust ephemeral ports in \`TIME_WAIT\`, explain why 2*MSL exists, and how keep-alive pooling + HTTP/3 QUIC resolve it.`,
      expectedConcepts: ['syn', 'time_wait', '2*msl', 'keep-alive', 'ephemeral', 'quic'],
      evaluationCriteria: ['Explains stale delayed segment safety behind 2*MSL', 'Applies persistent keep-alive pooling to prevent ephemeral port exhaustion'],
      solution: 'TIME_WAIT prevents stray delayed packets from corrupting a recycled 4-tuple socket; reuse persistent HTTP keep-alive connection pools across microservices.'
    }
  ];

  return { rolePoolDsa, rolePoolDbg, backendFrontendCandidates, osVariants, cnVariants };
}

export function generateQuestionsForJobContext(db, {
  company = 'Company',
  jobTitle = 'Software Engineer',
  opp = {},
  appItem = {},
  preferredLanguage = 'C++',
  revisitFundamentals = false,
  resumeSnap = null,
  archive = null,
  qPrefix = `jq_${Date.now()}`,
  historyScopeId = null
} = {}) {
  const roleProfile = deriveRoleAndDomainProfile(appItem, opp, db);
  const { isFrontend, isAiMl, isIntern, roleArchetype, domainSignals, candidateSkills, candidateEducation } = roleProfile;

  const { required, preferred } = splitRequiredVsPreferredSkills(opp);
  const allJobTechs = Array.from(new Set([...required, ...preferred]));
  const primaryLang = preferredLanguage || 'C++';
  const focusTech = allJobTechs[0] || (isFrontend ? 'React' : isAiMl ? 'PyTorch' : 'REST APIs');
  const secondaryTech = allJobTechs[1] || (isAiMl ? 'Python' : isFrontend ? 'TypeScript' : 'PostgreSQL');

  const history = collectPriorPrepHistory(db, historyScopeId);
  const pickOpts = { ...history, revisitFundamentals: Boolean(revisitFundamentals) };
  const banks = buildRoleVariantBanks({ company, jobTitle, roleProfile, primaryLang, focusTech, secondaryTech, allJobTechs });

  const resumeProjects = Array.isArray(resumeSnap?.projects)
    ? resumeSnap.projects.filter(p => p && (p.name || (p.bullets || []).length > 0))
    : [];
  const resumeExperience = Array.isArray(resumeSnap?.experience)
    ? resumeSnap.experience.filter(e => e && (e.role || e.company))
    : [];
  const resumeSkills = resumeSnap?.skills
    ? Object.values(resumeSnap.skills).flat().filter(Boolean)
    : [];

  const questions = [];
  const pushQ = (q) => {
    const cleanQ = {
      id: `${qPrefix}_${questions.length + 1}`,
      status: 'unattempted',
      userNotes: '',
      linkedTopicKey: mapCategoryToCurriculumTopic(q.category, q.linkedTopicKey),
      evaluationCriteria: q.evaluationCriteria || (q.expectedConcepts || []).slice(0, 3),
      ...q
    };
    questions.push(cleanQ);
    if (cleanQ.conceptKey) history.seenConcepts.add(cleanQ.conceptKey);
    if (cleanQ.intentKey) history.seenIntents.add(cleanQ.intentKey);
  };

  // 1. Company & Role Understanding (incorporates Candidate Profile + JD signals cleanly)
  const matchedProfileSkills = candidateSkills.filter(s =>
    allJobTechs.some(jt => jt.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(jt.toLowerCase()))
  );
  pushQ({
    category: 'Company & Role Understanding',
    round: 'HR / Behavioral',
    difficulty: 'Easy',
    questionType: 'conceptual',
    conceptKey: `role_align_${roleArchetype}`,
    intentKey: 'company_jd_alignment',
    estimatedMinutes: 8,
    topic: `${company} Architecture & Role Alignment (${roleArchetype.toUpperCase()})`,
    relevantRequirement: `${jobTitle} (${opp.department || opp.roleCategory || roleArchetype})${candidateEducation ? ` · Profile: ${candidateEducation}` : ''}`,
    prompt: `Why does ${company} prioritize problems like "${jobTitle}" (${roleArchetype.replace('_', '/')}) right now, and how do your verified skills (${matchedProfileSkills.slice(0, 3).join(', ') || allJobTechs.slice(0, 4).join(', ') || 'Core Engineering'}) solve their concrete technical bottlenecks from week 1?`,
    whyAsked: 'Evaluates genuine engineering motivation and whether you mapped actual JD requirements to your real skillset.',
    hints: ['Connect one specific JD requirement directly to concrete engineering work you delivered.', 'Mention scale/reliability constraints rather than marketing slogans.'],
    expectedConcepts: [company.toLowerCase(), 'trade-off', ...(allJobTechs.slice(0, 3).map(s => s.toLowerCase()))],
    evaluationCriteria: [`Connects real experience to ${company}'s "${jobTitle}" scope`, 'Addresses concrete technical stack trade-offs rather than generic praise'],
    solutionOrApproach: `Anchor your answer in ${company}'s product scale (${opp.description ? opp.description.slice(0, 140) : jobTitle}) and bridge explicitly to systems/code you built.`,
    followUps: [`Which production risk in ${focusTech} would you instrument first at ${company}?`],
    commonMistakes: ['Reciting generic company blurbs without connecting to technical JD constraints.']
  });

  // 2. Job-Description Stack Specific (tailored directly to parsed JD skills + domainSignals)
  const jdFocusStack = allJobTechs.length > 0 ? allJobTechs.slice(0, 3) : [focusTech, secondaryTech];
  pushQ({
    category: 'Job-Description Stack Specific',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: `jd_stack_${focusTech.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    intentKey: `jd_internals_${roleArchetype}`,
    estimatedMinutes: 15,
    topic: `${jdFocusStack.join(' + ')} Internals & Production Failure Modes`,
    relevantRequirement: `Required stack from ${company} JD: ${allJobTechs.slice(0, 5).join(', ') || roleArchetype}`,
    prompt: `This ${company} ${roleArchetype.replace('_', '/')} JD explicitly specifies "${focusTech}"${secondaryTech ? ` alongside "${secondaryTech}"` : ''}. Explain memory/execution bottlenecks inside ${focusTech}, one silent failure mode under 10x burst traffic, and concrete observability or circuit-breaking guardrails.`,
    whyAsked: 'Filters superficial resume keyword familiarity from hands-on production depth.',
    hints: [`Contrast latency vs memory overhead inside ${focusTech}.`, 'Cite measurable diagnostics (p99, GC/heap, pool wait, or frame time).'],
    expectedConcepts: [focusTech.toLowerCase(), 'latency', 'failure', 'trade-off', secondaryTech.toLowerCase()],
    evaluationCriteria: [`Explains internal runtime/memory mechanics of ${focusTech}`, 'Identifies 1 concrete production failure mode & mitigation'],
    solutionOrApproach: `Address throughput vs memory/latency trade-offs inside ${focusTech}, bounded resource lifecycles, and actionable telemetry before autoscaling.`,
    followUps: [`How would you isolate a regression caused by ${focusTech} upgrade before full deploy?`],
    commonMistakes: ['Listing library APIs instead of memory/concurrency limits and degraded failure behavior.']
  });

  // 3. DSA & Coding (Role-differentiated + history-deduplicated!)
  const dsaPick = pickDistinctVariant(banks.rolePoolDsa, pickOpts);
  pushQ({
    category: 'DSA & Coding',
    round: 'Online Assessment',
    difficulty: isIntern ? 'Medium' : 'Hard',
    questionType: 'coding',
    conceptKey: dsaPick.conceptKey,
    intentKey: dsaPick.intentKey,
    linkedTopicKey: dsaPick.linkedTopicKey,
    isRevisit: dsaPick.isRevisit,
    revisitReason: dsaPick.revisitReason,
    estimatedMinutes: 30,
    topic: dsaPick.topic,
    relevantRequirement: `${roleArchetype.toUpperCase()} OA & Coding screening for ${jobTitle}`,
    prompt: dsaPick.prompt,
    whyAsked: 'Role-calibrated algorithmic screening pairing structure selection with strict boundary reasoning.',
    hints: dsaPick.evaluationCriteria,
    expectedConcepts: dsaPick.expectedConcepts,
    evaluationCriteria: dsaPick.evaluationCriteria,
    starterCode: makeStarterSnippet(primaryLang, dsaPick.starterFn[0], dsaPick.starterFn[1]),
    codeLanguage: primaryLang,
    solutionOrApproach: dsaPick.solution,
    followUps: ['How do space bounds change if the dataset no longer fits in single-process RAM?'],
    commonMistakes: ['Off-by-one boundary comparisons or quadratic fallback loops under large N.']
  });

  // 4. Practical Debugging & Problem-Solving (Role-differentiated + deduplicated!)
  const dbgPick = pickDistinctVariant(banks.rolePoolDbg, pickOpts);
  pushQ({
    category: 'Practical Debugging & Problem-Solving',
    round: 'Coding Round',
    difficulty: 'Medium',
    questionType: 'debugging',
    conceptKey: dbgPick.conceptKey,
    intentKey: dbgPick.intentKey,
    linkedTopicKey: dbgPick.linkedTopicKey,
    isRevisit: dbgPick.isRevisit,
    revisitReason: dbgPick.revisitReason,
    estimatedMinutes: 20,
    topic: dbgPick.topic,
    relevantRequirement: `Production debugging for ${roleArchetype} engineering`,
    prompt: dbgPick.prompt,
    whyAsked: 'Proves real root-cause tracing on edge-case bugs common to this role.',
    hints: dbgPick.evaluationCriteria,
    expectedConcepts: dbgPick.expectedConcepts,
    evaluationCriteria: dbgPick.evaluationCriteria,
    starterCode: makeStarterSnippet(primaryLang, dbgPick.starterFn[0], dbgPick.starterFn[1]),
    codeLanguage: primaryLang,
    solutionOrApproach: dbgPick.solution,
    followUps: ['What automated regression test guarantees this exact bug never returns?'],
    commonMistakes: ['Guessing symptoms without tracing state variables through exact failing inputs.']
  });

  // 5. Programming Language Concepts
  const langTarget = isFrontend ? 'JavaScript/TypeScript' : isAiMl ? 'Python' : primaryLang;
  pushQ({
    category: 'Programming Language Concepts',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: `lang_${langTarget.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    intentKey: `lang_memory_concurrency_${roleArchetype}`,
    estimatedMinutes: 15,
    topic: `${langTarget} Memory Lifecycle, Ownership & Concurrency Traps`,
    relevantRequirement: `Primary runtime proficiency (${langTarget})`,
    prompt: langTarget === 'C++'
      ? 'Contrast stack vs heap lifecycle in C++, explain `std::vector` iterator invalidation on reallocation, and when `std::unique_ptr` + `std::weak_ptr` stop leaks/cycles.'
      : langTarget === 'Python'
        ? 'Explain Python GIL contention on CPU threads vs multiprocessing/asyncio IO, object reference counting + cyclic GC, and the mutable default argument pitfall.'
        : 'Trace heap vs stack closure capture, V8 microtask queue starvation vs macrotasks, and how async memory leaks arise from lingering closures/listeners.',
    whyAsked: 'Checks whether candidate truly understands the runtime model behind their code.',
    hints: ['Trace allocation lifetimes and shared-state contention explicitly.'],
    expectedConcepts: langTarget === 'C++'
      ? ['raii', 'reallocation', 'dangling', 'unique_ptr', 'weak_ptr']
      : langTarget === 'Python'
        ? ['gil', 'asyncio', 'reference', 'garbage collection', 'mutable']
        : ['microtask', 'event loop', 'closure', 'memory leak', 'garbage collection'],
    solutionOrApproach: 'Walk through concrete ownership/lifetime transitions and patterns preventing leaks, cycles, or event-loop blocks.',
    followUps: ['How would you capture a memory or CPU flamegraph confirming your fix?'],
    commonMistakes: ['Treating managed garbage collection as immunity against retention leaks.']
  });

  // 6. Backend / Frontend Concepts (strict role specialization + history deduplicated)
  const domainPick = pickDistinctVariant(banks.backendFrontendCandidates, pickOpts);
  pushQ({
    category: 'Backend / Frontend Concepts',
    round: 'Technical Interview 2',
    difficulty: 'Interview-level',
    questionType: 'conceptual',
    conceptKey: domainPick.conceptKey,
    intentKey: domainPick.intentKey,
    linkedTopicKey: domainPick.linkedTopicKey,
    isRevisit: domainPick.isRevisit,
    revisitReason: domainPick.revisitReason,
    estimatedMinutes: 20,
    topic: domainPick.topic,
    relevantRequirement: `Applied specialization (${roleArchetype}) at ${company}`,
    prompt: domainPick.prompt,
    whyAsked: 'Tests production engineering depth specific to this role family.',
    hints: domainPick.evaluationCriteria,
    expectedConcepts: domainPick.expectedConcepts,
    evaluationCriteria: domainPick.evaluationCriteria,
    solutionOrApproach: domainPick.solution,
    followUps: ['Which metric triggers an early alert before end-user degradation?'],
    commonMistakes: ['Giving textbook definitions detached from latency, consistency, or UX costs.']
  });

  // 7. Database & SQL
  pushQ({
    category: 'Database & SQL',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'coding',
    conceptKey: isAiMl ? 'sql_vector_window_agg' : 'sql_window_composite_index',
    intentKey: 'sql_query_index_plan',
    linkedTopicKey: 'cs_dbms_transactions_acid_indexing',
    estimatedMinutes: 18,
    topic: 'SQL Window Queries, Composite B+ Tree Prefix & Query Plans',
    relevantRequirement: `Analytical & transactional querying (${secondaryTech})`,
    prompt: `Write an SQL query returning the top 2 highest-scored records per category without skipping ties (contrast ROW_NUMBER vs DENSE_RANK), and explain how index \`(tenant_id, status, created_at)\` performs when \`status\` is omitted in \`WHERE tenant_id = ? AND created_at > ?\`.`,
    whyAsked: 'Evaluates practical SQL windowing alongside B+ Tree execution plan intuition.',
    hints: ['Wrap DENSE_RANK() in a CTE before filtering rank <= 2.', 'Explain why skipping middle `status` prevents binary seek on `created_at`.'],
    expectedConcepts: ['dense_rank', 'partition by', 'leftmost prefix', 'b+ tree', 'range scan'],
    evaluationCriteria: ['Uses CTE + DENSE_RANK() cleanly', 'Explains index seek stopping on `tenant_id` prefix without `status`'],
    solutionOrApproach: 'DENSE_RANK preserves tie ranks; skipping `status` stops narrow composite seeking at `tenant_id`, causing broader `tenant_id` index range scan.',
    followUps: ['When does a covering index (Index-Only Scan) eliminate random heap table lookups?'],
    commonMistakes: ['Filtering window alias inside the same SELECT `WHERE` clause directly.']
  });

  // 8. Operating Systems (role-aware & deduplicated)
  const osPick = pickDistinctVariant(banks.osVariants, pickOpts);
  pushQ({
    category: 'Operating Systems',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: osPick.conceptKey,
    intentKey: osPick.intentKey,
    linkedTopicKey: osPick.linkedTopicKey,
    isRevisit: osPick.isRevisit,
    revisitReason: osPick.revisitReason,
    estimatedMinutes: 15,
    topic: osPick.topic,
    relevantRequirement: 'OS concurrency & runtime execution bar',
    prompt: osPick.prompt,
    whyAsked: 'Core CS concurrency & hardware-OS efficiency bar.',
    hints: osPick.evaluationCriteria,
    expectedConcepts: osPick.expectedConcepts,
    evaluationCriteria: osPick.evaluationCriteria,
    solutionOrApproach: osPick.solution,
    followUps: ['Why do condition variables ALWAYS wrap `wait()` inside `while (!ready)` rather than `if`?'],
    commonMistakes: ['Confusing Mutex ownership guarantees with Stateless Semaphore counters.']
  });

  // 9. Computer Networks (role-aware & deduplicated)
  const cnPick = pickDistinctVariant(banks.cnVariants, pickOpts);
  pushQ({
    category: 'Computer Networks',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: cnPick.conceptKey,
    intentKey: cnPick.intentKey,
    linkedTopicKey: cnPick.linkedTopicKey,
    isRevisit: cnPick.isRevisit,
    revisitReason: cnPick.revisitReason,
    estimatedMinutes: 15,
    topic: cnPick.topic,
    relevantRequirement: 'Network latency & reliability diagnostics',
    prompt: cnPick.prompt,
    whyAsked: 'Tests real ability to debug web latency spikes and transport bottlenecks.',
    hints: cnPick.evaluationCriteria,
    expectedConcepts: cnPick.expectedConcepts,
    evaluationCriteria: cnPick.evaluationCriteria,
    solutionOrApproach: cnPick.solution,
    followUps: ['Why does TCP keep using TLS symmetric encryption after asymmetric handshake setup?'],
    commonMistakes: ['Confusing TCP stream-level blocking with HTTP/3 per-stream QUIC recovery.']
  });

  // 10. DBMS
  pushQ({
    category: 'DBMS',
    round: 'Technical Interview 2',
    difficulty: 'Hard',
    questionType: 'conceptual',
    conceptKey: 'dbms_mvcc_write_skew',
    intentKey: 'dbms_isolation_anomalies',
    linkedTopicKey: 'cs_dbms_transactions_acid_indexing',
    estimatedMinutes: 18,
    topic: 'MVCC Snapshot Isolation, Write Skew Anomalies & WAL Durability',
    relevantRequirement: 'Data consistency under concurrent updates',
    prompt: 'Explain how MVCC Snapshot Isolation permits lock-free reads yet still breaks invariant safety via Write Skew under concurrent updates, and how `SELECT ... FOR UPDATE` or Serializable (SSI) stops it.',
    whyAsked: 'Separates surface ACID memorization from concurrency-control understanding.',
    hints: ['Walk through concurrent doctors leaving the last on-call slot empty.', 'Explain WAL sequential fsync vs random B+ Tree writes.'],
    expectedConcepts: ['mvcc', 'snapshot', 'write skew', 'for update', 'serializable', 'wal'],
    evaluationCriteria: ['Traces overlapping snapshots modifying disjoint rows', 'Contrasts explicit row locks / SSI vs default Snapshot Isolation'],
    solutionOrApproach: 'Disjoint writes read stale consistent snapshots and miss naive row write-locks; explicit pessimistic locks (`FOR UPDATE`) or SSI read-write anti-dependency tracking catches the conflict.',
    followUps: ['How does WAL speed up commits vs flushing dirty B+ Tree pages synchronously?'],
    commonMistakes: ['Assuming Repeatable Read automatically guarantees full serializability across tables.']
  });

  // 11. Object-Oriented Programming
  pushQ({
    category: 'Object-Oriented Programming',
    round: 'Technical Interview 1',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: 'oop_polymorphism_solid',
    intentKey: 'oop_extensible_design',
    linkedTopicKey: 'cs_oop_design_principles',
    estimatedMinutes: 15,
    topic: 'Dynamic Dispatch, Composition vs Inheritance & SOLID Boundaries',
    relevantRequirement: 'Maintainable extensible code structure',
    prompt: `Design an extensible ${isFrontend ? 'Renderer/Validation plugin' : 'Storage/Notification adapter'} interface illustrating Composition over Inheritance, Liskov Substitution, and how runtime polymorphism (vtable or prototype/duck dispatch) resolves overrides.`,
    whyAsked: 'Evaluates clean modular abstraction without fragile class hierarchies.',
    hints: ['Focus on swap-able small interfaces and why LSP violations break caller invariants.'],
    expectedConcepts: ['composition', 'solid', 'liskov', 'polymorphism', 'interface'],
    evaluationCriteria: ['Applies small single-purpose interfaces over deep inheritance', 'Explains runtime dispatch and caller contract preservation'],
    solutionOrApproach: 'Inject focused strategy interfaces via composition so behavior swaps cleanly without changing core orchestration or breaking subtype contracts.',
    followUps: ['In C++, what breaks if a polymorphic base class lacks a `virtual` destructor?'],
    commonMistakes: ['Inheriting purely to borrow helper methods instead of behavioral substitutability.']
  });

  // 12. System Design (Role + seniority scaled!)
  pushQ({
    category: 'System Design',
    round: 'System Design',
    difficulty: isIntern ? 'Medium' : 'Interview-level',
    questionType: 'architecture',
    conceptKey: isFrontend ? 'sd_fe_feed_cdn' : isAiMl ? 'sd_ml_rag_serving' : 'sd_be_ratelimit_cache',
    intentKey: `sd_domain_scale_${roleArchetype}`,
    linkedTopicKey: 'sd_foundations_requirements_cap_tradeoffs',
    estimatedMinutes: 30,
    topic: isFrontend
      ? `${company} Domain Architecture: Virtualized Real-Time Feed & CDN Edge Cache`
      : isAiMl
        ? `${company} Domain Architecture: Hybrid Vector RAG & GPU Inference Router`
        : `${company} Domain Architecture: Multi-Region Rate Limiter & Outbox Pipeline`,
    relevantRequirement: `Scalability & architecture fit for ${jobTitle} (${roleArchetype})`,
    prompt: isFrontend
      ? `Architect a real-time collaborative UI / infinite feed at ${company} serving 100k concurrent browsers: address optimistic UI reconciliation, WebSocket/SSE fan-out fallback, edge CDN caching, and offline conflict recovery.`
      : isAiMl
        ? `Architect a hybrid semantic search & model-inference service at ${company}: specify vector index + lexical BM25 fusion, semantic Redis caching, GPU batch queue backpressure, and fallback model routing.`
        : isIntern
          ? `Design a reliable Notification / URL Pipeline at ${company} serving 10k RPS: define APIs, SQL vs NoSQL + Redis Cache-Aside schema, stampede prevention, and dead-letter queue recovery.`
          : `Design a Distributed Rate Limiter + Idempotent Event Pipeline for ${company} at 100k RPS: compare Token Bucket vs Sliding Window Counter, atomic Redis Lua scripts, fail-open vs fail-closed trade-offs, and backpressure alerts.`,
    whyAsked: 'Evaluates structured requirements -> capacity -> bottleneck -> trade-off reasoning.',
    hints: ['Structure as Functional + Non-Functional Requirements -> Scale -> Schema/APIs -> Bottlenecks -> Failure Trade-offs.'],
    expectedConcepts: ['requirements', 'redis', 'cache', 'trade-off', 'failure', 'scaling'],
    evaluationCriteria: ['Quantifies traffic/memory scale upfront', 'Explicitly defends data/cache choices and degraded failure modes'],
    solutionOrApproach: 'Walk logically through QPS capacity, data schema, Redis/CDN fast paths, async decoupling queues, and explicit graceful degradation trade-offs.',
    followUps: ['If Redis latency spikes 10x, do you fail-open or fail-closed — why?'],
    commonMistakes: ['Listing cloud services upfront without capacity math or single-point-of-failure trade-offs.']
  });

  // 13 & 14. Project-Based & Resume-Based Questions (STRICTLY grounded in EXACT submitted resume archive!)
  if (archive && resumeProjects.length > 0) {
    resumeProjects.slice(0, 3).forEach((proj, idx) => {
      const pName = proj.name || `Archived Project #${idx + 1}`;
      const stack = (proj.techStack || []).join(', ') || resumeSkills.slice(0, 4).join(', ') || 'claimed stack';
      const evidenceBullet = (proj.bullets || [])[0] || '';
      const hasQuantifiedClaim = /\b\d+(%|ms|s|x|k|m|req|fps)\b/i.test(`${evidenceBullet} ${(proj.bullets || []).join(' ')}`);
      const probeType = hasQuantifiedClaim
        ? 'how you benchmarked & verified the claimed metric cleanly without synthetic bias'
        : 'how you validated latency/correctness objectively via real tests & profiling';
      pushQ({
        category: idx % 2 === 0 ? 'Project-Based Questions' : 'Resume-Based Questions',
        round: 'Project Deep Dive',
        difficulty: 'Interview-level',
        questionType: 'architecture',
        conceptKey: `resume_proj_${pName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 28)}`,
        intentKey: 'resume_project_evidence_probe',
        estimatedMinutes: 20,
        topic: `Deep Dive: ${pName} (${archive.submittedFilename})`,
        relevantRequirement: `Frozen Submitted Resume Project #${idx + 1}`,
        resumeProjectRef: pName,
        prompt: `In your submitted resume snapshot (${archive.submittedFilename}), project "${pName}" highlights ${stack}${evidenceBullet ? ` ("${evidenceBullet.slice(0, 120)}")` : ''}. Walk through:\n1) Exact schema/API/state contracts you personally implemented.\n2) One real concurrency, state, or debugging failure fixed during build.\n3) Proof & trade-offs: ${probeType}, plus what breaks first at 50x load.`,
        whyAsked: 'Verifies authentic individual ownership, measurable proof, and engineering trade-off honesty.',
        hints: ['Quote real routes/tables/algorithms you wrote and state assumptions openly.', 'Discuss rejected alternatives and security/validation checks.'],
        expectedConcepts: ['schema', 'api', 'bottleneck', 'trade-off', 'testing', ...(proj.techStack || []).map(t => t.toLowerCase()).slice(0, 2)],
        evaluationCriteria: [`Proves authentic technical ownership of "${pName}"`, 'Addresses bug debugging, validation tests, and 50x scaling trade-offs'],
        solutionOrApproach: `Anchor every claim in what "${pName}" actually executes: justify ${stack} boundaries, error/security validation, and measurable verification trade-offs without fabricating unmeasured metrics.`,
        followUps: [
          `What security vulnerability (validation, authz, injection, path traversal) did you guard in "${pName}"?`,
          'What alternative architecture would have been simpler initially?'
        ],
        commonMistakes: ['Giving abstract textbook summaries disconnected from your real project schema/code.']
      });
    });
  } else {
    pushQ({
      category: 'Resume-Based Questions',
      round: 'Project Deep Dive',
      difficulty: 'Medium',
      questionType: 'conceptual',
      conceptKey: 'resume_snapshot_missing',
      intentKey: 'resume_unrecorded_notice',
      estimatedMinutes: 15,
      topic: 'Submitted Resume Snapshot: Not Recorded',
      relevantRequirement: 'Strict anti-fabrication resume guard',
      prompt: `No frozen submitted resume snapshot is linked to this ${company} application yet (status: "Not recorded"). CareerOS will never fabricate project bullets without an actual archived resume snapshot. Confirm your tailored resume version under Applications / Resume Studio to unlock project-specific claim & stack audits; meanwhile, rehearse your flagship architecture project covering DB schema, debugging proof, security, and 50x scaling trade-offs.`,
      whyAsked: 'Guarantees interview prep strictly reflects verified submitted claims rather than guessed projects.',
      hints: ['Attach/archive your submitted tailored resume under Resume Studio or Applications.'],
      expectedConcepts: ['architecture', 'database', 'api', 'security', 'testing', 'trade-off'],
      evaluationCriteria: ['Explains concrete schema/API ownership', 'Covers automated test proof and failure/security boundaries'],
      solutionOrApproach: 'Structure any project walkthrough cleanly: Problem -> Architecture & Schema -> Real Defect Resolved -> Security/Tests -> 50x Trade-off.',
      followUps: ['Which measurable trade-off or failure edge case took the longest to isolate?'],
      commonMistakes: ['Overclaiming team impact or unverified performance benchmarks.']
    });
  }

  if (archive && resumeExperience.length > 0) {
    const exp = resumeExperience[0];
    pushQ({
      category: 'Resume-Based Questions',
      round: 'Technical Interview 2',
      difficulty: 'Interview-level',
      questionType: 'behavioral',
      conceptKey: `resume_exp_${(exp.role || 'eng').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`,
      intentKey: 'resume_experience_ownership',
      estimatedMinutes: 15,
      topic: `Experience Verification: ${exp.role} at ${exp.company || 'Employer'}`,
      relevantRequirement: `Submitted Resume Archive Experience (${archive.submittedFilename})`,
      prompt: `Regarding your experience as "${exp.role}"${exp.company ? ` at ${exp.company}` : ''} in ${archive.submittedFilename}, describe one design choice or production defect YOU personally owned, how test evidence verified the fix, and one trade-off accepted.`,
      whyAsked: 'Distinguishes individual engineering contribution from passive team exposure.',
      hints: ['Use concise STAR weighting 60% toward specific technical actions and verification proof.'],
      expectedConcepts: ['implementation', 'testing', 'trade-off', 'verification', 'ownership'],
      evaluationCriteria: ['States personal decision & verification method clearly', 'Articulates resulting engineering trade-off'],
      solutionOrApproach: 'State problem context quickly, detail code/design changes YOU executed, test validation evidence, and concrete measurable trade-offs.',
      followUps: ['If rewriting that subsystem from scratch today, what first boundary would you simplify?'],
      commonMistakes: ['Repeatedly saying "we built X" without separating individual engineering ownership.']
    });
  }

  // 15. Behavioral Question
  pushQ({
    category: 'Behavioral Questions',
    round: 'HR / Behavioral',
    difficulty: 'Medium',
    questionType: 'behavioral',
    conceptKey: 'behav_technical_disagreement_ownership',
    intentKey: 'star_evidence_collaboration',
    estimatedMinutes: 12,
    topic: `Technical Disagreement & Evidence-Driven Resolution (${company})`,
    relevantRequirement: `Engineering ownership & collaboration for ${jobTitle}`,
    prompt: `Describe a time a technical design you advocated turned out flawed or sparked pushback from a teammate/reviewer. What objective benchmarks or edge-case proofs guided the final decision?`,
    whyAsked: 'Evaluates ego-free judgment, collaborative rigor, and engineering accountability.',
    hints: ['Focus on empirical benchmark/test evidence rather than winning personal debates.'],
    expectedConcepts: ['evidence', 'benchmark', 'trade-off', 'compromise', 'lesson'],
    evaluationCriteria: ['Grounds decision in objective test/latency evidence', 'Reflects concretely on process lesson applied forward'],
    solutionOrApproach: 'Context -> Competing designs -> Objective proof/benchmark comparison -> Outcome -> Concrete engineering habit improved afterwards.',
    followUps: ['How did that moment influence your code-review checklist afterwards?'],
    commonMistakes: ['Portraying teammates negatively or avoiding personal accountability for flaws.']
  });

  // 16. Technical Fundamentals
  pushQ({
    category: 'Technical Fundamentals',
    round: 'Online Assessment',
    difficulty: 'Medium',
    questionType: 'conceptual',
    conceptKey: isFrontend ? 'tf_big_o_dom_hash_vs_bst' : 'tf_constraints_hash_fenwick',
    intentKey: 'tf_constraint_triage',
    linkedTopicKey: 'dsa_complexity_foundations',
    estimatedMinutes: 12,
    topic: isFrontend
      ? 'Complexity Triage: Client Memory vs Re-Computation & Hash vs Ordered Trees'
      : 'Constraint-Driven Data Structure Selection & Hash Collision Defenses',
    relevantRequirement: 'Fast complexity & memory triage in OA / interviews',
    prompt: isFrontend
      ? 'Given 50k client records and 16ms per-frame interaction budget, justify O(1) Map indexing vs O(log N) sorted array binary search vs Memoized Selectors, and guard worst-case re-render cascades.'
      : `Given N <= 10^5, 1s limit: explain why O(N^2) exceeds ~10^8 ops, why naive unordered_map without custom splitmix64 hash risks O(N^2) blowups, and when O(N log N) Fenwick/Segment Tree beats static Prefix Sums.`,
    whyAsked: 'Verifies instant constraint-to-algorithm intuition before writing code.',
    hints: ['Verify ~10^8 ops/sec or 16ms UI frame budget explicitly.'],
    expectedConcepts: isFrontend
      ? ['16ms', 'map', 'binary search', 'memoization', 'complexity']
      : ['10^8', 'amortized', 'hash collision', 'dynamic updates', 'fenwick', 'o(n log n)'],
    evaluationCriteria: ['Matches data structure strictly to latency/budget constraints', 'Anticipates adversarial/mutable edge cases'],
    solutionOrApproach: 'Check constraint budgets and mutability upfront: pick static prefix/sorted search for immutable read batches and Fenwick/Segment Trees/indexed Maps when updates interleave.',
    followUps: ['When do numeric bounds require 64-bit `long long` / `BigInt` overflow protection upfront?'],
    commonMistakes: ['Coding before bounding worst-case operations or integer overflow limits.']
  });

  const uniqueConceptCount = new Set(questions.map(q => q.conceptKey).filter(Boolean)).size;
  const revisitedConcepts = questions.filter(q => q.isRevisit).map(q => q.conceptKey);

  return {
    questions,
    roleProfile,
    required,
    preferred,
    allJobTechs,
    primaryLang,
    uniqueConceptCount,
    revisitedConcepts
  };
}

export function buildOrGetAppliedJobWorkspace(db, applicationId, {
  preferredLanguage = 'C++',
  targetRounds = null,
  regenerate = false,
  revisitFundamentals = false
} = {}) {
  const appItem = (db.applications || []).find(a => a.id === applicationId);
  if (!appItem) throw new Error('Application record not found.');

  db.jobPrepWorkspaces = Array.isArray(db.jobPrepWorkspaces) ? db.jobPrepWorkspaces : [];
  const existing = db.jobPrepWorkspaces.find(w => w.applicationId === applicationId);
  if (existing && !regenerate) {
    if (preferredLanguage && existing.preferredLanguage !== preferredLanguage) {
      existing.preferredLanguage = preferredLanguage;
    }
    return existing;
  }

  const opp = (db.opportunities || []).find(o => o.id === appItem.opportunityId) || {};
  const archive = appItem.submittedResumeArchiveId
    ? (db.submittedResumeArchives || []).find(a => a.id === appItem.submittedResumeArchiveId) || null
    : null;

  const company = appItem.company || opp.company || 'Company';
  const jobTitle = appItem.title || opp.title || 'Software Engineer';
  const resumeSnap = archive?.immutableContentSnapshot || null;

  const {
    questions,
    roleProfile,
    required,
    preferred,
    primaryLang,
    uniqueConceptCount,
    revisitedConcepts
  } = generateQuestionsForJobContext(db, {
    company,
    jobTitle,
    opp,
    appItem,
    preferredLanguage,
    revisitFundamentals,
    resumeSnap,
    archive,
    qPrefix: `jq_${appItem.id}`,
    historyScopeId: applicationId
  });
  const { roleArchetype, domainSignals, candidateSkills, candidateEducation } = roleProfile;

  const configuredRounds = Array.isArray(targetRounds) && targetRounds.length > 0
    ? targetRounds
    : [...CONFIGURABLE_INTERVIEW_ROUNDS];

  const workspace = {
    id: existing?.id || `jws_${appItem.id}_${Date.now()}`,
    applicationId: appItem.id,
    opportunityId: appItem.opportunityId || null,
    company,
    jobTitle,
    roleCategory: opp.roleCategory || 'Software Engineering',
    roleArchetype,
    domainSignals,
    preferredLanguage: primaryLang,
    targetRounds: configuredRounds,
    revisitFundamentals: Boolean(revisitFundamentals),
    processDisclaimer: 'Rounds are configurable templates; actual company interview stages vary by team/location and are never asserted unless verified.',
    submittedArchiveId: archive?.id || null,
    resumeSourceStatus: archive ? 'FROZEN_SUBMITTED_ARCHIVE' : 'NOT_RECORDED',
    submittedFilename: archive?.submittedFilename || null,
    requiredSkills: required,
    preferredSkills: preferred,
    categories: PREP_QUESTION_CATEGORIES,
    diversificationSummary: {
      roleArchetype,
      domainSignals,
      uniqueConceptCount,
      revisitedCount: revisitedConcepts.length,
      revisitedConcepts,
      profileGrounded: candidateSkills.length > 0 || Boolean(candidateEducation)
    },
    questions,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (existing) {
    const idx = db.jobPrepWorkspaces.findIndex(w => w.id === existing.id);
    db.jobPrepWorkspaces[idx] = workspace;
  } else {
    db.jobPrepWorkspaces.unshift(workspace);
  }
  return workspace;
}

export function startAppliedJobSimulation(db, {
  applicationId = null,
  customSessionId = null,
  round = 'All',
  preferredLanguage = 'C++',
  revisitFundamentals = false
}) {
  let ws = null;
  let company = 'Company';
  let jobTitle = 'Software Engineer';
  let roleArchetype = 'core_sde';
  let usedArchiveId = null;
  let mode = 'applied_job';

  if (customSessionId) {
    const session = (db.customPrepSessions || []).find(s => s.id === customSessionId);
    if (!session) throw new Error('Custom JD preparation session not found.');
    mode = 'custom_jd';
    ws = session;
    company = session.companyName;
    jobTitle = session.jobRole;
    roleArchetype = session.jdAnalysis?.roleArchetype || 'core_sde';
  } else {
    ws = buildOrGetAppliedJobWorkspace(db, applicationId, {
      preferredLanguage,
      revisitFundamentals,
      regenerate: revisitFundamentals
    });
    company = ws.company;
    jobTitle = ws.jobTitle;
    roleArchetype = ws.roleArchetype;
    usedArchiveId = ws.submittedArchiveId || null;
  }

  let pool = ws.questions || ws.technicalQuestions || [];
  if (round && round !== 'All') {
    const filtered = pool.filter(q => q.round === round);
    if (filtered.length > 0) pool = filtered;
  }
  const selectedQuestions = pool.slice(0, 5);

  const sim = {
    id: `sim_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    mode,
    applicationId: applicationId || null,
    customSessionId: customSessionId || null,
    workspaceId: ws.id,
    company,
    jobTitle,
    roleArchetype,
    round,
    language: preferredLanguage,
    usedArchiveId,
    status: 'active',
    currentIndex: 0,
    questionIds: selectedQuestions.map(q => q.id),
    turns: [],
    overallScore: null,
    finalFeedback: null,
    startedAt: new Date().toISOString(),
    completedAt: null
  };

  db.interviewSimulations = Array.isArray(db.interviewSimulations) ? db.interviewSimulations : [];
  db.interviewSimulations.unshift(sim);
  return { simulation: sim, workspace: ws, currentQuestion: sanitizeSimQuestion(selectedQuestions[0]) };
}

export function sanitizeSimQuestion(q) {
  if (!q) return null;
  const { solutionOrApproach, expectedConcepts, ...safePromptFields } = q;
  return safePromptFields;
}

export function submitJobSimulationAnswer(db, simId, {
  answer = '',
  followUpAnswer = null,
  hintsUsed = 0,
  timezoneOffsetMinutes = null
}) {
  const sim = (db.interviewSimulations || []).find(s => s.id === simId);
  if (!sim) throw new Error('Mock interview simulation not found.');
  if (sim.status === 'completed') return { simulation: sim, completed: true, nextQuestion: null };

  const ws = sim.mode === 'custom_jd'
    ? (db.customPrepSessions || []).find(s => s.id === sim.customSessionId)
    : (db.jobPrepWorkspaces || []).find(w => w.id === sim.workspaceId);
  if (!ws) throw new Error('Associated job prep workspace not found.');

  const qPool = ws.questions || ws.technicalQuestions || [];
  const qId = sim.questionIds[sim.currentIndex];
  const fullQ = qPool.find(q => q.id === qId);
  if (!fullQ) throw new Error('Current simulation question missing.');

  const cleanAnswer = String(answer || '').trim();
  const fullText = `${cleanAnswer} ${followUpAnswer || ''}`.trim();
  const words = fullText.split(/\s+/).filter(Boolean).length;

  const rubric = evaluateEvidenceRubric(fullText, {
    expectedConcepts: fullQ.expectedConcepts || [],
    evaluationCriteria: fullQ.evaluationCriteria || [],
    isCodeNonJs: fullQ.questionType === 'coding' && !/\b(explain|contrast|why)\b/i.test(fullQ.prompt || ''),
    minWordsConceptual: 12,
    passingScore: 65
  });

  const clarityScore = words >= 35 ? 90 : words >= 18 ? 75 : words >= 10 ? 52 : 20;
  const reasoningScore = rubric.hasReasoningMarkers ? 88 : (words >= 20 ? 58 : 28);
  const correctnessScore = rubric.score;
  const completenessScore = rubric.criteriaCoveragePct !== null
    ? Math.round(rubric.criteriaCoveragePct * 0.7 + Math.min(30, words))
    : Math.round(((rubric.conceptCoveragePct ?? 50) * 0.7) + (words >= 25 ? 30 : words));

  const hintPenalty = Math.min(15, Number(hintsUsed || 0) * 5);
  const turnScore = Math.max(0, Math.min(100,
    Math.round((correctnessScore * 0.45 + reasoningScore * 0.25 + clarityScore * 0.15 + Math.min(100, completenessScore) * 0.15) - hintPenalty)
  ));

  const followUpProbe = fullQ.followUps?.[0] || (
    rubric.missingConcepts.length > 0
      ? `Follow-up probe: You didn't directly address "${rubric.missingConcepts[0]}". How would factoring that in alter edge-case safety or performance?`
      : 'Follow-up probe: What monitoring signal or regression test validates this under 10x traffic?'
  );

  let revisionTriggerResult = null;
  const linkedTopicKey = mapCategoryToCurriculumTopic(fullQ.category, fullQ.linkedTopicKey);
  if (turnScore < 65 && linkedTopicKey) {
    revisionTriggerResult = recordPrepWeaknessSignal(db, {
      topicKey: linkedTopicKey,
      weakConcepts: rubric.missingConcepts.slice(0, 3).length ? rubric.missingConcepts.slice(0, 3) : [fullQ.topic],
      triggerReason: `Weak mock turn (${turnScore}%) in ${sim.company} ${fullQ.category}`,
      timezoneOffsetMinutes,
      delayDays: 1
    });
  }

  sim.turns.push({
    questionIndex: sim.currentIndex,
    questionId: fullQ.id,
    conceptKey: fullQ.conceptKey || null,
    intentKey: fullQ.intentKey || null,
    linkedTopicKey,
    category: fullQ.category,
    round: fullQ.round,
    difficulty: fullQ.difficulty,
    prompt: fullQ.prompt,
    userAnswer: cleanAnswer,
    followUpPrompt: followUpProbe,
    followUpAnswer: followUpAnswer || null,
    hintsUsed: Number(hintsUsed || 0),
    evaluationDisclosure: 'Rule-based evidence rubric (word-boundary concepts + structural criteria matching; not a semantic LLM grader).',
    scores: {
      technicalCorrectness: correctnessScore,
      reasoning: reasoningScore,
      clarity: clarityScore,
      completeness: Math.min(100, completenessScore),
      overall: turnScore
    },
    matchedConcepts: rubric.matchedConcepts,
    missingConcepts: rubric.missingConcepts,
    matchedCriteria: rubric.matchedCriteria,
    missingCriteria: rubric.missingCriteria,
    keywordSpamDetected: rubric.keywordSpamDetected,
    revisionTriggered: Boolean(revisionTriggerResult?.revisionSchedule),
    constructiveFeedback: rubric.keywordSpamDetected
      ? `Keyword list detected (${turnScore}%): explain the causal invariant and engineering trade-off behind those terms.`
      : turnScore >= 75
        ? `Strong answer (${turnScore}%)! Hit ${rubric.matchedConcepts.length}/${(fullQ.expectedConcepts || []).length} key concepts. Review reference trade-offs below.`
        : `Needs Depth (${turnScore}%). Strengthen missing concepts/criteria: ${[...rubric.missingConcepts, ...rubric.missingCriteria].slice(0, 3).join(', ') || 'explicit boundary & complexity reasoning'}.`,
    referenceExplanation: fullQ.solutionOrApproach,
    answeredAt: new Date().toISOString()
  });

  fullQ.status = 'practiced';
  fullQ.completedAt = new Date().toISOString();

  sim.currentIndex += 1;
  const completed = sim.currentIndex >= sim.questionIds.length;
  let nextQuestion = null;

  if (completed) {
    sim.status = 'completed';
    sim.completedAt = new Date().toISOString();
    sim.overallScore = Math.round(sim.turns.reduce((s, t) => s + t.scores.overall, 0) / Math.max(1, sim.turns.length));
    const allMissed = Array.from(new Set(sim.turns.flatMap(t => t.missingConcepts)));
    sim.finalFeedback = {
      overallScore: sim.overallScore,
      strengths: Array.from(new Set(sim.turns.filter(t => t.scores.overall >= 70).map(t => t.category))),
      focusAreas: allMissed.slice(0, 5),
      revisionBridgedTopics: Array.from(new Set(sim.turns.filter(t => t.revisionTriggered && t.linkedTopicKey).map(t => t.linkedTopicKey))),
      evaluationDisclosure: 'Scores reflect deterministic word-boundary concept & criteria checks rather than semantic LLM judgment.',
      summary: sim.overallScore >= 75
        ? `Strong ${sim.company} simulation (${sim.overallScore}/100). Solid grasp of role-specific requirements and trade-offs.`
        : `Completed ${sim.company} simulation (${sim.overallScore}/100). Weak concepts were bridged to your Revision schedule: ${allMissed.slice(0, 4).join(', ') || 'complexity & boundary reasoning'}.`
    };
  } else {
    const nxtFull = qPool.find(q => q.id === sim.questionIds[sim.currentIndex]);
    nextQuestion = sanitizeSimQuestion(nxtFull);
  }

  return {
    simulation: sim,
    completed,
    lastTurnFeedback: sim.turns[sim.turns.length - 1],
    nextQuestion
  };
}
