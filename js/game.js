// game.js — Lógica principal del juego: variables, flujo, respuestas, comodines, timer

function gLog(msg) { console.log('[game ' + new Date().toISOString().substr(11,12) + '] ' + msg); }

const QUESTION_TIME = 15;
const TIMER_WARN_AT = 5;

let questionsDB           = [];
let currentQuestion       = 0;
let currentPrize          = 0;
let lifelines             = { '5050': true, 'phone': true, 'public': true };
let timer;
let timeLeft              = QUESTION_TIME;
let shuffledQuestions     = [];
let used5050              = false;
let currentCorrectIndex   = 0;
let awaitingMilestoneChoice = false;

const drinkLadder = [
  '🥃🥃 Toma 2', '🥃🥃 Toma 2', '🥃🥃 Toma 2', '🍀 SEGURO',
  '🥃 Toma 1', '🥃 Toma 1', '🥃 Toma 1', '🍀 SEGURO',
  '🥃+👉 Elige 1', '🥃+👉 Elige 1', '🥃+👉 Elige 1', '🍀 SEGURO',
  '🍻 Todos 3', '🍻 Todos 3', '🍻 Todos 3', '🍀 SEGURO',
  '🍻 Sin ti 3', '🍻 Sin ti 3', '🍻 Sin ti 3', '👑 REY'
];

function formatDrinks(idx) { return drinkLadder[idx] || ''; }

const themes = {
  facil:   { bg: 'from-cyan-200 via-sky-100 to-indigo-200',    accent: 'text-cyan-600',    progress: 'from-cyan-500 to-blue-500',    icon: 'sparkles',     label: 'Fácil' },
  media:   { bg: 'from-orange-200 via-amber-100 to-pink-100',   accent: 'text-orange-600',  progress: 'from-orange-500 to-pink-500',  icon: 'flame',        label: 'Media' },
  dificil: { bg: 'from-violet-300 via-fuchsia-200 to-pink-200', accent: 'text-violet-700',  progress: 'from-violet-500 to-fuchsia-500', icon: 'shield-alert', label: 'Difícil' }
};

const difficultyIcons  = { 'facil': 'sparkles', 'media': 'flame', 'dificil': 'shield-alert' };
const difficultyLabels = { 'facil': 'Fácil', 'media': 'Media', 'dificil': 'Difícil' };

function getGamePhase() {
  const pct = (currentQuestion + 1) / getTotalQuestions();
  if (pct <= 0.4) return 'early';
  if (pct <= 0.7) return 'mid';
  return 'late';
}

function showReadyScreen() {
  document.getElementById('startContent').classList.add('hidden');
  document.getElementById('readyContent').classList.remove('hidden');
  try { lucide.createIcons(); } catch(e) {}
  playBg(audioFiles.temaPrincipal);

  if (questionsDB.length) {
    shuffledQuestions = selectQuestionsByDifficulty();
    currentQuestion = 0;
    document.getElementById('loadingPreguntas').textContent = '✅ Preguntas listas';
    document.getElementById('btnIniciar').disabled = false;
  } else {
    document.getElementById('loadingPreguntas').textContent = '⏳ Cargando banco de preguntas...';
    const check = setInterval(() => {
      if (questionsDB.length) {
        shuffledQuestions = selectQuestionsByDifficulty();
        currentQuestion = 0;
        document.getElementById('loadingPreguntas').textContent = '✅ Preguntas listas';
        document.getElementById('btnIniciar').disabled = false;
        clearInterval(check);
      }
    }, 300);
  }
}

function startGame() {
  if (!shuffledQuestions.length) {
    if (!questionsDB.length) {
      document.getElementById('loadingPreguntas').textContent = '⏳ Aún cargando preguntas, espera un momento...';
      return;
    }
    shuffledQuestions = selectQuestionsByDifficulty();
    currentQuestion = 0;
  }
  currentPrize = 0;
  lifelines = { '5050': true, 'phone': true, 'public': true };
  used5050 = false;

  stopAllAudio();
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('endScreen').classList.add('hidden');
  document.getElementById('gameArea').classList.remove('hidden');
  renderMoneyLadder();

  loadQuestionWithSound();
}

function applyTheme(diff) {
  const t = themes[diff] || themes.facil;
  document.body.className = 'min-h-screen flex items-center justify-center p-4 lg:p-6 bg-gradient-to-br ' + t.bg + ' transition-all duration-1000';
  document.getElementById('highlight').className = t.accent;
  document.getElementById('startHighlight').className = t.accent;
  document.getElementById('progress').className = 'h-full rounded-full bg-gradient-to-r ' + t.progress + ' transition-all duration-700';
}

