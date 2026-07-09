const DATA_URL = './euromillions_2016-2025.json';

const generateBtn = document.getElementById('generateBtn');
const copyBtn = document.getElementById('copyBtn');
const loader = document.getElementById('loader');
const labelDate = document.querySelector('.date');
const message = document.querySelector('.message');
const modeSelect = document.getElementById('mode');
const excludeInput = document.getElementById('excludeN');
const euroCard = document.getElementById('euromillionsCard');
const lottoCard = document.getElementById('lottoCard');
const euroNumbersContainer = document.getElementById('euroNumbers');
const euroStarsContainer = document.getElementById('euroStars');
const lottoNumbersContainer = document.getElementById('lottoNumbers');

const defaultMessage = 'Les numéros sont générés aléatoirement. Jouez avec responsabilité.';
let lastResults = null;
let messageTimeout = null;
let draws = [];
let frequencies = null;

const gameConfig = {
  euro: { main: { min: 1, max: 50, count: 5 }, stars: { min: 1, max: 12, count: 2 } },
  lotto: { main: { min: 1, max: 45, count: 6 } },
};

function getRandomInteger(min, max) {
  const range = max - min + 1;

  if (window.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / range) * range;
    let value;

    do {
      window.crypto.getRandomValues(values);
      value = values[0];
    } while (value >= limit);

    return min + (value % range);
  }

  return Math.floor(Math.random() * range) + min;
}

function getUniqueNumbers(min, max, count, excludeSet = new Set()) {
  const numbers = new Set();
  const availableCount = max - min + 1 - excludeSet.size;

  if (availableCount < count) {
    return getUniqueNumbers(min, max, count);
  }

  while (numbers.size < count) {
    const value = getRandomInteger(min, max);
    if (!excludeSet.has(value)) {
      numbers.add(value);
    }
  }

  return [...numbers].sort((a, b) => a - b);
}

function getWeightedNumbers(min, max, count, weightsMap, excludeSet = new Set()) {
  const pool = [];

  for (let value = min; value <= max; value += 1) {
    if (!excludeSet.has(value)) {
      const weight = (weightsMap.get(value) || 0) + 1;
      for (let index = 0; index < weight; index += 1) {
        pool.push(value);
      }
    }
  }

  const numbers = new Set();
  while (numbers.size < count && pool.length > 0) {
    const index = getRandomInteger(0, pool.length - 1);
    const value = pool[index];
    numbers.add(value);

    for (let poolIndex = pool.length - 1; poolIndex >= 0; poolIndex -= 1) {
      if (pool[poolIndex] === value) {
        pool.splice(poolIndex, 1);
      }
    }
  }

  if (numbers.size < count) {
    const extraNumbers = getUniqueNumbers(min, max, count - numbers.size, new Set([...excludeSet, ...numbers]));
    extraNumbers.forEach((value) => numbers.add(value));
  }

  return [...numbers].sort((a, b) => a - b);
}

function computeFrequencies(history) {
  const numbers = new Map();
  const stars = new Map();

  history.forEach((draw) => {
    draw.numbers.forEach((value) => numbers.set(value, (numbers.get(value) || 0) + 1));
    draw.stars.forEach((value) => stars.set(value, (stars.get(value) || 0) + 1));
  });

  return { numbers, stars };
}

