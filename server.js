/* ============================================================
   摸鱼勇者 · 联机合作服务器
   静态站点 + 无依赖 WebSocket 在线大厅/邀请/对局中继
   运行：node server.js
   ============================================================ */

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8787);
const clients = new Map();
const invites = new Map();
const matches = new Map();
let nextClientId = 1;
let nextInviteId = 1;
let nextMatchId = 1;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function safePath(urlPath) {
  let p;
  try {
    p = decodeURIComponent((urlPath || "/").split("?")[0]);
  } catch (e) {
    return null;
  }
  if (p === "/") p = "/index.html";
  const full = path.resolve(ROOT, "." + p);
  const rel = path.relative(ROOT, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  const norm = rel.split(path.sep).join("/");
  const allowed =
    norm === "index.html" ||
    norm.startsWith("css/") ||
    norm.startsWith("js/") ||
    norm.startsWith("assets/") ||
    norm.startsWith("docs/");
  return allowed ? full : null;
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify({
      ok: true,
      online: [...clients.values()].filter((c) => c.lobby).length,
      invitations: invites.size,
      matches: matches.size,
      clients: clients.size,
      uptime: Math.round(process.uptime())
    }));
    return;
  }
  const file = safePath(req.url);
  if (!file) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-store" : "public, max-age=60",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(data);
  });
});

function wsAccept(key) {
  return crypto
    .createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");
}

function encodeFrame(obj) {
  const payload = Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj), "utf8");
  let header;
  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[1] = payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  header[0] = 0x81;
  return Buffer.concat([header, payload]);
}

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      "Sec-WebSocket-Accept: " + wsAccept(key) + "\r\n\r\n"
  );
  socket.setNoDelay(true);

  const id = "P" + nextClientId++;
  const client = {
    id,
    socket,
    buf: Buffer.alloc(0),
    frag: [],
    fragOp: 0,
    lobby: false,
    status: "idle", // idle | inviting | invited | playing
    inviteId: null,
    matchId: null,
    name: "同事",
    charId: "yi",
    alive: true,
    lastSeen: Date.now()
  };
  clients.set(id, client);
  send(client, { t: "hello", id });

  socket.on("data", (chunk) => {
    client.lastSeen = Date.now();
    client.buf = Buffer.concat([client.buf, chunk]);
    if (client.buf.length > 2 * 1024 * 1024) {
      closeClient(client);
      return;
    }
    parseFrames(client);
  });
  socket.on("error", () => closeClient(client));
  socket.on("close", () => closeClient(client));
});

function send(client, obj) {
  if (!client || !client.socket || !client.alive) return;
  try {
    client.socket.write(encodeFrame(obj));
  } catch (e) {
    closeClient(client);
  }
}

function parseFrames(client) {
  while (client.buf.length >= 2) {
    const b0 = client.buf[0];
    const b1 = client.buf[1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f;
    let offset = 2;
    if (len === 126) {
      if (client.buf.length < 4) return;
      len = client.buf.readUInt16BE(2);
      offset = 4;
    } else if (len === 127) {
      if (client.buf.length < 10) return;
      const n = client.buf.readBigUInt64BE(2);
      if (n > 1024n * 1024n) {
        closeClient(client);
        return;
      }
      len = Number(n);
      offset = 10;
    }
    const maskLen = masked ? 4 : 0;
    if (client.buf.length < offset + maskLen + len) return;
    const mask = masked ? client.buf.slice(offset, offset + 4) : null;
    offset += maskLen;
    const payload = Buffer.from(client.buf.slice(offset, offset + len));
    client.buf = client.buf.slice(offset + len);
    if (mask) {
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    }

    if (opcode === 0x8) {
      closeClient(client);
      return;
    }
    if (opcode === 0x9) {
      sendRaw(client, 0x8a, payload);
      continue;
    }
    if (opcode === 0x0a) continue;

    if (opcode === 0x0) {
      client.frag.push(payload);
      if (fin) {
        const whole = Buffer.concat(client.frag);
        const op = client.fragOp;
        client.frag = [];
        client.fragOp = 0;
        if (op === 0x1) handleMessage(client, whole.toString("utf8"));
      }
      continue;
    }

    if (opcode === 0x1 || opcode === 0x2) {
      if (!fin) {
        client.frag = [payload];
        client.fragOp = opcode;
        continue;
      }
      if (opcode === 0x1) handleMessage(client, payload.toString("utf8"));
    }
  }
}

function sendRaw(client, opcode, payload) {
  if (!client || !client.alive) return;
  let header;
  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[1] = payload.length;
  } else {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  }
  header[0] = 0x80 | opcode;
  try {
    client.socket.write(Buffer.concat([header, payload]));
  } catch (e) {
    closeClient(client);
  }
}

