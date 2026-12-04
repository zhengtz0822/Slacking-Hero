/* ============================================================
   摸鱼勇者 · 联机客户端（在线大厅版）
   同源 WebSocket；在线列表、邀请、接受/拒绝、对局输入与快照。
   ============================================================ */

(function () {
  "use strict";

  const Net = {
    ws: null,
    status: "offline", // offline | connecting | online | error
    id: null,
    me: null,
    lobby: [],
    room: null,
    role: null,
    invite: null,
    sentInvite: null,
    error: "",
    listeners: Object.create(null),
    connectPromise: null,
    pingTimer: null,
    lastPong: 0
  };

  function emit(type, detail) {
    const list = Net.listeners[type];
    if (list) {
      for (const fn of list.slice()) {
        try { fn(detail); } catch (e) { console.error(e); }
      }
    }
    document.dispatchEvent(new CustomEvent("moyu:net:" + type, { detail: detail || {} }));
  }

  function on(type, fn) {
    if (!Net.listeners[type]) Net.listeners[type] = [];
    Net.listeners[type].push(fn);
    return () => off(type, fn);
  }

  function off(type, fn) {
    const list = Net.listeners[type];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }

  function available() {
    return location.protocol === "http:" || location.protocol === "https:";
  }

  function wsUrl() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return proto + "//" + location.host + "/ws";
  }

  function resetOnline() {
    Net.id = null;
    Net.me = null;
    Net.lobby = [];
    Net.room = null;
    Net.role = null;
    Net.invite = null;
    Net.sentInvite = null;
  }

  function connect() {
    if (!available()) {
      Net.status = "error";
      Net.error = "联机模式需要由服务器提供联机服务。线上部署请用站点地址进入；本地 file:// 试玩请运行「启动联机服务.bat」，再用 http://localhost:8787 进入。";
      emit("status", { status: Net.status, error: Net.error });
      return Promise.reject(new Error(Net.error));
    }
    if (Net.ws && (Net.status === "online" || Net.status === "connecting")) {
      return Net.connectPromise || Promise.resolve();
    }
    Net.status = "connecting";
    Net.error = "";
    emit("status", { status: Net.status });
    Net.connectPromise = new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try {
        ws = new WebSocket(wsUrl());
      } catch (e) {
        Net.status = "error";
        Net.error = "无法连接联机服务。";
        emit("status", { status: Net.status, error: Net.error });
        reject(e);
        return;
      }
      Net.ws = ws;
      const to = setTimeout(() => {
        if (settled) return;
        settled = true;
        Net.status = "error";
        Net.error = "联机服务连接超时。请确认站点服务器正在运行 server.js，并且反向代理已允许 WebSocket。";
        emit("status", { status: Net.status, error: Net.error });
        try { ws.close(); } catch (e) {}
        reject(new Error(Net.error));
      }, 6000);

      ws.onopen = () => {
        Net.status = "online";
        Net.lastPong = Date.now();
        emit("status", { status: Net.status, error: "" });
        if (Net.pingTimer) clearInterval(Net.pingTimer);
        Net.pingTimer = setInterval(() => {
          if (Net.ws && Net.ws.readyState === 1) send({ t: "ping", ts: Date.now() });
        }, 20000);
        if (!settled) {
          settled = true;
          clearTimeout(to);
          resolve();
        }
      };
      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        handle(msg);
      };
      ws.onerror = () => {
        Net.status = "error";
        Net.error = "联机服务连接失败。请确认服务器正在运行 server.js，并且反向代理已允许 WebSocket。";
        emit("status", { status: Net.status, error: Net.error });
        if (!settled) {
          settled = true;
          clearTimeout(to);
          reject(new Error(Net.error));
        }
      };
      ws.onclose = () => {
        const wasOnline = Net.status === "online";
        Net.status = "offline";
        resetOnline();
        Net.connectPromise = null;
        if (Net.pingTimer) clearInterval(Net.pingTimer);
        Net.pingTimer = null;
        emit("status", { status: Net.status, error: "" });
        if (wasOnline) emit("disconnect", {});
      };
    });
    return Net.connectPromise;
  }

  function handle(msg) {
    switch (msg.t) {
      case "hello":
        Net.id = msg.id;
        emit("hello", msg);
        break;
      case "lobby":
        Net.lobby = msg.players || [];
        Net.me = Net.lobby.find((p) => p.id === msg.youId) || null;
        emit("lobby", { players: Net.lobby, youId: msg.youId });
        break;
      case "invite_received":
        Net.invite = { id: msg.inviteId, from: msg.from };
        emit("invite_received", Net.invite);
        break;
      case "invite_sent":
        Net.sentInvite = { id: msg.inviteId, target: msg.target };
        emit("invite_sent", Net.sentInvite);
        break;
      case "invite_declined":
        Net.sentInvite = null;
        emit("invite_declined", { by: msg.by });
        break;
      case "invite_expired":
        Net.sentInvite = null;
        Net.invite = null;
        emit("invite_expired", {});
        break;
      case "invite_closed":
        Net.invite = null;
        Net.sentInvite = null;
        emit("invite_closed", {});
        break;
      case "invite_cancelled":
        Net.sentInvite = null;
        Net.invite = null;
        emit("invite_cancelled", {});
        break;
      case "start":
        Net.room = msg.match;
        Net.role = msg.role;
        Net.invite = null;
        Net.sentInvite = null;
        emit("start", { match: msg.match, role: msg.role });
        break;
      case "host_state":
        emit("host_state", msg.state || {});
        break;
      case "host_event":
        emit("host_event", msg.event || {});
        break;
      case "peer_input":
        emit("peer_input", msg.input || {});
        break;
      case "guest_event":
        emit("guest_event", msg.event || {});
        break;
      case "match_end":
        Net.room = null;
        Net.role = null;
        emit("match_end", { msg: msg.msg || "合作结束" });
        break;
      case "peer_left":
        Net.room = null;
        Net.role = null;
        emit("peer_left", { msg: msg.msg || "队友离开了合作" });
        break;
      case "left_lobby":
        Net.me = null;
        Net.lobby = [];
        Net.invite = null;
        Net.sentInvite = null;
        emit("left_lobby", {});
        break;
      case "error":
        Net.error = msg.msg || "联机出错";
        emit("error", { msg: Net.error });
        break;
      case "pong":
        Net.lastPong = Date.now();
        break;
      default:
        break;
    }
  }

  function send(obj) {
    if (!Net.ws || Net.ws.readyState !== 1) return false;
    try {
      Net.ws.send(JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }

  function joinLobby(name, charId) {
    return connect().then(() => send({ t: "join_lobby", name, charId }));
  }

  function leaveLobby() {
    send({ t: "leave_lobby" });
    Net.me = null;
    Net.lobby = [];
    Net.invite = null;
    Net.sentInvite = null;
  }

  function invitePlayer(targetId) {
    send({ t: "invite", targetId });
  }

  function respondInvite(inviteId, accept) {
    send({ t: "invite_response", inviteId, accept: !!accept });
    if (accept) Net.invite = null;
  }

  function cancelInvite() {
    send({ t: "cancel_invite" });
    Net.sentInvite = null;
  }

  function leaveMatch() {
    send({ t: "leave_match" });
    Net.room = null;
    Net.role = null;
  }

  function sendInput(input) {
    if (Net.role === "guest" && Net.room) send({ t: "input", input });
  }
  function sendState(state) {
    if (Net.role === "host" && Net.room) send({ t: "host_state", state });
  }
  function sendEvent(event) {
    if (Net.role === "host" && Net.room) send({ t: "host_event", event });
  }
  function sendGuestEvent(event) {
    if (Net.role === "guest" && Net.room) send({ t: "guest_event", event });
  }

  function disconnect() {
    if (Net.ws) {
      try { Net.ws.close(); } catch (e) {}
    }
  }

  window.MOYU_NET = {
    Net,
    connect,
    on,
    off,
    available,
    joinLobby,
    leaveLobby,
    invitePlayer,
    respondInvite,
    cancelInvite,
    leaveMatch,
    sendInput,
    sendState,
    sendEvent,
    sendGuestEvent,
    disconnect,
    send
  };
})();
