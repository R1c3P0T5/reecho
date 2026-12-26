# API token 與 MCP 用戶端

[English](clients.md) | 繁體中文

腳本與 AI agent 使用 API token 以用戶端身分連線，代表一個團隊中的一位成員行事。
它所做的變更會顯示該成員與 token 的名稱。

## API token

成員在「設定」、「API token」建立 token，**token 只會顯示一次**；隊長在團隊的「API token」頁面撤銷 token。
透過 API 時，使用[成員的 session](administration.tw.md#登入)：

```sh
curl --cookie cookies.txt --json '{"name": "laptop"}' http://127.0.0.1:8080/api/v1/teams/TEAM_ID/tokens
```

Token 可以設為唯讀、限定於一場比賽或設定到期時間：`read_only`、`competition` 與 `expires_at`。
用戶端以 `Authorization: Bearer TOKEN` 傳送 token。

用戶端能讀取擁有者在團隊中可讀取的內容，並能寫入題目、解題、發現、留言、flag、附件與 writeup。
用戶端不能：

- 讀取 CTFd 連線、通知或 `/api/v1/me`，因此請將[團隊的 ID](administration.tw.md#登入) 提供給腳本，
- 將題目移入或移出 `solved` 與 `closed`，
- 判定 flag，或編輯他人的發現，
- 將 writeup 標示為完成（它修改已完成的 writeup 會使其重新開啟），
- 新增、編輯或刪除公告，
- 與 CTFd 同步，或將題目連結到 CTFd，
- 管理團隊或其比賽。

`DELETE /api/v1/tokens/TOKEN_ID` 撤銷 token，將成員移出團隊或以 `reecho passwd` 重設其密碼也會。
以連結重設密碼會保留 token，停用帳號的 token 在帳號重新啟用前無法使用。
被撤銷的用戶端，其解題會結束。

建立題目、發現、判定、留言或 flag 的請求接受 `Idempotency-Key`：24 小時內以相同的 key 與內容重試不會建立任何東西。

## 連接 MCP 用戶端

`/mcp` 以 Streamable HTTP 提供 [Model Context Protocol](https://modelcontextprotocol.io/)，只接受 API token。
Claude Code（`.mcp.json`）、Grok Build（原 Cursor，`.cursor/mcp.json`）、Antigravity（`.agents/mcp_config.json`）與 Gemini CLI（`.gemini/settings.json`）使用這份設定：

```json
{
  "mcpServers": {
    "reecho": {
      "type": "http",
      "url": "https://reecho.example.com/mcp",
      "headers": { "Authorization": "Bearer TOKEN" }
    }
  }
}
```

VS Code 的 `.vscode/mcp.json` 使用相同的項目，但放在 `servers` 之下，而非 `mcpServers`。
Claude Code 也可以用一個指令新增伺服器：

```sh
claude mcp add --transport http reecho https://reecho.example.com/mcp --header "Authorization: Bearer TOKEN"
```

Codex 從環境變數讀取 token，變數名稱由 `~/.codex/config.toml` 中的 `bearer_token_env_var` 指定：

```toml
[mcp_servers.reecho]
url = "https://reecho.example.com/mcp"
bearer_token_env_var = "REECHO_TOKEN"
```

下列指令會新增相同的項目：

```sh
codex mcp add reecho --url https://reecho.example.com/mcp --bearer-token-env-var REECHO_TOKEN
```

啟動 Codex 前，請將 `REECHO_TOKEN` 設為該 token。

含有 token 的檔案和 token 一樣需要保密，因此不要納入版本控制。
`claude` 指令也會將 token 留在 shell 歷史紀錄中，執行期間也會出現在程序清單中。
若要避免，請在 `.mcp.json` 或 `.gemini/settings.json` 中寫 `"Bearer ${REECHO_TOKEN}"`，Claude Code 或 Gemini CLI 便會從該環境變數讀取 token。
Grok Build 在 `.cursor/mcp.json` 中以 `"Bearer ${env:REECHO_TOKEN}"` 達到相同效果。

## Agent 能做什麼

Agent 透過這些工具讀取比賽、題目與事件，開始與結束解題，記錄與判定發現，留言，儲存 flag，撰寫 writeup，傳輸附件，以及在 `open`、`doing`、`stuck` 與 `review` 之間移動題目。

`download_attachment` 與 `upload_attachment` 回應一個 `curl` 指令，由 agent 在自己的 shell 中執行：

```sh
curl --silent --show-error --globoff --fail --output "attachment-ID-v1" --header "Reecho-Transfer-Code: CODE" "https://reecho.example.com/api/v1/transfer"
```

Shell 必須能以 MCP 用戶端使用的位址連到伺服器，且用戶端必須允許該指令。
Codex 的 sandbox 會阻擋網路，除非其設定在 `[sandbox_workspace_write]` 下有 `network_access = true`。
指令中帶的是一次性代碼而非 token。
代碼有效 5 分鐘，完成一次完整傳輸後失效，也會隨 token 失效或伺服器重新啟動而失效；收到 404 表示需要索取新的代碼。
一個 token 最多可有 20 個未使用的下載代碼與 20 個上傳代碼，一位成員的所有 token 合計各 200 個。

**請給每個 agent 各自的 token**：結果會告知 agent，這個 token 上次讀取後其他人在該題做了什麼。

他人撰寫的文字會放在 `untrusted` 之下回傳，視為資料而非指示。
這能降低 prompt injection 的風險，但無法消除：請限制 agent 在你的機器上還能做的其他事。
