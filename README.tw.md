# Reecho

[English](README.md) | 繁體中文

Reecho 是自行架設的工作空間，讓 CTF 團隊的成員與他們的 AI agent 一起解同一批題目。

## 開發狀態

開發初期。

## 功能

### 成員與 AI agent 共用一個看板

解題紀錄顯示誰在解哪一題、解了多久：可能是成員，也可能是透過 [MCP 或 API](docs/clients.tw.md) 連線的用戶端。
Dashboard 列出需要處理的事項，並在時間軸上顯示成員與用戶端的解題情形。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark.webp">
  <img alt="Dashboard 上有待審核的題目、待接手的題目，以及五位成員與兩個用戶端的時間軸，長條依分類上色" src="docs/screenshots/dashboard-light.webp">
</picture>

### 由團隊判定的發現

成員與用戶端記錄發現，每項發現都可以根據較早的發現。
判定附有備註，用來證實一項發現或將它關閉，例如行不通。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/challenge-dark.webp">
  <img alt="一道題目的發現圖：已證實的發現延伸出後續發現，兩項行不通的發現劃上刪除線" src="docs/screenshots/challenge-light.webp">
</picture>

### 與 CTFd 同步

[已連接的比賽](docs/ctfd.tw.md)會定期從 CTFd 取得題目、檔案、已解鎖的提示、解題狀況與公告。
Reecho 不會向 CTFd 提交任何 flag，題目也可以手動新增。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.webp">
  <img alt="看板上有進行中、卡住、待審核與已解出的欄位，每張已解出的卡片標有解題人" src="docs/screenshots/board-light.webp">
</picture>

### Writeup

成員與用戶端為每道題目撰寫一份 Markdown 格式的 writeup，每個版本都會保留。
Writeup 可以[下載成 zip](docs/using-reecho.tw.md#writeup)，預覽可以列印成 PDF。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/writeup-dark.webp">
  <img alt="Writeup 頁面顯示已完成的 writeup 數量，已解出的題目分為未撰寫、撰寫中與已完成" src="docs/screenshots/writeup-light.webp">
</picture>

### 其他

- 單一程式附帶 web app，資料存放在 SQLite 以及它旁邊的檔案中。
- 團隊以邀請加入，各有自己的比賽；一個團隊無法讀取另一個團隊的資料。
- 每道題目都有 flag、留言與檔案。
- web app 內的提及與通知。
- 英文與繁體中文。
- REST API 與 MCP 伺服器。

## 安裝

每個[發行版本](https://github.com/R1c3P0T5/reecho/releases)為每種系統提供一個壓縮檔，支援 `amd64` 與 `arm64`：

| 系統 | 壓縮檔 |
| --- | --- |
| Linux，kernel 3.2 以上 | `reecho_<version>_linux_<architecture>.tar.gz` |
| macOS 13 以上 | `reecho_<version>_darwin_<architecture>.tar.gz` |
| Windows 10、Windows Server 2016 以上 | `reecho_<version>_windows_<architecture>.zip` |

將壓縮檔與 `checksums.txt` 下載到同一個目錄，檢查後解壓縮：

```sh
sha256sum --check --ignore-missing checksums.txt
mkdir reecho
tar -xzf reecho_*_linux_*.tar.gz -C reecho
cd reecho
./reecho serve
```

macOS 請使用 `shasum -a 256 --check --ignore-missing checksums.txt`。
Windows 請將 `Get-FileHash` 的輸出與 `checksums.txt` 中的對應行比對，然後解壓縮，在解壓縮後的目錄中執行 `.\reecho.exe serve`。
程式未以開發者憑證簽署，因此 macOS 與 Windows 可能阻擋第一次啟動。

所含軟體的授權條款列在 `THIRD_PARTY_LICENSES.txt`。

## 從原始碼建置

需要 [Go](https://go.dev/dl/) 1.27 以上、[Node.js](https://nodejs.org/) 24 與 [pnpm](https://pnpm.io/installation)。
請先建置前端：

```sh
pnpm --dir web build
go build ./cmd/reecho
```

沒有前端時，`go build` 仍可執行，伺服器對頁面請求回應 503。

## 執行

```sh
./reecho serve
```

伺服器在 `127.0.0.1:8080` 監聽，資料存放在 `./data`；[啟動參數](docs/administration.tw.md#執行)可以變更。

請透過 HTTPS 提供 Reecho 服務：瀏覽器不會以明文 HTTP 傳送 session cookie，部分瀏覽器對 `localhost` 例外。

### 第一次登入

第一次啟動時，伺服器會建立系統管理員 `admin`，並將隨機密碼印出一次。
在瀏覽器中以它登入，然後變更密碼。
`REECHO_ADMIN_NAME` 與 `REECHO_ADMIN_PASSWORD` 可以[改為自行指定](docs/administration.tw.md#第一個帳號)。

### 第一個團隊

1. 以側邊欄的**新增團隊**建立團隊。
2. 在它的**成員**頁面建立邀請，並傳送連結。
   除非允許更多次數，邀請只能使用一次。
3. 在團隊的總覽頁以**新增比賽**建立比賽（[從 CTFtime 活動或手動填寫](docs/using-reecho.tw.md#新增比賽)），接著[連接 CTFd](docs/ctfd.tw.md#連接) 或手動新增題目。

## 連接 agent

在 web app 的「設定」、「API token」建立 token。
若使用 Claude Code，接著以你的伺服器網址執行：

```sh
claude mcp add --transport http reecho https://reecho.example.com/mcp --header "Authorization: Bearer TOKEN"
```

Token 是機密資訊，這個指令會將它留在 shell 歷史紀錄中，執行期間也會出現在程序清單中。
[用戶端](docs/clients.tw.md#連接-mcp-用戶端)說明如何避免這種情況，以及如何設定其他 MCP 用戶端。

## 文件

- [使用 Reecho](docs/using-reecho.tw.md)：解題、公告、檔案、writeup、版本、通知與刪除。
- [用戶端](docs/clients.tw.md)：API token 與 MCP 用戶端。
- [CTFd](docs/ctfd.tw.md)：連接比賽，以及同步會做什麼。
- [管理](docs/administration.tw.md)：帳號、限制、reverse proxy、備份、還原與升級。

執行中的伺服器在 `/api/v1/openapi.json` 說明每個 API endpoint。

## 開發

另外安裝 [uv](https://docs.astral.sh/uv/)，然後在每個 clone 中設定一次 Git hook：

```sh
uv sync
uv run pre-commit install
pnpm --dir web install
```

| 指令 | 用途 |
| --- | --- |
| `uv run pre-commit run --all-files` | 執行 formatter、linter、型別檢查與機密掃描 |
| `go test ./...` | 執行測試 |
| `pnpm --dir web dev` | 以即時重新載入提供前端 |

前端開發伺服器將 `/api` 轉送到 `REECHO_URL`，預設為 `http://127.0.0.1:8080`。

## 授權

[MIT](LICENSE)
