# Contributing

## Setup

Clone the repository, install what [Building from source](README.md#building-from-source) in the README requires, then follow [Development](README.md#development), which also installs the Git hooks.

## Taking an issue

Issues with the label `help wanted` and no assignee are free, and `good first issue` marks those that need the least knowledge of the code.
Comment that you take the issue, or assign yourself if you can, and open a draft pull request early.
An issue with such a comment, an assignee or a linked pull request is taken.
If you stop, say so, so that someone else can continue.
For a change that has no issue, open one first.
Report a vulnerability as described in the [security policy](SECURITY.md), not in an issue.

## Branches and commits

The hooks and the CI check these rules:

- A branch is named `type/few-words`, with at most four words and 30 characters after the slash, such as `fix/upload-timeout`.
- A commit message starts with `type(scope): subject` or `type: subject`, in at most 72 characters.
- The type is `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `style` or `chore`.
- The subject starts with a lowercase imperative verb, such as `add` and not `added`, names the thing changed and has no punctuation at the end.
- A body is separated by a blank line, and its lines have at most 72 characters.
- A message carries no signature of an AI tool.

## Checks

Run both before you push:

```sh
uv run pre-commit run --all-files
go test ./...
```

`pre-commit` sees only files that Git tracks, so stage new files first.
The CI runs the same checks, the tests with the race detector, `govulncheck` and a build of the release archives.
A maintainer has to approve its run for a pull request from a fork.

## Pull requests

- Target `main`, and write `Closes #123` in the description, which links the issue and closes it with the merge.
- Say what changes and how you checked it.
- Keep to one topic, and mark a draft as ready when the checks pass.
- Leave the version and the changelog alone: they come from the commit messages.
