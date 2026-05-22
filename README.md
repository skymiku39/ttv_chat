# ttvchat-lens

純讀取 Twitch 直播聊天室的小工具，直接走 Twitch 官方的 **IRC over WebSocket**（`wss://irc-ws.chat.twitch.tv`），以匿名 `justinfan*` 帳號加入聊天室。**完全不需要 OAuth、Client ID、API Key**。

設計理念與姊妹專案 [`tubechat-lens`](../yt_chat) 一致：

- 讀取層走免費 / 匿名 / 無 Quota 的官方通道
- 提供 CLI、Python API、WebSocket 後端、Tauri 桌面 App 四種使用方式
- 適合做聊天紀錄、彈幕監看、機器人的「讀取層」

## 系統需求

- Python `>= 3.11`
- [`uv`](https://docs.astral.sh/uv/) 套件管理工具
- （桌面版另需）Node.js `>= 18` + Rust

## 安裝

```bash
uv sync
```

`uv` 會自動建立 `.venv` 並安裝所有相依套件。

## 快速開始

### 1. CLI 方式

帶頻道名或網址：

```bash
uv run ttvchat-lens forsen
uv run ttvchat-lens https://www.twitch.tv/forsen
```

或先把頻道寫進 `.env`（複製 `.env.example`）：

```bash
cp .env.example .env
uv run ttvchat-lens
```

也可以把訊息存成 JSON Lines 以便後續分析：

```bash
uv run ttvchat-lens forsen --output logs/chat.jsonl
```

主要參數：

| 參數 | 說明 |
| --- | --- |
| `channel` | Twitch 頻道名或網址（也可改用 `TTVCHAT_LENS_CHANNEL` 環境變數） |
| `--output` | 同步將每筆訊息追加為 JSON Lines |
| `--quiet` | 不在終端顯示，只寫入 `--output` |
| `--nick` | 自訂 IRC nick（預設為 `justinfan{random}`） |
| `--log-level` | `DEBUG` / `INFO` / `WARNING` / `ERROR`，預設 `WARNING` |

### 2. 程式庫方式

```python
from ttvchat_lens import LiveChatReader

reader = LiveChatReader("forsen")

@reader.on_message
def handle(message):
    if message.message_type != "textMessage":
        return
    print(f"{message.author_name}: {message.message}")

reader.start()  # 阻塞式，按 Ctrl+C 結束
```

`ChatMessage` 物件提供以下欄位：

- `message_id`, `author_name`, `author_id`
- `message`, `message_type`, `timestamp`
- `is_owner`, `is_moderator`, `is_member`, `is_verified`
- `color`（使用者自訂顯示色 hex，例：`#FF0000`）
- `amount`（含 bits 時為 `"123 bits"`）
- `bits`（int）
- `raw`（IRC v3 tags 原始 dict）

`message_type` 可能值：

| 值 | 說明 |
| --- | --- |
| `textMessage` | 一般留言（`PRIVMSG`） |
| `sub`, `resub`, `subgift`, `raid`, `bitsbadgetier` ... | Twitch `USERNOTICE` 事件，原 `msg-id` |
| `joined`, `notice`, `reconnect`, `error`, `disconnected`, `system` | 本工具產生的系統訊息 |

### 3. 內建範例

```bash
uv run python examples/basic_read.py <channel_or_url>
uv run python examples/keyword_alert.py <channel_or_url>
```

### 4. Tauri 桌面 WebView（一鍵啟動）

採用 **[Tauri 2](https://tauri.app/)**（Rust + 系統 WebView）作為前端殼層，Python 後端透過 WebSocket 推送聊天訊息。

**一鍵啟動：**

```bash
uv sync
uv run ttvchat-lens-app
```

此指令會自動完成：

1. 首次執行時安裝 `desktop/` 前端相依套件
2. 在背景啟動 `ttvchat-lens-server`（WebSocket @ `ws://127.0.0.1:8766`）
3. 開啟 Tauri 桌面視窗
4. 關閉視窗或按 `Ctrl+C` 時一併關閉後端

預設頻道為 `forsen`，可以直接在視窗中換成任何 Twitch 頻道名 / 網址後按「開始監聽」。

**進階 / 除錯：**

```bash
# 只跑 CLI 讀取（終端機版）
uv run ttvchat-lens forsen

# 只跑 WebSocket 後端（供前端開發除錯）
uv run ttvchat-lens-server
```

## 專案結構

```
ttv_chat/
├── pyproject.toml
├── README.md
├── .env.example
├── desktop/                   # Tauri 桌面 WebView (port 1422, ws 8766)
│   ├── src/                   # 前端 HTML / TypeScript（紫色 Twitch 主題）
│   └── src-tauri/             # Rust 殼層（自動 spawn Python 後端）
├── examples/
│   ├── basic_read.py
│   └── keyword_alert.py
├── scripts/
│   ├── test_channel.py        # 快速測試 Twitch 頻道
│   ├── test_ws.py             # WebSocket ping 測試
│   └── test_ws_live.py        # 完整串流測試
└── src/ttvchat_lens/
    ├── __init__.py            # 對外匯出 LiveChatReader / ChatMessage
    ├── app.py                 # 一鍵啟動桌面 App（ttvchat-lens-app）
    ├── cli.py                 # CLI 進入點
    ├── console.py             # rich 美化輸出
    ├── reader.py              # 核心：IRC 解析 + LiveChatReader
    └── server.py              # WebSocket 伺服器（供 Tauri 前端使用）
```

## 與 YouTube 版本（`tubechat-lens`）的差異

| | tubechat-lens (YouTube) | ttvchat-lens (Twitch) |
| --- | --- | --- |
| 底層協議 | InnerTube continuation poll (pytchat) | Twitch IRC over WebSocket |
| 認證 | 完全匿名 | 匿名 `justinfan*` 帳號 |
| 預設 WS port | `8765` | `8766` |
| Vite dev port | `1420` | `1422` |
| 主題色 | YouTube 紅 `#ff0033` | Twitch 紫 `#9147ff` |
| 識別欄位 | video ID（11 碼） | channel name |
| 觸發類型 | Super Chat / 會員加入 / 一般 | Sub / Resub / Subgift / Raid / Bits |

兩個專案的訊息 schema 大致一致（`ChatMessage.to_dict()`），方便接同一條下游 pipeline。

## 注意事項

- Twitch IRC 對匿名連線**只允許讀取**，無法發言。要發言需要 OAuth token 並走 Helix API（另外的層）。
- 即使頻道沒在直播，仍可加入聊天室（只是訊息會少很多）。
- 每隔幾分鐘 Twitch 會送 `PING`，本程式會自動回 `PONG`，不需要手動處理。
- 若連線意外中斷，目前不會自動重連 — 可以包一層 `while True: reader.start()` 自行重試。

## 未來擴充（發言層）

要把這個讀取器變成完整機器人，發言層需要：

1. 申請 [Twitch Developer Application](https://dev.twitch.tv/console/apps) 拿 Client ID / Secret
2. 跑一次 Implicit Grant Flow 拿到對應 bot 帳號的 `oauth:xxx` token
3. 把同樣 IRC 連線改用 `PASS oauth:xxx` + `NICK bot_account_name`，就能 `PRIVMSG #channel :文字` 發言
4. 注意 Twitch 防洗頻：一般帳號 100 訊息 / 30 秒、moderator 帳號 100 訊息 / 30 秒

讀取層（本專案）與發言層完全解耦，未來只要加一個 `sender.py` 即可，不影響現有架構。