function renderMoneyLadder() {
  const total = getTotalQuestions();
  const container = document.getElementById('levels');
  container.innerHTML = '';
  document.getElementById('ladderTotal').textContent = total + ' niveles';
  for (let i = total - 1; i >= 0; i--) {
    const div = document.createElement('div');
    let cls = 'ladder-item rounded-2xl px-4 py-2 font-semibold transition-all duration-500 ';
    if (i === currentQuestion) cls += 'bg-white/30 text-slate-900 scale-105 shadow-lg';
    else if (i < currentQuestion) cls += 'bg-white/20 text-slate-700';
    else cls += 'bg-white/10 text-slate-500';
    if (getMilestones().includes(i)) cls += ' milestone';
    if (i < currentQuestion) cls += ' passed';
    div.className = cls;
    div.innerHTML = '<div class="flex justify-between items-center"><span>' + (i + 1) + '</span><span>' + formatDrinks(i) + '</span></div>';
    container.appendChild(div);
  }
}

function getCurrentDifficulty() {
  const q = shuffledQuestions[currentQuestion];
  return q ? q.difficulty || 'media' : 'media';
}

function playQuestionMusic() {
  stopAmb();
  const list = audioFiles.musicaPreguntas;
  if (list && list.length) playAmb(pickRandom(list));
}

function loadQuestionWithSound() {
  stopSfx();
  const diff = getCurrentDifficulty();
  const phase = getGamePhase();
  gLog('LOAD SOUND phase=' + phase + ' diff=' + diff);
  // Con 15s la música arranca de inmediato (sin esperar intros largas)
  playQuestionMusic();
  if (exoticSoundsEnabled()) {
    if (phase === 'late' && Math.random() < 0.25) playSfxRandom('inicioPregunta');
    else if (phase !== 'early') playSfxRandomly('faciles', 0.15);
  }
  loadQuestion();
}

function loadQuestion() {
  const total = getTotalQuestions();
  if (currentQuestion >= total) { endGame(true); return; }
  const q = shuffledQuestions[currentQuestion];
  const diff = q.difficulty || 'media';
  gLog('>>> Q' + (currentQuestion + 1) + '/' + total + ' [' + diff + '] ' + q.question.substring(0, 50));
  const t = themes[diff] || themes.facil;

  const permutated = q.answers.map((text, i) => ({ text, original: i }));
  const shuffledAnswers = shuffleArray(permutated);
  currentCorrectIndex = shuffledAnswers.findIndex(item => item.original === q.correct);

  applyTheme(diff);
  document.getElementById('difficultyText').textContent = 'Dificultad ' + t.label;
  document.getElementById('difficultyIcon').innerHTML = '<i data-lucide="' + t.icon + '" class="w-5 h-5 lg:w-6 lg:h-6"></i>';
  document.getElementById('categoryBadge').textContent = q.category || '';
  document.getElementById('question').textContent = q.question;
  document.getElementById('money').textContent = formatDrinks(currentQuestion);
  document.getElementById('levelText').textContent = 'Pregunta ' + (currentQuestion + 1) + '/' + total;

  const pct = ((currentQuestion + 1) / total) * 100;
  document.getElementById('progress').style.width = pct + '%';

  const answersContainer = document.getElementById('answers');
  answersContainer.innerHTML = '';
  const letters = ['A','B','C','D'];
  shuffledAnswers.forEach((item, index) => {
    const btn = document.createElement('button');
    btn.className = 'answer glass rounded-3xl p-4 lg:p-5 text-left font-medium text-base lg:text-lg text-slate-800';
    btn.innerHTML = '<div class="flex items-center gap-3 lg:gap-4"><div class="w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-white/30 flex items-center justify-center font-bold shrink-0">' + letters[index] + '</div><span>' + item.text + '</span></div>';
    btn.onclick = () => checkAnswer(index);
    answersContainer.appendChild(btn);
  });
  renderMoneyLadder();
  startTimer();
  try { lucide.createIcons(); } catch(e) {}
}

function startTimer() {
  clearInterval(timer);
  timeLeft = QUESTION_TIME;
  document.getElementById('timerDisplay').textContent = timeLeft;
  document.getElementById('timerDisplay').classList.remove('timer-warn');
  // Cuenta atrás audible (15s) para todas las dificultades, en canal dedicado
  playCountdown(audioFiles.cuentaAtras);
  timer = setInterval(() => {
    timeLeft--;
    document.getElementById('timerDisplay').textContent = Math.max(0, timeLeft);
    if (timeLeft <= TIMER_WARN_AT) document.getElementById('timerDisplay').classList.add('timer-warn');
    else document.getElementById('timerDisplay').classList.remove('timer-warn');
    if (timeLeft <= 0) {
      clearInterval(timer);
      handleTimeout();
    }
  }, 1000);
}

