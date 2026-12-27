# 使用 Reecho

[English](using-reecho.md) | 繁體中文

這裡的 curl 指令使用[登入](administration.tw.md#登入)一節的 session。

## 新增比賽

團隊頁面的**新增比賽**會列出 CTFtime 上進行中及未來八週內開始的活動，不含 14 天以前開始的。
可以選擇其中一場、貼上其他活動的網址或編號，或選**手動填寫**。
儲存表單前不會建立任何內容。

比賽資訊的編輯表單也能匯入活動，只填入勾選的欄位。
伺服器最多每十分鐘向 CTFtime 讀取一次活動清單。

## 跳至題目

按 Ctrl+K（macOS 為 ⌘K）可依題名與分類搜尋比賽的題目。
在 Markdown 編輯器中，相同的按鍵會插入連結。

## 手機上的看板

左右滑動或點選狀態來切換欄位。
要移動卡片時，長按到它浮起，再放到某個狀態上，或停在螢幕邊緣以前往下一欄。

## 解題

題目處於 `open` 且有仍有效的解題時，狀態為 `doing`。

| 操作 | 對解題的影響 |
| --- | --- |
| 開始解題、移到 `doing`、新增發現 | 開始解題 |
| 解題者在該題寫入 | 續期 |
| 移到 `open` | 結束你的解題，隊長則結束所有人的；成員或用戶端的操作若會結束他人的解題，則會被拒絕 |
| 一小時沒有寫入 | 解題結束；隊長可以設為 15 分鐘到 24 小時 |

## 成員頁面

點選名稱開啟成員的頁面：目前的解題、解出的題目與 writeup。
頁面屬於單一團隊，成員改名時網址也會改變。

## 個人資料

在自己的成員頁面，或**設定**的**帳號**中變更名稱、網站與擅長領域。
名稱就是登入名稱，這些設定在每個團隊中都相同。

API 以 `PUT /api/v1/me/profile` 接受這些設定，API token 不能呼叫它。
網站是 `http` 或 `https` 網址，擅長領域最多五項，可選 web、pwn、rev、crypto、forensics、osint、misc、blockchain、hardware、mobile、ai 與 programming。

## 發現圖

每項發現或 flag 位於其依據的下方。

| 輸入 | 動作 |
| --- | --- |
| 拖曳、滾輪或方向鍵 | 移動 |
| 雙指開合、按住 Ctrl 或 ⌘ 轉動滾輪、`+` 或 `-` | 縮放 |
| **符合大小**、在空白處按兩下或 `0` | 顯示全圖 |
| **全螢幕** | 進入或離開全螢幕；Esc 可離開 |

方向鍵、`+`、`-` 與 `0` 需要焦點在發現圖上。

## 公告

成員在「公告」頁面新增主辦方的公告：選填的標題與最多 16 KiB 的 Markdown，一場比賽最多 200 則。
內容提及的題目會自動連結，其他成員會收到一次通知。
編輯不會通知任何人，因此新資訊請以新公告發布。
刪除的公告會以標題或第一行留在事件紀錄中。
有 CTFd 連線時，同步會[加入公告](ctfd.tw.md#公告)。

```sh
curl --cookie cookies.txt --json '{"text": "Baby pwn is back.", "challenges": ["CHALLENGE_ID"]}' \
  http://127.0.0.1:8080/api/v1/competitions/COMPETITION_ID/announcements
```

## 檔案

檔案屬於某道題目，來自主辦方（`challenge`）或團隊（`team`，預設值）：

```sh
curl --cookie cookies.txt --form file=@libc.so.6 --form source=challenge \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/attachments
curl --cookie cookies.txt --remote-name --remote-header-name \
  http://127.0.0.1:8080/api/v1/attachments/ATTACHMENT_ID/versions/1
```

以相同來源與檔名上傳新內容會新增版本；在[限制](administration.tw.md#限制)內，每個版本都會保留。

web app 會顯示不超過 10 MiB、4,000 萬像素、單邊 16384 像素的靜態 PNG、JPEG 與 GIF 檔案；其他檔案以下載取得。

## 刪除團隊檔案

上傳某個團隊檔案所有版本的成員，或隊長，可以在題目頁面刪除該檔案及其所有版本。
**30 天內可以還原**，之後永久刪除。
在那之前，它仍計入儲存空間上限，以及該題的 500 個檔案版本。

主辦方的檔案，以及目前 writeup 引用的檔案，無法刪除。
API token 不能刪除、還原或移除檔案。

## Writeup

每道題目有一份 Markdown 格式的 writeup，最多 64 KiB。
`![Heap after the overflow](heap.png)` 顯示團隊檔案 `heap.png` 的目前版本，`[Exploit](solve.py)` 下載檔案。
來自其他伺服器的圖片會是連結。

成員將完成的 writeup 標示為完成，也可以重新開啟。
用戶端的修改會使它重新開啟；API token 不能標示完成或重新開啟。

撰寫人是解題人，除非成員指定他人。
「Writeup」頁面的**下載 zip** 提供 zip 檔，每個帳號一次只能下載一份：

- `category/challenge/README.md` 是各題的 writeup，旁邊放它的圖片。
- `writeups.md` 將已解出題目的 writeup 依分類合併。

「預覽」分頁的**列印**印出同一份合併內容，在瀏覽器的列印對話框中可存成 PDF。

```sh
curl --cookie cookies.txt --request PUT --json '{"version": 0, "text": "How to solve it."}' \
  http://127.0.0.1:8080/api/v1/challenges/CHALLENGE_ID/writeup
```

`PUT` 在指定的版本上寫入完整內容，第一次為 0；已有較新版本時回應 409，內容不變。
`?version=N` 讀取先前的版本。
對 `/writeup/completion` 傳送帶 `{"version": N}` 的 `PUT`，會將該版本標示為完成，`DELETE` 則重新開啟。

## 題目版本

題目的名稱、分類、作者、敘述、連線資訊、提示或檔案有變更時，會產生新版本。
敘述或檔案在某項未關閉的發現新增後有變更時，該發現會加上標記。
要清除已證實發現的標記，請重新開啟後再次證實。

## 通知

使用者在下列情況會收到 web app 的通知：

- 有人判定該使用者的 flag，或判定該使用者或其用戶端的發現，
- 留言或變更狀態時的說明，在程式碼以外以 `@name`（登入名稱）提及該使用者（一則最多 10 位），
- 使用者參與的題目變為 `stuck`、`review`、`solved` 或 `closed`，或重新開放，
- 該題的敘述、連線資訊、提示或主辦方檔案有變更，或解鎖了提示，
- CTFd 重複使用了該題的 ID，使它變成團隊的題目，
- 新增了公告，或 CTFd 同步新增了題目。

解題、發現、留言或 flag（包括透過用戶端）會使使用者成為該題的參與者。
自己的操作不會通知自己，但用戶端的操作會。
開啟題目會將其通知標為已讀，公告除外。
Reecho 為每位使用者在每個團隊保留最新的 500 則，較新的通知可能取代同一題、同類的未讀通知，離開團隊時會刪除。

偏好設定中的「系統通知」預設關閉，開啟後在有 Reecho 分頁開啟且沒有任何分頁取得焦點時，將提及與自己發現的判定顯示為作業系統通知。
它需要 HTTPS 或 `localhost`，以及支援 shared worker 的桌面版瀏覽器：不支援 Android 上的 Chrome 與 iOS 上的 Safari。
啟用此功能的瀏覽器在分頁隱藏時仍保持事件串流開啟，最多 4 個團隊。

## 刪除團隊或比賽

| 刪除對象 | 位置 | 30 天內還原 |
| --- | --- | --- |
| 團隊 | 團隊設定 | 原本的隊長，在首頁 |
| 比賽 | 比賽資訊頁面 | 任何隊長，在團隊頁面 |

存取權立即終止，API token 與 CTFd 同步也一樣。
30 天後，其中所有內容（包括檔案）都會移除。
已刪除的比賽在此之前仍計入儲存空間上限；若原本的網址名稱已被新比賽使用，它會改用另一個。
