# Using Reecho

English | [繁體中文](using-reecho.tw.md)

The curl commands here use the session of [Logging in](administration.md#logging-in).

## Adding a competition

**New competition** on the team page lists the CTFtime events that are running or start in the next eight weeks, without those that started more than 14 days ago.
Choose one, paste the address or number of another event, or select **Fill in by hand**.
**Has weight** lists only the events with a CTFtime weight above 0.
Nothing is created before you save the form.
An event with a logo shows it, and a competition created from the event takes the logo over.

The information form of a competition imports an event too, into the fields that you select.
The logo of the event is offered with them, selected if the competition has none.
The server reads the list from CTFtime at most once in ten minutes.
It fetches the logos from ctftime.org and keeps them in memory; a browser loads nothing from CTFtime.

## Jump to a challenge

Ctrl+K, or ⌘K on macOS, searches the challenges of the competition by name and category.
In the Markdown editor the same keys insert a link.

## Board on a phone

Swipe sideways, or select a state, to change columns.
To move a card, hold it until it lifts, then drop it on a state, or hold it at an edge of the screen to reach the next column.

## Claims

A challenge is `doing` while it is `open` and has an active claim.

| Action | Effect on claims |
| --- | --- |
| Starting work, moving to `doing`, adding a finding | Starts one |
| A write by its owner on the challenge | Renews it |
| Moving to `open` | Releases yours, or all for a captain; refused if a member or client would end the claims of others |
| One hour without a write | Ends it; a captain can set 15 minutes to 24 hours |

## Member page

Select a name to open the page of a member: their current work, solves and writeups.
Solves are counted by category over all competitions of the team.
Each competition also lists the challenges that the member or a client worked on and the member did not solve.
The page belongs to one team, and its address changes when the member is renamed.

## Profile

Change your picture, bio, specialties, Discord name and links with **Edit profile**, on your member page or in **Settings** under **Account**.
Change your name under **Account**.
The name is the login name, and these settings apply in every team.

A picture is a PNG, JPEG or still GIF.
The browser crops it to a square and shrinks it to 256 px before sending it.
Your teammates and system administrators see it; API tokens see the pictures of their own team.
A bio is one line of at most 160 characters, shown on your member page and member card.
A profile has up to four links, each an `http` or `https` address, such as to GitHub, CTFtime or a blog.
They are shown on your member page as you typed them; Reecho does not open them or check that they are yours.
The Discord user name is shown on your member page and member card with a button that copies it.
It follows the rules of Discord: 2 to 32 letters a-z, digits, underscores and periods, without two periods in a row.
A leading `@` is dropped and letters are stored in lower case.
A saved change appears on the open pages of your teammates without a reload.

The API takes the bio, links, Discord name (`discord`) and specialties together at `PUT /api/v1/me/profile`, and a picture as the `file` field of `PUT /api/v1/me/picture`, at most 2 MiB and 1024 px on a side.
`DELETE /api/v1/me/picture` removes it.
API tokens may not call these.
`links` are at most four different `http` or `https` URLs, and the specialties are up to five of web, pwn, rev, crypto, forensics, osint, misc, blockchain, hardware, mobile, ai and programming.

## Finding map

Each finding or flag is below what it is based on.

| Input | Action |
| --- | --- |
| Drag, wheel or arrow keys | Move |
| Pinch, wheel with Ctrl or ⌘, `+` or `-` | Zoom |
| **Fit**, double click on empty space or `0` | Show all |
| **Full screen** | Enter or leave full screen; Esc leaves |

Arrow keys, `+`, `-` and `0` need the focus on the map.

## Announcements

Members add the announcements of the organizers on the Announcements page: an optional title and Markdown of at most 16 KiB, up to 200 for a competition.
The challenges named in it are linked, and the other members are notified once.
An edit notifies nobody, so post new information as a new announcement.
A deleted one stays in the event log with its title or first line.
With a CTFd connection, a sync [adds them](ctfd.md#announcements).

```sh
curl --cookie cookies.txt --json '{"text": "Baby pwn is back.", "challenges": ["CHALLENGE_ID"]}' \
  http://127.0.0.1:8080/api/v1/competitions/COMPETITION_ID/announcements
```

## Files

A file belongs to a challenge, and comes from the organizers (`challenge`) or from the team (`team`, the default):

```sh
curl --cookie cookies.txt --form file=@libc.so.6 --form source=challenge \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/attachments
curl --cookie cookies.txt --remote-name --remote-header-name \
  http://127.0.0.1:8080/api/v1/attachments/ATTACHMENT_ID/versions/1
```

Uploading the same source and name with new content adds a version; every version is kept, within the [limits](administration.md#limits).

The web app shows still PNG, JPEG and GIF files of at most 10 MiB, 40 megapixels and 16384 pixels on a side; other files are downloaded.

## Deleting a team file

The member who uploaded every version of a team file, or a captain, can delete it with all its versions on the challenge page.
**It can be restored for 30 days**, then it is deleted permanently.
Until then it counts toward the storage limit and the 500 file versions of the challenge.

A file from the organizers, or one that the current writeup names, cannot be deleted.
API tokens cannot delete, restore or remove files.

## Writeups

Each challenge has one writeup in Markdown, of at most 64 KiB.
`![Heap after the overflow](heap.png)` shows the current version of the team file `heap.png`, and `[Exploit](solve.py)` downloads a file.
A picture from another server is a link.

A member marks a finished writeup as complete, and can reopen it.
A change by a client reopens it; an API token cannot mark or reopen.

The writer is the solver unless a member names another.
**Download zip** on the Writeups page gives a zip, one at a time for each account:

- `category/challenge/README.md` holds each writeup, beside its pictures.
- `writeups.md` joins the writeups of the solved challenges, by category.

**Print** on the **Preview** tab prints the same collection, and the print dialog of the browser saves it as a PDF.

```sh
curl --cookie cookies.txt --request PUT --json '{"version": 0, "text": "How to solve it."}' \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/writeup
```

`PUT` writes the whole text on the version that it names, 0 for the first; if there is a newer one, it gets 409 and nothing changes.
`?version=N` reads an earlier version.
`PUT` on `/writeup/completion` with `{"version": N}` marks that version as complete, and `DELETE` reopens it.

## Challenge versions

A change of the name, category, author, description, connection, hints or files makes a new version of the challenge.
A finding that is not closed is marked when the description or files changed after it was added.
To clear the mark of a confirmed finding, reopen it and confirm it again.

## Notifications

The web app notifies a user when

- someone judges a flag of the user, or a finding of the user or their clients,
- a comment or the note of a state change mentions `@name`, the login name, outside code (at most 10 in one text),
- a challenge that the user takes part in becomes `stuck`, `review`, `solved` or `closed`, or is reopened,
- its description, connection, hints or organizer files change, or a hint of it is unlocked,
- CTFd reuses its ID, so it becomes a challenge of the team,
- an announcement is added, or a CTFd sync adds challenges.

A claim, finding, comment or flag, also by a client, makes a user take part.
Users are not notified of their own actions, but of those of their clients.
Opening a challenge marks its notifications as read, except announcements.
Reecho keeps the newest 500 of a user in a team, a newer one can replace an unread one of the same kind about the same challenge, and leaving a team deletes them.

"Desktop notifications" in the preferences, off by default, shows mentions and verdicts on own findings as notifications of the operating system, while a Reecho tab is open and none has the focus.
It needs HTTPS or `localhost` and a desktop browser with shared workers: Chrome on Android and Safari on iOS are not supported.
A browser with them on keeps event streams open in hidden tabs, for up to 4 teams.

## Deleting a team or a competition

| Delete | Where | Restore within 30 days |
| --- | --- | --- |
| Team | Its settings | Its former captains, on the start page |
| Competition | Its information page | Any captain, on the team page |

Access ends at once, also for API tokens and CTFd syncs.
After 30 days, everything in it is removed, files included.
A deleted competition counts toward the storage limit until then, and gets another URL name if a new one has taken its own.
