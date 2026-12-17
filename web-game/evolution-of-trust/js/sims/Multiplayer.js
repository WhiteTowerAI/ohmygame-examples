/**
 * Online Room-Based Multiplayer for The Evolution of Trust
 * Powered natively by @ohmygame/game-sdk (guest rooms: invite code, share link & public room list)
 */
import { init, isOhMyGameError } from "../../ohmygame/client.js";
import { createMultiplayerClient } from "../../ohmygame/multiplayer.js";
import rules from "../../server/rules.js";

const OFFICIAL_ONLINE_URL = "https://ohmygame.ai/g/25zcxg";
const OFFICIAL_GAME_ID = "e0a44dc1-e948-4a6b-8805-3ff0aa4f65ff";
const OFFICIAL_CLOUD_MANIFEST = {
  multiplayer: {
    enabled: true,
    gameId: OFFICIAL_GAME_ID,
    deploymentId: "d-2f9622e7076634155f18",
    protocolVersion: 1,
    serverUrl: "https://games.ohmygame.ai/",
    mode: "turn-based",
    adapterId: "host",
    maxClients: 4,
    roomPolicy: "invite-or-public",
    reconnectSeconds: 120,
    authPolicy: "guest-or-account",
  },
};

function isLocalHostname(hostname) {
  return ["localhost", "127.0.0.1", "[::1]", ""].includes(String(hostname || ""));
}

function isUsingOfficialCloud() {
  return MP.sdkGame?.multiplayer?.gameId === OFFICIAL_GAME_ID;
}

function buildInviteUrl(roomCode) {
  const baseHref = isUsingOfficialCloud()
    ? OFFICIAL_ONLINE_URL
    : window.location.href;
  const url = new URL(baseHref);
  if (roomCode) {
    url.searchParams.set("room", roomCode);
  } else {
    url.searchParams.delete("room");
  }
  return url.toString();
}

const HATS = [
  { id: "tft", frame: 0, zh: "复读蓝帽", en: "Top Hat" },
  { id: "all_d", frame: 1, zh: "老油条黑帽", en: "Bowler" },
  { id: "all_c", frame: 2, zh: "甜心蝴蝶结", en: "Pink Bow" },
  { id: "grudge", frame: 3, zh: "牛仔宽檐帽", en: "Cowboy" },
  { id: "prober", frame: 4, zh: "侦探猎鹿帽", en: "Detective" },
  { id: "tf2t", frame: 5, zh: "宽容猫耳帽", en: "Cat Ears" },
  { id: "pavlov", frame: 6, zh: "一根筋绿帽", en: "Green Cap" },
  { id: "random", frame: 7, zh: "疯帽小丑帽", en: "Party Hat" },
];

const QUICK_CHATS = [
  { zh: "哈喽！来一局？", en: "Hey! Ready?" },
  { zh: "这把和平共赢！", en: "Peace & co-op!" },
  { zh: "小心你的硬币嘿嘿…", en: "Watch your coins..." },
  { zh: "刚才是手滑按错了！", en: "My finger slipped!" },
  { zh: "快出招呀~", en: "Your move~" },
];

const ROOM_EVENTS = [
  { id: "boom", zh: "商业繁荣：合作双赢各 +1", en: "Boom: Mutual Co-op +1" },
  { id: "strict", zh: "契约公证：双方互骗各 -1", en: "Strict Pact: Double Cheat -1" },
  { id: "tempt", zh: "黄金诱惑：单方背刺 +1", en: "High Stakes: Betrayal +1" },
  { id: "noise", zh: "机器生锈：15% 概率手滑反转", en: "Rusty Lever: 15% slip" },
  { id: "shield", zh: "老实人补贴：被骗获 +1 抚恤", en: "Relief: Sucker +1" },
];

function isZh() {
  return (document.documentElement.getAttribute("data-lang") || "zh") === "zh";
}
function t(zh, en) {
  return isZh() ? zh : en;
}
function hatBgPos(hatIdx) {
  return -hatIdx * 105 + "px 0px";
}
function miniHatPos(hatIdx) {
  return -hatIdx * 22 + "px 0px";
}
function fmtPay(n) {
  return n > 0 ? "+" + n : String(n);
}
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function playSound(name, stereo, vol) {
  try {
    if (window.Loader && window.Loader.sounds && window.Loader.sounds[name]) {
      const s = window.Loader.sounds[name];
      if (typeof stereo === "number" && s.stereo) s.stereo(stereo);
      s.volume(vol || 0.6).play();
    }
  } catch (_e) {}
}

function calcPayoffs(eventIds) {
  const p = { P: 0, S: -1, R: 2, T: 3 };
  (eventIds || []).forEach((eid) => {
    if (eid === "boom") p.R += 1;
    if (eid === "strict") p.P -= 1;
    if (eid === "tempt") p.T += 1;
    if (eid === "shield") p.S += 1;
  });
  return p;
}

let savedName = "";
let savedHat = 0;
try {
  savedName = localStorage.getItem("trust_mp_name") || "";
  savedHat = Number(localStorage.getItem("trust_mp_hat") || 0) % 8;
} catch (_e) {}

const MP = {
  isOpen: false,
  domReady: false,
  sdkGame: null,
  sdkClient: null,
  sdkError: "",
  sdkStatus: "idle",
  serviceOffline: false,
  myName: savedName || "玩家" + Math.floor(100 + Math.random() * 900),
  myHat: savedHat,
  joinInput: "",
  openRooms: [],
  loadingRooms: false,

  // Snapshot & transient UI state
  snapshot: null,
  lobbyHats: {},
  lobbyRules: { roundsMode: "mystery", eventsOn: true },
  pendingRulesSync: false,
  chatBubbles: {},
  chatMenuOpen: false,
  activeReveal: null,
  revealTimer: null,
  lastRevealSeq: 0,
  toastText: "",
  toastTimer: null,
};

window.TrustMultiplayer = MP;

function hideToast() {
  clearTimeout(MP.toastTimer);
  MP.toastText = "";
  const el = document.getElementById("mp-toast-pill");
  if (el) {
    el.classList.remove("is-visible");
  }
}

function showToast(msg) {
  if (!msg) return;
  MP.toastText = msg;
  clearTimeout(MP.toastTimer);
  const el = document.getElementById("mp-toast-pill");
  if (el) {
    el.textContent = msg;
    el.classList.add("is-visible");
  }
  const holdMs = Math.max(2900, Math.min(4800, String(msg).length * 105));
  MP.toastTimer = setTimeout(() => {
    hideToast();
  }, holdMs);
}

function saveProfile() {
  const clean = String(MP.myName || "").trim() || "玩家";
  MP.myName = clean;
  try {
    localStorage.setItem("trust_mp_name", clean);
    localStorage.setItem("trust_mp_hat", String(MP.myHat));
  } catch (_e) {}
}

