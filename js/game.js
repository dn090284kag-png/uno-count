function startGame() {
  appState.targetScore = appState.startingTargetScore || 500;
  appState.status = 'playing';
  appState.rounds = [];
  appState.winnerId = null;

  saveGameState();

  showScreen('gameScreen');
  renderGameUI();
  showToast('🎮 Гру розпочато! Гарної партії!');
}

function resetToSetup(keepPlayers = false) {
  appState.targetScore = appState.startingTargetScore || 500;
  appState.status = 'setup';
  appState.rounds = [];
  appState.winnerId = null;
  if (!keepPlayers) {
    appState.players = [];
  }

  saveGameState();
  showScreen('setupScreen');
  syncTargetScoreSetup();
  renderPlayersList();
  updateStartGameButton();
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');

  if (appState.currentScreen && appState.currentScreen !== screenId) {
    appState.screenScrollPositions[appState.currentScreen] = window.scrollY;
  }
  appState.currentScreen = screenId;
  appState.screenScrollY = appState.screenScrollPositions[screenId] || 0;

  window.requestAnimationFrame(() => {
    window.scrollTo({ top: appState.screenScrollY, left: 0, behavior: 'auto' });
  });
  saveGameState();

  const btnShare = document.getElementById('btnShareGame');
  const btnNewPrompt = document.getElementById('btnNewGamePrompt');

  if (screenId === 'gameScreen') {
    btnShare.classList.remove('hidden');
    btnNewPrompt.classList.remove('hidden');
    document.getElementById('headerSubtitle').textContent = `Раунд ${appState.rounds.length + 1}`;
  } else {
    btnShare.classList.add('hidden');
    btnNewPrompt.classList.add('hidden');
    document.getElementById('headerSubtitle').textContent = 'Підрахунок балів';
  }
}

// ==========================================================================
// ВІДОБРАЖЕННЯ ІГРОВОГО ПРОЦЕСУ (LEADERBOARD & TABLE)
// ==========================================================================

function getPlayerStats() {
  const totals = {};
  const roundsWon = {};
  const burnsCount = {};
  const roundBurns = {}; // { [roundId]: { [playerId]: boolean } }

  appState.players.forEach(p => {
    totals[p.id] = 0;
    roundsWon[p.id] = 0;
    burnsCount[p.id] = 0;
  });

  appState.rounds.forEach(round => {
    roundBurns[round.id] = {};

    if (round.winnerId && roundsWon[round.winnerId] !== undefined) {
      roundsWon[round.winnerId]++;
    }
    Object.keys(round.scores).forEach(pId => {
      if (totals[pId] !== undefined) {
        totals[pId] += (round.scores[pId] || 0);

        // Якщо рівно ліміт балів - ОЧКИ ЗГОРАЮТЬ (стає 0)
        if (totals[pId] === appState.targetScore) {
          totals[pId] = 0;
          burnsCount[pId] = (burnsCount[pId] || 0) + 1;
          roundBurns[round.id][pId] = true;
        }
      }
    });
  });

  // Сортування
  const sorted = [...appState.players].map(p => ({
    ...p,
    total: totals[p.id] || 0,
    wins: roundsWon[p.id] || 0,
    burns: burnsCount[p.id] || 0,
    toBurn: appState.targetScore - (totals[p.id] || 0)
  }));

  if (appState.mode === 'penalty') {
    // У штрафному режимі чим менше очок, тим вище місце
    sorted.sort((a, b) => a.total - b.total || b.wins - a.wins);
  } else {
    // У класичному чим більше, тим краще
    sorted.sort((a, b) => b.total - a.total || b.wins - a.wins);
  }

  return { totals, roundsWon, burnsCount, roundBurns, ranked: sorted };
}

function getPlayerScoreBeforeRound(playerId, targetRoundId = null) {
  let total = 0;
  for (let r of appState.rounds) {
    if (targetRoundId && r.id === targetRoundId) {
      break;
    }
    total += (r.scores[playerId] || 0);
    if (total === appState.targetScore) {
      total = 0; // згоріло в попередньому раунді
    }
  }
  return total;
}

function renderGameUI() {
  // Мета панель
  const modeBadge = document.getElementById('gameModeBadge');
  modeBadge.textContent = appState.mode === 'penalty' ? 'Штрафні (Пенальті)' : 'Класичний';

  const limitBadge = document.getElementById('gameLimitBadge');
  limitBadge.textContent = `${appState.targetScore} б.`;

  const roundBadge = document.getElementById('currentRoundBadge');
  roundBadge.textContent = (appState.rounds.length + 1).toString();

  document.getElementById('headerSubtitle').textContent = `Раунд ${appState.rounds.length + 1}`;

  const { totals, roundsWon, roundBurns, ranked } = getPlayerStats();

  renderLeaderboard(ranked);
  renderScoreTable(totals, roundBurns);
  restoreActiveGameView();

  // Кнопка скасування раунду
  const btnUndo = document.getElementById('btnUndoRound');
  btnUndo.disabled = appState.rounds.length === 0;

  // Перевірка завершення гри
  checkGameEndCondition(ranked);
}

