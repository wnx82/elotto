const generateBtn = document.getElementById('generateBtn');
const copyBtn = document.getElementById('copyBtn');
const loader = document.getElementById('loader');
const labelDate = document.querySelector('.date');
const message = document.querySelector('.message');
const euroCard = document.getElementById('euromillionsCard');
const lottoCard = document.getElementById('lottoCard');
const euroNumbersContainer = document.getElementById('euroNumbers');
const euroStarsContainer = document.getElementById('euroStars');
const lottoNumbersContainer = document.getElementById('lottoNumbers');

const defaultMessage = 'Les numéros sont générés aléatoirement. Jouez avec responsabilité.';
let lastResults = null;
let messageTimeout = null;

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

  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getUniqueNumbers(min, max, count) {
  const numbers = new Set();
  while (numbers.size < count) {
    numbers.add(getRandomInteger(min, max));
  }
  return [...numbers].sort((a, b) => a - b);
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
  labelDate.textContent = now.toLocaleString('fr-FR', {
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

function renderEuroMillions() {
  const main = getUniqueNumbers(gameConfig.euro.main.min, gameConfig.euro.main.max, gameConfig.euro.main.count);
  const stars = getUniqueNumbers(gameConfig.euro.stars.min, gameConfig.euro.stars.max, gameConfig.euro.stars.count);

  renderBallList(euroNumbersContainer, main, 'main');
  renderBallList(euroStarsContainer, stars, 'star');

  return { label: 'EuroMillions', main, stars };
}

function renderLotto() {
  const main = getUniqueNumbers(gameConfig.lotto.main.min, gameConfig.lotto.main.max, gameConfig.lotto.main.count);

  renderBallList(lottoNumbersContainer, main, 'main');

  return { label: 'Lotto', main };
}

function updateVisibility(selectedGame) {
  euroCard.classList.toggle('hidden', selectedGame === 'lotto');
  lottoCard.classList.toggle('hidden', selectedGame === 'euro');
}

function updateMessage(text, isTemporary = false) {
  message.textContent = text;
  clearTimeout(messageTimeout);

  if (isTemporary) {
    messageTimeout = setTimeout(() => {
      message.textContent = defaultMessage;
    }, 2200);
  }
}

function generateCombination() {
  const selectedGame = getSelectedGame();
  updateDate();
  updateVisibility(selectedGame);

  const results = {};

  if (selectedGame === 'both' || selectedGame === 'euro') {
    results.euro = renderEuroMillions();
  }

  if (selectedGame === 'both' || selectedGame === 'lotto') {
    results.lotto = renderLotto();
  }

  lastResults = results;
  copyBtn.disabled = false;
  updateMessage('Combinaison prête. Vous pouvez la copier.', true);
}

function handleGenerate() {
  setLoader(true);
  copyBtn.disabled = true;
  generateBtn.disabled = true;
  generateBtn.textContent = 'Tirage...';

  setTimeout(() => {
    generateCombination();
    setLoader(false);
    generateBtn.disabled = false;
    generateBtn.textContent = 'Générer';
  }, 250);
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
  generateCombination();
}

init();
