/**
 * Staged LeetCode problem catalog per DSA topic.
 * Stage A = Foundational, B = Pattern Recognition, C = Logic Building, D = Interview-Level
 * All slugs are real verified LeetCode problems.
 * URL format: https://leetcode.com/problems/{slug}/
 */
export const LEETCODE_PROBLEM_CATALOG = [
  /* ═══════ dsa_complexity_foundations ═══════ */
  {
    id: 'lc_complexity_a1', topicKey: 'dsa_complexity_foundations', stage: 'A',
    title: 'Big O Warm-Up: Running Sum of 1d Array',
    leetcodeSlug: 'running-sum-of-1d-array', leetcodeUrl: 'https://leetcode.com/problems/running-sum-of-1d-array/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'Builds prefix-sum intuition while analysing O(n) time and O(1) extra space.',
    skillDeveloped: 'Prefix sum construction, space complexity analysis',
    hints: ['Accumulate into a running total in a single pass.', 'You can overwrite the input array for O(1) extra space.'],
    starterTemplateCpp: '#include<bits/stdc++.h>\nusing namespace std;\nclass Solution {\npublic:\n    vector<int> runningSum(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def runningSum(self, nums: list[int]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1) extra'
  },
  {
    id: 'lc_complexity_b1', topicKey: 'dsa_complexity_foundations', stage: 'B',
    title: 'Fibonacci Number (iterative vs recursive complexity)',
    leetcodeSlug: 'fibonacci-number', leetcodeUrl: 'https://leetcode.com/problems/fibonacci-number/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Contrasts O(2^n) naive recursion vs O(n) iterative and O(log n) matrix-exponentiation.',
    skillDeveloped: 'Recurrence analysis, memoization, amortized complexity',
    hints: ['Can you do it in O(n) time and O(1) space?', 'Consider the golden-ratio closed form for O(1).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int fib(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def fib(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_complexity_c1', topicKey: 'dsa_complexity_foundations', stage: 'C',
    title: 'Find the Duplicate Number (pigeonhole / cycle)',
    leetcodeSlug: 'find-the-duplicate-number', leetcodeUrl: 'https://leetcode.com/problems/find-the-duplicate-number/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Forces O(n) time, O(1) space constraint — eliminates sorting/hash-set approaches to reach Floyd cycle detection.',
    skillDeveloped: 'Constraint-driven algorithm selection, O(1) space cycle detection',
    hints: ['Treat values as pointers — the array defines a linked-list graph.', 'Floyd cycle detection (tortoise and hare) runs in O(n) with O(1) space.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findDuplicate(vector<int>& nums) {\n        // Floyd cycle detection\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findDuplicate(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_complexity_d1', topicKey: 'dsa_complexity_foundations', stage: 'D',
    title: 'Pow(x, n) — Fast Exponentiation',
    leetcodeSlug: 'powx-n', leetcodeUrl: 'https://leetcode.com/problems/powx-n/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Classic O(log n) divide-and-conquer; interviewers test both iterative and recursive implementations.',
    skillDeveloped: 'Logarithmic divide-and-conquer, integer overflow edge cases',
    hints: ['Handle negative n: x^(-n) = 1/x^n.', 'Halve the problem each step: if n is odd, multiply once extra.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    double myPow(double x, int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def myPow(self, x: float, n: int) -> float:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(log n) stack'
  },

  /* ═══════ dsa_arrays_prefix_two_pointers ═══════ */
  {
    id: 'lc_arr_prefix_a1', topicKey: 'dsa_arrays_prefix_two_pointers', stage: 'A',
    title: 'Two Sum',
    leetcodeSlug: 'two-sum', leetcodeUrl: 'https://leetcode.com/problems/two-sum/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'The canonical O(n) hash-map problem; every interview track starts here.',
    skillDeveloped: 'Hash map complement lookup, single-pass O(n)',
    hints: ['For each element store its index; check if target - element was already seen.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        unordered_map<int,int> mp;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_arr_prefix_a2', topicKey: 'dsa_arrays_prefix_two_pointers', stage: 'A',
    title: 'Best Time to Buy and Sell Stock',
    leetcodeSlug: 'best-time-to-buy-and-sell-stock', leetcodeUrl: 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Single-pass min-price tracking introduces the idea of maintaining a running state.',
    skillDeveloped: 'O(n) single-pass, running minimum',
    hints: ['Track the minimum price seen so far; compute profit at each step.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxProfit(vector<int>& prices) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxProfit(self, prices: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_arr_prefix_b1', topicKey: 'dsa_arrays_prefix_two_pointers', stage: 'B',
    title: 'Subarray Sum Equals K',
    leetcodeSlug: 'subarray-sum-equals-k', leetcodeUrl: 'https://leetcode.com/problems/subarray-sum-equals-k/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Prefix sum + hash map combination pattern — appears very frequently in interviews.',
    skillDeveloped: 'Prefix sum difference trick, hash map frequency counting',
    hints: ['prefix[j]-prefix[i]=k means count of prefix[j]-k in the map.', 'Initialise map with {0:1} for subarrays starting at index 0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int subarraySum(vector<int>& nums, int k) {\n        unordered_map<int,int> prefixCount{{0,1}};\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def subarraySum(self, nums: list[int], k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_arr_prefix_c1', topicKey: 'dsa_arrays_prefix_two_pointers', stage: 'C',
    title: 'Container With Most Water',
    leetcodeSlug: 'container-with-most-water', leetcodeUrl: 'https://leetcode.com/problems/container-with-most-water/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Classic two-pointer shrink from both ends; proves why greedy pointer movement is correct.',
    skillDeveloped: 'Two-pointer opposite direction, greedy correctness argument',
    hints: ['Move the pointer with the shorter height inward.', 'Area = min(h[l],h[r])*(r-l).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxArea(vector<int>& height) {\n        int l=0,r=height.size()-1,ans=0;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxArea(self, height: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_arr_prefix_d1', topicKey: 'dsa_arrays_prefix_two_pointers', stage: 'D',
    title: 'Trapping Rain Water',
    leetcodeSlug: 'trapping-rain-water', leetcodeUrl: 'https://leetcode.com/problems/trapping-rain-water/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'The definitive two-pointer hard problem asked by FAANG — tests pointer reasoning under constraints.',
    skillDeveloped: 'Two-pointer with running max, O(1) space vs O(n) pre-computation trade-off',
    hints: ['Water at index i = min(maxLeft[i], maxRight[i]) - height[i].', 'Two-pointer: move the side with smaller max toward centre.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int trap(vector<int>& height) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def trap(self, height: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },

  /* ═══════ dsa_arrays_kadane_matrix_bsa ═══════ */
  {
    id: 'lc_kadane_a1', topicKey: 'dsa_arrays_kadane_matrix_bsa', stage: 'A',
    title: 'Maximum Subarray (Kadane)',
    leetcodeSlug: 'maximum-subarray', leetcodeUrl: 'https://leetcode.com/problems/maximum-subarray/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: "Kadane's algorithm is a must-know; asked by virtually every company.",
    skillDeveloped: "Kadane's dp recurrence, O(n) linear scan",
    hints: ['Reset the running sum to 0 when it goes negative.', 'maxSoFar = max(maxSoFar, current).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxSubArray(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxSubArray(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_kadane_b1', topicKey: 'dsa_arrays_kadane_matrix_bsa', stage: 'B',
    title: 'Binary Search',
    leetcodeSlug: 'binary-search', leetcodeUrl: 'https://leetcode.com/problems/binary-search/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'The canonical template for all binary search on answer problems.',
    skillDeveloped: 'Loop invariant reasoning, mid = lo+(hi-lo)/2 to avoid overflow',
    hints: ['Closed interval [lo,hi]: while lo<=hi; open interval [lo,hi): while lo<hi.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def search(self, nums: list[int], target: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_kadane_c1', topicKey: 'dsa_arrays_kadane_matrix_bsa', stage: 'C',
    title: 'Search in Rotated Sorted Array',
    leetcodeSlug: 'search-in-rotated-sorted-array', leetcodeUrl: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Tests modified binary search reasoning — a common interview curveball.',
    skillDeveloped: 'Modified binary search, identifying the sorted half',
    hints: ['Determine which half is sorted by comparing nums[mid] with nums[lo].', 'Check if target lies in the sorted half; recurse accordingly.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def search(self, nums: list[int], target: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_kadane_d1', topicKey: 'dsa_arrays_kadane_matrix_bsa', stage: 'D',
    title: 'Median of Two Sorted Arrays',
    leetcodeSlug: 'median-of-two-sorted-arrays', leetcodeUrl: 'https://leetcode.com/problems/median-of-two-sorted-arrays/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'The O(log(min(m,n))) partition approach is a top FAANG interview question.',
    skillDeveloped: 'Binary search on partition, equal-halves invariant',
    hints: ['Binary search on the shorter array for the partition point.', 'Ensure maxLeft <= minRight on both sides of the partition.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    double findMedianSortedArrays(vector<int>& nums1, vector<int>& nums2) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findMedianSortedArrays(self, nums1: list[int], nums2: list[int]) -> float:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log(min(m,n)))', spaceComplexity: 'O(1)'
  },

  /* ═══════ dsa_strings_core_rolling_hash ═══════ */
  {
    id: 'lc_str_core_a1', topicKey: 'dsa_strings_core_rolling_hash', stage: 'A',
    title: 'Valid Anagram',
    leetcodeSlug: 'valid-anagram', leetcodeUrl: 'https://leetcode.com/problems/valid-anagram/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'Frequency-array approach is the foundation for group-anagram and rolling-hash patterns.',
    skillDeveloped: 'Character frequency counting, O(n) string comparison',
    hints: ['Count character frequencies in both strings and compare.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool isAnagram(string s, string t) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def isAnagram(self, s: str, t: str) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1) (26-char array)'
  },
  {
    id: 'lc_str_core_b1', topicKey: 'dsa_strings_core_rolling_hash', stage: 'B',
    title: 'Longest Substring Without Repeating Characters',
    leetcodeSlug: 'longest-substring-without-repeating-characters', leetcodeUrl: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'The sliding window + hash set pattern underlies dozens of substring problems.',
    skillDeveloped: 'Sliding window expand/shrink, hash set membership',
    hints: ['Expand right pointer; shrink left when a duplicate is found.', 'Store the last-seen index to jump left pointer directly.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(min(n, alphabet))'
  },
  {
    id: 'lc_str_core_c1', topicKey: 'dsa_strings_core_rolling_hash', stage: 'C',
    title: 'Find All Anagrams in a String',
    leetcodeSlug: 'find-all-anagrams-in-a-string', leetcodeUrl: 'https://leetcode.com/problems/find-all-anagrams-in-a-string/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Fixed-size sliding window with frequency diff — the rolling-hash logic in disguise.',
    skillDeveloped: 'Fixed-window sliding, O(1) window update with difference counters',
    hints: ['Maintain a "matches" counter tracking how many chars satisfy the frequency condition.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> findAnagrams(string s, string p) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findAnagrams(self, s: str, p: str) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_str_core_d1', topicKey: 'dsa_strings_core_rolling_hash', stage: 'D',
    title: 'Minimum Window Substring',
    leetcodeSlug: 'minimum-window-substring', leetcodeUrl: 'https://leetcode.com/problems/minimum-window-substring/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'The hardest sliding-window string problem — a staple of senior FAANG interviews.',
    skillDeveloped: 'Variable-window expand/shrink, "formed" counter pattern',
    hints: ['Expand right until the window is valid; shrink left to minimise.', 'Track "formed" count — chars satisfying required frequency.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    string minWindow(string s, string t) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def minWindow(self, s: str, t: str) -> str:\n        # TODO\n        pass\n',
    timeComplexity: 'O(|s|+|t|)', spaceComplexity: 'O(|s|+|t|)'
  },

  /* ═══════ dsa_linked_lists ═══════ */
  {
    id: 'lc_ll_a1', topicKey: 'dsa_linked_lists', stage: 'A',
    title: 'Reverse Linked List',
    leetcodeSlug: 'reverse-linked-list', leetcodeUrl: 'https://leetcode.com/problems/reverse-linked-list/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Pointer reversal is the atomic building block for all linked-list manipulations.',
    skillDeveloped: 'Three-pointer reversal, recursive reversal',
    hints: ['Use prev, curr, next pointers iteratively.'],
    starterTemplateCpp: 'struct ListNode{int val;ListNode*next;};\nclass Solution {\npublic:\n    ListNode* reverseList(ListNode* head) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def reverseList(self, head):\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_ll_b1', topicKey: 'dsa_linked_lists', stage: 'B',
    title: 'Linked List Cycle',
    leetcodeSlug: 'linked-list-cycle', leetcodeUrl: 'https://leetcode.com/problems/linked-list-cycle/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: "Floyd's cycle detection is the classic two-pointer linked-list technique.",
    skillDeveloped: 'Fast/slow pointer, cycle detection O(1) space',
    hints: ['Fast pointer moves 2 steps, slow 1 step; they meet iff a cycle exists.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool hasCycle(ListNode *head) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def hasCycle(self, head) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_ll_c1', topicKey: 'dsa_linked_lists', stage: 'C',
    title: 'Merge Two Sorted Lists',
    leetcodeSlug: 'merge-two-sorted-lists', leetcodeUrl: 'https://leetcode.com/problems/merge-two-sorted-lists/',
    difficulty: 'Easy', estimatedMinutes: 20,
    whyThisTopic: 'Sentinel-node merge — foundational for merge sort on linked lists.',
    skillDeveloped: 'Dummy/sentinel head, in-place pointer manipulation',
    hints: ['Use a dummy head node to simplify edge cases.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    ListNode* mergeTwoLists(ListNode* l1, ListNode* l2) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def mergeTwoLists(self, l1, l2):\n        # TODO\n        pass\n',
    timeComplexity: 'O(m+n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_ll_d1', topicKey: 'dsa_linked_lists', stage: 'D',
    title: 'LRU Cache',
    leetcodeSlug: 'lru-cache', leetcodeUrl: 'https://leetcode.com/problems/lru-cache/',
    difficulty: 'Medium', estimatedMinutes: 45,
    whyThisTopic: 'Doubly linked list + hash map design — the canonical O(1) cache design question.',
    skillDeveloped: 'Doubly linked list pointer management, hash map + DLL combination',
    hints: ['Maintain a doubly linked list of keys ordered by use; head = most recent, tail = LRU.', 'Hash map stores key -> node pointer for O(1) access.'],
    starterTemplateCpp: 'class LRUCache {\npublic:\n    LRUCache(int capacity) {\n        // TODO\n    }\n    int get(int key) {}\n    void put(int key, int value) {}\n};\n',
    starterTemplatePython: 'class LRUCache:\n    def __init__(self, capacity: int):\n        # TODO\n        pass\n    def get(self, key: int) -> int:\n        pass\n    def put(self, key: int, value: int) -> None:\n        pass\n',
    timeComplexity: 'O(1) get/put', spaceComplexity: 'O(capacity)'
  },

  /* ═══════ dsa_stacks_queues_monotonic ═══════ */
  {
    id: 'lc_stack_a1', topicKey: 'dsa_stacks_queues_monotonic', stage: 'A',
    title: 'Valid Parentheses',
    leetcodeSlug: 'valid-parentheses', leetcodeUrl: 'https://leetcode.com/problems/valid-parentheses/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'The simplest stack application — matches open brackets with their closers.',
    skillDeveloped: 'Stack push/pop, bracket matching',
    hints: ['Push open brackets; pop and verify on closing brackets.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool isValid(string s) {\n        stack<char> st;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def isValid(self, s: str) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_stack_b1', topicKey: 'dsa_stacks_queues_monotonic', stage: 'B',
    title: 'Daily Temperatures',
    leetcodeSlug: 'daily-temperatures', leetcodeUrl: 'https://leetcode.com/problems/daily-temperatures/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'The Next Greater Element monotonic stack pattern — extremely common in interviews.',
    skillDeveloped: 'Monotonic decreasing stack, index-distance computation',
    hints: ['Maintain a stack of indices in decreasing temperature order.', 'Pop when a warmer temperature is found; record the difference.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> dailyTemperatures(vector<int>& temperatures) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def dailyTemperatures(self, temperatures: list[int]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_stack_c1', topicKey: 'dsa_stacks_queues_monotonic', stage: 'C',
    title: 'Largest Rectangle in Histogram',
    leetcodeSlug: 'largest-rectangle-in-histogram', leetcodeUrl: 'https://leetcode.com/problems/largest-rectangle-in-histogram/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Monotonic increasing stack to find left/right boundaries — a classic hard problem.',
    skillDeveloped: 'Monotonic stack boundary computation, sentinel values',
    hints: ['Use an increasing stack storing indices; pop when height decreases.', 'Width = current index - stack top - 1.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int largestRectangleArea(vector<int>& heights) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def largestRectangleArea(self, heights: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_stack_d1', topicKey: 'dsa_stacks_queues_monotonic', stage: 'D',
    title: 'Sliding Window Maximum',
    leetcodeSlug: 'sliding-window-maximum', leetcodeUrl: 'https://leetcode.com/problems/sliding-window-maximum/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Monotonic deque to maintain window max in O(1) amortised — top-tier interview topic.',
    skillDeveloped: 'Monotonic deque, amortised O(n) window maximum',
    hints: ['Maintain a decreasing deque of indices.', 'Remove front if outside window; remove back while smaller than current element.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> maxSlidingWindow(vector<int>& nums, int k) {\n        deque<int> dq;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxSlidingWindow(self, nums: list[int], k: int) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(k)'
  },

  /* ═══════ dsa_trees_core ═══════ */
  {
    id: 'lc_tree_a1', topicKey: 'dsa_trees_core', stage: 'A',
    title: 'Maximum Depth of Binary Tree',
    leetcodeSlug: 'maximum-depth-of-binary-tree', leetcodeUrl: 'https://leetcode.com/problems/maximum-depth-of-binary-tree/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'The simplest DFS recursion on a tree — the entry point for all tree problems.',
    skillDeveloped: 'Post-order DFS recursion, base case handling',
    hints: ['Return 1 + max(leftDepth, rightDepth); base case: null node returns 0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxDepth(TreeNode* root) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxDepth(self, root) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(h)'
  },
  {
    id: 'lc_tree_b1', topicKey: 'dsa_trees_core', stage: 'B',
    title: 'Binary Tree Level Order Traversal',
    leetcodeSlug: 'binary-tree-level-order-traversal', leetcodeUrl: 'https://leetcode.com/problems/binary-tree-level-order-traversal/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'BFS on trees using a queue — required for level-by-level processing problems.',
    skillDeveloped: 'BFS queue, level separation, 2D output construction',
    hints: ['Process level by level; record queue size before expanding each level.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> levelOrder(TreeNode* root) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def levelOrder(self, root) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_tree_c1', topicKey: 'dsa_trees_core', stage: 'C',
    title: 'Binary Tree Maximum Path Sum',
    leetcodeSlug: 'binary-tree-maximum-path-sum', leetcodeUrl: 'https://leetcode.com/problems/binary-tree-maximum-path-sum/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Post-order DFS with global maximum — the hardest fundamental tree problem.',
    skillDeveloped: 'Post-order gain calculation, global answer update during recursion',
    hints: ['gain(node) returns max path going THROUGH node upward (one branch only).', 'At each node: update global max with left+right+node.val.'],
    starterTemplateCpp: 'class Solution {\n    int ans = INT_MIN;\n    int gain(TreeNode* node) {\n        // TODO\n    }\npublic:\n    int maxPathSum(TreeNode* root) {\n        gain(root);\n        return ans;\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxPathSum(self, root) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(h)'
  },
  {
    id: 'lc_tree_d1', topicKey: 'dsa_trees_core', stage: 'D',
    title: 'Serialize and Deserialize Binary Tree',
    leetcodeSlug: 'serialize-and-deserialize-binary-tree', leetcodeUrl: 'https://leetcode.com/problems/serialize-and-deserialize-binary-tree/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'Full tree encode/decode via BFS — a design question asked by FAANG.',
    skillDeveloped: 'BFS serialisation, string parsing, null-marker handling',
    hints: ['Use BFS; encode null children as "null".', 'Deserialise by building level-by-level using a queue of nodes to assign children.'],
    starterTemplateCpp: 'class Codec {\npublic:\n    string serialize(TreeNode* root) {\n        // TODO\n    }\n    TreeNode* deserialize(string data) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Codec:\n    def serialize(self, root) -> str:\n        # TODO\n        pass\n    def deserialize(self, data: str):\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_heaps ═══════ */
  {
    id: 'lc_heap_a1', topicKey: 'dsa_heaps', stage: 'A',
    title: 'Kth Largest Element in an Array',
    leetcodeSlug: 'kth-largest-element-in-an-array', leetcodeUrl: 'https://leetcode.com/problems/kth-largest-element-in-an-array/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'The first min-heap application — maintain a size-k heap to find kth largest in O(n log k).',
    skillDeveloped: 'Min-heap of size k, heapify vs sort trade-off',
    hints: ['Maintain a min-heap of size k; root = kth largest.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findKthLargest(vector<int>& nums, int k) {\n        priority_queue<int,vector<int>,greater<int>> pq;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'import heapq\nclass Solution:\n    def findKthLargest(self, nums: list[int], k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log k)', spaceComplexity: 'O(k)'
  },
  {
    id: 'lc_heap_b1', topicKey: 'dsa_heaps', stage: 'B',
    title: 'Task Scheduler',
    leetcodeSlug: 'task-scheduler', leetcodeUrl: 'https://leetcode.com/problems/task-scheduler/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Greedy + max-heap CPU scheduling — bridges heap theory with real OS scheduling.',
    skillDeveloped: 'Max-heap greedy, idle-time calculation, cooling period logic',
    hints: ['Always execute the most frequent task next to minimise idle time.', 'Formula: (maxFreq - 1) * (n + 1) + count(maxFreq tasks).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int leastInterval(vector<char>& tasks, int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def leastInterval(self, tasks: list[str], n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_heap_c1', topicKey: 'dsa_heaps', stage: 'C',
    title: 'Merge k Sorted Lists',
    leetcodeSlug: 'merge-k-sorted-lists', leetcodeUrl: 'https://leetcode.com/problems/merge-k-sorted-lists/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Min-heap over k front pointers — classic heap usage asked in senior interviews.',
    skillDeveloped: 'Priority queue with custom comparator, pointer advance in heap',
    hints: ['Push all k head nodes; pop min, append to result, push popped node next.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    ListNode* mergeKLists(vector<ListNode*>& lists) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'import heapq\nclass Solution:\n    def mergeKLists(self, lists) -> any:\n        # TODO\n        pass\n',
    timeComplexity: 'O(N log k)', spaceComplexity: 'O(k)'
  },
  {
    id: 'lc_heap_d1', topicKey: 'dsa_heaps', stage: 'D',
    title: 'Find Median from Data Stream',
    leetcodeSlug: 'find-median-from-data-stream', leetcodeUrl: 'https://leetcode.com/problems/find-median-from-data-stream/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Two-heap design (max + min) for streaming median — a canonical design problem.',
    skillDeveloped: 'Dual-heap balancing, O(log n) insert, O(1) median',
    hints: ['Lower half in max-heap, upper half in min-heap; keep sizes equal ±1.'],
    starterTemplateCpp: 'class MedianFinder {\n    priority_queue<int> lo;\n    priority_queue<int,vector<int>,greater<int>> hi;\npublic:\n    void addNum(int num) {}\n    double findMedian() {}\n};\n',
    starterTemplatePython: 'import heapq\nclass MedianFinder:\n    def __init__(self):\n        pass\n    def addNum(self, num: int) -> None:\n        pass\n    def findMedian(self) -> float:\n        pass\n',
    timeComplexity: 'O(log n) add, O(1) median', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_graphs_traversals_topo ═══════ */
  {
    id: 'lc_graph_topo_a1', topicKey: 'dsa_graphs_traversals_topo', stage: 'A',
    title: 'Number of Islands',
    leetcodeSlug: 'number-of-islands', leetcodeUrl: 'https://leetcode.com/problems/number-of-islands/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Grid BFS/DFS flood-fill — the entry point for all graph traversal problems.',
    skillDeveloped: '4-directional BFS/DFS, visited marking, connected components',
    hints: ['BFS/DFS from each unvisited land cell; mark visited by setting to "0".'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int numIslands(vector<vector<char>>& grid) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def numIslands(self, grid: list[list[str]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n)', spaceComplexity: 'O(m*n)'
  },
  {
    id: 'lc_graph_topo_b1', topicKey: 'dsa_graphs_traversals_topo', stage: 'B',
    title: 'Course Schedule (Topological Sort)',
    leetcodeSlug: 'course-schedule', leetcodeUrl: 'https://leetcode.com/problems/course-schedule/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: "Kahn's BFS topo sort for cycle detection in directed graph — a very common interview problem.",
    skillDeveloped: 'In-degree array, BFS topo sort, cycle detection',
    hints: ['Build adjacency list and in-degree array.', 'BFS from all 0-in-degree nodes; course is completable iff all nodes are processed.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: list[list[int]]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(V+E)', spaceComplexity: 'O(V+E)'
  },
  {
    id: 'lc_graph_topo_c1', topicKey: 'dsa_graphs_traversals_topo', stage: 'C',
    title: 'Word Ladder',
    leetcodeSlug: 'word-ladder', leetcodeUrl: 'https://leetcode.com/problems/word-ladder/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'BFS shortest path on implicit graph — tests ability to model non-obvious graph structures.',
    skillDeveloped: 'Implicit graph BFS, state-space modelling, wildcard neighbour generation',
    hints: ['Replace each letter with * to generate intermediate words as graph keys.', 'BFS gives the shortest transformation path.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int ladderLength(string beginWord, string endWord, vector<string>& wordList) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def ladderLength(self, beginWord: str, endWord: str, wordList: list[str]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(M²*N)', spaceComplexity: 'O(M²*N)'
  },
  {
    id: 'lc_graph_topo_d1', topicKey: 'dsa_graphs_traversals_topo', stage: 'D',
    title: 'Alien Dictionary',
    leetcodeSlug: 'alien-dictionary', leetcodeUrl: 'https://leetcode.com/problems/alien-dictionary/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'Builds a DAG from ordering constraints then runs topo sort — a top FAANG design+graph question.',
    skillDeveloped: 'Constraint graph construction, topo sort on custom alphabet',
    hints: ['Compare adjacent words to derive directed edges between characters.', 'Topo sort the character graph; cycle = invalid ordering.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    string alienOrder(vector<string>& words) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def alienOrder(self, words: list[str]) -> str:\n        # TODO\n        pass\n',
    timeComplexity: 'O(C) total chars', spaceComplexity: 'O(1) (26-char alphabet)'
  },

  /* ═══════ dsa_dp_1d_knapsack_lis ═══════ */
  {
    id: 'lc_dp1d_a1', topicKey: 'dsa_dp_1d_knapsack_lis', stage: 'A',
    title: 'Climbing Stairs',
    leetcodeSlug: 'climbing-stairs', leetcodeUrl: 'https://leetcode.com/problems/climbing-stairs/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'The simplest DP recurrence — identical to Fibonacci; builds intuition for DP states.',
    skillDeveloped: 'Base case + recurrence, bottom-up tabulation',
    hints: ['dp[i] = dp[i-1] + dp[i-2]; same as Fibonacci.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int climbStairs(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def climbStairs(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_dp1d_b1', topicKey: 'dsa_dp_1d_knapsack_lis', stage: 'B',
    title: 'House Robber',
    leetcodeSlug: 'house-robber', leetcodeUrl: 'https://leetcode.com/problems/house-robber/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Non-adjacent element DP — the archetypal 1D knapsack recurrence.',
    skillDeveloped: 'State transition with skip/take, O(1) space rolling DP',
    hints: ['dp[i] = max(dp[i-1], dp[i-2] + nums[i]).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int rob(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def rob(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_dp1d_c1', topicKey: 'dsa_dp_1d_knapsack_lis', stage: 'C',
    title: 'Longest Increasing Subsequence',
    leetcodeSlug: 'longest-increasing-subsequence', leetcodeUrl: 'https://leetcode.com/problems/longest-increasing-subsequence/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: "Classic LIS: O(n²) DP vs O(n log n) patience sorting — demonstrates algorithm improvement.",
    skillDeveloped: 'O(n log n) LIS via binary search + tails array',
    hints: ['Maintain a tails[] array; binary search for position to place each element.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int lengthOfLIS(vector<int>& nums) {\n        vector<int> tails;\n        // binary search approach\n    }\n};\n',
    starterTemplatePython: 'import bisect\nclass Solution:\n    def lengthOfLIS(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_dp1d_d1', topicKey: 'dsa_dp_1d_knapsack_lis', stage: 'D',
    title: 'Word Break',
    leetcodeSlug: 'word-break', leetcodeUrl: 'https://leetcode.com/problems/word-break/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'DP on string partitions — combines hash set lookup with 1D DP; often asked by FAANG.',
    skillDeveloped: 'String DP, suffix check, hash set for O(1) word lookup',
    hints: ['dp[i] = true if dp[j] && s[j..i] in wordDict for some j < i.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool wordBreak(string s, vector<string>& wordDict) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def wordBreak(self, s: str, wordDict: list[str]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n²)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_dp_2d_lcs_edit_grid_partition ═══════ */
  {
    id: 'lc_dp2d_a1', topicKey: 'dsa_dp_2d_lcs_edit_grid_partition', stage: 'A',
    title: 'Unique Paths',
    leetcodeSlug: 'unique-paths', leetcodeUrl: 'https://leetcode.com/problems/unique-paths/',
    difficulty: 'Medium', estimatedMinutes: 15,
    whyThisTopic: 'The simplest 2D DP grid problem — introduces grid DP state definition.',
    skillDeveloped: '2D DP tabulation, combinatorial formula equivalence',
    hints: ['dp[i][j] = dp[i-1][j] + dp[i][j-1]; boundary = 1.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int uniquePaths(int m, int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def uniquePaths(self, m: int, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_dp2d_b1', topicKey: 'dsa_dp_2d_lcs_edit_grid_partition', stage: 'B',
    title: 'Longest Common Subsequence',
    leetcodeSlug: 'longest-common-subsequence', leetcodeUrl: 'https://leetcode.com/problems/longest-common-subsequence/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'The canonical 2D string DP — foundation for diff algorithms and edit distance.',
    skillDeveloped: 'LCS recurrence, 2D DP table, space-optimised rolling array',
    hints: ['dp[i][j] = dp[i-1][j-1]+1 if chars match; else max(dp[i-1][j], dp[i][j-1]).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int longestCommonSubsequence(string text1, string text2) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def longestCommonSubsequence(self, text1: str, text2: str) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n)', spaceComplexity: 'O(min(m,n))'
  },
  {
    id: 'lc_dp2d_c1', topicKey: 'dsa_dp_2d_lcs_edit_grid_partition', stage: 'C',
    title: 'Edit Distance',
    leetcodeSlug: 'edit-distance', leetcodeUrl: 'https://leetcode.com/problems/edit-distance/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Levenshtein distance DP — directly used in spell checkers and diff tools.',
    skillDeveloped: '3-operation recurrence (insert/delete/replace), DP table construction',
    hints: ['dp[i][j] = edit distance between word1[:i] and word2[:j].', 'If chars match: dp[i-1][j-1]; else 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int minDistance(string word1, string word2) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def minDistance(self, word1: str, word2: str) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n)', spaceComplexity: 'O(min(m,n))'
  },
  {
    id: 'lc_dp2d_d1', topicKey: 'dsa_dp_2d_lcs_edit_grid_partition', stage: 'D',
    title: 'Burst Balloons',
    leetcodeSlug: 'burst-balloons', leetcodeUrl: 'https://leetcode.com/problems/burst-balloons/',
    difficulty: 'Hard', estimatedMinutes: 55,
    whyThisTopic: 'Interval DP with reverse-thinking — one of the hardest DP problems in interviews.',
    skillDeveloped: 'Interval DP, reverse thinking (last burst), O(n³) state transitions',
    hints: ['Think of dp[i][j] as the last balloon to burst in range (i,j), not the first.', 'Pad with 1s on both ends.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxCoins(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxCoins(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n³)', spaceComplexity: 'O(n²)'
  },

  /* ═══════ dsa_graphs_shortest_paths_mst ═══════ */
  {
    id: 'lc_dijkstra_a1', topicKey: 'dsa_graphs_shortest_paths_mst', stage: 'A',
    title: 'Network Delay Time',
    leetcodeSlug: 'network-delay-time', leetcodeUrl: 'https://leetcode.com/problems/network-delay-time/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: "Direct application of Dijkstra's algorithm on a directed weighted graph.",
    skillDeveloped: "Dijkstra with priority queue, unreachable node detection",
    hints: ['Use a min-heap (dist, node); relax neighbours when popped.', 'Answer = max dist across all nodes; return -1 if any node unreachable.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int networkDelayTime(vector<vector<int>>& times, int n, int k) {\n        // Dijkstra\n    }\n};\n',
    starterTemplatePython: 'import heapq\nclass Solution:\n    def networkDelayTime(self, times: list[list[int]], n: int, k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O((V+E) log V)', spaceComplexity: 'O(V+E)'
  },
  {
    id: 'lc_dijkstra_b1', topicKey: 'dsa_graphs_shortest_paths_mst', stage: 'B',
    title: 'Min Cost to Connect All Points (MST)',
    leetcodeSlug: 'min-cost-to-connect-all-points', leetcodeUrl: 'https://leetcode.com/problems/min-cost-to-connect-all-points/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: "Prim's MST on a dense graph — teaches MST algorithm selection based on graph density.",
    skillDeveloped: "Prim's algorithm with key[] array, dense graph O(V²) MST",
    hints: ["Prim's with min-dist[] array is O(V²) and faster than Kruskal for dense complete graphs."],
    starterTemplateCpp: 'class Solution {\npublic:\n    int minCostConnectPoints(vector<vector<int>>& points) {\n        // Prim MST\n    }\n};\n',
    starterTemplatePython: 'import heapq\nclass Solution:\n    def minCostConnectPoints(self, points: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(V²)', spaceComplexity: 'O(V)'
  },
  {
    id: 'lc_dijkstra_c1', topicKey: 'dsa_graphs_shortest_paths_mst', stage: 'C',
    title: 'Path With Minimum Effort',
    leetcodeSlug: 'path-with-minimum-effort', leetcodeUrl: 'https://leetcode.com/problems/path-with-minimum-effort/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Dijkstra with custom edge-weight definition — builds flexible graph modelling skills.',
    skillDeveloped: 'Modified Dijkstra, binary search + BFS alternative',
    hints: ['Edge weight = absolute height difference; minimise maximum edge along path.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int minimumEffortPath(vector<vector<int>>& heights) {\n        // Modified Dijkstra\n    }\n};\n',
    starterTemplatePython: 'import heapq\nclass Solution:\n    def minimumEffortPath(self, heights: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n log(m*n))', spaceComplexity: 'O(m*n)'
  },
  {
    id: 'lc_dijkstra_d1', topicKey: 'dsa_graphs_shortest_paths_mst', stage: 'D',
    title: 'Find the City With the Smallest Number of Neighbors (Floyd-Warshall)',
    leetcodeSlug: 'find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance', leetcodeUrl: 'https://leetcode.com/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Floyd-Warshall all-pairs shortest path — teaches when O(V³) all-pairs is better than V times Dijkstra.',
    skillDeveloped: 'All-pairs shortest path, Floyd-Warshall DP',
    hints: ['Run Floyd-Warshall; then count reachable cities within threshold for each city.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findTheCity(int n, vector<vector<int>>& edges, int distanceThreshold) {\n        // Floyd-Warshall\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findTheCity(self, n: int, edges: list[list[int]], distanceThreshold: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(V³)', spaceComplexity: 'O(V²)'
  },

  /* ═══════ dsa_recursion_backtracking ═══════ */
  {
    id: 'lc_bt_a1', topicKey: 'dsa_recursion_backtracking', stage: 'A',
    title: 'Subsets',
    leetcodeSlug: 'subsets', leetcodeUrl: 'https://leetcode.com/problems/subsets/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Enumeration of all 2^n subsets — the base template for all backtracking problems.',
    skillDeveloped: 'Include/exclude recursion, backtrack state restoration',
    hints: ['At each index choose to include or exclude the element.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> subsets(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def subsets(self, nums: list[int]) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(2^n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_bt_b1', topicKey: 'dsa_recursion_backtracking', stage: 'B',
    title: 'Combination Sum',
    leetcodeSlug: 'combination-sum', leetcodeUrl: 'https://leetcode.com/problems/combination-sum/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Backtracking with repetition — introduces pruning via target reduction.',
    skillDeveloped: 'Start-index recursion, target pruning, duplicate avoidance',
    hints: ['Pass a start index to avoid reusing earlier elements.', 'If remaining < 0, prune.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> combinationSum(vector<int>& candidates, int target) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def combinationSum(self, candidates: list[int], target: int) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(2^(T/M))', spaceComplexity: 'O(T/M) recursion depth'
  },
  {
    id: 'lc_bt_c1', topicKey: 'dsa_recursion_backtracking', stage: 'C',
    title: 'N-Queens',
    leetcodeSlug: 'n-queens', leetcodeUrl: 'https://leetcode.com/problems/n-queens/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'The canonical constraint-satisfaction backtracking problem — asked in senior interviews.',
    skillDeveloped: 'Column/diagonal conflict sets, O(n!) backtracking with pruning',
    hints: ['Track occupied columns, diagonals (row-col), and anti-diagonals (row+col).', 'No need for 2D visited array.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<string>> solveNQueens(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def solveNQueens(self, n: int) -> list[list[str]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n!)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_bt_d1', topicKey: 'dsa_recursion_backtracking', stage: 'D',
    title: 'Sudoku Solver',
    leetcodeSlug: 'sudoku-solver', leetcodeUrl: 'https://leetcode.com/problems/sudoku-solver/',
    difficulty: 'Hard', estimatedMinutes: 55,
    whyThisTopic: 'Full constraint-satisfaction solver with backtracking — the hardest backtracking interview problem.',
    skillDeveloped: 'Constraint propagation, bit-mask validity checks, in-place board modification',
    hints: ['For each empty cell, try 1-9; check row/col/box constraints.', 'Use bit arrays for O(1) validity.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    void solveSudoku(vector<vector<char>>& board) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def solveSudoku(self, board: list[list[str]]) -> None:\n        # TODO\n        pass\n',
    timeComplexity: 'O(9^m) m=empty cells', spaceComplexity: 'O(m)'
  },

  /* ═══════ dsa_hashing ═══════ */
  {
    id: 'lc_hash_a1', topicKey: 'dsa_hashing', stage: 'A',
    title: 'Contains Duplicate',
    leetcodeSlug: 'contains-duplicate', leetcodeUrl: 'https://leetcode.com/problems/contains-duplicate/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'The simplest hash set problem — builds O(n) duplicate detection intuition.',
    skillDeveloped: 'Hash set insertion and lookup',
    hints: ['Insert each element; return true if already in set.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool containsDuplicate(vector<int>& nums) {\n        unordered_set<int> seen;\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def containsDuplicate(self, nums: list[int]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_hash_b1', topicKey: 'dsa_hashing', stage: 'B',
    title: 'Group Anagrams',
    leetcodeSlug: 'group-anagrams', leetcodeUrl: 'https://leetcode.com/problems/group-anagrams/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Sorted-string or frequency-tuple as hash key — a key hash-map design pattern.',
    skillDeveloped: 'Custom hash key design, grouping by invariant',
    hints: ['Sort each word to get a canonical key; group by key in a map.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<string>> groupAnagrams(vector<string>& strs) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def groupAnagrams(self, strs: list[str]) -> list[list[str]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n*k log k)', spaceComplexity: 'O(n*k)'
  },
  {
    id: 'lc_hash_c1', topicKey: 'dsa_hashing', stage: 'C',
    title: 'Top K Frequent Elements',
    leetcodeSlug: 'top-k-frequent-elements', leetcodeUrl: 'https://leetcode.com/problems/top-k-frequent-elements/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Bucket sort beats heap for this — demonstrates choosing the right data structure.',
    skillDeveloped: 'Frequency map + bucket sort, min-heap O(n log k) vs O(n) bucket',
    hints: ['Bucket sort: index = frequency, bucket = list of elements.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> topKFrequent(vector<int>& nums, int k) {\n        // bucket sort approach\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def topKFrequent(self, nums: list[int], k: int) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_hash_d1', topicKey: 'dsa_hashing', stage: 'D',
    title: 'Design Twitter',
    leetcodeSlug: 'design-twitter', leetcodeUrl: 'https://leetcode.com/problems/design-twitter/',
    difficulty: 'Medium', estimatedMinutes: 45,
    whyThisTopic: 'Hash map + min-heap news-feed design — integrates multiple data structures in a system.',
    skillDeveloped: 'OOP design, hash map of lists, k-way merge heap',
    hints: ['Store tweets as (timestamp, tweetId) lists per user.', 'For getNewsFeed: merge top-10 from followees using a max-heap by timestamp.'],
    starterTemplateCpp: 'class Twitter {\npublic:\n    Twitter() {}\n    void postTweet(int userId, int tweetId) {}\n    vector<int> getNewsFeed(int userId) {}\n    void follow(int followerId, int followeeId) {}\n    void unfollow(int followerId, int followeeId) {}\n};\n',
    starterTemplatePython: 'class Twitter:\n    def __init__(self): pass\n    def postTweet(self, userId: int, tweetId: int) -> None: pass\n    def getNewsFeed(self, userId: int) -> list[int]: pass\n    def follow(self, followerId: int, followeeId: int) -> None: pass\n    def unfollow(self, followerId: int, followeeId: int) -> None: pass\n',
    timeComplexity: 'O(k log k) feed', spaceComplexity: 'O(n*m)'
  },

  /* ═══════ dsa_greedy ═══════ */
  {
    id: 'lc_greedy_a1', topicKey: 'dsa_greedy', stage: 'A',
    title: 'Jump Game',
    leetcodeSlug: 'jump-game', leetcodeUrl: 'https://leetcode.com/problems/jump-game/',
    difficulty: 'Medium', estimatedMinutes: 15,
    whyThisTopic: 'The classic greedy reachability problem — track maximum reachable index.',
    skillDeveloped: 'Greedy max-reach update, single-pass O(n)',
    hints: ['Track maxReach; if i > maxReach at any point, return false.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool canJump(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def canJump(self, nums: list[int]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_greedy_b1', topicKey: 'dsa_greedy', stage: 'B',
    title: 'Non-overlapping Intervals',
    leetcodeSlug: 'non-overlapping-intervals', leetcodeUrl: 'https://leetcode.com/problems/non-overlapping-intervals/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Interval scheduling maximization — greedy earliest-end-time selection.',
    skillDeveloped: 'Sort by end time, greedy keep/remove decision',
    hints: ['Sort by end time; always keep the interval that ends earliest.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int eraseOverlapIntervals(vector<vector<int>>& intervals) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def eraseOverlapIntervals(self, intervals: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_greedy_c1', topicKey: 'dsa_greedy', stage: 'C',
    title: 'Gas Station',
    leetcodeSlug: 'gas-station', leetcodeUrl: 'https://leetcode.com/problems/gas-station/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Non-obvious greedy correctness argument — reset start when tank goes negative.',
    skillDeveloped: 'Greedy circular scan, total feasibility check',
    hints: ['If total gas >= total cost, a solution exists.', 'Reset start to i+1 whenever tank drops below 0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int canCompleteCircuit(vector<int>& gas, vector<int>& cost) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def canCompleteCircuit(self, gas: list[int], cost: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_greedy_d1', topicKey: 'dsa_greedy', stage: 'D',
    title: 'Hand of Straights',
    leetcodeSlug: 'hand-of-straights', leetcodeUrl: 'https://leetcode.com/problems/hand-of-straights/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Sorted map greedy — greedily form consecutive groups from the smallest available card.',
    skillDeveloped: 'Ordered map frequency counting, greedy group formation',
    hints: ['Process the smallest card greedily; form groups of w consecutive cards.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool isNStraightHand(vector<int>& hand, int groupSize) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def isNStraightHand(self, hand: list[int], groupSize: int) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_bit_manipulation ═══════ */
  {
    id: 'lc_bit_a1', topicKey: 'dsa_bit_manipulation', stage: 'A',
    title: 'Single Number',
    leetcodeSlug: 'single-number', leetcodeUrl: 'https://leetcode.com/problems/single-number/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'XOR self-cancellation — the most elegant O(1) space deduplication trick.',
    skillDeveloped: 'XOR identity and self-inverse properties',
    hints: ['XOR all elements; duplicates cancel out, leaving the single element.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int singleNumber(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def singleNumber(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_bit_b1', topicKey: 'dsa_bit_manipulation', stage: 'B',
    title: 'Number of 1 Bits',
    leetcodeSlug: 'number-of-1-bits', leetcodeUrl: 'https://leetcode.com/problems/number-of-1-bits/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'Brian Kernighan bit trick n &= n-1 drops the lowest set bit — teaches bit manipulation fluency.',
    skillDeveloped: 'Brian Kernighan algorithm, popcount',
    hints: ['n &= (n-1) clears the lowest set bit; count how many times until n==0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int hammingWeight(uint32_t n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def hammingWeight(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_bit_c1', topicKey: 'dsa_bit_manipulation', stage: 'C',
    title: 'Sum of Two Integers (without + operator)',
    leetcodeSlug: 'sum-of-two-integers', leetcodeUrl: 'https://leetcode.com/problems/sum-of-two-integers/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Bitwise adder implementation — tests deep understanding of carry propagation.',
    skillDeveloped: 'Half-adder via XOR + AND, carry propagation loop',
    hints: ['sum = a XOR b (no carry); carry = (a AND b) << 1; repeat until carry=0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int getSum(int a, int b) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def getSum(self, a: int, b: int) -> int:\n        # TODO (handle Python arbitrary precision)\n        pass\n',
    timeComplexity: 'O(1)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_bit_d1', topicKey: 'dsa_bit_manipulation', stage: 'D',
    title: 'Maximum XOR of Two Numbers in an Array',
    leetcodeSlug: 'maximum-xor-of-two-numbers-in-an-array', leetcodeUrl: 'https://leetcode.com/problems/maximum-xor-of-two-numbers-in-an-array/',
    difficulty: 'Medium', estimatedMinutes: 40,
    whyThisTopic: 'Binary trie for maximum XOR — combines trie and bit manipulation in an advanced problem.',
    skillDeveloped: 'XOR trie greedy, O(n*32) bit-by-bit maximisation',
    hints: ['Build a binary trie of all numbers.', 'For each number, greedily pick the opposite bit at each trie level.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findMaximumXOR(vector<int>& nums) {\n        // Trie approach\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findMaximumXOR(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_searching_sorting ═══════ */
  {
    id: 'lc_sort_a1', topicKey: 'dsa_searching_sorting', stage: 'A',
    title: 'Sort Colors (Dutch National Flag)',
    leetcodeSlug: 'sort-colors', leetcodeUrl: 'https://leetcode.com/problems/sort-colors/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Dijkstra Dutch National Flag 3-way partition — the foundation of quicksort pivot logic.',
    skillDeveloped: '3-pointer partition, in-place O(n) sort',
    hints: ['Maintain lo, mid, hi pointers; swap to partition 0s, 1s, 2s.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    void sortColors(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def sortColors(self, nums: list[int]) -> None:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_sort_b1', topicKey: 'dsa_searching_sorting', stage: 'B',
    title: 'Merge Intervals',
    leetcodeSlug: 'merge-intervals', leetcodeUrl: 'https://leetcode.com/problems/merge-intervals/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Sort then merge — the canonical interval consolidation problem.',
    skillDeveloped: 'Sort by start, greedy extend-or-append decision',
    hints: ['Sort by start; merge if next.start <= last.end.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> merge(vector<vector<int>>& intervals) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def merge(self, intervals: list[list[int]]) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_sort_c1', topicKey: 'dsa_searching_sorting', stage: 'C',
    title: 'Find Minimum in Rotated Sorted Array',
    leetcodeSlug: 'find-minimum-in-rotated-sorted-array', leetcodeUrl: 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Binary search on rotated arrays — teaches identifying which half to discard.',
    skillDeveloped: 'Binary search rotation detection, pivot finding',
    hints: ['If nums[mid] > nums[hi], minimum is in the right half; else left half.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findMin(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findMin(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_sort_d1', topicKey: 'dsa_searching_sorting', stage: 'D',
    title: 'Count of Smaller Numbers After Self',
    leetcodeSlug: 'count-of-smaller-numbers-after-self', leetcodeUrl: 'https://leetcode.com/problems/count-of-smaller-numbers-after-self/',
    difficulty: 'Hard', estimatedMinutes: 55,
    whyThisTopic: 'Merge sort inversion count or BIT — an advanced sort application asked in top interviews.',
    skillDeveloped: 'Modified merge sort with count tracking, BIT point update + prefix query',
    hints: ['During merge, count how many right-half elements are smaller than current left element.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> countSmaller(vector<int>& nums) {\n        // Merge sort approach\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countSmaller(self, nums: list[int]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_bst_lca_binary_lifting ═══════ */
  {
    id: 'lc_bst_a1', topicKey: 'dsa_bst_lca_binary_lifting', stage: 'A',
    title: 'Validate Binary Search Tree',
    leetcodeSlug: 'validate-binary-search-tree', leetcodeUrl: 'https://leetcode.com/problems/validate-binary-search-tree/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'BST property validation with min/max bounds — the first BST correctness problem.',
    skillDeveloped: 'Min/max bound propagation, inorder traversal validation',
    hints: ['Pass (min, max) bounds recursively; every node must lie strictly within its bounds.'],
    starterTemplateCpp: 'class Solution {\n    bool valid(TreeNode* node, long lo, long hi) {\n        // TODO\n    }\npublic:\n    bool isValidBST(TreeNode* root) {\n        return valid(root, LONG_MIN, LONG_MAX);\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def isValidBST(self, root) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(h)'
  },
  {
    id: 'lc_bst_b1', topicKey: 'dsa_bst_lca_binary_lifting', stage: 'B',
    title: 'Kth Smallest Element in a BST',
    leetcodeSlug: 'kth-smallest-element-in-a-bst', leetcodeUrl: 'https://leetcode.com/problems/kth-smallest-element-in-a-bst/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Inorder traversal on BST yields sorted order — a core BST property application.',
    skillDeveloped: 'Iterative inorder BST traversal, early termination',
    hints: ['Inorder traversal of a BST gives sorted ascending values.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int kthSmallest(TreeNode* root, int k) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def kthSmallest(self, root, k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(H+k)', spaceComplexity: 'O(H)'
  },
  {
    id: 'lc_bst_c1', topicKey: 'dsa_bst_lca_binary_lifting', stage: 'C',
    title: 'Lowest Common Ancestor of a Binary Tree',
    leetcodeSlug: 'lowest-common-ancestor-of-a-binary-tree', leetcodeUrl: 'https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'LCA via post-order DFS — the fundamental tree ancestor problem.',
    skillDeveloped: 'Post-order bottom-up search, three-case LCA logic',
    hints: ['If root == p or root == q, return root.', 'If both subtrees return non-null, root is LCA.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def lowestCommonAncestor(self, root, p, q):\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(h)'
  },
  {
    id: 'lc_bst_d1', topicKey: 'dsa_bst_lca_binary_lifting', stage: 'D',
    title: 'Binary Search Tree Iterator',
    leetcodeSlug: 'binary-search-tree-iterator', leetcodeUrl: 'https://leetcode.com/problems/binary-search-tree-iterator/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Lazy in-order iterator with O(h) space — a design question testing iterator state management.',
    skillDeveloped: 'Iterative BST traversal with explicit stack, amortized O(1) next()',
    hints: ['Push all left children of root; on next() pop, push left children of popped.right.'],
    starterTemplateCpp: 'class BSTIterator {\n    stack<TreeNode*> st;\npublic:\n    BSTIterator(TreeNode* root) {}\n    int next() {}\n    bool hasNext() {}\n};\n',
    starterTemplatePython: 'class BSTIterator:\n    def __init__(self, root): pass\n    def next(self) -> int: pass\n    def hasNext(self) -> bool: pass\n',
    timeComplexity: 'O(1) amortized next()', spaceComplexity: 'O(h)'
  },

  /* ═══════ dsa_strings_kmp_z_trie ═══════ */
  {
    id: 'lc_kmp_a1', topicKey: 'dsa_strings_kmp_z_trie', stage: 'A',
    title: 'Find the Index of the First Occurrence in a String',
    leetcodeSlug: 'find-the-index-of-the-first-occurrence-in-a-string', leetcodeUrl: 'https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/',
    difficulty: 'Easy', estimatedMinutes: 20,
    whyThisTopic: 'Direct application of KMP LPS (prefix function) to achieve O(n+m) substring search.',
    skillDeveloped: 'KMP LPS table construction and linear matching',
    hints: ['Build the LPS (longest proper prefix which is also suffix) array for needle.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int strStr(string haystack, string needle) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def strStr(self, haystack: str, needle: str) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n+m)', spaceComplexity: 'O(m)'
  },
  {
    id: 'lc_kmp_b1', topicKey: 'dsa_strings_kmp_z_trie', stage: 'B',
    title: 'Implement Trie (Prefix Tree)',
    leetcodeSlug: 'implement-trie-prefix-tree', leetcodeUrl: 'https://leetcode.com/problems/implement-trie-prefix-tree/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Core Trie insert, search, and startsWith operations.',
    skillDeveloped: '26-ary TrieNode structure, prefix traversal',
    hints: ['Each TrieNode holds 26 children pointers and an isEnd boolean.'],
    starterTemplateCpp: 'class Trie {\npublic:\n    Trie() {}\n    void insert(string word) {}\n    bool search(string word) {}\n    bool startsWith(string prefix) {}\n};\n',
    starterTemplatePython: 'class Trie:\n    def __init__(self): pass\n    def insert(self, word: str) -> None: pass\n    def search(self, word: str) -> bool: pass\n    def startsWith(self, prefix: str) -> bool: pass\n',
    timeComplexity: 'O(L) per op', spaceComplexity: 'O(N*L)'
  },
  {
    id: 'lc_kmp_c1', topicKey: 'dsa_strings_kmp_z_trie', stage: 'C',
    title: 'Repeated Substring Pattern',
    leetcodeSlug: 'repeated-substring-pattern', leetcodeUrl: 'https://leetcode.com/problems/repeated-substring-pattern/',
    difficulty: 'Easy', estimatedMinutes: 20,
    whyThisTopic: 'Uses KMP LPS[n-1] period property: n % (n - lps[n-1]) == 0.',
    skillDeveloped: 'KMP period detection',
    hints: ['Check if len > 0 and n % (n - lps[n-1]) == 0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool repeatedSubstringPattern(string s) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def repeatedSubstringPattern(self, s: str) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_kmp_d1', topicKey: 'dsa_strings_kmp_z_trie', stage: 'D',
    title: 'Word Search II',
    leetcodeSlug: 'word-search-ii', leetcodeUrl: 'https://leetcode.com/problems/word-search-ii/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Combines Trie with grid DFS backtracking and branch pruning.',
    skillDeveloped: 'Trie-guided DFS, pruning matched leaves',
    hints: ['Insert all dictionary words into a Trie before DFS on the board.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<string> findWords(vector<vector<char>>& board, vector<string>& words) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findWords(self, board: list[list[str]], words: list[str]) -> list[str]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(M*N*4^L)', spaceComplexity: 'O(sum(L))'
  },

  /* ═══════ dsa_graphs_dsu_bridges_scc ═══════ */
  {
    id: 'lc_dsu_a1', topicKey: 'dsa_graphs_dsu_bridges_scc', stage: 'A',
    title: 'Number of Provinces',
    leetcodeSlug: 'number-of-provinces', leetcodeUrl: 'https://leetcode.com/problems/number-of-provinces/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Foundational Disjoint Set Union (Union-Find) connected components count.',
    skillDeveloped: 'DSU find with path compression and union by rank',
    hints: ['Union connected cities and count distinct root parents.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findCircleNum(vector<vector<int>>& isConnected) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findCircleNum(self, isConnected: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n² * alpha(n))', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_dsu_b1', topicKey: 'dsa_graphs_dsu_bridges_scc', stage: 'B',
    title: 'Redundant Connection',
    leetcodeSlug: 'redundant-connection', leetcodeUrl: 'https://leetcode.com/problems/redundant-connection/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Detects the first cycle-creating edge using DSU.',
    skillDeveloped: 'Cycle detection in undirected graphs via Union-Find',
    hints: ['If find(u) == find(v) before union, edge [u, v] closes a cycle.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> findRedundantConnection(vector<vector<int>>& edges) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findRedundantConnection(self, edges: list[list[int]]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n * alpha(n))', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_dsu_c1', topicKey: 'dsa_graphs_dsu_bridges_scc', stage: 'C',
    title: 'Accounts Merge',
    leetcodeSlug: 'accounts-merge', leetcodeUrl: 'https://leetcode.com/problems/accounts-merge/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Maps string email identities to DSU component indices.',
    skillDeveloped: 'DSU over equivalence classes with hash map bridging',
    hints: ['Map each email to the first account index that owns it, and union subsequent accounts sharing that email.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<string>> accountsMerge(vector<vector<string>>& accounts) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def accountsMerge(self, accounts: list[list[str]]) -> list[list[str]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(NK log NK)', spaceComplexity: 'O(NK)'
  },
  {
    id: 'lc_dsu_d1', topicKey: 'dsa_graphs_dsu_bridges_scc', stage: 'D',
    title: 'Critical Connections in a Network (Tarjan Bridges)',
    leetcodeSlug: 'critical-connections-in-a-network', leetcodeUrl: 'https://leetcode.com/problems/critical-connections-in-a-network/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: "Tarjan's bridge-finding algorithm using tin[] and low[] timestamps.",
    skillDeveloped: 'DFS discovery/low-link timestamps, bridge condition low[v] > tin[u]',
    hints: ['An edge (u, v) is a bridge iff low[v] > tin[u] during DFS.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> criticalConnections(int n, vector<vector<int>>& connections) {\n        // Tarjan Bridges\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def criticalConnections(self, n: int, connections: list[list[int]]) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(V+E)', spaceComplexity: 'O(V+E)'
  },

  /* ═══════ dsa_dp_trees_graphs_bitmask ═══════ */
  {
    id: 'lc_dptree_a1', topicKey: 'dsa_dp_trees_graphs_bitmask', stage: 'A',
    title: 'House Robber III (Tree DP)',
    leetcodeSlug: 'house-robber-iii', leetcodeUrl: 'https://leetcode.com/problems/house-robber-iii/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Introduces returning a pair [robThis, skipThis] from tree DFS.',
    skillDeveloped: 'Post-order Tree DP state pair',
    hints: ['Return {robRoot, skipRoot} from each subtree.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int rob(TreeNode* root) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def rob(self, root) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(h)'
  },
  {
    id: 'lc_dptree_b1', topicKey: 'dsa_dp_trees_graphs_bitmask', stage: 'B',
    title: 'Longest Increasing Path in a Matrix (DAG DP)',
    leetcodeSlug: 'longest-increasing-path-in-a-matrix', leetcodeUrl: 'https://leetcode.com/problems/longest-increasing-path-in-a-matrix/',
    difficulty: 'Hard', estimatedMinutes: 35,
    whyThisTopic: 'Memoized DFS on an implicit DAG (strictly increasing values guarantee no cycles).',
    skillDeveloped: 'DAG longest path via DFS + memoization',
    hints: ['Strictly increasing neighbors form a DAG, so memoized DFS needs no visited cycle guard.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int longestIncreasingPath(vector<vector<int>>& matrix) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def longestIncreasingPath(self, matrix: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(m*n)', spaceComplexity: 'O(m*n)'
  },
  {
    id: 'lc_dptree_c1', topicKey: 'dsa_dp_trees_graphs_bitmask', stage: 'C',
    title: 'Sum of Distances in Tree (Rerooting DP)',
    leetcodeSlug: 'sum-of-distances-in-tree', leetcodeUrl: 'https://leetcode.com/problems/sum-of-distances-in-tree/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Classic two-pass rerooting Tree DP.',
    skillDeveloped: 'Subtree size aggregation + top-down rerooting transition',
    hints: ['ans[child] = ans[parent] - count[child] + (n - count[child]).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> sumOfDistancesInTree(int n, vector<vector<int>>& edges) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def sumOfDistancesInTree(self, n: int, edges: list[list[int]]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_dptree_d1', topicKey: 'dsa_dp_trees_graphs_bitmask', stage: 'D',
    title: 'Shortest Path Visiting All Nodes (Bitmask BFS/DP)',
    leetcodeSlug: 'shortest-path-visiting-all-nodes', leetcodeUrl: 'https://leetcode.com/problems/shortest-path-visiting-all-nodes/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'State compression using (node, visitedBitmask) for n <= 12.',
    skillDeveloped: 'Bitmask state space BFS/DP',
    hints: ['Track visited states as (node, mask) in BFS starting from all nodes simultaneously.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int shortestPathLength(vector<vector<int>>& graph) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def shortestPathLength(self, graph: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n * 2^n)', spaceComplexity: 'O(n * 2^n)'
  },

  /* ═══════ dsa_advanced_range_queries ═══════ */
  {
    id: 'lc_rq_a1', topicKey: 'dsa_advanced_range_queries', stage: 'A',
    title: 'Range Sum Query - Immutable',
    leetcodeSlug: 'range-sum-query-immutable', leetcodeUrl: 'https://leetcode.com/problems/range-sum-query-immutable/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Baseline static range sum before mutable BIT/Segment Trees.',
    skillDeveloped: 'Prefix sums O(1) query',
    hints: ['Precompute prefix sums; sum(l, r) = pref[r+1] - pref[l].'],
    starterTemplateCpp: 'class NumArray {\npublic:\n    NumArray(vector<int>& nums) {}\n    int sumRange(int left, int right) {}\n};\n',
    starterTemplatePython: 'class NumArray:\n    def __init__(self, nums: list[int]): pass\n    def sumRange(self, left: int, right: int) -> int: pass\n',
    timeComplexity: 'O(1) query', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_rq_b1', topicKey: 'dsa_advanced_range_queries', stage: 'B',
    title: 'Range Sum Query - Mutable (Fenwick / Segment Tree)',
    leetcodeSlug: 'range-sum-query-mutable', leetcodeUrl: 'https://leetcode.com/problems/range-sum-query-mutable/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Standard mutable point-update + range-sum query.',
    skillDeveloped: 'Fenwick Tree (BIT) or Segment Tree point update',
    hints: ['Use a Fenwick tree: update(i, delta) and prefixSum(r) - prefixSum(l-1).'],
    starterTemplateCpp: 'class NumArray {\npublic:\n    NumArray(vector<int>& nums) {}\n    void update(int index, int val) {}\n    int sumRange(int left, int right) {}\n};\n',
    starterTemplatePython: 'class NumArray:\n    def __init__(self, nums: list[int]): pass\n    def update(self, index: int, val: int) -> None: pass\n    def sumRange(self, left: int, right: int) -> int: pass\n',
    timeComplexity: 'O(log n) update/query', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_rq_c1', topicKey: 'dsa_advanced_range_queries', stage: 'C',
    title: 'Range Sum Query 2D - Immutable',
    leetcodeSlug: 'range-sum-query-2d-immutable', leetcodeUrl: 'https://leetcode.com/problems/range-sum-query-2d-immutable/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: '2D inclusion-exclusion prefix sums.',
    skillDeveloped: '2D prefix sum inclusion-exclusion',
    hints: ['pref[r+1][c+1] = matrix[r][c] + pref[r][c+1] + pref[r+1][c] - pref[r][c].'],
    starterTemplateCpp: 'class NumMatrix {\npublic:\n    NumMatrix(vector<vector<int>>& matrix) {}\n    int sumRegion(int row1, int col1, int row2, int col2) {}\n};\n',
    starterTemplatePython: 'class NumMatrix:\n    def __init__(self, matrix: list[list[int]]): pass\n    def sumRegion(self, row1: int, col1: int, row2: int, col2: int) -> int: pass\n',
    timeComplexity: 'O(1) query', spaceComplexity: 'O(m*n)'
  },
  {
    id: 'lc_rq_d1', topicKey: 'dsa_advanced_range_queries', stage: 'D',
    title: 'Count of Range Sum',
    leetcodeSlug: 'count-of-range-sum', leetcodeUrl: 'https://leetcode.com/problems/count-of-range-sum/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'Prefix sums + coordinate-compressed Fenwick Tree or Merge Sort.',
    skillDeveloped: 'Coordinate compression + BIT range counting',
    hints: ['Count j < i such that lower <= pref[i] - pref[j] <= upper.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int countRangeSum(vector<int>& nums, int lower, int upper) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countRangeSum(self, nums: list[int], lower: int, upper: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_adv_trie_prefix_xor ═══════ */
  {
    id: 'lc_advtrie_a1', topicKey: 'dsa_adv_trie_prefix_xor', stage: 'A',
    title: 'Design Add and Search Words Data Structure',
    leetcodeSlug: 'design-add-and-search-words-data-structure', leetcodeUrl: 'https://leetcode.com/problems/design-add-and-search-words-data-structure/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Trie with wildcard `.` DFS branching.',
    skillDeveloped: 'Trie DFS search with wildcard',
    hints: ['On `.` iterate over all non-null children recursively.'],
    starterTemplateCpp: 'class WordDictionary {\npublic:\n    WordDictionary() {}\n    void addWord(string word) {}\n    bool search(string word) {}\n};\n',
    starterTemplatePython: 'class WordDictionary:\n    def __init__(self): pass\n    def addWord(self, word: str) -> None: pass\n    def search(self, word: str) -> bool: pass\n',
    timeComplexity: 'O(26^L) worst wildcard', spaceComplexity: 'O(N*L)'
  },
  {
    id: 'lc_advtrie_b1', topicKey: 'dsa_adv_trie_prefix_xor', stage: 'B',
    title: 'Search Suggestions System',
    leetcodeSlug: 'search-suggestions-system', leetcodeUrl: 'https://leetcode.com/problems/search-suggestions-system/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Autocomplete Trie storing top-3 lexicographical suggestions at each node.',
    skillDeveloped: 'Autocomplete Trie node caching',
    hints: ['Sort products first, then insert into Trie keeping at most 3 strings per node.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<string>> suggestedProducts(vector<string>& products, string searchWord) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def suggestedProducts(self, products: list[str], searchWord: str) -> list[list[str]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(N log N + L)', spaceComplexity: 'O(N*L)'
  },
  {
    id: 'lc_advtrie_c1', topicKey: 'dsa_adv_trie_prefix_xor', stage: 'C',
    title: 'Maximum XOR of Two Numbers in an Array',
    leetcodeSlug: 'maximum-xor-of-two-numbers-in-an-array', leetcodeUrl: 'https://leetcode.com/problems/maximum-xor-of-two-numbers-in-an-array/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Bitwise Binary Trie (MSB to LSB) greedy complement lookup.',
    skillDeveloped: '32-bit Binary Trie construction and greedy query',
    hints: ['Insert bits 30..0 into a binary trie; query opposite bit when available.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findMaximumXOR(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findMaximumXOR(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(32*n)', spaceComplexity: 'O(32*n)'
  },
  {
    id: 'lc_advtrie_d1', topicKey: 'dsa_adv_trie_prefix_xor', stage: 'D',
    title: 'Maximum XOR With an Element From Array',
    leetcodeSlug: 'maximum-xor-with-an-element-from-array', leetcodeUrl: 'https://leetcode.com/problems/maximum-xor-with-an-element-from-array/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Offline sorted queries + incremental Binary Trie insertion.',
    skillDeveloped: 'Offline query sorting + Binary Trie',
    hints: ['Sort nums and sort queries by mi; insert nums <= mi before querying.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> maximizeXor(vector<int>& nums, vector<vector<int>>& queries) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maximizeXor(self, nums: list[int], queries: list[list[int]]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O((N+Q) log N + 32Q)', spaceComplexity: 'O(32*N)'
  },

  /* ═══════ dsa_adv_segment_tree_lazy ═══════ */
  {
    id: 'lc_seg_a1', topicKey: 'dsa_adv_segment_tree_lazy', stage: 'A',
    title: 'My Calendar I (Dynamic Interval Checks)',
    leetcodeSlug: 'my-calendar-i', leetcodeUrl: 'https://leetcode.com/problems/my-calendar-i/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Warm-up for interval booking before lazy interval trees.',
    skillDeveloped: 'Ordered map / interval overlap detection',
    hints: ['Use an ordered map / TreeMap to check neighboring intervals in O(log n).'],
    starterTemplateCpp: 'class MyCalendar {\npublic:\n    MyCalendar() {}\n    bool book(int startTime, int endTime) {}\n};\n',
    starterTemplatePython: 'class MyCalendar:\n    def __init__(self): pass\n    def book(self, startTime: int, endTime: int) -> bool: pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_seg_b1', topicKey: 'dsa_adv_segment_tree_lazy', stage: 'B',
    title: 'My Calendar II',
    leetcodeSlug: 'my-calendar-ii', leetcodeUrl: 'https://leetcode.com/problems/my-calendar-ii/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'Sweep-line / Dynamic Segment Tree max-overlap <= 2.',
    skillDeveloped: 'Difference map / dynamic segment tree',
    hints: ['Maintain delta counts at endpoints or a dynamic lazy segment tree tracking max bookings.'],
    starterTemplateCpp: 'class MyCalendarTwo {\npublic:\n    MyCalendarTwo() {}\n    bool book(int startTime, int endTime) {}\n};\n',
    starterTemplatePython: 'class MyCalendarTwo:\n    def __init__(self): pass\n    def book(self, startTime: int, endTime: int) -> bool: pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_seg_c1', topicKey: 'dsa_adv_segment_tree_lazy', stage: 'C',
    title: 'My Calendar III (Max K-Booking)',
    leetcodeSlug: 'my-calendar-iii', leetcodeUrl: 'https://leetcode.com/problems/my-calendar-iii/',
    difficulty: 'Hard', estimatedMinutes: 35,
    whyThisTopic: 'Dynamic Segment Tree with lazy range-add + global range-max.',
    skillDeveloped: 'Dynamic sparse segment tree with lazy propagation',
    hints: ['Lazily allocate child nodes on [0, 1e9] and push lazy add tags down.'],
    starterTemplateCpp: 'class MyCalendarThree {\npublic:\n    MyCalendarThree() {}\n    int book(int startTime, int endTime) {}\n};\n',
    starterTemplatePython: 'class MyCalendarThree:\n    def __init__(self): pass\n    def book(self, startTime: int, endTime: int) -> int: pass\n',
    timeComplexity: 'O(log C) per book', spaceComplexity: 'O(N log C)'
  },
  {
    id: 'lc_seg_d1', topicKey: 'dsa_adv_segment_tree_lazy', stage: 'D',
    title: 'Range Module',
    leetcodeSlug: 'range-module', leetcodeUrl: 'https://leetcode.com/problems/range-module/',
    difficulty: 'Hard', estimatedMinutes: 50,
    whyThisTopic: 'Range assign (track/untrack) + range AND query using Dynamic Lazy Segment Tree.',
    skillDeveloped: 'Lazy range-assign propagation',
    hints: ['Each node tracks whether its entire interval is covered (bool) + lazy assign state.'],
    starterTemplateCpp: 'class RangeModule {\npublic:\n    RangeModule() {}\n    void addRange(int left, int right) {}\n    bool queryRange(int left, int right) {}\n    void removeRange(int left, int right) {}\n};\n',
    starterTemplatePython: 'class RangeModule:\n    def __init__(self): pass\n    def addRange(self, left: int, right: int) -> None: pass\n    def queryRange(self, left: int, right: int) -> bool: pass\n    def removeRange(self, left: int, right: int) -> None: pass\n',
    timeComplexity: 'O(log C)', spaceComplexity: 'O(Q log C)'
  },

  /* ═══════ dsa_adv_sparse_table_rmq ═══════ */
  {
    id: 'lc_rmq_a1', topicKey: 'dsa_adv_sparse_table_rmq', stage: 'A',
    title: 'Sliding Window Maximum (RMQ Intro)',
    leetcodeSlug: 'sliding-window-maximum', leetcodeUrl: 'https://leetcode.com/problems/sliding-window-maximum/',
    difficulty: 'Hard', estimatedMinutes: 30,
    whyThisTopic: 'Fixed-length RMQ solved in O(n) or via Sparse Table in O(n log n) build + O(1) query.',
    skillDeveloped: 'Idempotent range max query',
    hints: ['Build st[k][i] = max over [i, i + 2^k - 1] for O(1) range max.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> maxSlidingWindow(vector<int>& nums, int k) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxSlidingWindow(self, nums: list[int], k: int) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n) Sparse Table / O(n) deque', spaceComplexity: 'O(n log n)'
  },
  {
    id: 'lc_rmq_b1', topicKey: 'dsa_adv_sparse_table_rmq', stage: 'B',
    title: 'Max Value of Equation',
    leetcodeSlug: 'max-value-of-equation', leetcodeUrl: 'https://leetcode.com/problems/max-value-of-equation/',
    difficulty: 'Hard', estimatedMinutes: 35,
    whyThisTopic: 'Range max over sliding x-coordinate window.',
    skillDeveloped: 'Algebraic rewrite + sliding RMQ',
    hints: ['Rewrite yi + yj + |xi - xj| = (yj + xj) + (yi - xi) for xi < xj.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findMaxValueOfEquation(vector<vector<int>>& points, int k) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findMaxValueOfEquation(self, points: list[list[int]], k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_rmq_c1', topicKey: 'dsa_adv_sparse_table_rmq', stage: 'C',
    title: 'Maximum Number of Robots Within Budget',
    leetcodeSlug: 'maximum-number-of-robots-within-budget', leetcodeUrl: 'https://leetcode.com/problems/maximum-number-of-robots-within-budget/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Two pointers + O(1) range max query on chargeTimes.',
    skillDeveloped: 'Monotonic RMQ + prefix sum sliding window',
    hints: ['Cost = max(chargeTimes[l..r]) + (r-l+1)*sum(runningCosts[l..r]).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maximumRobots(vector<int>& chargeTimes, vector<int>& runningCosts, long long budget) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maximumRobots(self, chargeTimes: list[int], runningCosts: list[int], budget: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_rmq_d1', topicKey: 'dsa_adv_sparse_table_rmq', stage: 'D',
    title: 'Find a Value of a Mysterious Function Closest to Target',
    leetcodeSlug: 'find-a-value-of-a-mysterious-function-closest-to-target', leetcodeUrl: 'https://leetcode.com/problems/find-a-value-of-a-mysterious-function-closest-to-target/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Idempotent bitwise AND range queries — Sparse Table or O(30n) distinct-AND-set.',
    skillDeveloped: 'Idempotent range AND + binary search',
    hints: ['Range AND is monotonic as r increases; use Sparse Table + binary search or distinct AND set.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int closestToTarget(vector<int>& arr, int target) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def closestToTarget(self, arr: list[int], target: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n log n)'
  },

  /* ═══════ dsa_adv_sqrt_offline_queries ═══════ */
  {
    id: 'lc_sqrt_a1', topicKey: 'dsa_adv_sqrt_offline_queries', stage: 'A',
    title: 'Range Frequency Queries',
    leetcodeSlug: 'range-frequency-queries', leetcodeUrl: 'https://leetcode.com/problems/range-frequency-queries/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Compare offline Mo / sqrt blocks vs index-list binary search.',
    skillDeveloped: 'Value-to-sorted-indices binary search / offline blocks',
    hints: ['Store sorted occurrence indices per value and use lower_bound / upper_bound.'],
    starterTemplateCpp: 'class RangeFreqQuery {\npublic:\n    RangeFreqQuery(vector<int>& arr) {}\n    int query(int left, int right, int value) {}\n};\n',
    starterTemplatePython: 'class RangeFreqQuery:\n    def __init__(self, arr: list[int]): pass\n    def query(self, left: int, right: int, value: int) -> int: pass\n',
    timeComplexity: 'O(log n) query', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_sqrt_b1', topicKey: 'dsa_adv_sqrt_offline_queries', stage: 'B',
    title: 'Online Majority Element In Subarray',
    leetcodeSlug: 'online-majority-element-in-subarray', leetcodeUrl: 'https://leetcode.com/problems/online-majority-element-in-subarray/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Heavy-light / sqrt threshold decomposition (freq >= B vs < B).',
    skillDeveloped: 'Sqrt frequency threshold splitting / random sampling + binary search',
    hints: ['Either sample 20 random indices in [l, r] and check count via binary search, or split heavy/light elements by sqrt(N).'],
    starterTemplateCpp: 'class MajorityChecker {\npublic:\n    MajorityChecker(vector<int>& arr) {}\n    int query(int left, int right, int threshold) {}\n};\n',
    starterTemplatePython: 'class MajorityChecker:\n    def __init__(self, arr: list[int]): pass\n    def query(self, left: int, right: int, threshold: int) -> int: pass\n',
    timeComplexity: 'O(K log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_sqrt_c1', topicKey: 'dsa_adv_sqrt_offline_queries', stage: 'C',
    title: 'XOR After Range Multiplication Queries / Closest Room (Offline)',
    leetcodeSlug: 'closest-room', leetcodeUrl: 'https://leetcode.com/problems/closest-room/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Offline query sorting by minSize + ordered set insertion.',
    skillDeveloped: 'Offline sorting + ordered set lower_bound',
    hints: ['Sort rooms and queries by size descending; insert qualifying room IDs into a set.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> closestRoom(vector<vector<int>>& rooms, vector<vector<int>>& queries) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def closestRoom(self, rooms: list[list[int]], queries: list[list[int]]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O((N+Q) log N)', spaceComplexity: 'O(N+Q)'
  },
  {
    id: 'lc_sqrt_d1', topicKey: 'dsa_adv_sqrt_offline_queries', stage: 'D',
    title: 'Threshold Majority Queries (Minimum Interval to Include Each Query)',
    leetcodeSlug: 'minimum-interval-to-include-each-query', leetcodeUrl: 'https://leetcode.com/problems/minimum-interval-to-include-each-query/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Offline sweep-line over sorted queries with min-heap.',
    skillDeveloped: 'Offline query sweep + lazy deletion min-heap',
    hints: ['Sort intervals by left and queries by value; push active intervals into min-heap by length.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> minInterval(vector<vector<int>>& intervals, vector<int>& queries) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def minInterval(self, intervals: list[list[int]], queries: list[int]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O((N+Q) log N)', spaceComplexity: 'O(N+Q)'
  },

  /* ═══════ dsa_adv_ordered_sets_dsu_apps ═══════ */
  {
    id: 'lc_oset_a1', topicKey: 'dsa_adv_ordered_sets_dsu_apps', stage: 'A',
    title: 'Contains Duplicate III',
    leetcodeSlug: 'contains-duplicate-iii', leetcodeUrl: 'https://leetcode.com/problems/contains-duplicate-iii/',
    difficulty: 'Hard', estimatedMinutes: 30,
    whyThisTopic: 'Sliding window ordered set `lower_bound(x - valueDiff)`.',
    skillDeveloped: 'Ordered set window range check',
    hints: ['Maintain a sliding set of size indexDiff; check if lower_bound(num - valueDiff) <= num + valueDiff.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool containsNearbyAlmostDuplicate(vector<int>& nums, int indexDiff, int valueDiff) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def containsNearbyAlmostDuplicate(self, nums: list[int], indexDiff: int, valueDiff: int) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log k)', spaceComplexity: 'O(k)'
  },
  {
    id: 'lc_oset_b1', topicKey: 'dsa_adv_ordered_sets_dsu_apps', stage: 'B',
    title: 'Data Stream as Disjoint Intervals',
    leetcodeSlug: 'data-stream-as-disjoint-intervals', leetcodeUrl: 'https://leetcode.com/problems/data-stream-as-disjoint-intervals/',
    difficulty: 'Hard', estimatedMinutes: 35,
    whyThisTopic: 'Maintains merged intervals dynamically with an ordered map.',
    skillDeveloped: 'Ordered map interval merging',
    hints: ['Use std::map<start, end> and check adjacent intervals on addNum.'],
    starterTemplateCpp: 'class SummaryRanges {\npublic:\n    SummaryRanges() {}\n    void addNum(int value) {}\n    vector<vector<int>> getIntervals() {}\n};\n',
    starterTemplatePython: 'class SummaryRanges:\n    def __init__(self): pass\n    def addNum(self, value: int) -> None: pass\n    def getIntervals(self) -> list[list[int]]: pass\n',
    timeComplexity: 'O(log n) addNum', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_oset_c1', topicKey: 'dsa_adv_ordered_sets_dsu_apps', stage: 'C',
    title: 'Smallest String With Swaps',
    leetcodeSlug: 'smallest-string-with-swaps', leetcodeUrl: 'https://leetcode.com/problems/smallest-string-with-swaps/',
    difficulty: 'Medium', estimatedMinutes: 30,
    whyThisTopic: 'DSU equivalence classes + per-component character sorting.',
    skillDeveloped: 'DSU component grouping',
    hints: ['Indices in the same DSU component can be arbitrarily permuted; sort characters inside each component.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    string smallestStringWithSwaps(string s, vector<vector<int>>& pairs) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def smallestStringWithSwaps(self, s: str, pairs: list[list[int]]) -> str:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_oset_d1', topicKey: 'dsa_adv_ordered_sets_dsu_apps', stage: 'D',
    title: 'Checking Existence of Edge Length Limited Paths',
    leetcodeSlug: 'checking-existence-of-edge-length-limited-paths', leetcodeUrl: 'https://leetcode.com/problems/checking-existence-of-edge-length-limited-paths/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Offline Kruskal-style DSU sorted by edge weight.',
    skillDeveloped: 'Offline DSU connectivity under weight threshold',
    hints: ['Sort edges by weight and queries by limit; union edges < limit before answering each query.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<bool> distanceLimitedPathsExist(int n, vector<vector<int>>& edgeList, vector<vector<int>>& queries) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def distanceLimitedPathsExist(self, n: int, edgeList: list[list[int]], queries: list[list[int]]) -> list[bool]:\n        # TODO\n        pass\n',
    timeComplexity: 'O((E+Q) log(E+Q))', spaceComplexity: 'O(N+Q)'
  },

  /* ═══════ dsa_math_number_theory_geometry ═══════ */
  {
    id: 'lc_nt_a1', topicKey: 'dsa_math_number_theory_geometry', stage: 'A',
    title: 'Count Primes (Sieve of Eratosthenes)',
    leetcodeSlug: 'count-primes', leetcodeUrl: 'https://leetcode.com/problems/count-primes/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Classic O(n log log n) Sieve of Eratosthenes.',
    skillDeveloped: 'Sieve marking from i*i',
    hints: ['Mark multiples starting from i*i up to n-1.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int countPrimes(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countPrimes(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log log n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_nt_b1', topicKey: 'dsa_math_number_theory_geometry', stage: 'B',
    title: 'Valid Square',
    leetcodeSlug: 'valid-square', leetcodeUrl: 'https://leetcode.com/problems/valid-square/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Integer squared-distance geometry avoiding floating-point precision bugs.',
    skillDeveloped: 'Integer squared-distance geometric invariants',
    hints: ['Compute all 6 pairwise squared distances; a valid square has 4 equal non-zero sides and 2 equal diagonals.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool validSquare(vector<int>& p1, vector<int>& p2, vector<int>& p3, vector<int>& p4) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def validSquare(self, p1: list[int], p2: list[int], p3: list[int], p4: list[int]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(1)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_nt_c1', topicKey: 'dsa_math_number_theory_geometry', stage: 'C',
    title: 'Max Points on a Line',
    leetcodeSlug: 'max-points-on-a-line', leetcodeUrl: 'https://leetcode.com/problems/max-points-on-a-line/',
    difficulty: 'Hard', estimatedMinutes: 35,
    whyThisTopic: 'Exact rational slopes via GCD reduction instead of float division.',
    skillDeveloped: 'GCD-normalized slope hashing',
    hints: ['Normalize (dx, dy) by dividing both by gcd(|dx|, |dy|) and fixing sign.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int maxPoints(vector<vector<int>>& points) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def maxPoints(self, points: list[list[int]]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n²)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_nt_d1', topicKey: 'dsa_math_number_theory_geometry', stage: 'D',
    title: 'Erect the Fence (Convex Hull)',
    leetcodeSlug: 'erect-the-fence', leetcodeUrl: 'https://leetcode.com/problems/erect-the-fence/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Monotone Chain Convex Hull with cross-product orientation.',
    skillDeveloped: '2D cross product orientation + Andrew monotone chain',
    hints: ['Sort points by (x, y) and build lower and upper hulls using cross product.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> outerTrees(vector<vector<int>>& trees) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def outerTrees(self, trees: list[list[int]]) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_math_gcd_extended_euclid ═══════ */
  {
    id: 'lc_gcd_a1', topicKey: 'dsa_math_gcd_extended_euclid', stage: 'A',
    title: 'Find Greatest Common Divisor of Array',
    leetcodeSlug: 'find-greatest-common-divisor-of-array', leetcodeUrl: 'https://leetcode.com/problems/find-greatest-common-divisor-of-array/',
    difficulty: 'Easy', estimatedMinutes: 10,
    whyThisTopic: 'Basic Euclidean GCD warmup.',
    skillDeveloped: 'Euclidean algorithm',
    hints: ['Find min and max of nums, then return gcd(minVal, maxVal).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int findGCD(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findGCD(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n + log M)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_gcd_b1', topicKey: 'dsa_math_gcd_extended_euclid', stage: 'B',
    title: 'Water and Jug Problem (Bezout Identity)',
    leetcodeSlug: 'water-and-jug-problem', leetcodeUrl: 'https://leetcode.com/problems/water-and-jug-problem/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: "Direct application of Bézout's Identity: ax + by = z iff z % gcd(a, b) == 0.",
    skillDeveloped: "Bézout's identity feasibility check",
    hints: ['Target is measurable iff target <= x + y and target % gcd(x, y) == 0.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool canMeasureWater(int x, int y, int target) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def canMeasureWater(self, x: int, y: int, target: int) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log(min(x,y)))', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_gcd_c1', topicKey: 'dsa_math_gcd_extended_euclid', stage: 'C',
    title: 'X of a Kind in a Deck of Cards',
    leetcodeSlug: 'x-of-a-kind-in-a-deck-of-cards', leetcodeUrl: 'https://leetcode.com/problems/x-of-a-kind-in-a-deck-of-cards/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Array-wide GCD over frequency counts.',
    skillDeveloped: 'Multi-element GCD reduction',
    hints: ['Compute GCD of all card frequencies; return true iff overall GCD >= 2.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool hasGroupsSizeX(vector<int>& deck) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def hasGroupsSizeX(self, deck: list[int]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n log C)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_gcd_d1', topicKey: 'dsa_math_gcd_extended_euclid', stage: 'D',
    title: 'Check If It Is a Good Array',
    leetcodeSlug: 'check-if-it-is-a-good-array', leetcodeUrl: 'https://leetcode.com/problems/check-if-it-is-a-good-array/',
    difficulty: 'Hard', estimatedMinutes: 25,
    whyThisTopic: "Generalized Bézout's identity: linear combination equals 1 iff overall GCD == 1.",
    skillDeveloped: 'N-variable Bézout theorem',
    hints: ['Compute GCD across all elements; return true iff GCD == 1.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool isGoodArray(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def isGoodArray(self, nums: list[int]) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n + log M)', spaceComplexity: 'O(1)'
  },

  /* ═══════ dsa_math_modular_arithmetic ═══════ */
  {
    id: 'lc_mod_a1', topicKey: 'dsa_math_modular_arithmetic', stage: 'A',
    title: 'Super Pow (Modular Exponentiation)',
    leetcodeSlug: 'super-pow', leetcodeUrl: 'https://leetcode.com/problems/super-pow/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Modular exponentiation with huge digit-array exponent.',
    skillDeveloped: 'Modular power + digit-by-digit Horner rule',
    hints: ['a^[b1,b2] = (a^b1)^10 * a^b2 mod 1337.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int superPow(int a, vector<int>& b) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def superPow(self, a: int, b: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(len(b))', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_mod_b1', topicKey: 'dsa_math_modular_arithmetic', stage: 'B',
    title: 'Smallest Integer Divisible by K',
    leetcodeSlug: 'smallest-integer-divisible-by-k', leetcodeUrl: 'https://leetcode.com/problems/smallest-integer-divisible-by-k/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Modular remainder tracking + Pigeonhole Principle.',
    skillDeveloped: 'Incremental remainder update (rem * 10 + 1) % k',
    hints: ['If k % 2 == 0 or k % 5 == 0, impossible (-1). Otherwise loop at most k times.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int smallestRepunitDivByK(int k) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def smallestRepunitDivByK(self, k: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(k)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_mod_c1', topicKey: 'dsa_math_modular_arithmetic', stage: 'C',
    title: 'Count Good Numbers',
    leetcodeSlug: 'count-good-numbers', leetcodeUrl: 'https://leetcode.com/problems/count-good-numbers/',
    difficulty: 'Medium', estimatedMinutes: 20,
    whyThisTopic: 'Fast modular exponentiation for 5^even * 4^odd mod 1e9+7.',
    skillDeveloped: 'Binary exponentiation under 10^9+7',
    hints: ['Even positions = (n+1)/2 choices of 5; odd positions = n/2 choices of 4.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int countGoodNumbers(long long n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countGoodNumbers(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(log n)', spaceComplexity: 'O(1)'
  },
  {
    id: 'lc_mod_d1', topicKey: 'dsa_math_modular_arithmetic', stage: 'D',
    title: 'Fancy Sequence (Modular Inverse)',
    leetcodeSlug: 'fancy-sequence', leetcodeUrl: 'https://leetcode.com/problems/fancy-sequence/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: "Affine transformation composition + Fermat's Little Theorem modular inverse.",
    skillDeveloped: 'Modular inverse via modPow(a, MOD-2, MOD)',
    hints: ['Maintain global scale a and shift b; store (val - b) * inv(a) mod 1e9+7 on append.'],
    starterTemplateCpp: 'class Fancy {\npublic:\n    Fancy() {}\n    void append(int val) {}\n    void addAll(int inc) {}\n    void multAll(int m) {}\n    int getIndex(int idx) {}\n};\n',
    starterTemplatePython: 'class Fancy:\n    def __init__(self): pass\n    def append(self, val: int) -> None: pass\n    def addAll(self, inc: int) -> None: pass\n    def multAll(self, m: int) -> None: pass\n    def getIndex(self, idx: int) -> int: pass\n',
    timeComplexity: 'O(log MOD) append, O(1) others', spaceComplexity: 'O(n)'
  },

  /* ═══════ dsa_math_combinatorics_probability ═══════ */
  {
    id: 'lc_comb_a1', topicKey: 'dsa_math_combinatorics_probability', stage: 'A',
    title: "Pascal's Triangle (nCr)",
    leetcodeSlug: 'pascals-triangle', leetcodeUrl: 'https://leetcode.com/problems/pascals-triangle/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Visualizing binomial coefficients C(n, k) = C(n-1, k-1) + C(n-1, k).',
    skillDeveloped: 'Pascal recurrence construction',
    hints: ['Each interior element is the sum of the two elements directly above it.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> generate(int numRows) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def generate(self, numRows: int) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n²)', spaceComplexity: 'O(n²)'
  },
  {
    id: 'lc_comb_b1', topicKey: 'dsa_math_combinatorics_probability', stage: 'B',
    title: 'Unique Binary Search Trees (Catalan Numbers)',
    leetcodeSlug: 'unique-binary-search-trees', leetcodeUrl: 'https://leetcode.com/problems/unique-binary-search-trees/',
    difficulty: 'Medium', estimatedMinutes: 25,
    whyThisTopic: 'Nth Catalan number recurrence.',
    skillDeveloped: 'Catalan number DP / closed-form C(2n,n)/(n+1)',
    hints: ['G(n) = sum_{i=1..n} G(i-1) * G(n-i).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int numTrees(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def numTrees(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n²) or O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_comb_c1', topicKey: 'dsa_math_combinatorics_probability', stage: 'C',
    title: 'Number of Ways to Reorder Array to Get Same BST',
    leetcodeSlug: 'number-of-ways-to-reorder-array-to-get-same-bst', leetcodeUrl: 'https://leetcode.com/problems/number-of-ways-to-reorder-array-to-get-same-bst/',
    difficulty: 'Hard', estimatedMinutes: 40,
    whyThisTopic: 'Interleaving left and right subtree insertions via C(L+R, L).',
    skillDeveloped: 'Combinatorial tree interleaving + Pascal table mod 1e9+7',
    hints: ['ways(arr) = C(L + R, L) * ways(left) * ways(right) mod 1e9+7; subtract 1 at the top.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int numOfWays(vector<int>& nums) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def numOfWays(self, nums: list[int]) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n²)', spaceComplexity: 'O(n²)'
  },
  {
    id: 'lc_comb_d1', topicKey: 'dsa_math_combinatorics_probability', stage: 'D',
    title: 'Count All Valid Pickup and Delivery Options',
    leetcodeSlug: 'count-all-valid-pickup-and-delivery-options', leetcodeUrl: 'https://leetcode.com/problems/count-all-valid-pickup-and-delivery-options/',
    difficulty: 'Hard', estimatedMinutes: 30,
    whyThisTopic: 'Permutations with ordering constraints: (2n)! / 2^n.',
    skillDeveloped: 'Multiplicative combinatorics mod 1e9+7',
    hints: ['At step i, there are 2i-1 slots for Pi and i*(2i-1) choices for (Pi, Di).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    int countOrders(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countOrders(self, n: int) -> int:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(1)'
  },

  /* ═══════ dsa_math_bitmask_subsets_tricks ═══════ */
  {
    id: 'lc_bmask_a1', topicKey: 'dsa_math_bitmask_subsets_tricks', stage: 'A',
    title: 'Counting Bits',
    leetcodeSlug: 'counting-bits', leetcodeUrl: 'https://leetcode.com/problems/counting-bits/',
    difficulty: 'Easy', estimatedMinutes: 15,
    whyThisTopic: 'Bitmask DP: popcount(i) = popcount(i >> 1) + (i & 1).',
    skillDeveloped: 'Bit-shift DP recurrence',
    hints: ['dp[i] = dp[i >> 1] + (i & 1).'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> countBits(int n) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def countBits(self, n: int) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n)', spaceComplexity: 'O(n)'
  },
  {
    id: 'lc_bmask_b1', topicKey: 'dsa_math_bitmask_subsets_tricks', stage: 'B',
    title: 'Subsets (Bitmask Enumeration)',
    leetcodeSlug: 'subsets', leetcodeUrl: 'https://leetcode.com/problems/subsets/',
    difficulty: 'Medium', estimatedMinutes: 15,
    whyThisTopic: 'Iterating 0..(1<<n)-1 to enumerate all subsets.',
    skillDeveloped: 'Iterative bitmask subset generation',
    hints: ['For mask in 0..(1<<n)-1, include nums[i] iff (mask >> i) & 1.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<vector<int>> subsets(vector<int>& nums) {\n        // Bitmask approach\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def subsets(self, nums: list[int]) -> list[list[int]]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n * 2^n)', spaceComplexity: 'O(n * 2^n)'
  },
  {
    id: 'lc_bmask_c1', topicKey: 'dsa_math_bitmask_subsets_tricks', stage: 'C',
    title: 'Partition to K Equal Sum Subsets',
    leetcodeSlug: 'partition-to-k-equal-sum-subsets', leetcodeUrl: 'https://leetcode.com/problems/partition-to-k-equal-sum-subsets/',
    difficulty: 'Medium', estimatedMinutes: 35,
    whyThisTopic: 'Bitmask DP memoization over used-element mask.',
    skillDeveloped: 'Bitmask subset-sum DP',
    hints: ['dp[mask] stores current bucket remainder mod targetSum.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    bool canPartitionKSubsets(vector<int>& nums, int k) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def canPartitionKSubsets(self, nums: list[int], k: int) -> bool:\n        # TODO\n        pass\n',
    timeComplexity: 'O(n * 2^n)', spaceComplexity: 'O(2^n)'
  },
  {
    id: 'lc_bmask_d1', topicKey: 'dsa_math_bitmask_subsets_tricks', stage: 'D',
    title: 'Number of Valid Words for Each Puzzle (Submask Iteration)',
    leetcodeSlug: 'number-of-valid-words-for-each-puzzle', leetcodeUrl: 'https://leetcode.com/problems/number-of-valid-words-for-each-puzzle/',
    difficulty: 'Hard', estimatedMinutes: 45,
    whyThisTopic: 'Submask enumeration `for (int sub = mask; sub; sub = (sub - 1) & mask)`.',
    skillDeveloped: 'Submask enumeration trick in O(2^6) per puzzle',
    hints: ['Represent each word as a 26-bit mask in a frequency map; enumerate submasks of each 7-char puzzle.'],
    starterTemplateCpp: 'class Solution {\npublic:\n    vector<int> findNumOfValidWords(vector<string>& words, vector<string>& puzzles) {\n        // TODO\n    }\n};\n',
    starterTemplatePython: 'class Solution:\n    def findNumOfValidWords(self, words: list[str], puzzles: list[str]) -> list[int]:\n        # TODO\n        pass\n',
    timeComplexity: 'O(W + P * 2^6)', spaceComplexity: 'O(W)'
  }
];
