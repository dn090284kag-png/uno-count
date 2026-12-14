function generateShareText() {
  const { ranked } = getPlayerStats();
  const isPenalty = appState.mode === 'penalty';
  const winner = ranked[0];

  let text = `🎮 UNO: Результати гри!\n`;
  if (winner) {
    text += `🏆 Переможець: ${winner.name} (${winner.total} б.)\n\n`;
  }
  text += `📊 Підсумкова таблиця:\n`;

  ranked.forEach((p, idx) => {
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
    text += `${medal} ${p.name} — ${p.total} б. (${p.wins} роздач)\n`;
  });

  text += `\n🎯 Зіграно раундів: ${appState.rounds.length}\n`;
  text += `⚙️ Режим: ${isPenalty ? 'Штрафні бали (Пенальті)' : 'Класичний'} (ліміт: ${appState.targetScore})\n`;
  text += `⏱️ Дата: ${new Date().toLocaleDateString('uk-UA')}`;

  return text;
}

function prepareShareModal() {
  const text = generateShareText();
  document.getElementById('shareTextarea').value = text;
}

function copyShareTextToClipboard() {
  const text = generateShareText();
  navigator.clipboard.writeText(text).then(() => {
    showToast('📋 Результат скопійовано в буфер! Можна вставляти в чат.');
  }).catch(() => {
    showToast('Не вдалося скопіювати автоматично, виділіть текст вручну.');
  });
}

function downloadCSV() {
  if (appState.players.length === 0) return;

  const { totals } = getPlayerStats();
  let csv = '\uFEFF'; // UTF-8 BOM для коректного відкриття в українському Excel

  // Заголовок таблиці
  csv += 'Раунд;' + appState.players.map(p => `"${p.name.replace(/"/g, '""')}"`).join(';') + '\r\n';

  // Рядки раундів
  appState.rounds.forEach((round, idx) => {
    const scores = appState.players.map(p => {
      const isWin = round.winnerId === p.id;
      const score = round.scores[p.id] !== undefined ? round.scores[p.id] : 0;
      return isWin ? `${score} (WIN)` : score;
    });
    csv += `Раунд ${idx + 1};` + scores.join(';') + '\r\n';
  });

  // Підсумок
  csv += 'ВСЬОГО;' + appState.players.map(p => totals[p.id] || 0).join(';') + '\r\n';

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `uno_game_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📊 CSV файл успішно завантажено!');
}

function archiveCurrentGame() {
  if (appState.rounds.length === 0) return;

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED_GAMES) || '[]');
    const { ranked } = getPlayerStats();
    const gameRecord = {
      id: 'game_' + Date.now(),
      date: new Date().toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      mode: appState.mode,
      targetScore: appState.targetScore,
      roundsCount: appState.rounds.length,
      winner: ranked[0] ? { name: ranked[0].name, total: ranked[0].total } : null,
      standings: ranked.map(p => ({ name: p.name, total: p.total, wins: p.wins }))
    };

    saved.unshift(gameRecord);
    if (saved.length > 20) saved.pop();
    localStorage.setItem(STORAGE_KEYS.SAVED_GAMES, JSON.stringify(saved));
  } catch (e) {
    console.error(e);
  }
}

function renderHistoryModal() {
  const container = document.getElementById('historyGamesList');
  const emptyMsg = document.getElementById('emptyHistoryMessage');
  const clearBtn = document.getElementById('btnClearHistory');

  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED_GAMES) || '[]');
  } catch (e) { }

  if (saved.length === 0) {
    emptyMsg.classList.remove('hidden');
    container.innerHTML = '';
    clearBtn.classList.add('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');
  clearBtn.classList.remove('hidden');
  container.innerHTML = '';

  saved.forEach(item => {
    const div = document.createElement('div');
    div.className = 'history-item';
    const winnerName = item.winner ? item.winner.name : 'Не визначено';
    const winnerTotal = item.winner ? item.winner.total : 0;
    const modeName = item.mode === 'penalty' ? 'Штрафні' : 'Класичні';

    div.innerHTML = `
      <div class="history-item-left">
        <div class="history-winner-title">🏆 ${escapeHtml(winnerName)} (${winnerTotal} б.)</div>
        <div class="history-meta-text">
          ${item.date} • ${item.roundsCount} раундів • ${modeName} (до ${item.targetScore})
        </div>
      </div>
      <div class="history-meta-text">
        ${item.standings.map(s => `${escapeHtml(s.name)}: ${s.total}`).join(' | ')}
      </div>
    `;
    container.appendChild(div);
  });
}

// ==========================================================================
// LOCAL STORAGE & УТИЛІТИ
// ==========================================================================
