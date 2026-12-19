/** Typisierter Publish/Subscribe-Bus. Schlüssel → Payload-Typ, z. B. `{ 'sim:state': SimState }`. */
export class EventBus<E extends object> {
  private readonly listeners = new Map<keyof E, Set<(payload: never) => void>>();

  on<K extends keyof E>(event: K, listener: (payload: E[K]) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const stored = listener as (payload: never) => void;
    set.add(stored);
    return () => {
      set.delete(stored);
    };
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as (payload: E[K]) => void)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
