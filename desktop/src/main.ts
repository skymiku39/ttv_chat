import { WS_URL, connect, disconnect, onChat, onStatus, getMessageCount } from "./chat";

const channelInput = document.querySelector<HTMLInputElement>("#channel-input")!;
const connectBtn = document.querySelector<HTMLButtonElement>("#connect-btn")!;
const disconnectBtn = document.querySelector<HTMLButtonElement>("#disconnect-btn")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear-btn")!;
const statusBar = document.querySelector<HTMLDivElement>("#status-bar")!;
const chatList = document.querySelector<HTMLDivElement>("#chat-list")!;
const messageCountEl = document.querySelector<HTMLSpanElement>("#message-count")!;

let messageCount = 0;
const MAX_MESSAGES = 500;

function setStatus(status: string, message: string) {
  statusBar.className = `status ${status}`;
  statusBar.textContent = message;
}

function updateControls(connected: boolean) {
  connectBtn.disabled = connected;
  disconnectBtn.disabled = !connected;
  channelInput.disabled = connected;
}

function updateCount() {
  messageCountEl.textContent = `${messageCount} 則訊息`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString("zh-TW", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function badgeHtml(payload: {
  is_owner: boolean;
  is_moderator: boolean;
  is_member: boolean;
  is_verified: boolean;
}): string {
  const badges: string[] = [];
  if (payload.is_owner) badges.push('<span class="badge owner">主</span>');
  if (payload.is_moderator) badges.push('<span class="badge mod">MOD</span>');
  if (payload.is_member) badges.push('<span class="badge member">訂</span>');
  if (payload.is_verified) badges.push('<span class="badge verified">V</span>');
  return badges.join("");
}

function authorClass(payload: {
  is_owner: boolean;
  is_moderator: boolean;
  is_member: boolean;
}): string {
  if (payload.is_owner) return "owner";
  if (payload.is_moderator) return "mod";
  if (payload.is_member) return "member";
  return "default";
}

function isValidColor(c: string): boolean {
  return /^#[0-9A-Fa-f]{3,8}$/.test(c);
}

function appendMessage(payload: ReturnType<typeof JSON.parse>) {
  const isSystem =
    payload.message_type !== "textMessage" && payload.message_type !== undefined;

  const item = document.createElement("article");
  item.className = isSystem ? "chat-item system" : "chat-item";

  if (isSystem && payload.message_type !== "textMessage" && !payload.message_id) {
    item.innerHTML = `
      <time>${formatTime(payload.timestamp)}</time>
      <p class="text system-text">${escapeHtml(payload.message || payload.message_type)}</p>
    `;
    chatList.appendChild(item);
    messageCount += 1;
    updateCount();
    while (chatList.children.length > MAX_MESSAGES) {
      chatList.removeChild(chatList.firstChild!);
    }
    chatList.scrollTop = chatList.scrollHeight;
    return;
  }

  const amount =
    payload.amount != null && payload.amount !== ""
      ? `<span class="amount">${escapeHtml(payload.amount)}</span>`
      : "";

  const text =
    payload.message && payload.message.trim() !== ""
      ? escapeHtml(payload.message)
      : `<em class="system-text">${escapeHtml(payload.message_type)}</em>`;

  const color =
    payload.color && isValidColor(payload.color)
      ? ` style="color:${payload.color}"`
      : "";

  item.innerHTML = `
    <time>${formatTime(payload.timestamp)}</time>
    <div class="meta">
      ${badgeHtml(payload)}
      <span class="author ${authorClass(payload)}"${color}>${escapeHtml(payload.author_name)}</span>
      ${amount}
    </div>
    <p class="text">${text}</p>
  `;

  chatList.appendChild(item);
  messageCount += 1;
  updateCount();

  while (chatList.children.length > MAX_MESSAGES) {
    chatList.removeChild(chatList.firstChild!);
  }

  chatList.scrollTop = chatList.scrollHeight;
}

async function waitForBackend(retries = 20, delayMs = 300): Promise<boolean> {
  for (let i = 0; i < retries; i += 1) {
    try {
      const ws = new WebSocket(WS_URL);
      const ok = await new Promise<boolean>((resolve) => {
        ws.onopen = () => {
          ws.send(JSON.stringify({ action: "ping" }));
        };
        ws.onmessage = (event) => {
          const data = JSON.parse(String(event.data));
          ws.close();
          resolve(data.type === "pong");
        };
        ws.onerror = () => resolve(false);
        setTimeout(() => resolve(false), 1500);
      });
      if (ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return false;
}

async function handleConnect() {
  const channel = channelInput.value.trim();
  if (!channel) {
    setStatus("error", "請輸入 Twitch 頻道名或網址");
    return;
  }

  setStatus("connecting", "正在等待 Python 後端啟動 ...");
  const ready = await waitForBackend();
  if (!ready) {
    setStatus("error", `無法連線到 ${WS_URL}，請確認 ttvchat-lens-server 已啟動`);
    return;
  }

  setStatus("connecting", "正在連線聊天室 ...");
  try {
    await connect(channel);
    updateControls(true);
  } catch (error) {
    setStatus("error", error instanceof Error ? error.message : String(error));
    updateControls(false);
  }
}

async function handleDisconnect() {
  disconnect();
  updateControls(false);
  setStatus("idle", "已停止監聽");
}

function handleClear() {
  chatList.innerHTML = "";
  messageCount = 0;
  updateCount();
}

onStatus((status, message) => {
  setStatus(status, message);
  if (status === "connected") {
    updateControls(true);
  }
  if (status === "stopped" || status === "error") {
    updateControls(false);
  }
});

onChat((payload) => {
  appendMessage(payload);
});

connectBtn.addEventListener("click", () => {
  void handleConnect();
});
disconnectBtn.addEventListener("click", () => {
  void handleDisconnect();
});
clearBtn.addEventListener("click", handleClear);

channelInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !connectBtn.disabled) {
    void handleConnect();
  }
});

setStatus("idle", "就緒 — 按「開始監聽」連線");
updateCount();
messageCountEl.textContent = `${getMessageCount()} 則訊息`;
