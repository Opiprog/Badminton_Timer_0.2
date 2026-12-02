export const DEFAULT_SETTINGS = Object.freeze({
  totalGames: 20,
  gameSeconds: 210,
  changeoverSeconds: 60,
});

export class TimerEngine {
  constructor(settings = DEFAULT_SETTINGS) {
    this.settings = TimerEngine.validateSettings(settings);
    this.reset();
  }

  static validateSettings(settings) {
    const normalized = {
      totalGames: Number(settings.totalGames),
      gameSeconds: Number(settings.gameSeconds),
      changeoverSeconds: Number(settings.changeoverSeconds),
    };

    if (!Number.isInteger(normalized.totalGames) || normalized.totalGames < 1 || normalized.totalGames > 999) {
      throw new Error("Total games must be a whole number from 1 to 999.");
    }
    if (!Number.isInteger(normalized.gameSeconds) || normalized.gameSeconds < 1 || normalized.gameSeconds > 5999) {
      throw new Error("Game duration must be between 1 and 5,999 seconds.");
    }
    if (!Number.isInteger(normalized.changeoverSeconds) || normalized.changeoverSeconds < 0 || normalized.changeoverSeconds > 5999) {
      throw new Error("Changeover must be between 0 and 5,999 seconds.");
    }
    return normalized;
  }

  applySettings(settings) {
    this.settings = TimerEngine.validateSettings(settings);
    this.reset();
  }

  reset() {
    this.currentGame = 1;
    this.phase = "idle";
    this.running = false;
    this.remainingMs = this.settings.gameSeconds * 1000;
    this.deadline = null;
  }

  startOrResume(now = Date.now()) {
    if (this.phase === "complete" || this.running) return [];
    const events = [];
    if (this.phase === "idle") {
      this.phase = "game";
      this.remainingMs = this.settings.gameSeconds * 1000;
      events.push({ type: "game-start", game: this.currentGame });
    }
    this.deadline = now + this.remainingMs;
    this.running = true;
    return events;
  }

  pause(now = Date.now()) {
    if (!this.running) return;
    this.remainingMs = Math.max(0, this.deadline - now);
    this.deadline = null;
    this.running = false;
  }

  previousGame() {
    this.currentGame = Math.max(1, this.currentGame - 1);
    this.phase = "idle";
    this.running = false;
    this.remainingMs = this.settings.gameSeconds * 1000;
    this.deadline = null;
  }

  nextGame() {
    this.currentGame = Math.min(this.settings.totalGames, this.currentGame + 1);
    this.phase = "idle";
    this.running = false;
    this.remainingMs = this.settings.gameSeconds * 1000;
    this.deadline = null;
  }

  getRemainingMs(now = Date.now()) {
    return this.running ? Math.max(0, this.deadline - now) : Math.max(0, this.remainingMs);
  }

  tick(now = Date.now()) {
    if (!this.running || !["game", "changeover"].includes(this.phase)) return [];

    this.remainingMs = this.deadline - now;
    const events = [];
    let transitions = 0;

    // Handles a zero-second changeover and preserves elapsed time after a delayed tick.
    while (this.remainingMs <= 0 && this.running && transitions < 1000) {
      transitions += 1;
      const overrun = -this.remainingMs;

      if (this.phase === "game") {
        events.push({ type: "game-end", game: this.currentGame });
        if (this.currentGame >= this.settings.totalGames) {
          this.phase = "complete";
          this.running = false;
          this.remainingMs = 0;
          this.deadline = null;
          events.push({ type: "session-complete", game: this.currentGame });
          break;
        }

        this.phase = "changeover";
        this.remainingMs = this.settings.changeoverSeconds * 1000 - overrun;
        this.deadline = now + this.remainingMs;
        events.push({ type: "changeover-start", game: this.currentGame });
      } else {
        this.currentGame += 1;
        this.phase = "game";
        this.remainingMs = this.settings.gameSeconds * 1000 - overrun;
        this.deadline = now + this.remainingMs;
        events.push({ type: "game-start", game: this.currentGame });
      }
    }

    return events;
  }
}
