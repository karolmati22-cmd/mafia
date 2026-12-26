// Rysunki do gry, narysowane jako SVG (figury opisane tekstem), więc są ostre na każdym ekranie
// i nie trzeba ich pobierać z internetu. Użycie:  picture("mafia")  zwraca gotowy element.
//
// TAJNOŚĆ RÓL: karty ról mają tę samą ramkę, tło i podobną jasność. Dzięki temu blask telefonu
// podczas podglądania nie zdradza roli. Nie dawaj rolom różnych kolorów tła.
// Sylwetki w oknach zależą tylko od numeru gracza, nigdy od roli.

const INK = "#140a0f", COAT = "#2b1720", COAT2 = "#46232e", BLOOD = "#c4202f", LAMP = "#efb243",
      BONE = "#f5e6c8", SKIN = "#e0a873", SHADE = "#7d3f37";

// Promienie za postacią na karcie
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const at = a => `${(100 + 260 * Math.cos(a)).toFixed(1)} ${(120 + 260 * Math.sin(a)).toFixed(1)}`;
  const a = i * Math.PI / 6;
  return `<path d="M100 120L${at(a)}L${at(a + Math.PI / 12)}Z" fill="#a51b29"/>`;
}).join("");

// Karta w ramce; w środku postać
const card = inside => ["0 0 200 240", `
  <clipPath id="card"><rect x="8" y="8" width="184" height="224" rx="6"/></clipPath>
  <rect width="200" height="240" rx="10" fill="${LAMP}"/>
  <rect x="4" y="4" width="192" height="232" rx="8" fill="${INK}"/>
  <g clip-path="url(#card)"><rect width="200" height="240" fill="#7d1420"/>${RAYS}
  <circle cx="100" cy="104" r="74" fill="${LAMP}"/>${inside}</g>
  <path d="M14 34V14H34M166 14H186V34M186 206V226H166M34 226H14V206" fill="none" stroke="${LAMP}" stroke-width="2.5"/>`];

// Twarz oświetlona z lewej, prawa połowa w cieniu
const FACE = `<path d="M84 140h32v34H84z" fill="${SHADE}"/>
  <path d="M70 92c0 34 8 60 30 60s30-26 30-60z" fill="${SKIN}"/>
  <path d="M104 92h26c0 34-8 60-30 60v-28l8-6-6-14z" fill="${SHADE}"/>`;
const EYES = `<path d="M79 106q7-5 13 0-6 4-13 0zM109 106q7-5 13 0-6 4-13 0z" fill="${INK}"/>`;
const FEDORA = `<path d="M46 92c30-15 78-15 108 0-20 13-88 13-108 0z" fill="${INK}"/>
  <path d="M66 86c-2-34 6-50 20-50 7 0 9 5 14 5s7-5 14-5c14 0 22 16 20 50-20-6-48-6-68 0z" fill="${COAT}"/>
  <path d="M66 86c-1-6-1-10-1-15 20-7 50-7 70 0 0 5 0 9-1 15-20-6-48-6-68 0z" fill="${BLOOD}"/>`;
const coat = (main, lapel) => `<path d="M16 240c2-46 20-60 62-74l22 20 22-20c42 14 60 28 62 74z" fill="${main}"/>
  <path d="M82 163l18 26 18-26 8 6-26 71-26-71z" fill="${BONE}"/>
  <path d="M80 164l-20 12 6 18-10 6 40 40h8l-28-70zM120 164l20 12-6 18 10 6-40 40h-8l28-70z" fill="${lapel}"/>`;
const TIE = `<path d="M94 184h12l-3 9 7 47H90l7-47z" fill="${BLOOD}"/>`;

// Postać w kapeluszu, widziana jako cień
const shadowMan = (x, y, size, color) => `<g transform="translate(${x} ${y}) scale(${size})">
  <path d="M-62 150c0-52 14-64 48-76V56h28v18c34 12 48 24 48 76z" fill="${color}"/>
  <path d="M-23 20h46c2 26-8 46-23 46s-25-20-23-46z" fill="${color}"/>
  <path d="M-46 22c26-12 66-12 92 0-22 10-70 10-92 0zM-27 15c-3-30 5-43 16-43 6 0 7 4 11 4s5-4 11-4c11 0 19 13 16 43-16-5-38-5-54 0z" fill="${color}"/></g>`;

