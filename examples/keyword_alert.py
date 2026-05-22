"""關鍵字監聽範例：偵測到指定關鍵字時觸發提示。

執行方式：
    uv run python examples/keyword_alert.py <Twitch 頻道名或網址>
"""

from __future__ import annotations

import sys

from ttvchat_lens import ChatMessage, LiveChatReader

KEYWORDS = ("!hi", "!help", "問題", "?")


def main() -> None:
    if len(sys.argv) < 2:
        print("用法: python examples/keyword_alert.py <channel_or_url>")
        raise SystemExit(1)

    reader = LiveChatReader(sys.argv[1])

    @reader.on_message
    def _on_chat(message: ChatMessage) -> None:
        if message.message_type != "textMessage":
            return
        text = message.message or ""
        hit = next((kw for kw in KEYWORDS if kw in text), None)
        if hit:
            print(f"🔔 觸發關鍵字「{hit}」 — {message.author_name}: {text}")

    print("開始監聽聊天室，按 Ctrl+C 結束 ...")
    reader.start()


if __name__ == "__main__":
    main()