function triggerRevealSfx(rev) {
  if (!rev) return;
  if (rev.mL === "CHEAT" && rev.mR === "COOPERATE") playSound("evil_laugh", -0.8, 0.85);
  else if (rev.mR === "CHEAT" && rev.mL === "COOPERATE") playSound("evil_laugh", 0.8, 0.85);
  else if (rev.mL === "COOPERATE" && rev.mR === "COOPERATE") playSound("coin_get", 0, 0.55);
  else playSound("whoosh", 0, 0.7);
}

function isServiceUnreachable(err) {
  if (isOhMyGameError(err, "offline") || isOhMyGameError(err, "timeout")) {
    return true;
  }
  const m = String(err?.message || err || "");
  return /could not be reached|did not answer in time|timed out|failed to fetch|networkerror|load failed|err_connection_refused/i.test(
    m
  );
}

function localizeSdkError(err, fallbackMsg) {
  if (!err) return fallbackMsg;
  if (isServiceUnreachable(err)) {
    if (isUsingOfficialCloud()) {
      return t(
        "暂时无法连接云端联机房间服务（games.ohmygame.ai），请检查网络连接后重试",
        "Could not reach OhMyGame Cloud Room Service — please check your internet connection"
      );
    }
    return t(
      "当前预览未挂载房间服务：请点击「以此示例创建项目」（或重启 OhMyGame 客户端）开启联机房间！",
      "Local Room Service not ready: create a project from this example (or restart OhMyGame) to start multiplayer"
    );
  }
  if (isOhMyGameError(err, "busy")) {
    return t("正在连接房间中，请稍候...", "Room connection in progress, please wait...");
  }
  if (isOhMyGameError(err, "room_limit")) {
    return t("当前房间人数已满或服务繁忙，请稍后再试", "Room is full or service is busy");
  }
  const msg = String(err?.message || "");
  if (/room not found|invalid room invitation/i.test(msg)) {
    return t("未找到该房间（可能已开局或已关闭），请刷新列表或核对邀请码", "Room not found (may have started or closed)");
  }
  if (/room.*locked|room.*full|maxclients/i.test(msg)) {
    return t("该房间已满员或对局已开始", "That room is full or already in a match");
  }
  return msg || fallbackMsg;
}

async function resolveSdkGame() {
  const params = new URLSearchParams(window.location.search);
  const forceLocal = params.has("ohmygamePlaytest") || params.has("localRooms");
  const baseGame = await init({ allowLocalhost: true }).catch(() => null);
  const serverHost = (() => {
    try {
      return baseGame?.multiplayer?.serverUrl
        ? new URL(baseGame.multiplayer.serverUrl).hostname
        : "";
    } catch (_e) {
      return "";
    }
  })();

  // Keep any published fork's own remote cloud deployment untouched
  if (baseGame && serverHost && !isLocalHostname(serverHost)) {
    return baseGame;
  }
  // In template preview or un-published local runs (when online & not automated playtest),
  // connect to the official published cloud rooms so remote invite links work out of the box.
  if (!forceLocal && (typeof navigator === "undefined" || navigator.onLine !== false)) {
    return await init({ manifest: OFFICIAL_CLOUD_MANIFEST, allowLocalhost: true });
  }
  if (baseGame) return baseGame;
  return await init({ manifest: OFFICIAL_CLOUD_MANIFEST, allowLocalhost: true });
}

async function bootSdk() {
  if (MP.sdkClient) return MP.sdkClient;
  try {
    const game = await resolveSdkGame();
    MP.sdkGame = game;
    MP.sdkError = "";

    const client = createMultiplayerClient(
      game,
      {
        onStatus(status) {
          MP.sdkStatus = status;
          if (status === "closed") {
            MP.snapshot = null;
          }
          if (MP.isOpen) MP.render();
        },
        onReady(playerId, inviteCode) {
          MP.lobbyHats[playerId] = MP.myHat;
          try {
            client.emit({ type: "hat", hatIdx: MP.myHat });
          } catch (_e) {}
          if (inviteCode) {
            playSound("machine_start", 0, 0.5);
          }
          if (MP.isOpen) MP.render();
        },
        onSnapshot(snapshot) {
          MP.snapshot = snapshot;
          const st = snapshot?.state;
          const G = st?.game;

          if (st?.phase === "playing" && G) {
            if (MP.pendingRulesSync && st.ownerId === client.playerId) {
              MP.pendingRulesSync = false;
              try {
                client.moves.setRules({
                  roundsMode: MP.lobbyRules.roundsMode,
                  eventsOn: MP.lobbyRules.eventsOn,
                });
              } catch (_e) {}
            }
            if (G.hats && client.playerId && G.hats[client.playerId] !== MP.myHat) {
              try {
                client.moves.setHat({ hatIdx: MP.myHat });
              } catch (_e) {}
            }

            if (G.revealSeq && G.revealSeq !== MP.lastRevealSeq && G.lastReveal) {
              MP.lastRevealSeq = G.revealSeq;
              MP.activeReveal = G.lastReveal;
              triggerRevealSfx(G.lastReveal);
              clearTimeout(MP.revealTimer);
              MP.revealTimer = setTimeout(() => {
                MP.activeReveal = null;
                if (MP.isOpen) MP.render();
              }, 1450);
            }
          }

          if (MP.isOpen) MP.render();
        },
        onCommandResult(result) {
          if (!result.accepted && result.error) {
            showToast(result.error?.message || String(result.error));
          }
        },
        onMessage(fromPlayerId, message) {
          if (!message || typeof message !== "object") return;
          if (message.type === "chat" && typeof message.text === "string") {
            const safeText = message.text.slice(0, 48);
            MP.chatBubbles[fromPlayerId] = { text: safeText, until: Date.now() + 3400 };
            playSound("button1", 0, 0.45);
            if (MP.isOpen) {
              MP.render();
              setTimeout(() => {
                if (MP.isOpen) MP.render();
              }, 3500);
            }
          } else if (message.type === "hat" && Number.isInteger(message.hatIdx)) {
            MP.lobbyHats[fromPlayerId] = Math.max(0, Math.min(7, message.hatIdx));
            if (MP.isOpen) MP.render();
          } else if (message.type === "lobby_rules" && message.rules) {
            MP.lobbyRules = {
              roundsMode: message.rules.roundsMode || "mystery",
              eventsOn: message.rules.eventsOn !== false,
            };
            if (MP.isOpen) MP.render();
          }
        },
        onError(error) {
          if (isServiceUnreachable(error)) {
            MP.serviceOffline = true;
            if (MP.isOpen) MP.render();
            return;
          }
          if (/room not found/i.test(String(error?.message || ""))) {
            return;
          }
          showToast(localizeSdkError(error, t("房间连接异常", "Room error")));
          if (MP.isOpen) MP.render();
        },
      },
      { rules }
    );

    MP.sdkClient = client;

    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get("room") || "").trim();
    if (urlRoom) {
      MP.joinInput = urlRoom;
      MP.open();
      try {
        await client.joinRoom({
          roomCode: urlRoom,
          displayName: MP.myName,
        });
      } catch (err) {
        if (!(await client.reconnect())) {
          showToast(localizeSdkError(err, t("加入房间失败，请检查邀请码", "Could not join room")));
        }
      }
    } else {
      const resumed = await client.reconnect().catch(() => false);
      if (resumed && MP.isOpen) {
        MP.render();
      }
    }

    MP.refreshPublicRooms();
    return client;
  } catch (err) {
    MP.sdkError = err?.message || String(err);
    if (MP.isOpen) MP.render();
    return null;
  }
}

