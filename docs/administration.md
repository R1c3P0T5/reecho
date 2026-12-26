# Administration

## Running

`./reecho serve` runs the server until Ctrl+C or `SIGTERM`, then gives open requests 10 seconds to finish.

| Flag | Variable | Default | Value |
| --- | --- | --- | --- |
| `--addr` | `REECHO_ADDR` | `127.0.0.1:8080` | Address to listen on |
| `--data-dir` | `REECHO_DATA_DIR` | `data` | Directory of the database, the attachments and the server key |
| `--insecure-cookie` | | off | Send the session cookie over plain HTTP, for development only |
| `--platform-network` | `REECHO_PLATFORM_NETWORKS` | none | Network that CTFd connections reach although it is refused by default, repeatable; the variable separates networks with spaces |

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

The data directory holds the database, the files in `attachments` and `server.key`.
Run only one server on it, because the start of a second one breaks off the uploads of the first.

## First account

While the database has no account, `reecho serve` creates a system administrator from these variables:

| Variable | Value | Default |
| --- | --- | --- |
| `REECHO_ADMIN_NAME` | 1 to 32 letters, digits, dots, dashes or underscores, not just one or two dots | `admin` |
| `REECHO_ADMIN_PASSWORD` | 8 characters to 1024 bytes, never printed | Random, printed once to standard output |

The password must be changed at the first login.

## Logging in

Open the server in a browser, or use the API to log in and change the password:

```sh
curl --cookie-jar cookies.txt --json @- http://127.0.0.1:8080/api/v1/session <<'EOF'
{"name": "admin", "password": "the password from the first run"}
EOF
curl --cookie cookies.txt --request PUT --json @- http://127.0.0.1:8080/api/v1/me/password <<'EOF'
{"current_password": "the password from the first run", "new_password": "at least 8 characters"}
EOF
```

A session lasts 30 days, and Settings, under Account, ends it on any device.
A password change ends every other session and keeps the API tokens of the account.
The system log keeps the client address of logins, sign-ups, logouts, ended sessions and changes to accounts, failed logins and changes included.
The address is cleared at the first event or server start after 180 days.

The paths of the API take IDs, not the names in the addresses of the web app.
`GET /api/v1/me` lists the teams of the account with their IDs, `GET /api/v1/teams/TEAM_ID/competitions` the competitions of a team, and `GET /api/v1/competitions/COMPETITION_ID/board` the challenges.

## Resetting a password

A system administrator can send a user a reset link, made on the Users page under Settings.
It works once, for one hour, logs the account out everywhere and keeps its API tokens.

Without a system administrator who can log in, reset the password on the server, with the same data directory as `reecho serve`:

```sh
./reecho passwd admin
```

It asks for the new password, or reads one line from standard input when that is not a terminal.
This reset ends every session of the account and revokes its API tokens, and the password must be changed at the next login.

## Limits

| What | Limit |
| --- | --- |
| One file | 100 MiB |
| Files of a team together, challenge pictures included | 10 GiB |
| File versions of a challenge together | 500 |
| Uploads in progress of an account and its clients | 8 |
| Active API tokens of a member in a team | 20 |

The limits are fixed.
Content that a team has several times counts once.

While the disk of `attachments` has less than 1 GiB free, or less than 5 % of a disk under 20 GiB, an upload is answered with 507 `disk_space_low`, a CTFd sync leaves its files `pending`, and text is still saved.
On a full disk, a write is answered with 507 `disk_full`, a login too.

A file whose content is missing in `attachments` cannot be downloaded.
The server deletes content after its last attachment or challenge picture is deleted.
At its start it deletes only the temporary files that a crash left, and logs how many files the database does not name.

## Backing up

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
./reecho restore --check reecho-backup
```

It checks the integrity of the database and the SHA-256 of every attachment.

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

A backup that fails or is incomplete ends the script before it deletes anything, so backups pile up until one succeeds.
These backups are on the disk of the server: copy them to another machine too.

## Restoring

Stop the server and move the data directory away, because `reecho restore` creates it and it must not exist.
Run this as the user that runs `reecho serve`:

```sh
mv data data-replaced
./reecho restore reecho-backup
```

`restore` takes `--data-dir` and `REECHO_DATA_DIR` like `serve`, makes the same checks as with `--check` and creates nothing when one fails.
Use it instead of starting the server on the backup itself, which changes the backup.

If the backup holds CTFd connections, copy the `server.key` that you kept into the data directory before you start the server:

```sh
cp server.key.copy data/server.key
```

Without the key, everything works except CTFd sync, and the server logs that the key is missing.
Copy the key and restart, or remove those connections and restart.

Passwords, sessions and API tokens return to their state at the backup: a session ended or a token revoked since then works again.

## Upgrading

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

## Behind a reverse proxy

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
