/**
 * Core CS Fundamentals Curriculum covering Operating Systems, DBMS, Computer Networks,
 * Object-Oriented Programming, Programming Languages (C++/JS/Python), and Software Engineering.
 */
export const CS_CURRICULUM_TOPICS = [
  // ---- 1. OPERATING SYSTEMS ----
  {
    topicKey: 'cs_os_processes_threads_cpu',
    subject: 'Operating Systems',
    moduleNumber: 1,
    title: 'Processes, Threads, CPU Scheduling & Context Switching',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'Process states (New, Ready, Running, Blocked/Waiting, Terminated)',
      'PCB vs TCB & Kernel vs User-level threads',
      'What a Process owns (Virtual Address Space, FD Table) vs What a Thread shares vs owns (Stack, Registers, PC)',
      'CPU Scheduling algorithms (FCFS, SJF, SRTF, Round Robin, MLFQ)',
      'Context switching overhead (register save/restore, TLB flush & cache cold-miss penalty)'
    ],
    explanation: `An OS process isolates memory and file handles via its own virtual address space (page table + heap + globals + file descriptor table), whereas threads inside the same process share heap, code, and open FDs while keeping private CPU registers, Program Counter (PC), and call stack. Why context-switching processes costs much more than switching sibling threads: switching processes changes CR3 (page directory base), triggering TLB invalidations (unless tagged with ASID/PCID) and L1/L2 cache misses in addition to register save/restore.`,
    realSystemScenario: 'Nginx uses single-threaded event loops per CPU worker core to minimize kernel context-switch overhead, while Java/JVM servers run thread pools backed by OS kernel threads (or virtual fibers) sharing connection pools across requests.',
    codeOrDiagram: `[Process A Address Space]                  [Context Switch Cost]
 ├─ Code / Heap / File Descriptors (Shared) 1. Trap/Timer -> Kernel Mode
 ├─ Thread 1: [Registers, PC, Stack 1]      2. Save CPU state to PCB/TCB
 └─ Thread 2: [Registers, PC, Stack 2]      3. Load CR3 Page Table (Process switch flushes TLB!)`,
    practiceQuestions: [
      'Why does too short a Round Robin time quantum degrade total system throughput even though response latency improves?',
      'Which memory segment can Thread 2 access via pointer inside Thread 1: heap malloc block or Thread 1 stack local?'
    ],
    assessmentQuiz: {
      question: 'Which item is private to EACH thread inside the same multi-threaded process rather than shared?',
      options: ['Heap allocations', 'Global static variables', 'Call stack & Program Counter (PC)', 'Open file descriptor table'],
      correctIndex: 2,
      explanation: 'Every thread maintains its own execution stack, CPU register state, and Program Counter while sharing heap, globals, and open file descriptors.'
    },
    references: [
      { title: 'OSTEP: Processes & Threads', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' },
      { title: 'GeeksforGeeks: Operating Systems', url: 'https://www.geeksforgeeks.org/operating-systems/' }
    ]
  },
  {
    topicKey: 'cs_os_sync_mutex_deadlocks',
    subject: 'Operating Systems',
    moduleNumber: 1,
    title: 'Synchronization, Race Conditions, Mutexes, Semaphores & Deadlocks',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: ['cs_os_processes_threads_cpu'],
    subtopics: [
      'Critical sections, race conditions & hardware atomics (CAS / Test-and-Set)',
      'Mutex (binary ownership lock) vs Counting Semaphore (signaling/capacity) vs Spinlock',
      'Condition Variables (avoiding spurious wakeups via while-loop predicate)',
      'Deadlocks (4 Coffman conditions: Mutual Exclusion, Hold-and-Wait, No Preemption, Circular Wait)',
      "Banker's avoidance & lock-ordering deadlock prevention"
    ],
    explanation: `A race condition happens when two threads concurrently read-modify-write shared state without hardware memory ordering / mutual exclusion (e.g., \`counter++\` expands to LOAD -> ADD -> STORE, interleaving updates). A Mutex enforces strict single-thread ownership (only locking thread unlocks it; supports priority inheritance), whereas a Semaphore is an atomic integer counter (` + '`wait/P` + `signal/V`' + `) ideal for bounded producer-consumer capacity and cross-thread signaling. Deadlocks arise ONLY when ALL 4 Coffman conditions hold simultaneously; breaking Circular Wait via strict global lock ordering (\`lock(min(id)), then lock(max(id))\`) is standard in production engines.`,
    realSystemScenario: 'Database row locking & C++ std::scoped_lock lock multiple mutexes simultaneously via deadlock-avoidance ordering so concurrent account transfers A->B and B->A never wedge threads permanently.',
    codeOrDiagram: `// DEADLOCK BUG: Thread 1 locks M1 -> waits M2; Thread 2 locks M2 -> waits M1
// FIX in C++17: std::scoped_lock lk(m1, m2); // locks both in deadlock-free order
// Wait on condition variable ALWAYS uses while(!ready): guards spurious wakeups!`,
    practiceQuestions: [
      'Explain why spinlocks waste CPU on single-core machines yet outperform sleeping mutexes for tiny critical sections under Linux kernel.',
      'Explain why `if (!queue.empty())` around `cond.wait()` introduces a concurrency bug vs `while (queue.empty())`.'
    ],
    assessmentQuiz: {
      question: 'Which Coffman deadlock condition does assigning strict global resource IDs and locking in ascending ID order eliminate?',
      options: ['Mutual Exclusion', 'Hold and Wait', 'Circular Wait', 'No Preemption'],
      correctIndex: 2,
      explanation: 'Strict total lock-ordering forbids any cycle A -> B -> A in the resource allocation wait graph, breaking Circular Wait.'
    },
    references: [
      { title: 'C++ Reference: std::mutex & std::scoped_lock', url: 'https://en.cppreference.com/w/cpp/thread/scoped_lock' }
    ]
  },
  {
    topicKey: 'cs_os_virtual_memory_paging_fs',
    subject: 'Operating Systems',
    moduleNumber: 1,
    title: 'Virtual Memory, Paging, Page Replacement, File Systems & System Calls',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Intermediate',
    prerequisites: ['cs_os_processes_threads_cpu'],
    subtopics: [
      'Virtual memory isolation & MMU page table walk + TLB hardware cache',
      'Paging vs Segmentation & Internal vs External fragmentation',
      'Page Fault handling & Copy-on-Write (fork performance)',
      'Page Replacement (FIFO Belady Anomaly vs LRU / Clock approximation) & Thrashing',
      'File systems (Inodes, directory entries, journaling) & System calls (user->kernel ring trap)'
    ],
    explanation: `Virtual memory abstracts physical RAM so every process gets contiguous isolated addresses translated on every memory instruction by the MMU + TLB cache. Multi-level page tables save space on sparse 64-bit address spaces, and Copy-on-Write (CoW) lets \`fork()\` finish instantaneously by marking parent pages read-only until either process writes. In File Systems (ext4), an inode stores metadata and disk block pointers (separating filename directory entries from file data — enabling hard links vs symlinks). System calls trap cleanly into Ring 0 via \`syscall\` instruction to validate buffers and interact safely with hardware.`,
    realSystemScenario: 'Redis BGSAVE snapshots in-memory keys to disk via POSIX fork(), relying on OS Copy-on-Write so only modified memory pages allocate extra physical RAM during snapshot dumps.',
    codeOrDiagram: `Virtual Addr [VPN | Offset] -> Check TLB -> (Hit: Physical Frame)
                                         -> (Miss: Walk Page Table -> On invalid: Page Fault Trap!)
                                            └-> Kernel loads disk page / CoW copies frame -> Restart instruction`,
    practiceQuestions: [
      'Explain Belady’s Anomaly: why can allocating MORE physical RAM frames actually increase page faults under FIFO yet never under LRU?',
      'What happens to hard links vs soft symlinks when you delete the original filename?'
    ],
    assessmentQuiz: {
      question: 'Why does POSIX fork() avoid copying the entire parent heap upfront on Linux?',
      options: ['Threads share stacks automatically', 'Copy-on-Write (CoW) shares read-only physical pages until either process mutates a page', 'TLB buffers hold heap arrays', 'Hard links duplicate RAM pointers'],
      correctIndex: 1,
      explanation: 'Linux marks shared page table entries Read-Only and allocates a new physical frame only on a page-fault triggered by a write.'
    },
    references: [{ title: 'OSTEP: Paging & TLBs', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/vm-tlbs.pdf' }]
  },

  // ---- 2. DBMS ----
  {
    topicKey: 'cs_dbms_relational_sql_normalization',
    subject: 'DBMS',
    moduleNumber: 2,
    title: 'Relational Model, Keys, ER Design, Normalization (1NF-BCNF) & SQL Joins/Subqueries',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'Super Key, Candidate Key, Primary Key, Foreign Key & Referential Integrity',
      'ER diagrams (1:1, 1:N, M:N junction tables, weak entities)',
      'Functional Dependencies & Normalization (1NF, 2NF partial dep, 3NF transitive dep, BCNF)',
      'Controlled Denormalization trade-offs for read-heavy analytics',
      'SQL Execution Order (FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT)',
      'INNER vs LEFT/RIGHT/FULL Joins & Correlated Subqueries vs CTEs / Window Functions'
    ],
    explanation: `Normalization removes insertion, update, and deletion anomalies by eliminating redundant functional dependencies: 1NF enforces atomic columns, 2NF removes partial dependencies on composite primary keys, 3NF removes non-key -> non-key transitive dependencies, and BCNF ensures every determinant in every non-trivial FD is a superkey. Understanding SQL's logical execution order explains why column aliases from \`SELECT\` fail inside \`WHERE\` (which evaluates earlier!) yet work inside \`ORDER BY\`.`,
    realSystemScenario: 'E-commerce \`order_items\` stores unit_price snapshot intentionally (denormalized from \`products.price\`) so historical invoices do not mutate silently when catalog prices update.',
    codeOrDiagram: `-- 2nd Highest Salary per Department using Window Function (faster/cleaner than correlated subquery)
SELECT dept_id, emp_name, salary FROM (
  SELECT dept_id, emp_name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk
  FROM employees
) t WHERE rnk = 2;`,
    practiceQuestions: [
      'Explain difference between filtering in `ON` vs `WHERE` clause on a `LEFT JOIN`.',
      'Why does `NOT IN (SELECT dept_id FROM ...)` return ZERO rows unexpectedly if any NULL exists in the subquery?'
    ],
    assessmentQuiz: {
      question: 'In a LEFT JOIN query `FROM users u LEFT JOIN orders o ON u.id = o.user_id`, what happens if you place `WHERE o.status = "PAID"` instead of putting it in `ON`?',
      options: ['Identical result set', 'WHERE converts the LEFT JOIN effectively into an INNER JOIN by filtering out unmatched NULL rows', 'Syntax error', 'Returns duplicate users'],
      correctIndex: 1,
      explanation: 'Unmatched left rows have `o.status IS NULL`, so filtering `WHERE o.status = "PAID"` discards them after the join!'
    },
    references: [{ title: 'PostgreSQL Documentation: Window Functions & Joins', url: 'https://www.postgresql.org/docs/current/tutorial-window.html' }]
  },
  {
    topicKey: 'cs_dbms_indexing_acid_mvcc_nosql',
    subject: 'DBMS',
    moduleNumber: 2,
    title: 'B+ Tree Indexing, ACID Transactions, Isolation Levels, Locks, Sharding & NoSQL',
    priorityTier: 'core',
    recommendedMinutes: 100,
    minLevel: 'Intermediate',
    prerequisites: ['cs_dbms_relational_sql_normalization'],
    subtopics: [
      'Dense/Sparse Indexes, B-Trees vs B+ Trees (all data/pointers in linked leaves -> fast range scans)',
      'Clustered vs Secondary Non-Clustered Indexes, Covering Indexes & Leftmost Prefix rule (a, b, c)',
      'Why excessive indexes hurt INSERT/UPDATE/DELETE latency',
      'ACID guarantees (WAL Write-Ahead Logging for Atomicity/Durability) & Isolation Levels (Read Uncommitted -> Serializable)',
      'Anomalies (Dirty Read, Non-Repeatable Read, Phantom Read, Write Skew) & MVCC / 2PL Locking',
      'Database Replication (Leader-Follower lag), Sharding (Hash vs Range keys) & NoSQL (CAP trade-offs)'
    ],
    explanation: `Databases favor B+ Trees over BSTs or Hash Indexes for disk/SSD pages because a wide branching factor (e.g. 500 keys per 16KB page) indexes 100M+ rows in just 3–4 disk hops, AND B+ Tree leaves form a doubly linked list enabling sequential range scans (\`BETWEEN\`, \`ORDER BY\`). Composite index \`(a, b)\` satisfies filters on \`a\` or \`a, b\` (Leftmost Prefix rule), NOT \`b\` alone! Every extra index forces B+ Tree rebalancing and WAL logging on writes. Under concurrency, MVCC reads consistent point-in-time snapshots without blocking writers.`,
    realSystemScenario: 'PostgreSQL / InnoDB records undo/redo WAL buffers before returning COMMIT so crash recovery replays committed changes cleanly even if dirty pages never hit disk before power loss.',
    codeOrDiagram: `Composite Index (user_id, created_at):
  ✓ WHERE user_id = 42 AND created_at > '2026-01-01'   (Uses full index)
  ✓ WHERE user_id = 42                                 (Leftmost prefix match)
  ✕ WHERE created_at > '2026-01-01'                    (Full scan unless separate index!)`,
    practiceQuestions: [
      'Why does Snapshot Isolation prevent Dirty/Phantom reads yet still permit Write Skew (e.g., two doctors going off-call concurrently)?',
      'Why can adding an index on a low-cardinality boolean `is_active` column actually make queries SLOWER?'
    ],
    assessmentQuiz: {
      question: 'Why do Relational DB storage engines (InnoDB, PostgreSQL) prefer B+ Trees over standard B-Trees for primary/secondary indexes?',
      options: ['B+ Trees store no keys in internal nodes', 'Internal nodes hold more branching keys per page (shorter height) and linked leaf pages enable fast range scans', 'B+ Trees eliminate WAL logging', 'B+ Trees guarantee O(1) lookup'],
      correctIndex: 1,
      explanation: 'Keeping row pointers/tuples solely in leaf nodes packs higher fan-out per internal page (fewer IOs) and links leaves sequentially for range scans.'
    },
    references: [{ title: 'PostgreSQL Docs: Concurrency Control & MVCC', url: 'https://www.postgresql.org/docs/current/mvcc.html' }]
  },

  // ---- 3. COMPUTER NETWORKS ----
  {
    topicKey: 'cs_cn_osi_tcp_udp_http_dns_tls',
    subject: 'Computer Networks',
    moduleNumber: 3,
    title: 'OSI/TCP-IP, Subnetting, TCP vs UDP, Congestion Control, HTTP/HTTPS, DNS, TLS & Load Balancers',
    priorityTier: 'core',
    recommendedMinutes: 95,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'OSI 7-Layer vs TCP/IP 4-Layer encapsulation (L2 MAC Switch vs L3 IP Router vs L4 Port)',
      'IPv4 CIDR Subnetting (/24, /28 host calculation), ARP & NAT',
      'TCP 3-Way Handshake (SYN, SYN-ACK, ACK), 4-Way Teardown (TIME_WAIT reason) vs connectionless UDP',
      'TCP Flow Control (Sliding Window rwnd) vs Congestion Control (Slow Start, AIMD, cwnd)',
      'DNS resolution chain (Browser cache -> OS -> Recursive Resolver -> Root -> TLD -> Authoritative)',
      'HTTP/1.1 Keep-Alive vs HTTP/2 Multiplexing vs HTTP/3 QUIC (head-of-line blocking)',
      'TLS 1.3 handshake (asymmetric ECDHE key exchange -> symmetric AES-GCM session encryption)',
      'Forward vs Reverse Proxy, L4 vs L7 Load Balancing & Edge CDNs'
    ],
    explanation: `Every web request traverses DNS (UDP/53 resolution) -> TCP 3-way handshake -> TLS 1.3 asymmetric certificate verification + Ephemeral Diffie-Hellman key exchange -> HTTP request/response routed across L7 Reverse Proxies / CDNs. TCP ensures ordered reliable streams via sequence numbers and ACKs (causing head-of-line packet stall when one packet drops), which HTTP/3 fixes by multiplexing independent streams over UDP via QUIC. Remember TIME_WAIT (2*MSL) prevents delayed duplicate packets from corrupting a newly reopened socket on the exact same 4-tuple!`,
    realSystemScenario: 'L4 load balancers inspect only IP+Port forwarding raw TCP streams at ultra-high throughput, while L7 Reverse Proxies (Nginx/Envoy) terminate TLS to route by URL path/headers and reject malformed JSON payloads.',
    codeOrDiagram: `Browser -> DNS Lookup -> TCP SYN -> SYN-ACK -> ACK (1 RTT)
       -> TLS 1.3 ClientHello + KeyShare -> ServerHello + Cert -> Encrypted HTTP/2 Request`,
    practiceQuestions: [
      'Given CIDR block `192.168.10.0/26`, calculate total IP addresses and usable host range.',
      'Why does TLS use asymmetric cryptography only during handshake and switch to symmetric AES for bulk payload?'
    ],
    assessmentQuiz: {
      question: 'What problem does HTTP/3 (QUIC over UDP) eliminate that HTTP/2 over a single TCP connection still suffers from?',
      options: ['DNS resolution latency', 'TCP-layer head-of-line blocking when a single lost packet stalls all multiplexed streams', 'TLS encryption overhead', 'Subnet exhaustion'],
      correctIndex: 1,
      explanation: 'Because TCP delivers one ordered byte stream, any single lost TCP segment stalls ALL HTTP/2 multiplexed streams inside the kernel receive buffer until retransmitted; QUIC manages independent streams per packet.'
    },
    references: [{ title: 'MDN Web Docs: HTTP & Network Overview', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' }]
  },

  // ---- 4. OBJECT-ORIENTED PROGRAMMING ----
  {
    topicKey: 'cs_oop_pillars_solid_patterns',
    subject: 'Object-Oriented Programming',
    moduleNumber: 4,
    title: 'OOP Internals (VTable/Dynamic Dispatch), Lifecycle, Composition, SOLID Principles & Patterns',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'Encapsulation, Abstraction, Inheritance & Polymorphism',
      'Static (overload/template) vs Dynamic binding (vptr + vtable runtime lookup)',
      'Constructors, Destructors & why Base class destructors MUST be `virtual` when deleting polymorphically',
      'Interfaces / Pure Virtual Abstract Classes vs Composition over Inheritance',
      'SOLID Principles (Single Responsibility, Open-Closed, Liskov Substitution, Interface Segregation, Dependency Inversion)',
      'Core Design Patterns (Strategy, Factory, Singleton thread-safe Meyers, Observer, Decorator)'
    ],
    explanation: `Polymorphism in C++ compiles a hidden per-object pointer (\`vptr\`) to the class's virtual method dispatch table (\`vtable\`). Failing to mark a polymorphic Base destructor \`virtual\` causes static binding on \`delete basePtr;\`, leaking the Derived destructor's resources! Composition ("has-a" via Dependency Inversion against small interfaces) avoids fragile deep inheritance hierarchies and satisfies Liskov Substitution (subclasses must honor parent contracts without throwing unexpected exceptions or breaking invariants like Rectangle->Square width=height coupling).`,
    realSystemScenario: 'Payment gateway routing uses Strategy + Dependency Injection (`PaymentProcessor` interface injected with `StripeGateway` or `RazorpayGateway`) matching Open-Closed and Dependency Inversion principles.',
    codeOrDiagram: `class PaymentGateway {
public:
    virtual ~PaymentGateway() = default; // CRITICAL for polymorphic cleanup!
    virtual bool charge(long cents) = 0; // Pure virtual -> Interface / DIP
};`,
    practiceQuestions: [
      'Why is `Square extends Rectangle` with independent `setWidth`/`setHeight` a classic violation of the Liskov Substitution Principle?',
      'Trace what happens in C++ if you call a `virtual` method inside a Base constructor.'
    ],
    assessmentQuiz: {
      question: 'What happens in C++ if `Base* ptr = new Derived(); delete ptr;` executes when `~Base()` is NOT declared virtual?',
      options: ['Compiler error', 'Derived destructor runs automatically after Base', 'Undefined behavior / Base destructor runs alone, leaking Derived members', 'Vtable cleans up Derived'],
      correctIndex: 2,
      explanation: 'Non-virtual destructor uses static dispatch based on pointer type Base*, skipping ~Derived() (undefined behavior in C++ standard).'
    },
    references: [{ title: 'C++ Reference: Virtual Functions & Polymorphism', url: 'https://en.cppreference.com/w/cpp/language/virtual' }]
  },

  // ---- 5. PROGRAMMING LANGUAGE FUNDAMENTALS ----
  {
    topicKey: 'cs_lang_cpp_memory_stl_js_py',
    subject: 'Programming Language Fundamentals',
    moduleNumber: 5,
    title: 'C++ Memory Model (Stack/Heap/RAII/STL Traps) + JavaScript & Python Internals',
    priorityTier: 'core',
    recommendedMinutes: 90,
    minLevel: 'Intermediate',
    prerequisites: ['cs_os_processes_threads_cpu'],
    subtopics: [
      'Stack frames vs Heap allocation, Dangling pointers vs Null/Smart pointers (unique_ptr, shared_ptr, weak_ptr cycle break)',
      'References vs Pointers & Move semantics (rvalue &&, std::move avoiding copies)',
      'RAII resource determinism & Object slicing',
      'C++ STL iterator invalidation (vector reallocation invalidates ALL iterators!)',
      'JavaScript event loop (Call Stack -> Microtask Promise queue -> Macrotask timer queue) & Closures',
      'Python GIL (CPU vs I/O threading), mutable default argument trap (`def f(x=[])`) & `is` vs `==`'
    ],
    explanation: `C++ ties resource ownership strictly to lexical lifetime via RAII (\`unique_ptr\`, \`lock_guard\`, \`vector\`): when scope exits (normally or via exception), stack-allocated guards deterministically invoke destructors. Calling \`vector::push_back()\` when size == capacity reallocates a larger contiguous buffer and invalidates ALL held pointers/references/iterators to elements! Meanwhile in JavaScript, the single-threaded Event Loop drains the entire Microtask queue (\`Promise.then\`) completely BEFORE executing the next Macrotask (\`setTimeout(0)\`). In Python, CPython's GIL serializes CPU-bound bytecode threads (use \`multiprocessing\` for CPU, \`asyncio/threading\` for network I/O).`,
    realSystemScenario: 'Cyclic `shared_ptr<Node>` parent<->child references leak memory forever because reference count never drops to zero; replacing one direction with `std::weak_ptr` cleanly resolves cycles.',
    codeOrDiagram: `// JS Event Loop Interview Trap Output Order:
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
console.log('4');
// Output: 1 -> 4 -> 3 (Microtask runs BEFORE Macrotask!) -> 2`,
    practiceQuestions: [
      'Why does `for (int i=0; i<v.size(); ++i)` risk referencing garbage if holding `int& first = v[0]` across `v.push_back(x)`?',
      'Explain why `def append_item(val, arr=[]): arr.append(val); return arr` leaks items across separate function calls in Python.'
    ],
    assessmentQuiz: {
      question: 'In a C++ `std::vector`, holding a pointer `int* p = &vec[0];` and then calling `vec.push_back(99)` can cause what bug?',
      options: ['Compiler error', 'Dangling pointer / UB if push_back exceeds capacity() and reallocates buffer', 'Deadlock', 'Memory zeroing'],
      correctIndex: 1,
      explanation: 'When size reaches capacity, vector allocates a new buffer at a fresh address and frees the old buffer, leaving `p` dangling.'
    },
    references: [{ title: 'C++ Reference: Smart Pointers & Vector Iterator Invalidation', url: 'https://en.cppreference.com/w/cpp/memory/unique_ptr' }]
  },

  // ---- 6. SOFTWARE ENGINEERING ----
  {
    topicKey: 'cs_se_sdlc_git_testing_rest_sec',
    subject: 'Software Engineering',
    moduleNumber: 6,
    title: 'SDLC, Git Workflows (Rebase vs Merge), Testing Pyramid, CI/CD, REST & Security Basics',
    priorityTier: 'core',
    recommendedMinutes: 80,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'SDLC & Agile / Scrum sprints vs iterative delivery',
      'Git internals (snapshots/blobs/trees/commits), Merge vs Rebase (never rebase shared branches!), Cherry-pick & Bisect',
      'Testing Pyramid: Unit (isolated fast logic) vs Integration (DB/API contract) vs E2E (browser)',
      'Debugging methodology (reproduce -> bisect/isolate -> inspect state -> assert regression test)',
      'CI/CD pipelines (lint -> test -> build -> canary/blue-green deploy & rollback)',
      'REST API idempotency (GET/PUT/DELETE idempotent vs POST non-idempotent), Status codes & Security (SQLi parameterized queries, XSS escaping, CSRF, Password hashing Argon2/bcrypt)'
    ],
    explanation: `Production engineering centers on safe repeatability: Git \`merge\` preserves authentic branching history while \`rebase\` replays local commits cleanly atop updated \`main\` (never rewrite commits already pushed to shared team branches!). REST APIs distinguish \`PUT\` (idempotent full replacement) from \`POST\` (creates distinct resources unless paired with an Idempotency-Key header). For security, NEVER concatenate user input into SQL strings (always use parameterized prepared statements) and hash passwords with slow salted key-derivation (bcrypt/Argon2), never raw SHA-256.`,
    realSystemScenario: 'Payment endpoints require an `Idempotency-Key` header on POST requests so client mobile network retries after a lost ACK do not charge the customer twice.',
    codeOrDiagram: `Testing Pyramid: [Few E2E Browser Flows] <- [Integration API + DB Tests] <- [Many Fast Unit Tests]
Security Guardrail: Prepared Statements (SQLi) | Output Escaping (XSS) | SameSite/Token (CSRF) | Bcrypt (Auth)`,
    practiceQuestions: [
      'Why is PUT considered idempotent in HTTP semantics whereas POST is not, and how do Stripe/Razorpay make POST payment creation safe under network retries?',
      'When is `git rebase` appropriate vs `git merge`, and why is `git push --force` dangerous on shared branches?'
    ],
    assessmentQuiz: {
      question: 'Which password storage approach protects user credentials properly against rainbow tables and GPU brute-force attacks?',
      options: ['Plain AES encryption with shared key', 'Unsalted SHA-256', 'Slow work-factor salted hashing (Argon2id or bcrypt)', 'Base64 encoding'],
      correctIndex: 2,
      explanation: 'Passwords should never be reversible (like encryption) or fast to hash (like SHA-256); memory-hard salted key derivation (Argon2id/bcrypt) resists GPU cracking.'
    },
    references: [{ title: 'OWASP Top 10 Security Basics', url: 'https://owasp.org/www-project-top-ten/' }]
  }
];

