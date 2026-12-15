/**
 * Complete 16-Module DSA Curriculum Map with deep explanations, dry runs, C++ STL patterns,
 * edge cases, complexity breakdowns, and verified external documentation references.
 */
const RAW_DSA_TOPICS = [
  // MODULE 1: Programming & Complexity Foundations
  {
    topicKey: 'dsa_complexity_foundations',
    moduleNumber: 1,
    moduleName: 'Programming and Complexity Foundations',
    title: 'Asymptotic Analysis (Big-O, Theta, Omega) & Recursion vs Iteration',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'Time complexity & operation counting (~10^8 ops/sec rule)',
      'Space complexity (auxiliary vs input memory, call stack depth)',
      'Big-O (upper bound), Big-Theta (tight bound), Big-Omega (lower bound)',
      'Recursion basics, base cases, recurrence relations & Master Theorem intuition',
      'Iteration vs recursion trade-offs (stack overflow vs state clarity)',
      'Mathematical foundations (logs, harmonic series, arithmetic/geometric sums)'
    ],
    learningObjectives: [
      'Predict whether an O(N^2) or O(N log N) solution passes for constraints like N = 10^5 in 1s.',
      'Separate auxiliary heap/stack memory from total space and trace recursion depth O(h).',
      'Rewrite tail/linear recursion cleanly into iterative loops when call-stack depth risks SIGSEGV.'
    ],
    explanation: `Asymptotic complexity measures how runtime and memory scale with input size N rather than wall-clock milliseconds on one CPU. Big-O gives an asymptotic upper bound (worst-case growth <= c*g(N)), Omega gives a lower bound, and Theta gives a tight bound when both match. In competitive and interview environments (C++ ~10^8 simple ops/sec), constraints directly telegraph valid complexities: N <= 20 allows O(2^N), N <= 5000 allows O(N^2), N <= 10^5 demands O(N log N) or O(N), and N <= 10^18 demands O(log N) or O(1).`,
    stepByStepApproach: [
      'Count dominant nested work (e.g., harmonic loop j = i; j <= N; j += i executes N*(1 + 1/2 + ... + 1/N) = O(N log N) total iterations, NOT O(N^2)).',
      'For recursion, sketch the recursion tree: total work = sum of (nodes at level i * work per node) and stack space = maximum root-to-leaf depth.',
      'Check hidden container costs: passing std::vector<int> by value copies O(N) on every recursive call unless passed as const reference (const vector<int>&).'
    ],
    dryRunExample: {
      input: 'Harmonic nested loop with N = 6: for(i=1..N) for(j=i; j<=N; j+=i) ops++',
      steps: [
        'i=1 touches j = 1,2,3,4,5,6 -> 6 ops',
        'i=2 touches j = 2,4,6 -> 3 ops',
        'i=3 touches j = 3,6 -> 2 ops',
        'i=4..6 touch 4,5,6 -> 1+1+1 = 3 ops; Total = 14 ops ≈ 6 * ln(6)'
      ],
      output: 'O(N log N) total work even with nested loops.'
    },
    pseudocode: `function powerFast(base, exp):
  if exp == 0: return 1
  half = powerFast(base, exp / 2)
  ans = half * half
  if exp is odd: ans = ans * base
  return ans // Time O(log exp), Stack O(log exp) vs Iterative O(1) space`,
    cppCode: `#include <iostream>
using namespace std;

// Iterative Binary Exponentiation: O(log exp) time, O(1) auxiliary space
long long fastPow(long long base, long long exp, long long mod = 1000000007LL) {
    long long res = 1;
    base %= mod;
    while (exp > 0) {
        if (exp & 1LL) res = (__int128)res * base % mod;
        base = (__int128)base * base % mod;
        exp >>= 1LL;
    }
    return res;
}`,
    complexity: { time: 'O(log exp)', space: 'O(1) iterative / O(log exp) recursive' },
    commonMistakes: [
      'Assuming every two nested loops equal O(N^2) (misses amortized two pointers & harmonic loops).',
      'Passing vectors/strings by value in C++ recursion -> silent TLE and O(N * depth) memory.',
      'Forgetting recursive call stack consumes ~1-8MB limit -> N=10^6 DFS overflows stack unless iterative.'
    ],
    edgeCases: ['N = 0 or exp = 0', '32-bit int overflow when multiplying 10^9 * 10^9 (use long long)'],
    whenToUse: 'Always derive target complexity from constraints N BEFORE choosing a data structure.',
    comparisonWithRelated: 'Recursive code simplifies tree/backtracking state; iterative avoids call overhead and stack overflow on linear depth.',
    conceptualChallenge: {
      prompt: 'A two-pointer outer loop runs while(l < r) and inside has another loop while(condition) r--;. Why is the time complexity O(N) instead of O(N^2)?',
      expectedInsights: ['Amortized analysis', 'r moves only monotonically leftward and never resets', 'Total inner decrements <= N'],
      explanation: 'Amortized complexity charges each pointer step to N total positions: neither l increases beyond r nor r resets backward, so total steps across the entire run are <= 2N.'
    },
    references: [
      { title: 'CP-Algorithms: Binary Exponentiation', url: 'https://cp-algorithms.com/algebra/binary-exp.html' },
      { title: 'C++ Reference: Containers & Complexity', url: 'https://en.cppreference.com/w/cpp/container' }
    ]
  },

  // MODULE 2: Arrays
  {
    topicKey: 'dsa_arrays_prefix_two_pointers',
    moduleNumber: 2,
    moduleName: 'Arrays',
    title: 'Arrays, Prefix Sums, Difference Arrays, Two Pointers & Sliding Window',
    priorityTier: 'core',
    recommendedMinutes: 120,
    minLevel: 'Beginner',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Array traversal & in-place partitioning',
      'Prefix sums (1D/2D) & Difference arrays for range updates',
      'Two pointers (opposite ends vs same direction)',
      'Fixed & variable-size Sliding Window',
      'Subarrays vs Subsequences invariant distinctions'
    ],
    learningObjectives: [
      'Convert repeated O(N) range sum queries or range increment updates into O(1) using prefix sums and difference arrays.',
      'Apply sliding window when a monotonic property holds (non-negative elements or shrinkable violation).'
    ],
    explanation: `Arrays store contiguous elements for O(1) random access and superior CPU cache locality. Prefix sums precompute cumulative totals so any subarray sum(l..r) = pref[r+1] - pref[l] in O(1). Difference arrays invert prefix sums: adding +k to range [l, r] is two O(1) edits (diff[l]+=k, diff[r+1]-=k) followed by one final prefix pass. Two pointers & sliding window avoid re-scanning overlapping subarrays whenever extending right increases window cost monotonically.`,
    stepByStepApproach: [
      'Maintain a clear window invariant (e.g., sum <= K or distinctCount <= K).',
      'Expand R by 1 and update state; while invariant breaks, advance L and undo A[L] cleanly.',
      'Be cautious: sliding window for target sum FAILS when negative numbers exist; switch to Prefix Sum + HashMap!'
    ],
    dryRunExample: {
      input: 'nums = [2, 1, 5, 1, 3, 2], k = 3 (max sum subarray size k)',
      steps: [
        'Window [0..2]: sum = 2+1+5 = 8, max = 8',
        'Slide to [1..3]: add 1, drop 2 -> sum = 7, max = 8',
        'Slide to [2..4]: add 3, drop 1 -> sum = 9, max = 9',
        'Slide to [3..5]: add 2, drop 5 -> sum = 6, max = 9'
      ],
      output: '9'
    },
    pseudocode: `left = 0; state = 0; best = 0
for right from 0 to n - 1:
  add nums[right] to state
  while window violates invariant:
    remove nums[left] from state
    left++
  best = max(best, right - left + 1)`,
    cppCode: `#include <vector>
#include <algorithm>
using namespace std;

// Difference array + prefix sum reconstruction: O(Q + N)
vector<long long> rangeAdd(int n, const vector<vector<int>>& ops) {
    vector<long long> diff(n + 1, 0);
    for (const auto& op : ops) {
        int l = op[0], r = op[1], val = op[2];
        diff[l] += val;
        if (r + 1 < n) diff[r + 1] -= val;
    }
    vector<long long> ans(n, 0);
    long long run = 0;
    for (int i = 0; i < n; ++i) {
        run += diff[i];
        ans[i] = run;
    }
    return ans;
}`,
    complexity: { time: 'O(N) sliding window / O(Q + N) diff array', space: 'O(N) diff array / O(1) sliding window' },
    commonMistakes: [
      'Using sliding window on arrays containing negative numbers where shrinking could increase or decrease sum unpredictably.',
      'Off-by-one boundary diff[r+1] causing out-of-bounds write when diff array has size N instead of N+1.'
    ],
    edgeCases: ['Empty array / k > n', 'All negative elements', '10^9 value sums overflowing 32-bit int'],
    whenToUse: 'Contiguous subarray constraints with positive monotonicity (Sliding Window) or offline range adds (Difference Array).',
    comparisonWithRelated: 'Difference arrays handle offline batch updates in O(1)/update; Fenwick/Segment Trees handle interleaved online updates + queries.',
    conceptualChallenge: {
      prompt: 'Give a minimal concrete counterexample showing why variable sliding window fails on "Shortest Subarray with Sum >= K" when negative integers are present.',
      expectedInsights: ['nums = [2, -1, 2], K = 3 fails greedy shrink/expand or positive invariant breaks', 'Monotonic deque on prefix sums fixes it'],
      explanation: 'With negative elements like [84, -37, 32, 40, 95], K=167, prefix sums do not stay monotonic; shrinking after passing -37 prematurely misses valid shorter subarrays later unless monotonic deque tracks candidate prefix minima.'
    },
    references: [
      { title: 'USACO Guide: Two Pointers & Sliding Window', url: 'https://usaco.guide/silver/two-pointers' },
      { title: 'USACO Guide: Prefix Sums & Difference Arrays', url: 'https://usaco.guide/silver/prefix-sums' }
    ]
  },
  {
    topicKey: 'dsa_arrays_kadane_matrix_bsa',
    moduleNumber: 2,
    moduleName: 'Arrays',
    title: "Kadane's Algorithm, 2D Matrices & Binary Search on Answers",
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Beginner',
    prerequisites: ['dsa_arrays_prefix_two_pointers'],
    subtopics: [
      "Kadane's maximum subarray invariant (extend vs restart)",
      '2D matrix traversal (spiral, rotation transpose+reverse, sorted matrix staircase)',
      'Subarrays vs subsequences bounds',
      'Binary search on answer space over monotonic feasibility predicate'
    ],
    learningObjectives: [
      "Solve maximum subarray (including all-negative inputs) via Kadane's state transition.",
      'Convert optimization queries ("minimize maximum allocation", "Koko bananas") to binary search on answer.'
    ],
    explanation: `Kadane's algorithm decides at index i whether the best subarray ending at i extends the previous subarray (cur + nums[i]) or starts fresh at nums[i]. Initializing best = nums[0] safely handles all-negative arrays. Binary search on answer exploits monotonic predicate ok(X) -> ok(X+1): whenever feasibility switches from false to true (or vice versa) across an integer bound [lo, hi], binary search finds the threshold in O(log(Range) * checkTime).`,
    stepByStepApproach: [
      'Identify the search bounds [lo, hi] carefully (e.g., max(weights) to sum(weights) for shipping capacity).',
      'Write pure deterministic helper canAchieve(mid) -> bool.',
      'Shrink half preserving ans whenever mid is feasible.'
    ],
    dryRunExample: {
      input: 'nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]',
      steps: ['i=3 (val 4): max(4, -4+4) = 4, best=4', 'i=4..6: cur moves 3 -> 5 -> 6, best=6'],
      output: '6 (subarray [4,-1,2,1])'
    },
    pseudocode: `cur = nums[0]; best = nums[0]
for i from 1 to n-1:
  cur = max(nums[i], cur + nums[i])
  best = max(best, cur)`,
    cppCode: `int maxSubArray(const vector<int>& nums) {
    int cur = nums[0], best = nums[0];
    for (size_t i = 1; i < nums.size(); ++i) {
        cur = max(nums[i], cur + nums[i]);
        best = max(best, cur);
    }
    return best;
}`,
    complexity: { time: 'O(N) Kadane / O(N log(Range)) Binary Search on Answer', space: 'O(1)' },
    commonMistakes: ['Initializing Kadane best = 0 which wrongly returns 0 when all elements are negative.', 'Setting binary search lo = 0 when predicate assumes capacity >= maxElement.'],
    edgeCases: ['Single negative element', 'Very large sum upper bound requiring long long'],
    whenToUse: 'Use whenever "minimize the maximum" or "maximize the minimum" has monotonic feasibility.',
    comparisonWithRelated: 'Binary Search on Answer often solves problems in O(N log S) where DP would cost O(N * K * S).',
    conceptualChallenge: {
      prompt: 'How do you adapt Kadane for circular arrays in O(N) time without duplicating and running O(N^2)?',
      expectedInsights: ['TotalSum - MinSubarray', 'All-negative guard maxSub < 0 returns maxSub'],
      explanation: 'A wrapping maximum subarray leaves a contiguous non-wrapping minimum subarray in the middle, so answer = max(normalMax, totalSum - normalMin) unless all elements are negative (normalMax < 0).'
    },
    references: [
      { title: 'USACO Guide: Binary Search on Answer', url: 'https://usaco.guide/silver/binary-search' }
    ]
  },

  // MODULE 3: Strings
  {
    topicKey: 'dsa_strings_core_rolling_hash',
    moduleNumber: 3,
    moduleName: 'Strings',
    title: 'String Manipulation, Frequency Maps, Palindromes & Rolling Hash',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: ['dsa_arrays_prefix_two_pointers'],
    subtopics: [
      'ASCII/Unicode frequency arrays [26] / [256]',
      'Palindrome expand-around-center vs DP',
      'String immutability pitfalls (use mutable buffers / std::string append)',
      'Polynomial rolling hash (double-mod anti-collision) & Rabin-Karp'
    ],
    learningObjectives: [
      'Avoid accidental O(N^2) string concatenation in loops.',
      'Detect palindromes, anagrams, and repeated substrings via polynomial rolling hash.'
    ],
    explanation: `String problems revolve around character frequency invariants, symmetry around centers (2N-1 centers cover odd/even palindromes in O(N^2) time and O(1) space), and O(1) substring comparisons via Polynomial Rolling Hash (h[r] - h[l]*base^(r-l) mod M). Double hashing with two independent prime bases/moduli keeps birthday-paradox collision risk negligible.`,
    stepByStepApproach: [
      'Precompute base powers and prefix hashes modulo M1=1e9+7, M2=1e9+9.',
      'Compare substrings in O(1) using normalized prefix hashes.'
    ],
    dryRunExample: { input: 's = "babad" expand-around-center', steps: ['i=1 (a): odd expand gives "bab", len=3', 'i=2 (b): "aba", len=3'], output: '"bab"' },
    pseudocode: `for center in 0..n-1:
  expand(center, center) // odd
  expand(center, center+1) // even`,
    cppCode: `pair<int,int> expand(const string& s, int l, int r) {
    while (l >= 0 && r < (int)s.size() && s[l] == s[r]) { --l; ++r; }
    return {l + 1, r - l - 1};
}`,
    complexity: { time: 'O(N^2) expand / O(N) rolling hash prep', space: 'O(1) expand / O(N) hash' },
    commonMistakes: ['Using single 32-bit hash susceptible to collision test cases.', 'Doing s = ch + s inside loop (O(N^2)).'],
    edgeCases: ['Empty or single-char string', 'Case sensitivity & non-alphanumeric chars'],
    whenToUse: 'O(1) substring equality / binary search longest duplicate substring.',
    comparisonWithRelated: 'Rolling hash is simpler to code cleanly than Suffix Automaton while KMP/Z guarantee worst-case deterministic O(N+M) pattern search.',
    conceptualChallenge: {
      prompt: 'Why is single modulo rolling hash (mod 10^9+7) unsafe if ~10^5 substrings are compared in a hash set?',
      expectedInsights: ['Birthday paradox collision ~ sqrt(10^9) ~ 31,600', 'Double hashing drops probability to ~10^-9'],
      explanation: 'By the birthday paradox, 10^5 random hashes mod 10^9 collide with probability > 50%; pairing two orthogonal primes (10^9+7, 10^9+9) makes collision practically zero.'
    },
    references: [{ title: 'CP-Algorithms: String Hashing', url: 'https://cp-algorithms.com/string/string-hashing.html' }]
  },
  {
    topicKey: 'dsa_strings_kmp_z_trie',
    moduleNumber: 3,
    moduleName: 'Strings',
    title: 'Exact Pattern Matching (KMP, Z-Algorithm) & Trie Data Structure',
    priorityTier: 'advanced',
    recommendedMinutes: 100,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_strings_core_rolling_hash'],
    subtopics: [
      'KMP Prefix Function (LPS array) & linear pattern matching',
      'Z-Algorithm (Z-box invariant for longest common prefix)',
      'Trie (Prefix Tree) insert, search, startsWith, delete & word-break integration'
    ],
    learningObjectives: [
      'Compute KMP pi[i] (longest proper prefix also a suffix) in strict O(N) time.',
      'Build pointer or array-based Tries for multi-pattern prefix queries.'
    ],
    explanation: `Naive string matching degrades to O(N*M) on repetitive patterns like "aaaaab". KMP precomputes pi[i]: the longest proper prefix of pat[0..i] that matches a suffix ending at i. On mismatch, pattern shifts directly to pi[j-1] without ever moving the text pointer backward! Z-algorithm builds Z[i] = LCP(s, s[i..]) using the rightmost [l, r] Z-box. A Trie indexes shared prefixes across dictionaries in O(L) per word independent of dictionary size.`,
    stepByStepApproach: [
      'For KMP: iterate i = 1..n-1; let j = pi[i-1]; while j > 0 && s[i] != s[j] -> j = pi[j-1]; if s[i]==s[j] j++; pi[i]=j.',
      'Match pat + "#" + text cleanly to avoid sentinel confusion.'
    ],
    dryRunExample: { input: 'pat = "ababc"', steps: ['pi = [0, 0, 1, 2, 0]'], output: 'LPS enables 0-backtrack text scan in O(N+M)' },
    pseudocode: `pi[0] = 0
for i from 1 to n-1:
  j = pi[i-1]
  while j > 0 and s[i] != s[j]: j = pi[j-1]
  if s[i] == s[j]: j++
  pi[i] = j`,
    cppCode: `vector<int> prefixFunction(const string& s) {
    int n = (int)s.size();
    vector<int> pi(n, 0);
    for (int i = 1; i < n; ++i) {
        int j = pi[i - 1];
        while (j > 0 && s[i] != s[j]) j = pi[j - 1];
        if (s[i] == s[j]) ++j;
        pi[i] = j;
    }
    return pi;
}`,
    complexity: { time: 'O(N + M)', space: 'O(M) pattern' },
    commonMistakes: ['Checking s[i] != s[j] without resetting to pi[j-1] in a while loop (an if only handles 1 step).', 'Trie memory explosion with map<char,Node*> vs fixed array[26].'],
    edgeCases: ['Pattern longer than text', 'Repeating character runs ("aaaa")'],
    whenToUse: 'Guaranteed worst-case O(N+M) pattern search or shortest palindrome / period detection (n - pi[n-1]).',
    comparisonWithRelated: 'KMP uses prefix-suffix overlap; Z computes LCP directly from index 0; Trie handles simultaneous prefix queries across K words.',
    conceptualChallenge: {
      prompt: 'Why is the while-loop j = pi[j-1] amortized O(N) total across all iterations of prefixFunction?',
      expectedInsights: ['Potential argument on value of j', 'j increases at most +1 per i increment (<= N total increases)', 'j drops by >=1 per while step'],
      explanation: 'At each i iteration, j increases by at most 1; since j >= 0 always, total decrements across all while-loop steps cannot exceed N.'
    },
    references: [
      { title: 'CP-Algorithms: Prefix Function & KMP', url: 'https://cp-algorithms.com/string/prefix-function.html' },
      { title: 'CP-Algorithms: Z-function', url: 'https://cp-algorithms.com/string/z-function.html' }
    ]
  },

  // MODULE 4: Searching & Sorting
  {
    topicKey: 'dsa_searching_sorting',
    moduleNumber: 4,
    moduleName: 'Searching and Sorting',
    title: 'Binary Search Bounds, Merge/Quick/Counting/Heap Sort & Search Space Reduction',
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Beginner',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Linear vs Binary search (rotated arrays, peaks, duplicates)',
      'Lower bound (first >= target) & Upper bound (first > target)',
      'Merge Sort (O(N log N) stable, inversion count) & Quick Sort (partitioning, worst-case pivot)',
      'Counting Sort O(N + K) & Heap Sort O(N log N) in-place',
      'Custom comparators (strict weak ordering rules)',
      'Search space reduction (2D sorted elimination, median of sorted arrays)'
    ],
    learningObjectives: [
      'Implement bug-free half-open/closed interval binary search with lo + (hi - lo)/2 overflow safety.',
      'Know stability, in-place behavior, and worst-case vs average complexity across Merge, Quick, Counting, and Heap sort.'
    ],
    explanation: `Binary search halves the feasible interval each step ONLY when monotonicity guarantees eliminating half the domain is safe. lower_bound returns first index i where A[i] >= x; upper_bound returns first index where A[i] > x. Merge Sort guarantees O(N log N) stable sorting (ideal for external sorting & inversion counting) using O(N) buffer; Quick Sort achieves faster cache locality on average O(N log N) via 3-way/randomized partitioning but degrades to O(N^2) on bad pivots; Heap Sort gives worst-case O(N log N) with O(1) space; Counting Sort breaks Omega(N log N) lower bound in O(N + K) for bounded integer keys.`,
    stepByStepApproach: [
      'Define exact loop invariant before writing while (lo <= hi) vs while (lo < hi).',
      'In custom comparators (e.g. C++ std::sort), ensure strict weak ordering: comp(x, x) MUST return false!'
    ],
    dryRunExample: { input: 'arr=[1, 2, 2, 2, 5], target=2', steps: ['lower_bound -> idx 1', 'upper_bound -> idx 4', 'count = 4 - 1 = 3'], output: 'range [1, 3]' },
    pseudocode: `function lowerBound(A, target):
  lo = 0, hi = A.length
  while lo < hi:
    mid = lo + (hi - lo)/2
    if A[mid] >= target: hi = mid
    else: lo = mid + 1
  return lo`,
    cppCode: `int countInversions(vector<int>& a, int l, int r) {
    if (r - l <= 1) return 0;
    int mid = l + (r - l) / 2;
    int inv = countInversions(a, l, mid) + countInversions(a, mid, r);
    vector<int> tmp;
    int i = l, j = mid;
    while (i < mid && j < r) {
        if (a[i] <= a[j]) tmp.push_back(a[i++]);
        else { inv += (mid - i); tmp.push_back(a[j++]); }
    }
    while (i < mid) tmp.push_back(a[i++]);
    while (j < r) tmp.push_back(a[j++]);
    copy(tmp.begin(), tmp.end(), a.begin() + l);
    return inv;
}`,
    complexity: { time: 'O(log N) search / O(N log N) Merge Sort', space: 'O(1) binary search / O(N) merge buffer' },
    commonMistakes: [
      'Comparator returning a <= b in std::sort (violates irreflexivity -> crash / UB).',
      'Integer overflow in (lo + hi) / 2.'
    ],
    edgeCases: ['Rotated array with duplicates ([1,0,1,1,1]) forcing worst-case O(N) skip', 'Target outside bounds'],
    whenToUse: 'Sorted arrays, monotonic answer functions, counting inversions, or merging sorted chunks.',
    comparisonWithRelated: 'Merge sort is stable (preserves relative equal keys); Quick sort is unstable but typically fastest in-memory; Counting sort handles small integer ranges without comparisons.',
    conceptualChallenge: {
      prompt: 'Why is comparison-based sorting fundamentally lower-bounded by Omega(N log N), and how does Counting Sort achieve O(N + K)?',
      expectedInsights: ['Decision tree needs >= N! leaves', 'log2(N!) = Theta(N log N) Stirling', 'Counting sort uses direct key indexing, not pairwise comparisons'],
      explanation: 'Any comparison sort models a binary decision tree distinguishing N! permutations -> height >= log2(N!) = Omega(N log N). Counting Sort inspects integer values directly as array offsets rather than comparing pairs.'
    },
    references: [{ title: 'C++ Reference: std::lower_bound & std::sort', url: 'https://en.cppreference.com/w/cpp/algorithm/lower_bound' }]
  },

  // MODULE 5: Linked Lists
  {
    topicKey: 'dsa_linked_lists',
    moduleNumber: 5,
    moduleName: 'Linked Lists',
    title: 'Singly/Doubly Linked Lists, Cycle Detection, Merge & LRU Cache',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Singly & Doubly Linked Lists with dummy sentinel nodes',
      'Iterative & recursive list reversal (full & k-group)',
      "Floyd's Cycle Detection & cycle entry proof",
      'Fast and slow pointers (middle node, palindrome split)',
      'Merge sorted lists & intersection of two lists',
      'LRU Cache: HashMap + Doubly Linked List for O(1) get/put'
    ],
    learningObjectives: [
      'Write pointer mutations cleanly using a dummy head so head-removal needs zero special cases.',
      'Design a complete O(1) LRU Cache combining unordered_map with a doubly linked list.'
    ],
    explanation: `Linked lists trade random access for O(1) arbitrary-node splicing once a node reference is held. Floyd's tortoise-and-hare detects cycles in O(1) space: if fast meets slow after k steps, resetting one pointer to head and walking both at speed 1 meets precisely at the cycle entry (because L_head_to_entry == k*C - dist_entry_to_meet). Pairing a doubly linked list (std::list or custom head/tail sentinels) with a HashMap yields O(1) LRU Cache eviction.`,
    stepByStepApproach: [
      'Always use a sentinel dummy node before modifying list heads.',
      'Save nextTemp = curr->next BEFORE reassigning curr->next = prev.',
      'In LRU Cache, use head/tail dummy nodes so unlink(node) and pushFront(node) never check nullptr.'
    ],
    dryRunExample: { input: '1 -> 2 -> 3 -> nullptr reverse', steps: ['prev=null, curr=1 -> nxt=2, 1->null, prev=1, curr=2', 'repeat -> 3->2->1->null'], output: '3 -> 2 -> 1 -> nullptr' },
    pseudocode: `slow = head, fast = head
while fast and fast.next:
  slow = slow.next; fast = fast.next.next
  if slow == fast:
    slow = head
    while slow != fast: slow = slow.next; fast = fast.next
    return slow // cycle start`,
    cppCode: `struct Node { int key, val; Node *prev, *next; };
// Sentinel Doubly Linked List + unordered_map<int, Node*> supports O(1) unlink & pushFront`,
    complexity: { time: 'O(N) traversal / O(1) LRU get/put', space: 'O(1) pointer ops / O(C) LRU capacity' },
    commonMistakes: ['Forgetting to check fast != nullptr before accessing fast->next->next.', 'Failing to update BOTH key map erasure and tail pointer on LRU eviction.'],
    edgeCases: ['0 or 1 node list', 'Tail removal', 'Self-loop single node cycle'],
    whenToUse: 'O(1) arbitrary eviction/splicing (LRU/LFU) or constant-space list rearrangement.',
    comparisonWithRelated: 'std::vector beats linked lists in cache performance and memory per item unless O(1) mid-container splicing with stable iterators is mandatory.',
    conceptualChallenge: {
      prompt: 'Prove mathematically why resetting slow to head after Floyd slow-fast collision and moving both at speed +1 finds the exact cycle entry.',
      expectedInsights: ['Let distance head->entry = a, entry->meet = b, remaining cycle = c', '2(a+b) = a + b + k(b+c) => a = (k-1)(b+c) + c'],
      explanation: 'Fast traveled twice slow distance: 2(a + b) = a + b + k*cycle -> a + b = k*(b + c) -> a = (k-1)*cycle + c, so walking a steps from meet lands cleanly at cycle entry.'
    },
    references: [{ title: 'C++ Reference: std::list', url: 'https://en.cppreference.com/w/cpp/container/list' }]
  },

  // MODULE 6: Stacks & Queues
  {
    topicKey: 'dsa_stacks_queues_monotonic',
    moduleNumber: 6,
    moduleName: 'Stacks and Queues',
    title: 'Stacks, Queues/Deques, Monotonic Stack/Queue & Expression Evaluation',
    priorityTier: 'core',
    recommendedMinutes: 100,
    minLevel: 'Beginner',
    prerequisites: ['dsa_arrays_prefix_two_pointers'],
    subtopics: [
      'LIFO Stack & FIFO Queue / circular buffer implementations',
      'Parentheses balancing & Shunting-Yard / RPN expression evaluation',
      'Monotonic Increasing/Decreasing Stack (Next Greater Element, Histogram)',
      'Monotonic Deque (Sliding Window Maximum in O(N))',
      'MinStack & Queue-using-Stacks O(1) amortized'
    ],
    learningObjectives: [
      'Spot Next Greater/Smaller boundary patterns and maintain strict monotonicity via a stack in O(N).',
      'Maintain sliding window maximums in O(N) using a monotonically decreasing deque storing indices.'
    ],
    explanation: `Each element enters and leaves a monotonic stack/deque at most once -> O(N) total amortized time! A monotonic decreasing stack solves Next Greater Element and Largest Rectangle in Histogram (each popped bar discovers its left and right smaller boundaries simultaneously). A decreasing deque keeps front() as the maximum inside sliding window [i-k+1..i], popping expired front indices and weaker back elements.`,
    stepByStepApproach: [
      'Store INDICES (not values) in monotonic stacks/deques so distance/width and window expiry are trivial.',
      'Append sentinel 0 at end of heights array to flush remaining stack bars cleanly in Largest Rectangle in Histogram.'
    ],
    dryRunExample: { input: 'nums = [2, 1, 5, 6, 2, 3] Next Greater', steps: ['stack idx: 0(2)->pop by 2(5): nge[0]=5, nge[1]=5; 2(5)->pop by 3(6): nge[2]=6'], output: '[5, 5, 6, -1, 3, -1]' },
    pseudocode: `st = []
for i from 0 to n-1:
  while st not empty and nums[st.top()] < nums[i]:
    ans[st.pop()] = nums[i]
  st.push(i)`,
    cppCode: `vector<int> maxSlidingWindow(const vector<int>& nums, int k) {
    deque<int> dq;
    vector<int> ans;
    for (int i = 0; i < (int)nums.size(); ++i) {
        if (!dq.empty() && dq.front() <= i - k) dq.pop_front();
        while (!dq.empty() && nums[dq.back()] <= nums[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k - 1) ans.push_back(nums[dq.front()]);
    }
    return ans;
}`,
    complexity: { time: 'O(N) amortized', space: 'O(N) worst case' },
    commonMistakes: ['Comparing < vs <= inconsistently on duplicate heights/elements.', 'Storing values instead of indices, breaking window expiry logic.'],
    edgeCases: ['Strictly sorted/reverse arrays', 'Duplicates adjacent', 'k = 1 or k = n'],
    whenToUse: 'Nearest left/right greater/smaller bounds, histogram areas, sliding extrema, nested brackets/AST.',
    comparisonWithRelated: 'Sliding window max with multiset/heap costs O(N log N); monotonic deque achieves strict O(N).',
    conceptualChallenge: {
      prompt: 'In Sliding Window Maximum, why can we safely discard element X from the back of the deque when a newer element Y >= X enters from the right?',
      expectedInsights: ['Y is both larger/equal AND expires strictly later than X', 'X can never be the max of current or any future window'],
      explanation: 'Any future window containing X will also contain Y (since Y arrived later), and since Y >= X, X can never win window maximum again.'
    },
    references: [{ title: 'CP-Algorithms: Minimum Stack / Minimum Queue', url: 'https://cp-algorithms.com/data_structures/stack_queue_modification.html' }]
  },

  // MODULE 7: Hashing
  {
    topicKey: 'dsa_hashing',
    moduleNumber: 7,
    moduleName: 'Hashing',
    title: 'Hash Maps, Hash Sets, Frequency Counting & Collision Trade-offs',
    priorityTier: 'core',
    recommendedMinutes: 80,
    minLevel: 'Beginner',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Hash Maps vs Hash Sets vs Balanced BST (unordered_map vs map)',
      'Frequency maps & complement lookup (Two Sum, Subarray Sum = K)',
      'Collisions (chaining vs open addressing), load factor & rehashing',
      'Anti-hash worst-case O(N^2) attacks in C++ unordered_map (custom splitmix64 hash)'
    ],
    learningObjectives: [
      'Turn O(N^2) complement/prefix searches into O(N) expected using frequency/index maps.',
      'Choose safely between unordered_map (O(1) expected, custom hash for security) and map (O(log N) guaranteed order).'
    ],
    explanation: `Hash tables map arbitrary keys to bucket indices via hash functions for O(1) expected lookup. Pairing Prefix Sums with a HashMap counting prefix occurrences solves Subarray Sum Equals K (including negatives!) in O(N): any prior prefix equal to currentPrefix - K completes a valid subarray ending at i. Always initialize freq[0] = 1 for empty prefix!`,
    stepByStepApproach: ['Check complement in map BEFORE updating frequency if distinct indices are required.', 'Know unordered_map degrades to O(N) lookup under adversarial anti-hash collisions unless custom splitmix64 functor is provided.'],
    dryRunExample: { input: 'nums=[1, 1, 1], k=2', steps: ['mp={0:1}; i=0 pref=1 (1-2=-1 none)->mp[1]=1; i=1 pref=2 (2-2=0 -> count+=1)->mp[2]=1; i=2 pref=3 (3-2=1 -> count+=1)'], output: '2' },
    pseudocode: `count = 0, pref = 0, mp = {0: 1}
for x in nums:
  pref += x
  count += mp.get(pref - k, 0)
  mp[pref] += 1`,
    cppCode: `int subarraySum(const vector<int>& nums, int k) {
    unordered_map<long long, int> cnt;
    cnt[0] = 1;
    long long pref = 0;
    int ans = 0;
    for (int x : nums) {
        pref += x;
        if (auto it = cnt.find(pref - k); it != cnt.end()) ans += it->second;
        cnt[pref]++;
    }
    return ans;
}`,
    complexity: { time: 'O(N) expected', space: 'O(N)' },
    commonMistakes: ['Omitting freq[0] = 1 when subarray starting at index 0 equals K.', 'Evaluating mp[missing] blindly in C++, which mutates the map by inserting a 0 entry.'],
    edgeCases: ['k = 0', 'Negative numbers', 'Custom key structs requiring operator== and hash specialization'],
    whenToUse: 'Fast membership, deduplication, frequency invariants, prefix-difference counting.',
    comparisonWithRelated: 'std::map preserves sorted keys and guarantees O(log N) worst case; unordered_map gives faster O(1) average lookup.',
    conceptualChallenge: {
      prompt: 'How can adversarial inputs force C++ std::unordered_map to perform O(N^2) work across N insertions, and how do engineers mitigate it?',
      expectedInsights: ['Birthday/prime-bucket collisions modulo internal primes force one long linked list chain', 'Custom splitmix64 randomized hash seed'],
      explanation: 'Standard identity hashes map multiples of GCC internal prime bucket sizes into identical chains; mixing keys with a steady_clock randomized splitmix64 hash prevents predictable collisions.'
    },
    references: [{ title: 'C++ Reference: std::unordered_map', url: 'https://en.cppreference.com/w/cpp/container/unordered_map' }]
  },

  // MODULE 8: Recursion & Backtracking
  {
    topicKey: 'dsa_recursion_backtracking',
    moduleNumber: 8,
    moduleName: 'Recursion and Backtracking',
    title: 'Recursion Trees, Subsets, Permutations, N-Queens, Sudoku & Pruning',
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Beginner',
    prerequisites: ['dsa_complexity_foundations', 'dsa_arrays_prefix_two_pointers'],
    subtopics: [
      'Recursion trees & state parameters (choice -> explore -> undo)',
      'Subsets vs Subsequences vs Combinations vs Permutations',
      'Duplicate suppression via sorting + skip-if-equal-at-same-depth',
      'Constraint satisfaction (N-Queens with column/diag bitmasks, Sudoku, Word Maze)',
      'Pruning infeasible branches early'
    ],
    learningObjectives: [
      'Distinguish O(2^N) subsets/combinations from O(N!) permutations and avoid duplicate branches on repeated inputs.',
      'Prune constraint search aggressively (O(1) row/col/diag checks via bitmasks or boolean arrays).'
    ],
    explanation: `Backtracking performs depth-first search over an implicit state space: choose an option, mutate state cleanly, recurse, and unchoose (restore state). Sorting first allows skipping duplicate siblings cleanly: if (i > start && nums[i] == nums[i-1]) continue. In N-Queens/Sudoku, maintaining O(1) lookup masks (rows, cols, r-c+n, r+c) eliminates O(N) board scanning inside every node.`,
    stepByStepApproach: [
      'Identify whether order matters (Permutation -> loop 0..n-1 with used[]) vs order irrelevant (Combination -> loop i=start..n-1).',
      'Guarantee symmetric undo after recursive call returns.'
    ],
    dryRunExample: { input: 'nums=[1, 2, 2] unique subsets', steps: ['sort -> at depth 0 pick 1; at depth 1 pick index 1(2), skip index 2(2) at same level'], output: '[[],[1],[1,2],[1,2,2],[2],[2,2]]' },
    pseudocode: `sort(nums)
function backtrack(start, path):
  res.add(copy(path))
  for i from start to n-1:
    if i > start and nums[i] == nums[i-1]: continue
    path.push(nums[i])
    backtrack(i + 1, path)
    path.pop()`,
    cppCode: `void solveQueens(int r, int n, int cols, int d1, int d2, int& count) {
    if (r == n) { ++count; return; }
    int avail = ((1 << n) - 1) & ~(cols | d1 | d2);
    while (avail) {
        int bit = avail & -avail;
        avail ^= bit;
        solveQueens(r + 1, n, cols | bit, (d1 | bit) << 1, (d2 | bit) >> 1, count);
    }
}`,
    complexity: { time: 'O(N * 2^N) subsets / O(N!) permutations', space: 'O(N) recursion depth excluding output' },
    commonMistakes: ['Using nums[i] == nums[i-1] without checking i > start (accidentally skips picking duplicate across deeper levels).', 'Forgetting to restore visited[r][c] = false on return in grid paths.'],
    edgeCases: ['Empty input', 'Duplicate elements', 'Unsolvable Sudoku/maze returning gracefully'],
    whenToUse: 'All valid configurations required or small N (<= 20) where DP overlapping subproblems do not exist.',
    comparisonWithRelated: 'Backtracking generates explicit paths; DP counts/optimizes overlapping states without enumerating paths.',
    conceptualChallenge: {
      prompt: 'Why does `if (i > start && nums[i] == nums[i-1]) continue` deduplicate combinations cleanly without requiring a hash set of vectors?',
      expectedInsights: ['Permits vertical reuse at deeper recursion levels (i == start)', 'Blocks choosing identical value horizontally as sibling starting choice'],
      explanation: 'At index start, taking a duplicate extends the current branch vertically (allowed once per duplicate copy), whereas at i > start a previous sibling already explored every suffix starting with that value.'
    },
    references: [{ title: 'USACO Guide: Complete Search / Backtracking', url: 'https://usaco.guide/bronze/complete-rec' }]
  },

  // MODULE 9: Trees
  {
    topicKey: 'dsa_trees_core',
    moduleNumber: 9,
    moduleName: 'Trees',
    title: 'Binary Trees, DFS/BFS Traversals, Diameter, Views & Construction',
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Beginner',
    prerequisites: ['dsa_recursion_backtracking', 'dsa_stacks_queues_monotonic'],
    subtopics: [
      'Binary Tree representation & recursive vs iterative traversals (Pre/In/Post/Level)',
      'Tree height, balanced check & Diameter in single O(N) post-order DFS',
      'Tree views (Left, Right, Top, Bottom via vertical HD BFS)',
      'Construct tree from Preorder + Inorder in O(N) with index map',
      'Tree serialization & deserialization'
    ],
    learningObjectives: [
      'Return multi-value summaries bottom-up (e.g. height + diameter/isBalanced) so tree functions stay O(N) instead of O(N^2).',
      'Use level-order BFS with queue sizes and vertical coordinates cleanly for Top/Bottom/Right views.'
    ],
    explanation: `Every tree is recursively composed of root + left subtree + right subtree without cycles. Naive O(N^2) tree functions recompute height() inside recursion; computing both height and diameter (max(leftH + rightH)) in one post-order traversal drops runtime cleanly to O(N). Rebuilding from Preorder+Inorder pops preorder roots monotonically while indexing Inorder splits via HashMap.`,
    stepByStepApproach: [
      'Decide Top-Down (carry path state from root) vs Bottom-Up (combine child subtree results).',
      'For Pre+In reconstruction, consume preorder cursor strictly before right subtree.'
    ],
    dryRunExample: { input: 'Root 1 -> L:2(4,5), R:3', steps: ['node 2 h=2, diam=2; node 3 h=1; node 1 path=2+1=3 -> ans=3'], output: 'diameter edges = 3' },
    pseudocode: `function dfs(node):
  if !node: return 0
  lh = dfs(node.left); rh = dfs(node.right)
  diameter = max(diameter, lh + rh)
  return 1 + max(lh, rh)`,
    cppCode: `int heightAndDiameter(TreeNode* root, int& bestDiam) {
    if (!root) return 0;
    int lh = heightAndDiameter(root->left, bestDiam);
    int rh = heightAndDiameter(root->right, bestDiam);
    bestDiam = max(bestDiam, lh + rh);
    return 1 + max(lh, rh);
}`,
    complexity: { time: 'O(N)', space: 'O(H) recursion/BFS width' },
    commonMistakes: ['Confusing node count vs edge count for height/diameter definitions.', 'Using Preorder + Postorder alone when nodes do not guarantee full binary split (ambiguous unless strict 0/2 children).'],
    edgeCases: ['Skewed tree depth H = N (worst-case stack)', 'Null root', 'Negative node values in max path sum (clamp branch < 0 to 0)'],
    whenToUse: 'Hierarchical data, ASTs, parent-child subtree aggregation.',
    comparisonWithRelated: 'DFS requires O(H) space; BFS requires O(W) up to N/2 on complete bottom level but yields shortest unweighted depth immediately.',
    conceptualChallenge: {
      prompt: 'Why is bottom view of a binary tree safer with BFS (level order) + horizontal-distance map than naive DFS?',
      expectedInsights: ['DFS can visit a deeper node earlier at the same HD and get overwritten by a shallower right-branch node', 'BFS visits monotonically deeper levels so later writes always sit deeper'],
      explanation: 'In Top/Bottom views, nodes with identical horizontal distance must be ordered by tree depth; DFS visits left-deep nodes before shallower right nodes unless depth is stored alongside values.'
    },
    references: [{ title: 'Visualgo: Binary Trees & Traversals', url: 'https://visualgo.net/en/bst' }]
  },
  {
    topicKey: 'dsa_bst_lca_binary_lifting',
    moduleNumber: 9,
    moduleName: 'Trees',
    title: 'Binary Search Trees (BST), Balanced Trees, LCA & Binary Lifting',
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_trees_core'],
    subtopics: [
      'BST invariants (inorder sorted property, strict range validation [min, max])',
      'BST search, insert, delete (inorder successor) & Kth smallest',
      'Balanced trees (AVL / Red-Black O(log N) guarantee vs skewed BST O(N))',
      'Lowest Common Ancestor (Euler/Recursive O(N))',
      'Binary Lifting (sparse parent jump table up[v][k] for O(log N) LCA / Kth ancestor)'
    ],
    learningObjectives: [
      'Validate BST strictly by tightening (low, high) ancestor bounds rather than checking root->left/right only.',
      'Preprocess up[u][j] = up[up[u][j-1]][j-1] to answer arbitrary LCA and tree-distance queries in O(log N).'
    ],
    explanation: `A valid BST requires every node in the left subtree to be strictly less than root and right strictly greater — validating only immediate children fails counterexamples like root=5, left=1, left->right=7! For static trees with many LCA queries, Binary Lifting stores the 2^j-th ancestor of each node in O(N log N) time/space, answering any LCA(u, v) or Kth ancestor jump in O(log N) by aligning depths then jumping powers of 2 from MSB down to 0.`,
    stepByStepApproach: [
      'BST Delete: 0 children -> null; 1 child -> splice child; 2 children -> copy min of right subtree and recursively delete successor.',
      'Binary Lifting: lift deeper node u to depth(v); if u == v return u; else drop j = LOG-1..0 while up[u][j] != up[v][j], then return up[u][0].'
    ],
    dryRunExample: { input: 'LCA(7, 8) with depth(7)=3, depth(8)=2', steps: ['lift 7 by 1 -> node 3 (depth 2)', 'jump remaining equal-depth divergence down powers of 2'], output: 'LCA = 1' },
    pseudocode: `for j from 1 to LOG-1:
  for u in nodes:
    up[u][j] = (up[u][j-1] == -1) ? -1 : up[up[u][j-1]][j-1]`,
    cppCode: `bool isValidBST(TreeNode* root, long long lo = LLONG_MIN, long long hi = LLONG_MAX) {
    if (!root) return true;
    if (root->val <= lo || root->val >= hi) return false;
    return isValidBST(root->left, lo, root->val) && isValidBST(root->right, root->val, hi);
}`,
    complexity: { time: 'O(N) BST check / O(log N) per Binary Lifting LCA query', space: 'O(H) / O(N log N) lifting table' },
    commonMistakes: ['Validating BST with INT_MIN/INT_MAX breaks when node value actually equals INT_MAX.', 'Checking node->left->val < node->val alone misses grandparent violations.'],
    edgeCases: ['Single node / INT_MIN node', 'One ancestor equals the other (u is ancestor of v)'],
    whenToUse: 'Ordered dynamic ranges/kth element (BST) and repeated tree path/LCA queries (Binary Lifting).',
    comparisonWithRelated: 'Recursive LCA takes O(N) per query; Binary Lifting takes O(N log N) build + O(log N)/query; Euler Tour + RMQ achieves O(1)/query.',
    conceptualChallenge: {
      prompt: 'Construct a 4-node binary tree where every parent has left < node < right yet the tree is NOT a valid BST.',
      expectedInsights: ['Root=10, Left=5, Left->Right=15', '5 < 15 passes local check, violates ancestor bound < 10'],
      explanation: 'Root 10 -> left 5 -> right child of 5 is 15: 15 > 5 holds locally, but 15 sits in the left subtree of 10.'
    },
    references: [{ title: 'CP-Algorithms: LCA & Binary Lifting', url: 'https://cp-algorithms.com/graph/lca_binary_lifting.html' }]
  },

  // MODULE 10: Heaps
  {
    topicKey: 'dsa_heaps',
    moduleNumber: 10,
    moduleName: 'Heaps',
    title: 'Min/Max Heaps, Priority Queues, Top-K, K-Way Merge & Stream Median',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_searching_sorting'],
    subtopics: [
      'Binary heap array representation & O(N) heapify build bottom-up',
      'Min heap vs Max heap in C++ (priority_queue defaults to MAX heap!)',
      'K largest/smallest elements (use opposite min-heap size K in O(N log K))',
      'Merge K sorted lists in O(N log K)',
      'Median from data stream using two balanced heaps'
    ],
    learningObjectives: [
      'Maintain a fixed-size K min-heap to find K largest elements without sorting O(N log N).',
      'Balance a lower Max-Heap and upper Min-Heap so running median queries execute in O(1).'
    ],
    explanation: `A binary heap is a complete binary tree stored compactly in a vector where parent(i) = (i-1)/2. Bottom-up build_heap takes O(N) (not O(N log N)) because most nodes sit near the leaves with small sift distances. In C++, std::priority_queue<int> defaults to a Max-Heap; pass greater<int> for a Min-Heap. To find K largest from N items in O(N log K) and O(K) memory, keep a MIN-heap of size K and pop whenever size > K.`,
    stepByStepApproach: [
      'For Stream Median: insert into lower Max-Heap -> move lower.top() to upper Min-Heap -> if upper.size() > lower.size(), promote upper.top() back.',
      'Invariant: lower.size() == upper.size() OR lower.size() == upper.size() + 1.'
    ],
    dryRunExample: { input: 'Stream [5, 15, 1, 3]', steps: ['5: L=[5],R=[] -> 5', '15: L=[5],R=[15] -> 10', '1: L=[1,5],R=[15] -> 5', '3: L=[1,3],R=[5,15] -> 4'], output: 'Medians: 5, 10, 5, 4' },
    pseudocode: `push num to maxHeapLow
move maxHeapLow.top() to minHeapHigh
if minHeapHigh.size() > maxHeapLow.size():
  move minHeapHigh.top() to maxHeapLow`,
    cppCode: `priority_queue<int, vector<int>, greater<int>> minH;
// Keep top K largest in O(N log K):
for (int x : nums) {
    minH.push(x);
    if ((int)minH.size() > k) minH.pop();
}`,
    complexity: { time: 'O(N) heapify / O(log N) push-pop / O(N log K) Top-K', space: 'O(K) or O(N)' },
    commonMistakes: ['Using max-heap of size N for Top-K instead of min-heap of size K.', 'Forgetting C++ priority_queue comparator reverses bool logic (a < b puts larger at top).'],
    edgeCases: ['k = 0 or k > n', 'Even vs odd count median division using 2.0 double'],
    whenToUse: 'Dynamic extrema tracking, scheduling, K-way merges, Dijkstra, streaming percentiles.',
    comparisonWithRelated: 'Quickselect finds unordered Kth element in O(N) average but lacks streaming maintenance; heaps excel under continuous insertions.',
    conceptualChallenge: {
      prompt: 'Why is Floyd bottom-up heap construction O(N) instead of O(N log N)?',
      expectedInsights: ['Half the nodes are leaves doing 0 swaps; 1/4 move at most 1; sum h / 2^(h+1) converges to 2'],
      explanation: 'Sum over levels h of (N / 2^(h+1)) * h = N * sum(h / 2^(h+1)) <= 2N, making bottom-up heapify strictly O(N).'
    },
    references: [{ title: 'C++ Reference: std::priority_queue', url: 'https://en.cppreference.com/w/cpp/container/priority_queue' }]
  },

  // MODULE 11: Greedy Algorithms
  {
    topicKey: 'dsa_greedy',
    moduleNumber: 11,
    moduleName: 'Greedy Algorithms',
    title: 'Intervals, Activity Selection, Job Sequencing, Exchange Proofs & Greedy vs DP',
    priorityTier: 'core',
    recommendedMinutes: 95,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_searching_sorting', 'dsa_heaps'],
    subtopics: [
      'Interval merging, non-overlapping selection & minimum meeting rooms',
      'Activity selection (sort by earliest END time)',
      'Job sequencing with deadlines',
      'Greedy proof strategies: "Greedy Stays Ahead" & Exchange Arguments',
      'When Greedy fails and Dynamic Programming becomes mandatory (e.g. arbitrary coin denominations)'
    ],
    learningObjectives: [
      'Prove greedy optimality via exchange argument before trusting a sorting heuristic.',
      'Spot counterexamples instantly when local optimal choices miss global optima (0/1 Knapsack, non-canonical coins).'
    ],
    explanation: `Greedy algorithms make the locally best choice at each step without backtracking. Correctness is NEVER guaranteed intuitively: prove it via Exchange Argument (show swapping any optimal choice for the greedy choice does not worsen feasibility or objective). For interval scheduling, sorting by earliest END time maximizes non-overlapping jobs because finishing earlier strictly leaves maximum remaining timeline; sorting by earliest start or shortest duration fails.`,
    stepByStepApproach: [
      'Test any candidate greedy comparator against 2-3 adversarial inputs BEFORE coding.',
      'For minimum platforms / meeting rooms, track sweep-line events (+1 start, -1 end) or min-heap of active end times.'
    ],
    dryRunExample: { input: 'Intervals [[1,10],[2,3],[4,5]]', steps: ['Sort by end: [2,3], [4,5], [1,10]', 'Pick [2,3], then [4,5]; [1,10] overlaps'], output: '2 non-overlapping' },
    pseudocode: `sort(intervals by end asc)
count = 0; lastEnd = -INF
for [s, e] in intervals:
  if s >= lastEnd: count++; lastEnd = e`,
    cppCode: `int eraseOverlapIntervals(vector<vector<int>>& iv) {
    sort(iv.begin(), iv.end(), [](const auto& a, const auto& b){ return a[1] < b[1]; });
    int kept = 0, lastEnd = INT_MIN;
    for (const auto& x : iv) {
        if (x[0] >= lastEnd) { ++kept; lastEnd = x[1]; }
    }
    return (int)iv.size() - kept;
}`,
    complexity: { time: 'O(N log N)', space: 'O(1) or O(N) sweep' },
    commonMistakes: ['Sorting intervals by start time when maximizing count instead of earliest finish time.', 'Assuming fractional knapsack greedy value/weight works on 0/1 knapsack.'],
    edgeCases: ['Touching intervals [1,2] and [2,3] overlap or not depending on problem spec', 'Negative coordinates'],
    whenToUse: 'Matroid / exchange-argument structures, Huffman, intervals, MST, Jump Game.',
    comparisonWithRelated: 'Greedy commits permanently in O(N log N); DP explores all competing subproblem choices when local choices conflict with future constraints.',
    conceptualChallenge: {
      prompt: 'Provide a coin system where greedy "always take largest coin <= remaining" fails to minimize total coins, proving DP is needed.',
      expectedInsights: ['Coins {1, 3, 4}, target = 6', 'Greedy picks 4+1+1 = 3 coins; optimal DP picks 3+3 = 2 coins'],
      explanation: 'With denominations {1, 3, 4} and target 6, greedy selects 4 leaving 2 (4+1+1 = 3 coins), whereas 3+3 uses only 2 coins.'
    },
    references: [{ title: 'CP-Algorithms / USACO: Greedy Algorithms with Sorting', url: 'https://usaco.guide/silver/greedy-sorting' }]
  },

  // MODULE 12: Graphs (split cleanly into 3 cohesive progressive days)
  {
    topicKey: 'dsa_graphs_traversals_topo',
    moduleNumber: 12,
    moduleName: 'Graphs',
    title: 'Graph Representations, BFS, DFS, Components, Cycle Detection, Bipartite & Topo Sort',
    priorityTier: 'core',
    recommendedMinutes: 120,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_trees_core', 'dsa_stacks_queues_monotonic'],
    subtopics: [
      'Adjacency list vs adjacency matrix vs edge list',
      'BFS (shortest path in unweighted graphs & multi-source BFS) & DFS',
      'Connected components & flood fill grids',
      'Cycle detection (Undirected parent check vs Directed 3-color recursion stack)',
      'Topological Sorting (Kahn BFS in-degree vs DFS post-order)',
      'Bipartite graph 2-coloring check (odd-cycle detection)'
    ],
    learningObjectives: [
      'Never confuse undirected cycle detection (vis + != parent) with directed cycle detection (visiting gray vs visited black).',
      'Detect impossible dependency graphs cleanly when Kahn BFS outputs < V vertices.'
    ],
    explanation: `Graphs generalize trees by permitting cycles and disconnected components. Undirected cycle detection checks if a neighbor is already visited and != parent. In DIRECTED graphs, reaching an already-visited node in another finished branch is a cross edge, NOT a cycle — only an edge back to an active recursion-stack node ("visiting") forms a directed cycle! Kahn's algorithm strips in-degree 0 nodes iteratively; if processed < V nodes, a cycle blocks topological order.`,
    stepByStepApproach: [
      'Always clarify directed vs undirected, 0- vs 1-indexed, and disconnected components (outer loop 0..V-1).',
      'Use 3 states {0: unvisited, 1: active/on-stack, 2: done} for directed DFS cycle detection.'
    ],
    dryRunExample: { input: 'Courses: 0->1, 1->2, 2->0', steps: ['indeg=[1,1,1] -> queue empty -> processed 0 < 3'], output: 'Cycle detected; no valid topological ordering' },
    pseudocode: `queue = [u for u in V if indeg[u] == 0]
while queue not empty:
  u = queue.pop(); order.add(u)
  for v in adj[u]:
    if --indeg[v] == 0: queue.push(v)`,
    cppCode: `vector<int> kahnTopoSort(int n, const vector<vector<int>>& adj) {
    vector<int> indeg(n, 0), order;
    for (int u = 0; u < n; ++u) for (int v : adj[u]) indeg[v]++;
    queue<int> q;
    for (int i = 0; i < n; ++i) if (indeg[i] == 0) q.push(i);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        order.push_back(u);
        for (int v : adj[u]) if (--indeg[v] == 0) q.push(v);
    }
    return order.size() == (size_t)n ? order : vector<int>{};
}`,
    complexity: { time: 'O(V + E)', space: 'O(V + E)' },
    commonMistakes: ['Marking BFS visited upon popping instead of pushing (causes quadratic queue duplicates).', 'Using parent-based undirected cycle check on directed graphs.'],
    edgeCases: ['Disconnected vertices', 'Self-loops', 'Parallel edges'],
    whenToUse: 'Dependency resolution, shortest unweighted hops, grid reachability, conflict checking (2-color).',
    comparisonWithRelated: 'BFS discovers shortest unweighted paths layer-by-layer; DFS explores full paths and topological finish order.',
    conceptualChallenge: {
      prompt: 'Construct a 3-node DAG A->B, A->C, C->B showing why a simple boolean visited[] array fails for directed cycle detection.',
      expectedInsights: ['DFS visits A->B (marks B done), then A->C->B sees B visited=true yet A->C->B is NOT a cycle'],
      explanation: 'Once B finishes and unwinds, arriving at B later via C sees visited[B]=true; distinguishing state=1 (currently on stack) vs state=2 (finished) avoids false cycles.'
    },
    references: [{ title: 'CP-Algorithms: BFS, DFS & Topological Sort', url: 'https://cp-algorithms.com/graph/topological-sort.html' }]
  },
  {
    topicKey: 'dsa_graphs_shortest_paths_mst',
    moduleNumber: 12,
    moduleName: 'Graphs',
    title: 'Shortest Paths (Dijkstra, Bellman-Ford, Floyd-Warshall) & MST (Prim, Kruskal)',
    priorityTier: 'core',
    recommendedMinutes: 120,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_graphs_traversals_topo', 'dsa_heaps', 'dsa_greedy'],
    subtopics: [
      'Single-source shortest path: 0-1 BFS (deque) & Dijkstra (O(E log V) non-negative weights)',
      'Bellman-Ford O(VE) for negative edge weights & negative cycle detection',
      'Floyd-Warshall O(V^3) all-pairs shortest paths (k-outermost loop invariant)',
      "Minimum Spanning Tree: Kruskal's (sort edges + DSU) vs Prim's (min-heap)"
    ],
    learningObjectives: [
      'Implement lazy-deletion min-heap Dijkstra skipping stale popped pairs when d > dist[u].',
      'Choose correctly among BFS (unit weights), 0-1 BFS, Dijkstra (>=0 weights), Bellman-Ford (neg weights), Floyd-Warshall (V <= 400).'
    ],
    explanation: `Dijkstra pops the unsettled vertex with minimum tentative distance; because every remaining edge is non-negative, no future path through an unvisited node can ever improve it. Negative edge weights break that greedy finality! Bellman-Ford handles negatives cleanly via V-1 global edge relaxations and catches negative cycles on pass V. Kruskal sorts all edges ascending and greedily merges distinct components via Disjoint Set Union (Union-Find).`,
    stepByStepApproach: [
      'In Dijkstra, ALWAYS check `if (d != dist[u]) continue;` right after popping from priority_queue.',
      'In Floyd-Warshall, intermediate pivot `k` MUST be the outermost loop!'
    ],
    dryRunExample: { input: 'Edges: A-B(2), A-C(5), C-B(-10)', steps: ['Dijkstra settles B at 2 first, misses A->C->B = -5 because B already considered final'], output: 'Bellman-Ford finds -5 correctly' },
    pseudocode: `dist[src] = 0; pq.push({0, src})
while pq not empty:
  {d, u} = pq.pop()
  if d > dist[u]: continue
  for {v, w} in adj[u]:
    if dist[u] + w < dist[v]:
      dist[v] = dist[u] + w; pq.push({dist[v], v})`,
    cppCode: `vector<long long> dijkstra(int n, int src, const vector<vector<pair<int,int>>>& adj) {
    const long long INF = 1e18;
    vector<long long> dist(n, INF);
    priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
    dist[src] = 0; pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}`,
    complexity: { time: 'O((V + E) log V) Dijkstra / O(VE) Bellman-Ford / O(E log E) Kruskal', space: 'O(V + E)' },
    commonMistakes: ['Omitting `if (d > dist[u]) continue;` causing TLE on dense updates.', 'Putting k inside i,j in Floyd-Warshall.'],
    edgeCases: ['Unreachable node stays INF', 'Negative weight cycle causing Bellman-Ford infinite drop'],
    whenToUse: 'Weighted routing, network cost minimization, negative-arbitrage detection.',
    comparisonWithRelated: 'Dijkstra optimizes non-negative weights fastest; Bellman-Ford tolerates negative weights; Prim beats Kruskal on dense V^2 graphs.',
    conceptualChallenge: {
      prompt: 'Construct a 3-vertex weighted graph (without any negative cycles) on which standard Dijkstra returns a wrong shortest path distance.',
      expectedInsights: ['0->1 weight 2, 0->2 weight 5, 2->1 weight -10', 'Dijkstra pops 1 with dist=2 before exploring 2, then cannot undo locked state or breaks greedy choice'],
      explanation: '0->1(w=2), 0->2(w=5), 2->1(w=-10): standard closed-set Dijkstra permanently finalizes vertex 1 at cost 2, failing to update it via 0->2->1 = -5.'
    },
    references: [{ title: 'CP-Algorithms: Dijkstra & Bellman-Ford', url: 'https://cp-algorithms.com/graph/dijkstra_sparse.html' }]
  },
  {
    topicKey: 'dsa_graphs_dsu_bridges_scc',
    moduleNumber: 12,
    moduleName: 'Graphs',
    title: 'Disjoint Set Union (DSU), Bridges, Articulation Points & SCC (Tarjan/Kosaraju)',
    priorityTier: 'advanced',
    recommendedMinutes: 110,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_graphs_traversals_topo'],
    subtopics: [
      'DSU with Path Compression + Union by Size/Rank -> O(alpha(N)) amortized',
      'Tarjan Bridges & Articulation Points (tin[] vs low[] back-edge tracking)',
      "Strongly Connected Components (Kosaraju 2-pass vs Tarjan's single-pass)",
      'Advanced graph modeling (state-space BFS, 2-SAT via SCC)'
    ],
    learningObjectives: [
      'Implement DSU in 15 lines for dynamic connectivity, Kruskal MST, and redundant-connection checks.',
      'Explain tin[u] < low[v] bridge criterion and why parent edges are skipped in undirected low-link updates.'
    ],
    explanation: `Disjoint Set Union merges equivalence classes in practically constant O(alpha(N)) time using path compression and size balancing. In undirected DFS trees, an edge (u, v) is a critical Bridge iff subtree v cannot reach u or any ancestor above u via back-edges: low[v] > tin[u]. In directed graphs, Kosaraju/Tarjan partition vertices into maximal mutually-reachable Strongly Connected Components whose condensation forms a clean DAG.`,
    stepByStepApproach: [
      'In Bridges DFS, update low[u] = min(low[u], tin[to]) on non-parent back edges and low[u] = min(low[u], low[to]) after child recursion.',
      'Be careful of parallel edges between u and parent: skip parent BY EDGE ID or only first occurrence, not by node ID!'
    ],
    dryRunExample: { input: 'Edges (0,1),(1,2),(2,0),(1,3)', steps: ['Triangle 0-1-2 keeps low[1]=tin[0]=1', 'Subtree 3 has low[3]=4 > tin[1]=2 -> (1,3) is a bridge'], output: 'Bridge: (1, 3)' },
    pseudocode: `find(x): return parent[x] == x ? x : parent[x] = find(parent[x])
unite(a, b):
  a = find(a); b = find(b)
  if a == b: return false
  if sz[a] < sz[b]: swap(a, b)
  parent[b] = a; sz[a] += sz[b]; return true`,
    cppCode: `struct DSU {
    vector<int> p, sz;
    DSU(int n) : p(n), sz(n, 1) { iota(p.begin(), p.end(), 0); }
    int find(int x) { return p[x] == x ? x : p[x] = find(p[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (sz[a] < sz[b]) swap(a, b);
        p[b] = a; sz[a] += sz[b];
        return true;
    }
};`,
    complexity: { time: 'O(alpha(N)) per DSU op / O(V+E) Bridges & SCC', space: 'O(V)' },
    commonMistakes: ['Articulation point root edge case: root requires >= 2 DFS children, NOT low[v] >= tin[root].', 'Mixing up low[v] > tin[u] (bridge) with >= (articulation point).'],
    edgeCases: ['Multiple parallel edges disabling bridge status', 'Single-vertex SCCs'],
    whenToUse: 'Dynamic components, single-point network failure analysis, directed cycle condensation.',
    comparisonWithRelated: 'BFS recomputing components costs O(V+E) per edge addition; DSU updates incrementally in O(alpha(N)).',
    conceptualChallenge: {
      prompt: 'Why is `root` of a DFS tree checked separately for >= 2 DFS children instead of `low[child] >= tin[root]` when finding Articulation Points?',
      expectedInsights: ['tin[root] is the global minimum tin (often 0)', 'low[child] >= tin[root] is ALWAYS trivially true even on a simple cycle'],
      explanation: 'Since no node has tin < tin[root], low[child] >= tin[root] holds trivially for every child; a root is an articulation point iff removing it disconnects multiple independent DFS subtrees (>= 2 children).'
    },
    references: [{ title: 'CP-Algorithms: DSU & Finding Bridges', url: 'https://cp-algorithms.com/graph/bridge-searching.html' }]
  },

  // MODULE 13: Dynamic Programming (split progressively into 3 core/advanced topics)
  {
    topicKey: 'dsa_dp_1d_knapsack_lis',
    moduleNumber: 13,
    moduleName: 'Dynamic Programming',
    title: 'DP Foundations: Memoization, Tabulation, 1D DP, 0/1 & Unbounded Knapsack, Coin Change & LIS',
    priorityTier: 'core',
    recommendedMinutes: 130,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_recursion_backtracking', 'dsa_searching_sorting'],
    subtopics: [
      'Optimal substructure & overlapping subproblems -> Top-down Memoization vs Bottom-up Tabulation',
      'Rolling array 1D space optimization (iterate weight backwards for 0/1 vs forwards for unbounded!)',
      '0/1 Knapsack, Subset Sum & Partition Equal Subset',
      'Coin Change (Min coins vs Total Combinations)',
      'Longest Increasing Subsequence (O(N^2) DP vs O(N log N) Patience Sorting lower_bound)'
    ],
    learningObjectives: [
      'Never accidentally loop weight forward on 0/1 Knapsack (which turns 0/1 into unbounded reuse!).',
      'Distinguish coin-first vs amount-first nested loops in Coin Change II (combinations vs permutations).'
    ],
    explanation: `Dynamic Programming caches solutions to overlapping subproblems indexed by state. Every DP follows 4 rigorous steps: (1) State definition, (2) Transition recurrence, (3) Base case initialization, (4) Iteration/space-optimization order. Critical 1D loop invariant: in 0/1 Knapsack, updating dp[w] backward (W down to wt[i]) guarantees dp[w - wt[i]] comes strictly from row i-1; looping forward reuses item i multiple times (Unbounded Knapsack / Coin Change).`,
    stepByStepApproach: [
      'Formulate pure recursive state + memo table FIRST before compressing to 1D bottom-up loops.',
      'For LIS O(N log N), use lower_bound for strictly increasing and upper_bound for non-decreasing.'
    ],
    dryRunExample: { input: 'Coins [1,2], Amount 3 (combinations vs permutations)', steps: ['Coin outer loop -> {1+1+1, 1+2} = 2 combinations', 'Amount outer loop -> {1+1+1, 1+2, 2+1} = 3 permutations'], output: '2 combinations' },
    pseudocode: `dp = [0] * (W + 1)
for (wt, val) in items:
  for w from W down to wt: // backward for 0/1!
    dp[w] = max(dp[w], dp[w - wt] + val)`,
    cppCode: `int lengthOfLIS(const vector<int>& nums) {
    vector<int> tails;
    for (int x : nums) {
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    return (int)tails.size();
}`,
    complexity: { time: 'O(N * W) Knapsack / O(N log N) LIS', space: 'O(W) 1D opt / O(N) LIS' },
    commonMistakes: ['Forward weight loop in 0/1 Knapsack causing double-counting items.', 'Swapping outer/inner loop order in Coin Change II and counting order-dependent permutations.'],
    edgeCases: ['Amount = 0 -> 1 combination / 0 coins', 'Impossible amount returning -1 via INF guard'],
    whenToUse: 'Overlapping subproblems where greedy exchange fails.',
    comparisonWithRelated: 'Top-down memoization skips unreachable states automatically; bottom-up enables O(W) rolling-array memory reduction.',
    conceptualChallenge: {
      prompt: 'In Coin Change Combinations, explain why putting `for coin in coins` OUTSIDE `for amt in coin..target` avoids counting {1,2} and {2,1} separately, while swapping them counts permutations.',
      expectedInsights: ['Coin-outer processes coins in fixed monotonic order', 'No earlier coin can follow a later coin once added'],
      explanation: 'When each coin layer finishes before the next coin begins, every sequence is constrained to follow the fixed ordering of coins, so distinct orderings of the same multiset collapse into one.'
    },
    references: [{ title: 'CP-Algorithms: Knapsack & DP', url: 'https://usaco.guide/gold/knapsack' }]
  },
  {
    topicKey: 'dsa_dp_2d_lcs_edit_grid_partition',
    moduleNumber: 13,
    moduleName: 'Dynamic Programming',
    title: '2D DP, String DP (LCS, Edit Distance), Grid DP, Matrix Chain & Partition DP',
    priorityTier: 'core',
    recommendedMinutes: 120,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_dp_1d_knapsack_lis'],
    subtopics: [
      '2D DP transitions & rolling row compression',
      'Longest Common Subsequence (LCS) & path reconstruction',
      'Edit Distance (Insert / Delete / Replace)',
      'Grid DP (min path cost, obstacle grids, two-person cherry pickup 3D->2D)',
      'Interval / Partition DP (Matrix Chain Multiplication, Burst Balloons, Palindrome Partitioning)'
    ],
    learningObjectives: [
      'Formulate interval DP f(l, r) iterating strictly by increasing interval length `len = 2..n`.',
      'Reconstruct actual LCS strings backward from the DP table without extra O(N^2 * L) string copies.'
    ],
    explanation: `String/sequence 2D DP compares prefixes s[0..i-1] vs t[0..j-1] (always index 1-based DP of size (n+1)x(m+1) so row 0 / col 0 handle empty-prefix base cases cleanly!). Interval/Partition DP (Matrix Chain Multiplication, Burst Balloons) breaks range [i..j] across every split point k: compute smaller sub-intervals first by looping interval length L = 2..n.`,
    stepByStepApproach: ['Size 2D tables as (n+1) x (m+1).', 'For interval DP, write top-down f(l, r) first; in bottom-up loop length len from 2 to n so dp[l][k] and dp[k+1][r] are already valid.'],
    dryRunExample: { input: 'Edit Distance ("horse" -> "ros")', steps: ['h->r (replace), remove r, s, remove e = 3'], output: '3 ops' },
    pseudocode: `for i from 1..n:
  for j from 1..m:
    if a[i-1] == b[j-1]: dp[i][j] = dp[i-1][j-1]
    else: dp[i][j] = 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])`,
    cppCode: `int editDistance(const string& a, const string& b) {
    int n = a.size(), m = b.size();
    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
    for (int i = 0; i <= n; ++i) dp[i][0] = i;
    for (int j = 0; j <= m; ++j) dp[0][j] = j;
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= m; ++j)
            dp[i][j] = (a[i-1] == b[j-1]) ? dp[i-1][j-1] : 1 + min({dp[i-1][j], dp[i][j-1], dp[i-1][j-1]});
    return dp[n][m];
}`,
    complexity: { time: 'O(NM) 2D / O(N^3) Partition DP', space: 'O(NM) or O(min(N,M)) rolling' },
    commonMistakes: ['Leaving dp[0][j] = 0 in Edit Distance instead of j insertions.', 'Looping i forward in bottom-up Matrix Chain when k > i needs future rows first.'],
    edgeCases: ['One empty string', 'Matrix dimensions array size n+1 vs n matrices'],
    whenToUse: 'Pairwise string/grid alignment, interval parenthesization, optimal substructure over contiguous cuts.',
    comparisonWithRelated: 'Grid DP transitions from top/left O(NM); Interval DP combines arbitrary splits k in O(N^3).',
    conceptualChallenge: {
      prompt: 'In Burst Balloons, why does framing f(l, r) as the FIRST balloon burst fail while framing k as the LAST balloon burst works in O(N^3)?',
      expectedInsights: ['Bursting k first fuses left/right neighbors dynamically, breaking independent subproblems', 'Bursting k LAST keeps outer boundaries l and r fixed for both halves'],
      explanation: 'If k bursts first, left subarray boundaries depend on what remains across the gap; choosing k as the LAST remaining balloon keeps boundaries fixed so left (l, k-1) and right (k+1, r) stay strictly independent.'
    },
    references: [{ title: 'CP-Algorithms: Dynamic Programming Intro & LCS', url: 'https://usaco.guide/gold/intro-dp' }]
  },
  {
    topicKey: 'dsa_dp_trees_graphs_bitmask',
    moduleNumber: 13,
    moduleName: 'Dynamic Programming',
    title: 'DP on Trees, DP on DAGs/Graphs & Bitmask DP (TSP / Subset DP)',
    priorityTier: 'advanced',
    recommendedMinutes: 120,
    minLevel: 'Advanced',
    prerequisites: ['dsa_dp_2d_lcs_edit_grid_partition', 'dsa_trees_core', 'dsa_graphs_traversals_topo'],
    subtopics: [
      'DP on Trees (House Robber III, Tree Matching, Rerooting DP)',
      'DP on DAGs (Longest Path in DAG via Topological Sort)',
      'Bitmask DP for small N <= 20 (TSP, Hamiltonian Path, SOS intuition)'
    ],
    learningObjectives: [
      'Pass subtree parent-exclusion states cleanly up rooted trees (`dp[u][0/1]`).',
      'Represent visited sets up to N <= 20 in an integer bitmask `dp[mask][last]` in O(2^N * N^2).'
    ],
    explanation: `When constraints say N <= 18 or 20 and order matters (TSP / Hamiltonian visits), Bitmask DP compresses the visited set into a bitmask integer mask in [0..2^N - 1], defining dp[mask][u] = minimum cost having visited 'mask' and ending at node u. On Trees, dp[u][1] (include u) adds sum(dp[v][0]) over children while dp[u][0] picks sum(max(dp[v][0], dp[v][1])). On DAGs, evaluate nodes in topological order.`,
    stepByStepApproach: ['Bitmask DP loops mask from 1 to (1<<N)-1 ensuring all smaller sub-masks are already solved!', 'Check `if (!(mask & (1 << u))) continue;` carefully.'],
    dryRunExample: { input: '3-node complete graph TSP', steps: ['dp[001][0]=0 -> relax masks 011, 101 -> relax 111'], output: 'min Hamiltonian cycle' },
    pseudocode: `dp[1][0] = 0
for mask from 1 to (1<<n)-1:
  for u from 0 to n-1 if mask has u:
    for v from 0 to n-1 if !(mask has v):
      dp[mask | (1<<v)][v] = min(..., dp[mask][u] + cost[u][v])`,
    cppCode: `// Tree DP: Max Independent Set (Robber) in O(N)
pair<int,int> treeMis(int u, int p, const vector<vector<int>>& adj, const vector<int>& val) {
    int take = val[u], skip = 0;
    for (int v : adj[u]) if (v != p) {
        auto [cTake, cSkip] = treeMis(v, u, adj, val);
        take += cSkip;
        skip += max(cTake, cSkip);
    }
    return {take, skip};
}`,
    complexity: { time: 'O(N) Tree/DAG DP / O(2^N * N^2) Bitmask DP', space: 'O(N) / O(N * 2^N)' },
    commonMistakes: ['Applying DP directly on cyclic undirected graphs instead of shortest-path / topological DAG order.', 'Using bitmask DP when N = 25 -> 2^25 * 25 = TLE/MLE.'],
    edgeCases: ['Disconnected DAG components', 'Negative edge cycles forbidding naive longest-path DP'],
    whenToUse: 'Subset-order optimization N <= 20, tree subtree optimization, DAG path aggregation.',
    comparisonWithRelated: 'Bitmask DP improves brute-force O(N!) TSP down to O(N^2 * 2^N).',
    conceptualChallenge: {
      prompt: 'For N = 20 cities, why does Bitmask DP (N^2 * 2^N ≈ 4e8 -> ~1s) crush N! backtracking (20! ≈ 2.4e18)?',
      expectedInsights: ['Collapses permutation orderings of visited prefixes into final node + subset bitmask', 'Eliminates (N-2)! duplicate prefix routes'],
      explanation: 'Future remaining choices only depend on WHICH cities were visited (mask) and WHERE you currently stand (last city), not the internal order of earlier stops.'
    },
    references: [{ title: 'USACO Guide: Bitmask DP & Tree DP', url: 'https://usaco.guide/gold/dp-bitmasks' }]
  },

  // MODULE 14: Bit Manipulation
  {
    topicKey: 'dsa_bit_manipulation',
    moduleNumber: 14,
    moduleName: 'Bit Manipulation',
    title: 'Bitwise Operators, Masks, Set/Clear/Toggle, XOR Patterns & Popcount',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Bitwise AND, OR, XOR, NOT & Shift precedence traps',
      'Set (x | 1<<k), Clear (x & ~(1<<k)), Toggle (x ^ 1<<k), Test ((x>>k) & 1)',
      'Lowest set bit trick x & (-x), power-of-two x & (x-1) == 0',
      'XOR self-cancellation (Single Number I, II mod-3 bit sum, III splitting bit)',
      'Subset enumeration over bitmasks'
    ],
    learningObjectives: [
      'Use `1LL << k` in C++ whenever k >= 31 to prevent undefined 32-bit signed shift overflow.',
      'Solve Single Number I/III and fast popcount / Brian Kernighan bit-stripping in O(1) space.'
    ],
    explanation: 'Bit operations execute in single CPU cycles. XOR obeys commutativity, associativity, x ^ x = 0, and x ^ 0 = x. For Single Number III (two unique numbers among pairs), XORing everything yields a ^ b != 0; isolating any differing set bit diffBit = allXor & (-allXor) splits the array into two clean groups isolating a and b independently! Brian Kernighan loop `n &= (n - 1)` clears the lowest set bit per iteration, running proportional strictly to popcount(n).',
    stepByStepApproach: [
      'Wrap bitwise subexpressions in parentheses (`if ((x & 1) == 0)` — == binds TIGHTER than & in C++!).',
      'Always shift `1ULL` or `1LL` for bits >= 31.'
    ],
    dryRunExample: { input: 'nums = [2, 1, 2, 3, 4, 1]', steps: ['allXor = 3^4 = 7 (0b111); diffBit = 7 & -7 = 1', 'Group odd LSB -> {1,1,3} = 3; Group even LSB -> {2,2,4} = 4'], output: '[3, 4]' },
    pseudocode: `allXor = XOR(nums)
diffBit = allXor & (-allXor)
a = 0, b = 0
for x in nums:
  if x & diffBit: a ^= x
  else: b ^= x`,
    cppCode: `pair<int,int> singleNumberIII(const vector<int>& nums) {
    unsigned int xr = 0;
    for (int x : nums) xr ^= (unsigned int)x;
    unsigned int diff = xr & (~xr + 1U); // safe for INT_MIN
    int a = 0, b = 0;
    for (int x : nums) {
        if ((unsigned int)x & diff) a ^= x;
        else b ^= x;
    }
    return {a, b};
}`,
    complexity: { time: 'O(N) / O(popcount)', space: 'O(1)' },
    commonMistakes: ['Writing `if (x & 1 == 0)` without parens (`1 == 0` evaluates first!).', 'Taking `-INT_MIN` in signed 32-bit int -> Undefined Behavior; cast to `unsigned int` first.'],
    edgeCases: ['x = 0 for power-of-2 check (require x > 0 && (x & (x-1)) == 0)', 'Negative signed arithmetic shifts'],
    whenToUse: 'State compression, O(1) parity/masking, pair cancellation, fast subset masks.',
    comparisonWithRelated: 'Bitsets/masks shrink memory 32x-64x and turn O(N) set intersections into word-parallel operations.',
    conceptualChallenge: {
      prompt: 'Why does `xr = INT_MIN` crash UBSan on `xr & (-xr)` in signed 32-bit C++ if not cast to unsigned?',
      expectedInsights: ['Two complement -(-2^31) overflows +2^31-1 signed int max -> UB'],
      explanation: 'In 32-bit signed two’s complement, `INT_MIN = -2147483648` cannot be negated into positive signed int (`+2147483647` max); casting to `unsigned int` makes `(~xr + 1U)` well-defined modulo 2^32.'
    },
    references: [{ title: 'CP-Algorithms: Bit Manipulation', url: 'https://cp-algorithms.com/algebra/bit-manipulation.html' }]
  },

  // MODULE 15: Advanced Data Structures & Algorithms (6 Granular Topic Units)
  {
    topicKey: 'dsa_advanced_range_queries',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: 'Binary Indexed Tree (Fenwick Tree) & Dynamic Prefix Queries',
    priorityTier: 'specialized',
    recommendedMinutes: 75,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_arrays_prefix_two_pointers', 'dsa_bit_manipulation'],
    subtopics: [
      'Fenwick Tree 1-based LSB bucket responsibility (`i & -i`)',
      'Point updates & prefix sum queries in O(log N)',
      'Order-statistic binary lifting on Fenwick (`kth` order query in O(log N))',
      'Inversion count & coordinate compression with BIT'
    ],
    whyItExists: 'Static prefix sums break down to O(N) per update when mutations interleave with sum queries. A Fenwick Tree solves dynamic invertible range sums in ~12 lines with tighter constant factors and 4x less memory than a Segment Tree.',
    coreTerminology: ['Binary Indexed Tree (BIT)', 'Least Significant Bit (i & -i)', 'Coordinate Compression', 'Invertible Operator'],
    learningObjectives: [
      'Explain why `bit[i]` covers range `(i - (i & -i), i]` in 1-based indexing.',
      'Combine coordinate compression + Fenwick Tree to count inversions and dynamic frequencies over large values up to 10^9.'
    ],
    explanation: `A Fenwick Tree (Binary Indexed Tree) decomposes any prefix [1..idx] into at most log2(N) disjoint power-of-two aligned buckets using least-significant-bit hops. Adding delta at index i adds delta to i, i+(i&-i), ... while querying prefix(i) accumulates i, i-(i&-i), .... Unlike Segment Trees, Fenwick Trees require an invertible associative operation (+ or XOR) so range(l, r) computes pref(r) - pref(l - 1) in O(log N).`,
    stepByStepApproach: [
      'Always use 1-based indexing internally so `while (i > 0)` never spins at index 0.',
      'When asked to `assign(idx, newVal)` rather than `addDelta`, store `cur[idx]` alongside `bit[]` and apply `add(idx, newVal - cur[idx])`.'
    ],
    dryRunExample: { input: 'nums = [2, 1, 3, 4], query sum(0..2) after update(1, +5)', steps: ['Init bit[1..4]: bit[1]=2, bit[2]=3, bit[3]=3, bit[4]=10', 'add(idx=2, +5): bit[2]=8, bit[4]=15', 'pref(3)=bit[3]+bit[2]=3+8=11'], output: '11' },
    pseudocode: `add(idx, delta):
  i = idx + 1
  while i <= n: bit[i] += delta; i += i & -i
pref(idx):
  s = 0; i = idx + 1
  while i > 0: s += bit[i]; i -= i & -i
  return s`,
    cppCode: `#include <vector>
using namespace std;

struct Fenwick {
    int n;
    vector<long long> bit, cur;
    Fenwick(const vector<int>& a) : n((int)a.size()), bit(n + 1, 0), cur(n, 0) {
        for (int i = 0; i < n; ++i) setVal(i, a[i]);
    }
    void addDelta(int idx, long long delta) {
        for (int i = idx + 1; i <= n; i += i & -i) bit[i] += delta;
    }
    void setVal(int idx, long long val) {
        long long d = val - cur[idx];
        cur[idx] = val;
        addDelta(idx, d);
    }
    long long pref(int idx) const {
        long long s = 0;
        for (int i = idx + 1; i > 0; i -= i & -i) s += bit[i];
        return s;
    }
    long long rangeSum(int l, int r) const { return pref(r) - (l > 0 ? pref(l - 1) : 0); }
};`,
    complexity: { time: 'O(log N) per update and prefix/range query', space: 'O(N) auxiliary storage' },
    commonMistakes: ['Running BIT loops from 0-based `i = 0` (`0 += 0 & -0` loops infinitely!).', 'Using BIT for dynamic Range Minimum Query (`min` lacks an inverse for range(l, r) = pref(r) - pref(l-1)).'],
    edgeCases: ['l > r empty query returning 0', 'Negative coordinate compression indices', 'Sum exceeding 32-bit int -> use 64-bit long long'],
    whenToUse: 'Dynamic prefix/range sums, XOR range queries, online order statistics, inversion counting.',
    comparisonWithRelated: '4x less memory and faster cache constants than Segment Tree for invertible sums; loses non-invertible min/max support.',
    conceptualChallenge: {
      prompt: 'Why cannot a standard Fenwick Tree answer dynamic arbitrary Range Minimum Queries `[L, R]` with updates cleanly using `pref(R) - pref(L-1)`?',
      expectedInsights: ['min lacks an additive inverse operator', 'prefix min [1..R] cannot subtract out elements in [1..L-1]'],
      explanation: 'Addition has subtraction as an inverse (`pref(R) - pref(L-1)`). `min` has no inverse (`min(2, 9) = 2` erases 9 permanently), forcing two-sided interval trees like Segment Tree or Fenwick prefix-suffix extensions for special cases only.'
    },
    references: [{ title: 'CP-Algorithms: Fenwick Tree', url: 'https://cp-algorithms.com/data_structures/fenwick.html' }]
  },
  {
    topicKey: 'dsa_adv_trie_prefix_xor',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: 'Advanced Trie Structures & Bitwise XOR Maximum Trie',
    priorityTier: 'specialized',
    recommendedMinutes: 75,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_strings_kmp_z_trie', 'dsa_bit_manipulation'],
    subtopics: [
      'Prefix frequency & lexicographical autocomplete pruning (`prefixCount`, `endCount`)',
      'Word Search / multi-pattern grid backtracking with Trie node collapsing',
      'Bitwise 31-bit MSB->LSB Trie for Maximum XOR Pair & Maximum XOR With Element <= M',
      'Memory optimization trade-offs (fixed array[26]/[2] vs hash children vs compressed radix)'
    ],
    whyItExists: 'Hash sets cannot query "all keys sharing prefix P" or "element x maximizing x ^ q" faster than O(N). A prefix/bitwise Trie cuts XOR maximization and multi-word prefix scans from O(N^2) down to O(N * 32).',
    coreTerminology: ['MSB-to-LSB Bitwise Trie', 'Greedy Opposite-Bit Branching', 'Prefix Frequency Counter', 'Offline Sorted Bit Queries'],
    learningObjectives: [
      'Construct a 2-child bitwise Trie inserting 31-bit non-negative integers from bit 30 down to 0.',
      'Maximize `x ^ q` greedily by choosing child `1 - bit(q, b)` whenever present.'
    ],
    explanation: `Each bit position b (from highest weight 2^30 down to 2^0) dominates all lower bits combined because 2^b > sum_{k=0..b-1} 2^k. Therefore, maximizing x ^ q is strictly greedy at each level from MSB to LSB: insert numbers into a binary Trie and query by taking the opposite bit child if available. Adding a subtree minValue or offline query sorting extends this to bounded queries like Maximum XOR With an Element From Array.`,
    stepByStepApproach: [
      'Represent binary Trie as a flat `vector<array<int,2>> next` arena to avoid per-node heap new/delete overhead.',
      'Insert every integer top-down (bit = 30..0); during query, branch to `1 - b` when `next[node][1 - b] != -1` to add `(1 << b)` to the answer.'
    ],
    dryRunExample: { input: 'nums = [3 (011), 10 (1010), 5 (0101)], query best XOR pair with 25? Say query q=5 (0101)', steps: ['Bit 3=0 -> prefer 1 (10=1010 gives bit 3 diff = 8!)', 'Follow path 1010: 1010 ^ 0101 = 1111 = 15'], output: '15 (between 10 and 5)' },
    pseudocode: `insert(x):
  u = 0
  for b from 30 down to 0:
    bit = (x >> b) & 1
    if next[u][bit] == -1: next[u][bit] = newNode()
    u = next[u][bit]
maxXor(x):
  u = 0; best = 0
  for b from 30 down to 0:
    want = 1 - ((x >> b) & 1)
    if next[u][want] != -1: best |= (1 << b); u = next[u][want]
    else: u = next[u][1 - want]`,
    cppCode: `#include <vector>
#include <array>
using namespace std;

struct BinaryTrie {
    vector<array<int, 2>> nxt = {{-1, -1}};
    void insert(int x) {
        int u = 0;
        for (int b = 30; b >= 0; --b) {
            int bit = (x >> b) & 1;
            if (nxt[u][bit] == -1) {
                nxt[u][bit] = (int)nxt.size();
                nxt.push_back({-1, -1});
            }
            u = nxt[u][bit];
        }
    }
    int maxXor(int x) const {
        int u = 0, ans = 0;
        for (int b = 30; b >= 0; --b) {
            int want = ((x >> b) & 1) ^ 1;
            if (nxt[u][want] != -1) { ans |= (1 << b); u = nxt[u][want]; }
            else u = nxt[u][want ^ 1];
        }
        return ans;
    }
};`,
    complexity: { time: 'O(31 * N) build and O(31) per query', space: 'O(31 * N) arena nodes' },
    commonMistakes: ['Inserting LSB->MSB instead of MSB->LSB (greedily picking LSB 0 breaks higher-bit optimality!).', 'Allocating `new TrieNode()` 32*10^5 times triggering cache misses & heap TLE.'],
    edgeCases: ['Empty Trie query check', 'Duplicate entries & 0 values', 'All pairs identical -> return 0'],
    whenToUse: 'Maximum XOR pair, maximum XOR subarray via prefix XORs, prefix ranking & dictionary multi-pattern search.',
    comparisonWithRelated: 'HashMap cannot find max XOR in O(1) per element except by trying all 31 prefix bitmasks (O(32N) with higher hash overhead).',
    conceptualChallenge: {
      prompt: 'Why MUST a Maximum-XOR Bitwise Trie insert bits from MSB (`bit 30`) down to LSB (`bit 0`) rather than LSB up to MSB?',
      expectedInsights: ['2^b strictly exceeds sum_{k=0..b-1} 2^k', 'Higher differing bit outweighs every lower bit combined'],
      explanation: 'Matching an opposite bit at position b contributes 2^b, which is strictly greater than 2^b - 1 (the maximum sum of ALL lower bits b-1..0 combined). Hence greedy priority belongs exclusively at the MSB first.'
    },
    references: [{ title: 'GeeksforGeeks / CP Maximum XOR Using Trie', url: 'https://cp-algorithms.com/' }]
  },
  {
    topicKey: 'dsa_adv_segment_tree_lazy',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: 'Segment Tree & Lazy Propagation (Arbitrary Monoids & Range Updates)',
    priorityTier: 'specialized',
    recommendedMinutes: 110,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_advanced_range_queries', 'dsa_trees_core'],
    subtopics: [
      'Complete binary tree array sizing (`4 * N` bound) & recursive midpoint splitting',
      'Point updates & arbitrary associative monoids (`min`, `max`, `gcd`, sum, subarray max)',
      'Lazy Propagation tags & `push()` deferred propagation before child recursion',
      'Range add / range assign composition invariant'
    ],
    whyItExists: 'Handles non-invertible range queries (min, max, GCD, matrix product) and O(log N) range-wide updates (`add val to [l..r]`), which standard prefix sums and basic Fenwick Trees cannot do.',
    coreTerminology: ['Associative Monoid', '4*N Array Heap Layout', 'Lazy Tag Invariant', 'Push-Down Before Recursion'],
    learningObjectives: [
      'Implement build, pointUpdate, and rangeQuery cleanly over `[tl, tr]` intervals in 4*N memory.',
      'Explain why `push(node, tl, tr)` MUST push deferred lazy tags down to children BEFORE querying or updating split subtrees.'
    ],
    explanation: 'A Segment Tree partitions [0..N-1] recursively by half into a binary tree of ~2N nodes (indexed in 4*N array so child indices 2*u and 2*u+1 stay in bounds). Every internal node stores the merged associative summary of its left and right children. When updating whole ranges [l..r], Lazy Propagation stops at fully-covered segments, stores a deferred delta on `lazy[u]`, and pushes that delta one level down only when a future query or partial update visits its children.',
    stepByStepApproach: [
      'Allocate `tree(4 * n)` and `lazy(4 * n, 0)`.',
      'Whenever `[ql, qr]` partially overlaps `[tl, tr]`, call `push(node, tl, tr)` FIRST before descending to `left` and `right` children, then re-merge `tree[node] = merge(tree[2*node], tree[2*node+1])` on return.'
    ],
    dryRunExample: { input: 'a=[1,2,3,4], rangeAdd(0,3,+10), querySum(1,2)', steps: ['Root node[0..3] holds lazy=+10, tree=50 (no children pushed yet)', 'query(1,2) visits root -> push(+10) sends +10 to [0..1] (+20) and [2..3] (+20)', 'Recurse children returns updated 12 + 13 = 25'], output: '25' },
    pseudocode: `push(u, tl, tr):
  if lazy[u] != 0 and tl < tr:
    mid = (tl + tr) / 2
    apply(2*u, tl, mid, lazy[u])
    apply(2*u+1, mid+1, tr, lazy[u])
    lazy[u] = 0
update(u, tl, tr, l, r, val):
  if l <= tl and tr <= r: apply(u, tl, tr, val); return
  push(u, tl, tr)
  ... recurse overlapping halves and pull tree[u] = tree[2*u] + tree[2*u+1]`,
    cppCode: `#include <vector>
using namespace std;

struct LazySegTree {
    int n;
    vector<long long> tree, lazy;
    LazySegTree(const vector<int>& a) : n((int)a.size()), tree(4 * n, 0), lazy(4 * n, 0) {
        if (n > 0) build(1, 0, n - 1, a);
    }
    void build(int u, int tl, int tr, const vector<int>& a) {
        if (tl == tr) { tree[u] = a[tl]; return; }
        int m = (tl + tr) / 2;
        build(2 * u, tl, m, a); build(2 * u + 1, m + 1, tr, a);
        tree[u] = tree[2 * u] + tree[2 * u + 1];
    }
    void apply(int u, int tl, int tr, long long val) {
        tree[u] += val * (tr - tl + 1);
        lazy[u] += val;
    }
    void push(int u, int tl, int tr) {
        if (lazy[u] == 0 || tl == tr) return;
        int m = (tl + tr) / 2;
        apply(2 * u, tl, m, lazy[u]);
        apply(2 * u + 1, m + 1, tr, lazy[u]);
        lazy[u] = 0;
    }
    void rangeAdd(int u, int tl, int tr, int ql, int qr, long long val) {
        if (ql > tr || qr < tl) return;
        if (ql <= tl && tr <= qr) { apply(u, tl, tr, val); return; }
        push(u, tl, tr);
        int m = (tl + tr) / 2;
        rangeAdd(2 * u, tl, m, ql, qr, val);
        rangeAdd(2 * u + 1, m + 1, tr, ql, qr, val);
        tree[u] = tree[2 * u] + tree[2 * u + 1];
    }
    long long query(int u, int tl, int tr, int ql, int qr) {
        if (ql > tr || qr < tl) return 0;
        if (ql <= tl && tr <= qr) return tree[u];
        push(u, tl, tr);
        int m = (tl + tr) / 2;
        return query(2 * u, tl, m, ql, qr) + query(2 * u + 1, m + 1, tr, ql, qr);
    }
};`,
    complexity: { time: 'O(N) build, O(log N) range update and query', space: 'O(4 * N) worst-case index sizing' },
    commonMistakes: ['Sizing Segment Tree array to `2 * N` (non-power-of-2 N easily pushes last leaf beyond 3*N!).', 'Forgetting to call `push()` inside `query()`, returning stale un-propagated child sums/mins!'],
    edgeCases: ['Empty input array (n=0)', 'Out-of-order range [r < l]', 'Combined range-assign + range-add precedence order'],
    whenToUse: 'Range updates + range queries, dynamic Range Min/Max/GCD queries, max subarray sum over dynamic segments.',
    comparisonWithRelated: 'More flexible than Fenwick (supports arbitrary associative monoids and range assigns/adds) at higher memory 4*N.',
    conceptualChallenge: {
      prompt: 'Why can Segment Tree recursion require up to `4 * N` array indices even though an exact power-of-2 tree has only `2 * N - 1` nodes?',
      expectedInsights: ['Non-power-of-2 N pushes deepest rightmost leaves one extra depth', 'Next power of 2 <= 2N-1, so 2*(2N) = 4N upper bound'],
      explanation: 'When N = 2^k + 1, the padded complete binary tree capacity rounds up to 2^(k+1) ≈ 2*N leaves, requiring up to 2*(2N) = 4N total internal+leaf indices so `2*u+1` never overflows.'
    },
    references: [{ title: 'CP-Algorithms: Segment Tree & Lazy Propagation', url: 'https://cp-algorithms.com/data_structures/segment_tree.html' }]
  },
  {
    topicKey: 'dsa_adv_sparse_table_rmq',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: 'Sparse Table & Idempotent Range Minimum / Maximum Queries (O(1) Static RMQ)',
    priorityTier: 'specialized',
    recommendedMinutes: 65,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_arrays_prefix_two_pointers', 'dsa_bit_manipulation'],
    subtopics: [
      'Binary power-of-two table DP `st[k][i]` storing summary on `[i, i + 2^k - 1]`',
      'Idempotent property `min(min(A), min(B)) == min(A U B)` enabling O(1) overlapping queries',
      'Non-idempotent O(log N) decomposition for sum / product',
      'Euler tour + Sparse Table reduction for O(1) LCA queries'
    ],
    whyItExists: 'When an immutable static array receives up to 10^6 Range Minimum/Maximum or GCD queries under tight latency constraints, a Sparse Table answers every query in strict O(1) zero-recursion time.',
    coreTerminology: ['Idempotent Operator', 'Precomputed log2 Table', 'Overlapping Power-of-2 Windows', 'Immutable Static Array'],
    learningObjectives: [
      'Build `st[k][i] = min(st[k-1][i], st[k-1][i + (1 << (k-1))])` in O(N log N).',
      'Answer static RMQ `[L, R]` in 2 lookups using `k = floorLog2[R - L + 1]`.'
    ],
    explanation: 'Sparse Table precomputes answers for every interval whose length is a exact power of 2 starting at every index i. Any range [L, R] of length len is covered completely by two possibly-overlapping blocks of length 2^k (where 2^k <= len < 2^(k+1)): [L, L + 2^k - 1] and [R - 2^k + 1, R]. For idempotent operations (`min`, `max`, `gcd`, bitwise `AND`/`OR`), repeating middle elements never changes the result, giving O(1) query time!',
    stepByStepApproach: [
      'Precompute integer `lg[i] = lg[i / 2] + 1` up to N so queries never call floating-point `log2()`.',
      'Check `idempotency`: ONLY use the 2-block O(1) trick for `min`, `max`, `gcd`, `&`, `|`; use O(log N) binary power jumping for range `sum`.'
    ],
    dryRunExample: { input: 'a = [4, 2, 7, 1, 5, 3], query min[1..4] (len=4 -> k=2)', steps: ['Window 1: st[2][1] = min[1..4] = 1', 'Window 2: st[2][4 - 4 + 1 = 1] -> exact fit; for [1..3] (len=3, k=1): min(st[1][1], st[1][2]) = min(2, 1) = 1'], output: '1' },
    pseudocode: `st[0][i] = a[i]
for k from 1..LOG:
  for i from 0 while i + (1<<k) <= n:
    st[k][i] = min(st[k-1][i], st[k-1][i + (1<<(k-1))])
queryMin(L, R):
  k = lg[R - L + 1]
  return min(st[k][L], st[k][R - (1<<k) + 1])`,
    cppCode: `#include <vector>
#include <algorithm>
using namespace std;

struct SparseTableRMQ {
    int n, LOG;
    vector<int> lg;
    vector<vector<int>> st;
    SparseTableRMQ(const vector<int>& a) : n((int)a.size()), lg(n + 1, 0) {
        for (int i = 2; i <= n; ++i) lg[i] = lg[i / 2] + 1;
        LOG = lg[max(1, n)] + 1;
        st.assign(LOG, vector<int>(n));
        if (n > 0) st[0] = a;
        for (int k = 1; k < LOG; ++k)
            for (int i = 0; i + (1 << k) <= n; ++i)
                st[k][i] = min(st[k - 1][i], st[k - 1][i + (1 << (k - 1))]);
    }
    int queryMin(int L, int R) const {
        int k = lg[R - L + 1];
        return min(st[k][L], st[k][R - (1 << k) + 1]);
    }
};`,
    complexity: { time: 'O(N log N) build, O(1) RMQ query', space: 'O(N log N) sparse table' },
    commonMistakes: ['Applying O(1) overlapping formula to range SUM (adds middle overlap elements twice!).', 'Using `std::log2(len)` inside inner query loops causing floating rounding inaccuracy.'],
    edgeCases: ['Single-element range L == R', 'N = 1 boundary'],
    whenToUse: 'Read-only static arrays requiring ultra-fast O(1) min/max/GCD queries or O(1) LCA over Euler tour.',
    comparisonWithRelated: 'Faster queries than Segment Tree (O(1) vs O(log N)) on static arrays, but zero dynamic point updates (rebuild costs O(N log N)).',
    conceptualChallenge: {
      prompt: 'When can `min(st[k][L], st[k][R - (1<<k) + 1])` break if applied to `Range Sum` instead of `Range Minimum`, and how do you still query `sum` on a Sparse Table cleanly?',
      expectedInsights: ['Overlap elements counted twice in sum', 'Must decompose length into disjoint powers of 2 in O(log N)'],
      explanation: 'Sum is NOT idempotent (x + x != x), so overlapping segments double-count the intersection. For sum, step `L += (1<<k)` over set bits of `R - L + 1` in O(log N) disjoint blocks.'
    },
    references: [{ title: 'CP-Algorithms: Sparse Table', url: 'https://cp-algorithms.com/data_structures/sparse-table.html' }]
  },
  {
    topicKey: 'dsa_adv_sqrt_offline_queries',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: "Square Root Decomposition, Mo's Algorithm & Offline Query Optimization",
    priorityTier: 'optional_specialization',
    recommendedMinutes: 95,
    minLevel: 'Advanced',
    prerequisites: ['dsa_searching_sorting', 'dsa_hashing'],
    subtopics: [
      'Block Decomposition (`B = floor(sqrt(N))`) for dynamic point/block updates + queries',
      "Mo's Algorithm: Offline query sorting `(L / B, R)` with Hilbert/odd-even snake ordering",
      'Maintain incremental `add(idx)` / `remove(idx)` transitions in O((N + Q) sqrt(N))',
      'Offline sweep-line query sorting (Sort events + queries ascending by threshold/R)'
    ],
    whyItExists: 'Problems asking for mode frequency or distinct count in `[L, R]` lack simple associative Segment Tree merges. Batching read-only queries offline via Mo’s ordering or Sweep-Line answers all Q queries in O((N + Q) sqrt(N)) or O((N + Q) log N).',
    coreTerminology: ['Block Size B = sqrt(N)', "Mo's Two-Pointer Window", 'Offline Query Reordering', 'Sweep-Line Coordinate Event'],
    learningObjectives: [
      'Implement Square Root block buckets maintaining partial prefix/full-block summaries in O(sqrt(N)) per op.',
      "Analyze Mo's pointer complexity: why sorting by `(L / B, odd ? -R : R)` caps total L and R cursor moves at O((N + Q) sqrt(N))."
    ],
    explanation: `Square Root Decomposition balances work across B ≈ sqrt(N) chunks: touching at most sqrt(N) full middle blocks plus <= 2*sqrt(N) leftover boundary elements per query. When all Q queries are known upfront and no online mutations force immediate answers, Offline Query Optimization sorts queries together with array items (e.g. "count elements > K in [L, R]") OR sorts range queries by (L / B, R) in Mo's Algorithm so sliding pointers L and R expand/contract incrementally.`,
    stepByStepApproach: [
      'Choose fixed block constant `B = max(1, (int)sqrt(N))`.',
      "In Mo's comparator, alternate R sort direction on odd vs even blocks (`(bA & 1) ? b.r < a.r : a.r < b.r`) to cut R traversal nearly in half!"
    ],
    dryRunExample: { input: 'Distinct count in queries [0,2], [1,3] over [5,1,5,2]', steps: ['Sort queries by block; expand [0..2]: freq={5:2,1:1}->distinct=2', 'Shift L=0->1 drops 5 (freq 2->1, distinct=2), expand R=2->3 adds 2 (distinct=3)'], output: '2, 3' },
    pseudocode: `B = max(1, floor(sqrt(N)))
sort queries by (q.l / B, (q.l / B) is odd ? -q.r : q.r)
curL = 0; curR = -1
for q in queries:
  while curL > q.l: add(--curL)
  while curR < q.r: add(++curR)
  while curL < q.l: remove(curL++)
  while curR > q.r: remove(curR--)
  ans[q.id] = currentMetric`,
    cppCode: `#include <vector>
#include <algorithm>
#include <cmath>
using namespace std;

struct MoQuery { int l, r, idx; };

vector<int> distinctInRangesMo(const vector<int>& a, vector<MoQuery> queries) {
    int n = (int)a.size(), B = max(1, (int)sqrt(n));
    sort(queries.begin(), queries.end(), [B](const MoQuery& x, const MoQuery& y) {
        int bx = x.l / B, by = y.l / B;
        if (bx != by) return bx < by;
        return (bx & 1) ? (x.r > y.r) : (x.r < y.r);
    });
    int maxV = a.empty() ? 0 : *max_element(a.begin(), a.end());
    vector<int> freq(maxV + 1, 0), ans(queries.size(), 0);
    int distinct = 0, curL = 0, curR = -1;
    auto add = [&](int i) { if (freq[a[i]]++ == 0) distinct++; };
    auto rem = [&](int i) { if (--freq[a[i]] == 0) distinct--; };
    for (const auto& q : queries) {
        while (curL > q.l) add(--curL);
        while (curR < q.r) add(++curR);
        while (curL < q.l) rem(curL++);
        while (curR > q.r) rem(curR--);
        ans[q.idx] = distinct;
    }
    return ans;
}`,
    complexity: { time: 'O((N + Q) sqrt(N)) Mo / O(sqrt(N)) Sqrt-Decomp query', space: 'O(N + Q)' },
    commonMistakes: ['Applying Mo’s when queries MUST be answered strictly online (`lastAns XOR q` interactive dependency).', 'Calling `remove()` BEFORE expanding `[curL..curR]` first (can let `curR < curL` make frequencies negative!).'],
    edgeCases: ['Empty query list or single-element array', 'Value compression needed if `a[i]` reaches 10^9'],
    whenToUse: 'Non-mergable range distribution queries (mode, distinct frequencies, median offline), simple alternatives when Segment Tree merges get messy.',
    comparisonWithRelated: 'Offline Sweep-Line + Fenwick solves threshold counts in O((N+Q) log N) faster than Mo O((N+Q) sqrt N), whereas Mo shines when state changes only by +-1 step.',
    conceptualChallenge: {
      prompt: "In Mo's two-pointer expansion loop, why is it safer to ALWAYS call the two `add` loops (`--curL`, `++curR`) BEFORE calling the two `remove` loops (`curL++`, `curR--`)?",
      expectedInsights: ['Avoids empty inverted range curL > curR shrinking freq below zero', 'Safely covers disjoint jumps between queries'],
      explanation: 'When jumping between disjoint intervals like `[10, 12]` and `[1, 2]`, running `remove` first can move `curR` left past `curL` leaving stale negative/inconsistent states; expanding `add` first guarantees valid non-empty intervals before removing.'
    },
    references: [{ title: "CP-Algorithms: Sqrt Decomposition & Mo's Algorithm", url: 'https://cp-algorithms.com/data_structures/sqrt_decomposition.html' }]
  },
  {
    topicKey: 'dsa_adv_ordered_sets_dsu_apps',
    moduleNumber: 15,
    moduleName: 'Advanced Data Structures and Algorithms',
    title: 'Ordered Sets / Order-Statistic Trees & Advanced DSU Applications',
    priorityTier: 'specialized',
    recommendedMinutes: 85,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_bst_lca_binary_lifting', 'dsa_graphs_dsu_bridges_scc'],
    subtopics: [
      'Order-statistic queries: `find_by_order(k)` (k-th smallest) & `order_of_key(x)` (strict count < x)',
      'Policy-Based Data Structures (`tree<..., rb_tree_tag, tree_order_statistics_node_update>`) vs PBDS coordinate BIT',
      'Multiset simulation via `(value, uniqueId)` pairs',
      'Advanced DSU patterns: Small-to-Large set merging (O(N log N)), Bipartite Parity DSU & Rollback DSU'
    ],
    whyItExists: 'C++ std::set cannot compute an element’s rank (`order_of_key`) or k-th index faster than O(N) via `std::distance`. Order-statistic BSTs and advanced DSU merging/parity maintain dynamic ranks and dynamic graph properties in O(log N) amortized.',
    coreTerminology: ['Order-Statistic Balanced BST', 'Subtree Size Augmentation', 'Small-to-Large Merging', 'Bipartite Parity DSU'],
    learningObjectives: [
      'Simulate duplicate elements safely in `ordered_set` using `(val, uid)` keys or BIT with coordinate compression.',
      'Explain why Small-to-Large set merging swaps `if (a.size() < b.size()) swap(a, b)` to achieve O(N log N) total copies.'
    ],
    explanation: 'An Order-Statistic Balanced BST augments each Red-Black node with its subtree `size` so `k`-th element lookup and `order_of_key(x)` descend root-to-leaf in O(log N). Where GCC PBDS is unavailable (like Java/JS interviews), Coordinate Compression + Fenwick Tree provides identical `order_of_key` (`pref(rank(x)-1)`) and `find_by_order` (Fenwick binary lifting). Similarly, Small-to-Large merging always inserts the smaller `std::set` into the larger one so every element moves at most log2(N) times.',
    stepByStepApproach: [
      'Never call `std::distance(s.begin(), it)` on std::set inside a loop — it is O(N), turning O(N log N) into O(N^2)!',
      'For Small-to-Large on trees/DSU: `if (s[u].size() < s[v].size()) swap(s[u], s[v]);` swaps pointers in O(1), then copies the smaller elements in.'
    ],
    dryRunExample: { input: 'Dynamic distinct counts per subtree on tree edge merge u=[1,2,3], v=[4]', steps: ['u.size(3) > v.size(1) -> insert 4 into u (1 move vs 3 moves!)'], output: 'O(N log N) total moves across entire tree' },
    pseudocode: `// Small-to-Large Merge:
mergeSets(A, B):
  if A.size() < B.size(): swap(A, B) // O(1) reference swap!
  for x in B: A.insert(x)
// Every element doubles container size upon move => <= log2(N) moves`,
    cppCode: `#include <vector>
#include <unordered_set>
#include <utility>
using namespace std;

// O(N log N) DSU + Small-to-Large Subtree Color Counting
struct SmallToLargeDSU {
    vector<int> p;
    vector<unordered_set<int>> compSets;
    SmallToLargeDSU(const vector<int>& colors) : p(colors.size()), compSets(colors.size()) {
        for (int i = 0; i < (int)colors.size(); ++i) { p[i] = i; compSets[i].insert(colors[i]); }
    }
    int find(int x) { return p[x] == x ? x : p[x] = find(p[x]); }
    int uniteAndCountDistinct(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return (int)compSets[a].size();
        if (compSets[a].size() < compSets[b].size()) swap(a, b);
        for (int c : compSets[b]) compSets[a].insert(c);
        compSets[b].clear();
        p[b] = a;
        return (int)compSets[a].size();
    }
};`,
    complexity: { time: 'O(log N) order-statistic op / O(N log^2 N) or O(N log N) small-to-large total', space: 'O(N)' },
    commonMistakes: ['Calling `std::advance` / `std::distance` on `std::set` assuming O(1) random access (it is O(N)!).', 'Deleting elements from ordered_set with `greater<int>` comparator breaks `lower_bound` comparisons unless comparator matches.'],
    edgeCases: ['Duplicate values requiring tie-breaker index in set', 'DSU self-union `a == b`'],
    whenToUse: 'Sliding window k-th order stats, online inversion counting, dynamic distinct colors/counts on tree subtrees.',
    comparisonWithRelated: 'Coordinate-Compressed Fenwick Tree beats Red-Black PBDS in memory speed when universe values can be offline-compressed upfront.',
    conceptualChallenge: {
      prompt: 'Suppose tree node U holds 1,000 items and child V holds 1 item. If you forget `if (a.size() < b.size()) swap(a, b)` on a skewed chain tree, what does total time degrade to?',
      expectedInsights: ['Moving large set into single-node set repeats N*(N-1)/2 inserts', 'Degrades O(N log N) into O(N^2) TLE'],
      explanation: 'Without small-to-large swapping, merging chains copies 1, 2, ..., N-1 items repeatedly into the tiny new root, totaling O(N^2) inserts instead of doubling size each move (<= log2(N) moves/item).'
    },
    references: [{ title: 'USACO Guide: Small-to-Large Merging & Order Statistic Trees', url: 'https://usaco.guide/plat/merging' }]
  },

  // MODULE 16: Mathematics, Number Theory, Combinatorics & Bitmask Techniques (5 Granular Topic Units)
  {
    topicKey: 'dsa_math_number_theory_geometry',
    moduleNumber: 16,
    moduleName: 'Additional Interview-Oriented Topics',
    title: 'Prime Generation (Sieve of Eratosthenes), Prime Factorization (SPF) & Geometry Basics',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'O(sqrt(N)) trial-division primality check & prime factorization',
      'Sieve of Eratosthenes O(N log log N) marking multiples starting at `i * i`',
      'Smallest Prime Factor (SPF) sieve for O(log N) batch factorizations across Q queries',
      '2D Computational Geometry: Integer cross product orientation (CCW/Collinear) & segment intersection bounds'
    ],
    whyItExists: 'Factorizing 10^5 integers via naive O(sqrt(N)) loops costs ~3*10^7-10^8 steps; precomputing Smallest Prime Factor (SPF) turns every factorization query into ~log2(N) fast divisions.',
    coreTerminology: ['Composite Multiple Elimination', 'Smallest Prime Factor (SPF)', 'Cross Product Determinant', 'Floating-Point Precision Avoidance'],
    learningObjectives: [
      'Implement Sieve of Eratosthenes starting inner elimination at `1LL * i * i` safely without int overflow.',
      'Precompute `spf[x]` to factorize arbitrary values x <= 10^6 in O(log x) per query.'
    ],
    explanation: "Every composite number <= N has at least one prime factor <= sqrt(N). Marking multiples of prime i starting from i*i in O(N log log N) skips all composite numbers already covered by smaller primes. Recording `spf[j] = min(spf[j], i)` during the sieve turns repeated prime factorization queries from O(Q sqrt(N)) down to O(N log log N + Q log N). Similarly, in 2D geometry, exact integer cross products `(B-O) x (C-O)` preserve exact collinearity without float division errors.",
    stepByStepApproach: [
      'Guard `1LL * i * i < n` with 64-bit multiplication when `n` reaches `5 * 10^6` to prevent signed 32-bit overflow!',
      'To factorize with SPF: `while (x > 1) { int p = spf[x]; factor...; x /= p; }`.'
    ],
    dryRunExample: { input: 'Factorize x = 60 via SPF', steps: ['spf[60]=2 -> 60/2=30', 'spf[30]=2 -> 15', 'spf[15]=3 -> 5', 'spf[5]=5 -> 1'], output: '2^2 * 3^1 * 5^1' },
    pseudocode: `isPrime[0..n] = true; isPrime[0]=isPrime[1]=false
for i from 2 while i*i <= n:
  if isPrime[i]:
    for j from i*i to n step i: isPrime[j] = false`,
    cppCode: `#include <vector>
#include <numeric>
using namespace std;

vector<int> buildSpf(int maxN) {
    vector<int> spf(maxN + 1);
    iota(spf.begin(), spf.end(), 0);
    for (int i = 2; 1LL * i * i <= maxN; ++i) {
        if (spf[i] == i) {
            for (int j = i * i; j <= maxN; j += i)
                if (spf[j] == j) spf[j] = i;
        }
    }
    return spf;
}

vector<int> factorizeFast(int x, const vector<int>& spf) {
    vector<int> primes;
    while (x > 1) { primes.push_back(spf[x]); x /= spf[x]; }
    return primes;
}`,
    complexity: { time: 'O(N log log N) sieve / O(log x) factorization query', space: 'O(N) sieve or SPF array' },
    commonMistakes: ['`i * i <= n` overflowing 32-bit `int` when `i >= 46341`.', 'Re-running O(sqrt(N)) trial division inside a Q=10^5 query loop.'],
    edgeCases: ['n = 0, 1, 2 for countPrimes strictly less than n', 'N too large (> 10^8) requiring Segmented Sieve'],
    whenToUse: 'Divisor counting, batch prime checks, coprime frequency pairs, 2D collinearity/polygon orientation.',
    comparisonWithRelated: 'Segmented Sieve enumerates primes in `[L, R]` up to `R = 10^12` (when `R - L <= 10^6`) using only O(sqrt(R)) memory.',
    conceptualChallenge: {
      prompt: 'Why does Sieve start marking multiples of prime `i` at `i * i` rather than `2 * i`?',
      expectedInsights: ['Multiples k*i for 2 <= k < i have prime factor < i', 'Already crossed off during earlier sieve iterations'],
      explanation: 'Any composite `k * i` with `k < i` possesses a prime factor `<= k < i`, which already crossed `k * i` off cleanly when that smaller prime ran.'
    },
    references: [{ title: 'CP-Algorithms: Sieve of Eratosthenes', url: 'https://cp-algorithms.com/algebra/sieve-of-eratosthenes.html' }]
  },
  {
    topicKey: 'dsa_math_gcd_extended_euclid',
    moduleNumber: 16,
    moduleName: 'Additional Interview-Oriented Topics',
    title: 'GCD, Euclidean Algorithm, Extended Euclid & Linear Diophantine Equations',
    priorityTier: 'core',
    recommendedMinutes: 70,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_complexity_foundations'],
    subtopics: [
      'Euclidean GCD `gcd(a, b) = gcd(b, a % b)` & Lame worst-case Fibonacci log complexity bound',
      'Overflow-safe LCM `(a / gcd(a, b)) * b` invariant',
      'Extended Euclidean Algorithm returning `(g, x, y)` solving `a*x + b*y = gcd(a, b)`',
      'Linear Diophantine feasibility (`c % gcd(a, b) == 0`) & general solution shifting'
    ],
    whyItExists: 'Simplifies ratios, synchronizes periodic cycles (LCM), checks linear step reachability (Water Jug / Die Hard problem), and computes modular inverses even when the modulus M is NOT prime.',
    coreTerminology: ["Bezout's Identity", 'Overflow-Safe LCM Division', 'Back-Substitution (x1, y1)', 'Linear Diophantine Equation'],
    learningObjectives: [
      'Prove and implement `extGcd(a, b)` computing `(x, y)` such that `a*x + b*y = gcd(a, b)`.',
      'Explain why `lcm(a, b)` must divide by `gcd` BEFORE multiplying to avoid intermediate 64-bit overflow.'
    ],
    explanation: "Euclid's algorithm shrinks `(a, b)` in O(log min(a, b)) steps because two iterations drop values by more than half (worst case consecutive Fibonacci numbers). Extended Euclid unwinds the recursion using `a*x + b*y = b*x1 + (a - floor(a/b)*b)*y1` yielding `x = y1` and `y = x1 - (a/b)*y1`. By Bezout's identity, `a*x + b*y = c` has integer solutions iff `c % gcd(a, b) == 0`.",
    stepByStepApproach: [
      'In LCM, ALWAYS guard zero (`if (a == 0 || b == 0) return 0;`) and divide first: `(a / gcd(a, b)) * b`.',
      'To shift Extended Euclid solutions `(x0, y0)` into non-negative solutions for `a*x + b*y = c`, step by `+ b/g` on `x` and `- a/g` on `y`.'
    ],
    dryRunExample: { input: 'extGcd(30, 12)', steps: ['extGcd(12, 6)->(g=6, x1=0, y1=1)', 'Unwind: x=1, y=0 - (30/12)*1 = -2 -> 30*(1) + 12*(-2) = 6'], output: 'gcd=6, x=1, y=-2' },
    pseudocode: `extGcd(a, b):
  if b == 0: return (a, 1, 0)
  (g, x1, y1) = extGcd(b, a % b)
  return (g, y1, x1 - (a / b) * y1)`,
    cppCode: `#include <tuple>
#include <numeric>
using namespace std;

long long safeLcm(long long a, long long b) {
    if (a == 0 || b == 0) return 0;
    return (a / std::gcd(a, b)) * b;
}

// Returns {gcd, x, y} satisfying a*x + b*y = gcd
tuple<long long, long long, long long> extGcd(long long a, long long b) {
    if (b == 0) return {a, 1, 0};
    auto [g, x1, y1] = extGcd(b, a % b);
    return {g, y1, x1 - (a / b) * y1};
}`,
    complexity: { time: 'O(log min(a, b)) time', space: 'O(log min(a, b)) stack / O(1) iterative' },
    commonMistakes: ['Writing `(a * b) / gcd(a, b)` where `a * b` overflows `long long` even though LCM fits.', 'Forgetting `a == 0 && b == 0` guard causing division by zero in `a / gcd`.'],
    edgeCases: ['One or both arguments equal to 0', 'Negative inputs requiring `llabs` normalization'],
    whenToUse: 'Cycle alignment, coprime checks, solving `a*x + b*y = c` reachability, non-prime modular inverse.',
    comparisonWithRelated: 'Extended Euclid succeeds for mod inverse `a^-1 mod M` for ANY M as long as `gcd(a, M) == 1`, whereas Fermat requires M prime.',
    conceptualChallenge: {
      prompt: 'Can you measure exactly 4 liters using an 6-liter jug and a 10-liter jug? What about 5 liters? Explain using Bezout’s identity.',
      expectedInsights: ['gcd(6, 10) = 2', '4 is divisible by 2 -> Yes', '5 is not divisible by 2 -> Impossible'],
      explanation: 'Every reachable volume is a multiple of `gcd(6, 10) = 2`. Since 4 % 2 == 0, 4L is achievable (`2*10 - 3*6 + ...`); 5L is mathematically unreachable regardless of moves.'
    },
    references: [{ title: 'CP-Algorithms: Extended Euclidean Algorithm', url: 'https://cp-algorithms.com/algebra/extended-euclid-algorithm.html' }]
  },
  {
    topicKey: 'dsa_math_modular_arithmetic',
    moduleNumber: 16,
    moduleName: 'Additional Interview-Oriented Topics',
    title: 'Modular Arithmetic, Binary Modular Exponentiation & Modular Inverse',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_math_gcd_extended_euclid'],
    subtopics: [
      'Modular addition, subtraction negative-remainder fix `((a - b) % M + M) % M`, multiplication overflow guard',
      'Fast Binary Modular Exponentiation `(base^exp) mod M` in O(log exp)',
      "Fermat's Little Theorem `a^(P-2) mod P` when modulus P is prime & `gcd(a, P) == 1`",
      'General Extended Euclid Modular Inverse when M is composite (`gcd(a, M) == 1`)'
    ],
    whyItExists: 'Combinatorics, DP counts, and rolling hashes routinely exceed 64-bit integer limits, requiring arithmetic modulo P (typically 10^9+7 or 998244353) — especially division via modular inverse.',
    coreTerminology: ['Congruence Modulo M', 'Fermat Little Theorem', 'Multiplicative Inverse', 'Negative Remainder Normalization'],
    learningObjectives: [
      'Normalize C++ negative remainders cleanly via `((val % M) + M) % M`.',
      'Distinguish when `fastPow(a, P-2, P)` fails (composite P or `a % P == 0`) vs `extGcd(a, M)`.'
    ],
    explanation: "Addition, subtraction, and multiplication commute cleanly with modulo M, PROVIDED products stay inside 64-bit (cast `1LL * a * b % M`, or `__int128` if `M > 2^31`). Division DOES NOT commute: `(a / b) % M` fails unless multiplied by `b`'s modular inverse (`b * inv ≡ 1 (mod M)`). When M is prime (e.g. `10^9 + 7`), Fermat guarantees `inv(b) = b^(M-2) mod M` whenever `b % M != 0`. Otherwise use Extended Euclid `b*x + M*y = 1`.",
    stepByStepApproach: [
      'Keep EVERY intermediate product modulo M (`res = res * base % M`).',
      'Check `gcd(b, M) == 1` before asserting a modular inverse exists — `0` or multiples of prime M have NO inverse!'
    ],
    dryRunExample: { input: 'Compute (12 / 4) mod 7 via inv(4)', steps: ['4^(7-2) mod 7 = 4^5 mod 7 = 1024 mod 7 = 2 (check: 4*2 = 8 ≡ 1 mod 7)', '12 * 2 mod 7 = 24 mod 7 = 3'], output: '3' },
    pseudocode: `modPow(base, exp, M):
  res = 1; base %= M
  while exp > 0:
    if exp & 1: res = (res * base) % M
    base = (base * base) % M
    exp >>= 1
  return res
modInvPrime(a, P): return modPow(a, P - 2, P)`,
    cppCode: `#include <tuple>
using namespace std;

long long modPow(long long base, long long exp, long long mod = 1000000007LL) {
    long long res = 1;
    base = ((base % mod) + mod) % mod;
    while (exp > 0) {
        if (exp & 1LL) res = (__int128)res * base % mod;
        base = (__int128)base * base % mod;
        exp >>= 1LL;
    }
    return res;
}

long long modInvGeneral(long long a, long long m) {
    auto ext = [](auto&& self, long long x, long long y) -> tuple<long long,long long,long long> {
        if (y == 0) return {x, 1, 0};
        auto [g, x1, y1] = self(self, y, x % y);
        return {g, y1, x1 - (x / y) * y1};
    };
    auto [g, x, _] = ext(ext, ((a % m) + m) % m, m);
    if (g != 1) return -1;
    return ((x % m) + m) % m;
}`,
    complexity: { time: 'O(log exp) modPow / O(log M) modInv', space: 'O(1) iterative modPow' },
    commonMistakes: ['Subtracting `(a - b) % MOD` in C++ producing negative remainders (`-3 % 7 == -3`).', 'Calling `modPow(a, M - 2, M)` when M = 10^9 (composite!).'],
    edgeCases: ['exp = 0 returning 1 mod M', 'M = 1 returning 0', 'a divisible by M having no inverse'],
    whenToUse: 'DP combination counts mod 1e9+7, rolling polynomial hash removal, probability expectation fractions mod 998244353.',
    comparisonWithRelated: 'Precomputing `fact[0..N]` and `invFact[N]` via ONE `modPow` at `N` lets you invert ALL `N` factorials in O(N + log P) instead of O(N log P).',
    conceptualChallenge: {
      prompt: 'A student solves `(6 / 3) mod 10` using `6 * modPow(3, 10 - 2, 10) mod 10`. What wrong number do they get and why does Fermat fail here?',
      expectedInsights: ['M = 10 is composite, not prime', '3^8 = 6561 ≡ 1 (not always for non-prime Euler phi(10)=4)', 'Using M-2 fails systematically on composite M like M=9 or M=12'],
      explanation: 'Fermat Little Theorem (`a^(M-1) ≡ 1 mod M`) ONLY holds generally when M is prime (`phi(P) = P-1`). For composite M (e.g. M = 12, `phi(12)=4`), `a^(M-2)` uses the wrong exponent; Extended Euclid or `a^(phi(M)-1)` works when `gcd(a, M) == 1`.'
    },
    references: [{ title: 'CP-Algorithms: Modular Inverse', url: 'https://cp-algorithms.com/algebra/module-inverse.html' }]
  },
  {
    topicKey: 'dsa_math_combinatorics_probability',
    moduleNumber: 16,
    moduleName: 'Additional Interview-Oriented Topics',
    title: 'Combinatorics (Permutations, nCr, Inclusion-Exclusion) & Probability / Expectation',
    priorityTier: 'specialized',
    recommendedMinutes: 85,
    minLevel: 'Intermediate',
    prerequisites: ['dsa_math_modular_arithmetic'],
    subtopics: [
      'Permutations P(n, r), Combinations C(n, r) & Stars-and-Bars (`C(n + k - 1, k - 1)`)',
      'O(N) factorial + O(N) reverse `invFact` table precomputation mod P (O(1) per nCr query)',
      "Pascal's Triangle DP when modulus is non-prime or N <= 2000",
      'Principle of Inclusion-Exclusion (PIE) & Linear Probability / Expected Value E[X + Y] = E[X] + E[Y]'
    ],
    whyItExists: 'Counting grid paths, balanced partitions, arrangement subsets, derangements, and expected coin-flip/dice interview puzzles all rely on fast nCr tables, Stars-and-Bars, Inclusion-Exclusion, and Linearity of Expectation.',
    coreTerminology: ['Stars and Bars', 'Linearity of Expectation', 'Inclusion-Exclusion', 'Modular Inverse Factorial Table'],
    learningObjectives: [
      'Precompute `fact[]` and `invFact[]` in O(N + log P) so every subsequent `nCr(n, r)` query runs in O(1).',
      'Apply Linearity of Expectation `E[sum X_i] = sum E[X_i]` cleanly WITHOUT needing variables X_i to be independent!'
    ],
    explanation: "Factorial tables evaluate C(n, r) = fact[n] * invFact[r] % P * invFact[n - r] % P in O(1) per query after an O(N) pass: compute `invFact[N] = modPow(fact[N], P - 2, P)` ONCE, then sweep backwards `invFact[i - 1] = invFact[i] * i % P`. For counting identical balls into bins (`x1 + ... + xk = N`), Stars-and-Bars maps cleanly to C(N + k - 1, k - 1). For probability, Linearity of Expectation holds unconditionally even when indicator events overlap/correlate.",
    stepByStepApproach: [
      'Precompute backwards `invFact[i - 1] = invFact[i] * i % P` to avoid O(N log P) per-item modular exponentiation.',
      'In Stars-and-Bars with positive integers `xi >= 1`, subtract 1 from each bin first (`y1 + ... + yk = N - k`) -> `C(N - 1, k - 1)`.'
    ],
    dryRunExample: { input: 'C(5, 2) + Stars&Bars sum x1+x2+x3 = 4 (xi >= 0)', steps: ['C(5,2)=10', 'Stars&Bars with 4 stars, 2 bars: C(4+3-1, 3-1) = C(6, 2) = 15'], output: '10, 15' },
    pseudocode: `fact[0] = 1
for i from 1..MAXN: fact[i] = fact[i-1] * i % P
invFact[MAXN] = modPow(fact[MAXN], P - 2, P)
for i from MAXN down to 1: invFact[i - 1] = invFact[i] * i % P
nCr(n, r): return (r < 0 || r > n) ? 0 : fact[n] * invFact[r] % P * invFact[n - r] % P`,
    cppCode: `#include <vector>
using namespace std;

struct CombTable {
    static constexpr long long MOD = 1000000007LL;
    vector<long long> fact, invFact;
    long long mpow(long long a, long long e) const {
        long long r = 1; a %= MOD;
        while (e > 0) { if (e & 1) r = r * a % MOD; a = a * a % MOD; e >>= 1; }
        return r;
    }
    CombTable(int maxN) : fact(maxN + 1, 1), invFact(maxN + 1, 1) {
        for (int i = 1; i <= maxN; ++i) fact[i] = fact[i - 1] * i % MOD;
        invFact[maxN] = mpow(fact[maxN], MOD - 2);
        for (int i = maxN; i >= 1; --i) invFact[i - 1] = invFact[i] * i % MOD;
    }
    long long nCr(int n, int r) const {
        if (r < 0 || r > n) return 0;
        return fact[n] * invFact[r] % MOD * invFact[n - r] % MOD;
    }
};`,
    complexity: { time: 'O(N + log P) init, O(1) nCr query', space: 'O(N) factorial & inverse arrays' },
    commonMistakes: ['Forgetting `if (r < 0 || r > n) return 0;` boundary guard.', 'Assuming Linearity of Expectation requires independence (independence is ONLY needed for E[X*Y] = E[X]*E[Y], NEVER for sums E[X+Y]!).'],
    edgeCases: ['r = 0 or r = n returning 1', 'r > n returning 0', 'N > MAXN constraint check'],
    whenToUse: 'Path counts, multisets/Stars-and-Bars, Catalan brackets/BST counts, derangements, expected flips/trials.',
    comparisonWithRelated: "Pascal's triangle DP O(N^2) works without modular inverses when MOD is small or composite.",
    conceptualChallenge: {
      prompt: '100 shuffled guests put their hats back uniformly at random. What is the EXPECTED number of people who get their own hat back (explain without computing massive permutations)?',
      expectedInsights: ['Linearity of Expectation over dependent indicators', 'X_i = 1 with probability 1/100', 'Sum 100 * (1/100) = 1'],
      explanation: 'Let indicator X_i = 1 if person i gets their own hat (E[X_i] = 1/100). Even though X_1..X_100 are heavily dependent, Linearity of Expectation gives E[sum X_i] = sum E[X_i] = 100 * (1/100) = 1!'
    },
    references: [{ title: 'CP-Algorithms: Binomial Coefficients & Expectation', url: 'https://cp-algorithms.com/combinatorics/binomial-coefficients.html' }]
  },
  {
    topicKey: 'dsa_math_bitmask_subsets_tricks',
    moduleNumber: 16,
    moduleName: 'Additional Interview-Oriented Topics',
    title: 'Bitmask Subset Techniques, Submask Iteration O(3^N) & Combinatorial Bit Games',
    priorityTier: 'optional_specialization',
    recommendedMinutes: 70,
    minLevel: 'Advanced',
    prerequisites: ['dsa_bit_manipulation', 'dsa_dp_trees_graphs_bitmask'],
    subtopics: [
      'Submask enumeration `for (int sub = mask; sub > 0; sub = (sub - 1) & mask)` in exact O(3^N) time',
      'Counting subsets with bitwise constraints using Inclusion-Exclusion / Meet-in-the-Middle',
      'Nim-Sum XOR game invariant & Sprague-Grundy parity basis',
      'Word-parallel bitset DP (`std::bitset<N>`) achieving 64x constant speedup'
    ],
    whyItExists: 'When partitioning subsets of N <= 15 elements (`distribute jobs into compatible subsets`), iterating all pairs (mask, submask) naively takes O(4^N) (4^15 ≈ 1B = TLE!), whereas `sub = (sub - 1) & mask` visits ONLY true subsets in O(3^N) (~14M steps = <50ms!).',
    coreTerminology: ['Submask Enumeration O(3^N)', 'Three-State Element Choice Proof', 'Nim-Sum XOR Invariant', 'Word-Parallel Bitset'],
    learningObjectives: [
      'Prove why enumerating all submasks across all `0..2^N - 1` masks visits exactly `3^N` states instead of `4^N`.',
      'Compute Nim winning positions via `xorSum != 0` and apply `std::bitset` shifting for O(N * W / 64) subset sums.'
    ],
    explanation: 'In subset-partition DP (minimum number of rides/sessions for N <= 16 items), looping every submask of every mask naively checks 2^N * 2^N = 4^N pairs. The bit trick `sub = (sub - 1) & mask` jumps cleanly past excluded zeroes in 1 cycle! Across all masks, every bit position i in [0..N-1] has 3 possible states wrt `(mask, sub)`: (not in mask), (in mask only), or (in both mask & sub) — totaling exactly 3^N iterations!',
    stepByStepApproach: [
      'Always iterate submasks with `for (int sub = mask; sub > 0; sub = (sub - 1) & mask)` and process `sub = 0` separately outside if needed.',
      'Check constraint budgets: `N <= 16 -> 3^16 ≈ 4.3*10^7` (passes in C++); `N >= 18 -> consider Meet-in-the-Middle`.'
    ],
    dryRunExample: { input: 'mask = 0b101 (elements {0, 2})', steps: ['sub = 0b101', '((0b101-1) & 0b101) = 0b100', '((0b100-1) & 0b101) = 0b001', 'sub == 0 terminates'], output: 'Visited {5, 4, 1} cleanly in 3 steps!' },
    pseudocode: `for mask from 0 to (1 << n) - 1:
  for (sub = mask; sub > 0; sub = (sub - 1) & mask):
    rest = mask ^ sub
    dp[mask] = min(dp[mask], dp[rest] + cost[sub])`,
    cppCode: `#include <vector>
#include <algorithm>
using namespace std;

// Exact O(3^N) minimum cost subset partition over submasks
long long minPartitionSubmaskDP(int n, const vector<long long>& subCost) {
    const long long INF = 1e18;
    int full = 1 << n;
    vector<long long> dp(full, INF);
    dp[0] = 0;
    for (int mask = 1; mask < full; ++mask) {
        for (int sub = mask; sub > 0; sub = (sub - 1) & mask) {
            dp[mask] = min(dp[mask], dp[mask ^ sub] + subCost[sub]);
        }
    }
    return dp[full - 1];
}`,
    complexity: { time: 'O(3^N) total across all submask iterations', space: 'O(2^N) DP table' },
    commonMistakes: ['Writing `for (int sub = mask; sub >= 0; sub = (sub - 1) & mask)` (`(0 - 1) & mask == mask`, infinite loop!).', 'Applying `O(3^N)` when `N = 20` (`3^20 ≈ 3.48e9` -> TLE!).'],
    edgeCases: ['sub = 0 handled outside `while (sub > 0)` loop', 'N = 0 base state'],
    whenToUse: 'Optimal partitioning/grouping for N <= 16, SOS DP subsets, fast subset-sum via bitset, Nim-game XOR state.',
    comparisonWithRelated: 'Cuts `4^N` subset-checking loops down to `3^N`, turning N=15 from 10^9 ops (TLE) into 1.4*10^7 ops (<50ms).',
    conceptualChallenge: {
      prompt: 'Prove mathematically why running `for (int sub = mask; sub > 0; sub = (sub - 1) & mask)` inside `for (mask = 0; mask < (1<<n); ++mask)` executes $O(3^N)$ steps, and spot why `sub >= 0` creates an infinite loop.',
      expectedInsights: ['Each element has 3 states relative to (mask, sub)', 'Binomial sum C(n,k) * 2^k = (1 + 2)^n = 3^n', 'At sub=0, (-1) & mask equals mask forever'],
      explanation: 'For a mask of k bits there are 2^k submasks; sum_{k=0..n} C(n,k)*2^k = (1+2)^n = 3^n! Also when sub hits 0, `0 - 1` is all-ones `-1`, and `-1 & mask` resets straight back to `mask`, looping forever.'
    },
    references: [{ title: 'CP-Algorithms: Submask Enumeration O(3^N)', url: 'https://cp-algorithms.com/algebra/all-submasks.html' }]
  }
];

export const DSA_CURRICULUM_TOPICS = RAW_DSA_TOPICS.map(topic => ({
  ...topic,
  whyItExists: topic.whyItExists || topic.whenToUse,
  coreTerminology: topic.coreTerminology || (topic.subtopics || []).slice(0, 4).map(s => s.split('(')[0].trim()),
  learningHierarchyLabel: `Module ${topic.moduleNumber} · ${topic.moduleName}`
}));
