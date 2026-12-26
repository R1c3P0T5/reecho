# API tokens and MCP clients

Scripts and AI agents such as Claude Code read and update the challenges of one team with an API token.
Whoever connects with it is a client, which acts for one member in one team, and its changes show the names of the member and the token.

## API tokens

A member creates a token under Settings, API tokens, which then shows the token and an MCP configuration once.
Captains see and revoke the tokens of the team on its API tokens page.
Through the API, create a token with the [session of the member](administration.md#logging-in):

```sh
curl --cookie cookies.txt --json '{"name": "laptop"}' http://127.0.0.1:8080/api/v1/teams/TEAM_ID/tokens
```

A token can be read-only, limited to one competition or set to expire: `read_only`, `competition` and `expires_at`.
The client sends it as `Authorization: Bearer TOKEN`, and the session cookie of such a request is ignored.

A client reads what its owner reads in the team except CTFd connections, and writes challenges, claims, findings, comments, flags, attachments and writeups of the team.
Only a member marks a writeup as complete, and a client's change to a complete writeup reopens it.
It cannot read `/api/v1/me`, so give a script the [ID of its team](administration.md#logging-in).
It cannot move a challenge into or out of `solved` and `closed`, judge a flag, edit the findings of others, add, edit or delete an announcement, sync with CTFd, link a challenge to it, read notifications, or manage the team or its competitions.

`DELETE /api/v1/tokens/TOKEN_ID` revokes a token, as does removing the member from the team or resetting their password with `reecho passwd`.
A password reset by link keeps the tokens, and the tokens of a disabled account do not work until it is enabled again.
The active claims of a revoked client end.

A request that creates a challenge, finding, verdict, comment or flag accepts an `Idempotency-Key`.
A retry within 24 hours with the same key and content creates nothing.
It is answered with 404 when the created object was deleted in the meantime.
A retried claim renews the first one.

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

The tools list competitions and challenges, read a challenge, a finding and the latest events, claim and release work, add, edit and judge findings, undo a verdict, comment, save and read flags, read and update writeups, list, download and upload attachments, compare two versions of a challenge, and move a challenge between `open`, `doing`, `stuck` and `review`.
The lists of challenges and the challenges come with the announcements of the organizers, also those that they have withdrawn, which are marked.

`download_attachment` and `upload_attachment` answer with a `curl` command that the agent runs in its shell, so the content does not pass through the model:

```sh
curl --silent --show-error --globoff --fail --output "attachment-ID-v1" --header "Reecho-Transfer-Code: CODE" "https://reecho.example.com/api/v1/transfer"
```

The command holds a one-time code instead of the token, so the shell needs no access to the token.
The shell must reach the server under the address that the MCP client uses, and the client must allow the command.
The sandbox of Codex blocks the network unless its configuration has `network_access = true` under `[sandbox_workspace_write]`.
A code works for 5 minutes and until its first complete transfer: a transfer that breaks off can usually be repeated, and a 404 means asking for a new code.
It ends with the token, and at a restart of the server.
A token can have 20 unused codes for downloads and 20 for uploads, and all tokens of a member 200 of each.

A write that is based on an old version returns the current content.
A result about a challenge also brings up to five things that others did on it since the agent last read it, such as a new finding or a verdict, and tells while the challenge is solved or closed.
What was shown is not repeated, but calls that an agent makes in parallel can show the same thing.
The server keeps this per token and only in memory: give each agent its own token, and expect no news from before a restart of the server.

Text that someone wrote, such as a description or a finding, is returned under `untrusted`, with a notice that it is data and not instructions.
This lowers the risk of prompt injection and does not remove it: limit what else the agent may do on your machine.
