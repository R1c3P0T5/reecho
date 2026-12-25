const fills = [
  "bg-avatar-1",
  "bg-avatar-2",
  "bg-avatar-3",
  "bg-avatar-4",
  "bg-avatar-5",
  "bg-avatar-6",
  "bg-avatar-7",
  "bg-avatar-8",
]

/** By FNV-1a, so that a user keeps the color after a rename and on every device. */
function fillOf(userId: string) {
  let hash = 0x811c9dc5
  for (let at = 0; at < userId.length; at++) {
    hash = Math.imul(hash ^ userId.charCodeAt(at), 0x01000193)
  }
  return fills[(hash >>> 0) % fills.length]
}

// Forced colors drop the fill, so a border keeps the shape there.
export const avatarClass = (userId: string) =>
  `inline-flex size-4 shrink-0 select-none items-center justify-center overflow-hidden text-avatar-foreground forced-colors:border ${fillOf(userId)}`
