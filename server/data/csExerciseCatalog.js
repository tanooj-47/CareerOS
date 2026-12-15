/**
 * CS Fundamentals Progressive Practice Catalog.
 * Covers all 9 CS curriculum topics across 6 interactive formats:
 * - mcq: Multiple Choice with technical distractor explanations
 * - predict_output: Code/execution trace output prediction
 * - find_bug: Spot the concurrency/SQL/memory/networking bug
 * - explain_why: Causal explanation evaluated against key concepts
 * - scenario: Real-world production system diagnosis
 * - compare_trace: Compare two approaches or trace state transitions
 */
export const CS_EXERCISE_FORMATS = [
  'mcq',
  'predict_output',
  'find_bug',
  'explain_why',
  'scenario',
  'compare_trace'
];

export const CS_EXERCISE_CATALOG = [
  // 1. cs_os_processes_threads_cpu
  {
    id: 'cs_ex_proc_1',
    topicKey: 'cs_os_processes_threads_cpu',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Easy',
    title: 'Process vs Thread Memory Isolation',
    prompt: 'Two threads belonging to the same process run concurrently. Which resource is strictly private to each thread rather than shared?',
    options: [
      'Dynamic heap allocations (malloc / new)',
      'Open file descriptor table',
      'Thread call stack and Program Counter (PC)',
      'Global static variables'
    ],
    correctIndex: 2,
    expectedConcepts: ['call stack', 'program counter', 'registers'],
    hints: [
      'Think about what happens when two threads execute different functions at the same time.',
      'Each thread needs its own local variables and return addresses.'
    ],
    solutionExplanation: 'Every thread has its own CPU register set, Program Counter (PC), and call stack so it can execute independent control flows, while sharing the process virtual address space (code, globals, heap, and file descriptors).'
  },
  {
    id: 'cs_ex_proc_2',
    topicKey: 'cs_os_processes_threads_cpu',
    stage: 'B',
    format: 'explain_why',
    difficulty: 'Medium',
    title: 'Why Process Context Switch Costs More Than Thread Switch',
    prompt: 'Explain why switching between two processes incurs significantly higher latency than switching between two threads of the same process, specifically referencing hardware caches.',
    expectedConcepts: ['tlb', 'page table', 'cr3', 'cache', 'virtual address space'],
    hints: [
      'Both switches save/restore CPU registers. What else changes when switching processes?',
      'Consider virtual-to-physical address translation hardware (MMU/TLB).'
    ],
    solutionExplanation: 'Switching processes requires loading a new page directory base register (CR3 on x86), which invalidates or flushes TLB entries (unless tagged with PCID/ASID) and causes cold L1/L2 cache misses because the virtual address space changes. Sibling threads share the same page table.'
  },
  {
    id: 'cs_ex_proc_3',
    topicKey: 'cs_os_processes_threads_cpu',
    stage: 'C',
    format: 'scenario',
    difficulty: 'Medium',
    title: 'Round Robin Quantum Tuning',
    prompt: 'A team lowers the OS Round Robin time quantum from 20ms to 0.5ms hoping to make an API server more responsive. Instead, overall request throughput drops by 35%. Diagnose why and propose a better scheduling strategy.',
    expectedConcepts: ['context switch', 'overhead', 'throughput', 'mlfq', 'quantum'],
    hints: [
      'Calculate the ratio of useful CPU work vs kernel context-switch overhead.',
      'Consider how MLFQ differentiates I/O-bound interactive tasks from CPU-bound tasks.'
    ],
    solutionExplanation: 'A 0.5ms quantum forces frequent timer interrupts and context switches, spending a huge fraction of CPU time saving/restoring state and warming cold caches instead of executing requests. Multi-Level Feedback Queue (MLFQ) gives short-burst I/O tasks high priority without starving throughput.'
  },

  // 2. cs_os_sync_mutex_deadlocks
  {
    id: 'cs_ex_sync_1',
    topicKey: 'cs_os_sync_mutex_deadlocks',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Easy',
    title: 'Breaking Deadlock via Lock Ordering',
    prompt: 'Assigning a strict global integer ID to every mutex and requiring threads to always acquire locks in ascending ID order breaks which Coffman deadlock condition?',
    options: ['Mutual Exclusion', 'Hold and Wait', 'No Preemption', 'Circular Wait'],
    correctIndex: 3,
    expectedConcepts: ['circular wait'],
    hints: ['Can thread A hold Lock 2 and wait for Lock 1 if ascending order is enforced?'],
    solutionExplanation: 'Ascending lock ordering guarantees the wait-for graph is a DAG with no cycles, eliminating Circular Wait.'
  },
  {
    id: 'cs_ex_sync_2',
    topicKey: 'cs_os_sync_mutex_deadlocks',
    stage: 'B',
    format: 'find_bug',
    difficulty: 'Medium',
    title: 'Spot the Condition Variable Concurrency Bug',
    prompt: 'Find the subtle concurrency bug in this C++ consumer snippet:\n```cpp\nstd::unique_lock<std::mutex> lk(mtx);\nif (taskQueue.empty()) {\n    cv.wait(lk);\n}\nauto task = taskQueue.front(); taskQueue.pop();\n```',
    expectedConcepts: ['while', 'spurious wakeup', 'lost wakeup', 'predicate'],
    hints: [
      'Look closely at the `if` condition around `cv.wait(lk)`.',
      'What happens if the OS wakes the thread spuriously or another consumer steals the item first?'
    ],
    solutionExplanation: 'Using `if (taskQueue.empty())` fails on spurious wakeups or when multiple consumers wake up and one empties the queue before this thread reacquires `mtx`, causing `taskQueue.front()` UB. Always use `while (taskQueue.empty()) { cv.wait(lk); }`.'
  },
  {
    id: 'cs_ex_sync_3',
    topicKey: 'cs_os_sync_mutex_deadlocks',
    stage: 'C',
    format: 'compare_trace',
    difficulty: 'Medium',
    title: 'Mutex vs Counting Semaphore vs Spinlock',
    prompt: 'Compare when you should use a Mutex, a Counting Semaphore, and a Spinlock in production systems. Include ownership semantics and CPU behavior while waiting.',
    expectedConcepts: ['ownership', 'sleep', 'busy wait', 'capacity', 'signaling'],
    hints: [
      'Who is allowed to unlock a Mutex vs signal a Semaphore?',
      'When is busy-waiting cheaper than sleeping?'
    ],
    solutionExplanation: 'A Mutex has strict thread ownership (only the locking thread unlocks) and puts waiters to sleep; a Counting Semaphore tracks N available slots/signals with no ownership (any thread can signal); a Spinlock busy-waits in a loop and is only efficient on multi-core CPUs when the critical section is shorter than two context switches.'
  },

  // 3. cs_os_virtual_memory_paging_fs
  {
    id: 'cs_ex_vm_1',
    topicKey: 'cs_os_virtual_memory_paging_fs',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Easy',
    title: 'Belady Anomaly in Page Replacement',
    prompt: 'Which page replacement policy can counterintuitively suffer MORE page faults when allocated MORE physical frames?',
    options: ['LRU (Least Recently Used)', 'Optimal (Belady)', 'FIFO (First-In First-Out)', 'Clock (Second Chance)'],
    correctIndex: 2,
    expectedConcepts: ['fifo', 'stack property'],
    hints: ['Stack algorithms never suffer from Belady anomaly. Which one is NOT a stack algorithm?'],
    solutionExplanation: 'FIFO lacks the stack inclusion property, so increasing frames can reorder evictions and cause more page faults (Belady Anomaly). LRU and Optimal are stack algorithms.'
  },
  {
    id: 'cs_ex_vm_2',
    topicKey: 'cs_os_virtual_memory_paging_fs',
    stage: 'B',
    format: 'scenario',
    difficulty: 'Medium',
    title: 'Redis BGSAVE & Copy-on-Write Memory Spike',
    prompt: 'A 16GB Redis instance runs `BGSAVE` (using POSIX `fork()`). Normally `fork()` uses almost zero extra RAM, but during a heavy write spike, system RAM usage doubles toward 32GB and OOM-kills Redis. Explain the OS mechanism behind both behaviors.',
    expectedConcepts: ['copy-on-write', 'page table', 'read-only', 'page fault', 'dirty pages'],
    hints: [
      'How does the kernel avoid copying 16GB of RAM immediately on `fork()`?',
      'What happens when the parent process mutates keys while the child is snapshotting?'
    ],
    solutionExplanation: 'POSIX `fork()` marks all shared physical pages as Read-Only using Copy-on-Write (CoW). Normally little RAM is duplicated. During a heavy write spike, every mutated 4KB page triggers a protection fault and allocates a fresh physical copy, up to 2x memory.'
  },

  // 4. cs_dbms_relational_sql_normalization
  {
    id: 'cs_ex_sql_1',
    topicKey: 'cs_dbms_relational_sql_normalization',
    stage: 'A',
    format: 'find_bug',
    difficulty: 'Easy',
    title: 'Spot the SQL Aggregation Bug (WHERE vs HAVING)',
    prompt: 'Find why this SQL query fails or produces the wrong semantics:\n```sql\nSELECT department_id, COUNT(*) AS emp_count\nFROM employees\nWHERE COUNT(*) > 5\nGROUP BY department_id;\n```',
    expectedConcepts: ['having', 'group by', 'aggregate', 'where'],
    hints: ['In SQL execution order, `WHERE` runs before `GROUP BY`.'],
    solutionExplanation: '`WHERE` filters individual rows BEFORE grouping and cannot reference aggregate functions like `COUNT(*)`. Move `COUNT(*) > 5` into a `HAVING` clause after `GROUP BY department_id`.'
  },
  {
    id: 'cs_ex_sql_2',
    topicKey: 'cs_dbms_relational_sql_normalization',
    stage: 'B',
    format: 'predict_output',
    difficulty: 'Medium',
    title: 'NULL Semantics & LEFT JOIN Trap',
    prompt: 'Table `users(id)` has rows (1, 2). Table `orders(id, user_id, status)` has (10, 1, "paid"). What does `SELECT u.id, o.id FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.status = "paid";` return, and how does it differ from putting `o.status = "paid"` in the `ON` clause?',
    expectedConcepts: ['inner join', 'null', 'where filters null', 'on clause'],
    hints: ['For user 2, `LEFT JOIN` initially produces `(2, NULL, NULL)`. What does `WHERE o.status = "paid"` do to NULL?'],
    solutionExplanation: 'Putting `o.status = "paid"` in `WHERE` eliminates user 2 because `NULL = "paid"` evaluates to UNKNOWN (falsy), turning the `LEFT JOIN` into an `INNER JOIN`! Moving it to `ON u.id = o.user_id AND o.status = "paid"` preserves user 2 with NULL order columns.'
  },

  // 5. cs_dbms_indexing_acid_mvcc_nosql
  {
    id: 'cs_ex_idx_1',
    topicKey: 'cs_dbms_indexing_acid_mvcc_nosql',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Medium',
    title: 'Composite B-Tree Index Leftmost Prefix Rule',
    prompt: 'A table has a composite B-Tree index on `(country, city, age)`. Which query CANNOT efficiently use this index for an index range/seek scan?',
    options: [
      "WHERE country = 'IN' AND city = 'BLR'",
      "WHERE country = 'IN' AND age > 25",
      "WHERE city = 'BLR' AND age = 25",
      "WHERE country = 'IN' ORDER BY city"
    ],
    correctIndex: 2,
    expectedConcepts: ['leftmost prefix', 'b-tree', 'country'],
    hints: ['B-Tree keys are sorted first by `country`, then `city`, then `age`.'],
    solutionExplanation: 'Without `country` (the leftmost column) in the predicate, `city` values are scattered across all `country` subtrees, so the B-Tree cannot seek directly (forcing an index/table scan).'
  },
  {
    id: 'cs_ex_idx_2',
    topicKey: 'cs_dbms_indexing_acid_mvcc_nosql',
    stage: 'C',
    format: 'explain_why',
    difficulty: 'Hard',
    title: 'How MVCC Avoids Reader-Writer Blocking',
    prompt: 'Explain how PostgreSQL/InnoDB MVCC (Multi-Version Concurrency Control) allows long-running `SELECT` analytics queries to run without blocking concurrent `UPDATE` writers, and what happens under `REPEATABLE READ` vs `READ COMMITTED`.',
    expectedConcepts: ['snapshot', 'version', 'transaction id', 'undo', 'non-blocking'],
    hints: ['Readers do not acquire shared row locks; instead each row carries version timestamps/transaction IDs.'],
    solutionExplanation: 'MVCC retains older row versions (via undo logs or tuple xmin/xmax) so readers see a consistent snapshot as of a transaction ID without blocking writers. In READ COMMITTED each statement gets a fresh snapshot; in REPEATABLE READ the snapshot is fixed at transaction start.'
  },

  // 6. cs_cn_osi_tcp_udp_http_dns_tls
  {
    id: 'cs_ex_cn_1',
    topicKey: 'cs_cn_osi_tcp_udp_http_dns_tls',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Easy',
    title: 'TCP 3-Way Handshake Sequence',
    prompt: 'What is the exact packet sequence of a standard TCP connection establishment?',
    options: [
      'SYN -> ACK -> FIN',
      'SYN -> SYN-ACK -> ACK',
      'ACK -> SYN -> SYN-ACK',
      'SYN -> RST -> ACK'
    ],
    correctIndex: 1,
    expectedConcepts: ['syn', 'syn-ack', 'ack'],
    hints: ['Client initiates, server acknowledges and sends its own sequence number, client confirms.'],
    solutionExplanation: 'TCP uses a 3-way handshake: Client sends SYN, Server replies SYN-ACK, Client replies ACK to synchronize initial sequence numbers in both directions.'
  },
  {
    id: 'cs_ex_cn_2',
    topicKey: 'cs_cn_osi_tcp_udp_http_dns_tls',
    stage: 'B',
    format: 'scenario',
    difficulty: 'Medium',
    title: 'Diagnosing Cold-Start 450ms HTTPS Latency',
    prompt: 'Mobile clients see 450ms latency on their very first HTTPS API call, while subsequent calls take 30ms. Break down the exact network round-trips causing the cold-start spike and give 3 optimizations.',
    expectedConcepts: ['dns', 'tcp', 'tls', 'keep-alive', 'http/2', 'cdn', '0-rtt'],
    hints: ['Count RTTs for DNS + TCP 3-way handshake + TLS handshake before any HTTP payload is sent.'],
    solutionExplanation: 'Cold start pays DNS lookup + TCP SYN/SYN-ACK (1 RTT) + TLS 1.3 handshake (1 RTT) = multiple RTTs before HTTP data moves. Fixes: HTTP Keep-Alive / HTTP/2 multiplexing, CDN edge termination closer to users, and TLS session resumption / HTTP/3 QUIC 0-RTT.'
  },

  // 7. cs_oop_pillars_solid_patterns
  {
    id: 'cs_ex_oop_1',
    topicKey: 'cs_oop_pillars_solid_patterns',
    stage: 'A',
    format: 'predict_output',
    difficulty: 'Medium',
    title: 'Virtual Call Inside C++ Constructor',
    prompt: 'In C++, `class Base` constructor calls a virtual method `init()` which is overridden by `class Derived`. When creating `Derived d;`, which `init()` executes and why?',
    expectedConcepts: ['base', 'vptr', 'vtable', 'derived not constructed'],
    hints: ['What order do Base and Derived constructors execute in?'],
    solutionExplanation: 'Base constructs before Derived members are initialized. During Base::Base(), the object dynamic type (vptr) points to Base vtable, so `Base::init()` runs — preventing access to uninitialized Derived members.'
  },
  {
    id: 'cs_ex_oop_2',
    topicKey: 'cs_oop_pillars_solid_patterns',
    stage: 'B',
    format: 'compare_trace',
    difficulty: 'Medium',
    title: 'Composition vs Inheritance & Dependency Inversion (SOLID)',
    prompt: 'Why does the Open/Closed & Dependency Inversion Principle prefer composition + interfaces (Strategy Pattern) over deep inheritance hierarchies for payment processors?',
    expectedConcepts: ['interface', 'strategy', 'coupling', 'open/closed', 'abstraction'],
    hints: ['What happens if you need to swap Stripe for Razorpay at runtime or test without live network calls?'],
    solutionExplanation: 'Depending on an abstract `PaymentGateway` interface (Dependency Inversion) lets you inject Stripe, Razorpay, or a mock in tests without modifying checkout logic (Open/Closed), avoiding fragile base-class coupling.'
  },

  // 8. cs_lang_cpp_memory_stl_js_py
  {
    id: 'cs_ex_lang_1',
    topicKey: 'cs_lang_cpp_memory_stl_js_py',
    stage: 'A',
    format: 'find_bug',
    difficulty: 'Medium',
    title: 'C++ Vector Iterator Invalidation Bug',
    prompt: 'Spot the Undefined Behavior in this C++ loop:\n```cpp\nstd::vector<int> v = {1, 2, 3};\nfor (auto it = v.begin(); it != v.end(); ++it) {\n    if (*it == 1) v.push_back(4);\n}\n```',
    expectedConcepts: ['reallocation', 'capacity', 'iterator invalidation', 'dangling'],
    hints: ['What happens when `push_back` exceeds `v.capacity()`?'],
    solutionExplanation: 'If `push_back` exceeds `v.capacity()`, `std::vector` allocates a new heap buffer, moves elements, and frees the old buffer — making `it` and the cached end iterator dangling pointers (Undefined Behavior). Use index-based loops or `reserve()`.'
  },
  {
    id: 'cs_ex_lang_2',
    topicKey: 'cs_lang_cpp_memory_stl_js_py',
    stage: 'B',
    format: 'predict_output',
    difficulty: 'Medium',
    title: 'JS Event Loop: Microtasks vs Macrotasks',
    prompt: 'Predict the exact console output order:\n```js\nconsole.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");\n```',
    expectedConcepts: ['a', 'd', 'c', 'b', 'microtask', 'macrotask'],
    hints: ['Synchronous code runs first, then the microtask queue drains completely before the next macrotask.'],
    solutionExplanation: 'Output: A, D, C, B. Synchronous logs A and D run first on the call stack; Promise `.then` is a microtask which drains before the `setTimeout` macrotask callback runs.'
  },

  // 9. cs_se_sdlc_git_testing_rest_sec
  {
    id: 'cs_ex_se_1',
    topicKey: 'cs_se_sdlc_git_testing_rest_sec',
    stage: 'A',
    format: 'mcq',
    difficulty: 'Easy',
    title: 'HTTP Idempotency Semantics',
    prompt: 'Which HTTP method is NOT idempotent by specification (retrying it twice can create two side effects unless explicitly guarded)?',
    options: ['GET', 'PUT', 'DELETE', 'POST'],
    correctIndex: 3,
    expectedConcepts: ['post', 'non-idempotent'],
    hints: ['Creating a new resource or charging a payment multiple times happens with which method?'],
    solutionExplanation: 'POST is non-idempotent: repeating `POST /orders` without an `Idempotency-Key` creates duplicate orders. GET, PUT (full replace), and DELETE are idempotent.'
  },
  {
    id: 'cs_ex_se_2',
    topicKey: 'cs_se_sdlc_git_testing_rest_sec',
    stage: 'B',
    format: 'scenario',
    difficulty: 'Medium',
    title: 'Idempotent Payment Retry Design',
    prompt: 'A mobile client sends `POST /api/payments` to charge a user and times out before receiving the HTTP 200 response. If the client retries, how do you guarantee zero duplicate charges?',
    expectedConcepts: ['idempotency-key', 'unique constraint', 'transaction', 'cached response'],
    hints: ['The client needs to send a unique token per checkout attempt, and the server needs atomic persistence.'],
    solutionExplanation: 'Client generates a UUID `Idempotency-Key` per payment intent. The server stores it with a UNIQUE constraint inside the same ACID database transaction as the ledger debit and caches the response so retries return the original result without double-charging.'
  }
];
