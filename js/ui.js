/* ============================================================
   摸鱼勇者 · 界面 / 交互
   ============================================================ */

(function () {
  "use strict";

  const D = window.MOYU_DATA;
  const A = window.MOYU_ART;
  const $ = (id) => document.getElementById(id);
  const game = () => window.MOYU_GAME;

  const UI = {
    selectedChar: "yi",
    lastNickname: "",
    levelupCardLocks: false,
    buildSig: "",
    comboPrev: 0,
    comboTimer: 0,
    introTimer: null,
    confirmCb: null,
    initDone: false,
    hudAvatarChar: "",
    allyAvatarChar: "",
    selfDown: false,
    pendingCoopEvents: [],
    pendingSnap: null,
    currentCardLevel: 1
  };

  const screenTitle = $("screenTitle");
  const screenSelect = $("screenSelect");
  const hud = $("hud");
  const overlays = ["overlayIntro", "overlayLevelup", "overlayPause", "overlayResult", "overlayDeath", "overlayVictory", "overlayHelp", "overlayConfirm", "overlayCoop"];

  function show(el) {
    if (el) el.classList.remove("is-hidden");
  }
  function hide(el) {
    if (el) el.classList.add("is-hidden");
  }
  function hideOverlays() {
    overlays.forEach((id) => hide($(id)));
  }
  function hideScreens() {
    hide(screenTitle);
    hide(screenSelect);
  }

  function charOf(id) {
    return D.CHARS[id] || D.CHARS.yi;
  }

  const CHAR_TIPS = {
    yi: [
      "<b>优先</b>「手册加厚」「流程分支」，让流程手册越写越厚、越打越散。",
      "<b>分裂</b>「流程分支」满级后每一页首次命中都会裂成两页，怪越密越强。",
      "<b>必杀</b>流程落地会展开流程蓝图；怪密时手动按 E。",
      "<b>觉醒</b>Lv.24「标准即真理」：穿透 +2、分裂概率 +25%，分裂页更痛。"
    ],
    rui: [
      "<b>优先</b>「需求镀金」「需求裂变」，用攻速和分裂淹没一切。",
      "<b>裂变</b>「需求裂变」满级后每张便签首次命中都会裂成两张子便签。",
      "<b>必杀</b>一键上线会连打五段，怪多时再开。",
      "<b>觉醒</b>Lv.24「一人产线」：攻速 +15%、并行开发 +20%，便签裂得更狠。"
    ],
    ji: [
      "<b>优先</b>「自动化产线」「咖啡因过载」，先铺炮台。",
      "<b>必杀</b>紧急会议把怪拉成一桌，接炮台火力。",
      "<b>站位</b>炮台会自动上班，你负责把怪引到射程里。",
      "<b>觉醒</b>Lv.24「无人值守」：炮台上限 +2、攻速 +25%、弹射 +1。"
    ],
    peng: [
      "<b>优先</b>「督办加急」「标记复盘」，先把督办标记铺满。",
      "<b>标记</b>被督办的怪物受到的所有伤害 +12%，队友输出也能吃到。",
      "<b>必杀</b>「大哥救我」召唤法相持续锤击怪群；法相期间彭总减伤 25%。",
      "<b>觉醒</b>Lv.24「法相真身」：法相更久、减伤更高，还会降下大哥威压。"
    ],
    bin: [
      "<b>优先</b>「对象工厂」「多态弹射」，让 new 对象在怪堆里反复横跳。",
      "<b>弹射</b>对象命中后会弹向下一个目标，怪越密越赚；弹射次数靠「多态弹射」。",
      "<b>必杀</b>「来，试一下」把怪拉到身边并减伤，结束时胸肌震击清场。",
      "<b>觉醒</b>Lv.24「胸肌完全体」：嘲讽更久、减伤更高，还会周期性释放胸肌威压。"
    ],
    tian: [
      "<b>优先</b>「推荐算法」「用户画像」，先让画像叠起来。",
      "<b>画像</b>同一目标叠满 3 层触发精准推送，怪越密炸得越值。",
      "<b>必杀</b>智能体矩阵会持续发射推荐光束，怪多时按 E 接管。",
      "<b>觉醒</b>Lv.24「老婆查岗」：每 15 秒清敌弹、击退怪物并回血。"
    ],
    jie: [
      "<b>优先</b>「需求一条龙」「准时交付」，让上线交付更频繁、更痛。",
      "<b>节奏</b>每第 3 次普攻会变成「上线交付」，穿透并爆炸。",
      "<b>必杀</b>「杰哥不要」把怪推远、清弹并减伤，被围住时按 E。",
      "<b>觉醒</b>Lv.24「三宝加持」：家庭护盾更强，三宝是加成。"
    ],
    lai: [
      "<b>优先</b>「辣条加量」「上火」，让辣条又密又烫。",
      "<b>加班</b>每 25 秒叠 1 层加班，攻速和伤害越来越高，别急着清太快。",
      "<b>必杀</b>「通宵割接」攻速暴涨、身边持续灼烧，适合怪多时开。",
      "<b>觉醒</b>Lv.24「肝帝」：加班最多 15 层，每层还额外减伤。"
    ]
  };

  const CHAR_GOSSIP = {
    yi: [
      ["他说的流程，真的不是让你签字。", "—— 某业务部门"],
      ["标准、指导书、机制，一套一套的。", "—— 行政前台"],
      ["实权没有，方法论管够。", "—— 匿名副职"]
    ],
    rui: [
      ["最近在健身，奶茶只点无糖。", "—— 运维"],
      ["眼镜说是防蓝光的，不是度数。", "—— 隔壁组 PM"],
      ["一个人把产线干了，还顺便练了腿。", "—— 测试"]
    ],
    ji: [
      ["大背头一梳，会就开完了。", "—— 全体同事"],
      ["不戴眼镜，但什么都看得清。", "—— 行政"],
      ["中年发福，是会议养的。", "—— 领导（画饼中）"]
    ],
    peng: [
      ["以前在易公子手下，现在在“大哥”手下。", "—— 前同事"],
      ["每周五准时催 SKILL，比打卡机还准。", "—— 业务部门"],
      ["瘦过，真的瘦过。", "—— 老照片"]
    ],
    bin: [
      ["刚结婚，蜜月回来第一件事是练胸。", "—— 新婚妻子"],
      ["逢人就说“来，试一下”，试过的都沉默了。", "—— 后端组"],
      ["Java 写得怎么样不知道，胸确实练出来了。", "—— 健身房教练"]
    ],
    tian: [
      ["自称阅女无数，相册一打开全是 AI 生成的。", "—— 大数据组"],
      ["老婆一打电话，他能在三秒内清空浏览记录。", "—— 同桌"],
      ["模型训练得一般，求生欲训练得不错。", "—— 领导"]
    ],
    jie: [
      ["需求、代码、测试、上线，一个人全包。", "—— 前同事"],
      ["最近家里三宝报到，恭喜杰哥。", "—— 全体同事"],
      ["被围住时会喊“杰哥不要”，然后真的把怪推开了。", "—— 智能体组"]
    ],
    lai: [
      ["辣条厂的辣条，实施部的肝。", "—— 辣条厂前同事"],
      ["凌晨三点还在割接，第二天九点准时到岗。", "—— 交付中心"],
      ["他不是在加班，就是在去加班的路上。", "—— 项目经理"]
    ]
  };

  /* ============================================================
     初始化
     ============================================================ */

  function init() {
    if (UI.initDone) return;
    UI.initDone = true;
    buildRoster();
    buildCoopChars();
    bindButtons();
    bindMobileControls();
    bindGameEvents();
    bindNetEvents();
    const touch =
      window.matchMedia("(pointer: coarse)").matches ||
      (navigator.maxTouchPoints || 0) > 0 ||
      "ontouchstart" in window ||
      new URLSearchParams(location.search).has("touch");
    if (touch) {
      document.body.classList.add("touch-device");
      $("mobileControls").setAttribute("aria-hidden", "false");
      document.addEventListener("moyu:runstart", () => {
        const tip = window.innerHeight > window.innerWidth
          ? "按住屏幕任意位置拖动移动；横屏视野更宽"
          : "按住屏幕任意位置拖动移动，松手停下";
        setTimeout(() => toast(tip, "warn"), 900);
      }, { once: true });
    }
    syncProfile();
    refreshContinue();
    paintTitleSound();
    // first interaction wakes audio
    const wake = () => {
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.ensure();
      document.removeEventListener("pointerdown", wake);
      document.removeEventListener("keydown", wake);
    };
    document.addEventListener("pointerdown", wake, { once: false });
    document.addEventListener("keydown", wake, { once: false });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("menu");
  }

  function syncProfile() {
    const p = game().getProfile();
    if (!p) return;
    if (p.nickname) {
      $("nickname").value = p.nickname;
      UI.lastNickname = p.nickname;
    }
    UI.selectedChar = p.charId && D.CHARS[p.charId] ? p.charId : "yi";
    updateStarCount();
    setSelected(UI.selectedChar, false);
  }

  function updateStarCount() {
    const p = game().getProfile();
    let total = 0;
    if (p && p.stars) {
      for (const k in p.stars) total += Number(p.stars[k]) || 0;
    }
    $("starCount").textContent = "★ " + total + " / " + D.FLOORS.length * 3 + (p && p.allClear ? " · 已通关" : "");
  }

  function refreshContinue() {
    const has = game().hasRunSave();
    const btn = $("btnContinue");
    if (btn) btn.classList.toggle("is-hidden", !has);
  }

  function paintTitleSound() {
    const p = game().getProfile();
    const on = p ? p.sound : true;
    $("titleSound").textContent = on ? "♪ SOUND ON" : "× SOUND OFF";
  }

  /* ============================================================
     联机大厅
     ============================================================ */

  const coopState = {
    charId: "yi",
    starting: false,
    invite: null,
    sentInvite: null
  };

  function buildCoopChars() {
    const box = $("coopChars");
    if (!box) return;
    box.innerHTML = "";
    Object.values(D.CHARS).forEach((ch) => {
      const btn = document.createElement("button");
      btn.className = "coop-char";
      btn.dataset.char = ch.id;
      btn.style.setProperty("--char", ch.color);
      btn.innerHTML =
        '<canvas width="124" height="148"></canvas>' +
        '<div class="coop-char-info"><b>' + ch.name + "</b><span>" + ch.role + "</span><span>" + ch.tagline + "</span></div>";
      btn.addEventListener("click", () => {
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("select");
        coopState.charId = ch.id;
        box.querySelectorAll(".coop-char").forEach((el) => el.classList.toggle("selected", el.dataset.char === ch.id));
        const nick = $("coopNick");
        const isDefault = !nick.value.trim() || Object.values(D.CHARS).some((c) => c.name === nick.value.trim());
        if (isDefault) nick.value = ch.name;
      });
      box.appendChild(btn);
      A.paintPortrait(btn.querySelector("canvas"), ch.id, "normal");
    });
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showCoopSetup() {
    $("coopSetup").classList.remove("is-hidden");
    $("coopLobby").classList.add("is-hidden");
    hideCoopInvite();
  }

  function showCoopLobby() {
    $("coopSetup").classList.add("is-hidden");
    $("coopLobby").classList.remove("is-hidden");
  }

  function openCoop() {
    hide($("overlayHelp"));
    show($("overlayCoop"));
    UI.pendingCoopEvents = [];
    UI.pendingSnap = null;
    coopState.starting = false;
    coopState.invite = null;
    coopState.sentInvite = null;
    hideCoopInvite();
    const p = game().getProfile();
    $("coopNick").value = p.nickname || charOf(coopState.charId).name;
    setCoopChars(coopState.charId);

    const N = window.MOYU_NET;
    if (!N || !N.available()) {
      showCoopSetup();
      setCoopStatus("联机服务需要由服务器提供。线上部署请用站点地址进入；本地 file:// 试玩请先运行「启动联机服务.bat」。", true);
      return;
    }

    if (N.Net && N.Net.me) {
      showCoopLobby();
      renderCoopLobby(N.Net.lobby || [], N.Net.me.id);
      setCoopStatus("你已经在在线大厅里。点同事右侧的「邀请」即可一起摸鱼。", false);
      return;
    }

    showCoopSetup();
    setCoopStatus("正在连接联机服务…", false);
    N.connect()
      .then(() => {
        if (!N.Net.me) setCoopStatus("联机服务已连接。填好代号后进入在线大厅。", false);
      })
      .catch((e) => setCoopStatus(e.message || "无法连接联机服务。", true));
  }

  function setCoopChars(charId) {
    coopState.charId = charId;
    document.querySelectorAll(".coop-char").forEach((el) => {
      el.classList.toggle("selected", el.dataset.char === charId);
    });
  }

  function setCoopStatus(text, isError) {
    const el = $("coopStatus");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("error", !!isError);
  }

  function setBtnLabel(id, text, icon) {
    const b = $(id);
    const s = b && b.querySelector("span");
    const i = b && b.querySelector("i");
    if (s) s.textContent = text;
    if (i) i.textContent = icon;
  }

  function syncCoopOverlay() {
    const coop = !!(game().isCoopActive && game().isCoopActive());
    $("btnRetryLevel").classList.toggle("is-hidden", coop);
    $("btnReplayFloor").classList.toggle("is-hidden", coop);
    $("btnDeathRetry").classList.toggle("is-hidden", coop);
    $("btnVictoryAgain").classList.toggle("is-hidden", coop);
    setBtnLabel("btnQuitRun", coop ? "结束合作" : "收工回大厅", coop ? "END" : "QUIT");
    setBtnLabel("btnResultQuit", coop ? "结束合作" : "收工保存", coop ? "END" : "QUIT");
    setBtnLabel("btnDeathQuit", coop ? "结束合作" : "收工回大厅", coop ? "END" : "QUIT");
    setBtnLabel("btnVictoryHome", coop ? "结束合作" : "回到大厅", coop ? "END" : "HOME");
  }

  function showCoopBanner(title, text, isError) {
    const el = $("coopBanner");
    $("coopBannerTitle").textContent = title;
    $("coopBannerText").textContent = text || "";
    el.classList.toggle("is-error", !!isError);
    el.classList.remove("is-hidden");
  }

  function hideCoopBanner() {
    hide($("coopBanner"));
  }

  function statusLabel(status) {
    if (status === "playing") return "合作中";
    if (status === "inviting") return "等待回应";
    if (status === "invited") return "收到邀请";
    return "空闲";
  }

  function renderCoopLobby(players, youId) {
    const list = (players || []).slice();
    const me = list.find((p) => p.id === youId);
    $("coopOnlineCount").textContent = list.length;
    if (!me && window.MOYU_NET && window.MOYU_NET.Net) {
      youId = window.MOYU_NET.Net.me ? window.MOYU_NET.Net.me.id : youId;
    }
    list.sort((a, b) => {
      if (a.id === youId) return -1;
      if (b.id === youId) return 1;
      return a.name.localeCompare(b.name, "zh");
    });

    const box = $("coopList");
    box.innerHTML = "";
    const others = list.filter((p) => p.id !== youId);
    if (!others.length) {
      const empty = document.createElement("div");
      empty.className = "coop-empty";
      empty.textContent = "暂时没有其他同事在线。等他们进入大厅，或者先自己开一局单机。";
      box.appendChild(empty);
    }

    const sentTarget = coopState.sentInvite && coopState.sentInvite.target ? coopState.sentInvite.target.id : null;
    for (const p of list) {
      const isMe = p.id === youId;
      const el = document.createElement("div");
      el.className = "coop-player" + (isMe ? " me" : "") + (p.status === "playing" ? " playing" : "");
      if (coopState.invite && coopState.invite.from && coopState.invite.from.id === p.id) el.classList.add("invited");

      const avatar = document.createElement("canvas");
      avatar.width = 84;
      avatar.height = 100;
      el.appendChild(avatar);
      const info = document.createElement("div");
      info.className = "coop-player-info";
      info.innerHTML =
        "<b>" + escapeHtml(p.name) + (isMe ? " · 你" : "") + "</b>" +
        "<span>" + escapeHtml(charOf(p.charId).name) + " · " + escapeHtml(charOf(p.charId).role) + "</span>";
      el.appendChild(info);

      const side = document.createElement("div");
      side.className = "coop-player-side";
      const st = document.createElement("span");
      st.className = "coop-player-status " + p.status;
      st.textContent = isMe && p.status === "idle" ? "在线" : statusLabel(p.status);
      side.appendChild(st);

      if (!isMe) {
        const btn = document.createElement("button");
        btn.className = "coop-invite-btn";
        btn.dataset.id = p.id;
        let label = "邀请";
        let disabled = false;
        if (p.status === "playing") { label = "合作中"; disabled = true; }
        else if (p.status === "inviting") { label = "等待中"; disabled = true; }
        else if (p.status === "invited") { label = "已收到"; disabled = true; }
        else if (sentTarget === p.id || coopState.sentInvite) { label = sentTarget === p.id ? "已邀请" : "邀请"; disabled = !!coopState.sentInvite || !!coopState.invite; }
        else if (coopState.invite) { label = "先回应"; disabled = true; }
        btn.textContent = label;
        btn.disabled = disabled;
        btn.addEventListener("click", () => invitePlayer(p.id));
        side.appendChild(btn);
      }
      el.appendChild(side);
      box.appendChild(el);
      A.paintPortrait(avatar, p.charId, "normal");
    }

    if (coopState.invite) {
      setCoopStatus(coopState.invite.from.name + " 邀请你一起摸鱼，接受后直接开始。", false);
    } else if (coopState.sentInvite) {
      setCoopStatus("已邀请 " + coopState.sentInvite.target.name + "，等待对方回应…", false);
    } else if (list.length > 1) {
      setCoopStatus("在线 " + list.length + " 人。点同事右侧的「邀请」即可发起合作。", false);
    } else {
      setCoopStatus("你在在线大厅里，暂时只有你一个人。", false);
    }
  }

  function showCoopInvite(invite) {
    coopState.invite = invite;
    show($("overlayCoop"));
    showCoopLobby();
    $("coopInviteText").textContent = invite.from.name + " 想和你一起摸鱼，接受后直接开始双人副本。";
    $("coopInviteBox").classList.remove("is-hidden");
    if (window.MOYU_NET && window.MOYU_NET.Net) {
      renderCoopLobby(window.MOYU_NET.Net.lobby || [], window.MOYU_NET.Net.me ? window.MOYU_NET.Net.me.id : null);
    }
  }

  function hideCoopInvite() {
    coopState.invite = null;
    const box = $("coopInviteBox");
    if (box) box.classList.add("is-hidden");
  }

  function enterCoopLobby() {
    if (!window.MOYU_NET || !window.MOYU_NET.available()) {
      setCoopStatus("联机服务不可用。请确认服务器正在运行联机服务。", true);
      return;
    }
    const name = $("coopNick").value.trim().slice(0, 10) || charOf(coopState.charId).name;
    const p = game().getProfile();
    if (p) {
      p.nickname = name;
      p.charId = coopState.charId;
      game().saveProfile();
    }
    const btn = $("btnCoopGo");
    btn.disabled = true;
    setCoopStatus("正在进入在线大厅…", false);
    window.MOYU_NET.joinLobby(name, coopState.charId)
      .catch((e) => setCoopStatus(e.message || "进入大厅失败。", true))
      .finally(() => { btn.disabled = false; });
  }

  function invitePlayer(id) {
    if (!window.MOYU_NET) return;
    setCoopStatus("正在发出邀请…", false);
    window.MOYU_NET.invitePlayer(id);
  }

  function respondCoopInvite(accept) {
    if (!coopState.invite || !window.MOYU_NET) return;
    const invite = coopState.invite;
    hideCoopInvite();
    setCoopStatus(accept ? "已接受邀请，准备进入副本…" : "已拒绝邀请，继续在大厅里。", false);
    window.MOYU_NET.respondInvite(invite.id, accept);
  }

  function leaveCoopLobby(silent) {
    if (window.MOYU_NET) window.MOYU_NET.leaveLobby();
    coopState.invite = null;
    coopState.sentInvite = null;
    coopState.starting = false;
    hideCoopInvite();
    showCoopSetup();
    if (!silent) setCoopStatus("已离开在线大厅。", false);
  }

  function closeCoop() {
    if (window.MOYU_NET && window.MOYU_NET.Net && window.MOYU_NET.Net.me) leaveCoopLobby(true);
    hide($("overlayCoop"));
  }

  function flushCoopPending() {
    if (!game().isCoopActive || !game().isCoopActive()) return;
    if (UI.pendingSnap) {
      const s = UI.pendingSnap;
      UI.pendingSnap = null;
      game().applyCoopSnapshot(s);
    }
    const evs = UI.pendingCoopEvents.slice();
    UI.pendingCoopEvents.length = 0;
    for (const ev of evs) game().onCoopEvent(ev);
  }

  function bindNetEvents() {
    const N = window.MOYU_NET;
    if (!N) return;

    N.on("status", (d) => {
      if (d.status === "error" && d.error) setCoopStatus(d.error, true);
      else if (d.status === "online" && !N.Net.me && !$("overlayCoop").classList.contains("is-hidden")) {
        setCoopStatus("联机服务已连接。填好代号后进入在线大厅。", false);
      }
    });

    N.on("lobby", (d) => {
      if (!$("overlayCoop").classList.contains("is-hidden")) showCoopLobby();
      renderCoopLobby(d.players || [], d.youId || (N.Net.me && N.Net.me.id));
    });

    N.on("invite_received", (invite) => {
      showCoopInvite(invite);
    });

    N.on("invite_sent", (d) => {
      coopState.sentInvite = { id: d.id, target: d.target };
      if (N.Net.lobby) renderCoopLobby(N.Net.lobby, N.Net.me && N.Net.me.id);
    });

    N.on("invite_declined", (d) => {
      coopState.sentInvite = null;
      setCoopStatus((d.by ? d.by.name : "对方") + " 拒绝了邀请，可以邀请其他人。", true);
      if (N.Net.lobby) renderCoopLobby(N.Net.lobby, N.Net.me && N.Net.me.id);
    });

    N.on("invite_expired", () => {
      coopState.sentInvite = null;
      hideCoopInvite();
      setCoopStatus("邀请已过期，可以重新邀请。", true);
      if (N.Net.lobby) renderCoopLobby(N.Net.lobby, N.Net.me && N.Net.me.id);
    });

    N.on("invite_closed", () => {
      coopState.sentInvite = null;
      hideCoopInvite();
      setCoopStatus("邀请已取消或失效，可以重新邀请。", true);
      if (N.Net.lobby) renderCoopLobby(N.Net.lobby, N.Net.me && N.Net.me.id);
    });

    N.on("invite_cancelled", () => {
      coopState.sentInvite = null;
      setCoopStatus("邀请已取消。", true);
      if (N.Net.lobby) renderCoopLobby(N.Net.lobby, N.Net.me && N.Net.me.id);
    });

    N.on("start", (d) => {
      if (coopState.starting) return;
      coopState.starting = true;
      hide($("overlayCoop"));
      hideCoopBanner();
      const match = d.match;
      const me = (match.players || []).find((p) => p.role === d.role);
      if (d.role === "host" && game().startCoopHost) {
        game().startCoopHost(match, me);
      } else if (d.role === "guest" && game().startCoopGuest) {
        game().startCoopGuest(match, me);
        setTimeout(flushCoopPending, 0);
      } else {
        setCoopStatus("当前版本不支持联机模式。", true);
      }
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.ensure();
    });

    N.on("host_state", (s) => {
      if (!game().isCoopActive || !game().isCoopActive()) {
        UI.pendingSnap = s;
        return;
      }
      if (game().applyCoopSnapshot) game().applyCoopSnapshot(s);
    });

    N.on("host_event", (e) => {
      if (!game().isCoopActive || !game().isCoopActive()) {
        UI.pendingCoopEvents.push(e);
        return;
      }
      if (game().onCoopEvent) game().onCoopEvent(e);
    });

    N.on("peer_input", (input) => {
      if (game().setCoopInput) game().setCoopInput(input);
    });

    N.on("match_end", (e) => {
      coopState.starting = false;
      if (game().isCoopActive && game().isCoopActive()) game().coopDisconnect(e.msg || "合作结束");
      else {
        showCoopSetup();
        setCoopStatus(e.msg || "合作结束。", false);
      }
    });

    N.on("peer_left", (e) => {
      coopState.starting = false;
      if (game().isCoopActive && game().isCoopActive()) game().coopDisconnect(e.msg || "队友离开了合作");
      else {
        showCoopSetup();
        setCoopStatus(e.msg || "队友离开了。", true);
      }
    });

    N.on("left_lobby", () => {
      coopState.sentInvite = null;
      hideCoopInvite();
      showCoopSetup();
      setCoopStatus("已离开在线大厅。", false);
    });

    N.on("disconnect", () => {
      if (game().isCoopActive && game().isCoopActive()) game().coopDisconnect("与联机服务的连接断开了");
      else {
        showCoopSetup();
        setCoopStatus("与联机服务的连接断开了，请确认服务器仍在运行。", true);
      }
    });

    N.on("error", (e) => setCoopStatus(e.msg || "联机出错。", true));
  }

  /* ============================================================
     角色选择
     ============================================================ */

  function buildRoster() {
    const roster = $("roster");
    roster.innerHTML = "";
    roster.classList.toggle("roster-dense", Object.keys(D.CHARS).length > 5);
    Object.values(D.CHARS).forEach((ch) => {
      const card = document.createElement("button");
      card.className = "char-card";
      card.dataset.char = ch.id;
      card.style.setProperty("--char", ch.color);
      card.style.setProperty("--card-bg", mixHex(ch.color, "#141827", 0.2));
      card.innerHTML =
        '<div class="char-card-portrait"><canvas width="212" height="240"></canvas></div>' +
        '<div class="char-card-info">' +
        '<span class="char-role">' + ch.role + "</span>" +
        '<div class="char-name">' + ch.name + "<em>" + ch.en + "</em></div>" +
        '<p class="char-tagline">' + ch.tagline + "</p>" +
        '<div class="char-mini-stats"><span><i></i>生存 ' + ch.stats["生存"] + "</span><span><i></i>输出 " + ch.stats["输出"] + "</span><span><i></i>控场 " + ch.stats["控场"] + "</span></div>" +
        "</div>";
      card.addEventListener("click", () => {
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("click");
        setSelected(ch.id, true);
      });
      roster.appendChild(card);
      const cv = card.querySelector("canvas");
      A.paintPortrait(cv, ch.id, "normal");
    });
  }

  function mixHex(a, b, t) {
    const pa = hex(a), pb = hex(b);
    const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function hex(h) {
    const s = h.replace("#", "");
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }

  function setSelected(id, animate) {
    const ch = charOf(id);
    UI.selectedChar = id;
    document.querySelectorAll(".char-card[data-char]").forEach((el) => {
      el.classList.toggle("selected", el.dataset.char === id);
    });
    const file = $("operatorFile");
    file.style.setProperty("--char", ch.color);
    file.style.setProperty("--watermark", JSON.stringify({ yi: "流", rui: "全", ji: "管", peng: "总", bin: "彬", tian: "翼", jie: "杰", lai: "赖" }[id] || "摸"));
    $("fileRole").textContent = ch.role;
    $("fileName").textContent = ch.name;
    $("fileQuote").textContent = ch.quote;
    $("fileTags").innerHTML = ch.tags
      .map((t) => '<span class="file-tag">' + t + "</span>")
      .join("") + '<span class="file-tag" title="' + ch.difficultyText + '">上手难度 ' + ch.difficulty + " / 5</span>";
    $("fileBars").innerHTML = Object.keys(ch.stats)
      .map((k) => {
        const v = ch.stats[k];
        return (
          '<div class="file-stat"><b>' + k + "</b><div class=\"pips\">" +
          Array.from({ length: 5 }, (_, i) => '<span class="pip ' + (i < v ? "on" : "") + '"></span>').join("") +
          "</div></div>"
        );
      })
      .join("");
    $("fileBio").textContent = ch.bio;
    $("fileWeapon").textContent = ch.weapon.name;
    $("fileWeaponDesc").textContent = ch.weapon.desc;
    $("fileUlt").textContent = ch.ultimate.name;
    $("fileUltDesc").textContent = ch.ultimate.desc;
    $("filePassive").textContent = ch.passive.name;
    $("filePassiveDesc").textContent = ch.passive.desc;
    const aw = ch.awakening || {};
    $("fileAwakeName").textContent = aw.name || "";
    $("fileAwakeDesc").textContent = aw.desc || "";
    $("fileAwakeCard").style.display = aw.name ? "" : "none";
    $("fileUnique").innerHTML = "<b>岗位特性</b> · " + ch.unique;
    $("fileTips").innerHTML = (CHAR_TIPS[id] || []).map((t) => '<span class="file-tip">' + t + "</span>").join("");
    $("fileGossip").innerHTML = (CHAR_GOSSIP[id] || [])
      .map((g) => '<div class="gossip">' + g[0] + "<span>" + g[1] + "</span></div>")
      .join("");
    A.paintPortrait($("filePortrait"), id, "normal");

    const nick = $("nickname");
    const trimmed = nick.value.trim();
    const isDefaultName = !trimmed || Object.values(D.CHARS).some((c) => c.name === trimmed);
    if (isDefaultName) {
      nick.value = ch.name;
    }
    UI.lastNickname = nick.value;
    const p = game().getProfile();
    if (p) {
      p.charId = id;
      game().saveProfile();
    }
    if (animate && window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("select");
  }

  /* ============================================================
     按钮 / 静态交互
     ============================================================ */

  function bindMobileControls() {
    const joy = $("joystick");
    const thumb = $("joystickThumb");
    const canvas = $("gameCanvas");
    if (!joy || !thumb || !canvas) return;
    let active = false;
    let pointerId = null;
    const size = 124;

    const showAt = (clientX, clientY) => {
      const margin = 10;
      const cx = clamp(clientX, size / 2 + margin, window.innerWidth - size / 2 - margin);
      const cy = clamp(clientY, size / 2 + margin, window.innerHeight - size / 2 - margin);
      joy.style.left = cx - size / 2 + "px";
      joy.style.top = cy - size / 2 + "px";
      joy.classList.add("is-active");
    };

    const setStick = (clientX, clientY) => {
      const r = joy.getBoundingClientRect();
      const max = r.width * 0.36;
      let dx = clientX - (r.left + r.width / 2);
      let dy = clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      thumb.style.transform = "translate(" + dx + "px," + dy + "px)";
      const nx = max > 0 ? dx / max : 0;
      const ny = max > 0 ? dy / max : 0;
      if (game().mobileMove) game().mobileMove(nx, ny);
    };

    const resetStick = () => {
      active = false;
      pointerId = null;
      joy.classList.remove("is-active");
      thumb.style.transform = "translate(0,0)";
      if (game().mobileMove) game().mobileMove(0, 0);
    };

    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      if (!document.body.classList.contains("touch-device") || active) return;
      if (game().getState() !== "playing" && game().getState() !== "coopguest") return;
      active = true;
      pointerId = e.pointerId;
      showAt(e.clientX, e.clientY);
      setStick(e.clientX, e.clientY);
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(pointerId); } catch (err) {}
      }
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!active || e.pointerId !== pointerId) return;
      setStick(e.clientX, e.clientY);
      e.preventDefault();
    });
    for (const evt of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(evt, (e) => {
        if (!active || e.pointerId !== pointerId) return;
        resetStick();
      });
    }
    window.addEventListener("blur", resetStick);
    window.addEventListener("orientationchange", resetStick);

    const action = (name) => (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (game().mobileAction) game().mobileAction(name);
    };
    $("btnMobileDash").addEventListener("pointerdown", action("dash"));
    $("btnMobileUlt").addEventListener("pointerdown", action("ult"));
  }

  function bindButtons() {
    $("btnStart").addEventListener("click", () => {
      clickSfx();
      game().openSelect();
    });
    $("btnDaily").addEventListener("click", () => {
      clickSfx();
      if (window.MOYU_AUDIO) {
        window.MOYU_AUDIO.ensure();
        window.MOYU_AUDIO.music("battle");
      }
      hideOverlays();
      game().startDaily();
    });
    $("btnAchv").addEventListener("click", () => {
      clickSfx();
      renderAchv();
      show($("overlayAchv"));
    });
    $("btnPauseAchv").addEventListener("click", () => {
      clickSfx();
      renderAchv();
      show($("overlayAchv"));
    });
    $("btnAchvClose").addEventListener("click", () => {
      clickSfx();
      hide($("overlayAchv"));
    });
    $("btnCoop").addEventListener("click", () => {
      clickSfx();
      openCoop();
    });
    $("btnCoopClose").addEventListener("click", () => {
      clickSfx();
      closeCoop();
    });
    $("btnCoopGo").addEventListener("click", () => {
      clickSfx();
      enterCoopLobby();
    });
    $("btnCoopAccept").addEventListener("click", () => {
      clickSfx();
      respondCoopInvite(true);
    });
    $("btnCoopDecline").addEventListener("click", () => {
      clickSfx();
      respondCoopInvite(false);
    });
    $("btnCoopLeave").addEventListener("click", () => {
      clickSfx();
      leaveCoopLobby(false);
    });    $("btnContinue").addEventListener("click", () => {
      clickSfx();
      const ok = game().continueRun();
      if (!ok) {
        toast("没有找到存档，重新开一局吧。", "warn");
      }
    });
    $("btnTitleHelp").addEventListener("click", () => {
      clickSfx();
      show($("overlayHelp"));
    });
    $("btnBackTitle").addEventListener("click", () => {
      clickSfx();
      game().showTitle();
    });
    $("btnDeploy").addEventListener("click", () => {
      clickSfx();
      const nick = $("nickname").value.trim().slice(0, 10) || charOf(UI.selectedChar).name;
      const p = game().getProfile();
      if (p) {
        p.nickname = nick;
        p.charId = UI.selectedChar;
        game().saveProfile();
      }
      if (window.MOYU_AUDIO) {
        window.MOYU_AUDIO.ensure();
        window.MOYU_AUDIO.music("battle");
      }
      hideOverlays();
      game().newRun(UI.selectedChar, nick);
    });
    $("btnDice").addEventListener("click", () => {
      clickSfx();
      const pool = D.NICKNAMES[UI.selectedChar] || [];
      let n = Math.random() < 0.5 ? pool[(Math.random() * pool.length) | 0] : D.RANDOM_NICKS[(Math.random() * D.RANDOM_NICKS.length) | 0];
      if (!n) n = "摸鱼勇者";
      $("nickname").value = n;
      UI.lastNickname = n;
      $("nickname").focus();
      $("nickname").select();
    });
    $("nickname").addEventListener("input", (e) => {
      UI.lastNickname = e.target.value;
      const p = game().getProfile();
      if (p) {
        p.nickname = e.target.value.slice(0, 10);
        game().saveProfile();
      }
    });
    $("nickname").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        $("btnDeploy").click();
      }
    });

    $("btnIntroSkip").addEventListener("click", () => {
      clickSfx();
      clearIntroTimer();
      game().beginPlay();
    });

    $("btnResume").addEventListener("click", () => {
      clickSfx();
      game().resume();
    });
    $("btnResumeX").addEventListener("click", () => {
      clickSfx();
      game().resume();
    });
    $("btnPause").addEventListener("click", () => {
      clickSfx();
      if (game().getState() === "coopguest") {
        toast("合作模式由队长暂停；按 ESC 可以离开合作", "warn");
        return;
      }
      game().pause();
    });
    $("btnSpeed").addEventListener("click", () => {
      clickSfx();
      game().toggleSpeed();
    });
    $("btnSound").addEventListener("click", () => {
      clickSfx(true);
      game().toggleSound();
    });
    $("titleSound").addEventListener("click", () => {
      clickSfx(true);
      game().toggleSound();
      paintTitleSound();
    });
    $("titleFullscreen").addEventListener("click", () => {
      clickSfx();
      game().toggleFullscreen();
    });
    $("btnPauseHelp").addEventListener("click", () => {
      clickSfx();
      show($("overlayHelp"));
    });
    $("btnHelpClose").addEventListener("click", () => {
      clickSfx();
      hide($("overlayHelp"));
    });
    $("btnRetryLevel").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) return;
      askConfirm("重开本层？", "会回到本层起点，当前楼层的进度、等级和技能都会回滚。", () => {
        hideOverlays();
        hide(hud);
        game().replayFloor();
      });
    });
    $("btnQuitRun").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) {
        askConfirm("结束合作？", "队友会一起回到大厅，本次合作进度不保存。", () => {
          game().quitToTitle(false);
        });
        return;
      }
      askConfirm("收工回大厅？", "当前进度会保存在本层起点，下次可以继续摸。", () => {
        game().quitToTitle(true);
      });
    });
    $("btnNextFloor").addEventListener("click", () => {
      clickSfx();
      hide($("overlayResult"));
      game().nextFloor();
    });
    $("btnReplayFloor").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) return;
      hide($("overlayResult"));
      game().replayFloor();
    });
    $("btnResultQuit").addEventListener("click", () => {
      clickSfx();
      game().quitToTitle(!(game().isCoopActive && game().isCoopActive()));
    });
    $("btnDeathRetry").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) return;
      hide($("overlayDeath"));
      game().deathRetry();
    });
    $("btnDeathQuit").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) game().quitToTitle(false);
      else game().abandonRun();
    });
    $("btnVictoryAgain").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) return;
      hideOverlays();
      game().openSelect();
    });
    $("btnVictoryHome").addEventListener("click", () => {
      clickSfx();
      if (game().isCoopActive && game().isCoopActive()) game().quitToTitle(false);
      else game().showTitle();
    });
    $("btnConfirmNo").addEventListener("click", () => {
      clickSfx();
      hide($("overlayConfirm"));
      UI.confirmCb = null;
    });
    $("btnConfirmYes").addEventListener("click", () => {
      clickSfx();
      const cb = UI.confirmCb;
      UI.confirmCb = null;
      hide($("overlayConfirm"));
      if (cb) cb();
    });

    document.querySelectorAll(".setting-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        clickSfx();
        const key = btn.dataset.setting;
        if (key === "sound") game().toggleSound();
        else if (key === "shake") game().toggleShake();
        else if (key === "autoUlt") game().toggleAutoUlt();
        else if (key === "speed") game().toggleSpeed();
        syncSettings();
      });
    });

    // allow clicking background of levelup? no intentional.
  }

  function askConfirm(title, text, cb) {
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = text;
    UI.confirmCb = cb;
    show($("overlayConfirm"));
  }

  function clickSfx(silent) {
    if (!silent && window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("click");
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.ensure();
  }

  /* ============================================================
     游戏事件
     ============================================================ */

  function bindGameEvents() {
    document.addEventListener("moyu:title", (e) => {
      hideScreens();
      show(screenTitle);
      hide(hud);
      hideOverlays();
      hideCoopBanner();
      refreshContinue();
      updateStarCount();
      paintTitleSound();
      refreshTitleButtons();
    });

    document.addEventListener("moyu:select", () => {
      hideScreens();
      show(screenSelect);
      hide(hud);
      hideOverlays();
      updateStarCount();
      const p = game().getProfile();
      setSelected(UI.selectedChar || p.charId || "yi", false);
    });

    document.addEventListener("moyu:runstart", (e) => {
      hideScreens();
      show(hud);
      hideCoopBanner();
      syncCoopOverlay();
      if (e.detail && e.detail.charId) {
        paintHudAvatar(e.detail.charId);
      }
      refreshContinue();
    });

    document.addEventListener("moyu:coopevent", (e) => {
      const ev = e.detail || {};
      if (ev.type === "intro") {
        showCoopBanner(ev.code + " · " + ev.name, ev.mod || ev.subtitle || "准备进入副本…");
      } else if (ev.type === "playstart") {
        hideCoopBanner();
      } else if (ev.type === "levelup") {
        showCoopBanner("队长正在选卡", "Lv." + ev.level + " · " + (ev.choices || []).join(" / "));
      } else if (ev.type === "levelupclose") {
        hideCoopBanner();
      } else if (ev.type === "pause") {
        showCoopBanner("队长暂停中", "喝口水，等队长继续。");
      } else if (ev.type === "resume") {
        hideCoopBanner();
      } else if (ev.type === "result") {
        showCoopBanner("本层完成", "等待队长坐电梯上楼…");
      } else if (ev.type === "victory") {
        showCoopBanner("全队通关", "十层楼，一万只怪，今天可以准时下班。");
      } else if (ev.type === "death") {
        showCoopBanner("全队被优化了", "等待队长决定下一步。", true);
      } else if (ev.type === "down") {
        showCoopBanner(ev.who === "guest" ? "你倒下了" : "队友倒下了", "10 秒后自动归位，撑住。", true);
      } else if (ev.type === "revive") {
        hideCoopBanner();
      } else if (ev.type === "session_end") {
        hideCoopBanner();
      }
    });

    document.addEventListener("moyu:intro", (e) => {
      hideScreens();
      show(hud);
      hideOverlays();
      show($("overlayIntro"));
      hud.classList.remove("is-dimmed");
      fillIntro(e.detail);
      startIntroCountdown();
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("battle");
    });

    document.addEventListener("moyu:playstart", () => {
      clearIntroTimer();
      hide($("overlayIntro"));
      hud.classList.remove("is-dimmed");
      setHudVisible(true);
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("battle");
    });

    document.addEventListener("moyu:hud", (e) => {
      if (!e.detail) return;
      updateHud(e.detail);
    });

    document.addEventListener("moyu:levelup", (e) => {
      clearIntroTimer();
      hide($("overlayIntro"));
      hud.classList.add("is-dimmed");
      renderLevelUp(e.detail);
      show($("overlayLevelup"));
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("level");
    });

    document.addEventListener("moyu:levelupclose", () => {
      hide($("overlayLevelup"));
      hud.classList.remove("is-dimmed");
      UI.comboPrev = 0;
    });

    document.addEventListener("moyu:cardpicked", () => {
      // wait for the game to close the modal if no more levels are pending
    });

    document.addEventListener("moyu:pause", (e) => {
      hud.classList.add("is-dimmed");
      renderPause(e.detail);
      syncCoopOverlay();
      show($("overlayPause"));
    });

    document.addEventListener("moyu:resume", () => {
      hide($("overlayPause"));
      hide($("overlayHelp"));
      hud.classList.remove("is-dimmed");
    });

    document.addEventListener("moyu:floorclear", (e) => {
      hud.classList.add("is-dimmed");
      renderResult(e.detail);
      syncCoopOverlay();
      show($("overlayResult"));
      refreshContinue();
      updateStarCount();
    });

    document.addEventListener("moyu:death", (e) => {
      hud.classList.add("is-dimmed");
      renderDeath(e.detail);
      syncCoopOverlay();
      show($("overlayDeath"));
    });

    document.addEventListener("moyu:victory", (e) => {
      hud.classList.add("is-dimmed");
      renderVictory(e.detail);
      syncCoopOverlay();
      show($("overlayVictory"));
      refreshContinue();
      updateStarCount();
    });

    document.addEventListener("moyu:toast", (e) => {
      toast(e.detail.text, e.detail.kind);
    });

    document.addEventListener("moyu:coopleave", () => {
      askConfirm("离开合作？", "离开后本局结束，队长会收到队友离开的提示。", () => {
        game().coopDisconnect("你离开了合作");
      });
    });

    document.addEventListener("moyu:settings", () => {
      syncSettings();
      paintTitleSound();
    });

    document.addEventListener("moyu:comboend", () => {
      // number pops are handled by HUD updates
    });
  }

  function setHudVisible(v) {
    hud.classList.toggle("is-hidden", !v);
    if (v) hud.classList.remove("is-dimmed");
  }

  function paintHudAvatar(charId) {
    if (UI.hudAvatarChar === charId) return;
    UI.hudAvatarChar = charId;
    A.paintPortrait($("hudAvatar"), charId, "normal");
    const ch = charOf(charId);
    $("hudNick").textContent = ch.name;
    $("hudRole").textContent = ch.role;
    $("ultName").textContent = ch.ultimate.name;
    $("ultEmblem").textContent = ch.ultimate.icon;
    $("hudAvatar").parentElement.style.setProperty("--char", ch.color);
    hud.style.setProperty("--char", ch.color);
  }

  /* ============================================================
     开场
     ============================================================ */

  function fillIntro(d) {
    const f = d.floor;
    $("introFloor").textContent = f.code;
    $("introFloor").style.color = f.color;
    $("introName").textContent = f.name;
    $("introSub").textContent = f.intro || f.subtitle;
    $("introMod").textContent = f.mod + " · " + f.modDesc + (f.additionalLabel ? " · 今日：「" + f.additionalLabel + "」" : "");
    $("introMod").style.borderColor = f.color;
    const run = d.run;
    const btn = $("btnIntroSkip");
    btn.querySelector("span").textContent = run && run.level > 1 ? "继续挨打" : "开始挨打";
    $("introCount").textContent = "3";
  }

  function startIntroCountdown() {
    clearIntroTimer();
    let n = 3;
    $("introCount").textContent = "3";
    UI.introTimer = setInterval(() => {
      n--;
      if (n <= 0) {
        $("introCount").textContent = "开摸!";
        $("introCount").style.fontSize = "34px";
        clearInterval(UI.introTimer);
        UI.introTimer = null;
        return;
      }
      $("introCount").textContent = n;
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("tick");
    }, 850);
  }

  function clearIntroTimer() {
    if (UI.introTimer) {
      clearInterval(UI.introTimer);
      UI.introTimer = null;
    }
    $("introCount").style.fontSize = "";
  }

  /* ============================================================
     HUD
     ============================================================ */

  function updateHud(d) {
    if (!d) return;
    const p = game().getProfile();
    if (UI.hudAvatarChar !== (game().G.run && game().G.run.charId)) {
      paintHudAvatar(game().G.run.charId);
    }
    $("hudNick").textContent = d.nickname;
    $("hudRole").textContent = d.role;
    $("hudLevel").textContent = "LV." + d.level;
    $("hudAwake").classList.toggle("is-hidden", !d.awake);
    $("hudAwake").title = d.awake ? "觉醒 · " + (d.awakeName || "") : "";
    const overtime = d.overtime || 0;
    $("hudOvertime").classList.toggle("is-hidden", overtime <= 0);
    $("hudOvertime").textContent = "加班 x" + overtime;
    $("hudOvertime").title = "越晚越肝：攻速 +" + (overtime * 5) + "%，伤害 +" + (overtime * 3) + "%";
    const hpPct = clamp(d.hp / Math.max(1, d.maxHp), 0, 1) * 100;
    $("hpFill").style.width = hpPct + "%";
    $("hpText").textContent = d.shield > 0
      ? `${d.hp} / ${d.maxHp}  +${d.shield}盾`
      : `${d.hp} / ${d.maxHp}`;
    if (d.maxed) {
      $("xpFill").style.width = "100%";
      $("xpText").textContent = "MAX · 摸鱼大成";
    } else {
      $("xpFill").style.width = clamp(d.xp / Math.max(1, d.xpNeed), 0, 1) * 100 + "%";
      $("xpText").textContent = d.xp + " / " + d.xpNeed;
    }
    $("floorCode").textContent = d.floorCode;
    $("floorName").textContent = d.floorName;
    $("floorMod").textContent = d.floorMod;
    $("hudTimer").textContent = d.time;
    $("killText").textContent = d.kills + " / " + d.target;
    $("killFill").style.width = clamp(d.kills / d.target, 0, 1) * 100 + "%";
    $("runKills").textContent = "累计 " + d.totalKills;
    $("comboMini").textContent = "连击 " + d.combo;
    $("floorProgressFill").style.width = clamp(d.kills / d.target, 0, 1) * 100 + "%";
    $("ultFill").style.width = d.ultActive ? "100%" : d.ultCharge + "%";
    $("ultReady").textContent = d.ultActive ? "释放中" : d.ultReady ? "READY · E" : "充能 " + d.ultCharge + "%";
    $("ultCard").classList.toggle("is-ready", !!d.ultReady);
    $("dashFill").style.width = (d.dashMax > 0 ? clamp(1 - d.dashCd / d.dashMax, 0, 1) * 100 : 100) + "%";
    $("btnMobileUlt").classList.toggle("ready", !!d.ultReady);
    $("btnMobileDash").classList.toggle("ready", d.dashCd <= 0.05);
    $("btnSpeed").textContent = d.speed + "×";
    $("btnSound").textContent = d.sound ? "♪" : "×";
    $("btnSound").style.color = d.sound ? "" : "#ff6b78";

    // build strip
    const sig = d.build.map((b) => b.id + b.level).join("|");
    if (sig !== UI.buildSig) {
      UI.buildSig = sig;
      renderBuildStrip(d.build);
    }

    // boss bar
    if (d.boss) {
      show($("bossBar"));
      $("bossName").textContent = d.boss.name;
      $("bossFill").style.width = clamp(d.boss.hp / d.boss.maxHp, 0, 1) * 100 + "%";
    } else {
      hide($("bossBar"));
    }

    // co-op ally status
    if (d.ally) {
      show($("allyHud"));
      $("allyName").textContent = d.ally.nickname;
      $("allyRole").textContent = d.ally.charName + " · " + d.ally.role;
      $("allyHpFill").style.width = clamp(d.ally.hp / Math.max(1, d.ally.maxHp), 0, 1) * 100 + "%";
      $("allyHpText").textContent = d.ally.downed ? "倒下 · " + d.ally.downTimer + "s 后归位" : d.ally.hp + " / " + d.ally.maxHp;
      $("allyHud").classList.toggle("downed", !!d.ally.downed);
      if (UI.allyAvatarChar !== d.ally.charId) {
        UI.allyAvatarChar = d.ally.charId;
        A.paintPortrait($("allyAvatar"), d.ally.charId, "normal");
      }
    } else {
      hide($("allyHud"));
    }

    if (d.coop && d.downed) {
      showCoopBanner("你倒下了", "队友还站着，10 秒后自动归位。", true);
      UI.selfDown = true;
    } else if (UI.selfDown) {
      UI.selfDown = false;
      hideCoopBanner();
    }

    // combo pop
    if (d.combo > UI.comboPrev && d.combo >= 5) {
      showCombo(d.combo);
    }
    if (d.combo < UI.comboPrev) UI.comboPrev = d.combo;
    else UI.comboPrev = d.combo;

    // low hp pulse
    hud.classList.toggle("low-hp", d.hp / Math.max(1, d.maxHp) < 0.3);
    UI.lastHud = d;
  }

  function renderBuildStrip(build) {
    const strip = $("buildStrip");
    strip.innerHTML = "";
    if (!build || !build.length) return;
    const shown = build.slice(0, 14);
    shown.forEach((b) => {
      const el = document.createElement("div");
      el.className = "build-chip " + (b.rarity || "common");
      el.title = b.name + " Lv." + b.level + " / " + b.max;
      el.innerHTML = b.icon + '<span class="chip-lv">' + b.level + "</span>";
      strip.appendChild(el);
    });
    if (build.length > 14) {
      const more = document.createElement("div");
      more.className = "build-chip";
      more.textContent = "+" + (build.length - 14);
      more.title = "更多技能请在暂停界面查看";
      strip.appendChild(more);
    }
  }

  function showCombo(n) {
    const el = $("comboPop");
    $("comboNum").textContent = n;
    el.classList.add("show");
    clearTimeout(UI.comboTimer);
    UI.comboTimer = setTimeout(() => el.classList.remove("show"), 900);
  }

  /* ============================================================
     升级三选一
     ============================================================ */

  function archBadge(arch) {
    const def = arch && D.ARCHETYPES ? D.ARCHETYPES[arch] : null;
    if (!def) return "";
    return '<span class="arch-badge" style="--arch:' + def.color + '">' + def.short + "</span>";
  }

  function archLabel(arch) {
    const def = arch && D.ARCHETYPES ? D.ARCHETYPES[arch] : null;
    return def ? def.label : "";
  }

  function renderLevelUp(d) {
    $("lvupFrom").textContent = Math.max(1, d.level - 1);
    $("lvupTo").textContent = d.level;
    UI.currentCardLevel = d.level;
    if (d.awakening) {
      $("lvupAwakeName").textContent = d.awakening.name || "";
      $("lvupAwakeDesc").textContent = d.awakening.desc || "";
      $("lvupAwake").classList.remove("is-hidden");
    } else {
      $("lvupAwake").classList.add("is-hidden");
    }
    const grid = $("choiceGrid");
    grid.innerHTML = "";
    d.choices.forEach((c, i) => {
      const btn = document.createElement("button");
      btn.className = "choice-card" + (c.isEvolution ? " is-evolution" : "") + (c.cursed ? " is-cursed" : "");
      btn.style.setProperty("--rarity", c.rarityColor);
      btn.style.setProperty("--i", i);
      const pips = Array.from({ length: c.max }, (_, j) => '<span class="pip ' + (j < c.level ? "on" : "") + '"></span>').join("");
      const cardTag = c.isEvolution
        ? '<span class="card-flag evolve">EVOLVE</span>'
        : c.cursed
          ? '<span class="card-flag cursed">加班</span>'
          : "";
      const archTitle = archLabel(c.archetype);
      btn.innerHTML =
        '<div class="card-topline"><span class="rarity-tag">' + c.rarityLabel + '</span><span class="card-owner">' + c.ownerLabel + "</span></div>" + cardTag +
        '<div class="card-icon-wrap"><div class="card-icon">' + c.icon + '</div><div class="card-type"><span>' + c.typeLabel + '</span><b>' + (c.owner === "all" ? "全岗位可用" : "岗位专属") + "</b></div></div>" +
        '<h3 class="card-name">' + c.name + (archBadge(c.archetype) ? '<span class="arch-name" title="' + archTitle + '">' + archBadge(c.archetype) + archTitle + "</span>" : "") + "</h3>" +
        '<p class="card-flavor">' + (c.flavor || "") + "</p>" +
        '<p class="card-effect">' + c.desc + "</p>" +
        '<div class="card-level"><div class="pips">' + pips + '</div><span>Lv.' + (c.level - 1) + " → " + c.level + "</span></div>" +
        '<div class="card-key"><kbd>' + (i + 1) + "</kbd></div>";
      btn.addEventListener("click", () => pickCard(i, btn));
      btn.addEventListener("mouseenter", () => {
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("hover");
      });
      grid.appendChild(btn);
    });
    $("lvupRerollWrap").innerHTML = "";
  }

  function pickCard(i, btn) {
    if (game().getState() !== "levelup") return;
    document.querySelectorAll(".choice-card").forEach((el) => {
      el.disabled = true;
      el.classList.remove("picked");
    });
    if (btn) btn.classList.add("picked");
    clickSfx();
    game().chooseCard(i);
  }

  /* ============================================================
     暂停
     ============================================================ */

  function renderPause(d) {
    const s = d.settings || {};
    syncSettings();
    $("pauseStats").innerHTML = [
      ["楼层", d.floor ? d.floor.code : "--"],
      ["本层击杀", d.kills + " / " + D.TARGET_KILLS],
      ["等级", d.level + " / " + D.MAX_LEVEL],
      ["用时", fmt(d.time)],
      ["累计击杀", d.totalKills]
    ].map(([k, v]) => '<div class="pause-stat"><span>' + k + "</span><b>" + v + "</b></div>").join("");
    const list = $("pauseBuildList");
    list.innerHTML = "";
    if (!d.build || !d.build.length) {
      list.innerHTML = '<span class="build-empty">还没有技能，升级后就能抽了。</span>';
    } else {
      d.build.forEach((b) => {
        const el = document.createElement("div");
        el.className = "build-item" + (b.isEvolution ? " is-evolution" : "") + (b.cursed ? " is-cursed" : "");
        el.innerHTML = "<i>" + b.icon + "</i><span>" + b.name + archBadge(b.archetype) + "</span><b>Lv." + b.level + "</b>";
        list.appendChild(el);
      });
    }
    $("pauseBuildCount").textContent = (d.build ? d.build.reduce((sum, b) => sum + b.level, 0) : 0) + " 级";
    renderArchetypeStats(d.build || []);
    const run = game().getRunSummary();
    if (run) {
      $("pauseTitle").textContent = run.nickname + " 正在摸鱼";
    }
    const quotes = [
      "“我去倒杯水，你们先打着。”",
      "“这个会我就不参加了，帮我记一下。”",
      "“进度我看了，问题不大。”",
      "“先暂停一下，我回个消息。”"
    ];
    $("pauseQuote").textContent = quotes[(Math.random() * quotes.length) | 0];
    syncSettings();
  }

  function syncSettings() {
    const s = game().G.settings;
    document.querySelectorAll(".setting-toggle").forEach((el) => {
      const k = el.dataset.setting;
      let on = true;
      let label = "ON";
      if (k === "speed") {
        label = s.speed + "×";
        on = s.speed === 2;
      } else {
        on = !!s[k];
        label = on ? "ON" : "OFF";
      }
      el.classList.toggle("off", !on);
      el.querySelector("b").textContent = label;
    });
    $("btnSpeed").textContent = s.speed + "×";
    $("btnSound").textContent = s.sound ? "♪" : "×";
    $("btnSound").style.color = s.sound ? "" : "#ff6b78";
  }

  /* ============================================================
     结算 / 死亡 / 通关
     ============================================================ */

  /* 暂停页：流派统计与已激活套装 */
  function renderArchetypeStats(build) {
    const box = $("pauseArchetypes");
    if (!box) return;
    const counts = {};
    for (const b of build) {
      if (!b.archetype || !D.ARCHETYPES[b.archetype]) continue;
      counts[b.archetype] = (counts[b.archetype] || 0) + 1;
    }
    let html = "";
    for (const key in D.ARCHETYPES) {
      const def = D.ARCHETYPES[key];
      const n = counts[key] || 0;
      const tier = n >= 5 ? " · 五件套已激活" : n >= 3 ? " · 三件套已激活" : "";
      html += '<span class="arch-chip" style="--arch:' + def.color + '"' + (n >= 3 ? ' data-on="1"' : "") + ">" + def.short + " ×" + n + tier + "</span>";
    }
    box.innerHTML = html;
  }

  function gradeColor(g) {
    return g === "S" ? "#ffd166" : g === "A" ? "#6fc7ff" : g === "B" ? "#f8efd8" : "#8b93a7";
  }

  function renderBadges(elId, d) {
    const el = $(elId);
    if (!el) return;
    const badges = [];
    if (d.overtime) badges.push('<span class="run-badge overtime">加班模式</span>');
    if (d.dailyDate) badges.push('<span class="run-badge daily">每日摸鱼 · ' + d.dailyDate + "</span>");
    const cursedCards = (d.cards ? Object.keys(d.cards) : []).filter((id) => id && id.indexOf("h_") === 0);
    if (cursedCards.length) badges.push('<span class="run-badge cursed">加班卡 ×' + cursedCards.length + "</span>");
    el.innerHTML = badges.join("");
  }

  function renderResult(d) {
    A.paintPortrait($("resultPortrait"), d.charId, "happy");
    $("resultFloorTag").textContent = d.floorCode + " · " + d.floorName;
    $("resultTitle").textContent = ["这层，清干净了。", "需求，已归档。", "暂时，没有 Bug 了。"][d.floor % 3];
    $("resultLine").textContent = d.line || "";
    $("resultStars").textContent = "★".repeat(d.stars) + "☆".repeat(3 - d.stars);
    const gradeEl = $("resultGrade");
    if (gradeEl) {
      gradeEl.textContent = d.grade || "C";
      gradeEl.style.color = gradeColor(d.grade);
    }
    renderBadges("resultBadges", d);
    $("resultGrid").innerHTML = [
      ["用时", fmt(d.time)],
      ["本层击杀", d.kills],
      ["等级", d.level + " / " + D.MAX_LEVEL],
      ["最高连击", d.maxCombo],
      ["造成伤害", fmtNum(d.damageDealt)],
      ["承受伤害", fmtNum(d.damageTaken)],
      ["累计击杀", d.totalKills],
      ["剩余复活", d.revives]
    ].map(([k, v]) => '<div class="result-stat"><span>' + k + "</span><b>" + v + "</b></div>").join("");
    if (d.unlockedNext) {
      $("resultUnlock").textContent = "已解锁 " + D.FLOORS[d.floor].code + " · " + d.nextFloorName;
      $("resultUnlock").classList.remove("is-hidden");
      $("btnNextFloor").classList.remove("is-hidden");
    } else {
      $("resultUnlock").classList.add("is-hidden");
      $("btnNextFloor").classList.add("is-hidden");
    }
  }

  function renderDeath(d) {
    $("deathStats").innerHTML = [
      ["倒在", d.floorCode],
      ["本层击杀", d.kills + " / " + D.TARGET_KILLS],
      ["等级", d.level],
      ["用时", fmt(d.time)]
    ].map(([k, v]) => '<div class="death-stat"><span>' + k + "</span><b>" + v + "</b></div>").join("");
    $("deathQuote").textContent = D.DEATH_QUOTES[(Math.random() * D.DEATH_QUOTES.length) | 0];
  }

  function renderVictory(d) {
    A.paintPortrait($("victoryPortrait"), d.charId, "happy");
    $("victoryLine").innerHTML = d.line || "";
    renderBadges("victoryBadges", d);
    $("victoryStats").innerHTML = [
      ["总击杀", d.totalKills],
      ["总用时", fmt(d.totalTime)],
      ["最终等级", d.level],
      ["摸鱼执照", (function () {
        const p = game().getProfile();
        let n = 0;
        for (const k in p.stars) n += p.stars[k] || 0;
        return "★ " + n + " / " + D.FLOORS.length * 3;
      })()]
    ].map(([k, v]) => '<div class="victory-stat"><span>' + k + "</span><b>" + v + "</b></div>").join("");
  }

  /* ============================================================
     提示
     ============================================================ */

  function toast(text, kind) {
    const stack = $("toastStack");
    if (!stack || !text) return;
    const el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = text;
    stack.appendChild(el);
    while (stack.children.length > 5) stack.removeChild(stack.firstChild);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2850);
  }

  /* 摸鱼履历弹层 */
  function renderAchv() {
    const list = game().getAchvList ? game().getAchvList() : null;
    if (!list) return;
    $("achvSub").textContent = "已解锁 " + list.count + " / " + list.total + (list.count >= list.total ? " · 摸鱼资历天花板" : " · 继续摸鱼吧");
    const grid = $("achvGrid");
    grid.innerHTML = "";
    list.items.forEach((a) => {
      const el = document.createElement("div");
      el.className = "achv-item" + (a.unlocked ? " unlocked" : "");
      el.innerHTML = '<div class="achv-icon">' + a.icon + '</div><div class="achv-body"><b>' + a.name + "</b><span>" + a.desc + "</span></div>";
      grid.appendChild(el);
    });
  }

  function refreshTitleButtons() {
    const p = game().getProfile();
    const dailyBtn = $("btnDaily");
    const dailyState = $("dailyState");
    if (dailyBtn) {
      const rec = game().dailyBest ? game().dailyBest() : null;
      if (dailyState) dailyState.textContent = rec ? "今日 " + fmt(rec.bestTime) : "今日未打卡";
    }
    const achvTag = $("achvCountTag");
    if (achvTag) {
      const list = game().getAchvList ? game().getAchvList() : null;
      achvTag.textContent = list ? list.count + "/" + list.total : "";
    }
  }

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  function fmtNum(n) {
    if (n >= 10000) return (n / 10000).toFixed(1) + "万";
    return Math.round(n || 0).toLocaleString();
  }
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  UI.init = init;
  window.MOYU_UI = UI;
})();
