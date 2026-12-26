# 參與貢獻

[English](CONTRIBUTING.md) | 繁體中文

## 環境設定

安裝[從原始碼建置](README.tw.md#從原始碼建置)所需的工具，再依照[開發](README.tw.md#開發)一節操作。

## 認領 issue

有 `help wanted` 標籤且沒有指派人的 issue 可以認領，`good first issue` 標示對程式碼的了解要求最低的項目。
留言或指派給自己即可認領，並盡早開啟 draft pull request。
已有這類留言、指派人或已連結 pull request 的 issue 視為已被認領。
如果你中途停止，請告知。
若變更沒有對應的 issue，請先開一個。
回報漏洞請依照[安全政策](SECURITY.tw.md)，不要開 issue。

## 分支與 commit

Hook 與 CI 會檢查下列規則：

- 分支命名為 `type/few-words`，斜線後最多四個單字、30 個字元，例如 `fix/upload-timeout`。
- Commit 訊息以 `type(scope): subject` 或 `type: subject` 開頭，最多 72 個字元。
- 類型為 `feat`、`fix`、`perf`、`refactor`、`docs`、`test`、`build`、`ci`、`style` 或 `chore`。
- Subject 以小寫的祈使動詞開頭，例如 `add` 而非 `added`，指明變更的對象，結尾不加標點。
- 內文以空行分隔，每行最多 72 個字元。
- 訊息中不帶 AI 工具的署名。

## 檢查

推送前兩項都要執行：

```sh
uv run pre-commit run --all-files
go test ./...
```

請先將新檔案加入 stage：`pre-commit` 會略過未追蹤的檔案。
CI 執行相同的檢查、啟用 race detector 的測試、`govulncheck`，以及發行壓縮檔的建置。
來自 fork 的 pull request 須經維護者核准才會執行 CI。

## Pull request

- 目標分支為 `main`，並在描述中寫上 `Closes #123`。
- 說明變更了什麼，以及如何檢查。
- 一個 pull request 只處理一個主題，檢查通過後再將 draft 標示為可審查。
- 修改文件時，在同一個 pull request 中一併修改它的 `.tw.md` 版本。
- 不要改動版本號與 changelog：它們由 commit 訊息產生。