function playerInfo(c) {
  return { id: c.id, name: c.name, charId: c.charId, status: c.status };
}

function lobbyPlayers() {
  return [...clients.values()]
    .filter((c) => c.lobby)
    .sort((a, b) => a.name.localeCompare(b.name, "zh"))
    .map(playerInfo);
}

function broadcastLobby() {
  const players = lobbyPlayers();
  for (const c of clients.values()) {
    if (c.lobby) send(c, { t: "lobby", players, youId: c.id });
  }
}

function clearInvite(inv) {
  if (!inv || !invites.has(inv.id)) return;
  invites.delete(inv.id);
  clearTimeout(inv.timer);
  for (const id of [inv.fromId, inv.toId]) {
    const c = clients.get(id);
    if (!c) continue;
    if (c.inviteId === inv.id) c.inviteId = null;
    if (c.status === "inviting" || c.status === "invited") c.status = "idle";
  }
}

function cancelInvite(client, notifyText) {
  const inv = client.inviteId ? invites.get(client.inviteId) : null;
  if (!inv) return;
  const otherId = inv.fromId === client.id ? inv.toId : inv.fromId;
  const other = clients.get(otherId);
  clearInvite(inv);
  if (other) send(other, { t: "invite_closed", msg: notifyText || "邀请已取消" });
  send(client, { t: "invite_cancelled", msg: notifyText || "邀请已取消" });
  broadcastLobby();
}

function expireInvite(inv) {
  if (!invites.has(inv.id)) return;
  const from = clients.get(inv.fromId);
  const to = clients.get(inv.toId);
  clearInvite(inv);
  if (from) send(from, { t: "invite_expired" });
  if (to) send(to, { t: "invite_expired" });
  broadcastLobby();
}

function endMatch(client, msg) {
  const match = client.matchId ? matches.get(client.matchId) : null;
  if (!match) return;
  const peerId = client.id === match.hostId ? match.guestId : match.hostId;
  const peer = clients.get(peerId);
  matches.delete(match.id);
  client.matchId = null;
  client.status = "idle";
  if (peer) {
    peer.matchId = null;
    peer.status = "idle";
    send(peer, { t: "match_end", msg: msg || "队友离开了合作" });
  }
  broadcastLobby();
}

function startMatch(from, to) {
  const id = "M" + nextMatchId++;
  const match = { id, hostId: from.id, guestId: to.id, started: true };
  matches.set(id, match);   from.matchId = id;
  to.matchId = id;
  from.inviteId = null;
  to.inviteId = null;
  from.status = "playing";
  to.status = "playing";
  const info = {
    id,
    started: true,
    players: [
      Object.assign(playerInfo(from), { role: "host" }),
      Object.assign(playerInfo(to), { role: "guest" })
    ]
  };
  send(from, { t: "start", match: info, role: "host" });
  send(to, { t: "start", match: info, role: "guest" });
  broadcastLobby();
}