function handleTimeout() {
  timeLeft = 0;
  document.getElementById('timerDisplay').textContent = '0';
  if (sfxPlayer.audio) sfxPlayer.audio.onended = null;
  stopCountdown();
  stopAmb();
  const buttons = document.querySelectorAll('.answer');
  buttons.forEach(b => b.disabled = true);
  buttons[currentCorrectIndex].classList.add('correct');
  gLog('TIMEOUT');
  playLoseSound();
  setTimeout(() => showLoseRoulette(), 2500);
}

function checkAnswer(selectedIndex) {
  clearInterval(timer);
  stopCountdown();
  if (sfxPlayer.audio) sfxPlayer.audio.onended = null;
  stopAmb();
  const q = shuffledQuestions[currentQuestion];
  gLog('Q' + (currentQuestion + 1) + '/' + getTotalQuestions() + ' ' + q.difficulty + ' ' + (selectedIndex === currentCorrectIndex ? 'CORRECTO' : 'INCORRECTO') + ' phase=' + getGamePhase());
  const buttons = document.querySelectorAll('.answer');
  buttons.forEach(b => b.disabled = true);
  if (selectedIndex === currentCorrectIndex) {
    buttons[selectedIndex].classList.add('correct');
    currentPrize = formatDrinks(currentQuestion);
    const phase = getGamePhase();
    const base = playSfx(audioFiles.respuestaCorrecta);
    if (phase !== 'early' && q.difficulty === 'media' && Math.random() < 0.3) {
      if (base) base.onended = () => playSfxRandom('correctas');
    }
    if (phase !== 'early' && q.difficulty === 'dificil') {
      if (Math.random() < 0.6) { if (base) base.onended = () => playSfxRandom('correctas'); }
      if (Math.random() < 0.4) playSfxRandom('dificiles');
    }

    const wasMilestone = isMilestoneReached();

    setTimeout(() => {
      currentQuestion++;
      used5050 = false;

      if (wasMilestone && currentQuestion < getTotalQuestions()) {
        const m = getMilestones();
        const milestoneIdx = m.indexOf(currentQuestion - 1);
        if (milestoneIdx === 1 && exoticSoundsEnabled()) playSfx('assets/audio/preguntas-faciles/buenos-dias-estrellitas.mp3');
        setTimeout(() => showMilestoneChoice(formatDrinks(currentQuestion - 1), currentQuestion - 1), 800);
      } else {
        loadQuestionWithSound();
      }
    }, 2500);
  } else {
    buttons[selectedIndex].classList.add('wrong');
    buttons[currentCorrectIndex].classList.add('correct');
    stopAmb();
    playLoseSound();
    setTimeout(() => showLoseRoulette(), 2500);
  }
}

function useLifeline(type) {
  gLog('LIFELINE ' + type);
  if (!lifelines[type]) { showModal('Comodín Agotado', 'Ya has usado este comodín.'); return; }
  const q = shuffledQuestions[currentQuestion];
  if (type === '5050') {
    if (used5050) { showModal('Comodín Agotado', 'Ya usaste el 50:50 en esta pregunta.'); return; }
    use5050(q); playSfxRandom('poderes'); playSfxRandomly('atencion', 0.4);
  } else if (type === 'phone') {
    usePhone(q); playSfxRandom('ayudas'); playSfxRandomly('atencion', 0.5);
  } else {
    usePublic(q); playSfxRandom('votacion'); playSfxRandomly('ayudas', 0.6);
  }
  lifelines[type] = false;
  document.getElementById('btn' + (type === '5050' ? '5050' : type.charAt(0).toUpperCase() + type.slice(1))).disabled = true;
}

function use5050() {
  const buttons = document.querySelectorAll('.answer');
  const toRemove = shuffleArray([0,1,2,3].filter(i => i !== currentCorrectIndex)).slice(0,2);
  toRemove.forEach(i => { buttons[i].style.opacity = '0.25'; buttons[i].disabled = true; });
  used5050 = true;
}

function usePhone() {
  const confidence = Math.random();
  const msg = confidence > 0.6
    ? 'Tu amigo dice: "Estoy ' + Math.floor(confidence * 100) + '% seguro de que es la opción ' + String.fromCharCode(65 + currentCorrectIndex) + '"'
    : 'Tu amigo dice: "Creo que es la opción ' + String.fromCharCode(65 + Math.floor(Math.random() * 4)) + ', pero no estoy muy seguro..."';
  showModal('📞 Llamada a un Amigo', msg);
}

