let pendingOverLimitPlayers = [];
let pendingRanked = [];

function checkGameEndCondition(ranked) {
  if (appState.rounds.length === 0) return;
  if (appState.status === 'gameover') return;

  if (appState.mode === 'penalty') {
    // Якщо хтось набрав БІЛЬШЕ ніж ліміт (наприклад, 501+ при ліміті 500)
    // (якщо рівно 500, то бали вже згоріли до 0 в getPlayerStats)
    const overLimitPlayers = ranked.filter(p => p.total > appState.targetScore);
    if (overLimitPlayers.length > 0) {
      promptLimitExceeded(overLimitPlayers, ranked);
    }
  } else {
    // Класичний режим: перший, хто набрав targetScore
    const reachedTarget = ranked.find(p => p.total >= appState.targetScore);
    if (reachedTarget) {
      triggerGameOver(reachedTarget, ranked);
    }
  }
}

function promptLimitExceeded(overLimitPlayers, ranked) {
  pendingOverLimitPlayers = overLimitPlayers;
  pendingRanked = ranked;

  const names = overLimitPlayers.map(p => `<strong>${escapeHtml(p.name)}</strong> (${p.total} б.)`).join(', ');
  document.getElementById('exceededPlayerMessage').innerHTML =
    `Гравець ${names} перевищив(ла) ліміт гри!`;
  document.getElementById('exceededCurrentLimit').textContent = appState.targetScore;
  document.getElementById('limitExtensionAmount').value = '';
  document.getElementById('newTargetScorePreview').textContent = '—';
  document.getElementById('btnExtendLimit').disabled = true;

  openModal('limitExceededModal');
}

function triggerGameOver(winner, ranked) {
  appState.status = 'gameover';
  appState.winnerId = winner.id;
  saveGameState();

  // Запуск конфеті
  startConfetti();

  // Заповнення модалки
  document.getElementById('winnerName').textContent = winner.name;

  if (appState.mode === 'penalty') {
    document.getElementById('winnerScoreDetails').textContent =
      `З результатом усього ${winner.total} балів за ${appState.rounds.length} раундів!`;
  } else {
    document.getElementById('winnerScoreDetails').textContent =
      `Першим подолав позначку в ${appState.targetScore} балів, набравши ${winner.total}!`;
  }

  const list = document.getElementById('finalStandingsList');
  list.innerHTML = '';
  ranked.forEach((p, idx) => {
    const row = document.createElement('div');
    row.className = 'final-item-row';
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
    row.innerHTML = `
      <div class="final-item-player">
        <span>${medal}</span>
        <span class="player-dot" style="background-color: ${p.color}"></span>
        <span>${escapeHtml(p.name)}</span>
      </div>
      <div class="final-item-score">
        ${p.total} б. (${p.wins} перемог)
      </div>
    `;
    list.appendChild(row);
  });

  openModal('gameOverModal');
}

// Легкий генератор конфеті на HTML5 Canvas
let confettiAnimationId = null;

function startConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.parentElement.clientWidth;
  canvas.height = canvas.parentElement.clientHeight;

  const confettiCount = 80;
  const confetti = [];
  const colors = ['#e53935', '#1976d2', '#2e7d32', '#fbc02d', '#8e24aa', '#ff5722'];

  for (let i = 0; i < confettiCount; i++) {
    confetti.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      r: Math.random() * 6 + 4,
      d: Math.random() * confettiCount,
      color: colors[Math.floor(Math.random() * colors.length)],
      tilt: Math.floor(Math.random() * 10) - 10,
      tiltAngleInc: Math.random() * 0.07 + 0.05,
      tiltAngle: 0
    });
  }

  if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);

  let step = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    step++;

    confetti.forEach((p, i) => {
      p.tiltAngle += p.tiltAngleInc;
      p.y += (Math.cos(step + p.d) + 2 + p.r / 3);
      p.x += Math.sin(step);
      p.tilt = Math.sin(p.tiltAngle) * 12;

      ctx.beginPath();
      ctx.lineWidth = p.r;
      ctx.strokeStyle = p.color;
      ctx.moveTo(p.x + p.tilt + p.r / 2, p.y);
      ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
      ctx.stroke();

      if (p.y > canvas.height) {
        confetti[i] = {
          x: Math.random() * canvas.width,
          y: -10,
          r: p.r,
          d: p.d,
          color: p.color,
          tilt: p.tilt,
          tiltAngleInc: p.tiltAngleInc,
          tiltAngle: p.tiltAngle
        };
      }
    });

    confettiAnimationId = requestAnimationFrame(draw);
  }

  draw();

  // Зупинити конфеті через 8 секунд
  setTimeout(() => {
    if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, 8000);
}

// ==========================================================================
// ЕКСПОРТ ТА ЗБЕРЕЖЕННЯ
// ==========================================================================
