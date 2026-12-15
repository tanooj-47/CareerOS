import { loadDatabase, saveDatabase } from '../db.js';

/**
 * Runtime Background Sync Scheduler
 * Polls due adapters strictly according to per-source interval & exponential backoff,
 * applies inter-request rate limiting, isolates adapter failures, and persists source health.
 */
export class SyncSchedulerService {
  constructor(ingestionService, sourceRegistry) {
    this.ingestionService = ingestionService;
    this.sourceRegistry = sourceRegistry;
    this.timer = null;
    this.running = false;
    this.tickInFlight = false;
    this.lastTickAt = null;
    this.tickIntervalMs = 5 * 60 * 1000; // Check due queues every 5 minutes in live server
  }

  selectDueAdapters(sourceHealth = {}, nowMs = Date.now(), forceAll = false) {
    const enabled = this.sourceRegistry.getEnabledAdapters();
    if (forceAll) return enabled;

    return enabled.filter(adapter => {
      const h = sourceHealth[adapter.id];
      if (!h || !h.nextAllowedSyncAt) return true;
      const nextMs = new Date(h.nextAllowedSyncAt).getTime();
      return isNaN(nextMs) || nowMs >= nextMs;
    });
  }

  async runScheduledPass(db, options = {}) {
    const nowMs = options.nowMs || Date.now();
    this.lastTickAt = new Date(nowMs).toISOString();

    if (Array.isArray(db.customJobSources) && typeof this.sourceRegistry.registerCustomSources === 'function') {
      this.sourceRegistry.registerCustomSources(db.customJobSources);
    }

    const dueAdapters = this.selectDueAdapters(db.sourceHealth || {}, nowMs, Boolean(options.forceAll));
    if (dueAdapters.length === 0) {
      return {
        status: 'NO_DUE_SOURCES',
        checkedAt: this.lastTickAt,
        sourcesPolled: 0,
        newAdded: 0,
        updatedCount: 0,
        expiredMarked: 0
      };
    }

    const syncRun = await this.ingestionService.runSync(db, {
      verifyLinks: Boolean(options.verifyLinks),
      adapters: dueAdapters,
      rateLimitDelayMs: options.rateLimitDelayMs ?? 120
    });
    return syncRun;
  }

  start({ initialDelayMs = 15000, tickIntervalMs = 5 * 60 * 1000 } = {}) {
    if (this.running || process.env.NODE_ENV === 'test') return;
    this.tickIntervalMs = tickIntervalMs;
    this.running = true;

    const executeTick = async () => {
      if (this.tickInFlight) return;
      this.tickInFlight = true;
      try {
        const db = loadDatabase();
        const run = await this.runScheduledPass(db, {
          verifyLinks: false,
          rateLimitDelayMs: 200
        });
        if (run && run.sourcesPolled > 0) {
          saveDatabase(db);
        }
      } catch (err) {
        console.error('[Orbit Scheduler] Tick failed safely:', err.message);
      } finally {
        this.tickInFlight = false;
      }
    };

    const initTimer = setTimeout(executeTick, initialDelayMs);
    if (initTimer.unref) initTimer.unref();

    this.timer = setInterval(executeTick, this.tickIntervalMs);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
  }

  getStatus(db = null) {
    return {
      running: this.running,
      lastTickAt: this.lastTickAt,
      tickIntervalMs: this.tickIntervalMs,
      totalRegisteredAdapters: this.sourceRegistry.getAdapters().length,
      dueNowCount: db ? this.selectDueAdapters(db.sourceHealth || {}, Date.now(), false).length : 0
    };
  }
}
