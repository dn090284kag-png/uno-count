function openAddRoundModal() {
  roundModalState.isEditing = false;
  roundModalState.editingRoundId = null;
  roundModalState.selectedWinnerId = null;
  roundModalState.scores = {};

  appState.players.forEach(p => {
    roundModalState.scores[p.id] = 0;
  });

  document.getElementById('roundModalTitle').innerHTML = `📝 Запис результату <strong>Раунду ${appState.rounds.length + 1}</strong>`;
  setupRoundModalUI();
  openModal('roundModal');
}

function openEditRoundModal(roundId) {
  const round = appState.rounds.find(r => r.id === roundId);
  if (!round) return;

  const roundIndex = appState.rounds.indexOf(round);
  roundModalState.isEditing = true;
  roundModalState.editingRoundId = roundId;
  roundModalState.selectedWinnerId = round.winnerId;
  roundModalState.scores = { ...round.scores };

  document.getElementById('roundModalTitle').innerHTML = `✏️ Редагування <strong>Раунду ${roundIndex + 1}</strong>`;
  setupRoundModalUI();
  openModal('roundModal');
}

function setupRoundModalUI() {
  const winnerContainer = document.getElementById('roundWinnerSelector');
  const inputsContainer = document.getElementById('roundPlayersInputs');
  winnerContainer.innerHTML = '';
  inputsContainer.innerHTML = '';

  const isClassic = appState.mode === 'classic';
  const hint = document.getElementById('roundStepHint');
  if (isClassic) {
    hint.textContent = 'Введіть штрафні карти інших гравців. Бали автоматично підсумуються для переможця!';
  } else {
    hint.textContent = 'Переможець отримує 0. Для решти гравців введіть карти або скористайтесь калькулятором!';
  }

  // Кнопки вибору переможця
  appState.players.forEach(player => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `winner-chip-btn ${roundModalState.selectedWinnerId === player.id ? 'selected' : ''}`;
    btn.innerHTML = `
      <span class="winner-dot" style="background-color: ${player.color}"></span>
      <span>${escapeHtml(player.name)}</span>
    `;

    btn.addEventListener('click', () => {
      selectRoundWinner(player.id);
    });

    winnerContainer.appendChild(btn);
  });

  // Рядки очок
  renderRoundInputs();
  updateRoundModalTotal();
}

function selectRoundWinner(playerId) {
  roundModalState.selectedWinnerId = playerId;

  if (appState.mode === 'penalty') {
    if (roundModalState.scores[playerId] === undefined || roundModalState.scores[playerId] > 0) {
      roundModalState.scores[playerId] = 0;
    }
  }

  // Оновлюємо класи вибраної кнопки
  const buttons = document.querySelectorAll('#roundWinnerSelector .winner-chip-btn');
  appState.players.forEach((p, idx) => {
    if (buttons[idx]) {
      if (p.id === playerId) {
        buttons[idx].classList.add('selected');
      } else {
        buttons[idx].classList.remove('selected');
      }
    }
  });

  renderRoundInputs();
  updateRoundModalTotal();
}

