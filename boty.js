// Udawani gracze do obejrzenia gry w pojedynkę: dopisz do adresu ekranu gry  ?boty=10
// Boty same klikają i głosują. Etapy przełączasz ty. Usuniesz je przyciskiem ×.

const BOT_NAMES = ("Ania Bartek Celina Darek Ewa Filip Gosia Hubert Iza Jacek Kasia Łukasz Magda Norbert Ola " +
                   "Paweł Róża Szymon Tomek Ula Wiktor Zosia Żaneta Alicja Borys Dorota Emil Hania Igor").split(" ");
const botWait = new Map();                       // klucz bota -> kiedy zrobi następny ruch
const any = list => list[Math.floor(Math.random() * list.length)];

function addBots(count) {
  if (game.phase === "lobby") for (const name of BOT_NAMES.slice(0, count)) game.join("Bot " + name);
  setInterval(moveBots, 500);
}

function botChoice(v) {
  const me = v.me, others = v.players.filter(p => p.alive && p.n !== me.n);
  const n = name => (others.find(p => p.name === name) || {}).n;
  if (v.phase === "vote") {
    const found = me.checks.filter(c => c.mafia).map(c => n(c.name)).filter(Boolean);
    if (found.length) return found[0];           // detektyw głosuje na wykrytą mafię
    const suspects = others.slice(v.night % 3, v.night % 3 + 3);   // wspólni podejrzani: ktoś zwykle odpada
    return any(suspects.length ? suspects : others).n;
  }
  const agreed = me.mates.map(m => m.pick && n(m.pick)).filter(Boolean);
  if (agreed.length) return any(agreed);         // dołącz do wspólników
  return any(others.filter(p => !me.mates.some(m => m.name === p.name))).n;
}

function moveBots() {
  let moved = false;
  for (const [key, p] of [...game.players]) {
    if (!p.name.startsWith("Bot ")) continue;
    if (game.seen(key)) moved = true;
    if (!p.alive || p.confirmed || !["roles", "night", "vote"].includes(game.phase)) { botWait.delete(key); continue; }
    if (!botWait.has(key)) botWait.set(key, Date.now() + 1000 + Math.random() * 4000);   // człowiek też nie klika od razu
    if (Date.now() < botWait.get(key)) continue;
    botWait.delete(key);
    if (game.phase !== "roles") game.pick(key, botChoice(game.viewPlayer(key)));
    game.confirm(key);
    moved = true;
  }
  if (moved) changed();
}