function renderLeaderboard(ranked) {
  const container = document.getElementById('playersLeaderboard');
  container.innerHTML = '';

  const bestScore = ranked[0] ? ranked[0].total : 0;
  const isPenalty = appState.mode === 'penalty';

  ranked.forEach((player, index) => {
    const rank = index + 1;
    const card = document.createElement('div');
    card.className = `player-card rank-${rank}`;

    // Розрахунок прогресу до ліміту
    const percent = Math.max(0, Math.min(100, Math.round((player.total / appState.targetScore) * 100)));
    let progressClass = '';
    if (isPenalty) {
      if (percent >= 85) progressClass = 'danger';
      else if (percent >= 60) progressClass = 'warn';
    } else {
      if (percent >= 80) progressClass = 'danger'; // близько до перемоги
      else if (percent >= 50) progressClass = 'warn';
    }

    if (percent >= 85 && isPenalty) {
      card.classList.add('danger');
    }

    // Медалі
    let medal = `${rank}`;
    if (rank === 1) medal = '🥇 1-е';
    else if (rank === 2) medal = '🥈 2-е';
    else if (rank === 3) medal = '🥉 3-є';
    else medal = `${rank}-е`;

    // Різниця з лідером
    let diffText = '';
    if (rank > 1) {
      const diff = Math.abs(player.total - bestScore);
      diffText = isPenalty ? `+${diff} від лідера` : `-${diff} від лідера`;
    } else {
      if (player.total < 0) {
        diffText = '🖤 Бонусний мінус! Лідер';
      } else {
        diffText = '🏆 Лідер гри';
      }
    }

    const isNegative = player.total < 0;
    const toBurn = player.toBurn;
    const isCloseToBurn = toBurn > 0 && toBurn <= 60;

    card.innerHTML = `
      <div class="card-top-row">
        <span class="card-rank-badge">${medal} місце</span>
        <div class="card-badges-group">
          ${player.burns > 0 ? `<span class="player-burns-tag" title="Очки згорали ${player.burns} разів!">🔥 ${player.burns} згорань</span>` : ''}
          <span class="player-rounds-won">Перемог: <strong>${player.wins}</strong></span>
        </div>
      </div>
      <div class="player-info-row">
        <div class="player-avatar-circle" style="background-color: ${player.color}">
          ${player.name.charAt(0).toUpperCase()}
        </div>
        <div class="player-meta">
          <div class="player-card-name" title="${escapeHtml(player.name)}">${escapeHtml(player.name)}</div>
          <div class="score-diff">${diffText}</div>
        </div>
      </div>

      <!-- Блок різниці: Ліміт - поточні бали (до згорання) -->
      <div class="burn-counter-strip ${isCloseToBurn ? 'burn-close' : ''}">
        <div class="burn-counter-left">
          <span class="burn-fire-icon">🔥</span>
          <span class="burn-caption">До згорання суми (${appState.targetScore}):</span>
        </div>
        <div class="burn-counter-val">
          <strong>${toBurn}</strong> <span class="burn-unit">б.</span>
        </div>
      </div>

      <div class="score-display-row">
        <div>
          <span class="score-big ${isNegative ? 'score-negative-text' : ''}">${player.total}</span>
          <span class="score-pts">балів</span>
        </div>
        <div class="score-diff">${isNegative ? 'В мінусі (супер!)' : `${percent}% від ліміту`}</div>
      </div>
      <div class="progress-container" title="${player.total} з ${appState.targetScore} б.">
        <div class="progress-fill ${progressClass}" style="width: ${percent}%"></div>
      </div>
    `;

    container.appendChild(card);
  });
}