MP.refreshPublicRooms = async function () {
  if (!MP.sdkClient) return;
  MP.loadingRooms = true;
  if (MP.isOpen) MP.render();
  try {
    const list = await MP.sdkClient.publicRooms();
    MP.openRooms = Array.isArray(list) ? list : [];
    MP.serviceOffline = false;
  } catch (err) {
    MP.openRooms = [];
    if (isServiceUnreachable(err)) {
      MP.serviceOffline = true;
    }
  }
  MP.loadingRooms = false;
  if (MP.isOpen) MP.render();
};

MP.init = function () {
  if (MP.domReady) return;
  MP.domReady = true;

  if (!document.getElementById("trust-mode-bar")) {
    const bar = document.createElement("div");
    bar.id = "trust-mode-bar";
    document.body.appendChild(bar);
  }
  if (!document.getElementById("mp-overlay")) {
    const overlay = document.createElement("div");
    overlay.id = "mp-overlay";
    document.body.appendChild(overlay);
  }
  if (!document.getElementById("mp-toast-pill")) {
    const toast = document.createElement("div");
    toast.id = "mp-toast-pill";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.onclick = () => hideToast();
    document.body.appendChild(toast);
  }

  if (window.subscribe) {
    window.subscribe("slideshow/slideChange", function () {
      MP.renderModeBar();
    });
  }

  MP.renderModeBar();
  void bootSdk();
};

MP.renderModeBar = function () {
  const bar = document.getElementById("trust-mode-bar");
  if (!bar) return;
  const onHomeSlide =
    !MP.isOpen &&
    window.slideshow &&
    typeof window.slideshow.slideIndex === "number" &&
    window.slideshow.slideIndex <= 0;

  bar.innerHTML =
    '<div class="tmode-left">' +
    '<span class="tmode-brand">' +
    t("信任的进化 · The Evolution of Trust", "The Evolution of Trust") +
    "</span>" +
    (!onHomeSlide
      ? '<button type="button" class="tmode-btn tmode-home" id="tmode-home">' +
        t("⌂ 返回首页", "⌂ Home") +
        "</button>"
      : "") +
    "</div>" +
    '<div class="tmode-actions">' +
    '<button type="button" class="tmode-btn ' +
    (!MP.isOpen ? "is-active" : "") +
    '" id="tmode-story">' +
    t("单人剧情闯关", "Single-Player") +
    "</button>" +
    '<button type="button" class="tmode-btn tmode-mp ' +
    (MP.isOpen ? "is-active" : "") +
    '" id="tmode-multi">' +
    t("好友联机房间", "Friend Rooms") +
    "</button>" +
    "</div>";

  const homeBtn = document.getElementById("tmode-home");
  if (homeBtn) {
    homeBtn.onclick = () => {
      if (window.goTrustHome) window.goTrustHome();
      else MP.close();
    };
  }
  const storyBtn = document.getElementById("tmode-story");
  if (storyBtn) storyBtn.onclick = () => MP.close();
  const multiBtn = document.getElementById("tmode-multi");
  if (multiBtn) multiBtn.onclick = () => MP.open();
};

MP.open = function () {
  if (!MP.domReady) MP.init();
  MP.isOpen = true;
  const ov = document.getElementById("mp-overlay");
  if (ov) ov.classList.add("is-open");
  MP.renderModeBar();
  MP.render();
  if (MP.sdkClient && !MP.isInRoom()) {
    MP.refreshPublicRooms();
  }
};

MP.close = function () {
  MP.isOpen = false;
  MP.chatMenuOpen = false;
  const ov = document.getElementById("mp-overlay");
  if (ov) ov.classList.remove("is-open");
  MP.renderModeBar();
};

MP.isInRoom = function () {
  return Boolean(
    MP.sdkClient &&
      (MP.sdkStatus === "connected" || MP.sdkStatus === "reconnecting") &&
      MP.snapshot?.state &&
      MP.snapshot.state.phase !== "closed"
  );
};

MP.createRoom = async function () {
  saveProfile();
  const client = await bootSdk();
  if (!client) {
    showToast(
      t(
        "请先基于此示例创建项目（或在项目内开启预览），OhMyGame 将自动挂载多人房间服务",
        "Create a project from this template to activate OhMyGame Room Service"
      )
    );
    return;
  }
  try {
    MP.lastRevealSeq = 0;
    MP.activeReveal = null;
    await client.createRoom({ displayName: MP.myName });
    MP.serviceOffline = false;
  } catch (err) {
    if (isServiceUnreachable(err)) {
      MP.serviceOffline = true;
      MP.render();
      showToast(localizeSdkError(err, t("创建房间失败", "Failed to create room")));
      return;
    }
    showToast(localizeSdkError(err, t("创建房间失败", "Failed to create room")));
  }
};

MP.joinRoom = async function (rawCode) {
  saveProfile();
  const code = String(rawCode || "").trim();
  if (!code) {
    showToast(t("请输入好友分享的房间邀请码", "Please enter an invite code"));
    return;
  }
  const client = await bootSdk();
  if (!client) {
    showToast(
      t(
        "请先基于此示例创建项目以启用多人房间服务",
        "Create a project from this template to join rooms"
      )
    );
    return;
  }
  try {
    MP.lastRevealSeq = 0;
    MP.activeReveal = null;
    await client.joinRoom({
      roomCode: code,
      displayName: MP.myName,
    });
    MP.serviceOffline = false;
  } catch (err) {
    if (isServiceUnreachable(err)) {
      MP.serviceOffline = true;
      MP.render();
      showToast(localizeSdkError(err, t("无法加入该房间", "Could not join room")));
      return;
    }
    showToast(localizeSdkError(err, t("无法加入该房间，请确认邀请码是否正确", "Could not join room")));
  }
};

MP.joinPublicRoom = async function (rawRoomId) {
  saveProfile();
  const roomId = String(rawRoomId || "").trim();
  if (!roomId) return;
  const client = await bootSdk();
  if (!client) {
    showToast(
      t(
        "请先基于此示例创建项目以启用多人房间服务",
        "Create a project from this template to join rooms"
      )
    );
    return;
  }
  try {
    MP.lastRevealSeq = 0;
    MP.activeReveal = null;
    await client.joinRoom({
      roomId,
      displayName: MP.myName,
    });
    MP.serviceOffline = false;
  } catch (err) {
    if (isServiceUnreachable(err)) {
      MP.serviceOffline = true;
      MP.render();
      showToast(localizeSdkError(err, t("无法加入该房间", "Could not join room")));
      return;
    }
    showToast(
      localizeSdkError(
        err,
        t("该公开房间已开局或已关闭，已为你刷新列表", "That public room has started or closed")
      )
    );
    MP.refreshPublicRooms();
  }
};

