"""Simulate the desktop UI's start command and stream messages."""

from __future__ import annotations

import asyncio
import json
import sys

import websockets


async def main() -> int:
    channel = sys.argv[1] if len(sys.argv) > 1 else "forsen"
    async with websockets.connect("ws://127.0.0.1:8766", ping_interval=None) as ws:
        await ws.send(json.dumps({"action": "start", "channel": channel}))
        try:
            count = 0
            while True:
                raw = await asyncio.wait_for(ws.recv(), timeout=30.0)
                data = json.loads(raw)
                if data.get("type") == "status":
                    print(f"[status:{data.get('status')}] {data.get('message')}")
                elif data.get("type") == "chat":
                    p = data["payload"]
                    print(f"[{p['timestamp'][11:19]}] {p['author_name']}: {p['message'][:80]}")
                    if p["message_type"] == "textMessage":
                        count += 1
                    if count >= 5:
                        await ws.send(json.dumps({"action": "stop"}))
                        await asyncio.sleep(0.3)
                        return 0
        except asyncio.TimeoutError:
            print("(timeout waiting for chat — 此刻沒人在這個頻道發言)")
            return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