function renderScoreTable(totals, roundBurns = {}) {
  const headerRow = document.getElementById('tableHeaderRow');
  const body = document.getElementById('tableBody');
  const footerRow = document.getElementById('tableFooterRow');
  const emptyState = document.getElementById('emptyTableMessage');
  const table = document.getElementById('unoScoreTable');

  // Очищення колонок гравців у шапці
  headerRow.innerHTML = `<th class="col-round">#</th>`;
  appState.players.forEach(player => {
    const th = document.createElement('th');
    th.innerHTML = `
      <div class="player-th-badge">
        <span class="player-th-dot" style="background-color: ${player.color}"></span>
        <span>${escapeHtml(player.name)}</span>
      </div>
    `;
    headerRow.appendChild(th);
  });
  headerRow.innerHTML += `<th class="col-actions">Дії</th>`;

  // Рядки раундів
  body.innerHTML = '';
  if (appState.rounds.length === 0) {
    emptyState.classList.remove('hidden');
    table.classList.add('hidden');
  } else {
    emptyState.classList.add('hidden');
    table.classList.remove('hidden');

    appState.rounds.forEach((round, rIndex) => {
      const tr = document.createElement('tr');

      let html = `<td class="col-round">Р${rIndex + 1}</td>`;

      appState.players.forEach(player => {
        const score = round.scores[player.id] !== undefined ? round.scores[player.id] : 0;
        const isWinner = round.winnerId === player.id;
        const burned = roundBurns[round.id] && roundBurns[round.id][player.id];

        if (isWinner) {
          const isBonus = score < 0;
          html += `
            <td class="cell-winner ${isBonus ? 'has-black-bonus' : ''} ${burned ? 'cell-burned' : ''}">
              <span class="cell-winner-badge" title="${burned ? `ОЧКИ ЗГОРІЛИ ДО 0! (Було рівно ${appState.targetScore})` : (isBonus ? `Переможець із бонусом чорної карти: ${score}` : 'Переможець раунду')}">
                🏆 ${score} ${burned ? '🔥 (0)' : (isBonus ? '🖤' : '')}
              </span>
            </td>
          `;
        } else {
          const isNegative = score < 0;
          html += `
            <td class="cell-score ${isNegative ? 'score-negative-cell' : ''} ${burned ? 'cell-burned' : ''}" title="${burned ? `Очки досягли рівно ${appState.targetScore} і згоріли до 0!` : ''}">
              ${burned ? `${score} 🔥 (0)` : score}
            </td>
          `;
        }
      });

      html += `
        <td class="col-actions">
          <button type="button" class="btn-table-action btn-edit-round" data-round-id="${round.id}" title="Редагувати раунд">✏️</button>
          <button type="button" class="btn-table-action btn-delete-round" data-round-id="${round.id}" title="Видалити раунд">🗑️</button>
        </td>
      `;

      tr.innerHTML = html;

      // Події редагування та видалення
      tr.querySelector('.btn-edit-round').addEventListener('click', () => {
        openEditRoundModal(round.id);
      });
      tr.querySelector('.btn-delete-round').addEventListener('click', () => {
        deleteRound(round.id);
      });

      body.appendChild(tr);
    });
  }

  // Футер: підсумки
  footerRow.innerHTML = `<th class="col-round">РАЗОМ</th>`;
  appState.players.forEach(player => {
    const total = totals[player.id] || 0;
    footerRow.innerHTML += `<td>${total}</td>`;
  });
  footerRow.innerHTML += `<th class="col-actions"></th>`;
}

function toggleTableView() {
  const cardsSec = document.getElementById('leaderboardSection');
  const tableSec = document.getElementById('scoreTableSection');
  const btnText = document.getElementById('viewModeText');
  const btnIcon = document.getElementById('viewModeIcon');

  if (appState.activeView === 'cards') {
    appState.activeView = 'table';
    cardsSec.classList.remove('hidden');
    tableSec.classList.remove('hidden');
    tableSec.scrollIntoView({ behavior: 'smooth' });
    btnText.textContent = 'Картки';
    btnIcon.textContent = '🃏';
  } else {
    appState.activeView = 'cards';
    cardsSec.classList.remove('hidden');
    tableSec.classList.add('hidden');
    cardsSec.scrollIntoView({ behavior: 'smooth' });
    btnText.textContent = 'Таблиця';
    btnIcon.textContent = '📋';
  }
  saveGameState();
}

function restoreActiveGameView() {
  const cardsSec = document.getElementById('leaderboardSection');
  const tableSec = document.getElementById('scoreTableSection');
  const btnText = document.getElementById('viewModeText');
  const btnIcon = document.getElementById('viewModeIcon');

  if (!cardsSec || !tableSec || !btnText || !btnIcon) return;

  cardsSec.classList.remove('hidden');

  if (appState.activeView === 'table') {
    tableSec.classList.remove('hidden');
    btnText.textContent = 'Картки';
    btnIcon.textContent = '🃏';
  } else {
    tableSec.classList.add('hidden');
    btnText.textContent = 'Таблиця';
    btnIcon.textContent = '📋';
  }
}

// ==========================================================================
// МОДАЛЬНЕ ВІКНО ДОДАВАННЯ / РЕДАГУВАННЯ РАУНДУ
// ==========================================================================
