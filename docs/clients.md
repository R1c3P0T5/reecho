# API tokens and MCP clients

English | [繁體中文](clients.tw.md)

Scripts and AI agents use an API token to connect as a client, which acts for one member in one team.
Its changes show the names of the member and the token.

## API tokens

A member creates a token under Settings, API tokens, and **sees it only once**; captains revoke tokens on the API tokens page of the team.
Through the API, use the [session of the member](administration.md#logging-in):

```sh
curl --cookie cookies.txt --json '{"name": "laptop"}' http://127.0.0.1:8080/api/v1/teams/TEAM_ID/tokens
```

A token can be read-only, limited to one competition or set to expire: `read_only`, `competition` and `expires_at`.
The client sends it as `Authorization: Bearer TOKEN`.

A client reads what its owner reads in the team, and writes challenges, claims, findings, comments, flags, attachments and writeups.
A client cannot:

- read CTFd connections, notifications or `/api/v1/me`, so give a script the [ID of its team](administration.md#logging-in),
- move a challenge into or out of `solved` and `closed`,
- judge a flag, or edit the findings of others,
- mark a writeup as complete (its change to a complete one reopens it),
- add, edit or delete an announcement,
- sync with CTFd or link a challenge to it,
- manage the team or its competitions.

`DELETE /api/v1/tokens/TOKEN_ID` revokes a token, as does removing the member from the team or resetting their password with `reecho passwd`.
A password reset by link keeps the tokens, and the tokens of a disabled account do not work until it is enabled again.
The claims of a revoked client end.

A request that creates a challenge, finding, verdict, comment or flag accepts an `Idempotency-Key`: a retry within 24 hours with the same key and content creates nothing.

## Connecting an MCP client

`/mcp` serves the [Model Context Protocol](https://modelcontextprotocol.io/) over Streamable HTTP and accepts only an API token.
Claude Code (`.mcp.json`), Grok Build (formerly Cursor, `.cursor/mcp.json`), Antigravity (`.agents/mcp_config.json`) and Gemini CLI (`.gemini/settings.json`) take this configuration:

```json
{
  "mcpServers": {
    "reecho": {
      "type": "http",
      "url": "https://reecho.example.com/mcp",
      "headers": { "Authorization": "Bearer TOKEN" }
    }
  }
}
```

`.vscode/mcp.json` of VS Code takes the same entry under `servers` instead of `mcpServers`.
Claude Code can also add the server with one command:

```sh
claude mcp add --transport http reecho https://reecho.example.com/mcp --header "Authorization: Bearer TOKEN"
```

Codex reads the token from an environment variable, which `bearer_token_env_var` names in `~/.codex/config.toml`:

```toml
[mcp_servers.reecho]
url = "https://reecho.example.com/mcp"
bearer_token_env_var = "REECHO_TOKEN"
```

This command adds the same entry:

```sh
codex mcp add reecho --url https://reecho.example.com/mcp --bearer-token-env-var REECHO_TOKEN
```

Set `REECHO_TOKEN` to the token before starting Codex.

A file that holds the token is as private as the token, so keep it out of version control.
The `claude` command also leaves the token in the shell history and, while it runs, in the process list.
To avoid that, write `"Bearer ${REECHO_TOKEN}"` in `.mcp.json` or `.gemini/settings.json`, and Claude Code or Gemini CLI reads the token from that environment variable.
Grok Build does the same with `"Bearer ${env:REECHO_TOKEN}"` in `.cursor/mcp.json`.

## What an agent can do

Through the tools, an agent reads competitions, challenges and events, claims work, records and judges findings, comments, saves flags, writes writeups, transfers attachments and moves a challenge between `open`, `doing`, `stuck` and `review`.

`download_attachment` and `upload_attachment` answer with a `curl` command that the agent runs in its shell:

```sh
curl --silent --show-error --globoff --fail --output "attachment-ID-v1" --header "Reecho-Transfer-Code: CODE" "https://reecho.example.com/api/v1/transfer"
```

The shell must reach the server under the address that the MCP client uses, and the client must allow the command.
The sandbox of Codex blocks the network unless its configuration has `network_access = true` under `[sandbox_workspace_write]`.
The command holds a one-time code instead of the token.
It works for 5 minutes, until one complete transfer, and ends with the token or a server restart; a 404 means asking for a new one.
A token can have 20 unused codes for downloads and 20 for uploads, and all tokens of a member 200 of each.

**Give each agent its own token**: a result tells an agent what others did on the challenge since the token last read it.

Text that someone wrote is returned under `untrusted`, as data and not instructions.
This lowers the risk of prompt injection and does not remove it: limit what else the agent may do on your machine.
