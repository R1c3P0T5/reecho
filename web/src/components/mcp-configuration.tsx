import { useId } from "react"

import { CodeBlock } from "@/components/code-block"
import { useText } from "@/i18n/language"

/** Connects an MCP client to this server with the token of a client. */
export function McpConfiguration({ token }: { token: string }) {
  const text = useText().mcpConfiguration
  const headingId = useId()
  const configuration = {
    mcpServers: {
      reecho: {
        type: "http",
        url: `${location.origin}/mcp`,
        headers: { Authorization: `Bearer ${token}` },
      },
    },
  }
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="font-medium">
        {text.title}
      </h3>
      <p className="text-pretty text-muted-foreground">{text.hint}</p>
      <CodeBlock
        code={JSON.stringify(configuration, null, 2)}
        language="json"
      />
    </section>
  )
}
