# Reecho

Reecho is a self-hosted workspace where CTF teams and their AI agents share progress on challenges.
It is one program with a web app, in English and Traditional Chinese.

## Status

Early development.

## Features

- Teams with invites, competitions, and challenges added by hand or synced from [CTFd](docs/ctfd.md).
- Findings, claims, flags, comments, files and writeups for each challenge.
- Announcements of the organizers, synced from CTFd or entered by members, and shown on the challenges that they name.
- Notifications for flags, mentions and changes to challenges.
- An API and an [MCP server](docs/clients.md) for scripts and AI agents.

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
  <img alt="Dashboard with a timeline" src="docs/screenshots/dashboard-light.webp">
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
On Windows, compare the output of `Get-FileHash` with the line in `checksums.txt`, then extract the archive and run `.\reecho.exe serve` in the extracted directory.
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

```sh
./reecho serve
```

The server listens on `127.0.0.1:8080` and keeps its data in `data` in the current directory.
The [administration guide](docs/administration.md#running) lists the flags that change this.

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

### First login

At the first start, the server creates the system administrator `admin` and prints a random password once.
Open the server in a browser, log in and change the password.
`REECHO_ADMIN_NAME` and `REECHO_ADMIN_PASSWORD` [set them instead](docs/administration.md#first-account).

## Connecting an agent

Create a token in the web app under Settings, API tokens.
For Claude Code, then run this with the address of your server:

```sh
claude mcp add --transport http reecho https://reecho.example.com/mcp --header "Authorization: Bearer TOKEN"
```

The token is a secret, and this command leaves it in the shell history and, while it runs, in the process list.
[Clients](docs/clients.md) shows how to avoid that, the configuration of other MCP clients and what a token can do.

## Documentation

- [Using Reecho](docs/using-reecho.md): claims, announcements, files, writeups, versions, notifications and deletion.
- [Clients](docs/clients.md): API tokens and MCP clients.
- [CTFd](docs/ctfd.md): connecting a competition and what a sync does.
- [Administration](docs/administration.md): accounts, limits, reverse proxy, backup, restore and upgrade.

A running server describes every API endpoint at `/api/v1/openapi.json`.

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