MP.leaveRoom = async function () {
  MP.chatMenuOpen = false;
  if (MP.sdkClient) {
    try {
      await MP.sdkClient.leave();
    } catch (_e) {}
  }
  MP.snapshot = null;
  MP.activeReveal = null;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("room")) {
      url.searchParams.delete("room");
      window.history.replaceState(null, "", url.toString());
    }
  } catch (_e) {}
  MP.refreshPublicRooms();
  MP.render();
};

MP.sendChat = function (text) {
  if (!text || !MP.sdkClient) return;
  MP.chatMenuOpen = false;
  const myId = MP.sdkClient.playerId || "me";
  MP.chatBubbles[myId] = { text, until: Date.now() + 3400 };
  try {
    MP.sdkClient.emit({ type: "chat", text });
  } catch (_e) {}
  playSound("button2", 0, 0.45);
  MP.render();
  setTimeout(() => {
    if (MP.isOpen) MP.render();
  }, 3500);
};

function copyText(str, okMsg) {
  try {
    navigator.clipboard.writeText(str);
    showToast(okMsg);
  } catch (_e) {
    showToast(str);
  }
}

function renderChatBubble(pid) {
  const b = MP.chatBubbles[pid];
  if (!b || b.until < Date.now()) return "";
  return (
    '<div class="mp-move-bubble show coop" style="top:-38px;z-index:20">' +
    esc(b.text) +
    "</div>"
  );
}

/**
 * Authentic Hand-Drawn Nicky Case Coin Machine + Rotated Diamond Payoff SVG
 * Dynamic payoffs + yellow quadrant highlight on reveal, zero boxy text clutter!
 */
function renderHandDrawnMachine(pay, litCellKey) {
  const fillR = litCellKey === "R" ? "#ffe663" : "none";
  const fillT = litCellKey === "T" ? "#ffe663" : "none";
  const fillS = litCellKey === "S" ? "#ffe663" : "none";
  const fillP = litCellKey === "P" ? "#ffe663" : "none";

  return (
    '<svg class="mp-hand-machine-svg" viewBox="0 0 340 232" aria-hidden="true">' +
    // Side coin hoppers
    '<path d="M 35 196 C 20 196, 17 215, 39 221 Z" fill="#6f6f6f" stroke="#262220" stroke-width="3.6" stroke-linejoin="round"/>' +
    '<path d="M 305 196 C 320 196, 323 215, 301 221 Z" fill="#6f6f6f" stroke="#262220" stroke-width="3.6" stroke-linejoin="round"/>' +
    // Main hand-drawn grey machine body
    '<path d="M 32 16 Q 170 12 308 16 L 301 223 Q 170 225 39 223 Z" fill="#6f6f6f" stroke="#262220" stroke-width="4" stroke-linejoin="round"/>' +
    // Tilted micro-labels centered along each diamond edge (matching single-player!)
    '<g fill="#262220" font-size="14" opacity="0.82" text-anchor="middle">' +
    '<text transform="translate(137, 43) rotate(-45)">' + t("合作", "co-op") + "</text>" +
    '<text transform="translate(93, 87) rotate(-45)">' + t("欺骗", "cheat") + "</text>" +
    '<text transform="translate(203, 43) rotate(45)">' + t("合作", "co-op") + "</text>" +
    '<text transform="translate(247, 87) rotate(45)">' + t("欺骗", "cheat") + "</text>" +
    "</g>" +
    // Highlighted quadrant polygon (R=top, T=left, S=right, P=bottom)
    '<polygon points="170,32 126,76 170,120 214,76" fill="' + fillR + '"/>' +
    '<polygon points="126,76 82,120 126,164 170,120" fill="' + fillT + '"/>' +
    '<polygon points="214,76 170,120 214,164 258,120" fill="' + fillS + '"/>' +
    '<polygon points="170,120 126,164 170,208 214,164" fill="' + fillP + '"/>' +
    // Diamond grid lines & vertical split dividers inside each quadrant
    '<g stroke="#262220" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
    '<polygon points="170,32 258,120 170,208 82,120"/>' +
    '<line x1="126" y1="76" x2="214" y2="164"/>' +
    '<line x1="214" y1="76" x2="126" y2="164"/>' +
    // Vertical player split lines inside R, T, S, P
    '<line x1="170" y1="32" x2="170" y2="208"/>' +
    '<line x1="126" y1="76" x2="126" y2="164"/>' +
    '<line x1="214" y1="76" x2="214" y2="164"/>' +
    "</g>" +
    // Payoff numbers (Left player on left side of split, Right player on right side)
    '<g fill="#262220" font-size="22" font-weight="bold" text-anchor="middle">' +
    // R (Both Co-op - Top)
    '<text x="152" y="85">' + fmtPay(pay.R) + "</text>" +
    '<text x="188" y="85">' + fmtPay(pay.R) + "</text>" +
    // T (Left Cheats, Right Co-ops - Left)
    '<text x="108" y="128">' + fmtPay(pay.T) + "</text>" +
    '<text x="144" y="128">' + fmtPay(pay.S) + "</text>" +
    // S (Left Co-ops, Right Cheats - Right)
    '<text x="196" y="128">' + fmtPay(pay.S) + "</text>" +
    '<text x="232" y="128">' + fmtPay(pay.T) + "</text>" +
    // P (Both Cheat - Bottom)
    '<text x="152" y="172">' + fmtPay(pay.P) + "</text>" +
    '<text x="188" y="172">' + fmtPay(pay.P) + "</text>" +
    "</g>" +
    "</svg>"
  );
}

/* ======================== RENDER VIEWS ======================== */
MP.render = function () {
  const ov = document.getElementById("mp-overlay");
  if (!ov) return;

  let html = '<div class="mp-sheet">';

  if (!MP.isInRoom()) {
    html += renderHome();
  } else {
    const phase = MP.snapshot.state.phase;
    if (phase === "lobby") html += renderLobby();
    else if (phase === "playing") html += renderMatch();
    else if (phase === "finished") html += renderPodium();
  }

  html += "</div>";
  ov.innerHTML = html;
  bindEvents(ov);
};

