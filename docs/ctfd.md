# CTFd

English | [繁體中文](ctfd.tw.md)

## Connecting

A captain connects a competition on its page "CTFd connection", with the address of the CTFd and an access token.
Where the platform gives no token, use the value of the session cookie of a logged-in browser.
The account needs a team where CTFd requires one.

The credential is encrypted with `server.key`: [keep a copy of that file](administration.md#backing-up).

## What a sync does

A sync reads challenges with their hints, files and solved state, and the [announcements](#announcements).
It submits no flag and unlocks no hint; the content of a hint appears after a member unlocks it on CTFd, or after the end.
CTFd records that the account opened every challenge that was read.

| When | Sync |
| --- | --- |
| Competition running | Every 5 minutes, or the 1 to 60 that the connection sets |
| After the end | Once more within the hour |
| Any time | When a member requests it |
| Files missing | Goes on for an hour after the end, or after a requested sync |
| After a failure | Waits twice as long each time, up to an hour, or as long as CTFd asks, up to a day |
| Credential rejected | Waits for a new credential or a requested sync |

## Solvers

The solver of a challenge that CTFd reports solved is the first of:

1. the member whose CTFd account submitted the accepted flag;
2. the member who saved the first accepted flag, a client counting for its owner;
3. the member whose work on it ended last.

An account belongs to the member with the same name, ignoring case; once a sync has matched them, renaming either changes nothing.
A captain can choose another member on the page "CTFd connection", once for each competition.
Until an account belongs to a member, its name is shown.
In user mode CTFd lists only the solves of the connected account.

A requested sync reads the solves again, for example after one was deleted on CTFd.
Changing to another CTFd, or removing the connection, discards the solves and the members of the accounts.

## Announcements

A sync adds the notifications of CTFd as announcements, except those for another team or user, and links them to the challenges that they name.
The first sync notifies nobody; each later one notifies every member once.
A sync reads the newest 200, stores up to 500 for each competition and cuts a text at 16 KiB.

| On CTFd or in Reecho | Result |
| --- | --- |
| Text changed on CTFd | Replaced, without a notification |
| No longer listed | Kept and marked as withdrawn, unless the whole list is empty |
| Linked challenges changed by a member | Kept by later syncs |
| Connection removed or moved | Members can edit and delete the announcements |
| Same CTFd connected again | Managed again, except texts that a member changed |

Members cannot edit the text of a synced announcement or delete it.

## Files and texts

Synced files are challenge files, under the [upload limits](administration.md#limits).
A failed download is tried again later; a file over a limit only by a requested sync, which also fetches files changed on CTFd.
A file that is pending or failed to download can also be downloaded on CTFd and uploaded as a challenge file with the same name.

HTML in descriptions, hints and announcements keeps its structure and formatting; scripts and styles do nothing, and frames become links.
PNG, JPEG and GIF pictures of descriptions and hints, up to 30 for each challenge, are stored and shown from Reecho; others stay links.
"View source" shows the original text.

## Challenges of the team

Only a sync changes the CTFd fields of a synced challenge, and nobody can delete it: close it instead.
State, claims, findings, flags and comments stay with the team, except that a challenge moves to `solved` and its claims end when CTFd first reports it solved.
A sync judges no flag.

A sync links a challenge added by hand to the CTFd challenge of the same name, ignoring case, if the name is unique on both sides.
Where the name is ambiguous, it adds a second one, which a member can replace by linking the original.

| Event | Result |
| --- | --- |
| No longer listed on CTFd | Kept and marked |
| Its ID now belongs to another challenge, as CTFd on SQLite does after a delete | It becomes a challenge of the team and the other one is added; it can be linked again while the added one is untouched |
| Connection removed or moved to another CTFd | Challenges become those of the team; **locked ones without content that nobody changed are deleted** |
| Same CTFd connected again | Challenges with the same names are linked again |

Another spelling of the address, or `https` in place of `http`, is the same CTFd.

## Networks

Reecho connects to public addresses and to private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` and `fc00::/7`).
It refuses loopback, link-local and other reserved addresses, and the addresses where cloud providers hand out credentials or metadata.
For a CTFd at a refused address, such as one on the same host, name its network:

```sh
./reecho serve --platform-network 127.0.0.1/32
```

A file download reaches a private address only where CTFd itself answered in that sync, by IP address and port.
Object storage at another private address needs `--platform-network`.

**A captain can point a connection at any CTFd in the allowed networks**, including one that the host serves on its private addresses.
A member who can set the address can also find out which hosts and ports answer in private networks.
To forbid a network, block it with a firewall rule of the host.

**Every captain can read any HTTP service in a `--platform-network` network as an attachment**, so name only what every captain may read, best a single address.
A CTFd in a private range needs no flag, so remove one that you named only for that.
