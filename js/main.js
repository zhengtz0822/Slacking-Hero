/* ============================================================
   摸鱼勇者 · 启动
   ============================================================ */

(function () {
  "use strict";

  function boot() {
    if (!window.MOYU_GAME || !window.MOYU_UI) {
      console.error("摸鱼勇者：模块未加载");
      return;
    }
    const canvas = document.getElementById("gameCanvas");
    window.MOYU_GAME.init(canvas);
    window.MOYU_UI.init();

    const profile = window.MOYU_GAME.getProfile();
    if (window.MOYU_AUDIO) {
      window.MOYU_AUDIO.setMuted(!profile.sound);
    }
    // emit initial title state now that UI listeners exist
    window.MOYU_GAME.showTitle();

    // Development / screenshot scenarios: ?demo=play&char=rui&speed=2&sim=20
    const params = new URLSearchParams(window.location.search);
    if (params.has("noanim")) document.body.classList.add("no-anim");
    const demo = params.get("demo");
    if (demo) {
      const charId = params.get("char") || "yi";
      const speed = params.get("speed") === "2" ? 2 : 1;
      window.MOYU_GAME.setSpeed(speed);
      const start = () => {
        if (demo === "select") {
          window.MOYU_GAME.openSelect();
          const c = params.get("char");
          if (c) setTimeout(() => document.querySelector('.char-card[data-char="' + c + '"]')?.click(), 100);
          return;
        }
        if (demo === "flow") {
          const g = window.MOYU_GAME;
          const out = {};
          document.getElementById("btnStart").click();
          out.afterStart = { state: g.getState(), selectVisible: !document.getElementById("screenSelect").classList.contains("is-hidden") };
          document.querySelector('.char-card[data-char="rui"]').click();
          document.getElementById("nickname").value = "阿摸";
          document.getElementById("btnDeploy").click();
          out.afterDeploy = { state: g.getState(), char: g.G.run.charId, name: g.G.run.nickname, intro: !document.getElementById("overlayIntro").classList.contains("is-hidden") };
          document.getElementById("btnIntroSkip").click();
          out.afterSkip = { state: g.getState(), introHidden: document.getElementById("overlayIntro").classList.contains("is-hidden") };
          g.debug.addXp(300);
          out.afterXp = { state: g.getState(), level: g.G.run.level, overlay: !document.getElementById("overlayLevelup").classList.contains("is-hidden"), cards: g.G.choices.length };
          let picks = 0;
          while (g.getState() === "levelup" && picks < 10) {
            const card = document.querySelector(".choice-card");
            if (!card) break;
            card.click();
            picks++;
          }
          out.afterPicks = { state: g.getState(), picks, level: g.G.run.level, overlay: !document.getElementById("overlayLevelup").classList.contains("is-hidden") };
          document.getElementById("btnPause").click();
          out.afterPause = { state: g.getState(), overlay: !document.getElementById("overlayPause").classList.contains("is-hidden") };
          document.getElementById("btnResume").click();
          out.afterResume = { state: g.getState(), overlay: document.getElementById("overlayPause").classList.contains("is-hidden") };
          const pre = document.createElement("pre");
          pre.style.cssText = "position:fixed;z-index:9999;left:12px;top:12px;padding:8px;background:rgba(0,0,0,.9);color:#7ee0d5;font:11px monospace;white-space:pre-wrap";
          pre.textContent = JSON.stringify(out, null, 1);
          document.body.appendChild(pre);
          return;
        }
        if (demo === "victory") {
          window.MOYU_GAME.debug.start(charId, window.MOYU_DATA.FLOORS.length);
          window.MOYU_GAME.debug.winFloor();
          return;
        }
        window.MOYU_GAME.newRun(charId, params.get("name") || "测试摸鱼人");
        if (demo === "intro") return;
        window.MOYU_GAME.beginPlay();
        if (demo === "pause") {
          window.MOYU_GAME.pause();
          return;
        }
        if (demo === "levelup") {
          window.MOYU_GAME.debug.addXp(Number(params.get("xp") || 360));
          return;
        }
        if (demo === "result") {
          window.MOYU_GAME.debug.winFloor();
          return;
        }
        if (demo === "death") {
          window.MOYU_GAME.debug.die();
          return;
        }
        if (demo === "ult") {
          const g = window.MOYU_GAME;
          g.G.player.invuln = 1e9;
          g.debug.simulate(Number(params.get("sim") || 14), { move: true });
          g.debug.ult();
          g.debug.simulate(1.1, { move: false });
          return;
        }
        if (demo === "stage" || demo === "boss") {
          const g = window.MOYU_GAME;
          const fl = Number(params.get("floor") || 3);
          g.debug.start(charId, fl);
          g.G.player.invuln = 1e9;
          g.debug.simulate(Number(params.get("sim") || 18), { move: true });
          if (demo === "boss") {
            g.G.floorKills = Number(g.G.floor.bossAt || 950) - 8;
            g.debug.spawnBoss();
            g.debug.simulate(1.4, { move: false });
          }
          return;
        }
        if (demo === "play") {
          window.MOYU_GAME.G.player.invuln = 3;
          window.MOYU_GAME.debug.simulate(Number(params.get("sim") || 20), { move: true });
          if (params.has("diag")) {            const g = window.MOYU_GAME;
            const pre = document.createElement("pre");
            pre.style.cssText = "position:fixed;z-index:9999;left:12px;top:100px;padding:8px;background:rgba(0,0,0,.88);color:#7ee0d5;font:11px monospace;white-space:pre-wrap";
            pre.textContent = JSON.stringify({
              state: g.getState(),
              level: g.G.run.level,
              xp: g.G.run.xp,
              pending: g.G.pendingLevelUps,
              choices: g.G.choices.map((c) => c.card && c.card.name),
              overlay: !document.getElementById("overlayLevelup").classList.contains("is-hidden"),
              hudDim: document.getElementById("hud").classList.contains("is-dimmed")
            }, null, 1);
            document.body.appendChild(pre);
          }
          return;
        }
        if (demo === "bench") {
          const g = window.MOYU_GAME;
          if (params.get("god") !== "0") g.G.player.invuln = 1e9;
          const seconds = Number(params.get("sim") || 240);
          g.debug.simulate(seconds, { move: true });
          const data = {
            state: g.getState(),
            seconds: Math.round(g.G.floorTime),
            kills: g.G.floorKills,
            level: g.G.run.level,
            hp: Math.round(g.G.player.hp),
            maxHp: Math.round(g.G.player.maxHp),
            totalKills: g.G.run.totalKills,
            enemies: g.G.enemies.length,
            cards: g.getBuildList().map((b) => b.name + ":" + b.level).join(",")
          };
          document.title = "BENCH " + JSON.stringify(data);
          const pre = document.createElement("pre");
          pre.style.cssText = "position:fixed;z-index:9999;left:12px;bottom:12px;max-width:90vw;padding:8px;background:rgba(0,0,0,.85);color:#7ee0d5;font:11px monospace;white-space:pre-wrap";
          pre.textContent = "BENCH " + JSON.stringify(data, null, 1);
          document.body.appendChild(pre);
          return;
        }
        if (demo === "campaign") {
          const g = window.MOYU_GAME;
          const results = [];
          g.G.player.invuln = 1e9;
          const floorCount = window.MOYU_DATA.FLOORS.length;
          for (let f = 0; f < floorCount; f++) {
            g.debug.simulate(Number(params.get("sim") || 300), { move: true });
            results.push({
              floor: g.G.floor ? g.G.floor.id : null,
              state: g.getState(),
              kills: g.G.floorKills,
              level: g.G.run.level,
              time: Math.round(g.G.floorTime),
              totalKills: g.G.run.totalKills,
              hp: Math.round(g.G.player.hp),
              maxHp: Math.round(g.G.player.maxHp),
              build: g.getBuildList().length
            });
            if (g.getState() === "result") {
              g.nextFloor();
              g.beginPlay();
              if (g.G.player) g.G.player.invuln = 1e9;
            } else {
              break;
            }
          }
          const data = { results, final: g.getState(), profile: g.getProfile() };
          document.title = "CAMPAIGN " + JSON.stringify(data);
          const pre = document.createElement("pre");
          pre.style.cssText = "position:fixed;z-index:9999;left:12px;top:12px;max-width:96vw;max-height:86vh;overflow:auto;padding:8px;background:rgba(0,0,0,.88);color:#7ee0d5;font:11px monospace;white-space:pre-wrap";
          pre.textContent = "CAMPAIGN " + JSON.stringify(data, null, 1);
          document.body.appendChild(pre);
          return;
        }
        if (demo === "title-save") {
          const g = window.MOYU_GAME;
          g.G.player.invuln = 1e9;
          g.debug.simulate(30, { move: true });
          g.quitToTitle(true);
          return;
        }
        if (demo === "save" || demo === "save2") {          const g = window.MOYU_GAME;
          g.G.player.invuln = 1e9;
          g.debug.simulate(40, { move: true });
          if (demo === "save2") {
            g.debug.winFloor();
          }
          const before = {
            floor: g.G.floor.id,
            level: g.G.run.level,
            kills: g.G.floorKills,
            state: g.getState()
          };
          g.quitToTitle(true);
          const saved = g.hasRunSave();
          const loaded = JSON.parse(localStorage.getItem("moyu_run_v1") || "null");
          const ok = g.continueRun();
          g.beginPlay();
          const after = {
            ok,
            state: g.getState(),
            floor: g.G.floor.id,
            level: g.G.run.level,
            kills: g.G.floorKills,
            build: g.getBuildList().length,
            runLevel: g.G.run.level,
            checkpointLevel: g.G.checkpoint ? g.G.checkpoint.level : null,
            loadedLevel: loaded ? loaded.level : null,
            cards: Object.keys(g.G.run.cards)
          };
          const data = { before, saved, after, load: JSON.parse(localStorage.getItem("moyu_run_v1") || "null") };
          const pre = document.createElement("pre");
          pre.style.cssText = "position:fixed;z-index:9999;left:12px;top:12px;padding:8px;background:rgba(0,0,0,.88);color:#7ee0d5;font:11px monospace;white-space:pre-wrap";
          pre.textContent = JSON.stringify(data, null, 1);
          document.body.appendChild(pre);
          return;
        }
      };
      setTimeout(start, 200);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
