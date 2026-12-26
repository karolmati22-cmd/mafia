// Zasady gry Mafia w przeglądarce. Ten plik nie wie nic o sieci ani o ekranach.
//
// To samo co game.py (wersja na laptop), przepisane jeden do jednego. Gdy zmieniasz
// zasady, zmień oba pliki i uruchom:  python testy/porownaj_zasady.py
//
// Najważniejsza rzecz: na zewnątrz dane wychodzą tylko przez viewHost() (telewizor)
// i viewPlayer() (telefon). Dzięki temu tajności ról pilnuje jedno miejsce.

const MIN_PLAYERS = 6, MAX_PLAYERS = 30;
const MORNING_SECONDS = 15;          // jak długo widać wynik nocy przed dyskusją
const ONLINE_SECONDS = 30;           // tyle ciszy z telefonu oznacza "rozłączony"
const REMOVE_MIN_SECONDS = 15;       // tyle czasu zostaje co najmniej po usunięciu gracza
const ABSTAIN = "abstain";           // "Wstrzymuję się"
const WRONG_PICK = "Wybierz kogoś innego";   // celowo to samo dla każdej roli

// Domyślna liczba ról dla n graczy (reszta to mieszkańcy).
function defaultRoles(n) {
  return { mafia: Math.max(1, Math.floor(n / 4)), detective: n >= 16 ? 2 : 1, doctor: n >= 16 ? 2 : 1 };
}
// Losowanie z generatora kryptograficznego: nie da się przewidzieć ról.
function secureRandom() { return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32; }
function secretToken() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, "0")).join("");
}

class Game {
  constructor(random = secureRandom, now = () => Date.now() / 1000) {
    this.random = random;            // w testach podstawiamy własne losowanie i zegar
    this.now = now;
    this.players = new Map();        // tajny klucz -> dane gracza
    this.nextN = 1;                  // publiczne numery graczy
    this.gone = new Map();           // nieważny klucz -> powód
    this.claims = new Map();         // tajny kod prośby -> prośba o powrót
    this.nextClaim = 1;
    this.settings = { mafia: null, detective: null, doctor: null,     // null = domyślnie
                      night: 60, day: 300, vote: 60, safeFirst: true };
    this._reset();
  }
  _reset() {
    this.phase = "lobby";
    this.night = 0;
    this.deadline = null;            // kiedy kończy się etap (null = bez limitu)
    this.pausedLeft = null;          // ile sekund zostało w chwili pauzy
    this.event = null;               // co ogłosić: wynik nocy albo głosowania
    this.winner = null;
    this.notice = null;
  }

  // ------------------------------------------------ zapis (odświeżenie strony)
  save() {
    const { nextN, nextClaim, settings, phase, night, pausedLeft, event, winner, notice } = this;
    return JSON.stringify({ nextN, nextClaim, settings, phase, night, pausedLeft, event, winner, notice,
      left: this._left(), savedAt: this.now(),
      players: [...this.players], gone: [...this.gone], claims: [...this.claims] });
  }
  load(text) {
    const { left, savedAt, players, gone, claims, ...rest } = JSON.parse(text);
    Object.assign(this, rest);
    this.players = new Map(players); this.gone = new Map(gone); this.claims = new Map(claims);
    // Zegar rusza od miejsca, w którym stanął, a nie "nadrabia" czas zamkniętej strony.
    this.deadline = left === null || this.pausedLeft !== null ? null : this.now() + left;
  }

  // ------------------------------------------------------------- pomocnicze
  _all() { return [...this.players.values()]; }
  _alive() { return this._all().filter(p => p.alive); }
  _online(p) { return p.seen !== null && this.now() - p.seen < ONLINE_SECONDS; }
  // Telefon się odezwał. Zwraca true, jeśli wcześniej był rozłączony.
  seen(key) {
    const p = this.players.get(key);
    if (!p) return false;
    const was = this._online(p);
    p.seen = this.now();
    return !was;
  }
  _byN(n) { return this._all().find(p => p.n === n) || null; }
  _roles() {
    const d = defaultRoles(this.players.size);
    for (const r in d) if (this.settings[r] !== null) d[r] = this.settings[r];
    return d;
  }
  // Przejście do etapu: czyści wybory i ustawia zegar.
  _enter(phase) {
    this.phase = phase;
    this.pausedLeft = null;
    this.notice = null;
    const seconds = { night: this.settings.night, morning: MORNING_SECONDS,
                      day: this.settings.day, vote: this.settings.vote }[phase];
    this.deadline = seconds ? this.now() + seconds : null;
    for (const p of this._all()) { p.pick = null; p.confirmed = false; }
  }
  _left() {
    if (this.pausedLeft !== null) return this.pausedLeft;
    return this.deadline === null ? null : Math.max(0, this.deadline - this.now());
  }

