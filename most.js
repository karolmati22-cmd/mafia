// Łączy telefony z grą, która działa w tej samej karcie (ekran.html).
//
// Obie przeglądarki łączą się przez WebRTC: serwer PeerJS je ze sobą poznaje, a gdy
// operator nie pozwala na połączenie bezpośrednie, dane idą przez pośrednika (turn.js).
// Telefon wysyła { id, path, data }, a my odsyłamy { id, answer }.

const internet = { state: "starting" };     // "starting", "ready" albo "busy" (kod zajęty)
const waiting = new Map();                  // połączenie -> pytanie o stan, które czeka na zmianę
let peer = null;

async function openRoom(code) {
  const iceServers = await getIceServers();
  startPeer(code, iceServers);
}
function startPeer(code, iceServers) {
  const me = peer = new Peer("mafia-karol-" + code, { config: { iceServers } });
  let opened = false;
  me.on("open", () => { opened = true; internet.state = "ready"; showAddress(); });
  me.on("connection", conn => {
    conn.on("data", msg => onPhone(conn, msg));
    conn.on("close", () => waiting.delete(conn));
    conn.on("error", () => waiting.delete(conn));
  });
  // Utrata serwera PeerJS nie rozłącza telefonów, które już grają. Wracamy pod ten sam adres.
  me.on("disconnected", () => setTimeout(() => {
    if (peer === me && !me.destroyed && me.disconnected) me.reconnect();
  }, 2000));
  me.on("error", err => {
    console.warn("PeerJS:", err.type);
    if (opened) return;                     // działał już wcześniej: wraca przez "disconnected"
    // Po odświeżeniu strony kod bywa zajęty jeszcze przez kilka sekund. Próbujemy do skutku.
    internet.state = err.type === "unavailable-id" ? "busy" : "starting";
    showAddress();
    setTimeout(() => {
      if (peer !== me) return;
      me.destroy();
      startPeer(code, iceServers);
    }, 3000);
  });
}
window.addEventListener("pagehide", () => { if (peer) peer.destroy(); });

function reply(conn, id, answer) {
  try { if (conn.open) conn.send({ id, answer }); } catch (_) {}   // telefon sam ponowi pytanie
}

// Pytania od telefonów to dane z zewnątrz: obsługujemy tylko znane ścieżki.
function onPhone(conn, msg) {
  if (!msg || typeof msg !== "object" || !msg.data || typeof msg.data !== "object") return;
  const { id, path, data } = msg, key = String(data.key || "");
  if (path === "/api/state") {
    waiting.set(conn, { id, key, v: String(data.v || ""), since: Date.now() });
    if (game.seen(key)) return changed();   // laptop pokaże, że telefon wrócił
    return answerPhones();
  }
  if (path === "/api/claim") return reply(conn, id, game.claimStatus(String(data.code)));
  const act = { "/api/join": () => game.join(data.name),
                "/api/pick": () => game.pick(key, data.target),
                "/api/confirm": () => game.confirm(key) };
  if (!Object.hasOwn(act, path)) return;
  reply(conn, id, act[path]());
  changed();
}

// Krótki odcisk widoku. Ten sam odcisk = na ekranie telefonu nic się nie zmieniło.
function fingerprint(view) {
  // Sekundy na zegarze zmieniają się ciągle, więc porównujemy termin, a nie "ile zostało".
  const text = JSON.stringify({ ...view, left: [game.deadline, game.pausedLeft] });
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

// Odpowiada telefonom, dla których coś się zmieniło, oraz tym, które czekają już 20 s.
function answerPhones() {
  for (const [conn, w] of waiting) {
    if (!conn.open) continue;
    const view = game.viewPlayer(w.key), v = fingerprint(view);
    if (v === w.v && Date.now() - w.since < 20000) continue;
    waiting.delete(conn);
    game.seen(w.key);
    reply(conn, w.id, { ...view, v });
  }
}