export const CS_CHALLENGE_BANK = [
  {
    id: 'cs_chal_os_1',
    topicKey: 'cs_os_processes_threads_cpu',
    subject: 'Operating Systems',
    difficulty: 'Easy',
    interviewLevel: 'Internship Interview',
    questionType: 'conceptual',
    title: 'Process Fork vs Thread Creation State Sharing',
    prompt: 'A server calls POSIX `fork()` and the child mutates a global variable `int counter = 10` to `99`. Meanwhile a sibling thread inside another multi-threaded server mutates `counter = 99`. What does the parent / main thread print afterward in each model and why?',
    hints: ['Separate virtual address spaces (CoW) vs shared global/data segment inside one process.'],
    expectedConcepts: ['address space', 'copy-on-write', 'parent prints 10', 'thread prints 99', 'shared heap/globals'],
    solutionExplanation: 'In fork(), child writes trigger Copy-on-Write allocating a separate private physical page -> parent prints 10. In multi-threading, threads share global & heap segments -> main thread observes 99 (subject to synchronization/data race visibility).'
  },
  {
    id: 'cs_chal_os_2',
    topicKey: 'cs_os_sync_mutex_deadlocks',
    subject: 'Operating Systems',
    difficulty: 'Medium',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'debugging',
    title: 'Find the Race & Deadlock in Concurrent Transfer',
    prompt: 'Analyze: `void transfer(Account& from, Account& to, int amt) { lock(from.m); lock(to.m); from.bal -= amt; to.bal += amt; }` under concurrent calls `transfer(A, B, 50)` and `transfer(B, A, 30)`. Trace how deadlock occurs and provide the C++ fix without sacrificing parallelism across disjoint pairs like transfer(C, D).',
    hints: ['Interleave line 1 across Thread 1 and Thread 2.', 'Use global account ID ordering or `std::scoped_lock(from.m, to.m)`.'],
    expectedConcepts: ['circular wait', 'thread 1 holds A waits B', 'thread 2 holds B waits A', 'lock ordering', 'scoped_lock'],
    solutionExplanation: 'Thread 1 acquires A then blocks on B while Thread 2 acquires B then blocks on A (Circular Wait). Fixing order by locking `min(from.id, to.id)` first (or C++17 `std::scoped_lock`) breaks circular wait globally while still permitting `(C, D)` to run concurrently.'
  },
  {
    id: 'cs_chal_os_vm_1',
    topicKey: 'cs_os_virtual_memory_paging_fs',
    subject: 'Operating Systems',
    difficulty: 'Medium',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'conceptual',
    title: 'TLB Misses, Thrashing & Why Belady Anomaly Skips LRU',
    prompt: 'A high-throughput service suddenly spends 95% CPU in kernel swap I/O ("thrashing") despite 4x faster NVMe disks. Explain Working Set collapse, trace how TLB hits speed virtual-to-physical translation, and explain why LRU is immune to Belady Anomaly unlike FIFO.',
    hints: ['Check Stack Property: pages kept in N frames under LRU are always a subset of N+1 frames!'],
    expectedConcepts: ['working set', 'tlb', 'page fault', 'thrashing', 'stack property', 'lru'],
    solutionExplanation: 'When sum of active working sets exceeds physical RAM, page faults cascade faster than disk swap-in, collapsing CPU utilization. TLB caches recent VPN->PFN mappings (~1ns vs page-table walk). LRU satisfies the stack inclusion property, preventing extra frames from ever causing more faults.'
  },
  {
    id: 'cs_chal_dbms_1',
    topicKey: 'cs_dbms_relational_sql_normalization',
    subject: 'DBMS',
    difficulty: 'Medium',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'sql',
    title: 'Fix Broken LEFT JOIN Filtering Null Customers',
    prompt: 'A query aims to list EVERY customer and their count of COMPLETED orders in 2026 (showing 0 for customers with no completed orders): `SELECT c.id, COUNT(*) FROM customers c LEFT JOIN orders o ON c.id = o.customer_id WHERE o.status = "COMPLETED" GROUP BY c.id;`. Spot BOTH SQL bugs (`WHERE` AND `COUNT(*)`) and write the corrected SQL.',
    hints: ['`WHERE o.status = ...` drops unmatched NULL rows!', '`COUNT(*)` counts a NULL-padded left-joined row as 1 instead of 0!'],
    expectedConcepts: ['WHERE drops NULL', 'move filter to ON clause', 'COUNT(o.id)', 'inner join behavior'],
    solutionExplanation: 'Fix 1: Move `o.status = \'COMPLETED\'` inside `LEFT JOIN orders o ON c.id = o.customer_id AND o.status = \'COMPLETED\'`. Fix 2: Use `COUNT(o.id)` instead of `COUNT(*)` so NULL unmatched rows count as 0.'
  },
  {
    id: 'cs_chal_dbms_2',
    topicKey: 'cs_dbms_indexing_acid_mvcc_nosql',
    subject: 'DBMS',
    difficulty: 'Hard',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'architecture',
    title: 'Index Selection & Write-Amplification Trade-off',
    prompt: 'An engineer notices slow analytics queries on `events(tenant_id, event_type, created_at)` and suggests creating 6 separate single-column and permutation indexes. Why can 6 indexes degrade write throughput and disk cache efficiency, and which ONE or TWO composite indexes obey the Leftmost Prefix rule for `WHERE tenant_id = ? AND created_at > ?` vs `WHERE tenant_id = ? AND event_type = ? ORDER BY created_at DESC`?',
    hints: ['Equality filters before range columns in B+ Tree composite indexes!'],
    expectedConcepts: ['write amplification', 'leftmost prefix', 'equality before range', 'b+ tree maintenance', 'tenant_id, event_type, created_at'],
    solutionExplanation: 'Every INSERT/UPDATE must update all 6 B+ Tree indexes + extra WAL entries and evict hot buffer-pool pages. Putting equality columns FIRST and range/sort columns LAST (`(tenant_id, event_type, created_at)`) keeps ranges contiguous.'
  },
  {
    id: 'cs_chal_cn_1',
    topicKey: 'cs_cn_osi_tcp_udp_http_dns_tls',
    subject: 'Computer Networks',
    difficulty: 'Medium',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'conceptual',
    title: 'Diagnose Slow Tail Latency Across DNS, TCP, TLS & Load Balancers',
    prompt: 'Users on mobile networks report 450ms latency ONLY on the very first HTTPS API call, while subsequent calls take 30ms. Break down the exact network round-trips causing first-call latency and list 3 concrete architectural optimizations.',
    hints: ['Count DNS + TCP 3-way handshake + TLS handshake RTTs vs HTTP Keep-Alive / TLS session resumption / HTTP/3 0-RTT.'],
    expectedConcepts: ['dns', 'tcp handshake', 'tls', 'keep-alive', 'http/2', '0-rtt', 'cdn'],
    solutionExplanation: 'Cold connection costs DNS + TCP SYN/ACK (1 RTT) + TLS 1.3 handshake (1 RTT) = 3+ RTTs before HTTP payload moves. Keep-Alive / HTTP/2 connection reuse eliminates repeated handshakes; CDN edge PoPs shrink physical RTT; TLS session resumption / QUIC 0-RTT cuts handshake round-trips.'
  },
  {
    id: 'cs_chal_oop_1',
    topicKey: 'cs_oop_pillars_solid_patterns',
    subject: 'Object-Oriented Programming',
    difficulty: 'Medium',
    interviewLevel: 'Internship Interview',
    questionType: 'output_prediction',
    title: 'C++ Virtual Dispatch Inside Constructor & Destructor',
    prompt: 'Predict behavior when `Base` constructor calls virtual method `logInit()` overridden by `Derived`: which `logInit()` executes when instantiating `new Derived()` and why?',
    hints: ['Which order are base and derived sub-objects constructed?'],
    expectedConcepts: ['base runs first', 'derived not constructed yet', 'base::loginit', 'vptr points to base during base ctor'],
    solutionExplanation: 'Base constructs before Derived members are initialized. During Base constructor execution, the object dynamic type/vptr points to Base vtable, so `Base::logInit()` executes (avoiding crashes from reading uninitialized Derived fields).'
  },
  {
    id: 'cs_chal_lang_1',
    topicKey: 'cs_lang_cpp_memory_stl_js_py',
    subject: 'Programming Language Fundamentals',
    difficulty: 'Medium',
    interviewLevel: 'SDE-1 Interview',
    questionType: 'output_prediction',
    title: 'Microtask Starvation & C++ Iterator Invalidation Trap',
    prompt: 'In C++: `vector<int> v = {1,2}; for (auto it = v.begin(); it != v.end(); ++it) if (*it == 1) v.push_back(3);` — explain why this exhibits Undefined Behavior depending on `v.capacity()`. Also contrast JS Promise microtasks vs `setTimeout` priority.',
    hints: ['Capacity growth reallocates underlying heap array, leaving loop iterator `it` and cached end invalid.'],
    expectedConcepts: ['capacity', 'reallocation', 'dangling iterator', 'undefined behavior', 'microtask priority'],
    solutionExplanation: 'push_back can trigger capacity reallocation, moving all ints to a new heap buffer while `it` still points to freed memory -> UB. Always use index loops if mutating size mid-iteration, or reserve capacity first.'
  },
  {
    id: 'cs_chal_se_1',
    topicKey: 'cs_se_sdlc_git_testing_rest_sec',
    subject: 'Software Engineering',
    difficulty: 'Easy',
    interviewLevel: 'Internship Interview',
    questionType: 'conceptual',
    title: 'Design Safe Non-Idempotent Payment API Retries',
    prompt: 'A mobile client sends `POST /api/payments` to transfer ₹500 and times out before reading the HTTP 200 response. If the app retries `POST`, how do we guarantee zero duplicate charges using REST + Database design?',
    hints: ['Combine client-generated UUID Idempotency-Key with a DB UNIQUE constraint inside one transaction.'],
    expectedConcepts: ['idempotency-key', 'unique constraint', 'transaction', 'cached response', 'no double charge'],
    solutionExplanation: 'Client generates UUID `Idempotency-Key` per user checkout intent. Backend stores it with a UNIQUE DB index inside the same ACID transaction as the balance ledger entry and returns the stored first response on retries.'
  }
];
