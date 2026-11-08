type Handlers<Events> = { [K in keyof Events]?: Set<(payload: Events[K]) => void> }

/** A typed event emitter. `on` returns a function that removes the handler. */
export class Emitter<Events extends object> {
  #handlers: Handlers<Events> = {}

  on<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): () => void {
    const set = this.#handlers[event] ?? new Set()
    this.#handlers[event] = set
    set.add(handler)
    return () => {
      this.off(event, handler)
    }
  }

  off<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): void {
    this.#handlers[event]?.delete(handler)
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const handlers = this.#handlers[event]
    if (!handlers) return
    // A copy, so a handler that removes itself or another does not change this round.
    const round = [...handlers]
    for (const handler of round) handler(payload)
  }

  /** Whether any handler listens to `event`. */
  listens(event: keyof Events): boolean {
    return (this.#handlers[event]?.size ?? 0) > 0
  }

  removeAll(): void {
    this.#handlers = {}
  }
}
