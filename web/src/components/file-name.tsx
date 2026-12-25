import { UntrustedText } from "@/components/untrusted-text"

/** Keeps runs of spaces, which can push the true ending of a name out of sight. */
export function FileName({ children }: { children: string }) {
  return (
    <span className="wrap-anywhere min-w-0 whitespace-break-spaces font-mono text-[13px]">
      <UntrustedText>{children}</UntrustedText>
    </span>
  )
}
