// Jak telefon rozmawia z grą. Reszta strony używa tylko api(ścieżka, dane).
//
// To samo Wi-Fi: strona przyszła z laptopa, więc pytamy go wprost (fetch).
// Internet: strona przyszła z GitHub Pages. Łączymy się przez WebRTC z ekranem
// laptopa (internet.js), znając kod pokoju z linku (?pokoj=ABCDEF).

const fromLink = new URLSearchParams(location.search).get("pokoj");
const overInternet = !!fromLink || location.hostname.endsWith("github.io");
const NO_GAME = "Nie widzę gry. Sprawdź internet i czy gra jest włączona na laptopie.";
let gameRoom = "";
setRoom(fromLink || (overInternet && localStorage.getItem("mafia_room")) || "");

function setRoom(code) {
  gameRoom = String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (gameRoom) localStorage.setItem("mafia_room", gameRoom);
}
function needRoom() { return overInternet && !gameRoom; }

async function api(path, data, timeout = 10000) {
  return overInternet ? askByPeer(path, data, timeout) : askByWifi(path, data, timeout);
}

async function askByWifi(path, data, timeout) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const get = path === "/api/state" || path === "/api/claim";
    const r = get ? await fetch(path + "?" + new URLSearchParams(data), { signal: ctrl.signal })
                  : await fetch(path, { method: "POST", body: JSON.stringify(data), signal: ctrl.signal });
    return await r.json();
  } catch (_) {
    throw new Error("Brak połączenia. Sprawdź, czy telefon jest w tym samym Wi-Fi co laptop.");
  } finally { clearTimeout(timer); }
}

// ------------------------------------------------------------ przez internet
let peer = null, link = null, linking = null, nextId = 1;
const asked = new Map();                         // numer pytania -> kto czeka na odpowiedź

function dropLink() {
  if (peer) peer.destroy();
  peer = null; link = null;
  for (const q of asked.values()) q.fail();
  asked.clear();
}

// Zwraca działające połączenie z laptopem, w razie potrzeby zestawia nowe.
function getLink() {
  if (link && link.open) return Promise.resolve(link);
  if (!linking) linking = makeLink().finally(() => { linking = null; });
  return linking;
}
let iceServers = null;
async function makeLink() {
  dropLink();
  if (!iceServers) iceServers = await getIceServers();
  const p = peer = new Peer({ config: { iceServers } });
  return new Promise((done, fail) => {
    const no = () => { clearTimeout(timer); if (peer === p) dropLink(); fail(new Error(NO_GAME)); };
    const timer = setTimeout(no, 20000);
    p.on("error", err => { if (err.type === "peer-unavailable" || p.destroyed) no(); });
    p.on("open", () => {
      const c = p.connect("mafia-karol-" + gameRoom, { reliable: true, serialization: "json" });
      c.on("open", () => { clearTimeout(timer); link = c; done(c); });
      c.on("data", msg => {
        const q = msg && asked.get(msg.id);
        if (q) { asked.delete(msg.id); q.done(msg.answer); }
      });
      c.on("close", no);
      c.on("error", no);
    });
  });
}

async function askByPeer(path, data, timeout) {
  const c = await getLink();
  return new Promise((done, fail) => {
    const id = nextId++;
    // Brak odpowiedzi w terminie = połączenie tylko udaje żywe (np. po uśpieniu). Zestawiamy nowe.
    const timer = setTimeout(() => { if (link === c) dropLink(); else stop(); }, timeout);
    const stop = () => { clearTimeout(timer); asked.delete(id); fail(new Error(NO_GAME)); };
    asked.set(id, { done: answer => { clearTimeout(timer); done(answer); }, fail: stop });
    c.send({ id, path, data });
  });
}
