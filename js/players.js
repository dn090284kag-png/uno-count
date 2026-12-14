function updateColorPickerUI() {
  const color = PLAYER_COLORS[currentColorIndex];
  const btn = document.getElementById('btnColorPicker');
  const icon = document.getElementById('playerAvatarIcon');
  btn.style.backgroundColor = color.hex;
  icon.textContent = color.icon;
}

function addNewPlayer(nameOverride = null) {
  const input = document.getElementById('newPlayerName');
  const name = (nameOverride || input.value).trim();

  if (!name) {
    showToast('Введіть ім\'я гравця!');
    input.focus();
    return;
  }

  // Перевірка на дублікати
  if (appState.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    showToast('Гравець з таким ім\'ям вже є!');
    input.focus();
    return;
  }

  if (appState.players.length >= 12) {
    showToast('Максимум 12 гравців!');
    return;
  }

  const color = PLAYER_COLORS[currentColorIndex];
  const newPlayer = {
    id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    name: name,
    color: color.hex,
    icon: color.icon
  };

  appState.players.push(newPlayer);
  saveRecentPlayer(name);

  // Наступний колір
  currentColorIndex = (currentColorIndex + 1) % PLAYER_COLORS.length;
  updateColorPickerUI();

  if (!nameOverride) {
    input.value = '';
    input.focus();
  }

  renderPlayersList();
  updateStartGameButton();
}

function removePlayer(playerId) {
  appState.players = appState.players.filter(p => p.id !== playerId);
  renderPlayersList();
  updateStartGameButton();
}

function renderPlayersList() {
  const container = document.getElementById('playersList');
  container.innerHTML = '';

  appState.players.forEach(player => {
    const item = document.createElement('div');
    item.className = 'player-item-badge';
    item.innerHTML = `
      <div class="player-item-left">
        <span class="player-dot" style="background-color: ${player.color}"></span>
        <span class="player-name-text">${escapeHtml(player.name)}</span>
      </div>
      <button type="button" class="btn-remove-player" title="Видалити" aria-label="Видалити">✕</button>
    `;

    item.querySelector('.btn-remove-player').addEventListener('click', () => {
      removePlayer(player.id);
    });

    container.appendChild(item);
  });
}

function updateStartGameButton() {
  const btn = document.getElementById('btnStartGame');
  btn.disabled = appState.players.length < 2;
  if (appState.players.length >= 2) {
    btn.innerHTML = `<span>🚀 Почати гру (${appState.players.length} гравців)</span>`;
  } else {
    btn.innerHTML = `<span>🚀 Почати гру (потрібно мін. 2 гравці)</span>`;
  }
}

function updateGameModeLabels() {
  const isPenalty = appState.mode === 'penalty';
  const label = document.getElementById('targetScoreLabel');
  if (isPenalty) {
    label.textContent = 'Ліміт штрафних балів для завершення гри:';
    document.getElementById('leaderboardHint').textContent = 'Хто набере менше — перемагає';
  } else {
    label.textContent = 'Ціль балів для перемоги:';
    document.getElementById('leaderboardHint').textContent = 'Хто перший набере потрібні очки — перемагає';
  }
}

function saveRecentPlayer(name) {
  try {
    let recent = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT_PLAYERS) || '[]');
    recent = recent.filter(n => n.toLowerCase() !== name.toLowerCase());
    recent.unshift(name);
    if (recent.length > 12) recent.pop();
    localStorage.setItem(STORAGE_KEYS.RECENT_PLAYERS, JSON.stringify(recent));
    loadRecentPlayers();
  } catch (e) {
    console.error(e);
  }
}

function loadRecentPlayers() {
  try {
    const recent = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT_PLAYERS) || '[]');
    const container = document.getElementById('recentPlayersContainer');
    const list = document.getElementById('recentPlayersList');

    if (!recent || recent.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    list.innerHTML = '';

    recent.forEach(name => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-btn';
      chip.textContent = '+ ' + name;
      chip.addEventListener('click', () => {
        addNewPlayer(name);
      });
      list.appendChild(chip);
    });
  } catch (e) {
    console.error(e);
  }
}

// ==========================================================================
// ЗАПУСК ТА ПЕРЕМИКАННЯ ЕКРАНІВ ГРИ
// ==========================================================================
