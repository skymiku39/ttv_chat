export const WS_URL = "ws://127.0.0.1:8766";

export type ChatPayload = {
  message_id: string;
  author_name: string;
  author_id: string;
  message: string;
  timestamp: string;
  message_type: string;
  is_member: boolean;
  is_moderator: boolean;
  is_owner: boolean;
  is_verified: boolean;
  color?: string | null;
  amount?: string | null;
  bits?: number;
};

type StatusHandler = (status: string, message: string) => void;
type ChatHandler = (payload: ChatPayload) => void;

let socket: WebSocket | null = null;
let statusHandler: StatusHandler | null = null;
let chatHandler: ChatHandler | null = null;
let messageCount = 0;

export function onStatus(handler: StatusHandler) {
  statusHandler = handler;
}

export function onChat(handler: ChatHandler) {
  chatHandler = handler;
}

export function getMessageCount(): number {
  return messageCount;
}

export function connect(channel: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (socket) {
      socket.close();
      socket = null;
    }

    const ws = new WebSocket(WS_URL);
    socket = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ action: "start", channel }));
      resolve();
    };

    ws.onmessage = (event) => {
      let data: { type?: string; status?: string; message?: string; payload?: ChatPayload };
      try {
        data = JSON.parse(String(event.data));
      } catch {
        statusHandler?.("error", "收到無法解析的伺服器訊息");
        return;
      }

      if (data.type === "chat" && data.payload) {
        messageCount += 1;
        chatHandler?.(data.payload);
        return;
      }

      if (data.type === "status") {
        statusHandler?.(data.status ?? "idle", data.message ?? "");
      }
    };

    ws.onerror = () => {
      reject(new Error("WebSocket 連線失敗"));
    };

    ws.onclose = () => {
      if (socket === ws) {
        socket = null;
      }
    };
  });
}

export function disconnect() {
  if (!socket) return;
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ action: "stop" }));
  }
  socket.close();
  socket = null;
}

export function ping(): Promise<boolean> {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    ws.onopen = () => ws.send(JSON.stringify({ action: "ping" }));
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data));
        resolve(data.type === "pong");
      } catch {
        resolve(false);
      } finally {
        ws.close();
      }
    };
    ws.onerror = () => resolve(false);
  });
}
