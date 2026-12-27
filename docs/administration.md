# Administration

English | [繁體中文](administration.tw.md)

## Running

`./reecho serve` runs until Ctrl+C or `SIGTERM`, then gives open requests 10 seconds to finish.

| Flag | Variable | Default | Value |
| --- | --- | --- | --- |
| `--addr` | `REECHO_ADDR` | `127.0.0.1:8080` | Address to listen on |
| `--data-dir` | `REECHO_DATA_DIR` | `data` | Directory of the database, the attachments and the server key |
| `--insecure-cookie` | | off | Send the session cookie over plain HTTP, for development only |
| `--platform-network` | `REECHO_PLATFORM_NETWORKS` | none | Network that CTFd connections reach although it is refused by default, repeatable; the variable separates networks with spaces |

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

The data directory holds the database, the files in `attachments` and `server.key`.
Run only one server on it: a second one breaks off the uploads of the first.

## First account

While there is no account, `reecho serve` creates a system administrator:

| Variable | Value | Default |
| --- | --- | --- |
| `REECHO_ADMIN_NAME` | 1 to 32 letters, digits, dots, dashes or underscores, not just one or two dots | `admin` |
| `REECHO_ADMIN_PASSWORD` | 8 characters to 1024 bytes, never printed | Random, printed once to standard output |

The password must be changed at the first login.

## Logging in

Log in in a browser, or through the API:

```sh
curl --cookie-jar cookies.txt --json @- http://127.0.0.1:8080/api/v1/session <<'EOF'
{"name": "admin", "password": "the password from the first run"}
EOF
curl --cookie cookies.txt --request PUT --json @- http://127.0.0.1:8080/api/v1/me/password <<'EOF'
{"current_password": "the password from the first run", "new_password": "at least 8 characters"}
EOF
```

A session lasts 30 days.
A password change ends every other session and keeps the API tokens of the account.
The system log keeps client addresses for 180 days.

API paths take IDs, not the names in the addresses of the web app:

| Request | Lists |
| --- | --- |
| `GET /api/v1/me` | Teams of the account |
| `GET /api/v1/teams/TEAM_ID/competitions` | Competitions of a team |
| `GET /api/v1/competitions/COMPETITION_ID/board` | Challenges |

## Resetting a password

A system administrator makes a reset link on the Users page under Settings.
It works once, for one hour; using it logs the account out everywhere and keeps its API tokens.

If no system administrator can log in, run this on the server, with the data directory of `reecho serve`:

```sh
./reecho passwd admin
```

It asks for the new password, or reads one line from standard input when that is not a terminal.
It ends every session of the account, revokes its API tokens and requires a new password at the next login.

## Limits

| What | Limit |
| --- | --- |
| One file | 100 MiB |
| Files of a team together, challenge pictures and competition logos included | 10 GiB |
| One competition logo | 2 MiB |
| One profile picture | 2 MiB, 1024 px on a side |
| File versions of a challenge together | 500 |
| Uploads in progress of an account and its clients | 8 |
| Active API tokens of a member in a team | 20 |

The limits are fixed.
Identical content counts once for a team.
Profile pictures belong to an account and count toward no team.

Below 1 GiB free on the disk of `attachments`, or below 5 % of a disk under 20 GiB, an upload gets 507 `disk_space_low` and a CTFd sync leaves its files `pending`; text is still saved.
On a full disk, every write gets 507 `disk_full`, a login too.

## Backing up

Run this as the user that runs `reecho serve`, with the same data directory:

```sh
./reecho backup reecho-backup
```

It works while the server runs or is stopped.
`reecho-backup` must not exist yet, must be outside the data directory, and its parent must exist.
Each backup is complete, with the database and every attachment.
After a kill or a power cut, delete the leftover `.reecho-backup.partial-*`.
A lost or damaged attachment is named and left out, and the command exits with an error; `restore` then needs `--allow-missing`.
If the disk of the data directory is full and the server is stopped, `backup` fails: free space, or back up while the server runs.

**A backup holds flags and password hashes in plain text**: keep it as private as the data directory.
On Linux and macOS only its owner can read it; on Windows it has the permissions of its folder.

**A backup leaves out `server.key`**, which encrypts the CTFd credentials.
Keep a copy of that file, apart from the backups.

Check a backup, for example after copying it to another machine:

```sh
./reecho restore --check reecho-backup
```

For a daily backup that keeps the newest seven, save this as `backup-daily.sh` beside `reecho`, here in `/srv/reecho`, with the data directory in `/srv/reecho/data`:

```sh
#!/bin/sh
set -eu
cd /srv/reecho
mkdir -p -m 700 backups
./reecho backup --data-dir data "backups/$(date +%F)"
set -- backups/????-??-??
while [ "$#" -gt 7 ]; do
  rm -rf "$1"
  shift
done
```

Run `crontab -e` as the user that runs `reecho serve` and add a line, here for 04:30:

```text
30 4 * * * sh /srv/reecho/backup-daily.sh
```

A failed or incomplete backup ends the script before it deletes anything, so backups pile up until one succeeds.
Copy the backups to another machine too.

## Restoring

Stop the server and move the data directory away: `restore` creates it, so it must not exist.
Run this as the user that runs `reecho serve`:

```sh
mv data data-replaced
./reecho restore reecho-backup
```

`restore` takes `--data-dir` and `REECHO_DATA_DIR` like `serve`, and creates nothing when a check fails.
Do not start the server on the backup itself: that changes the backup.

If the backup holds CTFd connections, copy your `server.key` into the data directory before you start the server:

```sh
cp server.key.copy data/server.key
```

Without the key, only CTFd sync stops working.
Copy the key, or remove the connections, and restart.

**Sessions and API tokens ended or revoked since the backup work again**, and passwords return to those of the backup.

## Upgrading

1. Stop the server.
2. Back up with the program from the new archive, which leaves the database as it is.
3. Replace the program.
4. Start the server.

`reecho serve` and `reecho passwd` upgrade the database schema, so do not run a newer `reecho passwd` while an older server runs.
There is no downgrade: to go back, restore the earlier backup with the older program, which loses every later change.

## Behind a reverse proxy

Each client address gets 20 attempts a minute, counted together, at logins, password and name changes, invites, reset links and account changes by a system administrator.
Reecho reads `X-Forwarded-For` only from a proxy on a loopback address:

| Proxy | Limit applies to |
| --- | --- |
| Loopback, appends the client address or replaces the header with it | Each client |
| Loopback, sends no header | All clients together |
| Loopback, passes the header on unchanged | Nobody: clients can forge addresses |
| Another machine or container | All clients together |

The system log and the session list record the same address.

For nginx on the same machine:

```nginx
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
client_max_body_size 101m;
```

Without `client_max_body_size`, nginx refuses uploads over 1 MB.
File commands for agents take their address from `Host` and their scheme from `X-Forwarded-Proto`, which defaults to `https` for a request with `X-Forwarded-For`, else `http`.
