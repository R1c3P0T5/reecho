import { visibleText } from "@/visible-text"

export function UntrustedText({ children }: { children: string }) {
  return <bdi>{visibleText(children)}</bdi>
}