  // --------------------------------------------------------------- dołączanie
  join(name) {
    name = String(name || "").trim().split(/\s+/).join(" ").slice(0, 20).trim();
    if (!name) return { error: "Wpisz imię" };
    const taken = this._all().find(p => p.name.toLowerCase() === name.toLowerCase());
    if (this.phase !== "lobby") {
      if (!taken) return { error: "Gra już trwa. Dołączysz do następnej." };
      // ktoś stracił klucz (inny telefon) — musi go wpuścić gospodarz
      const code = secretToken();
      this.claims.set(code, { id: this.nextClaim++, n: taken.n, name: taken.name, key: null });
      return { claim: code };
    }
    if (taken) return { error: "To imię jest już zajęte. Dopisz pierwszą literę nazwiska. " +
                               "Jeśli to ty, poproś gospodarza, żeby usunął stare imię." };
    if (this.players.size >= MAX_PLAYERS) return { error: `Komplet: gra jest na najwyżej ${MAX_PLAYERS} osób` };
    const key = secretToken();
    this.players.set(key, { n: this.nextN++, name, alive: true, role: null, pick: null, confirmed: false,
                            last: null, checks: [], left: false, seen: null });
    return { key };
  }
  claimStatus(code) {
    const c = this.claims.get(code);
    if (!c) return { error: "Gospodarz odrzucił prośbę albo gra się zmieniła" };
    return c.key ? { key: c.key } : { wait: true };
  }

  // ------------------------------------------------------------ ruchy graczy
  pick(key, target) {
    const p = this.players.get(key);
    if (!p || !p.alive || !["night", "vote"].includes(this.phase)) return { error: "Teraz nie możesz wybierać" };
    if (!(target === ABSTAIN && this.phase === "vote")) {
      const t = this._byN(target);
      if (!t || !t.alive || (this.phase === "vote" && t === p)) return { error: WRONG_PICK };
    }
    p.pick = target;
    p.confirmed = false;
    return { ok: true };
  }
  // Czy nocny wybór gracza jest zgodny z zasadami jego roli?
  _allowed(p) {
    const t = this._byN(p.pick);
    if (!t || !t.alive) return false;
    if (p.role === "mafia") return t.role !== "mafia";
    if (p.role === "detective") return t !== p;
    if (p.role === "doctor") return t.n !== p.last;
    return t !== p && t.n !== p.last;            // mieszkaniec: patrz projekt, "zerkanie"
  }
  confirm(key) {
    const p = this.players.get(key);
    if (!p || !p.alive || !["roles", "night", "vote"].includes(this.phase)) return { error: "Teraz nie ma czego zatwierdzać" };
    if (this.phase !== "roles" && p.pick === null) return { error: "Najpierw wybierz osobę" };
    if (this.phase === "night" && !this._allowed(p)) return { ok: false, error: WRONG_PICK };
    p.confirmed = true;
    this.tick();
    return { ok: true };
  }

