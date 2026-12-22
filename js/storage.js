function saveGameState() {
  try {
    if (typeof roundModalState !== 'undefined') {
      appState.roundModalState = roundModalState;
    }
    localStorage.setItem(STORAGE_KEYS.CURRENT_GAME, JSON.stringify(appState));
  } catch (e) {
    console.error('Помилка збереження:', e);
  }
}

function saveCurrentScreenScroll() {
  if (!appState.currentScreen) return;
  appState.screenScrollPositions = appState.screenScrollPositions || {};
  appState.screenScrollPositions[appState.currentScreen] = window.scrollY;
  appState.screenScrollY = window.scrollY;
  saveGameState();
}

function loadSavedGameState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_GAME);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.players && parsed.players.length > 0) {
        appState = parsed;
        appState.startingTargetScore = Number.isSafeInteger(parsed.startingTargetScore) &&
          parsed.startingTargetScore > 0
          ? parsed.startingTargetScore
          : parsed.status === 'setup' ? parsed.targetScore || 500 : 500;
        appState.screenScrollPositions = appState.screenScrollPositions || {};
        appState.screenScrollY = appState.screenScrollY || 0;
        if (appState.roundModalState) {
          roundModalState = appState.roundModalState;
        }
        appState.currentScreen = appState.currentScreen || (
          appState.status === 'playing' || appState.status === 'gameover'
            ? 'gameScreen'
            : 'setupScreen'
        );
        if (appState.status === 'playing' || appState.status === 'gameover') {
          showScreen(appState.currentScreen === 'setupScreen' ? 'setupScreen' : 'gameScreen');
          renderGameUI();
          if (appState.currentModal) {
            if (appState.currentModal === 'roundModal' && roundModalState) {
              setupRoundModalUI();
            }
            requestAnimationFrame(() => openModal(appState.currentModal));
          }
          return;
        }
      }
    }
  } catch (e) {
    console.error('Помилка завантаження гри:', e);
  }

  // За замовчуванням показуємо Setup
  showScreen('setupScreen');
  syncTargetScoreSetup();
  renderPlayersList();
  updateStartGameButton();
  updateColorPickerUI();
  if (appState.currentModal) {
    requestAnimationFrame(() => openModal(appState.currentModal));
  }
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    appState.currentModal = modalId;
    saveGameState();
    updateModalViewport();
    if (!document.body.classList.contains('modal-open')) {
      modalScrollPosition = {
        x: window.scrollX,
        y: window.scrollY
      };
      document.body.classList.add('modal-open');
      document.body.style.top = `-${modalScrollPosition.y}px`;
    }
    modal.classList.add('open');
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
      modalBody.scrollTop = 0;
    }
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('open');
    if (appState.currentModal === modalId) {
      appState.currentModal = null;
      saveGameState();
    }
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
      document.body.style.top = '';
      if (modalScrollPosition) {
        window.scrollTo(modalScrollPosition.x, modalScrollPosition.y);
        modalScrollPosition = null;
      }
    }
  }
}

function updateModalViewport() {
  const viewport = window.visualViewport;
  const height = viewport ? viewport.height : window.innerHeight;
  const top = viewport ? viewport.offsetTop : 0;
  document.documentElement.style.setProperty('--modal-viewport-height', `${height}px`);
  document.documentElement.style.setProperty('--visual-viewport-top', `${top}px`);
}

// ==========================================================================
// BURN ANNOUNCEMENT MODAL (dramatic full-screen overlay)
// ==========================================================================

let burnQueue = [];
let burnShowing = false;

function showBurnAnnouncementQueue(playerNames, limitScore) {
  // Queue up each burned player
  playerNames.forEach(name => burnQueue.push({ name, limitScore }));
  if (!burnShowing) showNextBurn();
}

function showNextBurn() {
  if (burnQueue.length === 0) {
    burnShowing = false;
    return;
  }
  burnShowing = true;
  const { name, limitScore } = burnQueue.shift();

  const modal = document.getElementById('burnModal');
  if (!modal) return;

  document.getElementById('burnPlayerName').textContent = name;
  document.getElementById('burnLimitDisplay').textContent = limitScore;
  document.getElementById('burnScoreBefore').textContent = limitScore;

  // Reset animation by cloning (force re-trigger)
  const dialog = modal.querySelector('.modal-burn');
  if (dialog) {
    dialog.style.animation = 'none';
    // Force reflow
    void dialog.offsetWidth;
    dialog.style.animation = '';
  }

  openModal('burnModal');
}



let toastTimeout = null;
function showToast(message) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add('show');

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, function (m) {
    switch (m) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return m;
    }
  });
}
