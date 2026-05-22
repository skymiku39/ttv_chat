"""Quick WebSocket ping test for ttvchat-lens-server."""

from __future__ import annotations

import asyncio
import json

import websockets


async def main() -> None:
    async with websockets.connect("ws://127.0.0.1:8766") as ws:
        await ws.send(json.dumps({"action": "ping"}))
        print(await ws.recv())


if __name__ == "__main__":
    asyncio.run(main())
