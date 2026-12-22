// ==========================================================================
// ІНІЦІАЛІЗАЦІЯ ПРИ ЗАВАНТАЖЕННІ
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  updateModalViewport();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateModalViewport);
    window.visualViewport.addEventListener('scroll', updateModalViewport);
  }
  window.addEventListener('scroll', saveCurrentScreenScroll, { passive: true });
  window.addEventListener('beforeunload', saveCurrentScreenScroll);
  setupEventListeners();
  loadSavedGameState();
  loadRecentPlayers();
  registerServiceWorker();
});

function registerServiceWorker() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('UNO Service Worker зареєстровано'))
      .catch(err => console.log('SW registration:', err));
  }
}


// ==========================================================================
// ОБРОБНИКИ ПОДІЙ (EVENT LISTENERS)
// ==========================================================================

function setupEventListeners() {
  // Кнопки навігації
  document.getElementById('btnRules').addEventListener('click', () => {
    openModal('rulesModal');
  });

  document.getElementById('btnHistory').addEventListener('click', () => {
    renderHistoryModal();
    openModal('historyModal');
  });

  document.getElementById('btnShareGame').addEventListener('click', () => {
    prepareShareModal();
    openModal('shareModal');
  });

  document.getElementById('btnNewGamePrompt').addEventListener('click', () => {
    if (confirm('Справді розпочати нову гру? Поточні результати буде збережено в історію.')) {
      archiveCurrentGame();
      resetToSetup(true);
    }
  });

  // Закриття модалок по кліку на хрестик або бекдроп
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modalId = btn.getAttribute('data-close');
      closeModal(modalId);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
      }
    });
  });

  // ====================== НАЛАШТУВАННЯ ГРИ ======================
  // Вибір кольору нового гравця
  document.getElementById('btnColorPicker').addEventListener('click', () => {
    currentColorIndex = (currentColorIndex + 1) % PLAYER_COLORS.length;
    updateColorPickerUI();
  });

  // Додавання гравця
  const inputPlayerName = document.getElementById('newPlayerName');
  document.getElementById('btnAddPlayer').addEventListener('click', () => {
    addNewPlayer();
  });

  inputPlayerName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addNewPlayer();
    }
  });

  // Пресети цільового ліміту
  document.querySelectorAll('.btn-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-preset').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const val = parseInt(btn.dataset.target, 10);
      appState.targetScore = val;
      appState.startingTargetScore = val;
      document.getElementById('customTargetScore').value = '';
    });
  });

  document.getElementById('customTargetScore').addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val) && val > 0) {
      document.querySelectorAll('.btn-preset').forEach(b => b.classList.remove('active'));
      appState.targetScore = val;
      appState.startingTargetScore = val;
    }
  });

  const extensionInput = document.getElementById('limitExtensionAmount');
  extensionInput.addEventListener('input', () => {
    const amount = Number(extensionInput.value);
    const currentTarget = Number(appState.targetScore);
    const newTarget = currentTarget + amount;
    const isValid = Number.isSafeInteger(amount) && amount > 0 &&
      Number.isSafeInteger(currentTarget) && Number.isSafeInteger(newTarget);
    document.getElementById('btnExtendLimit').disabled = !isValid;
    document.getElementById('newTargetScorePreview').textContent =
      isValid ? newTarget : '—';
  });

  // Зміна режиму гри
  document.querySelectorAll('input[name="gameMode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      appState.mode = e.target.value;
      updateGameModeLabels();
    });
  });

  // Почати гру
  document.getElementById('btnStartGame').addEventListener('click', () => {
    if (appState.players.length < 2) {
      showToast('Додайте щонайменше 2 гравців!');
      return;
    }
    startGame();
  });

  // ====================== ЕКРАН ГРИ ======================
  document.getElementById('btnOpenAddRoundModal').addEventListener('click', () => {
    openAddRoundModal();
  });

  document.getElementById('btnSaveRound').addEventListener('click', () => {
    saveRoundFromModal();
  });

  document.getElementById('btnUndoRound').addEventListener('click', () => {
    undoLastRound();
  });

  document.getElementById('btnToggleTableView').addEventListener('click', () => {
    toggleTableView();
  });

  // Дострокове завершення гри
  document.getElementById('btnEarlyFinish').addEventListener('click', () => {
    if (appState.rounds.length === 0) {
      showToast('Ще не зіграно жодного раунду!');
      return;
    }
    if (confirm('Дійсно завершити партію достроково прямо зараз та визначити переможця за поточними балами?')) {
      const { ranked } = getPlayerStats();
      triggerGameOver(ranked[0], ranked);
    }
  });

  // Вибір при перевищенні ліміту: продовжити на введену кількість балів
  document.getElementById('btnExtendLimit').addEventListener('click', () => {
    const extensionAmount = Number(extensionInput.value);
    const currentTarget = Number(appState.targetScore);
    const newTarget = currentTarget + extensionAmount;
    if (!Number.isSafeInteger(extensionAmount) || extensionAmount <= 0 ||
      !Number.isSafeInteger(currentTarget) || !Number.isSafeInteger(newTarget)) {
      extensionInput.focus();
      return;
    }

    closeModal('limitExceededModal');
    const oldLimit = currentTarget;
    appState.targetScore = newTarget;
    saveGameState();
    renderGameUI();
    showToast(`🚀 Ліміт гри збільшено з ${oldLimit} до ${appState.targetScore} б.! Граємо далі!`);
  });

  // Вибір при перевищенні ліміту: завершити гру
  document.getElementById('btnFinishGameNow').addEventListener('click', () => {
    closeModal('limitExceededModal');
    const winner = (pendingRanked && pendingRanked.length > 0) ? pendingRanked[0] : getPlayerStats().ranked[0];
    triggerGameOver(winner, (pendingRanked && pendingRanked.length > 0) ? pendingRanked : getPlayerStats().ranked);
  });

  // ====================== КАЛЬКУЛЯТОР КАРТ ======================
  document.querySelectorAll('.uno-card-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.dataset.val, 10);
      const label = btn.dataset.label || btn.innerText.trim();
      addCardToCalc(val, label);
    });
  });

  document.getElementById('btnCalcClear').addEventListener('click', () => {
    clearCalc();
  });

  document.getElementById('btnCalcUndo').addEventListener('click', () => {
    undoCalcCard();
  });

  document.getElementById('btnApplyCalc').addEventListener('click', () => {
    applyCalcResult();
  });

  // ====================== BURN MODAL ======================
  document.getElementById('btnCloseBurn').addEventListener('click', () => {
    closeModal('burnModal');
    burnShowing = false;
    // Show next burned player if any
    showNextBurn();
  });

  // ====================== МОДАЛКА ПЕРЕМОГИ ======================
  document.getElementById('btnStartNewAfterVictory').addEventListener('click', () => {
    closeModal('gameOverModal');
    archiveCurrentGame();
    resetToSetup(true);
  });

  document.getElementById('btnShareGameOver').addEventListener('click', () => {
    copyShareTextToClipboard();
  });

  // ====================== ЕКСПОРТ ТА ІСТОРІЯ ======================
  document.getElementById('btnCopyShareText').addEventListener('click', () => {
    copyShareTextToClipboard();
  });

  document.getElementById('btnDownloadCSV').addEventListener('click', () => {
    downloadCSV();
  });

  document.getElementById('btnClearHistory').addEventListener('click', () => {
    if (confirm('Очистити всю історію збережених ігор?')) {
      localStorage.removeItem(STORAGE_KEYS.SAVED_GAMES);
      renderHistoryModal();
      showToast('Історію очищено');
    }
  });
}

function syncTargetScoreSetup() {
  const targetScore = appState.startingTargetScore || 500;
  const matchingPreset = [...document.querySelectorAll('.btn-preset')]
    .find(button => Number(button.dataset.target) === targetScore);

  document.querySelectorAll('.btn-preset').forEach(button => {
    button.classList.toggle('active', button === matchingPreset);
  });
  document.getElementById('customTargetScore').value = matchingPreset ? '' : targetScore;
}

// ==========================================================================
// УПРАВЛІННЯ НАЛАШТУВАННЯМИ ТА ГРАВЦЯМИ
// ==========================================================================
