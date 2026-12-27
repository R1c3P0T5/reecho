# 管理

[English](administration.md) | 繁體中文

## 執行

`./reecho serve` 會持續執行到收到 Ctrl+C 或 `SIGTERM`，之後給進行中的請求 10 秒完成。

| 啟動參數 | 環境變數 | 預設值 | 內容 |
| --- | --- | --- | --- |
| `--addr` | `REECHO_ADDR` | `127.0.0.1:8080` | 監聽的位址 |
| `--data-dir` | `REECHO_DATA_DIR` | `data` | 資料庫、附件與伺服器金鑰所在的目錄 |
| `--insecure-cookie` | | 關閉 | 以明文 HTTP 傳送 session cookie，僅供開發使用 |
| `--platform-network` | `REECHO_PLATFORM_NETWORKS` | 無 | 預設拒絕、但允許 CTFd 連線存取的網段，可重複指定；環境變數以空格分隔多個網段 |

請透過 HTTPS 提供 Reecho 服務：瀏覽器不會以明文 HTTP 傳送 session cookie，部分瀏覽器對 `localhost` 例外。

資料目錄存放資料庫、`attachments` 中的檔案與 `server.key`。
一個資料目錄只能執行一個伺服器：啟動第二個會中斷第一個伺服器的上傳。

## 第一個帳號

還沒有任何帳號時，`reecho serve` 會建立一位系統管理員：

| 變數 | 內容 | 預設值 |
| --- | --- | --- |
| `REECHO_ADMIN_NAME` | 1 到 32 個英文字母、數字、句點、連字號或底線，且不能只有一或兩個句點 | `admin` |
| `REECHO_ADMIN_PASSWORD` | 8 個字元到 1024 位元組，不會印出 | 隨機產生，在標準輸出印出一次 |

第一次登入時必須變更密碼。

## 登入

在瀏覽器中登入，或透過 API：

```sh
curl --cookie-jar cookies.txt --json @- http://127.0.0.1:8080/api/v1/session <<'EOF'
{"name": "admin", "password": "the password from the first run"}
EOF
curl --cookie cookies.txt --request PUT --json @- http://127.0.0.1:8080/api/v1/me/password <<'EOF'
{"current_password": "the password from the first run", "new_password": "at least 8 characters"}
EOF
```

Session 有效 30 天。
變更密碼會結束其他所有 session，並保留該帳號的 API token。
系統紀錄保存用戶端位址 180 天。

API 路徑使用 ID，而非 web app 網址中的名稱：

| 請求 | 列出 |
| --- | --- |
| `GET /api/v1/me` | 帳號所屬的團隊 |
| `GET /api/v1/teams/TEAM_ID/competitions` | 團隊的比賽 |
| `GET /api/v1/competitions/COMPETITION_ID/board` | 題目 |

## 重設密碼

系統管理員在「設定」的「使用者」頁面產生重設密碼連結。
連結一小時內有效、限用一次；使用後該帳號的所有裝置都會登出，API token 保留。

若沒有任何系統管理員能登入，請在伺服器上以 `reecho serve` 的資料目錄執行：

```sh
./reecho passwd admin
```

它會要求輸入新密碼；標準輸入不是終端機時，則從中讀取一行。
這會結束該帳號的所有 session、撤銷其 API token，並要求下次登入時設定新密碼。

## 限制

| 項目 | 上限 |
| --- | --- |
| 單一檔案 | 100 MiB |
| 一個團隊的檔案合計，含題目圖片與比賽 logo | 10 GiB |
| 一張比賽 logo | 2 MiB |
| 一張頭像 | 2 MiB，每邊 1024 px |
| 一道題目的檔案版本合計 | 500 |
| 一個帳號及其用戶端進行中的上傳 | 8 |
| 一位成員在一個團隊中有效的 API token | 20 |

這些上限固定不可調整。
同一團隊中的相同內容只計算一次。
頭像屬於帳號，不計入任何團隊。

`attachments` 所在磁碟的可用空間低於 1 GiB，或小於 20 GiB 的磁碟低於 5 % 時，上傳會回應 507 `disk_space_low`，CTFd 同步讓檔案停在 `pending`；文字仍會儲存。
磁碟已滿時，任何寫入都回應 507 `disk_full`，登入也是。

## 備份

以執行 `reecho serve` 的使用者身分、使用相同的資料目錄執行：

