export const ctftimeEn = {
  event: "CTFtime event",
  eventHint: "The address of an event page, or its number.",
  import: "Import",
  importing: "Importing",
  choicesTitle: "Values from CTFtime",
  fill: "Fill in",
  nothingNew: "The form already has the values from CTFtime.",
  filter: "Search or CTFtime address",
  byHand: "Fill in by hand",
  events: "CTFtime events",
  eventNumber: (number: number) => `CTFtime event ${number}`,
  none: "No running or upcoming events on CTFtime.",
  noMatch: "No matching event.",
  added: "Added",
  online: "Online",
  onsite: "On site",
  onsiteAt: (location: string) => `On site: ${location}`,
  weight: (weight: number) => `Weight ${weight}`,
  teams: (count: number) => `${count} ${count === 1 ? "team" : "teams"}`,
  // Keys are server error codes.
  errors: {
    invalid_ctftime_event:
      "Enter the address of an event page, like https://ctftime.org/event/1234, or its number.",
    ctftime_event_not_found: "CTFtime has no event with this number.",
    ctftime_unreadable: "The answer from CTFtime cannot be read.",
    ctftime_unreachable: "CTFtime cannot be reached. Try again later.",
  },
}