const HATS = [
  '<path d="M22 27c12-7 44-7 56 0-8 6-48 6-56 0z"/><path d="M34 24C32 8 37 3 43 3c4 0 4 2 7 2s3-2 7-2c6 0 11 5 9 21z"/>',        // kapelusz
  '<path d="M34 27C31 12 62 6 68 20l10 7c-12 2-32-2-44 0z"/>',                                                                    // kaszkiet
  '<path d="M27 25q23-6 46 0-23 7-46 0z"/><path d="M36 24C35 5 65 5 64 24z"/>',                                                  // melonik
  '<path d="M28 25q22-5 44 0-22 7-44 0z"/><path d="M37 24L35 1h30l-2 23z"/>',                                                    // cylinder
  '<path d="M14 25c14-7 58-9 72 2-16 5-58 6-72-2z"/><path d="M36 23C35 9 42 7 50 7s15 2 14 16z"/>',                              // szerokie rondo
  '<path d="M34 34C31 9 40 6 50 6s19 3 16 28l5 3q-21-7-42 0z"/>',                                                                // głęboki kapelusz
];
const PEOPLE = '<path d="M38 24h24c1 15-4 24-12 24s-13-9-12-24zM44 42h12v8H44z"/><path d="M12 72c1-16 12-20 32-25h12c20 5 31 9 32 25z"/>';