function renderRoundInputs() {
  const container = document.getElementById('roundPlayersInputs');
  container.innerHTML = '';

  const isPenalty = appState.mode === 'penalty';

  appState.players.forEach(player => {
    const isWinner = roundModalState.selectedWinnerId === player.id;
    const row = document.createElement('div');
    row.className = `player-score-input-row ${isWinner ? 'is-winner' : ''}`;

    let controlsHtml = '';
    const currentScore = roundModalState.scores[player.id] !== undefined ? roundModalState.scores[player.id] : 0;
    const prevScore = getPlayerScoreBeforeRound(player.id, roundModalState.isEditing ? roundModalState.editingRoundId : null);
    const toBurn = appState.targetScore - prevScore;
    const isBurnClose = toBurn > 0 && toBurn <= 60;

    if (isWinner && isPenalty) {
      controlsHtml = `
        <div class="winner-score-block">
          <div class="winner-score-primary">
            <span class="winner-tag">🏆 Переможець:</span>
            <div class="winner-input-wrap">
              <input type="number" step="50" inputmode="numeric" class="input-field score-num-input winner-score-input" data-player-id="${player.id}" value="${currentScore}">
              <span class="input-unit">б.</span>
            </div>
          </div>

          <div class="black-bonus-section">
            <div class="bonus-title-row">
              <span class="bonus-subheading">🖤 Закінчення чорною картою:</span>
              <span class="bonus-tip">(-50 за кожну чорну карту)</span>
            </div>
            <div class="bonus-chips-group">
              <button type="button" class="btn-bonus-chip ${currentScore === 0 ? 'active' : ''}" data-val="0" title="Звичайне закінчення без бонусу">
                0
              </button>
              <button type="button" class="btn-bonus-chip ${currentScore === -50 ? 'active' : ''}" data-val="-50" title="Закінчення 1 чорною картою (-50)">
                🖤 -50 (1)
              </button>
              <button type="button" class="btn-bonus-chip ${currentScore === -100 ? 'active' : ''}" data-val="-100" title="Закінчення 2 чорними картами (-100)">
                🖤🖤 -100 (2)
              </button>
              <button type="button" class="btn-bonus-chip ${currentScore === -150 ? 'active' : ''}" data-val="-150" title="Закінчення 3 чорними картами (-150)">
                🖤🖤🖤 -150 (3)
              </button>
              <button type="button" class="btn-bonus-step-chip" data-step="-50" title="Додати ще -50">
                ➕ -50
              </button>
            </div>
          </div>
        </div>
      `;
    } else if (isWinner && !isPenalty) {
      // У класичному режимі переможець отримує суму інших
      controlsHtml = `<span class="winner-zero-label" id="classicWinnerSumDisplay">🏆 Переможець (забирає все)</span>`;
    } else {
      controlsHtml = `
        <input type="number" max="999" inputmode="numeric" class="input-field score-num-input" data-player-id="${player.id}" value="${currentScore}">
        <button type="button" class="btn-open-calc" data-player-id="${player.id}" title="Відкрити калькулятор карт">
          <span>🃏 Калькулятор</span>
        </button>
      `;
    }

    row.innerHTML = `
      <div class="row-player-info">
        <span class="player-dot" style="background-color: ${player.color}"></span>
        <div class="player-modal-meta">
          <span class="player-modal-name">${escapeHtml(player.name)}</span>
          <span class="player-burn-calc-hint ${isBurnClose ? 'close-burn' : ''}">
            Поточні: <strong>${prevScore}</strong> б. &nbsp;🔥 До згорання: <strong>${toBurn} б.</strong>
          </span>
        </div>
      </div>
      <div class="row-input-controls">
        ${controlsHtml}
      </div>
    `;

    // Подія зміни інпуту
    const numInput = row.querySelector('.score-num-input');
    if (numInput) {
      numInput.addEventListener('focus', (e) => {
        // Виділяємо весь текст при фокусі — щоб одразу можна було вводити
        e.target.select();
      });

      numInput.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        roundModalState.scores[player.id] = isNaN(val) ? 0 : val;
        updateRoundModalTotal();

        if (isWinner && isPenalty) {
          row.querySelectorAll('.btn-bonus-chip').forEach(chip => {
            const chipVal = parseInt(chip.dataset.val, 10);
            chip.classList.toggle('active', chipVal === roundModalState.scores[player.id]);
          });
        }
      });
    }

    // Події кнопок бонусу чорної карти
    if (isWinner && isPenalty) {
      row.querySelectorAll('.btn-bonus-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          const val = parseInt(chip.dataset.val, 10);
          roundModalState.scores[player.id] = val;
          if (numInput) numInput.value = val;

          row.querySelectorAll('.btn-bonus-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');

          updateRoundModalTotal();
        });
      });

      const stepBtn = row.querySelector('.btn-bonus-step-chip');
      if (stepBtn) {
        stepBtn.addEventListener('click', () => {
          const current = roundModalState.scores[player.id] || 0;
          const nextVal = current - 50;
          roundModalState.scores[player.id] = nextVal;
          if (numInput) numInput.value = nextVal;

          row.querySelectorAll('.btn-bonus-chip').forEach(c => {
            const cVal = parseInt(c.dataset.val, 10);
            c.classList.toggle('active', cVal === nextVal);
          });

          updateRoundModalTotal();
        });
      }
    }

    // Подія відкриття калькулятора
    const calcBtn = row.querySelector('.btn-open-calc');
    if (calcBtn) {
      calcBtn.addEventListener('click', () => {
        openCardCalculator(player.id);
      });
    }

    container.appendChild(row);
  });
}

function updateRoundModalTotal() {
  let losersSum = 0;
  let winnerScore = 0;
  const isClassic = appState.mode === 'classic';

  appState.players.forEach(p => {
    if (p.id !== roundModalState.selectedWinnerId) {
      losersSum += (roundModalState.scores[p.id] || 0);
    } else {
      winnerScore = (roundModalState.scores[p.id] || 0);
    }
  });

  if (isClassic && roundModalState.selectedWinnerId) {
    roundModalState.scores[roundModalState.selectedWinnerId] = losersSum;
    const disp = document.getElementById('classicWinnerSumDisplay');
    if (disp) {
      disp.innerHTML = `🏆 <strong>+${losersSum}</strong> балів`;
    }
    document.getElementById('roundTotalSum').textContent = losersSum;
  } else {
    let summaryText = `${losersSum} балів`;
    if (winnerScore < 0) {
      summaryText += ` (Бонус чорної карти: ${winnerScore} б.)`;
    }
    document.getElementById('roundTotalSum').textContent = summaryText;
  }
}

