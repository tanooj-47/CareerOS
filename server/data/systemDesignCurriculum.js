/**
 * System Design Curriculum Map covering Foundations, Networking & Architecture, Data Systems,
 * Distributed Systems, Patterns, and Practical 10-Step Design Case Studies.
 */
export const SYSTEM_DESIGN_CURRICULUM_TOPICS = [
  // ---- TRACK 1: FOUNDATIONS ----
  {
    topicKey: 'sd_foundations_requirements_cap_tradeoffs',
    section: 'Foundations',
    moduleNumber: 1,
    title: 'Requirements, Scalability, Latency vs Throughput, Availability & CAP Trade-offs',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Beginner',
    prerequisites: [],
    subtopics: [
      'Functional vs Non-Functional Requirements (SLA/SLO/SLI, latency budgets, consistency expectations)',
      'Back-of-the-envelope capacity math (QPS = DAU * actions / 86400, 1MB * 100k = 100GB/day)',
      'Vertical vs Horizontal scaling & stateless service tier',
      'Latency (p50/p95/p99 tail latency) vs Throughput (RPS) & Little’s Law',
      'CAP Theorem (Consistency vs Availability under inevitable network Partitions) & PACELC',
      'Fault tolerance vs High Availability (redundant N+1, failover)'
    ],
    explanation: `System design never starts with "drop in Kafka and Kubernetes" — it starts by bounding functional behavior and non-functional targets (e.g. p99 read latency < 50ms, 99.99% availability = ~52 min downtime/year). In distributed systems, network partitions (P) happen inevitably; CAP therefore forces a per-endpoint choice during partitions between returning linearizable current state (CP — bank ledger rejects ambiguous writes) vs staying available with possibly stale data (AP — social feed shows cached post). PACELC extends this even during normal operation: latency vs consistency replication trade-off!`,
    architectureDiagram: `Client -> L7 Edge -> Stateless App Fleet (Autoscale N nodes)
                         ├─ CP Path (Payments Ledger: Quorum / Sync Commit)
                         └─ AP Path (Feed / View Counts: Cache / Async Replica)`,
    componentResponsibilities: [
      'Capacity Estimator: Converts DAU & payload size into Peak QPS (3x average) and 5-year storage.',
      'Stateless Web Tier: Keeps zero sticky local RAM session state so any container scales horizontally or restarts safely.'
    ],
    dataFlow: 'Estimate QPS -> Size Storage & Bandwidth -> Identify Read:Write ratio (100:1 favors caching; 1:1 favors write-partitioned queues) -> Pick CP vs AP boundary per domain.',
    databaseDecisions: 'Never apply one global consistency rule everywhere: payments & seat locks demand serializable ACID DBs (CP); counters & views tolerate eventual sync (AP).',
    apiDesign: 'Version APIs cleanly (/v1/orders), paginate list queries with opaque cursors instead of slow OFFSET scans, and enforce timeout budgets.',
    scalabilityAndBottlenecks: 'Monitoring p50 hides slow tail queries; track p99 latency and connection-pool saturation early.',
    failureScenariosAndTradeoffs: 'Synchronous multi-AZ commit guards durability (zero data loss) at cost of higher cross-AZ p99 write latency.',
    realWorldExamples: ['Dynamo/Cassandra favor AP for shopping carts; Spanner/PostgreSQL favor CP for financial transactions.'],
    practiceQuestions: [
      'If p99 latency per microservice call is 40ms and one checkout page triggers 10 sequential calls vs 10 parallel calls, compare overall page p99 latency.',
      'Contrast CAP trade-offs between booking the last movie seat vs updating a YouTube view counter.'
    ],
    references: [{ title: 'Martin Kleppmann: Designing Data-Intensive Applications Concepts', url: 'https://dataintensive.net/' }]
  },

  // ---- TRACK 2: NETWORKING & ARCHITECTURE ----
  {
    topicKey: 'sd_networking_lb_gateway_microservices',
    section: 'Networking and Architecture',
    moduleNumber: 2,
    title: 'DNS, Reverse Proxies, L4/L7 Load Balancers, API Gateways & Monolith vs Microservices',
    priorityTier: 'core',
    recommendedMinutes: 75,
    minLevel: 'Beginner',
    prerequisites: ['sd_foundations_requirements_cap_tradeoffs'],
    subtopics: [
      'Client-server lifecycle (DNS GeoDNS/Anycast -> HTTP/TLS Edge -> Backend)',
      'Forward proxy vs Reverse proxy (Nginx / Envoy TLS termination, compression, caching)',
      'Load Balancing (L4 Transport vs L7 App routing, Round Robin, Least Connections, Consistent Hashing)',
      'API Gateway responsibilities (Auth JWT check, rate limiting, routing, protocol translation)',
      'Modular Monolith vs Microservices & Service Discovery (Consul / DNS / Envoy sidecar)'
    ],
    explanation: `L4 Load Balancers inspect only IP+Port to forward TCP/UDP packets rapidly (handling massive RPS), while L7 Load Balancers / Reverse Proxies inspect URL path, cookies, and headers to route \`/api/video/*\` to media clusters and terminate TLS cleanly. Wait before splitting into Microservices: small teams shipping fast almost always benefit from a clean Modular Monolith (single transactional DB, zero network serialization/partial-failure tax); decompose into microservices only when independent scaling bottlenecks, isolation boundaries, or team ownership strictly demand it.`,
    architectureDiagram: `Internet -> GeoDNS -> L4 Anycast LB -> L7 API Gateway (Auth + Rate Limit + Route)
                                            ├─ Core App Service (Modular)
                                            └─ High-CPU Worker Pool (Service Discovery)`,
    componentResponsibilities: ['API Gateway: centralizes auth/rate-limiting/telemetry.', 'Health Checks: removes failing upstream nodes before routing user requests.'],
    dataFlow: 'GeoDNS maps user to closest region -> L7 Envoy checks JWT & Token Bucket limit -> forwards via keep-alive pool -> upstream responds.',
    databaseDecisions: 'Microservices MUST own private databases/schemas rather than coupling via shared DB tables across teams.',
    apiDesign: 'Expose external REST/GraphQL at API Gateway; use typed binary gRPC internally for low-latency service-to-service hops.',
    scalabilityAndBottlenecks: 'Single-node reverse proxy SPOF mitigated via DNS round-robin + VRRP / Active-Active L4 spread; consistent hashing preserves sticky cache affinity.',
    failureScenariosAndTradeoffs: 'Service mesh / microservices add p99 network hops, distributed tracing complexity, and partial failure states compared to in-process calls.',
    realWorldExamples: ['Shopify runs one of the largest modular monoliths; Netflix runs API Gateway Edge + Microservices.'],
    practiceQuestions: [
      'When is Consistent Hashing load balancing superior to Round Robin (e.g. stateful shard/cache pools)?',
      'Why does adding more microservices increase tail p99 latency across fan-out requests?'
    ],
    references: [{ title: 'High Scalability & Consistent Hashing Primer', url: 'https://www.nginx.com/resources/glossary/reverse-proxy-vs-load-balancer/' }]
  },

  // ---- TRACK 3: DATA SYSTEMS ----
  {
    topicKey: 'sd_data_sql_nosql_sharding_caching_queues',
    section: 'Data Systems',
    moduleNumber: 3,
    title: 'SQL vs NoSQL, Replication, Sharding, Redis Caching & Message Queues / Streams',
    priorityTier: 'core',
    recommendedMinutes: 95,
    minLevel: 'Intermediate',
    prerequisites: ['sd_networking_lb_gateway_microservices'],
    subtopics: [
      'SQL (ACID, joins, flexible indexing) vs NoSQL (KV DynamoDB/Redis, Document, Wide-Column Cassandra)',
      'Replication (Single-Leader Read Replicas, Multi-Leader cross-region conflicts, Leaderless Quorum W+R>N)',
      'Partitioning & Sharding (Consistent Hashing virtual nodes preventing hotspot resharding)',
      'Caching patterns (Cache-Aside, Write-Through, Write-Behind), Cache Stampede/Avalanche & Eviction',
      'Message Queues (SQS/RabbitMQ point-to-point decoupling) & Event Streaming (Kafka immutable partitioned log)'
    ],
    explanation: `Scaling beyond a single primary DB moves progressively: (1) Indexing & query tuning -> (2) Read Replicas + Cache-Aside Redis (watch replication lag if user immediately reads own write -> pin recent writer to Primary!) -> (3) Functional partitioning -> (4) Horizontal Sharding via Consistent Hashing with virtual nodes so adding shards moves only 1/K keys cleanly instead of modulo N full migration. Protect origin DBs against Cache Stampedes (all misses recalculating one expired hot key simultaneously) via single-flight mutexes / probabilistic early refresh.`,
    architectureDiagram: `Write -> Primary DB -> WAL Binlog -> Async Read Replicas
       └─ Outbox Event -> Kafka Topic (Partitioned by entityId) -> Async Consumers
Read  -> Redis Cache (Miss -> Read DB -> Set TTL + jitter)`,
    componentResponsibilities: ['Redis: sub-ms in-memory KV/sorted-sets/hashes.', 'Kafka: durable append-only partitioned log enabling multi-consumer replay.'],
    dataFlow: 'Write updates DB + Outbox table inside one transaction -> Relay publishes Kafka event -> Cache/Search indexes update asynchronously.',
    databaseDecisions: 'Pick Shard Key matching high-cardinality equality access (e.g. `user_id` or `tenant_id`, NOT monotonically increasing `created_at` which hotspots one shard!).',
    apiDesign: 'Enforce TTL jitter (`base + rand(0..60s)`) so synchronized batch keys do not expire in one thundering herd.',
    scalabilityAndBottlenecks: 'Cross-shard JOINs fail at high scale; celebrity hotkeys bypass naive sharding unless salted (`hotkey#0..9`) or edge-cached.',
    failureScenariosAndTradeoffs: 'Async DB replication risks stale reads or committed-but-unreplicated data loss on sudden Primary failure; Kafka consumer crashes require idempotent consumers.',
    realWorldExamples: ['Discord partitioned trillions of messages in Cassandra/ScyllaDB by `(channel_id, bucket)` avoiding hot partitions.'],
    practiceQuestions: [
      'Why does sharding by `timestamp` create write hotspots whereas `hash(user_id)` distributes writes?',
      'Design Cache-Aside invalidation + read-your-own-writes safeguard right after a user updates their profile.'
    ],
    references: [{ title: 'Redis Documentation: Caching & Eviction', url: 'https://redis.io/docs/latest/develop/use/patterns/' }]
  },

  // ---- TRACK 4: DISTRIBUTED SYSTEMS ----
  {
    topicKey: 'sd_distributed_consensus_locks_idempotency_resilience',
    section: 'Distributed Systems',
    moduleNumber: 4,
    title: 'Consistency Models, Consensus (Raft), Distributed Locks, Idempotency, Rate Limiting & Circuit Breakers',
    priorityTier: 'advanced',
    recommendedMinutes: 95,
    minLevel: 'Intermediate',
    prerequisites: ['sd_data_sql_nosql_sharding_caching_queues'],
    subtopics: [
      'Linearizability vs Sequential vs Causal vs Eventual Consistency',
      'Consensus fundamentals (Raft leader election, majority quorum, Split-Brain fencing)',
      'Distributed Locks with Fencing Tokens (why TTL alone fails under GC pauses!)',
      'Idempotency Keys & Retries with Exponential Backoff + Jitter',
      'Rate Limiting (Token Bucket, Sliding Window Log/Counter) & Circuit Breakers (Closed->Open->Half-Open)'
    ],
    explanation: `Distributed systems break naive local assumptions: clocks drift (never trust wall-clock timestamps alone across servers — use Lamport/monotonic versioning), network delays can pause a lock-holder past TTL expiration, and blind retries amplify outages into thundering-herd retry storms! A safe Distributed Lock (e.g., etcd/ZooKeeper/Redlock + DB version check) pairs leases with **monotonic fencing tokens**: storage rejects stale lower tokens even if Process A froze for 20s during GC. Combine Exponential Backoff + Full Jitter with Circuit Breakers so failing dependencies trip open cleanly without exhausting upstream worker threads.`,
    architectureDiagram: `Client -> Retry w/ Backoff+Jitter + Idempotency-Key -> Circuit Breaker (Open on >50% 5xx) -> Downstream
Distributed Lock (etcd lease + fencingToken=42) -> Storage checks (incomingToken >= lastToken)`,
    componentResponsibilities: ['Consensus Store (etcd): keeps linearizable cluster leadership & config via Raft quorum.', 'Circuit Breaker: fails fast locally when downstream slows down, preventing thread-pool starvation cascades.'],
    dataFlow: 'Acquire lease (token T) -> pass T with storage write -> reject if T < stored_token -> release lease.',
    databaseDecisions: 'Idempotency table keys `(client_id, idempotency_key)` with status + stored JSON response expire via scheduled TTL cleanup.',
    apiDesign: 'Return `429 Too Many Requests` with `Retry-After` headers when Token Bucket depletes; never silently drop writes.',
    scalabilityAndBottlenecks: 'Redis distributed locks are fast/best-effort; strict correctness (avoiding double-writes on split brain) demands Raft consensus (etcd/ZK) + fencing tokens.',
    failureScenariosAndTradeoffs: 'Strict Raft consensus requires 2f+1 nodes and quorum RTT per commit, trading lower throughput/partition availability for safety.',
    realWorldExamples: ['etcd underpins Kubernetes control-plane state via Raft; Stripe uses idempotency keys on every mutating financial endpoint.'],
    practiceQuestions: [
      'Trace Martin Kleppmann’s GC-pause scenario demonstrating how Redis TTL locking without a storage fencing token still allows two processes to corrupt the same file.',
      'Why must exponential backoff include random jitter across 10,000 disconnected IoT clients?'
    ],
    references: [{ title: 'Raft Consensus Visualization', url: 'https://raft.github.io/' }]
  },

  // ---- TRACK 5: SYSTEM DESIGN PATTERNS ----
  {
    topicKey: 'sd_patterns_cdn_storage_search_notifications_obs_auth',
    section: 'System Design Patterns',
    moduleNumber: 5,
    title: 'CDN, Object Storage (S3), Search Indexing, Async Jobs, Observability & Security/Auth',
    priorityTier: 'core',
    recommendedMinutes: 85,
    minLevel: 'Intermediate',
    prerequisites: ['sd_data_sql_nosql_sharding_caching_queues'],
    subtopics: [
      'CDNs (Push vs Pull edge caching, cache invalidation, Signed URLs) & Presigned Direct-to-Object-Storage uploads',
      'Object Storage (S3 buckets, multipart upload, erasure coding durability)',
      'Search Systems (Inverted Index tokenization, Elasticsearch scatter-gather, autocomplete Tries)',
      'Background Jobs, Outbox Pattern & Priority Notification Queues',
      'Observability (Three Pillars: Structured Logs, RED/USE Metrics, OpenTelemetry Distributed Traces)',
      'Security & Auth (Short-lived JWT vs Opaque Sessions, OAuth2 PKCE, RBAC & Secret Rotation)'
    ],
    explanation: `Never stream 50MB PDFs/videos through application web servers — generate **Pre-Signed S3 PUT URLs** so browsers upload binary blobs directly to Object Storage while API servers handle tiny metadata coordination! For full-text search, relational \`LIKE '%term%'\` skips B-Tree indexes; Inverted Indexes map normalized tokens -> postings lists cleanly. Observability correlates Logs, Metrics (rate/errors/duration), and Trace IDs propagated across queues and gateways so debugging slow p99 calls takes seconds instead of guesswork.`,
    architectureDiagram: `Client -> Request Presigned PUT URL -> Direct Upload to S3 Bucket -> S3 Event -> Queue -> Async Thumbnail/Index Worker
       -> Observability: TraceID header propagated end-to-end across Gateway -> Service -> Worker`,
    componentResponsibilities: ['CDN Edge: caches immutable hashed assets (`app.8af3.js`) near end users.', 'Transactional Outbox: eliminates dual-write inconsistency between DB commit and Kafka publish.'],
    dataFlow: 'API signs URL -> Client PUTs file -> S3 emits event -> Worker updates status=READY.',
    databaseDecisions: 'Store binary paths & metadata in PostgreSQL; store actual blobs exclusively in Object Storage.',
    apiDesign: 'Support content-hash immutable caching headers (`Cache-Control: immutable, max-age=31536000`) plus short-lived JWT access tokens + rotated refresh tokens.',
    scalabilityAndBottlenecks: 'Dual-write bug (`db.save(); kafka.send();`): crash between the two loses events; solve with Transactional Outbox!',
    failureScenariosAndTradeoffs: 'Push CDN wastes storage on cold items; Pull CDN incurs origin cache-miss penalty on first edge hit.',
    realWorldExamples: ['Cloudflare R2/S3 Edge presigned URLs power modern SaaS media uploads; OpenTelemetry standardizes distributed tracing.'],
    practiceQuestions: [
      'Explain why `db.save(order)` followed immediately by `kafka.publish(orderCreated)` is NOT atomic, and how the Outbox Pattern fixes it cleanly.',
      'Contrast JWT stateless validation vs Redis stateful session revocation when an account is compromised.'
    ],
    references: [{ title: 'AWS Presigned URLs & Architecture Patterns', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html' }]
  },

  // ---- TRACK 6: PRACTICAL 10-STEP INTERVIEW DESIGN PROBLEMS ----
  {
    topicKey: 'sd_case_url_shortener_rate_limiter',
    section: 'Practical Design Problems',
    moduleNumber: 6,
    title: 'Design Case Studies: URL Shortener (TinyURL) & Distributed Rate Limiter',
    priorityTier: 'core',
    recommendedMinutes: 100,
    minLevel: 'Intermediate',
    prerequisites: ['sd_data_sql_nosql_sharding_caching_queues', 'sd_distributed_consensus_locks_idempotency_resilience'],
    isCaseStudy: true,
    subtopics: [
      'URL Shortener (Base62 / Snowflake vs KGS, 301 Permanent vs 302 Temporary redirect trade-off, Read-heavy Redis Cache)',
      'Distributed Rate Limiter (Token Bucket / Sliding Window Counter in Redis + atomic Lua script, fail-open vs fail-closed)'
    ],
    tenStepFramework: {
      1: 'Clarify requirements: TinyURL shorten(longUrl)->7-char code, redirect <10ms, analytics optional, 100M writes/mo (100:1 read/write); Rate Limiter enforces per-user/IP N req/min at API Gateway <2ms overhead.',
      2: 'Estimate scale: 100M URLs/mo = ~40 write QPS, ~4,000 read QPS, 6B URLs over 5 yrs (~6TB text + indexes). Base62 7 chars = 62^7 ≈ 3.5 trillion unique codes.',
      3: 'Define APIs: POST /v1/urls {longUrl, expiry} -> {shortCode}; GET /{code} -> 302 Location: longUrl (302 hits backend analytics; 301 caches aggressively in browser!).',
      4: 'Data models: Table `urls(short_code PK, long_url, user_id, expires_at, created_at)` sharded/partitioned by `short_code`; Redis `rl:{key}` holding `{tokens, lastRefillMs}`.',
      5: 'High-level architecture: Client -> API Gateway (Rate Limiter sidecar calling Redis cluster Lua) -> URL Read Fleet (Redis LRU hot cache -> NoSQL/Sharded KV DB) + Write Generator (Range-allocated Snowflake/Zookeeper ID counters -> Base62 encode).',
      6: 'Core components: Pre-allocated counter ranges per writer node generate collision-free unique IDs with zero runtime coordination; Atomic Redis Lua script updates Token Bucket without GET-then-SET race conditions.',
      7: 'Bottlenecks: Single viral link hot-key saturating one DB/Redis shard; synchronous click analytics slowing redirects.',
      8: 'Scalability: Replicate hot cache keys across all app-local L1 LRU caches (tiny read-only hot set fits in RAM!); stream click analytics asynchronously via Kafka -> batch OLAP store.',
      9: 'Reliability: Rate limiter defaults to fail-open (allow traffic + alert) or degraded local in-memory fallback if Redis shard temporarily drops so payments do not fail globally.',
      10: 'Trade-offs: 301 saves origin bandwidth but kills click tracking; Redis Sliding Window Log is exact per request vs Sliding Window Counter O(1) memory approximate; ZooKeeper pre-allocated blocks avoid MD5 hash-collision retries.'
    },
    explanation: `URL Shortener and Rate Limiter are foundational interview classics testing capacity estimation, hash/counter uniqueness, HTTP semantics (301 vs 302 caching vs analytics), Redis atomic Lua concurrency, and graceful degradation.`,
    architectureDiagram: `[URL Read] Client -> CDN/L7 -> App (Local Hot LRU -> Redis Cluster -> Sharded KV) -> Async Click Kafka
[Limiter]  Gateway -> Atomic Redis EVAL Lua (Token Bucket refill & consume in 1 RTT)`,
    practiceQuestions: [
      'Why do analytics-enabled URL shorteners prefer HTTP `302 Found` (or `307`) over `301 Moved Permanently`?',
      'Write the atomic race condition fixed by running Rate Limiter Token Bucket in a single Redis Lua script instead of sequential GET + SET.'
    ],
    references: [{ title: 'Redis Rate Limiting Pattern (Lua)', url: 'https://redis.io/glossary/rate-limiting/' }]
  },
  {
    topicKey: 'sd_case_notification_chat_files',
    section: 'Practical Design Problems',
    moduleNumber: 6,
    title: 'Design Case Studies: Notification Service, Real-Time Chat (WhatsApp) & File Storage (Dropbox)',
    priorityTier: 'core',
    recommendedMinutes: 110,
    minLevel: 'Intermediate',
    prerequisites: ['sd_data_sql_nosql_sharding_caching_queues', 'sd_patterns_cdn_storage_search_notifications_obs_auth'],
    isCaseStudy: true,
    subtopics: [
      'Notification System (Priority topic queues Push/SMS/Email, user preferences, DLQ, template store, dedupe/rate caps)',
      'Chat App (Persistent WebSocket stateful gateways, Chat Server->Session Registry->Message KV store bucketed by channel/sequence_id, offline sync & read receipts)',
      'File Storage Service (Block-level 4MB SHA-256 chunking + deduplication, delta sync, metadata DB vs S3 blobs, long-poll/WebSocket cross-device sync)'
    ],
    tenStepFramework: {
      1: 'Clarify requirements: Multi-channel notifications (OTP <2s high-priority vs promo bulk); 1:1 & group chat (<100ms online delivery, ordered sequence, offline queue); Cloud sync (diff block upload + offline access + conflict detect).',
      2: 'Estimate scale: 50M DAU chat * 40 msgs/day = 2B msgs/day (~23k avg QPS, ~70k peak QPS); File chunks 4MB each save ~70%+ upload bytes on small document edits.',
      3: 'Define APIs: WebSocket frame `{msgId, channelId, clientSeq, body}`; File API `POST /files/upload-manifest {chunks: [sha256...]}` -> returns missing chunks to upload via S3 Presigned URLs.',
      4: 'Data models: Chat DB partitioned by `(channel_id, msg_seq_id)` Snowflake/Lamport monotonic ID; File Metadata DB `files(file_id, version, chunks_json)`, S3 keyed by `sha256(chunk)`.',
      5: 'High-level architecture: Chat Client <-> Stateful WebSocket Gateway (registered in Redis Session Map `user -> gw_host`) -> Chat Router -> Cassandra/ScyllaDB + Push Gateway for offline users.',
      6: 'Core components: Chunked Content-Addressable Storage deduplicates identical 4MB blocks globally; Dead Letter Queues isolate flaky third-party SMS providers without blocking OTP queues.',
      7: 'Bottlenecks: Group chat fan-out in huge 5000-member channels; WebSocket node drain during rolling deploys ("thundering herd reconnect").',
      8: 'Scalability: Shard notifications across dedicated OTP/Transactional vs Bulk Promotional Kafka queues so marketing bursts never delay login OTPs.',
      9: 'Reliability: Client assigns `clientMsgId` for idempotent retry deduplication; S3 multipart resumes gracefully on mobile disconnects.',
      10: 'Trade-offs: Per-client monotonic server timestamp breaks across clocks (use per-channel sequence allocator or Snowflake); block delta sync adds client complexity vs massive bandwidth savings.'
    },
    explanation: `Real-time messaging and file synchronization reveal how stateful WebSocket edges interface cleanly with partitioned append-only history stores, deduplicated block storage, and isolated priority queues.`,
    architectureDiagram: `[Chat] Mobile <--WSS--> Chat Gateway <-> Session Registry (Redis) & Msg Store (Scylla/Cassandra)
[Files] Desktop Client hashes 4MB blocks -> Upload missing blocks direct to S3 -> Update Metadata DB`,
    practiceQuestions: [
      'How do you prevent a burst of 10 million promotional push notifications from delaying a 2-second login OTP SMS?',
      'Why does Dropbox split files into fixed/content-defined 4MB chunks hashed by SHA-256 instead of uploading whole files on every save?'
    ],
    references: [{ title: 'System Design: WebSockets & Chat / File Sync Patterns', url: 'https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API' }]
  },
  {
    topicKey: 'sd_case_feed_ecommerce_streaming_ride_scheduler',
    section: 'Practical Design Problems',
    moduleNumber: 6,
    title: 'Advanced Case Studies: News Feed, E-Commerce Backend, Video Streaming, Ride-Hailing & Job Scheduler',
    priorityTier: 'advanced',
    recommendedMinutes: 120,
    minLevel: 'Advanced',
    prerequisites: ['sd_case_url_shortener_rate_limiter', 'sd_case_notification_chat_files'],
    isCaseStudy: true,
    subtopics: [
      'News Feed (Hybrid Fan-out on Write for normal users + Fan-out on Read merge for 10M-follower celebrities)',
      'E-Commerce Checkout (Distributed Saga vs Pessimistic inventory reserve TTL lock + idempotent payment ledger)',
      'Video Streaming (Upload -> Transcode DAG into H.264/AV1 HLS/DASH adaptive bitrate chunks -> Multi-tier CDN)',
      'Ride-Hailing Uber-style (Geohash / S2 cell spatial index in memory, driver location updates every 4s, atomic trip match lock)',
      'Distributed Job Scheduler (Time-partitioned DB / Redis ZSet + Raft coordinator + worker heartbeats/leases + at-least-once idempotent jobs)'
    ],
    tenStepFramework: {
      1: 'Clarify requirements across domains: Sub-200ms News Feed assembly, strict non-oversold E-Commerce Checkout, zero-buffer adaptive Video Streaming, 4s Driver Geo Tracking, exactly-once perceived Job Scheduling.',
      2: 'Estimate scale: Feed reads >> writes (1000:1); Ride-Hailing 1M active drivers sending GPS every 4s = 250k spatial writes/sec (must stay in RAM/Geo-index, NOT disk-bound relational writes!).',
      3: 'Define APIs: `GET /feed?cursor=...`, `POST /orders/checkout` (Idempotency-Key), `GET /video/{id}/master.m3u8`, `PUT /driver/location`, `POST /jobs/schedule`.',
      4: 'Data models: Feed Inbox `SortedSet(userId -> [(postId, ts)])`; Inventory `SELECT qty FROM stock WHERE sku=? FOR UPDATE` or Redis Lua reserve w/ 10-min TTL; Quadtree/S2 geospatial cells.',
      5: 'High-level architecture: Hybrid Fan-out merges precomputed timeline cache with runtime pull from followed celebrities; Video worker DAG splits raw video into parallel GoP transcodes stored on S3 + CDN.',
      6: 'Core components: Geo-Spatial Dispatcher maps lat/lng into S2 Level-12 cells for O(1) neighbor lookup without scanning millions of drivers; Job Scheduler leases prevent duplicate worker execution.',
      7: 'Bottlenecks: Celebrity fan-out writing 20M Redis caches on one tweet ("Justin Bieber problem"); flash-sale hot SKU row-lock contention.',
      8: 'Scalability: Partition Flash Sale hot SKU across `N` virtual inventory sub-buckets (`sku_1..sku_20`) to multiply lock throughput 20x; shard Video chunks cleanly via CDN edge.',
      9: 'Reliability: E-Commerce uses compensating Saga rollbacks (release inventory lock if payment card declines); Scheduler re-queues expired lease jobs onto healthy workers.',
      10: 'Trade-offs: Fan-out-on-Write vs Fan-out-on-Read solved via Hybrid model; Pessimistic row lock prevents overselling cleanly for normal SKUs vs Optimistic CAS version / sub-bucketing on extreme flash sales.'
    },
    explanation: `Advanced distributed architectures converge on four core themes: Hybrid Fan-out (eliminating celebrity write amplification), Spatial Indexing in RAM (handling 250k+ QPS GPS telemetry), Segmented Media Pipelines (HLS adaptive bitrates on Edge CDNs), and Lease-Based Coordination + Idempotent Sagas (guaranteeing correctness under crashes).`,
    architectureDiagram: `[Feed] Author Write -> Normal: Fanout-on-Write to Followers | Celebrity: Write DB/Cache Only -> Read merges both!
[Ride] Driver GPS (4s) -> Geo-Cell Index (RAM) -> Dispatch Match Mutex -> Trip State Machine (DB)`,
    practiceQuestions: [
      'Why does pure Fan-out-on-Write collapse when an account with 25 million followers posts once, and how does the Hybrid approach fix it?',
      'Design an inventory reservation system for a flash sale of 500 phones preventing both overselling and permanent stock lock if a buyer closes the browser.'
    ],
    references: [{ title: 'Google S2 Geometry & Spatial Indexing Concepts', url: 'https://s2geometry.io/' }]
  }
];
