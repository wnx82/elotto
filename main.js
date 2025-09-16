// ---- CONFIG ----
const DATA_URL = "./euromillions_2016-2025.json"; // Mets le JSON au même niveau que ta page
const EUR_MIN = 1, EUR_MAX = 50, EUR_COUNT = 5;
const STAR_MIN = 1, STAR_MAX = 12, STAR_COUNT = 2;

console.log("EuroMillions & Lotto (amélioré par historique)");

// ---- DOM ----
const button = document.querySelector("button");
const numerosEur = document.querySelector(".numerosEur");
const numerosEurCompl = document.querySelector(".numerosEurCompl");
const numerosLotto = document.querySelector(".numerosLotto");
const loader = document.querySelector(".loader");
const labeldate = document.querySelector(".date");
const selectMode = document.querySelector("#mode");
const inputExcludeN = document.querySelector("#excludeN");

// Sécurité si l’HTML n’a pas (encore) ces éléments
if (!selectMode || !inputExcludeN) {
  console.warn("Astuce: ajoutez le <select id='mode'> et <input id='excludeN'> pour débloquer tous les modes.");
}

loader && (loader.style.display = "none");
button?.addEventListener("click", onGenerateClick);

// ---- État ----
let draws = [];           // historique complet {date, numbers[5], stars[2]}
let freq = null;          // {numbers: Map, stars: Map}
let latest = null;        // dernier tirage

// ---- Utils ----
const fmtDate = (d = new Date()) =>
  d.toLocaleDateString("fr-BE", { day: "2-digit", month: "2-digit", year: "numeric" });

const rngInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function pickUnique(count, min, max, excludeSet = new Set()) {
  const picked = new Set();
  while (picked.size < count) {
    const n = rngInt(min, max);
    if (!picked.has(n) && !excludeSet.has(n)) picked.add(n);
  }
  return Array.from(picked).sort((a, b) => a - b);
}

function weightedPickUnique(count, min, max, weightsMap, excludeSet = new Set()) {
  // Construit une roue de probabilités proportionnelles aux fréquences observées (+1 lissage)
  const pool = [];
  for (let n = min; n <= max; n++) {
    if (excludeSet.has(n)) continue;
    const w = (weightsMap.get(n) || 0) + 1;
    for (let k = 0; k < w; k++) pool.push(n);
  }
  const picked = new Set();
  while (picked.size < count && pool.length) {
    const idx = rngInt(0, pool.length - 1);
    const val = pool[idx];
    picked.add(val);
    // Retire toutes les occurrences pour éviter un doublon
    for (let i = pool.length - 1; i >= 0; i--) if (pool[i] === val) pool.splice(i, 1);
  }
  // Si jamais la pool est vide (forte exclusion), complète au hasard
  if (picked.size < count) {
    const extra = pickUnique(count - picked.size, min, max, new Set([...excludeSet, ...picked]));
    extra.forEach(n => picked.add(n));
  }
  return Array.from(picked).sort((a, b) => a - b);
}

function dedupe(arr) {
  return [...new Set(arr)];
}

// ---- Affichage ----
function renderSet(el, arr) {
  if (!el) return;
  el.innerHTML = arr.map(n => `<span class="chip">${n}</span>`).join(" ");
}

function setLoading(isLoading) {
  if (!loader) return;
  loader.style.display = isLoading ? "flex" : "none";
}

// ---- Chargement de l’historique ----
async function loadHistory() {
  setLoading(true);
  try {
    const res = await fetch(DATA_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!Array.isArray(json)) throw new Error("Format JSON inattendu (array attendu).");
    // Tri décroissant par date pour être sûr que l’index 0 soit le plus récent
    draws = json
      .filter(d => d && d.date && Array.isArray(d.numbers) && Array.isArray(d.stars))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    latest = draws[0] ?? null;
    freq = computeFrequencies(draws);

    // Affiche la date du jour & le dernier tirage connu
    if (labeldate) labeldate.textContent = fmtDate(new Date());
    if (latest) {
      console.log("Dernier tirage connu:", latest);
      // Option : affiche le dernier tirage en “fantôme” (placeholder)
      numerosEur?.setAttribute("title", `Dernier: ${latest.numbers.join(", ")}`);
      numerosEurCompl?.setAttribute("title", `Étoiles: ${latest.stars.join(", ")}`);
    }
  } catch (e) {
    console.error("Erreur de chargement de l’historique:", e);
    alert("Impossible de charger l’historique des tirages. Vérifie le chemin du fichier JSON.");
  } finally {
    setLoading(false);
  }
}