```sh
./reecho backup reecho-backup
```

伺服器執行中或停止時都可以備份。
`reecho-backup` 必須尚不存在、位於資料目錄之外，且其上層目錄必須存在。
每份備份都是完整的，包含資料庫與所有附件。
若程序被 kill 或斷電，請刪除殘留的 `.reecho-backup.partial-*`。
遺失或損毀的附件會被指出並略過，指令以錯誤結束；之後 `restore` 需要加上 `--allow-missing`。
資料目錄所在磁碟已滿且伺服器停止時，`backup` 會失敗：請釋出空間，或在伺服器執行時備份。

**備份中有明文的 flag 與密碼雜湊**：請像資料目錄一樣妥善保密。
在 Linux 與 macOS 上只有擁有者能讀取；在 Windows 上權限與所在資料夾相同。

**備份不包含 `server.key`**，CTFd 憑證以它加密。
請另外保存一份該檔案，不要和備份放在一起。

檢查備份，例如將它複製到另一台機器之後：

```sh
./reecho restore --check reecho-backup
```

若要每天備份並保留最新的七份，請在 `reecho` 旁將下列內容存為 `backup-daily.sh`，此例的位置是 `/srv/reecho`，資料目錄在 `/srv/reecho/data`：

```sh
#!/bin/sh
set -eu
cd /srv/reecho
mkdir -p -m 700 backups
./reecho backup --data-dir data "backups/$(date +%F)"
set -- backups/????-??-??
while [ "$#" -gt 7 ]; do
  rm -rf "$1"
  shift
done
```

以執行 `reecho serve` 的使用者身分執行 `crontab -e` 並新增一行，此例為每天 04:30：

```text
30 4 * * * sh /srv/reecho/backup-daily.sh
```

備份失敗或不完整時，腳本會在刪除任何東西之前結束，因此備份會持續累積，直到有一次成功。
也請將備份複製到其他機器。

## 還原

停止伺服器並將資料目錄移開：`restore` 會建立該目錄，因此它必須尚不存在。
以執行 `reecho serve` 的使用者身分執行：

```sh
mv data data-replaced
./reecho restore reecho-backup
```

`restore` 和 `serve` 一樣接受 `--data-dir` 與 `REECHO_DATA_DIR`，任一項檢查失敗時不建立任何東西。
不要直接以備份啟動伺服器：那會改動備份。

如果備份中有 CTFd 連線，啟動伺服器前請將你保存的 `server.key` 複製到資料目錄：

```sh
cp server.key.copy data/server.key
```

沒有金鑰時，只有 CTFd 同步無法運作。
請複製金鑰或移除那些連線，然後重新啟動。

**備份之後結束的 session 與撤銷的 API token 會再度生效**，密碼也回到備份時的密碼。

## 升級

1. 停止伺服器。
2. 用新壓縮檔中的程式備份，這不會更動資料庫。
3. 替換程式。
4. 啟動伺服器。

`reecho serve` 與 `reecho passwd` 會升級資料庫的 schema，因此舊版伺服器執行中時，不要執行新版的 `reecho passwd`。
不支援降級：若要退回，請用舊版程式還原先前的備份，之後的所有變更都會遺失。

## 位於 reverse proxy 之後

每個用戶端位址每分鐘有 20 次嘗試機會，登入、變更密碼與名稱、邀請、重設密碼連結，以及系統管理員的帳號變更合併計算。
Reecho 只讀取位於 loopback 位址的 proxy 所傳的 `X-Forwarded-For`：

| Proxy | 限制套用對象 |
| --- | --- |
| Loopback，附加用戶端位址，或以該位址取代標頭 | 每個用戶端 |
| Loopback，不傳送標頭 | 所有用戶端合併計算 |
| Loopback，原樣轉送標頭 | 無：用戶端可以偽造位址 |
| 另一台機器或容器 | 所有用戶端合併計算 |

系統紀錄與 session 清單記錄的是同一個位址。

同一台機器上的 nginx：

```nginx
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
client_max_body_size 101m;
```

沒有 `client_max_body_size` 時，nginx 會拒絕超過 1 MB 的上傳。
給 agent 的檔案指令，位址取自 `Host`，scheme 取自 `X-Forwarded-Proto`；沒有後者時，帶有 `X-Forwarded-For` 的請求為 `https`，否則為 `http`。
