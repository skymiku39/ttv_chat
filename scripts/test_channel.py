"""Quick smoke test for a Twitch chat channel."""

from __future__ import annotations

import logging
import sys
import time

from ttvchat_lens import LiveChatReader


def main() -> int:
    logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s")
    channel = sys.argv[1] if len(sys.argv) > 1 else "forsen"
    limit = int(sys.argv[2]) if len(sys.argv) > 2 else 5
    timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 30.0

    reader = LiveChatReader(channel)
    print(f"Connecting to #{reader.channel} as {reader.nick} ...", flush=True)

    count = 0
    deadline = time.monotonic() + timeout
    try:
        for msg in reader.iter_messages():
            ts = msg.timestamp.astimezone().strftime("%H:%M:%S")
            text = (msg.message or "")[:100]
            tag = f"[{msg.message_type}]"
            print(f"[{ts}] {tag} {msg.author_name}: {text}")
            if msg.message_type == "textMessage":
                count += 1
                if count >= limit:
                    reader.stop()
                    break
            if time.monotonic() >= deadline:
                print(f"(timeout after {timeout:.0f}s)")
                reader.stop()
                break
    except KeyboardInterrupt:
        reader.stop()

    print(f"OK: fetched {count} chat messages")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
