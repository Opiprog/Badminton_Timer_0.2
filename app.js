import { DEFAULT_SETTINGS, TimerEngine } from "./timer-engine.js";

const APP_VERSION = "0.2.0";
const APP_DATE = "2026-12-02";
const STORAGE_KEY = "badminton-court-timer-settings-v0.2";

const elements = {
  gameHeading: document.querySelector("#gameHeading"),
  countdown: document.querySelector("#countdown"),
  statusText: document.querySelector("#statusText"),
  settingsSummary: document.querySelector("#settingsSummary"),
  soundSummary: document.querySelector("#soundSummary"),
  connectionStatus: document.querySelector("#connectionStatus"),
  startButton: document.querySelector("#startButton"),
  pauseButton: document.querySelector("#pauseButton"),
  resetButton: document.querySelector("#resetButton"),
  previousButton: document.querySelector("#previousButton"),
  nextButton: document.querySelector("#nextButton"),
  settingsButton: document.querySelector("#settingsButton"),
  fullscreenButton: document.querySelector("#fullscreenButton"),
  installButton: document.querySelector("#installButton"),
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  closeSettingsButton: document.querySelector("#closeSettingsButton"),
  cancelSettingsButton: document.querySelector("#cancelSettingsButton"),
  settingsError: document.querySelector("#settingsError"),
  totalGames: document.querySelector("#totalGames"),
  gameMinutes: document.querySelector("#gameMinutes"),
  gameSeconds: document.querySelector("#gameSeconds"),
  changeMinutes: document.querySelector("#changeMinutes"),
  changeSeconds: document.querySelector("#changeSeconds"),
  speakGameNumbers: document.querySelector("#speakGameNumbers"),
};

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      settings: TimerEngine.validateSettings({
        totalGames: saved.totalGames ?? DEFAULT_SETTINGS.totalGames,
        gameSeconds: saved.gameSeconds ?? DEFAULT_SETTINGS.gameSeconds,
        changeoverSeconds: saved.changeoverSeconds ?? DEFAULT_SETTINGS.changeoverSeconds,
      }),
      speakEnabled: saved.speakEnabled ?? true,
    };
  } catch (error) {
    console.warn("Saved settings were invalid; defaults restored.", error);
    return { settings: { ...DEFAULT_SETTINGS }, speakEnabled: true };
  }
}

const preferences = loadPreferences();
const engine = new TimerEngine(preferences.settings);
let speakEnabled = preferences.speakEnabled;
let warningKey = "";
let deferredInstallPrompt = null;
let audioContext = null;
let wakeLock = null;

function savePreferences() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...engine.settings,
      speakEnabled,
      version: APP_VERSION,
      updated: APP_DATE,
    }));
  } catch (error) {
    console.warn("Settings could not be saved.", error);
  }
}

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function splitTime(totalSeconds) {
  return [Math.floor(totalSeconds / 60), totalSeconds % 60];
}

async function unlockAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audioContext) audioContext = new AudioContextClass();
  if (audioContext.state === "suspended") await audioContext.resume();

  // A nearly silent tone completes mobile browser audio activation.
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  gain.gain.value = 0.00001;
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.01);
}