function saveRoundFromModal() {
  if (!roundModalState.selectedWinnerId) {
    showToast('Виберіть, хто скинув карти (Переможець раунду)!');
    return;
  }

  const statsBefore = getPlayerStats();

  // Зчитуємо поточні значення з усіх інпутів на випадок якщо юзер не викликав blur
  document.querySelectorAll('#roundPlayersInputs .score-num-input').forEach(input => {
    const pId = input.dataset.playerId;
    const val = parseInt(input.value, 10);
    roundModalState.scores[pId] = isNaN(val) ? 0 : val;
  });

  updateRoundModalTotal();

  if (roundModalState.isEditing) {
    const round = appState.rounds.find(r => r.id === roundModalState.editingRoundId);
    if (round) {
      round.winnerId = roundModalState.selectedWinnerId;
      round.scores = { ...roundModalState.scores };
    }
  } else {
    const newRound = {
      id: 'r_' + Date.now(),
      roundNum: appState.rounds.length + 1,
      winnerId: roundModalState.selectedWinnerId,
      scores: { ...roundModalState.scores },
      timestamp: Date.now()
    };
    appState.rounds.push(newRound);
  }

  // Перевірка чи згоріли в когось очки після цього раунду
  const statsAfter = getPlayerStats();
  const burnedPlayers = [];
  appState.players.forEach(p => {
    if ((statsAfter.burnsCount[p.id] || 0) > (statsBefore.burnsCount[p.id] || 0)) {
      burnedPlayers.push(p.name);
    }
  });

  closeModal('roundModal');

  if (burnedPlayers.length > 0) {
    // Show dramatic burn announcement modal (queued if multiple players burned)
    showBurnAnnouncementQueue(burnedPlayers, appState.targetScore);
  } else {
    showToast(roundModalState.isEditing ? 'Раунд оновлено!' : `Раунд ${appState.rounds.length} успішно записано!`);
  }
  saveGameState();
  renderGameUI();
}

function undoLastRound() {
  if (appState.rounds.length === 0) return;
  const last = appState.rounds.pop();
  saveGameState();
  renderGameUI();
  showToast(`Останній раунд (${last.roundNum}) скасовано`);
}

function deleteRound(roundId) {
  if (confirm('Видалити цей раунд з таблиці?')) {
    appState.rounds = appState.rounds.filter(r => r.id !== roundId);
    saveGameState();
    renderGameUI();
    showToast('Раунд видалено');
  }
}

// ==========================================================================
// КАЛЬКУЛЯТОР КАРТ UNO
// ==========================================================================

function openCardCalculator(playerId) {
  const player = appState.players.find(p => p.id === playerId);
  if (!player) return;

  calcState.playerId = playerId;
  calcState.cards = [];
  calcState.total = 0;

  document.getElementById('calcPlayerName').textContent = player.name;
  updateCalcUI();
  openModal('calcModal');
}

function addCardToCalc(val, label) {
  calcState.cards.push({ val, label });
  calcState.total += val;
  updateCalcUI();
}

function undoCalcCard() {
  if (calcState.cards.length === 0) return;
  const popped = calcState.cards.pop();
  calcState.total = Math.max(0, calcState.total - popped.val);
  updateCalcUI();
}

function clearCalc() {
  calcState.cards = [];
  calcState.total = 0;
  updateCalcUI();
}

function updateCalcUI() {
  const formulaEl = document.getElementById('calcFormula');
  const sumEl = document.getElementById('calcTotalSum');
  const btnSumEl = document.getElementById('calcBtnSum');

  if (calcState.cards.length === 0) {
    formulaEl.textContent = 'Виберіть карти, що залишились у руці:';
  } else {
    formulaEl.textContent = calcState.cards.map(c => c.label).join(' + ') + ` = ${calcState.total}`;
  }

  sumEl.textContent = calcState.total;
  btnSumEl.textContent = calcState.total;
}

function applyCalcResult() {
  if (!calcState.playerId) return;

  roundModalState.scores[calcState.playerId] = calcState.total;

  // Оновлюємо інпут у модалці раунду
  const input = document.querySelector(`#roundPlayersInputs .score-num-input[data-player-id="${calcState.playerId}"]`);
  if (input) {
    input.value = calcState.total;
  }

  updateRoundModalTotal();
  closeModal('calcModal');
  showToast(`Застосовано ${calcState.total} балів`);
}

// ==========================================================================
// ПЕРЕВІРКА ПЕРЕМОГИ ТА КОНФЕТІ
// ==========================================================================