  // -------------------------------------------------------------------- zegar
  // Wywoływane co chwilę. Zwraca true, jeśli etap się zmienił.
  tick(now = this.now()) {
    if (this.pausedLeft !== null) return false;
    const done = ["roles", "night", "vote"].includes(this.phase) && this._alive().every(p => p.confirmed);
    if (!done && (this.deadline === null || now < this.deadline)) return false;
    ({ roles: () => this._startNight(), night: () => this._endNight(), morning: () => this._enter("day"),
       day: () => this._enter("vote"), vote: () => this._endVote() })[this.phase]();
    return true;
  }
  _startNight() {
    this.night++;
    this.event = null;
    this._enter("night");
  }
  // Najczęściej wskazane osoby (więcej niż jedna = remis).
  _top(picks) {
    const count = x => picks.filter(y => y === x).length;
    const best = Math.max(0, ...picks.map(count));
    return [...new Set(picks)].filter(x => count(x) === best).sort((a, b) => a - b);
  }
  _endNight() {
    const valid = this._alive().filter(p => this._allowed(p));
    const top = this._top(valid.filter(p => p.role === "mafia").map(p => p.pick));
    const saved = valid.filter(p => p.role === "doctor").map(p => p.pick);
    for (const p of this._alive()) p.last = valid.includes(p) ? p.pick : null;
    for (const p of valid) if (p.role === "detective") {
      const t = this._byN(p.pick);
      p.checks.push({ name: t.name, mafia: t.role === "mafia" });
    }
    const trial = this.night === 1 && this.settings.safeFirst;
    let victim = top.length && !trial ? this._byN(top[Math.floor(this.random() * top.length)]) : null;
    if (victim && saved.includes(victim.n)) victim = null;
    this.event = { type: "night", trial, name: null, role: null };
    if (victim) {
      victim.alive = false;
      this.event.name = victim.name; this.event.role = victim.role;
    }
    this._enter("morning");
    this._checkEnd();
  }
  _endVote() {
    const none = v => v === null || v === ABSTAIN;
    const voters = this._alive();
    const top = this._top(voters.map(p => p.pick).filter(v => !none(v)));
    const out = top.length === 1 ? this._byN(top[0]) : null;
    const table = new Map();
    for (const p of voters) {
      const label = none(p.pick) ? null : this._byN(p.pick).name;
      if (!table.has(label)) table.set(label, []);
      table.get(label).push(p.name);
    }
    const votes = [...table].map(([name, who]) => ({ name, voters: who }));
    votes.sort((a, b) => (a.name === null) - (b.name === null) || b.voters.length - a.voters.length);  // wstrzymania na końcu
    this.event = { type: "vote", tie: top.length > 1, votes, name: null, role: null };
    if (out) {
      out.alive = false;
      this.event.name = out.name; this.event.role = out.role;
    }
    this._enter("result");
    this._checkEnd();
  }
  _checkEnd() {
    const alive = this._alive(), mafia = alive.filter(p => p.role === "mafia").length;
    if (mafia && mafia < alive.length - mafia) return false;
    this.winner = mafia ? "mafia" : "town";
    this._enter("end");
    return true;
  }