function handleMessage(client, text) {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch (e) {
    return;
  }
  if (!msg || typeof msg.t !== "string") return;

  switch (msg.t) {
    case "join_lobby": {
      if (client.matchId) {
        send(client, { t: "error", msg: "你正在合作中" });
        return;
      }
      if (client.inviteId) cancelInvite(client, "你离开了邀请");
      client.lobby = true;
      client.name = cleanName(msg.name);
      client.charId = cleanChar(msg.charId);
      client.status = "idle";
      client.inviteId = null;
      client.matchId = null;
      send(client, { t: "lobby", players: lobbyPlayers(), youId: client.id });
      broadcastLobby();
      break;
    }
    case "leave_lobby": {
      if (client.inviteId) cancelInvite(client, "对方离开了大厅");
      if (client.matchId) endMatch(client, "队友离开了合作");
      client.lobby = false;
      client.status = "idle";
      client.inviteId = null;
      client.matchId = null;
      send(client, { t: "left_lobby" });
      broadcastLobby();
      break;
    }
    case "invite": {
      if (!client.lobby) {
        send(client, { t: "error", msg: "请先进入在线大厅" });
        return;
      }
      if (client.status !== "idle" || client.inviteId || client.matchId) {
        send(client, { t: "error", msg: "你当前已经在邀请或合作中" });
        return;
      }
      const target = clients.get(String(msg.targetId || ""));
      if (!target || !target.lobby) {
        send(client, { t: "error", msg: "对方已经不在大厅了" });
        return;
      }
      if (target.id === client.id) {
        send(client, { t: "error", msg: "不能邀请自己" });
        return;
      }
      if (target.status !== "idle" || target.inviteId || target.matchId) {
        send(client, { t: "error", msg: "对方正在忙，稍后再试" });
        return;
      }
      const id = "I" + nextInviteId++;
      const inv = { id, fromId: client.id, toId: target.id, timer: null };
      invites.set(id, inv);
      client.inviteId = id;
      client.status = "inviting";
      target.inviteId = id;
      target.status = "invited";
      send(client, { t: "invite_sent", inviteId: id, target: playerInfo(target) });
      send(target, { t: "invite_received", inviteId: id, from: playerInfo(client) });
      inv.timer = setTimeout(() => expireInvite(inv), 20000);
      broadcastLobby();
      break;
    }
    case "invite_response": {
      const inv = invites.get(String(msg.inviteId || ""));
      if (!inv || inv.toId !== client.id) {
        send(client, { t: "error", msg: "这个邀请已经失效了" });
        return;
      }
      const from = clients.get(inv.fromId);
      if (!from || !from.lobby || from.status !== "inviting") {
        clearInvite(inv);
        send(client, { t: "invite_closed", msg: "邀请已失效" });
        broadcastLobby();
        return;
      }
      if (msg.accept) {
        clearInvite(inv);
        startMatch(from, client);
      } else {
        clearInvite(inv);
        send(from, { t: "invite_declined", by: playerInfo(client) });
        send(client, { t: "invite_closed" });
        broadcastLobby();
      }
      break;
    }
    case "cancel_invite": {
      if (client.inviteId) cancelInvite(client, "邀请已取消");
      break;
    }
    case "leave_match": {
      if (client.matchId) endMatch(client, "队友结束了合作");
      break;
    }
    case "input": {
      const match = client.matchId ? matches.get(client.matchId) : null;
      if (match && match.guestId === client.id) {
        const host = clients.get(match.hostId);
        if (host) send(host, { t: "peer_input", input: msg.input });
      }
      break;
    }
    case "host_state": {
      const match = client.matchId ? matches.get(client.matchId) : null;
      if (match && match.hostId === client.id) {
        const guest = clients.get(match.guestId);
        if (guest) send(guest, { t: "host_state", state: msg.state });
      }
      break;
    }
    case "host_event": {
      const match = client.matchId ? matches.get(client.matchId) : null;
      if (match && match.hostId === client.id) {
        const guest = clients.get(match.guestId);
        if (guest) send(guest, { t: "host_event", event: msg.event });
      }
      break;
    }
    case "guest_event": {
      const match = client.matchId ? matches.get(client.matchId) : null;
      if (match && match.guestId === client.id) {
        const host = clients.get(match.hostId);
        if (host) send(host, { t: "guest_event", event: msg.event });
      }
      break;
    }
    case "ping":
      send(client, { t: "pong", ts: msg.ts });
      break;
    default:
      break;
  }
}

function cleanName(n) {
  return String(n || "同事").replace(/[\u0000-\u001f]/g, "").slice(0, 10) || "同事";
}

function cleanChar(c) {
  return ["yi", "rui", "ji", "peng", "bin", "tian", "jie", "lai", "zhu"].includes(c) ? c : "yi";
}

function closeClient(client) {
  if (!client || !client.alive) return;
  client.alive = false;
  if (client.inviteId) cancelInvite(client, "对方离开了大厅");
  if (client.matchId) endMatch(client, "队友掉线了");
  client.lobby = false;
  clients.delete(client.id);
  broadcastLobby();
  try {
    client.socket.destroy();
  } catch (e) {}
}

setInterval(() => {
  const now = Date.now();
  for (const c of clients.values()) {
    if (now - c.lastSeen > 60000) closeClient(c);
    else sendRaw(c, 0x89, Buffer.alloc(0));
  }
}, 25000);

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const k in nets) {
    for (const i of nets[k] || []) {
      if (i.family === "IPv4" && !i.internal) out.push(i.address);
    }
  }
  return out;
}

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error("\n端口 " + PORT + " 已被占用。请关掉已运行的联机服，或设置 PORT 后重试。");
  } else {
    console.error("\n联机服启动失败：" + err.message);
  }
  process.exit(1);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("");
  console.log("  摸鱼勇者 · 联机合作服");
  console.log("  -------------------------");
  console.log("  本机：http://localhost:" + PORT);
  for (const ip of lanAddresses()) console.log("  同事：http://" + ip + ":" + PORT);
  console.log("");
  console.log("  同一局域网内打开上面的地址，进入在线大厅，直接邀请在线的同事。");
  console.log("  线上部署后玩家只要打开你的站点链接，进入在线大厅直接邀请同事。");
  console.log("  按 Ctrl+C 关闭服务器。");
  console.log("");
});

process.on("SIGINT", () => {
  console.log("\n服务器关闭。");
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n服务器收到 SIGTERM，正在关闭…");
  for (const c of clients.values()) closeClient(c);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});