function renderHome() {
  const hatDots = HATS.map(
    (h, idx) =>
      '<button type="button" class="mp-hat-btn ' +
      (MP.myHat === idx ? "active" : "") +
      '" data-myhat="' +
      idx +
      '" title="' +
      esc(t(h.zh, h.en)) +
      '">' +
      '<span class="mp-hat-icon" style="background-position:' +
      miniHatPos(idx) +
      '"></span>' +
      "</button>"
  ).join("");

  let publicListHtml = "";
  if (MP.sdkError || MP.serviceOffline) {
    publicListHtml =
      '<div style="padding:12px;border:2px dashed #c92a2a;border-radius:12px;color:#a61e1e;font-size:17px">' +
      (isUsingOfficialCloud()
        ? t(
            "提示：暂时无法连接 OhMyGame 云端房间服务，请检查当前网络后点击「刷新列表」重试。",
            "Tip: Could not reach OhMyGame Cloud Room Service. Check your connection and click Refresh."
          )
        : t(
            "提示：当前预览尚未连接本地多人房间服务；请点击「以此示例创建项目」（或重启 OhMyGame 客户端后重新打开），即可开启多人房间并生成邀请码！",
            "Tip: Local Multiplayer Room Service is not attached yet. Create a project from this example (or restart OhMyGame) to start rooms!"
          )) +
      "</div>";
  } else if (MP.loadingRooms) {
    publicListHtml =
      '<div style="color:#777;font-size:18px">' +
      t("正在刷新公开等候房间...", "Loading open rooms...") +
      "</div>";
  } else if (MP.openRooms.length === 0) {
    publicListHtml =
      '<div style="color:#777;font-size:18px">' +
      t("暂无公开等待中的房间，点击上方「创建新房间」邀请好友吧！", "No waiting public rooms right now — create one above!") +
      "</div>";
  } else {
    publicListHtml = MP.openRooms
      .map(
        (r, idx) =>
          '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border:2px solid #262220;border-radius:10px;background:#fff;margin-top:6px">' +
          '<span><b>' +
          t("公开房间 #" + (idx + 1), "Open Room #" + (idx + 1)) +
          "</b> · " +
          esc(r.clients ?? 1) +
          "/" +
          esc(r.maxClients ?? 4) +
          t(" 人等候中", " waiting") +
          "</span>" +
          '<button type="button" class="mp-chip active" data-join-roomid="' +
          esc(r.roomId) +
          '">' +
          t("直接加入 →", "Join →") +
          "</button>" +
          "</div>"
      )
      .join("");
  }

  return (
    '<div class="mp-header">' +
    '<div class="mp-title-block">' +
    "<h2>" +
    t("信任的进化 · 好友联机房间", "The Evolution of Trust · Friend Rooms") +
    "</h2>" +
    "<p>" +
    t(
      "定制你的形象，创建云端房间把邀请链接或邀请码发给任意设备上的好友，也可直接加入下方公开等候房间。",
      "Customize your character, create an online room to share an invite link or code with friends on any device, or join an open room below."
    ) +
    "</p>" +
    "</div>" +
    "</div>" +
    '<div class="mp-players-setup">' +
    '<div class="mp-sketch-card" style="display:flex;flex-direction:column;align-items:center;gap:10px">' +
    '<div style="font-size:21px">' +
    t("① 定制你的博弈形象", "① Your Character") +
    "</div>" +
    '<div class="mp-peep-preview" style="background-position:' +
    hatBgPos(MP.myHat) +
    '"></div>' +
    '<input type="text" id="mp-myname-inp" class="mp-name-input" maxlength="12" value="' +
    esc(MP.myName) +
    '" placeholder="' +
    t("输入你的昵称", "Your Nickname") +
    '" />' +
    '<div class="mp-hat-dots">' +
    hatDots +
    "</div>" +
    "</div>" +
    '<div class="mp-sketch-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px">' +
    '<div style="text-align:center">' +
    '<button type="button" class="tmode-btn is-active" id="mp-btn-create" style="font-size:23px;padding:10px 26px;width:100%" ' +
    (MP.sdkStatus === "connecting" ? "disabled" : "") +
    ">" +
    (MP.sdkStatus === "connecting"
      ? t("正在创建房间...", "Creating room...")
      : t("创建新房间（生成邀请码）", "Create New Room")) +
    "</button>" +
    "</div>" +
    '<div style="border-top:2px dashed rgba(38,34,32,0.2);padding-top:12px;text-align:center">' +
    '<div style="font-size:19px;margin-bottom:6px">' +
    t("输入好友房间邀请码加入：", "Join with a friend's Invite Code:") +
    "</div>" +
    '<div style="display:flex;gap:10px;justify-content:center">' +
    '<input type="text" id="mp-code-inp" maxlength="16" value="' +
    esc(MP.joinInput) +
    '" placeholder="' +
    t("输入房间邀请码", "Invite code") +
    '" style="font-family:var(--hand-font);font-size:23px;width:175px;text-align:center;border:2.5px solid #262220;border-radius:12px;padding:4px 10px;background:#fff;letter-spacing:2px" />' +
    '<button type="button" class="tmode-btn" id="mp-btn-join" style="font-size:21px;background:#d3f9d8">' +
    t("加入房间 →", "Join →") +
    "</button>" +
    "</div>" +
    "</div>" +
    '<div style="border-top:2px dashed rgba(38,34,32,0.2);padding-top:10px">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
    '<span style="font-size:18px">' +
    t("公开等候房间列表：", "Open Public Rooms:") +
    "</span>" +
    '<button type="button" class="mp-chip" id="mp-refresh-rooms">' +
    t("↻ 刷新列表", "↻ Refresh") +
    "</button>" +
    "</div>" +
    publicListHtml +
    "</div>" +
    "</div>" +
    "</div>"
  );
}