function tone(frequency, duration, delay = 0, volume = 0.16) {
  if (!audioContext) return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.setValueAtTime(volume, start + Math.max(0.02, duration - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playWarningBeep() {
  tone(980, 0.12, 0, 0.12);
}

function playStartChime() {
  tone(740, 0.16, 0, 0.13);
  tone(1050, 0.2, 0.18, 0.16);
}

function playEndAlarm() {
  [0, 0.24, 0.48, 0.82, 1.06].forEach((delay, index) => {
    tone(index < 3 ? 1200 : 930, 0.18, delay, 0.2);
  });
}

function speak(text) {
  if (!speakEnabled || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.volume = 1;
  window.speechSynthesis.resume();
  window.speechSynthesis.speak(utterance);
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (error) {
    console.info("Screen wake lock is not available.", error);
  }
}

async function releaseWakeLock() {
  if (!wakeLock) return;
  try { await wakeLock.release(); } catch { /* already released */ }
  wakeLock = null;
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === "game-start") {
      playStartChime();
      speak(`Game ${event.game}`);
    } else if (event.type === "game-end") {
      playEndAlarm();
      speak(`End of Game ${event.game}`);
    } else if (event.type === "session-complete") {
      releaseWakeLock();
    }
  }
}

function checkWarning(now) {
  if (!engine.running || !["game", "changeover"].includes(engine.phase)) return;
  const seconds = Math.ceil(engine.getRemainingMs(now) / 1000);
  if (seconds >= 1 && seconds <= 10) {
    const key = `${engine.phase}-${engine.currentGame}-${seconds}`;
    if (key !== warningKey) {
      warningKey = key;
      playWarningBeep();
    }
  }
}

function render(now = Date.now()) {
  const remainingSeconds = engine.getRemainingMs(now) / 1000;
  document.body.dataset.phase = engine.phase;
  elements.countdown.textContent = formatTime(remainingSeconds);

  if (engine.phase === "game") {
    elements.gameHeading.textContent = `GAME ${engine.currentGame}`;
    elements.statusText.textContent = engine.running ? "GAME IN PROGRESS" : "PAUSED";
  } else if (engine.phase === "changeover") {
    elements.gameHeading.textContent = "CHANGEOVER";
    const nextGame = Math.min(engine.currentGame + 1, engine.settings.totalGames);
    elements.statusText.textContent = engine.running ? `NEXT: GAME ${nextGame}` : "PAUSED";
  } else if (engine.phase === "complete") {
    elements.gameHeading.textContent = "ALL GAMES COMPLETE";
    elements.countdown.textContent = "00:00";
    elements.statusText.textContent = `${engine.settings.totalGames} GAMES FINISHED`;
  } else {
    elements.gameHeading.textContent = `GAME ${engine.currentGame}`;
    elements.statusText.textContent = "READY — PRESS START";
  }

  const [gameMinutes, gameSeconds] = splitTime(engine.settings.gameSeconds);
  const [changeMinutes, changeSeconds] = splitTime(engine.settings.changeoverSeconds);
  elements.settingsSummary.textContent = `${engine.settings.totalGames} games | Game ${gameMinutes}:${String(gameSeconds).padStart(2, "0")} | Changeover ${changeMinutes}:${String(changeSeconds).padStart(2, "0")}`;
  elements.soundSummary.textContent = `Voice ${speakEnabled ? "ON" : "OFF"} | ${audioContext ? "Sound enabled" : "Press Start once to enable sound"}`;

  elements.startButton.textContent = ["game", "changeover"].includes(engine.phase) && !engine.running ? "RESUME" : "START";
  elements.startButton.disabled = engine.running || engine.phase === "complete";
  elements.pauseButton.disabled = !engine.running;
  elements.previousButton.disabled = engine.currentGame <= 1;
  elements.nextButton.disabled = engine.currentGame >= engine.settings.totalGames;
  elements.fullscreenButton.textContent = document.fullscreenElement ? "EXIT FULL SCREEN" : "FULL SCREEN";
}

async function startOrResume() {
  await unlockAudio();
  await requestWakeLock();
  warningKey = "";
  const events = engine.startOrResume(Date.now());
  handleEvents(events);
  render();
}

function pause() {
  engine.pause(Date.now());
  render();
}

function reset() {
  engine.reset();
  warningKey = "";
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  releaseWakeLock();
  render();
}

function previousGame() {
  engine.previousGame();
  warningKey = "";
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  render();
}

function nextGame() {
  engine.nextGame();
  warningKey = "";
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  render();
}

function openSettings() {
  const [gameMinutes, gameSeconds] = splitTime(engine.settings.gameSeconds);
  const [changeMinutes, changeSeconds] = splitTime(engine.settings.changeoverSeconds);
  elements.totalGames.value = engine.settings.totalGames;
  elements.gameMinutes.value = gameMinutes;
  elements.gameSeconds.value = gameSeconds;
  elements.changeMinutes.value = changeMinutes;
  elements.changeSeconds.value = changeSeconds;
  elements.speakGameNumbers.checked = speakEnabled;
  elements.settingsError.textContent = "";
  elements.settingsDialog.showModal();
}

function closeSettings() {
  elements.settingsDialog.close();
}

function applySettings(event) {
  event.preventDefault();
  try {
    const gameMinutes = Number(elements.gameMinutes.value);
    const gameSeconds = Number(elements.gameSeconds.value);
    const changeMinutes = Number(elements.changeMinutes.value);
    const changeSeconds = Number(elements.changeSeconds.value);
    if (![gameMinutes, gameSeconds, changeMinutes, changeSeconds].every(Number.isInteger)) {
      throw new Error("All times must use whole numbers.");
    }
    if (gameMinutes < 0 || gameMinutes > 99 || changeMinutes < 0 || changeMinutes > 99 || gameSeconds < 0 || gameSeconds > 59 || changeSeconds < 0 || changeSeconds > 59) {
      throw new Error("Minutes must be 0–99 and seconds must be 0–59.");
    }

    engine.applySettings({
      totalGames: Number(elements.totalGames.value),
      gameSeconds: gameMinutes * 60 + gameSeconds,
      changeoverSeconds: changeMinutes * 60 + changeSeconds,
    });
    speakEnabled = elements.speakGameNumbers.checked;
    warningKey = "";
    savePreferences();
    closeSettings();
    render();
  } catch (error) {
    elements.settingsError.textContent = error.message;
  }
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      if (screen.orientation?.lock) {
        try { await screen.orientation.lock("landscape"); } catch { /* optional */ }
      }
    }
  } catch (error) {
    console.info("Full-screen mode was not available.", error);
  }
  render();
}

function updateConnectionStatus() {
  elements.connectionStatus.textContent = navigator.onLine ? "ONLINE" : "OFFLINE READY";
  elements.connectionStatus.classList.toggle("offline", !navigator.onLine);
}

function timerLoop() {
  const now = Date.now();
  const events = engine.tick(now);
  if (events.length) {
    warningKey = "";
    handleEvents(events);
  }
  checkWarning(now);
  render(now);
}

elements.startButton.addEventListener("click", startOrResume);
elements.pauseButton.addEventListener("click", pause);
elements.resetButton.addEventListener("click", reset);
elements.previousButton.addEventListener("click", previousGame);
elements.nextButton.addEventListener("click", nextGame);
elements.settingsButton.addEventListener("click", openSettings);
elements.fullscreenButton.addEventListener("click", toggleFullscreen);
elements.settingsForm.addEventListener("submit", applySettings);
elements.closeSettingsButton.addEventListener("click", closeSettings);
elements.cancelSettingsButton.addEventListener("click", closeSettings);
document.addEventListener("fullscreenchange", () => render());
window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && engine.running) requestWakeLock();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  elements.installButton.hidden = false;
});

elements.installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  elements.installButton.hidden = true;
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  elements.installButton.hidden = true;
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Offline service worker registration failed.", error);
    });
  });
}

setInterval(timerLoop, 100);
updateConnectionStatus();
render();