function computeFrequencies(allDraws) {
  const nMap = new Map();  // 1..50
  const sMap = new Map();  // 1..12
  for (const d of allDraws) {
    for (const n of d.numbers) nMap.set(n, (nMap.get(n) || 0) + 1);
    for (const s of d.stars)   sMap.set(s, (sMap.get(s) || 0) + 1);
  }
  return { numbers: nMap, stars: sMap };
}

function topKFromMap(m, k, ascending = false) {
  const arr = [...m.entries()];
  arr.sort((a, b) => ascending ? a[1] - b[1] : b[1] - a[1]);
  return arr.slice(0, k).map(([val]) => val);
}

// ---- Génération EuroMillions (3 modes) ----
function generateEuroMillions(mode = "random", excludeLastN = 10) {
  const excludeNumbers = new Set();
  const excludeStars = new Set();

  if (mode === "excludeRecent" && draws.length) {
    const slice = draws.slice(0, Math.min(excludeLastN, draws.length));
    slice.forEach(d => {
      d.numbers.forEach(n => excludeNumbers.add(n));
      d.stars.forEach(s => excludeStars.add(s));
    });
  }

  let nums, stars;
  switch (mode) {
    case "weighted":
      if (!freq) throw new Error("Fréquences indisponibles.");
      nums = weightedPickUnique(EUR_COUNT, EUR_MIN, EUR_MAX, freq.numbers, excludeNumbers);
      stars = weightedPickUnique(STAR_COUNT, STAR_MIN, STAR_MAX, freq.stars, excludeStars);
      break;
    case "excludeRecent":
      nums = pickUnique(EUR_COUNT, EUR_MIN, EUR_MAX, excludeNumbers);
      stars = pickUnique(STAR_COUNT, STAR_MIN, STAR_MAX, excludeStars);
      break;
    default:
      nums = pickUnique(EUR_COUNT, EUR_MIN, EUR_MAX);
      stars = pickUnique(STAR_COUNT, STAR_MIN, STAR_MAX);
  }
  return { numbers: nums, stars };
}

// ---- Génération Lotto (inchangé, juste modernisé) ----
function generateLotto() {
  const nums = pickUnique(6, 1, 45);
  return nums;
}

// ---- Handler principal ----
async function onGenerateClick() {
  setLoading(true);
  try {
    // Date affichée
    if (labeldate) labeldate.textContent = fmtDate(new Date());

    // S’assure que l’historique est chargé au premier clic
    if (draws.length === 0) await loadHistory();

    const mode = selectMode?.value || "random";
    const excludeN = Math.max(1, parseInt(inputExcludeN?.value || "10", 10));

    const eur = generateEuroMillions(mode, excludeN);
    renderSet(numerosEur, eur.numbers);
    renderSet(numerosEurCompl, eur.stars);

    const lotto = generateLotto();
    renderSet(numerosLotto, lotto);

    // (Facultatif) log de diagnostic
    console.log(
      `EURO (${mode}${mode==="excludeRecent" ? `, excl. ${excludeN} tirages` : ""}):`,
      `[${eur.numbers.join(", ")}]  [${eur.stars.join(", ")}]`
    );

    if (freq) {
      const hotNums = topKFromMap(freq.numbers, 5, false);
      const coldNums = topKFromMap(freq.numbers, 5, true);
      const hotStars = topKFromMap(freq.stars, 2, false);
      const coldStars = topKFromMap(freq.stars, 2, true);
      console.log("Top numéros (hot):", hotNums, " | Cold:", coldNums);
      console.log("Top étoiles (hot):", hotStars, " | Cold:", coldStars);
    }
  } catch (e) {
    console.error(e);
    alert("Une erreur est survenue lors de la génération.");
  } finally {
    setLoading(false);
  }
}

// ---- Stylisation minimaliste des “chips” (facultatif) ----
const chipStyle = document.createElement("style");
chipStyle.textContent = `
  .chip{
    display:inline-block;
    min-width:1.8em;
    padding:.2em .45em;
    border-radius:999px;
    border:1px solid #ddd;
    text-align:center;
    font-weight:600;
    font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Cantarell,"Helvetica Neue",Arial;
  }
`;
document.head.appendChild(chipStyle);

// Charge l’historique au chargement (optionnel)
loadHistory();
