// main.js — Inicialización, eventos DOM, volumen, mute

window.addEventListener('DOMContentLoaded', loadQuestions);

function updateLevelInfo() {
  const mode = getLevelMode();
  const total = getTotalQuestions();
  document.getElementById('levelInfo').innerHTML = mode === 3
    ? '<i data-lucide="layers" class="w-3.5 h-3.5 inline"></i> 3 zonas · 10 preguntas · Fácil → Difícil'
    : '<i data-lucide="layers" class="w-3.5 h-3.5 inline"></i> 5 zonas · 20 preguntas · Fácil → Difícil 🚀';
  const m = getMilestones();
  document.getElementById('milestoneDisplay').innerHTML = m.map(i =>
    '<p>Pregunta ' + (i + 1) + ': ' + formatDrinks(i) + '</p>'
  ).join('');
}

// Volume controls
let musicMuted = false, sfxMuted = false;
const musicSlider = document.getElementById('musicVolume');
const sfxSlider   = document.getElementById('sfxVolume');
const musicLabel  = document.getElementById('musicVolumeLabel');
const sfxLabel    = document.getElementById('sfxVolumeLabel');
const musicIcon   = document.getElementById('musicIcon');
const sfxIcon     = document.getElementById('sfxIcon');

function toggleMute(type) {
  if (type === 'music') {
    musicMuted = !musicMuted;
    musicSlider.value = musicMuted ? '0' : (musicSlider.dataset.last || '40');
    musicLabel.textContent = musicSlider.value + '%';
    musicIcon.textContent = musicMuted ? '🔇' : '🍺';
  } else {
    sfxMuted = !sfxMuted;
    sfxSlider.value = sfxMuted ? '0' : (sfxSlider.dataset.last || '70');
    sfxLabel.textContent = sfxSlider.value + '%';
    sfxIcon.textContent = sfxMuted ? '🔇' : '🍸';
  }
  updateAllVolumes();
}

musicSlider.addEventListener('input', function() {
  musicLabel.textContent = this.value + '%';
  musicMuted = this.value === '0';
  musicIcon.textContent = musicMuted ? '🔇' : '🍺';
  if (this.value !== '0') this.dataset.last = this.value;
  updateAllVolumes();
});

sfxSlider.addEventListener('input', function() {
  sfxLabel.textContent = this.value + '%';
  sfxMuted = this.value === '0';
  sfxIcon.textContent = sfxMuted ? '🔇' : '🍸';
  if (this.value !== '0') this.dataset.last = this.value;
  updateAllVolumes();
});

window.onclick = function(e) {
  if (awaitingMilestoneChoice) return;
  const modal = document.getElementById('modal');
  if (e.target === modal) closeModal();
};

// Ajustes de sonido (engranaje en la card principal)
function openSettings() {
  const m = document.getElementById('settingsModal');
  if (!m) return;
  m.classList.remove('hidden');
  m.style.display = 'flex';
  try { lucide.createIcons(); } catch (e) {}
}

function closeSettings() {
  const m = document.getElementById('settingsModal');
  if (!m) return;
  m.style.display = 'none';
  m.classList.add('hidden');
}

window.addEventListener('DOMContentLoaded', function () {
  const chk = document.getElementById('exoticSounds');
  if (chk) {
    chk.checked = exoticSoundsEnabled();
    chk.addEventListener('change', function () { setExoticSounds(this.checked); });
  }
});
