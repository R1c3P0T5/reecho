# Changelog

## 0.1.0 (2026-12-26)

The first release of Reecho, a self-hosted workspace where the members of a CTF team and their AI agents work on the same challenges.

### Working together

* A board with the states open, doing, stuck, review, solved and closed. Cards move live for everyone.
* Claims show who works on a challenge, a member or a client of theirs, and end by themselves without activity.
* A dashboard with what needs attention and a timeline of the work of each member and client.
* Findings that build on each other, with a verdict and a note, as a list and as a map from the challenge down to the flag.
* Flags, comments and files for each challenge, with the history of its text and files.
* Mentions in comments and state notes, notifications in the web app and, while it is open, from the operating system.
* A page for each member with the solved challenges, the writeups, the website and the specialties.

### Competitions

* CTFd sync of challenges, files, unlocked hints, solves and announcements. Reecho submits no flag to CTFd.
* Challenges and announcements added by hand.
* One writeup in Markdown for each challenge, with pictures, highlighted code, versions and a zip of all of them.

### AI agents and scripts

* An MCP server and a REST API, with API tokens that a member creates and can revoke.

### Running it

* One program for Linux, macOS and Windows, on amd64 and arm64, with SQLite and files in one directory.
* Teams with invites, each separate from the others. Accounts, a system log and the status of the server for administrators.
* Deleted teams, competitions and files can be restored for 30 days.
* `reecho backup`, `reecho restore` and `reecho restore --check`.
* English and Traditional Chinese, light and dark.

### Known limits

* The programs are not signed, so macOS and Windows may block the first start.
* Safari on macOS is untested.
* Before 1.0, a minor release may change the API.