function renderLobby() {
  const st = MP.snapshot.state;
  const client = MP.sdkClient;
  const myId = client.playerId;
  const isOwner = st.ownerId === myId;
  const code = client.roomCode || "";
  const players = st.players || [];

  let seatsHtml = "";
  for (let i = 0; i < 4; i++) {
    const p = players[i];
    if (p) {
      const isMe = p.playerId === myId;
      const pOwner = p.playerId === st.ownerId;
      const hatIdx = isMe
        ? MP.myHat
        : typeof MP.lobbyHats[p.playerId] === "number"
          ? MP.lobbyHats[p.playerId]
          : i % 8;

      seatsHtml +=
        '<div class="mp-pcard" style="position:relative">' +
        renderChatBubble(p.playerId) +
        '<div style="display:flex;justify-content:space-between;width:100%;font-size:15px">' +
        '<span style="color:#2b6cb0">' +
        (pOwner ? t("房主", "Owner") : t("玩家", "Player")) +
        (isMe ? t(" (你)", " (You)") : "") +
        "</span>" +
        (isOwner && !isMe
          ? '<button type="button" data-kick="' +
            esc(p.playerId) +
            '" style="border:none;background:none;cursor:pointer;color:#c92a2a;font-family:var(--hand-font);font-size:15px">' +
            t("移出", "Kick") +
            "</button>"
          : '<span style="color:' +
            (p.connected ? "#2b8a3e" : "#999") +
            '">' +
            (p.connected ? t("在线", "Online") : t("重连中", "Offline")) +
            "</span>") +
        "</div>" +
        '<div class="mp-peep-preview ' +
        (i % 2 === 1 ? "flip" : "") +
        '" style="background-position:' +
        hatBgPos(hatIdx) +
        '"></div>' +
        '<div style="font-size:22px">' +
        esc(p.displayName || p.playerId.slice(0, 6)) +
        "</div>" +
        "</div>";
    } else {
      seatsHtml +=
        '<div class="mp-pcard" style="justify-content:center;border-style:dashed;opacity:0.76;min-height:175px">' +
        '<div style="font-size:18px;color:#777;text-align:center">' +
        t("空座位 · 等待好友加入...", "Open Seat · Waiting for friend...") +
        "</div>" +
        "</div>";
    }
  }

  const quickChats = QUICK_CHATS.map(
    (c, idx) =>
      '<button type="button" class="mp-chip" data-qchat="' +
      idx +
      '">' +
      esc(t(c.zh, c.en)) +
      "</button>"
  ).join("");

  const r = MP.lobbyRules;
  const connectedCount = players.filter((p) => p.connected).length;

  return (
    '<div class="mp-header">' +
    '<div class="mp-title-block">' +
    "<h2>" +
    t("房间邀请码：", "Room Code: ") +
    '<span style="background:#ffe663;padding:2px 14px;border:2.5px solid #262220;border-radius:12px;letter-spacing:2px">' +
    esc(code) +
    "</span></h2>" +
    "<p>" +
    t(
      "把邀请码或邀请链接发给好友（2 人即开单挑，3~4 人自动开启循环积分赛）",
      "Share the Invite Link or Room Code with friends (2P Duel, 3-4P Round-Robin League)"
    ) +
    "</p>" +
    "</div>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button type="button" class="tmode-btn" id="mp-copy-code">' +
    t("复制邀请码", "Copy Code") +
    "</button>" +
    '<button type="button" class="tmode-btn is-active" id="mp-copy-link">' +
    t("复制房间邀请链接", "Copy Invite Link") +
    "</button>" +
    '<button type="button" class="tmode-btn" id="mp-btn-leave">' +
    t("离开房间", "Leave") +
    "</button>" +
    "</div>" +
    "</div>" +
    '<div class="mp-sketch-card">' +
    '<div class="mp-players-setup cols-4">' +
    seatsHtml +
    "</div>" +
    '<div style="margin-top:14px;padding-top:10px;border-top:1.5px dashed rgba(38,34,32,0.2);display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
    '<span style="font-size:18px">' +
    t("快捷喊话：", "Quick Chat:") +
    "</span>" +
    quickChats +
    "</div>" +
    '<div class="mp-rules-row" style="border-top:1.5px dashed rgba(38,34,32,0.2);padding-top:12px">' +
    '<div class="mp-rule-chips">' +
    "<span>" +
    t("赛制规则：", "Rules:") +
    "</span>" +
    '<button type="button" class="mp-chip ' +
    (r.roundsMode === "mystery" ? "active" : "") +
    '" data-hostrule="mystery" ' +
    (!isOwner ? "disabled" : "") +
    ">" +
    t("迷雾终局 (5~8轮)", "Mystery (5-8)") +
    "</button>" +
    '<button type="button" class="mp-chip ' +
    (r.roundsMode === "5" ? "active" : "") +
    '" data-hostrule="5" ' +
    (!isOwner ? "disabled" : "") +
    ">" +
    t("5 轮制", "5 Rounds") +
    "</button>" +
    '<button type="button" class="mp-chip ' +
    (r.roundsMode === "7" ? "active" : "") +
    '" data-hostrule="7" ' +
    (!isOwner ? "disabled" : "") +
    ">" +
    t("7 轮制", "7 Rounds") +
    "</button>" +
    '<button type="button" class="mp-chip ' +
    (r.eventsOn ? "active" : "") +
    '" id="mp-host-ev" ' +
    (!isOwner ? "disabled" : "") +
    ">" +
    (r.eventsOn
      ? t("随机风向：开", "Events: ON")
      : t("随机风向：关", "Events: OFF")) +
    "</button>" +
    "</div>" +
    (isOwner
      ? '<button type="button" class="tmode-btn is-active" id="mp-host-start" style="font-size:22px;padding:8px 26px">' +
        (connectedCount >= 2
          ? t("开始联机对局 →", "Start Match →")
          : t("等待第 2 位玩家进房 (" + connectedCount + "/2)", "Waiting for 2nd player (" + connectedCount + "/2)")) +
        "</button>"
      : '<span style="font-size:19px;color:#2b8a3e">' +
        t("已进房就绪，等待房主开局...", "Ready! Waiting for Room Owner to start...") +
        "</span>") +
    "</div>" +
    "</div>"
  );
}

function getPlayerMeta(st, G, pid) {
  const seatIdx = (st.players || []).findIndex((p) => p.playerId === pid);
  const seat = seatIdx >= 0 ? st.players[seatIdx] : null;
  const hatIdx =
    typeof G?.hats?.[pid] === "number"
      ? G.hats[pid]
      : typeof MP.lobbyHats[pid] === "number"
        ? MP.lobbyHats[pid]
        : Math.max(0, seatIdx) % 8;
  return {
    name: seat?.displayName || pid?.slice(0, 6) || "Player",
    hatIdx,
    connected: seat ? seat.connected : true,
  };
}

