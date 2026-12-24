# Reecho

Reecho is a self-hosted workspace where CTF teams and their AI agents share progress on challenges.

## Status

Early development: accounts, login and a server status page, in English and Traditional Chinese.
Teams, members, invites and competitions are available only through the API.

## Running

Requires [Go](https://go.dev/dl/) 1.27 or newer, [Node.js](https://nodejs.org/) 24 and [pnpm](https://pnpm.io/installation).
Build the frontend first, because `go build` embeds it:

```sh
pnpm --dir web build
go build ./cmd/reecho
./reecho serve
```

Without the frontend, `go build` still works and the server answers page requests with 503.

| Flag | Variable | Default | Value |
| --- | --- | --- | --- |
| `--addr` | `REECHO_ADDR` | `127.0.0.1:8080` | Address to listen on |
| `--data-dir` | `REECHO_DATA_DIR` | `data` | Directory of the database |
| `--insecure-cookie` | | off | Send the session cookie over plain HTTP, for development only |

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

### First run

While the database has no account, `reecho serve` creates a system administrator from these variables:

| Variable | Value | Default |
| --- | --- | --- |
| `REECHO_ADMIN_NAME` | 1 to 32 letters, digits, dots, dashes or underscores | `admin` |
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
A password change ends every other session, and `DELETE /api/v1/session` ends the current one.
`/api/v1/openapi.json` describes every endpoint.

### Resetting a password

Run this on the server, with the same data directory as `reecho serve`:

```sh
./reecho passwd admin
```

It asks for the new password, or reads one line from standard input when that is not a terminal.
A reset ends every session of the account, and the password must be changed at the next login.

### Behind a reverse proxy

Each client address gets 20 attempts a minute, counted together, to log in, change a password, or look up or accept an invite.
Reecho reads the client address from `X-Forwarded-For` only when the proxy connects from a loopback address:

| Proxy | Limit applies to |
| --- | --- |
| Loopback, appends the client address or replaces the header with it | Each client |
| Loopback, sends no header | All clients together |
| Loopback, passes the header on unchanged | Nobody: clients can forge addresses |
| Another machine or container | All clients together |

For nginx on the same machine:

```nginx
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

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

The frontend development server forwards `/api` and `/healthz` to `http://127.0.0.1:8080`, or to the server that `REECHO_URL` names.

## License

[MIT](LICENSE)