  // --------------------------------------------------------------- gospodarz
  host(action, data = {}) {
    const f = { settings: this._settings, start: this._start, next: this._next, addMinute: this._addMinute,
                pause: this._pause, remove: this._remove, approve: this._approve, deny: this._deny,
                newGame: this._newGame }[action];
    if (!f) return { error: "Nieznane polecenie" };
    const error = f.call(this, data);
    return error ? { error } : { ok: true };
  }
  _settings(data) {
    if (this.phase !== "lobby") return "Ustawienia zmienisz przed grą";
    const limits = { mafia: [1, 14], detective: [0, 5], doctor: [0, 5], night: [15, 300], day: [30, 1800], vote: [15, 300] };
    for (const [k, [lo, hi]] of Object.entries(limits)) {
      if (!(k in data)) continue;
      const v = data[k];
      if (v === null && ["mafia", "detective", "doctor"].includes(k)) this.settings[k] = null;
      else if (Number.isInteger(v)) this.settings[k] = Math.min(hi, Math.max(lo, v));
    }
    if ("safeFirst" in data) this.settings.safeFirst = !!data.safeFirst;
  }
  _startProblem() {
    const n = this.players.size, r = this._roles();
    if (n < MIN_PLAYERS) return `Potrzeba co najmniej ${MIN_PLAYERS} graczy`;
    if (r.mafia * 2 >= n) return "Za dużo mafii: musi być mniej niż połowa graczy";
    if (r.mafia + r.detective + r.doctor > n) return "Ról jest więcej niż graczy";
    return null;
  }
  _start() {
    if (this.phase !== "lobby") return "Gra już trwa";
    const problem = this._startProblem();
    if (problem) return problem;
    const deck = Object.entries(this._roles()).flatMap(([role, count]) => Array(count).fill(role));
    while (deck.length < this.players.size) deck.push("citizen");
    for (let i = deck.length - 1; i > 0; i--) {          // tasowanie Fishera-Yatesa
      const j = Math.floor(this.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this._all().forEach((p, i) => { p.role = deck[i]; });
    this._enter("roles");
  }
  _next() {
    if (this.phase === "roles" || this.phase === "result") this._startNight();
    else if (this.phase === "morning") this._enter("day");
    else if (this.phase === "day") this._enter("vote");
    else return "Tego etapu nie można przewinąć";
  }
  _addMinute() {
    if (this.phase !== "day") return "Minutę można dodać tylko w dyskusji";
    if (this.pausedLeft !== null) this.pausedLeft += 60; else this.deadline += 60;
  }
  _pause() {
    if (this.pausedLeft !== null) {
      this.deadline = this.now() + this.pausedLeft;
      this.pausedLeft = null;
    } else if (this.deadline !== null) this.pausedLeft = this._left();
    else return "Teraz zegar nie biegnie";
  }
  _remove(data) {
    const p = this._byN(data.n);
    if (!p) return "Nie ma takiego gracza";
    if (this.phase === "lobby") { this._forget(p, "removed"); return; }
    p.left = true;                               // nie wróci w następnej grze
    if (!p.alive || this.phase === "end") return;
    p.alive = false;
    p.pick = null; p.confirmed = false;
    if (this._checkEnd()) { this.event = { type: "left", name: p.name, role: p.role }; return; }
    let cleared = false;
    for (const q of this._alive()) if (q.pick === p.n) { q.pick = null; q.confirmed = false; cleared = true; }
    if (cleared) {                               // daj czas na ponowny wybór
      if (this.pausedLeft !== null) this.pausedLeft = Math.max(this.pausedLeft, REMOVE_MIN_SECONDS);
      else this.deadline = Math.max(this.deadline, this.now() + REMOVE_MIN_SECONDS);
    }
    this.tick();
    this.notice = `${p.name} wychodzi z gry`;
  }
  _forget(p, reason) {
    const key = [...this.players].find(([, q]) => q === p)[0];
    this.players.delete(key);
    this.gone.set(key, reason);
  }
  _claim(data) { return [...this.claims].find(([, c]) => c.id === data.id && !c.key) || [null, null]; }
  _approve(data) {
    const [, c] = this._claim(data), p = c && this._byN(c.n);
    if (!p) return "Ta prośba jest nieaktualna";
    this._forget(p, "taken");
    c.key = secretToken();
    p.seen = null;
    this.players.set(c.key, p);
    this.notice = `${p.name} wraca do gry z innego telefonu`;
  }
  _deny(data) {
    const [code] = this._claim(data);
    if (code) this.claims.delete(code);
  }
  _newGame() {
    for (const p of this._all()) {
      if (p.left) this._forget(p, "removed");
      else Object.assign(p, { alive: true, role: null, pick: null, confirmed: false, last: null, checks: [] });
    }
    this.claims.clear();
    this._reset();
  }

  // ------------------------------------------------- co wolno komu zobaczyć
  // Lista graczy. Rola tylko zmarłych, chyba że seeAll.
  _public(seeAll) {
    return this._all().map(p => {
      const q = { n: p.n, name: p.name, alive: p.alive };
      if (p.role && (seeAll || !p.alive)) q.role = p.role;
      return q;
    });
  }
  _common(seeAll) {
    return { phase: this.phase, night: this.night, left: this._left(), paused: this.pausedLeft !== null,
             event: this.event, winner: this.winner, players: this._public(seeAll || this.phase === "end") };
  }
  viewHost() {
    const v = this._common(false);
    for (const q of v.players) q.online = this._online(this._byN(q.n));   // telefonom to niepotrzebne
    v.notice = this.notice;
    v.claims = [...this.claims.values()].filter(c => !c.key).map(c => ({ id: c.id, name: c.name }));
    if (this.phase === "roles" || this.phase === "vote") {   // w nocy celowo nic: ile osób działało, jest tajne
      v.voted = this._alive().filter(p => p.confirmed).length;
      v.voters = this._alive().length;
    }
    if (this.phase === "lobby") {
      v.settings = { ...this.settings };
      v.roles = this._roles();
      v.problem = this._startProblem();
    }
    return v;
  }
  viewPlayer(key) {
    const p = this.players.get(key);
    if (!p) return { gone: this.gone.get(key) || "unknown" };
    const v = this._common(!p.alive);
    const { n, name, alive, role, pick, confirmed, checks } = p;
    const me = { n, name, alive, role, pick, confirmed, checks, mates: [] };
    const nameOf = m => { const t = this._byN(m); return t && t.name; };
    if (role === "mafia") for (const q of this._all()) if (q.role === "mafia" && q !== p)
      me.mates.push({ name: q.name, alive: q.alive, pick: this.phase === "night" ? nameOf(q.pick) : null });
    me.last = role === "doctor" ? nameOf(p.last) : null;
    v.me = me;
    return v;
  }
}

if (typeof module !== "undefined") module.exports = { Game, defaultRoles };   // tylko dla testów w Node