function renderMatch() {
  const st = MP.snapshot.state;
  const G = st.game;
  if (!G) return "";

  const myId = MP.sdkClient.playerId;
  const pL = getPlayerMeta(st, G, G.leftId);
  const pR = getPlayerMeta(st, G, G.rightId);
  const pay = calcPayoffs(G.activeEvents);
  const rev =
    MP.activeReveal &&
    MP.activeReveal.leftId === G.leftId &&
    MP.activeReveal.rightId === G.rightId
      ? MP.activeReveal
      : null;

  const amILeft = myId === G.leftId;
  const amIRight = myId === G.rightId;
  const amIPlaying = amILeft || amIRight;
  const myLocked = Boolean(G.myChoice);

  // Show at most the latest active world event note so the top stays super clean
  const latestEid = (G.activeEvents || []).slice(-1)[0];
  const latestEv = latestEid ? ROOM_EVENTS.find((e) => e.id === latestEid) : null;
  const evHtml = latestEv
    ? '<span class="sp-event-note">' + esc(t(latestEv.zh, latestEv.en)) + "</span>"
    : "";

  const fixtureTag =
    G.fixtures.length > 1
      ? t("场次 ", "Match ") + (G.fixtureIdx + 1) + "/" + G.fixtures.length + " · "
      : "";
  const roundLabel =
    fixtureTag +
    (G.mystery
      ? t("第 " + G.round + " 轮（迷雾终局）", "Round " + G.round + " of ?")
      : t("第 " + G.round + " / " + G.totalRounds + " 轮", "Round " + G.round + " / " + G.totalRounds));

  const bL = rev
    ? '<div class="mp-move-bubble show ' +
      (rev.mL === "COOPERATE" ? "coop" : "cheat") +
      '">' +
      (rev.slipL ? t("手滑! ", "Slip! ") : "") +
      (rev.mL === "COOPERATE" ? t("合作", "Co-op") : t("欺骗", "Cheat")) +
      " (" +
      fmtPay(rev.payL) +
      ")</div>"
    : renderChatBubble(G.leftId);

  const bR = rev
    ? '<div class="mp-move-bubble show ' +
      (rev.mR === "COOPERATE" ? "coop" : "cheat") +
      '">' +
      (rev.slipR ? t("手滑! ", "Slip! ") : "") +
      (rev.mR === "COOPERATE" ? t("合作", "Co-op") : t("欺骗", "Cheat")) +
      " (" +
      fmtPay(rev.payR) +
      ")</div>"
    : renderChatBubble(G.rightId);

  let controlsHtml = "";
  if (rev) {
    controlsHtml =
      '<div class="mp-clean-status">' +
      t("投币机结算中...", "Revealing moves...") +
      "</div>";
  } else if (amIPlaying) {
    const oppLocked = amILeft ? G.lockedR : G.lockedL;
    const oppName = amILeft ? pR.name : pL.name;
    if (myLocked) {
      controlsHtml =
        '<div class="mp-clean-status is-ready">' +
        t("✓ 已选择「", "✓ Locked in ") +
        (G.myChoice === "COOPERATE" ? t("合作", "Cooperate") : t("欺骗", "Cheat")) +
        t("」，等待 ", " — waiting for ") +
        esc(oppName) +
        t("...", "...") +
        "</div>";
    } else {
      controlsHtml =
        '<div class="mp-clean-actions">' +
        '<button type="button" class="mp-sketch-choice" id="mp-act-cheat">' +
        t("欺骗", "Cheat") +
        "</button>" +
        '<button type="button" class="mp-sketch-choice is-coop" id="mp-act-coop">' +
        t("合作", "Cooperate") +
        "</button>" +
        "</div>" +
        '<div class="mp-clean-status">' +
        (oppLocked
          ? '<span style="color:#2b8a3e">✓ ' + esc(oppName) + t(" 已出招，等你落子", " is ready!") + "</span>"
          : esc(oppName) + t(" 思考中...", " is thinking...")) +
        "</div>";
    }
  } else {
    controlsHtml =
      '<div class="mp-clean-status">' +
      t("观战中，下一场轮到你上场", "Spectating this round-robin match") +
      "</div>";
  }

  const chatPopover = MP.chatMenuOpen
    ? '<div class="mp-chat-popover">' +
      QUICK_CHATS.map(
        (c, idx) =>
          '<button type="button" class="mp-chat-item" data-qchat="' +
          idx +
          '">' +
          esc(t(c.zh, c.en)) +
          "</button>"
      ).join("") +
      "</div>"
    : "";

  return (
    '<div class="mp-clean-stage">' +
    // Minimal top bar: optional single event sticky on left, collapsible chat + leave on right
    '<div class="mp-clean-topbar">' +
    '<div class="mp-clean-top-left">' +
    evHtml +
    "</div>" +
    '<div class="mp-clean-top-right">' +
    '<div class="mp-chat-trigger-wrap">' +
    '<button type="button" class="mp-chip ' +
    (MP.chatMenuOpen ? "active" : "") +
    '" id="mp-toggle-chat">' +
    t("💬 喊话", "💬 Chat") +
    "</button>" +
    chatPopover +
    "</div>" +
    '<button type="button" class="mp-chip" id="mp-btn-leave">' +
    t("离开房间", "Leave") +
    "</button>" +
    "</div>" +
    "</div>" +
    // Scoreboard matching single-player Iterated stage
    '<div class="mp-scoreboard-row">' +
    '<div class="mp-fighter-tag">' +
    esc(pL.name) +
    (amILeft ? t(" (你)", " (You)") : "") +
    "</div>" +
    '<div class="mp-center-score">' +
    '<div class="mp-big-score"><span>' +
    G.scoreL +
    "</span><span>" +
    G.scoreR +
    "</span></div>" +
    '<span class="mp-round-pill">' +
    roundLabel +
    "</span>" +
    "</div>" +
    '<div class="mp-fighter-tag right">' +
    esc(pR.name) +
    (amIRight ? t(" (你)", " (You)") : "") +
    "</div>" +
    "</div>" +
    // Iconic Hand-Drawn Machine + Two Characters on Continuous Hand-Drawn Floor Line
    '<div class="mp-clean-arena">' +
    '<div class="mp-actor ' +
    (rev ? "step-in-left" : "") +
    '">' +
    bL +
    '<div class="mp-actor-sprite" style="background-position:' +
    hatBgPos(pL.hatIdx) +
    '"></div>' +
    "</div>" +
    renderHandDrawnMachine(pay, rev ? rev.cellKey : null) +
    '<div class="mp-actor ' +
    (rev ? "step-in-right" : "") +
    '">' +
    bR +
    '<div class="mp-actor-sprite flip" style="background-position:' +
    hatBgPos(pR.hatIdx) +
    '"></div>' +
    "</div>" +
    '<div class="mp-floor-line"></div>' +
    "</div>" +
    // Clean borderless 2-button choice row
    controlsHtml +
    "</div>"
  );
}

function renderPodium() {
  const st = MP.snapshot.state;
  const G = st.game;
  if (!G) return "";
  const isOwner = st.ownerId === MP.sdkClient.playerId;

  const standings = (st.players || [])
    .map((p) => {
      const coins = G.scores?.[p.playerId] ?? 0;
      const coops = G.coops?.[p.playerId] ?? 0;
      const cheats = G.cheats?.[p.playerId] ?? 0;
      return {
        id: p.playerId,
        name: p.displayName || p.playerId.slice(0, 6),
        coins,
        coops,
        cheats,
      };
    })
    .sort((a, b) => b.coins - a.coins);

  const rows = standings
    .map((s, idx) => {
      const tot = Math.max(1, s.coops + s.cheats);
      const pct = Math.round((s.coops / tot) * 100);
      const isWinner = (st.winnerPlayerIds || []).includes(s.id);
      const title = isWinner
        ? t("本局总冠军", "Room Champion")
        : pct >= 75
          ? t("和平共赢派", "Peacekeeper")
          : pct <= 30
            ? t("冷酷背刺王", "Backstabber")
            : t("博弈策士", "Strategist");
      return (
        "<tr><td>#" +
        (idx + 1) +
        "</td><td><b>" +
        esc(s.name) +
        "</b></td><td><b>" +
        s.coins +
        "</b></td><td>" +
        pct +
        "% (" +
        s.coops +
        "/" +
        tot +
        ")</td><td>" +
        title +
        "</td></tr>"
      );
    })
    .join("");

  return (
    '<div class="mp-sketch-card">' +
    '<h3 style="font-size:30px;text-align:center;margin:0 0 12px">' +
    t("对局结算榜", "Final Standings") +
    "</h3>" +
    '<table class="mp-standings">' +
    "<thead><tr><th>#</th><th>" +
    t("玩家", "Player") +
    "</th><th>" +
    t("总硬币", "Coins") +
    "</th><th>" +
    t("合作率", "Trust Rate") +
    "</th><th>" +
    t("称号", "Title") +
    "</th></tr></thead>" +
    "<tbody>" +
    rows +
    "</tbody>" +
    "</table>" +
    '<div style="text-align:center;margin-top:18px;display:flex;justify-content:center;gap:12px">' +
    (isOwner
      ? '<button type="button" class="tmode-btn is-active" id="mp-host-restart">' +
        t("↻ 再来一局", "↻ Play Again") +
        "</button>"
      : "<span>" +
        t("等待房主发起下一局...", "Waiting for Room Owner to restart...") +
        "</span>") +
    '<button type="button" class="tmode-btn" id="mp-btn-leave">' +
    t("离开房间", "Leave Room") +
    "</button>" +
    "</div>" +
    "</div>"
  );
}

