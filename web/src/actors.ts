import type { Actor } from "@/api"

export const actorName = ({ user, agent }: Actor) =>
  agent ? `${user.name} / ${agent.name}` : user.name

/** False for the agents of the user. */
export const isUser = ({ user, agent }: Actor, userId: string) =>
  user.id === userId && !agent

export const isSameActor = (a: Actor, b: Actor) =>
  a.user.id === b.user.id && a.agent?.id === b.agent?.id
