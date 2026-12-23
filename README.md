# reecho

reecho is a self-hosted workspace where CTF teams and their AI agents share progress on challenges.

## Status

Early development.
The server starts and answers `GET /healthz`, and has no other features yet.

## Running

Install [Go](https://go.dev/dl/) 1.27 or newer, then build and start the server:

```sh
go build ./cmd/reecho
./reecho serve
```

It listens on `127.0.0.1:8080` unless `--addr` or `REECHO_ADDR` names another address.
The database is stored in `data`, or in the directory that `--data-dir` or `REECHO_DATA_DIR` names.

## Contributing

Install [uv](https://docs.astral.sh/uv/), then set up the Git hooks once per clone:

```sh
uv sync
uv run pre-commit install
```

Run every check with `uv run pre-commit run --all-files`.

## License

MIT.
See [LICENSE](LICENSE).
