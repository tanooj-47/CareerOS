/**
 * Curated learning resources per topic key — 2–5 entries each.
 * Fields: url (string), title (string), type ('video'|'article'|'book'|'interactive'|'docs'),
 *         level ('Beginner'|'Intermediate'|'Advanced'), description (string)
 */
export const TOPIC_RESOURCES = {
  /* ═══════════════ DSA ═══════════════ */
  dsa_complexity_foundations: [
    { url: 'https://www.khanacademy.org/computing/computer-science/algorithms/asymptotic-notation/a/asymptotic-notation', title: 'Asymptotic Notation — Khan Academy', type: 'article', level: 'Beginner', description: 'Visual, step-by-step intro to Big-O, Theta, Omega with examples.' },
    { url: 'https://cp-algorithms.com/algebra/complexity.html', title: 'Time & Space Complexity — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Covers amortized analysis, recurrence relations, and Master Theorem.' },
    { url: 'https://www.geeksforgeeks.org/analysis-of-algorithms-set-1-asymptotic-analysis/', title: 'GFG: Asymptotic Analysis Series', type: 'article', level: 'Beginner', description: 'Multi-part series covering Big-O, Best/Average/Worst case analysis.' },
    { url: 'https://visualgo.net/en/sorting', title: 'VisuAlgo: Complexity Visualized', type: 'interactive', level: 'Beginner', description: 'Visual animations correlating algorithm steps to complexity growth.' }
  ],
  dsa_arrays_prefix_two_pointers: [
    { url: 'https://leetcode.com/explore/learn/card/array-and-string/', title: 'LeetCode Explore: Arrays & Strings', type: 'interactive', level: 'Beginner', description: 'Guided card with curated problems on prefix sums and two pointers.' },
    { url: 'https://cp-algorithms.com/sequences/prefix-sums.html', title: 'Prefix Sums — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Range-sum query, 2D prefix sums, difference arrays.' },
    { url: 'https://www.geeksforgeeks.org/two-pointers-technique/', title: 'Two Pointers Technique — GFG', type: 'article', level: 'Beginner', description: 'Explains shrinking window, opposite-direction and fast/slow pointer patterns.' }
  ],
  dsa_arrays_kadane_matrix_bsa: [
    { url: 'https://cp-algorithms.com/sequences/maximum-subarray.html', title: "Kadane's Algorithm — CP-Algorithms", type: 'article', level: 'Intermediate', description: "Derivation and extensions of Kadane's algorithm including 2D max subarray." },
    { url: 'https://www.geeksforgeeks.org/binary-search/', title: 'Binary Search on Answers — GFG', type: 'article', level: 'Intermediate', description: 'Covers monotonic predicate, search space reduction, and floating-point BS.' },
    { url: 'https://leetcode.com/explore/learn/card/binary-search/', title: 'LeetCode Explore: Binary Search', type: 'interactive', level: 'Beginner', description: 'Structured card: left-bound, right-bound, and rotated-array patterns.' }
  ],
  dsa_strings_core_rolling_hash: [
    { url: 'https://cp-algorithms.com/string/string-hashing.html', title: 'String Hashing — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Polynomial rolling hash, anti-collision tricks, double-hashing.' },
    { url: 'https://www.geeksforgeeks.org/string-data-structure/', title: 'String Fundamentals — GFG', type: 'article', level: 'Beginner', description: 'Character arrays, substring operations, ASCII tricks, anagram detection.' },
    { url: 'https://leetcode.com/explore/learn/card/array-and-string/', title: 'LeetCode Explore: String Techniques', type: 'interactive', level: 'Beginner', description: 'Sliding window on strings, palindrome checks, substring problems.' }
  ],
  dsa_strings_kmp_z_trie: [
    { url: 'https://cp-algorithms.com/string/prefix-function.html', title: 'KMP Prefix Function — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Failure function derivation, O(n) pattern search, border arrays.' },
    { url: 'https://cp-algorithms.com/string/z-function.html', title: 'Z-Function — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Z-array construction and applications to pattern matching.' },
    { url: 'https://cp-algorithms.com/string/trie.html', title: 'Trie Data Structure — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Insert, search, prefix queries, compressed tries.' }
  ],
  dsa_searching_sorting: [
    { url: 'https://visualgo.net/en/sorting', title: 'VisuAlgo: Sorting Algorithms', type: 'interactive', level: 'Beginner', description: 'Animated comparisons of Merge, Quick, Heap, Counting, Radix sort.' },
    { url: 'https://cp-algorithms.com/algebra/sorting.html', title: 'Sorting Algorithms — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Analysis of comparison-based lower bound, Merge/Quick sort internals.' },
    { url: 'https://www.geeksforgeeks.org/sorting-algorithms/', title: 'GFG Sorting Mega Article', type: 'article', level: 'Beginner', description: 'All major sorts with code, stability analysis and when to use each.' }
  ],
  dsa_linked_lists: [
    { url: 'https://leetcode.com/explore/learn/card/linked-list/', title: 'LeetCode Explore: Linked List', type: 'interactive', level: 'Beginner', description: 'Singly/Doubly lists, sentinel nodes, Floyd cycle detection.' },
    { url: 'https://www.geeksforgeeks.org/data-structures/linked-list/', title: 'GFG: Linked List Articles', type: 'article', level: 'Beginner', description: 'Reversal, merge sort, detect & remove cycles, intersection.' },
    { url: 'https://visualgo.net/en/list', title: 'VisuAlgo: Linked List', type: 'interactive', level: 'Beginner', description: 'Visual step-through of insert, delete, search and reverse operations.' }
  ],
  dsa_stacks_queues_monotonic: [
    { url: 'https://leetcode.com/explore/learn/card/queue-stack/', title: 'LeetCode Explore: Queue & Stack', type: 'interactive', level: 'Beginner', description: 'BFS with queue, DFS with stack, circular queue implementation.' },
    { url: 'https://cp-algorithms.com/data_structures/stack_queue_modification.html', title: 'Monotonic Stack/Queue — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Sliding-window max/min, next greater element, largest rectangle.' },
    { url: 'https://www.geeksforgeeks.org/monotonic-stack/', title: 'Monotonic Stack Patterns — GFG', type: 'article', level: 'Intermediate', description: 'Next Greater Element I & II, trap rainwater, stock span.' }
  ],
  dsa_hashing: [
    { url: 'https://cp-algorithms.com/data_structures/hash-map.html', title: 'Hash Maps — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Collision resolution, chaining vs open-addressing, load factor.' },
    { url: 'https://leetcode.com/explore/learn/card/hash-table/', title: 'LeetCode Explore: Hash Table', type: 'interactive', level: 'Beginner', description: 'Design hash set/map, two-sum, group anagrams, word frequency.' },
    { url: 'https://www.geeksforgeeks.org/hashing-data-structure/', title: 'GFG: Hashing Series', type: 'article', level: 'Beginner', description: 'Hash functions, collision handling and competitive-programming tricks.' }
  ],
  dsa_recursion_backtracking: [
    { url: 'https://leetcode.com/explore/learn/card/recursion-i/', title: 'LeetCode Explore: Recursion I', type: 'interactive', level: 'Beginner', description: 'Recurrence, memoization intro, reverse string, Pascal triangle.' },
    { url: 'https://leetcode.com/explore/learn/card/recursion-ii/', title: 'LeetCode Explore: Recursion II', type: 'interactive', level: 'Intermediate', description: 'Divide & conquer, backtracking, permutations, N-Queens.' },
    { url: 'https://cp-algorithms.com/combinatorics/backtracking.html', title: 'Backtracking Theory — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'State-space pruning, constraint propagation, search order tuning.' }
  ],
  dsa_trees_core: [
    { url: 'https://leetcode.com/explore/learn/card/data-structure-tree/', title: 'LeetCode Explore: Binary Tree', type: 'interactive', level: 'Beginner', description: 'BFS level-order, DFS pre/in/post-order, path sums, symmetric check.' },
    { url: 'https://visualgo.net/en/bst', title: 'VisuAlgo: Binary Trees & BST', type: 'interactive', level: 'Beginner', description: 'Visual insert, delete, search, traversals for binary trees.' },
    { url: 'https://cp-algorithms.com/graph/depth-first-search.html', title: 'Tree DFS Techniques — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'DFS traversal, subtree sizes, re-rooting, Euler tour.' }
  ],
  dsa_bst_lca_binary_lifting: [
    { url: 'https://cp-algorithms.com/graph/lca.html', title: 'LCA: Binary Lifting — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Sparse table ancestor queries, O(n log n) preprocessing, O(log n) per query.' },
    { url: 'https://cp-algorithms.com/graph/lca_farachcoltonbender.html', title: 'LCA: Farach-Colton & Bender — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Optimal O(n) LCA preprocessing, Euler tour + RMQ approach.' },
    { url: 'https://www.geeksforgeeks.org/binary-search-tree-set-1-search-and-insertion/', title: 'BST Fundamentals — GFG', type: 'article', level: 'Beginner', description: 'Insert, search, delete in BST, inorder successor/predecessor.' }
  ],
  dsa_heaps: [
    { url: 'https://cp-algorithms.com/data_structures/heap_operations.html', title: 'Heap Operations — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Heapify, extract-min, decrease-key, heap sort analysis.' },
    { url: 'https://leetcode.com/explore/learn/card/heap/', title: 'LeetCode Explore: Heap', type: 'interactive', level: 'Intermediate', description: 'Top-K elements, kth largest, merge K sorted lists, sliding window median.' },
    { url: 'https://visualgo.net/en/heap', title: 'VisuAlgo: Heap', type: 'interactive', level: 'Beginner', description: 'Visual min/max heap operations and heap sort animation.' }
  ],
  dsa_greedy: [
    { url: 'https://cp-algorithms.com/greedy/index.html', title: 'Greedy Algorithms — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Exchange argument proofs, interval scheduling, fractional knapsack.' },
    { url: 'https://www.geeksforgeeks.org/greedy-algorithms/', title: 'GFG: Greedy Algorithm Collection', type: 'article', level: 'Intermediate', description: 'Activity selection, Huffman coding, job sequencing, coin change greedy.' }
  ],
  dsa_graphs_traversals_topo: [
    { url: 'https://cp-algorithms.com/graph/breadth-first-search.html', title: 'BFS — CP-Algorithms', type: 'article', level: 'Beginner', description: 'BFS shortest path in unweighted graphs, 0-1 BFS, multi-source BFS.' },
    { url: 'https://cp-algorithms.com/graph/topological-sort.html', title: 'Topological Sort — CP-Algorithms', type: 'article', level: 'Intermediate', description: "Kahn's BFS topo sort, DFS-based topo sort, cycle detection in DAGs." },
    { url: 'https://visualgo.net/en/dfsbfs', title: 'VisuAlgo: Graph Traversals', type: 'interactive', level: 'Beginner', description: 'Animated BFS and DFS on directed and undirected graphs.' }
  ],
  dsa_graphs_shortest_paths_mst: [
    { url: 'https://cp-algorithms.com/graph/dijkstra.html', title: "Dijkstra's Algorithm — CP-Algorithms", type: 'article', level: 'Intermediate', description: 'Priority-queue Dijkstra, proof of correctness, negative-edge warning.' },
    { url: 'https://cp-algorithms.com/graph/bellman_ford.html', title: 'Bellman-Ford — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Negative cycle detection, SPFA optimization, difference constraints.' },
    { url: 'https://cp-algorithms.com/graph/mst_kruskal.html', title: "Kruskal's MST — CP-Algorithms", type: 'article', level: 'Intermediate', description: "Kruskal with DSU, Prim's with priority queue, Borůvka's algorithm." }
  ],
  dsa_graphs_dsu_bridges_scc: [
    { url: 'https://cp-algorithms.com/data_structures/disjoint_set_union.html', title: 'DSU (Union-Find) — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Union by rank, path compression, amortized O(α) analysis.' },
    { url: 'https://cp-algorithms.com/graph/bridge-searching.html', title: 'Bridges & Articulation Points — CP-Algorithms', type: 'article', level: 'Advanced', description: "Tarjan's bridge/cut-vertex DFS with tin/low values." },
    { url: 'https://cp-algorithms.com/graph/strongly-connected-components.html', title: 'SCCs: Tarjan & Kosaraju — CP-Algorithms', type: 'article', level: 'Advanced', description: "Tarjan's SCC algorithm, Kosaraju two-pass DFS, condensation DAG." }
  ],
  dsa_dp_1d_knapsack_lis: [
    { url: 'https://leetcode.com/explore/learn/card/dynamic-programming/', title: 'LeetCode Explore: Dynamic Programming', type: 'interactive', level: 'Intermediate', description: 'Top-down memoization vs bottom-up tabulation, climbing stairs to house robber.' },
    { url: 'https://cp-algorithms.com/dynamic_programming/knapsack.html', title: '0/1 Knapsack — CP-Algorithms', type: 'article', level: 'Intermediate', description: '0/1 knapsack, unbounded knapsack, fractional, optimizations.' },
    { url: 'https://cp-algorithms.com/sequences/longest-increasing-subsequence.html', title: 'LIS — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'O(n²) DP and O(n log n) patience sorting LIS with binary search.' }
  ],
  dsa_dp_2d_lcs_edit_grid_partition: [
    { url: 'https://cp-algorithms.com/string/edit-distance.html', title: 'Edit Distance (Levenshtein) — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'DP recurrence, space optimization, traceback alignment.' },
    { url: 'https://www.geeksforgeeks.org/longest-common-subsequence-dp-4/', title: 'LCS — GFG', type: 'article', level: 'Intermediate', description: 'LCS DP table, space-optimized version, reconstruction.' },
    { url: 'https://cp-algorithms.com/dynamic_programming/divide-and-conquer-dp.html', title: 'Divide & Conquer DP Optimization — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Optimal BST, 2D grid DP, partition DP with monotone optimization.' }
  ],
  dsa_dp_trees_graphs_bitmask: [
    { url: 'https://cp-algorithms.com/dynamic_programming/profile-dynamics.html', title: 'Bitmask DP — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Subset enumeration, Hamiltonian path, TSP, SOS DP.' },
    { url: 'https://codeforces.com/blog/entry/47094', title: 'Tree DP Tutorial — Codeforces', type: 'article', level: 'Advanced', description: 'Rerooting technique, DP on trees, subtree/path DP patterns.' }
  ],
  dsa_bit_manipulation: [
    { url: 'https://cp-algorithms.com/algebra/bit-manipulation.html', title: 'Bit Manipulation — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'XOR tricks, popcount, isolate lowest bit, power of 2 checks.' },
    { url: 'https://leetcode.com/explore/learn/card/bits/', title: 'LeetCode Explore: Bits', type: 'interactive', level: 'Intermediate', description: 'Single number, number of 1 bits, missing number, bitwise AND of range.' }
  ],
  dsa_advanced_range_queries: [
    { url: 'https://cp-algorithms.com/data_structures/segment_tree.html', title: 'Segment Tree — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Point update, range query, lazy propagation, persistent segment tree.' },
    { url: 'https://cp-algorithms.com/data_structures/fenwick.html', title: 'Fenwick Tree (BIT) — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Prefix sums in O(log n), range update, 2D BIT.' }
  ],
  dsa_adv_trie_prefix_xor: [
    { url: 'https://cp-algorithms.com/string/trie.html', title: 'Trie — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Insert, search, prefix count, delete, compressed trie.' },
    { url: 'https://codeforces.com/blog/entry/44351', title: 'XOR Trie — Codeforces Blog', type: 'article', level: 'Advanced', description: 'Binary trie for maximum XOR pair, offline XOR queries.' }
  ],
  dsa_adv_segment_tree_lazy: [
    { url: 'https://cp-algorithms.com/data_structures/segment_tree.html', title: 'Lazy Propagation Segment Tree — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Lazy tags, range assignment, range add, composite lazy operations.' },
    { url: 'https://codeforces.com/blog/entry/18051', title: 'Segment Tree Beats — Codeforces', type: 'article', level: 'Advanced', description: 'Ji Driver Segment Tree for range chmin/chmax + range sum queries.' }
  ],
  dsa_adv_sparse_table_rmq: [
    { url: 'https://cp-algorithms.com/data_structures/sparse-table.html', title: 'Sparse Table & RMQ — CP-Algorithms', type: 'article', level: 'Advanced', description: 'O(n log n) build, O(1) range minimum/maximum, idempotent functions.' }
  ],
  dsa_adv_sqrt_offline_queries: [
    { url: 'https://cp-algorithms.com/data_structures/sqrt_decomposition.html', title: 'Sqrt Decomposition — CP-Algorithms', type: 'article', level: 'Advanced', description: "Mo's algorithm, block decomposition for range queries, sqrt trick." }
  ],
  dsa_adv_ordered_sets_dsu_apps: [
    { url: 'https://cp-algorithms.com/data_structures/order_statistics_tree.html', title: 'Order Statistics Tree — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Policy-based tree, kth element, count less than x in O(log n).' },
    { url: 'https://cp-algorithms.com/data_structures/disjoint_set_union.html', title: 'DSU Applications — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Offline LCA, bipartite check, offline dynamic connectivity.' }
  ],
  dsa_math_number_theory_geometry: [
    { url: 'https://cp-algorithms.com/algebra/prime-sieve.html', title: 'Sieve of Eratosthenes — CP-Algorithms', type: 'article', level: 'Intermediate', description: "Linear sieve, segmented sieve, prime factorization, Euler's totient." },
    { url: 'https://cp-algorithms.com/geometry/basic-geometry.html', title: 'Computational Geometry Basics — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Cross product, convex hull, point-in-polygon, segment intersection.' }
  ],
  dsa_math_gcd_extended_euclid: [
    { url: 'https://cp-algorithms.com/algebra/euclid-algorithm.html', title: 'GCD & Extended Euclidean — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Euclidean algorithm, Bezout coefficients, linear Diophantine equations.' }
  ],
  dsa_math_modular_arithmetic: [
    { url: 'https://cp-algorithms.com/algebra/module-inverse.html', title: 'Modular Inverse — CP-Algorithms', type: 'article', level: 'Intermediate', description: "Fermat's little theorem, extended GCD inverse, modpow." },
    { url: 'https://cp-algorithms.com/algebra/chinese-remainder-theorem.html', title: 'CRT — CP-Algorithms', type: 'article', level: 'Advanced', description: 'Chinese Remainder Theorem, system of congruences, Garner algorithm.' }
  ],
  dsa_math_combinatorics_probability: [
    { url: 'https://cp-algorithms.com/combinatorics/binomial-coefficients.html', title: 'Binomial Coefficients — CP-Algorithms', type: 'article', level: 'Intermediate', description: "nCr modulo prime, Pascal's triangle, Lucas theorem." },
    { url: 'https://cp-algorithms.com/combinatorics/catalan-numbers.html', title: 'Catalan Numbers — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Catalan formula, ballot problem, 14 interpretations.' }
  ],
  dsa_math_bitmask_subsets_tricks: [
    { url: 'https://cp-algorithms.com/algebra/bit-manipulation.html', title: 'Bitmask & Subset Tricks — CP-Algorithms', type: 'article', level: 'Intermediate', description: 'Enumerate subsets of a mask, SOS DP, builtin popcount tricks.' }
  ],

  /* ═══════════════ CS FUNDAMENTALS ═══════════════ */
  cs_os_processes_threads_cpu: [
    { url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/', title: 'OSTEP: Operating Systems Three Easy Pieces', type: 'book', level: 'Beginner', description: 'Free textbook — Chapters on Processes, Threads, and CPU scheduling.' },
    { url: 'https://www.geeksforgeeks.org/operating-systems/', title: 'GFG Operating Systems', type: 'article', level: 'Beginner', description: 'Covers PCB, process states, scheduling algorithms with diagrams.' },
    { url: 'https://www.cs.uic.edu/~jbell/CourseNotes/OperatingSystems/', title: 'OS Course Notes — UIC', type: 'article', level: 'Intermediate', description: 'Detailed notes on scheduling policies, context switches, and thread models.' }
  ],
  cs_os_sync_mutex_deadlocks: [
    { url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/', title: 'OSTEP: Concurrency Section', type: 'book', level: 'Intermediate', description: 'Locks, Condition Variables, Semaphores and Deadlocks chapters.' },
    { url: 'https://en.cppreference.com/w/cpp/thread/scoped_lock', title: 'C++ std::scoped_lock Reference', type: 'docs', level: 'Intermediate', description: 'Deadlock-safe multi-mutex locking in modern C++.' }
  ],
  cs_os_virtual_memory_paging_fs: [
    { url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/', title: 'OSTEP: Memory Virtualisation', type: 'book', level: 'Intermediate', description: 'Paging, TLBs, Multi-level page tables, Swapping, VAX/VMS case study.' },
    { url: 'https://www.geeksforgeeks.org/page-replacement-algorithms-in-operating-systems/', title: 'Page Replacement Algorithms — GFG', type: 'article', level: 'Intermediate', description: 'FIFO, LRU, Optimal, Clock with Belady anomaly explanation.' }
  ],
  cs_dbms_relational_sql_normalization: [
    { url: 'https://www.mysqltutorial.org/mysql-basics/', title: 'MySQL Tutorial: SQL Basics', type: 'article', level: 'Beginner', description: 'SELECT, JOIN, GROUP BY, HAVING, subqueries with worked examples.' },
    { url: 'https://www.geeksforgeeks.org/normal-forms-in-dbms/', title: 'Normal Forms — GFG', type: 'article', level: 'Intermediate', description: '1NF through BCNF with examples and decomposition rules.' },
    { url: 'https://sqlzoo.net/', title: 'SQLZoo: Interactive SQL Practice', type: 'interactive', level: 'Beginner', description: 'Hands-on SQL exercises from basic SELECT to window functions.' }
  ],
  cs_dbms_indexing_acid_mvcc_nosql: [
    { url: 'https://use-the-index-luke.com/', title: 'Use The Index, Luke!', type: 'article', level: 'Intermediate', description: 'B-Tree internals, index-range scans, covering indexes, explain plan.' },
    { url: 'https://www.geeksforgeeks.org/acid-properties-in-dbms/', title: 'ACID Properties — GFG', type: 'article', level: 'Beginner', description: 'Atomicity, Consistency, Isolation, Durability with real examples.' },
    { url: 'https://www.mongodb.com/nosql-explained', title: 'NoSQL Explained — MongoDB', type: 'article', level: 'Beginner', description: 'Document, KV, Wide-Column, Graph databases and when to choose each.' }
  ],
  cs_cn_osi_tcp_udp_http_dns_tls: [
    { url: 'https://www.cloudflare.com/learning/network-layer/what-is-the-network-layer/', title: 'Cloudflare Learning: Networking', type: 'article', level: 'Beginner', description: 'OSI model, IP addressing, TCP vs UDP, DNS, TLS explained simply.' },
    { url: 'https://hpbn.co/', title: 'High Performance Browser Networking', type: 'book', level: 'Intermediate', description: 'Free book: TCP, TLS, HTTP/1–2–3, WebSockets, performance techniques.' },
    { url: 'https://www.geeksforgeeks.org/computer-network-tutorials/', title: 'GFG: Computer Networks', type: 'article', level: 'Beginner', description: 'Three-way handshake, DNS resolution, HTTP methods, TLS handshake steps.' }
  ],
  cs_oop_pillars_solid_patterns: [
    { url: 'https://refactoring.guru/design-patterns', title: 'Refactoring Guru: Design Patterns', type: 'article', level: 'Intermediate', description: 'All 23 GoF patterns with UML, C++ and Python examples.' },
    { url: 'https://www.geeksforgeeks.org/solid-principle-in-programming-understand-with-real-life-examples/', title: 'SOLID Principles — GFG', type: 'article', level: 'Beginner', description: 'Each SOLID principle explained with C++ code examples.' }
  ],
  cs_lang_cpp_memory_stl_js_py: [
    { url: 'https://en.cppreference.com/w/cpp', title: 'CppReference: Modern C++ Reference', type: 'docs', level: 'Intermediate', description: 'STL containers, smart pointers, move semantics, lambdas, ranges.' },
    { url: 'https://javascript.info/', title: 'javascript.info: The Modern JS Tutorial', type: 'article', level: 'Beginner', description: 'Closures, Promises, async/await, prototype chain, event loop.' }
  ],
  cs_se_sdlc_git_testing_rest_sec: [
    { url: 'https://git-scm.com/book/en/v2', title: 'Pro Git — Free Book', type: 'book', level: 'Beginner', description: 'Branching, merging, rebasing, cherry-pick, bisect.' },
    { url: 'https://restfulapi.net/', title: 'RESTful API Design Guide', type: 'article', level: 'Beginner', description: 'Resource naming, idempotency, versioning, status codes, pagination.' }
  ],

  /* ═══════════════ SYSTEM DESIGN ═══════════════ */
  sd_foundations_requirements_cap_tradeoffs: [
    { url: 'https://dataintensive.net/', title: 'Designing Data-Intensive Applications — Kleppmann', type: 'book', level: 'Intermediate', description: 'CAP, PACELC, replication, sharding, stream processing — the definitive reference.' },
    { url: 'https://www.youtube.com/@ByteByteGo', title: 'ByteByteGo YouTube Channel', type: 'video', level: 'Beginner', description: 'Visual system design videos: CAP, latency numbers, back-of-envelope estimation.' },
    { url: 'https://github.com/donnemartin/system-design-primer', title: 'System Design Primer — GitHub', type: 'article', level: 'Beginner', description: 'Comprehensive open-source guide with CAP, scalability, design question answers.' }
  ],
  sd_networking_lb_gateway_microservices: [
    { url: 'https://www.nginx.com/resources/glossary/reverse-proxy-vs-load-balancer/', title: 'NGINX: Reverse Proxy vs Load Balancer', type: 'article', level: 'Beginner', description: 'L4 vs L7 load balancing, sticky sessions, health checks.' },
    { url: 'https://microservices.io/', title: 'Microservices.io — Chris Richardson', type: 'article', level: 'Intermediate', description: 'Microservices patterns: API Gateway, service discovery, saga, CQRS.' }
  ],
  sd_data_sql_nosql_sharding_caching_queues: [
    { url: 'https://dataintensive.net/', title: 'DDIA: Replication & Partitioning', type: 'book', level: 'Intermediate', description: 'Chapters 5–6: single/multi-leader replication, partitioning strategies.' },
    { url: 'https://redis.io/learn', title: 'Redis Learn: Caching Patterns', type: 'docs', level: 'Intermediate', description: 'Cache-aside, write-through, write-behind, TTL and eviction policies.' }
  ],
  sd_distributed_consensus_locks_idempotency_resilience: [
    { url: 'https://raft.github.io/', title: 'The Raft Consensus Algorithm', type: 'interactive', level: 'Advanced', description: 'Interactive Raft visualization: leader election, log replication, safety.' },
    { url: 'https://martinfowler.com/articles/patterns-of-distributed-systems/', title: 'Patterns of Distributed Systems — Fowler', type: 'article', level: 'Advanced', description: 'WAL, Replicated Log, Two-Phase Commit, Saga, Circuit Breaker patterns.' }
  ],
  sd_patterns_cdn_storage_search_notifications_obs_auth: [
    { url: 'https://www.cloudflare.com/learning/cdn/what-is-a-cdn/', title: 'Cloudflare: What Is a CDN?', type: 'article', level: 'Beginner', description: 'Edge caching, PoP distribution, CDN for static assets and streaming.' },
    { url: 'https://elasticsearch-tutorial.readthedocs.io/en/latest/', title: 'Elasticsearch Concepts', type: 'article', level: 'Intermediate', description: 'Inverted index, shards/replicas, full-text search, aggregations.' }
  ],
  sd_case_url_shortener_rate_limiter: [
    { url: 'https://github.com/donnemartin/system-design-primer', title: 'System Design Primer: URL Shortener', type: 'article', level: 'Intermediate', description: 'Base62 encoding, hash collisions, 301 vs 302 redirect, analytics.' }
  ],
  sd_case_notification_chat_files: [
    { url: 'https://www.youtube.com/@ByteByteGo', title: 'ByteByteGo: Design a Chat System', type: 'video', level: 'Intermediate', description: 'WebSocket vs long-polling, message storage, presence system.' }
  ],
  sd_case_feed_ecommerce_streaming_ride_scheduler: [
    { url: 'https://s2geometry.io/', title: 'Google S2 Geometry Library', type: 'docs', level: 'Advanced', description: 'Hierarchical geospatial cells for ride-hailing geo-queries.' },
    { url: 'https://dataintensive.net/', title: 'DDIA: Stream Processing', type: 'book', level: 'Advanced', description: 'Kafka, event sourcing, CDC, exactly-once delivery in distributed systems.' }
  ]
};