function bindEvents(ov) {
  const nameInp = document.getElementById("mp-myname-inp");
  if (nameInp) {
    nameInp.oninput = () => {
      MP.myName = nameInp.value;
      try {
        localStorage.setItem("trust_mp_name", MP.myName);
      } catch (_e) {}
    };
  }

  ov.querySelectorAll("[data-myhat]").forEach((btn) => {
    btn.onclick = () => {
      MP.myHat = Number(btn.getAttribute("data-myhat"));
      saveProfile();
      MP.render();
    };
  });

  const createBtn = document.getElementById("mp-btn-create");
  if (createBtn) createBtn.onclick = () => MP.createRoom();

  const codeInp = document.getElementById("mp-code-inp");
  if (codeInp) {
    codeInp.oninput = () => {
      MP.joinInput = codeInp.value.trim();
    };
    codeInp.onkeydown = (e) => {
      if (e.key === "Enter") MP.joinRoom(MP.joinInput);
    };
  }

  const joinBtn = document.getElementById("mp-btn-join");
  if (joinBtn) joinBtn.onclick = () => MP.joinRoom(MP.joinInput);

  const refreshBtn = document.getElementById("mp-refresh-rooms");
  if (refreshBtn) refreshBtn.onclick = () => MP.refreshPublicRooms();

  ov.querySelectorAll("[data-join-roomid]").forEach((btn) => {
    btn.onclick = () => MP.joinPublicRoom(btn.getAttribute("data-join-roomid"));
  });

  const leaveBtn = document.getElementById("mp-btn-leave");
  if (leaveBtn) leaveBtn.onclick = () => MP.leaveRoom();

  const toggleChat = document.getElementById("mp-toggle-chat");
  if (toggleChat) {
    toggleChat.onclick = (e) => {
      e.stopPropagation();
      MP.chatMenuOpen = !MP.chatMenuOpen;
      MP.render();
    };
  }

  ov.onclick = (e) => {
    if (MP.chatMenuOpen && !e.target.closest(".mp-chat-trigger-wrap")) {
      MP.chatMenuOpen = false;
      MP.render();
    }
  };

  const copyCode = document.getElementById("mp-copy-code");
  if (copyCode) {
    copyCode.onclick = () => {
      const code = MP.sdkClient?.roomCode || "";
      copyText(
        code,
        t("✓ 已复制房间邀请码 " + code, "✓ Copied Room Code " + code)
      );
    };
  }

  const copyLink = document.getElementById("mp-copy-link");
  if (copyLink) {
    copyLink.onclick = () => {
      const code = MP.sdkClient?.roomCode || "";
      const url = buildInviteUrl(code);
      copyText(
        url,
        t("✓ 已复制好友房间邀请链接！", "✓ Copied Room Invite Link!")
      );
    };
  }

  ov.querySelectorAll("[data-kick]").forEach((btn) => {
    btn.onclick = () => {
      const pid = btn.getAttribute("data-kick");
      if (pid && MP.sdkClient) {
        MP.sdkClient.sendCommand("kick", { playerId: pid });
      }
    };
  });

  ov.querySelectorAll("[data-qchat]").forEach((btn) => {
    btn.onclick = () => {
      const c = QUICK_CHATS[Number(btn.getAttribute("data-qchat"))];
      if (c) MP.sendChat(t(c.zh, c.en));
    };
  });

  ov.querySelectorAll("[data-hostrule]").forEach((btn) => {
    btn.onclick = () => {
      MP.lobbyRules.roundsMode = btn.getAttribute("data-hostrule");
      MP.pendingRulesSync = true;
      try {
        MP.sdkClient?.emit({ type: "lobby_rules", rules: MP.lobbyRules });
      } catch (_e) {}
      MP.render();
    };
  });

  const hostEv = document.getElementById("mp-host-ev");
  if (hostEv) {
    hostEv.onclick = () => {
      MP.lobbyRules.eventsOn = !MP.lobbyRules.eventsOn;
      MP.pendingRulesSync = true;
      try {
        MP.sdkClient?.emit({ type: "lobby_rules", rules: MP.lobbyRules });
      } catch (_e) {}
      MP.render();
    };
  }

  const hostStart = document.getElementById("mp-host-start");
  if (hostStart) {
    hostStart.onclick = () => {
      const players = MP.snapshot?.state?.players || [];
      const connectedCount = players.filter((p) => p.connected).length;
      if (connectedCount < 2) {
        showToast(
          t(
            "至少需要 2 名玩家在线即可开局（请用另一个浏览器或让好友打开邀请链接进房）",
            "Need at least 2 connected players to start!"
          )
        );
        return;
      }
      MP.pendingRulesSync = true;
      MP.sdkClient?.sendCommand("start");
    };
  }

  const hostRestart = document.getElementById("mp-host-restart");
  if (hostRestart) {
    hostRestart.onclick = () => {
      MP.lastRevealSeq = 0;
      MP.activeReveal = null;
      MP.sdkClient?.sendCommand("restart");
    };
  }

  const actCoop = document.getElementById("mp-act-coop");
  if (actCoop) {
    actCoop.onclick = () => {
      playSound("coin_insert", -0.4, 0.35);
      MP.sdkClient?.moves.choose({ choice: "COOPERATE" });
    };
  }

  const actCheat = document.getElementById("mp-act-cheat");
  if (actCheat) {
    actCheat.onclick = () => {
      playSound("coin_insert", 0.4, 0.35);
      MP.sdkClient?.moves.choose({ choice: "CHEAT" });
    };
  }
}

if (document.readyState === "complete") {
  MP.init();
} else {
  window.addEventListener("load", () => MP.init());
}
