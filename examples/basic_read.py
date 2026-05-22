"""最簡讀取範例：印出每則聊天室訊息。

執行方式：
    uv run python examples/basic_read.py <Twitch 頻道名或網址>
"""

from __future__ import annotations

import sys

from ttvchat_lens import LiveChatReader


def main() -> None:
    if len(sys.argv) < 2:
        print("用法: python examples/basic_read.py <channel_or_url>")
        raise SystemExit(1)

    reader = LiveChatReader(sys.argv[1])

    @reader.on_message
    def _show(message):
        ts = message.timestamp.astimezone().strftime("%H:%M:%S")
        prefix = "★" if message.is_owner else ("◆" if message.is_moderator else " ")
        print(f"[{ts}] {prefix} {message.author_name}: {message.message}")

    reader.start()


if __name__ == "__main__":
    main()
