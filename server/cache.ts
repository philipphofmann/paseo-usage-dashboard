/** Small TTL cache for settled results. Callers decide what is worth caching. */
export class TtlCache<T> {
  private value: { at: number; data: T } | null = null;
  private inflight: Promise<T> | null = null;

  constructor(
    private readonly ttlMs: number,
    private readonly shouldCache: (data: T) => boolean = () => true,
  ) {}

  async get(load: () => Promise<T>, force: boolean): Promise<T> {
    if (!force && this.value && Date.now() - this.value.at < this.ttlMs) return this.value.data;
    if (this.inflight) return this.inflight;
    const run = load()
      .then((data) => {
        if (this.shouldCache(data)) this.value = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = run;
    return run;
  }
}