const HERO = `<circle cx="160" cy="112" r="104" fill="${LAMP}"/><circle cx="160" cy="112" r="88" fill="#f6c566"/>
  <path d="M0 236V150h26v-26h30v40h22v-22h20v94zM320 236V140h-24v-30h-34v52h-20v-14h-22v88z" fill="#4a1822"/>
  ${shadowMan(84, 104, .9, COAT2)}${shadowMan(236, 104, .9, COAT2)}${shadowMan(160, 86, 1.08, INK)}
  <path d="M134 98c16-6 36-6 52 0v5c-16-5-36-5-52 0z" fill="${BLOOD}"/>
  <path d="M148 168l12 14 12-14 5 4-17 64-17-64z" fill="${BONE}"/><path d="M156 180h8l5 56h-18z" fill="${BLOOD}"/>
  <path d="M170 146l22 5" stroke="${BONE}" stroke-width="4"/><circle cx="194" cy="151.500" r="3.500" fill="#ff6a3c"/>
  <path class="smoke" d="M198 146c10-12-8-20 4-34s-6-20 4-34" fill="none" stroke="${BONE}" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;

// nazwa -> [viewBox, zawartość]
const PICTURES = {
  hero: ["0 0 320 236", HERO],
  mafia: card(`${coat(COAT, COAT2)}${TIE}${FACE}${EYES}
    <path d="M70 92h60v6c-20-6-40-6-60 0z" fill="${INK}" opacity=".55"/>
    <path d="M76 101l17 3M124 101l-17 3" stroke="${INK}" stroke-width="3"/>
    <path d="M89 131q11-5 23 0" fill="none" stroke="${INK}" stroke-width="3"/>
    <path d="M110 131l30 8" stroke="#5b2f1b" stroke-width="7"/><circle cx="141" cy="139.300" r="4" fill="#ff6a3c"/>
    <path d="M147 134c12-12-8-22 5-36s-5-20 5-34" fill="none" stroke="${BONE}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    ${FEDORA}<path d="M50 196l12 6 12-6v13H50z" fill="${BONE}"/>`),
  detective: card(`${coat("#6b4a2e", "#8a633c")}${TIE}${FACE}${EYES}
    <path d="M90 132q10 4 20 0" fill="none" stroke="${INK}" stroke-width="3"/>${FEDORA}
    <path d="M140 134l26 48" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>
    <circle cx="124" cy="110" r="25" fill="${BONE}" stroke="${INK}" stroke-width="7"/>
    <path d="M104 111q20-19 40 0-20 17-40 0z" fill="#fff" stroke="${INK}" stroke-width="2.500"/><circle cx="124" cy="110" r="8" fill="${INK}"/>
    <circle cx="121" cy="107" r="2.500" fill="#fff"/>
    <path d="M150 178c10-9 24-6 28 5l-2 57h-30z" fill="${SKIN}"/><path d="M148 188h29M148 198h29" stroke="${SHADE}" stroke-width="2.500"/>`),
  doctor: card(`${coat("#cdbb9f", "#e4d5b8")}${TIE}${FACE}${EYES}
    <path d="M68 96c-4-40 12-52 32-52s36 12 32 52c-5-8-6-16-8-22-16 4-34 4-48 0-2 6-3 14-8 22z" fill="${COAT}"/>
    <path d="M68 84q32-14 64 0v7q-32-14-64 0z" fill="${INK}"/><circle cx="100" cy="72" r="15" fill="${BONE}" stroke="${INK}" stroke-width="4"/><circle cx="100" cy="72" r="4" fill="${INK}"/>
    <path d="M84 126q8-7 16-1 8-6 16 1-8 5-16 1-8 4-16-1z" fill="${INK}"/><path d="M92 137q8 4 16 0" fill="none" stroke="${INK}" stroke-width="2.500"/>
    <path d="M72 168c-6 30 0 46 18 46s26-14 38-46" fill="none" stroke="${INK}" stroke-width="5"/><circle cx="90" cy="216" r="9" fill="${INK}"/><circle cx="90" cy="216" r="4" fill="${BONE}"/>
    <path d="M144 196h8v-8h9v8h8v9h-8v8h-9v-8h-8z" fill="${BLOOD}"/>`),
  citizen: card(`${coat("#5a3a33", "#74493c")}${FACE}${EYES}
    <path d="M90 132q10 6 20 0" fill="none" stroke="${INK}" stroke-width="3"/>
    <path d="M70 158c18 12 42 12 60 0l8 14c-22 16-54 16-76 0z" fill="${BLOOD}"/><path d="M116 172l20-4 6 44-18 3z" fill="#a01825"/>
    <path d="M64 92c-6-38 16-50 44-48 22 1 34 14 34 34l14 12c-20 6-34-6-54-3-16 2-26 6-38 5z" fill="${COAT2}"/>
    <path d="M66 84c22-12 48-13 76-6l14 12c-20 6-34-6-54-3-16 2-26 6-38 5z" fill="${INK}"/>
    <g transform="rotate(-7 74 214)"><path d="M26 186h92v64H26z" fill="${BONE}"/><path d="M33 194h78v9H33z" fill="${INK}"/>
    <path d="M33 211h34M33 218h34M33 225h34M33 232h34M77 211h34v26H77z" stroke="${SHADE}" stroke-width="2.500" fill="none"/></g>`),
  // Rewers karty: taki sam dla każdego gracza
  back: card(`<rect width="200" height="240" fill="#7d1420"/>${RAYS}
    <path d="M100 44l58 76-58 76-58-76z" fill="${INK}" stroke="${LAMP}" stroke-width="3"/>
    <g transform="translate(100 118) scale(.72)"><path d="M-46 22c26-12 66-12 92 0-22 10-70 10-92 0z" fill="${LAMP}"/>
    <path d="M-27 15c-3-30 5-43 16-43 6 0 7 4 11 4s5-4 11-4c11 0 19 13 16 43-16-5-38-5-54 0z" fill="${LAMP}"/>
    <path d="M-28 15l-.500-9c18-6 39-6 57 0l-.500 9c-16-5-40-5-56 0z" fill="${BLOOD}"/></g>`),
  // Kapelusz z dziurami po kulach: dla graczy, którzy odpadli
  hat: ["0 0 240 150", `<ellipse cx="120" cy="128" rx="104" ry="14" fill="#000" opacity=".45"/>
    <path d="M10 108c40-26 180-26 220 0-36 28-184 28-220 0z" fill="${COAT2}"/>
    <path d="M56 98C50 38 66 12 92 12c14 0 18 9 28 9s14-9 28-9c26 0 42 26 36 86-38-12-90-12-128 0z" fill="#6a3542"/>
    <path d="M56 98c-1-9-1-16 0-24 40-12 88-12 128 0 1 8 1 15 0 24-38-12-90-12-128 0z" fill="${BLOOD}"/>
    <g fill="${INK}" stroke="${LAMP}" stroke-width="2"><circle cx="92" cy="44" r="6"/><circle cx="146" cy="52" r="6"/><circle cx="120" cy="36" r="6"/></g>`],
  // Spokojny poranek: nikt nie zginął
  sunrise: ["0 0 240 150", `<clipPath id="sun"><rect width="240" height="150" rx="6"/></clipPath><g clip-path="url(#sun)">
    <rect width="240" height="150" fill="#8e1f28"/><circle cx="120" cy="112" r="92" fill="#c4442f"/><circle cx="120" cy="112" r="68" fill="#e07c37"/>
    <circle cx="120" cy="112" r="44" fill="#f6c566"/><path d="M0 150V92h24V72h26v34h16V84h12v-14h6v14h12v34h22v-20h26v14h14V62l12-14 12 14v36h16V80h24v26h18v44z" fill="${INK}"/></g>`],
};

