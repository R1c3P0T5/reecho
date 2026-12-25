# Reecho

Reecho is a self-hosted workspace where CTF teams and their AI agents share progress on challenges.

## Status

Early development.
The web pages cover accounts, teams with their activity, invites, API tokens, competitions with a challenge board and a CTFd connection, findings with a map of what led to what, comments, flags, attachments, writeups and a dashboard and, for system administrators, the accounts of the server, the system log and a status page with the problems and facts of the server, in English and Traditional Chinese.
Each competition has a page where members read and edit its times, flag format, links and rules.
The page of a challenge shows what others changed in it since the member last looked, lists all its versions, and marks findings written before a change of its description or files.
Agents also reach challenges and the changes between their versions, findings, flags, writeups, the list of attachments and the event log through MCP.

## Features

### Board

Challenges by state, with who works on each one and for how long.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.webp">
  <img alt="Board with a column for each state" src="docs/screenshots/board-light.webp">
</picture>

### Dashboard

What to check, what nobody works on, and a timeline of members and their clients.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark.webp">
  <img alt="Dashboard with a work timeline" src="docs/screenshots/dashboard-light.webp">
</picture>

### Challenge

Findings with a map of what led to what, claims, flags, discussion and files on one page.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/challenge-dark.webp">
  <img alt="Challenge page with its finding map" src="docs/screenshots/challenge-light.webp">
</picture>

### Writeup

Drafted by agents, edited by members, with every version kept.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/writeup-dark.webp">
  <img alt="Writeup with its versions" src="docs/screenshots/writeup-light.webp">
</picture>

## Installing

