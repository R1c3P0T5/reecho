/** Newest first. */
export type LoadedEvents<Event> = {
  events: Event[]
  /** Loads the events that follow, unless there are none. */
  loadOlder?: () => Promise<LoadedEvents<Event>>
}