function usePublic() {
  const p = [0,0,0,0]; let r = 100;
  p[currentCorrectIndex] = Math.floor(Math.random() * 40) + 40; r -= p[currentCorrectIndex];
  for (let i = 0; i < 4; i++) { if (i !== currentCorrectIndex) { if (i === 3) p[i] = r; else { const v = Math.floor(Math.random() * r); p[i] = v; r -= v; } } }
  const l = ['A','B','C','D'];
  showModal('👥 Ayuda del Público', 'Distribución:\n' + l.map((a,i) => a + ': ' + p[i] + '%').join('\n'));
}

function showModal(title, text) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalText').textContent = text;
  const md = document.getElementById('modal');
  md.classList.remove('hidden');
  md.style.display = 'flex';
}

function closeModal() { document.getElementById('modal').style.display = 'none'; }

function showMilestoneChoice(label, idx) {
  gLog('MILESTONE label=' + label);
  awaitingMilestoneChoice = true;
  const modal = document.getElementById('modal');
  modal.innerHTML = '<div class="bg-white/95 backdrop-blur-sm rounded-[32px] p-8 max-w-md w-full mx-4 text-slate-800 text-center shadow-2xl">' +
    '<div class="text-2xl font-bold mb-4">🍀 ¡ZONA SEGURA! 🍀</div>' +
    '<div class="text-base text-slate-600 mb-6">Estás en <b>' + label + '</b>.<br><br>¿Qué deseas hacer?</div>' +
    '<div class="flex flex-col sm:flex-row gap-3 justify-center">' +
    '<button id="continueBtn" class="bg-white text-slate-800 px-6 py-3 rounded-2xl font-semibold shadow hover:scale-105 transition">🎯 Seguir jugando</button>' +
    '<button id="retireBtn" class="bg-emerald-500 text-white px-6 py-3 rounded-2xl font-semibold shadow hover:scale-105 transition">🍀 Retirarme</button>' +
    '</div></div>';
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  document.getElementById('continueBtn').onclick = () => {
    awaitingMilestoneChoice = false; modal.style.display = 'none';
    restoreRouletteModal(); loadQuestionWithSound();
  };
  document.getElementById('retireBtn').onclick = async () => {
    awaitingMilestoneChoice = false; modal.style.display = 'none';
    restoreRouletteModal();
    const meme = playSfxRandom('ayudas');
    const result = await spinRoulette(retiroOptions);
    endGame(false, label + ' → ' + (result ? result.emoji + ' ' + result.label : ''));
  };
}

function goToStart() {
  stopAllAudio();
  restoreRouletteModal();
  document.getElementById('endScreen').classList.add('hidden');
  document.getElementById('startContent').classList.remove('hidden');
  document.getElementById('readyContent').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  updateLevelInfo();
  playBg(audioFiles.temaPrincipal);
}

async function showLoseRoulette() {
  const result = await spinRoulette(castigoOptions);
  endGame(false, '', result);
}

async function endGame(won, retiredMsg = '', rouletteResult = null) {
  clearInterval(timer);
  stopCountdown();

  const t = document.getElementById('endTitle');
  const m = document.getElementById('endMessage');
  const p = document.getElementById('endPrize');

  if (retiredMsg) {
    stopAllAudio();
    document.getElementById('gameArea').classList.add('hidden');
    document.getElementById('endScreen').classList.remove('hidden');
    t.textContent = '🍀 ¡Te retiraste!';
    m.textContent = 'Zona segura alcanzada.';
    p.textContent = retiredMsg;
    return;
  }

  if (won) {
    stopAllAudio();
    document.getElementById('gameArea').classList.add('hidden');
    document.getElementById('endScreen').classList.remove('hidden');
    t.textContent = '👑 ¡ERES EL REY DE LA FIESTA! 👑';
    m.textContent = 'Nadie toma sin tu permiso. ¡Ganaste!';
    return;
  } else {
    document.getElementById('endScreen').classList.remove('hidden');
    t.textContent = '💀 ¡A BEBER! 💀';
    m.textContent = 'La ruleta decidió:';
    if (rouletteResult) p.textContent = rouletteResult.emoji + ' ' + rouletteResult.label + ' — ' + rouletteResult.desc;
    else p.textContent = '🥃 Toma 1 shot';
    stopAllAudio();
    document.getElementById('gameArea').classList.add('hidden');
  }
}

function restartGame() { stopAllAudio(); shuffledQuestions = []; startGame(); }