function svg(viewBox, inside, cls) {              // inside to zawsze nasz rysunek, nigdy tekst od gracza
  const e = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  e.setAttribute("viewBox", viewBox);
  e.setAttribute("aria-hidden", "true");
  if (cls) e.setAttribute("class", cls);
  e.innerHTML = inside;
  return e;
}
const picture = (name, cls) => svg(...PICTURES[name], cls);
const person = n => svg("0 0 100 72", PEOPLE + HATS[n % HATS.length], "person");

// Wkłada rysunek do ramki tylko wtedy, gdy ma być inny niż teraz (inaczej animacje zaczynałyby się od nowa).
function showPicture(box, name) {
  box.hidden = !name;
  if (box.dataset.name === (name || "")) return;
  box.dataset.name = name || "";
  box.replaceChildren(...(name ? [picture(name)] : []));
}

// Tło ekranu gry: miasto z księżycem i latarnią. Kolory nieba ustawia CSS (noc i dzień).
function cityScene() {
  let seed = 7;                                   // zawsze to samo miasto
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const row = (cls, base, low, high, lights) => {
    let x = -20, d = `M-20 900`, dots = "";
    while (x < 1620) {
      const w = 60 + rnd() * 90, y = base - low - rnd() * (high - low);
      const roof = rnd();
      d += `V${y.toFixed(0)}`;
      if (roof < .25) d += `h${(w * .3).toFixed(0)}v-22h${(w * .4).toFixed(0)}v22`;                                 // nadbudówka
      else if (roof < .4) d += `h${(w * .45).toFixed(0)}v-46h4v46`;                                                 // maszt
      else if (roof < .5) d += `l${(w / 2).toFixed(0)}-34 ${(w / 2).toFixed(0)} 34`;                                 // szpic
      d += `H${(x + w).toFixed(0)}`;
      if (lights) for (let wy = y + 22; wy < base - 30; wy += 30) for (let wx = x + 12; wx < x + w - 14; wx += 20)
        if (rnd() < .16) dots += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="8" height="13"/>`;
      x += w;
    }
    return `<path class="${cls}" d="${d}V900Z"/><g class="lights">${dots}</g>`;
  };
  const e = svg("0 0 1600 900", `
    <circle class="halo" cx="1290" cy="138" r="150"/><circle class="moon" cx="1290" cy="138" r="86"/>
    ${row("far", 900, 330, 560, false)}${row("near", 900, 170, 400, true)}
    <path class="cone" d="M128 372L-60 900H330L160 372z"/>
    <path class="post" d="M140 900V350M140 360h-0M126 372h36l-6-34h-24zM132 334l12-14 12 14" stroke-width="7"/>
    <rect class="bulb" x="134" y="343" width="20" height="25"/>`, "scene");
  e.setAttribute("preserveAspectRatio", "xMidYMax slice");
  return e;
}
