# CTFd

## Connecting

A captain connects a competition to its CTFd on the page "CTFd connection" of the competition.
It takes the address and an access token, or the value of the session cookie of a logged-in browser where the platform gives no token.
Reecho stores the connection only if CTFd accepts the credential and the account has a team where CTFd requires one.

The credential is encrypted with `server.key` in the data directory and never returned.
Keep that file apart from backups of the database.
If it is lost while credentials are stored, Reecho logs that, uses none of them, and creates no new key until those connections are removed.

## What a sync does

A sync reads the challenges: name, category, author, points, description, connection, hints with the content that CTFd shows, files, and whether the account has solved them.
It also reads the [announcements](#announcements), with one more request.
Reecho only reads: it submits no flag and unlocks no hint.
CTFd shows the content of a hint after a member unlocks it, and of all hints after the end.
CTFd records that the account opened every challenge that a sync reads.

While the competition runs, Reecho syncs every 5 minutes, or what the connection sets from 1 to 60, and once more within the hour after the end.
Members can also request a sync.
While files are missing, it goes on for that hour, and for an hour after a requested sync at any time.
After a failure it waits twice as long each time, up to an hour, or as long as CTFd asks, up to a day.
After CTFd rejects the credential, it waits for a new credential or a requested sync.

## Solvers

Where CTFd reports a challenge solved, a sync also reads which account of the team submitted the accepted flag, and when.
The solver of a challenge is the first of:

1. the member of that account;
2. the member who saved the first accepted flag, a client counting for its owner;
3. the member whose work on it ended last.

An account belongs to the member with the same name, ignoring case.
A sync keeps the member that it finds, so the two stay together when either one is renamed.
A captain can choose another member on the page "CTFd connection", once for each competition.
While an account belongs to nobody, the board and the downloaded writeups show its name, and the default writeup author comes from 2 and 3.

A sync asks for the solves only when a solved challenge has none stored, and a requested sync asks again.
A solve that CTFd deletes and another account makes between two scheduled syncs keeps the former solver until a requested sync.
A freeze or a hidden scoreboard does not affect them.
In user mode CTFd lists only the solves of the account of the connection.
When a team shares one account, that account is the solver until it belongs to a member.
If CTFd does not list the solves, the sync goes on without them.
A change to another CTFd, and removing the connection, discard the stored solves and the members of the accounts.

## Announcements

A sync adds the notifications of CTFd as announcements, with the time at which they were published, and leaves out those for another team or user.
It links each one to the challenges that its title and text name, also to a challenge that appears later.
The first sync notifies nobody, and each later one notifies every member once, however many it adds.

A new text on CTFd replaces the old one without a notification.
An announcement that CTFd no longer lists stays and is marked as withdrawn, unless the whole list is empty.
A sync reads the newest 200, stores up to 500 for each competition, and cuts a text at 16 KiB and says so.

Members cannot edit the text of a synced announcement or delete it, but can change its challenges, which syncs then leave alone.
When CTFd does not list its announcements, the challenges are still synced, the announcements stay as they are, and the page "CTFd connection" shows the reason.

After the connection is removed or moved to another CTFd, members can edit and delete these announcements.
A new connection to the same CTFd manages them again, except those with a text that a member has changed.

## Files and texts

A sync stores the files as attachments with the source `challenge`, under the [limits](administration.md#limits) of an upload.
A requested sync also asks CTFd whether a stored file has changed under its path.
A file that is not stored stays in the list with the reason, and a failed download is tried again later.
A file over a limit is tried again only by a requested sync.
While a file is pending or its download failed or was refused, a member can also download it on CTFd and upload it as a challenge file with the same name.

Descriptions, hints and synced announcements can have HTML in them, as on CTFd.
The web page shows its structure and formatting, runs no script, applies no style and loads no frame: it links to its address.
A sync stores the PNG, JPEG and GIF pictures of descriptions and hints, also from other sites, up to 30 for each challenge.
The page shows these stored copies, so the browser loads no picture from another server, and a picture without a copy stays a link.
A link without a host leads to the file stored here, or else to CTFd.
"View source" shows the text as the organizers wrote it.

## Challenges of the team

Only a sync changes the fields that CTFd gives a synced challenge, and nobody can delete it: close it with a reason instead.
State, claims, findings, flags and comments stay with the team, except that a sync moves a challenge to `solved` and ends its claims when CTFd first reports it solved.
A sync judges no flag, and while CTFd reports the solve, setting an accepted flag back to `unsubmitted` leaves the challenge in `solved`.

A challenge that the team added by hand is linked to CTFd when exactly one has the name of exactly one challenge on CTFd, ignoring case: it keeps its state and history.
Where a name is ambiguous, the sync adds the challenge, and a member links the one of the team to CTFd in its place.

A challenge that CTFd no longer lists is kept and marked.
A challenge whose ID CTFd has given to another one, as CTFd on SQLite does after a delete, becomes a challenge of the team, and the sync adds the other one.
A member can link it again, as long as nobody has worked on the added one.

Removing the connection, or moving it to another CTFd, turns its challenges into challenges of the team and deletes the locked ones that have no content and that nobody has changed.
Another spelling of the address, or `https` in place of `http`, is the same CTFd.
A connection that is removed and set again takes its challenges back where the names still agree, and a solve that was reported before moves nothing a second time.

## Networks

Reecho connects to public addresses and to private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` and `fc00::/7`), so a CTFd behind a VPN or in a local network needs no setting.
It refuses loopback, link-local and other reserved addresses, and the addresses where cloud providers hand out credentials or metadata.
For a CTFd at a refused address, such as one on the same host, name its network:

```sh
./reecho serve --platform-network 127.0.0.1/32
```

A file download reaches a private address only where CTFd itself answered in that sync, by IP address and port.
An object storage at another private address, to which CTFd redirects its downloads, needs `--platform-network`.

A captain, who can edit the connection, can therefore point it at any CTFd in those networks, including one that the host serves on its private addresses.
A member who can set the CTFd address can also find out which hosts and ports answer in private networks.
To forbid a network, block the connections from Reecho to it with a firewall rule of the host.
A network named with `--platform-network` is open to files too: every captain can read any HTTP service there as an attachment, so name only what every captain may read, best a single address.
If you named a private range with `--platform-network` only to reach a CTFd there, remove it.