async function loadHistory() {
  if (draws.length > 0) {
    return;
  }

  const response = await fetch(DATA_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Historique indisponible (${response.status})`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('Format historique inattendu');
  }

  draws = data
    .filter((draw) => draw?.date && Array.isArray(draw.numbers) && Array.isArray(draw.stars))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  frequencies = computeFrequencies(draws);
}

function getRecentExclusions(count) {
  const numbers = new Set();
  const stars = new Set();
  const recentDraws = draws.slice(0, Math.min(count, draws.length));

  recentDraws.forEach((draw) => {
    draw.numbers.forEach((value) => numbers.add(value));
    draw.stars.forEach((value) => stars.add(value));
  });

  return { numbers, stars };
}

function renderBallList(container, numbers, className) {
  const fragment = document.createDocumentFragment();

  numbers.forEach((value, index) => {
    const ball = document.createElement('span');
    ball.className = `ball ${className}`;
    ball.textContent = String(value).padStart(2, '0');
    ball.style.animationDelay = `${index * 35}ms`;
    fragment.appendChild(ball);
  });

  container.replaceChildren(fragment);
}

function updateDate() {
  const now = new Date();
  labelDate.textContent = now.toLocaleString('fr-BE', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
}

function setLoader(visible) {
  loader.classList.toggle('hidden', !visible);
}

function getSelectedGame() {
  return document.querySelector('input[name="gameType"]:checked').value;
}

function getMode() {
  return modeSelect.value;
}

function getExcludeCount() {
  return Math.max(1, Number.parseInt(excludeInput.value || '10', 10));
}

async function generateEuroMillions() {
  const mode = getMode();
  const config = gameConfig.euro;
  let excludedNumbers = new Set();
  let excludedStars = new Set();

  if (mode !== 'random') {
    await loadHistory();
  }

  if (mode === 'excludeRecent') {
    const exclusions = getRecentExclusions(getExcludeCount());
    excludedNumbers = exclusions.numbers;
    excludedStars = exclusions.stars;
  }

  const main =
    mode === 'weighted'
      ? getWeightedNumbers(config.main.min, config.main.max, config.main.count, frequencies.numbers, excludedNumbers)
      : getUniqueNumbers(config.main.min, config.main.max, config.main.count, excludedNumbers);
  const stars =
    mode === 'weighted'
      ? getWeightedNumbers(config.stars.min, config.stars.max, config.stars.count, frequencies.stars, excludedStars)
      : getUniqueNumbers(config.stars.min, config.stars.max, config.stars.count, excludedStars);

  renderBallList(euroNumbersContainer, main, 'main');
  renderBallList(euroStarsContainer, stars, 'star');

  return { label: 'EuroMillions', main, stars, mode };
}

function generateLotto() {
  const config = gameConfig.lotto.main;
  const main = getUniqueNumbers(config.min, config.max, config.count);

  renderBallList(lottoNumbersContainer, main, 'main');

  return { label: 'Lotto', main };
}

function updateVisibility(selectedGame) {
  euroCard.classList.toggle('hidden', selectedGame === 'lotto');
  lottoCard.classList.toggle('hidden', selectedGame === 'euro');
}

function updateEuroModeAvailability(selectedGame) {
  const euroDisabled = selectedGame === 'lotto';
  modeSelect.disabled = euroDisabled;
  excludeInput.disabled = euroDisabled || modeSelect.value !== 'excludeRecent';
}

function updateMessage(text, isTemporary = false) {
  message.textContent = text;
  clearTimeout(messageTimeout);

  if (isTemporary) {
    messageTimeout = setTimeout(() => {
      message.textContent = defaultMessage;
    }, 2400);
  }
}

async function generateCombination() {
  const selectedGame = getSelectedGame();
  updateDate();
  updateVisibility(selectedGame);
  updateEuroModeAvailability(selectedGame);

  const results = {};

  if (selectedGame === 'both' || selectedGame === 'euro') {
    results.euro = await generateEuroMillions();
  }

  if (selectedGame === 'both' || selectedGame === 'lotto') {
    results.lotto = generateLotto();
  }

  lastResults = results;
  copyBtn.disabled = false;
  updateMessage('Combinaison prête. Vous pouvez la copier.', true);
}

async function handleGenerate() {
  setLoader(true);
  copyBtn.disabled = true;
  generateBtn.disabled = true;
  generateBtn.textContent = 'Tirage...';

  try {
    await generateCombination();
  } catch (error) {
    console.error(error);
    updateMessage("Impossible d'utiliser l'historique. Mode aléatoire appliqué.", true);
    modeSelect.value = 'random';
    await generateCombination();
  } finally {
    setLoader(false);
    generateBtn.disabled = false;
    generateBtn.textContent = 'Générer';
  }
}

function formatClipboardText() {
  if (!lastResults) {
    return '';
  }

  const lines = [];
  if (lastResults.euro) {
    lines.push(`EuroMillions : ${lastResults.euro.main.join(' ')} + ${lastResults.euro.stars.join(' ')}`);
  }
  if (lastResults.lotto) {
    lines.push(`Lotto : ${lastResults.lotto.main.join(' ')}`);
  }

  return lines.join('\n');
}

async function copyResults() {
  const text = formatClipboardText();
  if (!text) {
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    updateMessage('Résultats copiés dans le presse-papiers.', true);
  } catch (error) {
    updateMessage('Impossible de copier automatiquement. Sélectionnez et copiez manuellement.', true);
  }
}

function init() {
  generateBtn.addEventListener('click', handleGenerate);
  copyBtn.addEventListener('click', copyResults);
  modeSelect.addEventListener('change', () => updateEuroModeAvailability(getSelectedGame()));
  document.querySelectorAll('input[name="gameType"]').forEach((input) => {
    input.addEventListener('change', () => updateEuroModeAvailability(getSelectedGame()));
  });
  handleGenerate();
}

init();
