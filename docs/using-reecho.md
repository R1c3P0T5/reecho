# Using Reecho

The curl commands here use the session of [Logging in](administration.md#logging-in).

## Jump to a challenge

Ctrl+K, or ⌘K on macOS, searches the challenges of the competition from any of its pages, as **Jump to challenge** in the sidebar does.
The search matches names and categories.
Before anything is typed, the own challenges are listed first, then the rest by state: doing, stuck, review, open, solved and closed.
In the Markdown editor the same keys insert a link.

## Board on a phone

The board shows one column: swipe sideways, or select a state above the cards, to switch.
To move a card, hold it until it lifts, then drop it on a state above the cards, or hold it at the left or right edge of the screen to bring the next column into view.

## Claims

A challenge is `doing` while it is `open` and someone's claim on it is active.
Starting work, a move to `doing` and a new finding start a claim, and each write of its owner on the challenge renews it.
A move to `open` releases your claims, or all claims for a captain.
It is refused when a member or client would end the claims of others.
A claim ends by itself after one hour without a write, a time that a captain can change from 15 minutes to 24 hours.

## Member page

A name in the member list, on the team page or on a member card opens the page of that member; **My page** in the account menu opens yours.
It shows what the member and their clients work on now, and for each competition of the team the challenges that they solved, counted by category.
Beside it are the writeups that they write, those to be written first.
The page belongs to one team, and its address changes when the member is renamed.

## Profile

A user changes their name on their own member page, with the pencil beside it, or in **Settings** under **Account**.
The current password is needed, because the name is the login name.

In the same places a user gives a website and names up to five kinds of challenge that they are good at.
The website is an `http` or `https` URL.
It shows on the member page and the member card, and the server never opens it.
The specialty keys are web, pwn, rev, crypto, forensics, osint, misc, blockchain, hardware, mobile, ai and programming.
Specialties show on the member page, in the member list and on the member card.
The list after `@` shows them as icons, and puts members who have the category of the challenge first.

Both belong to the account and are the same in every team.
Only the user changes them: with `PUT /api/v1/me/profile`, which API tokens may not call.
An open page of another member shows a change after it is loaded again.

## Finding map

The challenge is at the top, and each finding or flag is below what it is based on.
The map opens whole if that takes it no smaller than 90%, or else at full size on the flag to check, the newest unverified finding, or the newest finding.
Drag the finding map with a mouse or one finger to move it, or turn the wheel.
Pinch with two fingers, or turn the wheel with Ctrl or ⌘ held, to zoom.
**Fit**, or a double click on empty space, shows all of it.
With the focus on the map, the arrow keys move it, `+` and `-` zoom, and `0` fits.
**Full screen** makes the map cover the screen, or the window in a browser that cannot; the same button or Esc leaves.

## Announcements

Members add what the organizers announce on the Announcements page of the competition: an optional title and Markdown of at most 16 KiB.
The form links the challenges that the title and the text name, and the member can change the links before saving.
Each announcement also appears on the pages of its challenges, and notifies the other members of the team once.
An edit notifies nobody, so add new information as a new announcement.
A deleted one stays in the event log with its title or first line.
A competition can have 200 of them.
With a CTFd connection, a sync [adds the announcements there](ctfd.md#announcements).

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

Another upload with the same source and name adds a version, unless the content is that of the current version.
Every version stays available.
A new version of a file from the organizers is also a new version of the challenge.
[Limits](administration.md#limits) apply.

The web app shows a PNG, JPEG or GIF of at most 10 MiB, 40 megapixels and 16384 pixels on a side that is not animated.
Any other file is only downloaded.

## Deleting a team file

The member who uploaded every version of a team file, or a captain, can delete it on the challenge page, with all its versions.
Nobody can read it from then on, and an upload of its name makes another file.
For 30 days, those who can delete it can restore it, or permanently delete it at once.
After 30 days the server permanently deletes it.
Until then it counts toward the storage limit of the team, and its versions count toward the 500 file versions of the challenge.
A file that the current writeup of the challenge names cannot be deleted, nor can a file from the organizers.
API tokens cannot delete, restore or remove files.

## Writeups

Each challenge has one writeup in Markdown, of at most 64 KiB.
`![Heap after the overflow](heap.png)` shows the current version of the team file `heap.png`, and `[Exploit](solve.py)` downloads a file.
A picture from another server is a link.

Saving a writeup stores progress.
Once it is finished, a member marks it as complete on its page, and can reopen it there.
A member's change keeps the mark.
A change by a client reopens the writeup, since no member has read the new text.
An API token cannot mark or reopen.

The Writeups page of a competition counts the solved challenges whose writeup is complete.
It lists them as not written, in progress or complete, and notes a writeup in progress that only clients have written.
Each has a writer, who is its solver unless a member names another, and an unassigned writeup can be taken from the list.
Solved challenges are listed first; "Mine to write" keeps those left to you, and "All" adds the unsolved ones.

The Writeups page of a competition downloads the writeups as a zip, one at a time for each account.
Its preview shows the writeups of the solved challenges as the one document that the zip holds.
`category/challenge/README.md` in it holds each writeup, beside the pictures that it shows.
`writeups.md` joins the writeups of the solved challenges into one document, by category, after a table of contents.
In both, `#` is the competition, `##` the category and `###` the challenge, and the headings of the writeup come below.
A solved challenge names who saved the first accepted flag, or else who worked on it last.
Above the writeup stand the solver, the author and points, and a quote with the description and connection.
HTML in the description becomes Markdown where it has such a form, else only its text stays.
A picture of the description that the server has not stored is a link.

`PUT` writes the whole text, with the version that it is based on, 0 for the first:

```sh
curl --cookie cookies.txt --request PUT --json '{"version": 0, "text": "How to solve it."}' \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/writeup
```

When there is a newer version, the answer is 409 and nothing changes.
Earlier versions are kept, and `?version=N` reads one.

`PUT` on `/writeup/completion` with `{"version": N}` marks the version that was read as complete, and `DELETE` reopens it.

## Challenge versions

A change of the name, category, author, description, connection, hints or files of a challenge makes a new version of it.
A change of the points does not.
A finding that is not closed is marked when the description or files changed after it was added.
A confirmation after the change clears the mark, so a confirmed finding is reopened and confirmed again.

## Notifications

A user gets a notification in the web app when

- someone judges a flag of the user,
- someone gives a verdict on a finding of the user or of a client of the user,
- a comment has `@name` with the login name of the user outside code,
- a challenge that the user takes part in becomes `stuck`, `review`, `solved` or `closed`, or is opened again from the last two,
- its description, connection, hints or files from the organizers change, or the team unlocks a hint of it,
- CTFd uses its ID for another challenge, so it stays on the board as a challenge of the team,
- a member adds an announcement of the organizers, or
- a sync with CTFd adds challenges or announcements to a competition of the team.

Those who have a claim, finding, comment or flag on a challenge take part in it, also through their clients.
Nobody is notified of what they did, but of what their clients did.
A comment can mention at most 10 members.
Each row names the challenge, who did what and when.
A mention shows the start of the comment, and a move or a verdict shows its note.
The sidebar opens the newest ones beside the page, and "View all" leads to `/notifications`, which can show all, the unread ones or the mentions.

Opening a challenge marks its notifications as read, and so are those that arrive while its page is visible.
A button on each row marks one as read without opening it.
Announcements are not marked by opening a challenge.

A mention and a verdict on an own finding also appear as a notice at the bottom of the page, without the text of the comment or the note.
A hidden tab and the page of that challenge show none.
The notice closes after 10 seconds, but not while the tab is hidden or the pointer or keyboard focus is in it.
Its notifications stay unread.

"Desktop notifications" in the preferences shows the same two as notifications of the operating system, while a tab of Reecho is open and none has the focus.
It is off at first, applies to one account in one browser, and asks the browser for permission when turned on.
A notification names the challenge, who did what, and never the text of a comment or a note.
However many tabs are open, one is shown, and several that arrive together, as after a lost connection, make one with their count.
No notification is shown of a challenge that a visible tab has open.
A click focuses the tab and opens the challenge; reading it in the same browser closes the notification.

It needs HTTPS, or `localhost`, and a browser for desktop with shared workers: Chrome on Android and Safari on iOS are not supported.
The browser and the operating system can each block or silence the notifications, and a browser that unloads an inactive tab shows none for it.
A browser with them on keeps its event streams open while its tabs are hidden, up to 4 teams.

A newer notification can replace an unread one about the same challenge and of the same kind: a change of its state or of its content, or a verdict on the same finding.
Reecho keeps the newest 500 of a user in a team, and leaving a team deletes them.

## Deleting a team or a competition

A captain can delete a team in its settings, which ends all access to it at once.
For 30 days, those who were its captains can restore it on the start page.

A captain can delete a competition on its information page, which ends all access to it at once, also for API tokens and CTFd syncs.
For 30 days, any captain of the team can restore it on the team page.
It gets another URL name when a new competition has taken its own.
Until the removal, its files count toward the storage limit of the team.

After 30 days the server removes a deleted team or competition with everything in it, files included.