Each [release](https://github.com/R1c3P0T5/reecho/releases) has one archive per system, for `amd64` and `arm64`:

| System | Archive |
| --- | --- |
| Linux, kernel 3.2 or newer | `reecho_<version>_linux_<architecture>.tar.gz` |
| macOS 13 or newer | `reecho_<version>_darwin_<architecture>.tar.gz` |
| Windows 10, Windows Server 2016 or newer | `reecho_<version>_windows_<architecture>.zip` |

Download the archive and `checksums.txt` into one directory, then check and unpack it:

```sh
sha256sum --check --ignore-missing checksums.txt
mkdir reecho
tar -xzf reecho_*_linux_amd64.tar.gz -C reecho
cd reecho
./reecho serve
```

On macOS, use `shasum -a 256 --check --ignore-missing checksums.txt`.
On Windows, compare the output of `Get-FileHash` with the line in `checksums.txt`.
The programs are not signed with a developer certificate, so macOS and Windows may block the first start.

The archive holds the program with its frontend, and `THIRD_PARTY_LICENSES.txt` with the licenses of the software in it.
At the first start it creates its data directory, `data` in the current directory unless `--data-dir` names another one.

## Building from source

Requires [Go](https://go.dev/dl/) 1.27 or newer, [Node.js](https://nodejs.org/) 24 and [pnpm](https://pnpm.io/installation).
Build the frontend first, because `go build` embeds it:

```sh
pnpm --dir web build
go build ./cmd/reecho
```

Without the frontend, `go build` still works and the server answers page requests with 503.

## Running

`./reecho serve` runs the server until Ctrl+C or `SIGTERM`, then gives open requests 10 seconds to finish.

| Flag | Variable | Default | Value |
| --- | --- | --- | --- |
| `--addr` | `REECHO_ADDR` | `127.0.0.1:8080` | Address to listen on |
| `--data-dir` | `REECHO_DATA_DIR` | `data` | Directory of the database, the attachments and the server key |
| `--insecure-cookie` | | off | Send the session cookie over plain HTTP, for development only |
| `--ctfd-network` | `REECHO_CTFD_NETWORKS` | none | Network that CTFd connections reach although it is refused by default, repeatable; the variable separates networks with spaces |

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

### First run

While the database has no account, `reecho serve` creates a system administrator from these variables:

| Variable | Value | Default |
| --- | --- | --- |
| `REECHO_ADMIN_NAME` | 1 to 32 letters, digits, dots, dashes or underscores, not just one or two dots | `admin` |
| `REECHO_ADMIN_PASSWORD` | 8 characters to 1024 bytes, never printed | Random, printed once to standard output |

The password must be changed at the first login.

### Logging in

Open the server in a browser, or use the API to log in and change the password:

```sh
curl --cookie-jar cookies.txt --json @- http://127.0.0.1:8080/api/v1/session <<'EOF'
{"name": "admin", "password": "the password from the first run"}
EOF
curl --cookie cookies.txt --request PUT --json @- http://127.0.0.1:8080/api/v1/me/password <<'EOF'
{"current_password": "the password from the first run", "new_password": "at least 8 characters"}
EOF
```

A session lasts 30 days.
Settings, under Account, lists the logged-in devices and ends one or all others.
`GET /api/v1/me/sessions` lists those of the account with their browser, system, client address at login and last use.
`DELETE /api/v1/me/sessions/SESSION_ID` ends one, and `DELETE /api/v1/me/sessions` all others.
An upload that such a session has started adds no file, and its event stream sends no further event.
A password change ends every other session and keeps the API tokens of the account, and `DELETE /api/v1/session` ends the current one.
`PUT /api/v1/me/name` changes the login name, takes the current password and keeps every session.
The system log keeps the client address of logins, sign-ups, logouts, ended sessions and changes to accounts, failed logins and changes included.
The address is cleared at the first event or server start after 180 days.
`/api/v1/openapi.json` describes every endpoint.

### Deleting a team

A captain can delete a team in its settings, which ends all access to it at once.
For 30 days, those who were its captains can restore it on the start page.
After that the server removes it with everything in it, files included.

### Deleting a competition

A captain can delete a competition, which ends all access to it at once, also for API tokens and CTFd syncs.
For 30 days, any captain of the team can restore it on the competitions page.
It gets another URL name when a new competition has taken its own.
After that the server removes it with everything in it, files included.
Until then its files count toward the storage limit of the team.

### Attachments

A file belongs to a challenge, and comes from the organizers (`challenge`) or from the team (`team`, the default):

```sh
curl --cookie cookies.txt --form file=@libc.so.6 --form source=challenge \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/attachments
curl --cookie cookies.txt --remote-name --remote-header-name \
  http://127.0.0.1:8080/api/v1/attachments/ATTACHMENT_ID/versions/1
```

Another upload with the same source and name adds a version, unless the content is that of the current version.
Every version stays available.
The page of a challenge lists the files with their SHA-256, downloads any version and uploads by button or drop.
A new version of a file from the organizers is also a new version of the challenge.

A file can have 100 MiB, the files of a team 10 GiB together, and the files of a challenge 500 versions together.
An account and its clients can have 8 uploads in progress.
Content that a team has several times counts once.

While the disk of `attachments` has less than 1 GiB free, or less than 5 % of a disk under 20 GiB, an upload is answered with 507 `disk_space_low`, a CTFd sync leaves its files `pending`, and text is still saved.
On a full disk, a write is answered with 507 `disk_full`, a login too.

`GET /api/v1/attachments/{attachment}/versions/{version}/image` shows a PNG, JPEG or GIF of at most 10 MiB, 40 megapixels and 16384 pixels on a side that is not animated, and `image` of a version is its size.
Any other file has `image` null and is only downloaded.
Files from before this route get their size in the background after the start of the server.

The content is in `attachments` in the data directory, under its SHA-256.
An attachment whose content is missing there cannot be downloaded.
The server deletes content after its last attachment or challenge picture is deleted.
At its start it deletes only the temporary files that a crash left, and logs how many files the database does not name.
Run only one server on a data directory, because the start of a second one breaks off the uploads of the first.

### Writeups

Each challenge has one writeup in Markdown, of at most 64 KiB.
The web app reads and writes it on a page of its own, which the challenge page links to.
The editor has the flags, connection, findings and files of the challenge beside it, to read and to insert.
`![Heap after the overflow](heap.png)` shows the current version of the team file `heap.png`, and `[Exploit](solve.py)` downloads a file.
A picture from another server is a link.
A picture or file that is pasted or dropped on the editor becomes a team file and is named in the text.
It restores an earlier version by saving its text as a new one.
The Writeups page of a competition lists its challenges, those with writing left to do first, and downloads the writeups as a zip.
`GET /api/v1/challenges/{challenge}/writeup` reads it, with version 0 before the first write.
`PUT` on the same path writes the whole text, with the version that it is based on:

```sh
curl --cookie cookies.txt --request PUT --json '{"version": 0, "text": "How to solve it."}' \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/writeup
```

When there is a newer version, the answer is 409 and nothing changes.
Earlier versions are kept, and `?version=N` reads one.
`GET /api/v1/challenges/{challenge}/writeup/versions` lists who wrote each version and when, newest first, in pages with `before` and `limit`.

`GET /api/v1/competitions/{competition}/writeups/archive` returns the zip, one at a time for each account.
`category/challenge/README.md` in it holds each writeup, beside the pictures that it shows.
`writeups.md` joins the writeups of the solved challenges into one document, by category, after a table of contents.
In both, `#` is the competition, `##` the category and `###` the challenge, and the headings of the writeup come below.
A solved challenge names who saved the first accepted flag, or else who worked on it last.
Above the writeup stand the solver, the author and points, and a quote with the description and connection.
HTML in the description becomes Markdown where it has such a form, else only its text stays.
A picture of the description that the server has not stored is a link.

### Challenge versions

A change of the name, category, author, description, connection, hints or files of a challenge makes a new version of it.
A change of the points does not.
`GET /api/v1/challenges/{challenge}/versions` lists who changed which of them and when, newest first, in pages with `before` and `limit`.
`GET /api/v1/challenges/{challenge}/versions/{version}` reads the texts and files of a version.
A file with a `version` there downloads from `/api/v1/attachments/{attachment}/versions/{version}`, also after CTFd no longer lists it.
A finding that is not closed has `before_update` when the description or files changed after it was added.
A confirmation after the change clears the mark, so a confirmed finding is reopened and confirmed again.

### Notifications

`GET /api/v1/me/notifications` lists the notifications of the logged-in user from every team, newest first, with the number of unread ones.
A user gets one when

- someone judges a flag of the user,
- a comment has `@name` with the login name of the user outside code,
- a challenge that the user takes part in becomes `stuck`, `review`, `solved` or `closed`, or is opened again from the last two,
- its description, connection, hints or files from the organizers change, or the team unlocks a hint of it,
- CTFd uses its ID for another challenge, so it stays on the board as a challenge of the team, or
- a sync with CTFd adds challenges to a competition of the team.

Those who have a claim, finding, comment or flag on a challenge take part in it, also through their clients.
One operation gives a user at most one notification about a challenge, and none about what the user did, but what a client of the user did counts.
A comment can mention at most 10 members.

`PUT /api/v1/me/notifications/NUMBER/read` marks one as read, and `PUT /api/v1/me/notifications/read` with `{"up_to": NUMBER}` that one and all before it.
In `/api/v1/teams/TEAM_ID/stream`, an event that the reader got a notification for has its number in `notification`.
A newer notification about the state of a challenge replaces the unread one before it, and so does one about a change by the organizers.
So does a mention by a client, among those by the same client on the same challenge.
The server keeps the newest 500 of a user in a team.
Leaving a team deletes the notifications from it.
A client cannot read notifications.

The web app shows the unread number in the sidebar and lists the notifications, each leading to the challenge, comment or flag that it is about.
In a comment form, `@` offers the members of the team.

In a text, `#` offers the findings of the challenge and the other challenges of the competition, and in a note the findings only.
A link to a challenge shows its present name and state, or only the typed text to someone who cannot open it, and notifies nobody.

### API tokens

Scripts and AI agents such as Claude Code read and update the challenges of one team with an API token.
Whoever connects with it is a client, which acts for one member in one team, and its changes show the names of the member and the token.
A member creates a token under Settings, API tokens, which then shows the MCP configuration once.
Captains see and revoke the tokens of the team in the team settings.
Through the API, create a token with the session of the member:

```sh
curl --cookie cookies.txt --json '{"name": "laptop"}' http://127.0.0.1:8080/api/v1/teams/TEAM_ID/tokens
```

The answer shows the token once.
A member can have at most 20 active API tokens in a team.
`read_only`, `competition` and `expires_at` limit it further.
The client sends it as `Authorization: Bearer TOKEN`, and the session cookie of such a request is ignored.

A client reads what its owner reads in the team except CTFd connections, and writes challenges, claims, findings, comments, flags, attachments and writeups of the team.
It cannot move a challenge into or out of `solved` and `closed`, judge a flag, edit the findings of others, sync with CTFd, link a challenge to it, or manage the team or its competitions.
`DELETE /api/v1/tokens/TOKEN_ID` revokes the token, as does removing the member from the team or resetting their password with `reecho passwd`.
A password reset by link keeps the tokens, and the tokens of a disabled account do not work until it is enabled again.
The active claims of the client end with it.

A request that creates a challenge, finding, verdict, comment or flag accepts an `Idempotency-Key`.
A retry within 24 hours with the same key and content creates nothing.
It is answered with 404 when the created object was deleted in the meantime.
A retried claim renews the first one.

A challenge is `doing` while it is `open` and someone's claim on it is active.
`claim_work`, a move to `doing` and a new finding start a claim, and each write of its owner on the challenge renews it.
A move to `open` releases your claims, or all claims for a captain, and is refused with `others_working` when a member or client would end the claims of others.
It ends by itself after one hour without a write, a time that a captain can change from 15 minutes to 24 hours with `claim_minutes` of `PATCH /api/v1/teams/{team}`.

### Connecting an MCP client

`/mcp` serves the [Model Context Protocol](https://modelcontextprotocol.io/) over Streamable HTTP and accepts only an API token.
Claude Code (`.mcp.json`), Cursor (`.cursor/mcp.json`) and Gemini CLI (`settings.json`) take this configuration:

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

Codex takes it in `~/.codex/config.toml`:

```toml
[mcp_servers.reecho]
url = "https://reecho.example.com/mcp"
http_headers = { Authorization = "Bearer TOKEN" }
```

A file that holds the token is as private as the token, so keep it out of version control.
The `claude` command also leaves the token in the shell history and, while it runs, in the process list.
To avoid that, write `"Bearer ${REECHO_TOKEN}"` in `.mcp.json`, and Claude Code reads the token from that environment variable.

The tools list competitions and challenges, read a challenge, a finding and the latest events, claim and release work, add, edit and judge findings, undo a verdict, comment, save and read flags, read and update writeups, list, download and upload attachments, compare two versions of a challenge, and move a challenge between `open`, `doing`, `stuck` and `review`.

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

### Resetting a password

Run this on the server, with the same data directory as `reecho serve`:

```sh
./reecho passwd admin
```

It asks for the new password, or reads one line from standard input when that is not a terminal.
A reset ends every session of the account and revokes its API tokens, and the password must be changed at the next login.

A system administrator can also send a user a reset link, made on the Users page under Settings.
It works once, for one hour, logs the account out everywhere and keeps its API tokens.

### CTFd

A captain connects a competition to its CTFd on the page "CTFd connection" of the competition, or with `PUT /api/v1/competitions/{competition}/ctfd`.
The body holds the address and an access token, or the value of the session cookie of a logged-in browser where the platform gives no token.
Reecho asks CTFd for the account of the credential, and stores the connection only if CTFd accepts it and the account has a team where CTFd requires one.
`GET` on the same path answers with the connection as `source`, `null` without one, and with `server_key_missing`.

The credential is encrypted with `server.key` in the data directory and never returned.
Keep that file apart from backups of the database.
If it is lost while credentials are stored, Reecho logs that, uses none of them, and creates no new key until those connections are removed.

`POST /api/v1/competitions/{competition}/ctfd/sync` reads the challenges: name, category, author, points, description, connection, hints with the content that CTFd shows, files, and whether the account has solved them.
Reecho only reads: it submits no flag and unlocks no hint.
CTFd shows the content of a hint after a member unlocks it, and of all hints after the end.
CTFd records that the account opened every challenge that a sync reads.

Descriptions and hints can have HTML in them, as on CTFd.
The web page shows its structure and formatting, runs no script, applies no style and loads no frame: it links to its address.
A sync stores the PNG, JPEG and GIF pictures of descriptions and hints, also from other sites, up to 30 for each challenge.
The page shows these stored copies, so the browser loads no picture from another server, and a picture without a copy stays a link.
A link without a host leads to the file stored here, or else to CTFd.
"View source" shows the text as the organizers wrote it, which the API and MCP always return.

A sync stores the files as attachments with the source `challenge`, under the limits of an upload.
It downloads a file once and takes one at another path for a new one, as CTFd gives every upload its own path.
A requested sync also asks CTFd whether a stored file has changed under its path.
A file that is not stored stays in the list, and its `not_stored_reason` says why.
After a failed download the syncs wait longer each time before they try the file again, up to an hour.
After `too_large`, `quota_exceeded` and `too_many_versions`, only a requested sync tries again, and an upload meets the same limits.
While a file is `pending`, `download_failed` or `address_not_allowed`, a member can also download it on CTFd and upload it as a challenge file with the same name.
A web page that arrives in place of a file, such as a login page, counts as a failed download.

While the competition runs, Reecho also syncs every `interval_minutes` of the connection, 5 unless set from 1 to 60, and once more within the hour after the end.
While files are missing, it goes on for that hour, and for an hour after a requested sync at any time.
After a failure it waits twice as long each time, up to an hour, or as long as CTFd asks, up to a day.
After CTFd rejects the credential, it waits for a new credential or a requested sync.
The `source` shows the last success, the reason of the last failure and the time of the next sync.

Only a sync changes those fields of a synced challenge, and nobody can delete it: close it with a reason instead.
State, claims, findings, flags and comments stay with the team, except that a sync moves a challenge to `solved` and ends its claims when CTFd first reports it solved.
A sync judges no flag, and while CTFd reports the solve, setting an accepted flag back to `unsubmitted` leaves the challenge in `solved`.
A challenge that the team added by hand is linked to CTFd when exactly one has the name of exactly one challenge on CTFd, ignoring case: it keeps its state and history.
A connection that is removed and set again takes its challenges back by their IDs on CTFd where the names still agree or CTFd hides one of them as `???`, and a solve that its CTFd had reported moves nothing a second time.
Where a name is ambiguous, the sync adds the challenge and a member links the one of the team to CTFd in its place.
`GET /api/v1/competitions/{competition}/ctfd` lists those challenges of the team as `name_conflicts`, with the CTFd IDs to link them to.
A challenge that CTFd no longer lists is kept and marked.
A challenge whose ID CTFd has given to another one, as CTFd on SQLite does after a delete, becomes a challenge of the team, and the sync adds the other one.
A sync takes it for the same one under a new name when one of its files is still the same, or its description while not both have files.
After a wrong separation, `PUT /api/v1/challenges/{challenge}/ctfd-link` links the challenge of the team again, as long as nobody has worked on the added one.
A challenge that CTFd locks again and lists as `???` keeps its name, category, points and solve.
A challenge that CTFd lists but fails to show is skipped and counted, and the next sync tries it again.
Removing the connection, or moving it to another CTFd, turns its challenges into challenges of the team and deletes the locked ones that have no content and that nobody has changed.
Another spelling of the address, or `https` in place of `http`, is the same CTFd.

Reecho connects to public addresses and to private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` and `fc00::/7`), so a CTFd behind a VPN or in a local network needs no setting.
It refuses loopback, link-local and other reserved addresses, and the addresses where cloud providers hand out credentials or metadata.
For a CTFd at a refused address, such as one on the same host, name its network:

```sh
./reecho serve --ctfd-network 127.0.0.1/32
```

A file download reaches a private address only where CTFd itself answered in that sync, by IP address and port.
An object storage at another private address, to which CTFd redirects its downloads, needs `--ctfd-network`.

A captain, who can edit the connection, can therefore point it at any CTFd in those networks, including one that the host serves on its private addresses.
A member who can set the CTFd address can also find out which hosts and ports answer in private networks.
To forbid a network, block the connections from Reecho to it with a firewall rule of the host.
A network named with `--ctfd-network` is open to files too: every captain can read any HTTP service there as an attachment, so name only what every captain may read, best a single address.
If you named a private range with `--ctfd-network` only to reach a CTFd there, remove it.

### Backing up

Run this on the server, as the user that runs `reecho serve` and with the same data directory:

```sh
./reecho backup reecho-backup
```

It works while the server runs, while it is stopped and after a crash, and the server keeps taking writes.
It makes the directory `reecho-backup` with the database as of one moment and the content of every attachment that this database names.
The directory must not exist yet, its parent must, and it cannot be inside the data directory.
Each backup is complete, so it needs the space of all of them.
A complete backup adds an event to the system log of the server.
A backup that fails or is stopped with Ctrl+C leaves nothing; after a kill or a power cut, delete the directory `.reecho-backup.partial-*`.
An attachment file that is lost, damaged or unreadable does not stop the backup: the command names it, leaves it out and exits with an error.
`restore` refuses such a backup unless `--allow-missing` is given.
When the disk of the data directory is full and the server is stopped, SQLite cannot create its shared memory file and `backup` fails: free some space, or back up while the server runs.

A backup holds flags and password hashes in plain text, so keep it as private as the data directory.
On Linux and macOS only its owner can read it; on Windows it has the permissions of the folder that it is in.

The credentials of CTFd connections are encrypted with `server.key` in the data directory, which a backup leaves out.
Keep a copy of that file too, but not with the backups.

Check a backup, for example after copying it to another machine:

```sh
./reecho verify-backup reecho-backup
```

It checks the integrity of the database and the SHA-256 of every attachment.

### Restoring

Stop the server and move the data directory away, because `reecho restore` creates it and it must not exist.
Run this as the user that runs `reecho serve`:

```sh
mv data data-replaced
./reecho restore reecho-backup
```

`restore` takes `--data-dir` and `REECHO_DATA_DIR` like `serve`, makes the same checks as `verify-backup` and creates nothing when one fails.
Use it instead of starting the server on the backup itself, which changes the backup.

If the backup holds CTFd connections, copy the `server.key` that you kept into the data directory before you start the server:

```sh
cp server.key.copy data/server.key
```

Without the key, everything works except CTFd sync, and the server logs that the key is missing.
Copy the key and restart, or remove those connections and restart.

Passwords, sessions and API tokens return to their state at the backup: a session ended or a token revoked since then works again.

### Upgrading

1. Stop the server.
2. Back up with the program from the new archive, which leaves the database as it is.
3. Replace the program.
4. Start the server.

`reecho serve` and `reecho passwd` upgrade the database schema when they open it, so do not run a newer `reecho passwd` while an older server runs.
There is no downgrade: an older program refuses a database with a newer schema and leaves it unchanged.
To go back, restore the backup from before the upgrade with the older program, which loses every later change.
A program without `reecho restore` takes a copy of the backup, which has the layout of a data directory:

```sh
mv data data-replaced
mkdir -m 700 data
cp -r reecho-backup/. data/
```

### Behind a reverse proxy

Each client address gets 20 attempts a minute, counted together, to log in, change a password or name, look up or accept an invite, use a reset link, or change an account as a system administrator.
Reecho reads the client address from `X-Forwarded-For` only when the proxy connects from a loopback address:

| Proxy | Limit applies to |
| --- | --- |
| Loopback, appends the client address or replaces the header with it | Each client |
| Loopback, sends no header | All clients together |
| Loopback, passes the header on unchanged | Nobody: clients can forge addresses |
| Another machine or container | All clients together |

The system log and the list of sessions record the same address, so the table also tells whose address they hold.
When the proxy names no client, the log holds the loopback address.

For nginx on the same machine:

```nginx
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
client_max_body_size 101m;
```

Without `client_max_body_size`, nginx refuses uploads over 1 MB.
The commands that agents get for files use the address in `Host` and the scheme in `X-Forwarded-Proto`.
Without `X-Forwarded-Proto`, the scheme is `https` when the request has `X-Forwarded-For`, and `http` otherwise.

## Development

Install [uv](https://docs.astral.sh/uv/) as well, then set up the Git hooks once per clone:

```sh
uv sync
uv run pre-commit install
pnpm --dir web install
```

| Command | Purpose |
| --- | --- |
| `uv run pre-commit run --all-files` | Run the formatters, linters, type checker and secret scan |
| `go test ./...` | Run the tests |
| `pnpm --dir web dev` | Serve the frontend with live reload |

The frontend development server forwards `/api` to `http://127.0.0.1:8080`, or to the server that `REECHO_URL` names.

## License

[MIT](LICENSE)
