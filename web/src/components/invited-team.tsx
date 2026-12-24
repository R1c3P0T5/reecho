import { UntrustedText } from "@/components/untrusted-text"

export function InvitedTeam({ name }: { name: string }) {
  return (
    <p className="wrap-anywhere font-medium text-base">
      <UntrustedText>{name}</UntrustedText>
    </p>
  )
}
