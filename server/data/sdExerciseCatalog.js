/**
 * System Design Progressive Exercises (Stages A-D) across all 8 SD curriculum topics.
 * Stage A: Component & Concept Reasoning
 * Stage B: Capacity Estimation & Data Modeling
 * Stage C: Bottleneck & Failure Analysis
 * Stage D: End-to-End Architecture Design
 */
export const SD_EXERCISE_CATALOG = [
  {
    id: 'sd_ex_found_1',
    topicKey: 'sd_foundations_requirements_cap_tradeoffs',
    stage: 'A',
    difficulty: 'Easy',
    title: 'CAP Theorem Selection: Bank Ledger vs Social View Counter',
    prompt: 'During a cross-datacenter network partition, choose CP or AP for (1) a bank balance transfer service and (2) a YouTube video view counter, and justify both.',
    rubricCriteria: ['cp', 'ap', 'consistency', 'availability', 'partition', 'stale'],
    hints: [
      'What is the worst consequence of serving stale data vs rejecting a request in each case?'
    ],
    modelAnswer: 'Bank ledger must be CP (linearizable consistency): rejecting or queuing transfers during a partition prevents double-spending. View counter should be AP: staying available and merging eventual counts is far better than failing video loads.'
  },
  {
    id: 'sd_ex_found_2',
    topicKey: 'sd_foundations_requirements_cap_tradeoffs',
    stage: 'B',
    difficulty: 'Medium',
    title: 'Back-of-the-Envelope QPS & Storage Sizing',
    prompt: 'An app has 10M DAU. Each user uploads 2 photos/day averaging 1.5MB each and reads 50 feeds/day. Estimate average upload QPS, peak upload QPS (3x), and 1-year raw photo storage.',
    rubricCriteria: ['230', '700', '30tb', '10pb', '86400', 'qps'],
    hints: ['10M * 2 = 20M uploads/day. Divide by ~86,400 seconds/day (~100k for quick math).'],
    modelAnswer: 'Uploads/day = 20M -> avg QPS ~ 20M / 86400 ≈ 231 QPS, peak ~ 700 QPS. Storage/day = 20M * 1.5MB = 30TB/day -> 1 year ≈ 30TB * 365 ≈ 10.95 PB.'
  },
  {
    id: 'sd_ex_net_1',
    topicKey: 'sd_networking_lb_gateway_microservices',
    stage: 'B',
    difficulty: 'Medium',
    title: 'L4 vs L7 Load Balancing & Consistent Hashing',
    prompt: 'When does Consistent Hashing outperform Round Robin in a load balancer, and why use an L7 API Gateway in front of internal gRPC microservices?',
    rubricCriteria: ['cache', 'affinity', 'reshard', 'tls', 'auth', 'rate limit', 'l7'],
    hints: ['Think about stateful in-memory caches behind the load balancer when a node dies.'],
    modelAnswer: 'Consistent Hashing keeps cache/shard affinity so adding or removing a node only remaps ~1/N keys instead of invalidating the entire fleet. L7 API Gateway terminates TLS, validates JWT auth, enforces rate limits, and routes external HTTP/REST to internal gRPC.'
  },
  {
    id: 'sd_ex_data_1',
    topicKey: 'sd_data_sql_nosql_sharding_caching_queues',
    stage: 'C',
    difficulty: 'Hard',
    title: 'Mitigating Cache Stampede & Replication Lag',
    prompt: 'A viral celebrity post expires from Redis at peak traffic, causing 50,000 requests/sec to hit the primary PostgreSQL DB simultaneously. Also, users who edit their profile briefly see old data. Propose fixes for both.',
    rubricCriteria: ['singleflight', 'mutex', 'jitter', 'ttl', 'primary', 'replication lag'],
    hints: ['How do you prevent 50,000 workers from recomputing the same expired key at once?'],
    modelAnswer: 'Fix cache stampede using single-flight locking (only 1 request queries DB while others wait/get stale value) plus TTL jitter and background early refresh. Fix read-your-own-writes lag by routing recent writers to the primary DB for a short window or storing a write-version token.'
  },
  {
    id: 'sd_ex_dist_1',
    topicKey: 'sd_distributed_consensus_locks_idempotency_resilience',
    stage: 'C',
    difficulty: 'Hard',
    title: 'Circuit Breaker & Distributed Lock Fencing Tokens',
    prompt: 'Why is a naive Redis SETNX TTL lock unsafe under GC pauses (split-brain), and how do fencing tokens fix it?',
    rubricCriteria: ['fencing token', 'monotonic', 'gc pause', 'lease', 'storage'],
    hints: ['What happens if Worker A pauses longer than the lock TTL, wakes up, and writes to storage after Worker B acquired the lock?'],
    modelAnswer: 'If Worker A pauses during GC past its Redis TTL, Worker B acquires the lock; when A resumes it can overwrite B data. A monotonically increasing fencing token issued by the lock service (ZooKeeper/etcd) lets the storage layer reject writes with stale tokens.'
  },
  {
    id: 'sd_ex_pat_1',
    topicKey: 'sd_patterns_cdn_storage_search_notifications_obs_auth',
    stage: 'B',
    difficulty: 'Medium',
    title: 'Direct-to-Object-Storage Presigned URLs',
    prompt: 'Why should large user video/PDF uploads use S3 presigned URLs instead of streaming through your Node/Express API servers?',
    rubricCriteria: ['bandwidth', 'memory', 'presigned', 'direct', 'bottleneck'],
    hints: ['Consider double network hop and API thread/connection pool saturation.'],
    modelAnswer: 'Streaming multi-MB files through API servers doubles bandwidth cost and ties up app connections/memory. Issuing a short-lived presigned URL lets the client upload directly to S3/object storage, leaving the API server lightweight for metadata and auth.'
  },
  {
    id: 'sd_ex_url_1',
    topicKey: 'sd_case_url_shortener_rate_limiter',
    stage: 'D',
    difficulty: 'Medium',
    title: 'Design a Distributed Rate Limiter & URL Shortener',
    prompt: 'Outline the core architecture for a URL Shortener (100M new URLs/month, 100:1 read:write) including Base62 key generation without collisions, 301 vs 302 redirect choice, and Redis caching.',
    rubricCriteria: ['base62', '302', '301', 'analytics', 'redis', 'counter', 'range'],
    hints: ['Compare 301 (browser cached) vs 302 (hits server) if you need click analytics.'],
    modelAnswer: 'Use a distributed range allocator (ZooKeeper/DB sequence ranges) -> Base62 encode unique 64-bit IDs (zero collisions). Use HTTP 302 if click analytics are required (301 if pure CDN/browser caching). Cache hot shortCode -> longURL mappings in Redis.'
  },
  {
    id: 'sd_ex_chat_1',
    topicKey: 'sd_case_notification_chat_files',
    stage: 'D',
    difficulty: 'Hard',
    title: 'Design Real-Time 1:1 & Group Chat Architecture',
    prompt: 'Design the message delivery flow for a WhatsApp-like chat system: WebSocket gateway servers, user presence, offline delivery, and message ordering.',
    rubricCriteria: ['websocket', 'presence', 'heartbeat', 'queue', 'sequence', 'cassandra'],
    hints: ['How does Server A know which WebSocket server holds Recipient B connection?'],
    modelAnswer: 'Clients keep persistent WebSockets to stateful Chat Gateways; a Redis session registry maps userId -> gatewayId. Messages persist to wide-column/partitioned storage (e.g. Cassandra/ScyllaDB by chatId + snowflake/sequence ID) and route via pub-sub or push notifications if recipient is offline.'
  },
  {
    id: 'sd_ex_feed_1',
    topicKey: 'sd_case_feed_ecommerce_streaming_ride_scheduler',
    stage: 'D',
    difficulty: 'Hard',
    title: 'Hybrid Fan-Out for Social Feed & Flash-Sale Inventory',
    prompt: 'Explain (1) why pure Fan-out-on-Write breaks for celebrities with 20M followers and how Hybrid Fan-out solves it, and (2) how to prevent overselling a 500-unit flash sale.',
    rubricCriteria: ['hybrid', 'celebrity', 'fan-out', 'redis', 'lock', 'sub-bucket', 'idempotent'],
    hints: ['Merge precomputed follower timelines with runtime pull from followed celebrities.'],
    modelAnswer: 'Hybrid Fan-out pushes posts from normal users into followers Redis timeline caches (fast reads), while celebrity posts are pulled/merged at read time (eliminating 20M-write storms). For flash sales, shard hot SKU inventory into N virtual buckets or use atomic Redis Lua decrement + DB reservation with TTL.'
  }
];
