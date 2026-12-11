import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Award, BadgeCheck, BookOpen, Check, ChevronRight, Clock3,
  Command, DoorClosed, DoorOpen, Eye, KeyRound, Lightbulb, LockKeyhole, Pause,
  Play, RotateCcw, Shield, Sparkles, Volume2, VolumeX, X, Zap,
} from "lucide-react";
import {
  formatRational, formatTime, generateChallenge, matrixEqualsInput, modularInverse,
  parseRational, rankForScore, ROOM_INFO, sameRational,
} from "./engine.js";

const SAVE_KEY = "vault-heist-save-v1";
const freshSave = () => ({
  mode: null, room: 1, score: 0, completed: [], correct: 0, incorrect: 0, hints: 0,
  totalSeconds: 0, sound: true, paused: false, challenge: null, secondsLeft: 150,
  roomStart: null, phase: "matrix", matrixAnswer: [], scalarAnswer: "", textAnswer: "",
  roomHints: 0, stageHints: 0, roomIncorrect: 0, timeoutPenalized: false, recent: [], feedback: null,
  roomStats: null, bestScore: 0, achievements: [],
});

function readSave() {
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY), (_, value) => {
      if (value && typeof value === "object" && Object.keys(value).length === 1 && typeof value.__bigint === "string") {
        return BigInt(value.__bigint);
      }
      return value;
    });
    return stored ? { ...freshSave(), ...stored } : freshSave();
  } catch {
    console.warn("Saved heist data could not be read; starting a fresh run.");
    return freshSave();
  }
}

function useGame() {
  const [game, setGame] = useState(readSave);
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game, (_, value) =>
        typeof value === "bigint" ? { __bigint: value.toString() } : value));
    } catch (error) {
      console.warn("Game progress could not be saved to local storage.", error);
    }
  }, [game]);
  return [game, setGame];
}

function playTone(enabled, frequency = 620, duration = 0.09) {
  if (!enabled) return;
  try {
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
    oscillator.onended = () => context.close();
  } catch (error) {
    console.warn("Audio playback is unavailable.", error);
  }
}

function Header({ game, setGame, onInstructions }) {
  return <header className="topbar">
    <Link to="/" className="brand-lockup" aria-label="Vault Heist home">
      <span className="brand-mark"><LockKeyhole size={17} /></span>
      <span>VAULT<span className="brand-light">/</span>HEIST</span>
    </Link>
    <div className="topbar-right">
      <button className="quiet-button" onClick={onInstructions}><BookOpen size={15} /> <span>How to play</span></button>
      <span className="topbar-divider" />
      <button className="sound-button" aria-label={game.sound ? "Mute sound" : "Enable sound"}
        onClick={() => setGame((state) => ({ ...state, sound: !state.sound }))}>
        {game.sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
      </button>
    </div>
  </header>;
}

function PageFrame({ children, game, setGame, onInstructions, className = "" }) {
  return <div className={`app-shell ${className}`}>
    <Header game={game} setGame={setGame} onInstructions={onInstructions} />
    {children}
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
  </div>;
}

function Matrix({ values, size, label, editable = false, onChange, compact = false }) {
  return <div className={`matrix-wrap ${compact ? "matrix-compact" : ""}`}>
    <span className="sr-only">{label}</span>
    <div className="matrix-bracket" aria-hidden="true">[</div>
    <div className="matrix-grid" style={{ "--size": size }} role={editable ? "group" : "img"} aria-label={label}>
      {Array.from({ length: size * size }, (_, index) => {
        const row = Math.floor(index / size);
        const col = index % size;
        const value = values?.[row]?.[col] ?? "";
        return editable
          ? <input key={index} aria-label={`${label}, row ${row + 1}, column ${col + 1}`}
              inputMode="text" autoComplete="off" spellCheck="false" value={value}
              onChange={(event) => onChange(row, col, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const next = event.currentTarget.parentElement?.querySelectorAll("input")[index + 1];
                  next?.focus();
                }
              }} />
          : <span key={index}>{typeof value === "object" && value?.n !== undefined ? formatRational(value) : value}</span>;
      })}
    </div>
    <div className="matrix-bracket" aria-hidden="true">]</div>
  </div>;
}

function Landing({ game, setGame, onInstructions }) {
  const navigate = useNavigate();
  const daily = useMemo(() => {
    const date = new Date();
    const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    let value = seed;
    const random = () => { value = (value * 9301 + 49297) % 233280; return value / 233280; };
    return generateChallenge(1, [], random);
  }, []);
  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions} className="landing-page">
    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="live-dot" /> SECURE ACCESS BREACHED <span className="eyebrow-line" /></div>
          <h1>VAULT<br /><span>HEIST</span><sup>01</sup></h1>
          <p className="hero-tagline">Crack the Matrix.<br /><span>Escape the Vault.</span></p>
          <p className="hero-description">Five vaults. One impossible security system.<br />Your mind is the only key.</p>
          <div className="hero-actions">
            <button className="button button-primary button-large" onClick={() => navigate("/briefing")}>
              Start heist <ArrowRight size={17} />
            </button>
            <button className="button button-outline button-large" onClick={onInstructions}>
              <Play size={14} fill="currentColor" /> How to play
            </button>
          </div>
          <div className="hero-footnote"><Shield size={14} /> NO SIGNAL. NO BACKUP. JUST YOU.</div>
        </div>
        <div className="hero-visual" aria-label="Illustration of a secured bank vault">
          <div className="vault-halo" />
          <div className="vault-orbit orbit-one" /><div className="vault-orbit orbit-two" />
          <div className="vault-door">
            <div className="vault-inner">
              <div className="vault-rim" />
              <div className="vault-hub"><div className="hub-center"><LockKeyhole size={35} /></div><div className="hub-spoke" /></div>
              <div className="vault-bolt bolt-a" /><div className="vault-bolt bolt-b" />
              <div className="vault-bolt bolt-c" /><div className="vault-bolt bolt-d" />
              <span className="vault-label">SECURITY LEVEL<br /><b>OMEGA</b></span>
            </div>
          </div>
          <div className="scan-line" />
          <div className="code-float code-one">01001001<br />10110100<br />00110110</div>
          <div className="code-float code-two">DECRYPTING...<br /><span>KEY ACCEPTED</span></div>
          <div className="visual-caption"><span>01</span> CENTRAL RESERVE / 03:00 AM</div>
        </div>
      </section>
      <section className="landing-strip">
        <div className="strip-lead"><span className="section-index">01 / THE OPERATION</span><h2>Think like a<br /><em>cryptographer.</em></h2></div>
        <div className="skill-card"><span className="skill-number">01</span><KeyRound /><b>Matrix algebra</b><small>Determinants, inverses & cofactors</small></div>
        <div className="skill-card"><span className="skill-number">02</span><Command /><b>Hill cipher</b><small>Crack a real matrix-based code</small></div>
        <div className="skill-card"><span className="skill-number">03</span><Zap /><b>Beat the clock</b><small>Every second is a security risk</small></div>
      </section>
      <section className="daily-lock">
        <div className="daily-icon"><Command size={19} /></div>
        <div><span className="section-index">ONE LOCK / EVERY DAY</span><h2>Today's <em>daily challenge.</em></h2>
          <p>Same seeded matrix for every thief today. You have 150 seconds to crack the determinant.</p></div>
        <div className="daily-det"><span>LOCK ID</span><b>#{new Date().toISOString().slice(0, 10).replaceAll("-", "")}</b><small>2×2 / DET {formatRational(daily.determinant)}</small></div>
        <button className="button button-outline" onClick={() => {
          setGame((old) => ({
            ...freshSave(), mode: "heist", challenge: daily, room: 1, secondsLeft: 150,
            roomStart: Date.now(), bestScore: old.bestScore, sound: old.sound,
            recent: [daily.signature || JSON.stringify(daily.matrix)],
          }));
          navigate("/game/1");
        }}>Take the challenge <ArrowRight size={15} /></button>
      </section>
      <section className="mode-teaser">
        <div><span className="section-index">YOUR ENTRY POINT</span><h2>Choose your<br /><em>risk level.</em></h2></div>
        <div className="mode-teaser-cards">
          <div><span className="mode-label practice">01 / PRACTICE</span><b>Take your time.</b><small>Unlimited attempts. Every hint.</small></div>
          <div><span className="mode-label heist">02 / HEIST</span><b>Beat the alarm.</b><small>Timed runs. Score every move.</small></div>
          <div><span className="mode-label expert">03 / EXPERT</span><b>No second chances.</b><small>Harder locks. Shorter fuse.</small></div>
        </div>
      </section>
      <footer className="site-footer"><span>VAULT/HEIST <i>—</i> FIELD MANUAL 01</span><span>DAILY CHALLENGE <b>#{new Date().toISOString().slice(0, 10).replaceAll("-", "")}</b> <span className="daily-preview">DET {formatRational(daily.determinant)}</span></span></footer>
    </main>
  </PageFrame>;
}

function Briefing({ game, setGame, onInstructions }) {
  const navigate = useNavigate();
  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions}>
    <main className="content-page briefing-page">
      <Link to="/" className="back-link"><ArrowLeft size={15} /> BACK TO SURFACE</Link>
      <div className="briefing-heading">
        <div><span className="section-index">INCOMING TRANSMISSION / 00:17:42</span><h1>Mission<br /><em>briefing.</em></h1></div>
        <div className="mission-stamp"><span>OPERATION</span><b>BLACK<br />MATRIX</b><small>CLASSIFIED // 01</small></div>
      </div>
      <div className="briefing-grid">
        <section className="brief-story">
          <span className="section-index">THE JOB</span>
          <p className="story-quote">“You have entered the most secure bank in the city. Five vaults protect the central treasure. Every door is encrypted using matrix algebra. Solve the equations, defeat the security system, and escape before the alarm activates.”</p>
          <div className="mission-objectives">
            <span className="section-index">MISSION OBJECTIVES</span>
            {["Breach five progressively secured vaults", "Crack the 2×2 and 3×3 matrix locks", "Decrypt the final Hill cipher message", "Exit before the alarm catches your signal"].map((item, index) =>
              <div key={item}><span>0{index + 1}</span><p>{item}</p><Check size={14} /></div>)}
          </div>
        </section>
        <aside className="brief-facts">
          <div><span>ROOMS</span><b>05</b><small>THE ENTRY → THE MASTER VAULT</small></div>
          <div><span>TOOLS REQUIRED</span><b>Matrix algebra</b><small>Determinants / Cofactors / Inverses / Hill cipher</small></div>
          <div><span>GAME MODES</span><b>01 / 02 / 03</b><small>PRACTICE · HEIST · EXPERT</small></div>
          <div><span>BEST SCORE</span><b>{game.bestScore.toLocaleString()}</b><small>{game.bestScore ? "YOUR PERSONAL RECORD" : "YOUR RECORD STARTS HERE"}</small></div>
        </aside>
      </div>
      <div className="briefing-bottom"><span><span className="live-dot" /> EXTRACTION WINDOW OPEN</span>
        <button className="button button-primary button-large" onClick={() => navigate("/modes")}>Choose your mode <ArrowRight size={17} /></button></div>
    </main>
  </PageFrame>;
}

function ModeSelect({ game, setGame, onInstructions }) {
  const navigate = useNavigate();
  const modes = [
    { id: "practice", number: "01", name: "Practice", descriptor: "Learn the system.", details: ["No countdown", "Unlimited attempts", "All hints + full explanations"], color: "practice", icon: <BookOpen /> },
    { id: "heist", number: "02", name: "Heist", descriptor: "Beat the alarm.", details: ["150 seconds per room", "5 attempts per room", "Hints cost 15 seconds"], color: "heist", icon: <Clock3 /> },
    { id: "expert", number: "03", name: "Expert", descriptor: "One shot. No mercy.", details: ["100 seconds per room", "3 attempts per room", "Only 2 hints per room"], color: "expert", icon: <Zap /> },
  ];
  const choose = (mode) => {
    setGame((old) => ({ ...freshSave(), sound: old.sound, bestScore: old.bestScore, mode, room: 1 }));
    navigate("/game/1");
  };
  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions}>
    <main className="content-page mode-page">
      <Link to="/briefing" className="back-link"><ArrowLeft size={15} /> MISSION BRIEFING</Link>
      <div className="section-index">SELECT YOUR APPROACH / NO TURNING BACK</div>
      <h1>Pick your<br /><em>poison.</em></h1>
      <p className="page-intro">The security system adapts to your approach. Choose wisely, thief.</p>
      <div className="mode-grid">
        {modes.map((mode) => <button key={mode.id} className={`mode-card ${mode.color}`} onClick={() => choose(mode.id)}>
          <div className="mode-card-top"><span>{mode.number} / MODE</span>{mode.icon}</div>
          <h2>{mode.name}<br /><em>{mode.descriptor}</em></h2>
          <ul>{mode.details.map((item) => <li key={item}><Check size={13} />{item}</li>)}</ul>
          <div className="mode-select-link">SELECT MODE <ArrowRight size={15} /></div>
        </button>)}
      </div>
      <div className="mode-foot"><Shield size={15} /> Your progress is saved automatically on this device.</div>
    </main>
  </PageFrame>;
}

const hintText = (challenge, index, phase) => {
  if (phase === "cipher") {
    const det = challenge.determinant;
    const detInverse = modularInverse(det);
    const hints = [
      `The key determinant is ${det} (mod 26). Its gcd with 26 is 1, so this key can be reversed.`,
      `The determinant's modular inverse is ${detInverse}. Multiply the adjugate of the key by ${detInverse} modulo 26.`,
      "For a 2×2 key [[a,b],[c,d]], the adjugate is [[d,-b],[-c,a]]. Reduce each entry modulo 26.",
      "Use the inverse key on each ciphertext pair as a column vector: P = K⁻¹C (mod 26). Map 0–25 back to A–Z.",
    ];
    return {
      message: hints[index],
      matrix: index === 2 ? challenge.inverseKey : null,
    };
  }
  const det = formatRational(challenge.determinant);
  const determinantOnly = challenge.kind === "determinant" || challenge.kind === "determinant3";
  if (determinantOnly) {
    const terms = challenge.matrix[0].map((entry, column) =>
      `${entry} × (${formatRational(challenge.cofactors[0][column])})`).join(" + ");
    const hints = [
      "Remove one row and one column for each entry. For this 3×3 lock, each minor is a 2×2 determinant.",
      `Apply the checkerboard signs ${challenge.matrix.length === 3 ? "(+ − + / − + − / + − +)" : "(+ − / − +)"} to turn the minors into cofactors.`,
      `Expand across row one: det(A) = ${challenge.matrix[0].map((_, column) => `a₁${column + 1}C₁${column + 1}`).join(" + ")}. The cofactor signs are already included.`,
      `Substitute the first-row values and cofactors, then add the products: ${terms}.`,
    ];
    return { message: hints[index], matrix: index === 0 ? challenge.minors : index === 1 ? challenge.cofactors : null };
  }
  const hints = [
    "Start by removing one row and one column at a time. Each remaining submatrix gives one minor.",
    `Apply the checkerboard signs ${challenge.matrix.length === 3 ? "(+ − + / − + − / + − +)" : "(+ − / − +)"}. The cofactor matrix is the minors matrix with alternating signs.`,
    "Transpose the cofactor matrix to get the adjugate. Keep the row/column order exact.",
    `Divide every adjugate entry by det(A) = ${det}. Reduce each fraction to simplest terms.`,
  ];
  return {
    message: hints[index],
    matrix: index === 0 ? challenge.minors : index === 1 ? challenge.cofactors : index === 2 ? challenge.adjugate : null,
  };
};

function diagnoseMatrix(challenge, values) {
  const submitted = values.map((row) => row.map(parseRational));
  if (submitted.some((row) => row.some((value) => value === null))) return "Use integers or simplified fractions such as −3 or 2/5 in every cell.";
  if (matrixEqualsInput(values, challenge.minors)) return "You entered the minors matrix. Apply the alternating cofactor signs, then transpose before dividing by the determinant.";
  if (matrixEqualsInput(values, challenge.cofactors)) return "Your cofactors are right, but the inverse needs the transpose of that matrix: the adjugate.";
  if (matrixEqualsInput(values, challenge.adjugate)) return "The adjugate is correct. The final step is dividing every entry by the determinant.";
  const wrongTranspose = challenge.inverse && matrixEqualsInput(values, challenge.inverse.map((row, i) => challenge.inverse.map((_, j) => challenge.inverse[j][i])));
  if (wrongTranspose) return "The entries look transposed. Remember: inverse = adjugate / determinant, and the adjugate is already transposed.";
  return "Recheck the cofactor signs and transpose order, then divide each adjugate entry by the determinant.";
}

function matrixAnswerValid(values, expected) {
  return expected && matrixEqualsInput(values, expected);
}

function GameRoom({ game, setGame, onInstructions }) {
  const { room: roomParam } = useParams();
  const navigate = useNavigate();
  const room = Number(roomParam);
  const info = ROOM_INFO[room - 1];
  const challenge = game.challenge;
  const timerEnabled = game.mode !== "practice";
  const [timeUp, setTimeUp] = useState(false);
  const phase = game.phase || "matrix";
  const activeStage = challenge?.kind === "final" && phase === "cipher" ? "cipher" : challenge?.kind;
  const attemptLimit = game.mode === "expert" ? 3 : 5;
  const attemptsExhausted = timerEnabled && game.roomIncorrect >= attemptLimit;

  useEffect(() => {
    if (!game.mode || !info) return;
    if (game.room !== room || !challenge) {
      const nextChallenge = generateChallenge(room, game.recent, Math.random, game.mode);
      setGame((old) => ({
        ...old, room, challenge: nextChallenge, roomStart: Date.now(),
        secondsLeft: old.mode === "expert" ? 100 : 150, paused: false,
        phase: "matrix", matrixAnswer: [], scalarAnswer: "", textAnswer: "",
        roomHints: 0, stageHints: 0, roomIncorrect: 0, timeoutPenalized: false, feedback: null, roomStats: null,
        recent: [...old.recent, nextChallenge.signature || JSON.stringify(nextChallenge.matrix || nextChallenge.key)].slice(-7),
      }));
    }
  }, [room, game.mode, game.room, challenge, game.recent, setGame, info]);

  useEffect(() => {
    if (!timerEnabled || game.paused || attemptsExhausted || !challenge || game.secondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => setGame((old) => {
      if (old.paused || old.secondsLeft <= 0) return old;
      return { ...old, secondsLeft: old.secondsLeft - 1, totalSeconds: old.totalSeconds + 1 };
    }), 1000);
    return () => window.clearInterval(timer);
  }, [timerEnabled, game.paused, attemptsExhausted, game.secondsLeft, challenge, setGame]);

  useEffect(() => {
    if (timerEnabled && game.secondsLeft <= 0 && challenge && !game.timeoutPenalized) {
      setTimeUp(true);
      setGame((old) => old.timeoutPenalized ? old : {
        ...old, timeoutPenalized: true, score: Math.max(0, old.score - 250),
        incorrect: old.incorrect + 1, roomIncorrect: old.roomIncorrect + 1,
      });
    } else if (timerEnabled && game.secondsLeft <= 0 && challenge) setTimeUp(true);
  }, [timerEnabled, game.secondsLeft, game.timeoutPenalized, challenge, setGame]);

  useEffect(() => {
    const listener = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "enter") submitAnswer();
      if (event.key === "Escape") setGame((old) => ({ ...old, paused: !old.paused }));
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });

  const updateGrid = (row, col, value) => setGame((old) => {
    const size = old.challenge.kind === "final" && old.phase === "matrix" ? 3 : old.challenge.matrix?.length || 2;
    const answers = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => old.matrixAnswer?.[i]?.[j] || ""));
    answers[row][col] = value;
    return { ...old, matrixAnswer: answers };
  });
  const applyWrong = (message) => {
    const cipherStage = challenge.kind === "cipher" || (challenge.kind === "final" && phase === "cipher");
    const details = cipherStage
      ? [
          `det(K) ≡ ${challenge.determinant} (mod 26)`,
          `det(K)⁻¹ ≡ ${modularInverse(challenge.determinant)} (mod 26)`,
          `K⁻¹ mod 26 = ${challenge.inverseKey.map((row) => `[${row.join(", ")}]`).join(" ")}`,
          "Decrypt each pair with P = K⁻¹C (mod 26), then map 0–25 to A–Z.",
        ]
      : [
          `det(A) = ${formatRational(challenge.determinant)}`,
          `Minors: ${challenge.minors.map((row) => `[${row.map(formatRational).join(", ")}]`).join(" ")}`,
          `Cofactors: ${challenge.cofactors.map((row) => `[${row.map(formatRational).join(", ")}]`).join(" ")}`,
          `Adjugate: ${challenge.adjugate.map((row) => `[${row.map(formatRational).join(", ")}]`).join(" ")}`,
          challenge.inverse
            ? `Inverse: ${challenge.inverse.map((row) => `[${row.map(formatRational).join(", ")}]`).join(" ")}`
            : "det(A) = 0, so A is singular and has no inverse.",
        ];
    playTone(game.sound, 180, 0.17);
    setGame((old) => ({ ...old, incorrect: old.incorrect + 1, roomIncorrect: old.roomIncorrect + 1,
      score: Math.max(0, old.score - (old.mode === "practice" ? 0 : 75)), feedback: { ok: false, message, details } }));
  };
  const submitAnswer = useCallback(() => {
    if (!challenge || game.paused || timeUp || attemptsExhausted) return;
    const isCipher = challenge.kind === "cipher" || (challenge.kind === "final" && phase === "cipher");
    if (isCipher) {
      const expected = challenge.plainText.toUpperCase();
      const given = game.textAnswer.replace(/[^a-z]/gi, "").toUpperCase();
      if (given === expected) {
        if (challenge.kind === "final" && phase !== "cipher") {
          setGame((old) => ({ ...old, correct: old.correct + 1, phase: "cipher", stageHints: 0, matrixAnswer: [], textAnswer: "", feedback: { ok: true, message: "Matrix lock released. Cipher uplink engaged — one last decryption." } }));
          playTone(game.sound, 840);
          return;
        }
        finishRoom();
      } else {
        const partial = [...given].findIndex((char, index) => char !== expected[index]);
        applyWrong(partial >= 0 ? `Cipher mismatch at character ${partial + 1}. Recheck the inverse key and multiply each ciphertext block modulo 26.` : "Ciphertext is still encrypted. Use the inverse key on each letter pair, working modulo 26.");
      }
      return;
    }
    if (challenge.kind === "inverse2" || challenge.kind === "final") {
      const expected = challenge.inverse;
      if (matrixAnswerValid(game.matrixAnswer, expected)) {
        if (challenge.kind === "final") {
          setGame((old) => ({ ...old, correct: old.correct + 1, phase: "cipher", stageHints: 0, matrixAnswer: [], feedback: { ok: true, message: "Inverse verified. The master vault's cipher has activated." } }));
          playTone(game.sound, 840);
          return;
        }
        finishRoom();
      } else applyWrong(diagnoseMatrix(challenge, game.matrixAnswer));
      return;
    }
    const answer = parseRational(game.scalarAnswer);
    if (!answer) {
      applyWrong("Enter a valid integer or fraction. A blank answer is not a valid code.");
      return;
    }
    if (sameRational(answer, challenge.determinant)) finishRoom();
    else applyWrong(`That determinant doesn't match. Expand along the first row: use alternating signs and the minors beneath each entry.`);
  }, [challenge, game, phase, timeUp, attemptsExhausted]);

  const finishRoom = useCallback(() => {
    const elapsed = game.mode === "practice" ? Math.floor((Date.now() - (game.roomStart || Date.now())) / 1000) : (game.mode === "expert" ? 100 : 150) - game.secondsLeft;
    const speedBonus = Math.min(game.secondsLeft, game.mode === "expert" ? 100 : 150) * 3;
    const accuracyBonus = Math.max(0, 100 - game.roomIncorrect * 20);
    const expertBonus = game.mode === "expert" ? 200 : 0;
    const roomScore = game.mode === "practice" ? 300 : Math.max(120, 500 + speedBonus + accuracyBonus + expertBonus - game.roomHints * 80);
    playTone(game.sound, 980, 0.16);
    const completed = game.completed.includes(room) ? game.completed : [...game.completed, room];
    setGame((old) => {
      const nextScore = old.score + roomScore;
      const newAchievements = [...old.achievements];
      if (room === 5 && old.hints === 0 && old.incorrect === 0 && !newAchievements.includes("clean")) newAchievements.push("clean");
      if (room === 5 && !newAchievements.includes("master")) newAchievements.push("master");
      return { ...old, completed, score: nextScore, correct: old.correct + (challenge?.kind === "final" ? 0 : 1),
        totalSeconds: old.totalSeconds + (old.mode === "practice" ? elapsed : 0),
        bestScore: Math.max(old.bestScore, nextScore), roomStats: { elapsed, roomScore, hints: old.roomHints },
        feedback: { ok: true, message: "Access granted. Vault seal disengaged." }, paused: false, achievements: newAchievements };
    });
    navigate(`/complete/${room}`);
  }, [game, room, challenge, setGame, navigate]);

  const requestHint = (index) => {
    if (game.mode === "expert" ? game.roomHints >= 2 : game.stageHints >= 4) return;
    const hint = hintText(challenge, index, activeStage === "cipher" ? "cipher" : "matrix");
    setGame((old) => ({ ...old, roomHints: old.roomHints + 1, stageHints: old.stageHints + 1, hints: old.hints + 1,
      secondsLeft: old.mode === "practice" ? old.secondsLeft : Math.max(0, old.secondsLeft - 15),
      score: old.mode === "practice" ? old.score : Math.max(0, old.score - 80),
      feedback: { ok: null, message: hint.message, matrix: hint.matrix } }));
    playTone(game.sound, 440);
  };

  const restartRoom = () => {
    const nextChallenge = generateChallenge(room, game.recent, Math.random, game.mode);
    setGame((old) => ({ ...old, challenge: nextChallenge, roomStart: Date.now(), secondsLeft: old.mode === "expert" ? 100 : 150,
      phase: "matrix", matrixAnswer: [], scalarAnswer: "", textAnswer: "", roomHints: 0, stageHints: 0, roomIncorrect: 0,
      timeoutPenalized: false, feedback: null, paused: false,
      recent: [...old.recent, nextChallenge.signature || JSON.stringify(nextChallenge.matrix || nextChallenge.key)].slice(-7) }));
    setTimeUp(false);
  };
  if (!game.mode) return <Navigate to="/modes" replace />;
  if (!info || room < 1 || room > 5) return <Navigate to="/" replace />;
  if (!challenge) return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions}><div className="loading-state"><div className="loader-ring" />INTERCEPTING VAULT SIGNAL...</div></PageFrame>;

  const matrixSize = challenge.matrix?.length || 2;
  const needsMatrix = challenge.kind === "inverse2" || challenge.kind === "final";
  const isCipher = activeStage === "cipher";
  const matrixInputs = game.matrixAnswer?.length === matrixSize ? game.matrixAnswer : Array.from({ length: matrixSize }, () => Array(matrixSize).fill(""));
  const hintLimit = game.mode === "expert" ? 2 : 4;
  const visibleHintCount = game.mode === "expert" ? game.roomHints : game.stageHints;
  const hintLabels = isCipher
    ? ["Check the key determinant", "Invert the determinant mod 26", "Build the inverse key", "Decrypt each letter pair"]
    : challenge.kind === "determinant" || challenge.kind === "determinant3"
      ? ["Find the minors", "Apply cofactor signs", "Expand the first row", "Combine the signed terms"]
      : ["Find the minors", "Apply cofactors", "Transpose the matrix", "Finish the inverse"];

  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions} className="game-shell">
    <main className="game-page">
      <div className="game-topline">
        <div className="room-title"><Link to="/briefing" aria-label="Back to briefing"><ArrowLeft size={15} /></Link><span>ROOM {String(room).padStart(2, "0")} <i>/ 05</i></span><b>{info.title}</b></div>
        <div className="mission-progress">{ROOM_INFO.map((item, index) => <span key={item.icon} className={index + 1 <= room ? "passed" : ""} />)}</div>
        <div className="game-metrics">
          <span><Award size={14} /> <b>{game.score.toLocaleString()}</b><small> SCORE</small></span>
          <span className={`timer ${game.secondsLeft < 30 ? "urgent" : ""}`}><Clock3 size={14} /> <b>{game.mode === "practice" ? "∞" : formatTime(game.secondsLeft)}</b></span>
          <button className="icon-control" onClick={() => setGame((old) => ({ ...old, paused: !old.paused }))} aria-label={game.paused ? "Resume" : "Pause"}>
            {game.paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </div>
      </div>
      <div className="game-layout">
        <aside className="mission-rail">
          <div className="rail-heading"><span className="section-index">LIVE OPERATION</span><span className="live-tag"><i /> ACTIVE</span></div>
          <div className="story-panel">
            <span className="story-room">0{room} — {info.title.toUpperCase()}</span>
            <h2>{room === 1 ? "The first lock is a warm-up." : room === 2 ? "No room for sloppy signs." : room === 3 ? "The trap is in the determinant." : room === 4 ? "A message is buried in the matrix." : "One final door. Two final locks."}</h2>
            <p>{room === 1 ? "The entry vault is protected by a determinant lock. Find the minors, expand across the first row, and enter the determinant." :
              room === 2 ? "A 2×2 key protects the security vault. Build its inverse: cofactors, transpose, then divide by the determinant." :
              room === 3 ? "This lock is built for a false move. Calculate the 3×3 determinant carefully; zero means the matrix is singular." :
              room === 4 ? "The vault's keypad speaks Hill cipher. Use the encrypted message and key to recover the original plaintext." :
              "The master vault requires a 3×3 inverse, then a final Hill cipher decryption. Keep your head."}</p>
            <div className="story-quote-small"><span>“</span>Every lock has a weakness. Find the pattern.</div>
          </div>
          <div className="skill-chip"><span>YOU'RE TESTING</span><b>{info.skill}</b></div>
          <div className="run-stats"><span>ATTEMPTS<b>{game.correct + game.incorrect}</b></span>          <span>HINTS<b>{game.roomHints} USED</b></span></div>
          <button className="restart-link" onClick={restartRoom}><RotateCcw size={13} /> RESTART THIS ROOM</button>
        </aside>
        <section className="vault-stage">
          <div className="stage-topline"><span><span className="live-dot" /> SECURITY LOCK ENGAGED</span><span>ENCRYPTION / {isCipher ? "HILL-26" : `${matrixSize}×${matrixSize}-MATRIX`}</span></div>
          <div className={`stage-vault ${game.feedback?.ok ? "vault-unlocked" : ""}`}>
            <div className="stage-vault-rings"><div /><div /><div /></div>
            <div className="stage-vault-core">
              <div className="lock-display">
                {isCipher ? <>
                  <span className="display-label">CIPHERTEXT INTERCEPTED</span>
                  <div className="cipher-text">{challenge.encrypted.match(/.{1,2}/g)?.join(" ")}</div>
                  <span className="cipher-key-caption">KEY MATRIX · MOD 26</span>
                  <Matrix values={challenge.key} size={2} label="Hill cipher key matrix" compact />
                </> : <>
                  <span className="display-label">{needsMatrix ? "ENCRYPTED MATRIX" : "SECURITY MATRIX"}</span>
                  <Matrix values={challenge.matrix} size={matrixSize} label="Security matrix" />
                  <div className="det-readout"><span>DETERMINANT</span><span>?</span><i>LOCKED</i></div>
                </>}
              </div>
              <div className="vault-wheel"><div className="wheel-grip grip-one" /><div className="wheel-grip grip-two" /><div className="wheel-grip grip-three" /><div className="wheel-grip grip-four" /><div className="wheel-core"><LockKeyhole size={19} /></div></div>
            </div>
          </div>
          <div className="stage-instruction"><span className="instruction-icon"><Sparkles size={14} /></span>
            <p>{isCipher ? "DECRYPT the intercepted message. Enter the original letters, ignoring spaces." :
              needsMatrix ? "CALCULATE the inverse matrix. Enter every entry as an integer or simplified fraction." :
              "CALCULATE the determinant. Enter your exact result (integer or fraction)."}</p>
          </div>
          <div className="stage-foot"><span>LOCAL COMPUTATION ACTIVE</span><span><span className="live-dot" /> ENCRYPTION ONLINE</span></div>
        </section>
        <aside className="answer-rail">
          <div className="answer-heading"><span className="section-index">DECRYPTION CONSOLE</span><span className="answer-step">STEP {isCipher ? "02" : "01"} / {challenge.kind === "final" ? "02" : "01"}</span></div>
          <h2>{isCipher ? "Enter the<br /><em>plaintext.</em>" : needsMatrix ? <>Build the<br /><em>inverse.</em></> : <>Break the<br /><em>determinant.</em></>}</h2>
          <p className="answer-help">{isCipher ? "Translate each decrypted number back to its letter. No spaces needed." :
            needsMatrix ? "A⁻¹ = adj(A) / det(A). Enter simplified fractions where needed." :
            "Expand across row one. Keep the alternating signs in order."}</p>
          <div className="answer-input-area">
            {isCipher ? <label className="text-answer-label">DECRYPTED MESSAGE
              <input className="cipher-input" type="text" autoCapitalize="characters" autoComplete="off" spellCheck="false"
                placeholder="ENTER MESSAGE" value={game.textAnswer} onChange={(event) => setGame((old) => ({ ...old, textAnswer: event.target.value.toUpperCase() }))} />
            </label> : needsMatrix
              ? <Matrix values={matrixInputs} size={matrixSize} label="Your inverse matrix answer" editable onChange={updateGrid} />
              : <label className="scalar-label">YOUR DETERMINANT
                <input type="text" inputMode="text" placeholder="e.g. 12 or −3/2" value={game.scalarAnswer}
                  aria-label="Enter determinant" onChange={(event) => setGame((old) => ({ ...old, scalarAnswer: event.target.value }))} />
              </label>}
          </div>
          <button className="button button-primary submit-button" onClick={submitAnswer} disabled={game.paused || timeUp || attemptsExhausted}>
            Test the lock <ArrowRight size={16} /><kbd>⌘ ↵</kbd>
          </button>
          {game.feedback && <div className={`feedback-box ${game.feedback.ok === true ? "success" : game.feedback.ok === false ? "error" : "hint"}`} role="status">
            <span>{game.feedback.ok === true ? <BadgeCheck size={15} /> : game.feedback.ok === false ? <X size={15} /> : <Lightbulb size={15} />}</span>
            <div><p>{game.feedback.message}</p>
              {game.feedback.matrix && <Matrix values={game.feedback.matrix} size={game.feedback.matrix.length} label="Hint matrix" compact />}
              {game.feedback.details && <div className="working-details">{game.feedback.details.map((line) => <span key={line}>{line}</span>)}</div>}
            </div>
          </div>}
          <div className="hints-panel">
            <div className="hints-header"><span><Lightbulb size={14} /> PROGRESSIVE HINTS</span><small>{visibleHintCount} USED</small></div>
            <div className="hint-list">{Array.from({ length: hintLimit }, (_, index) => {
              const isUsed = index < visibleHintCount;
              return <button key={index} onClick={() => requestHint(index)} disabled={isUsed || visibleHintCount >= hintLimit || (game.mode === "expert" && game.roomHints >= hintLimit) || game.paused || timeUp || attemptsExhausted}
                className={`hint-row ${isUsed ? "used" : ""}`}>
                <span>{isUsed ? <Eye size={13} /> : <span className="hint-number">0{index + 1}</span>}</span>
                <b>{hintLabels[index]}</b>
                {!isUsed && <ChevronRight size={14} />}
              </button>;
            })}</div>
            <small className="hint-cost">{game.mode === "practice" ? "NO PENALTY IN PRACTICE" : "−15 SEC  /  −80 PTS EACH"}</small>
          </div>
        </aside>
      </div>
    </main>
    <AnimatePresence>
      {game.paused && <Overlay title="Heist paused." eyebrow="TIME FROZEN / SECURITY ON HOLD" icon={<Pause size={23} />}
        body="Take a breath. The countdown is stopped until you resume."
        primary="Resume heist" onPrimary={() => setGame((old) => ({ ...old, paused: false }))} secondary="Restart room" onSecondary={restartRoom} />}
      {timeUp && <Overlay title="The alarm is live." eyebrow="TIME EXPIRED / OPERATION COMPROMISED" icon={<Clock3 size={23} />}
        body="The vault sealed before you cracked it. Retry this room with a fresh lock."
        primary="Retry room" onPrimary={restartRoom} secondary="Abort heist" onSecondary={() => navigate("/results")} />}
      {attemptsExhausted && !timeUp && <Overlay title="Security locked you out." eyebrow="ATTEMPTS EXHAUSTED / LOCKOUT ACTIVE" icon={<Shield size={23} />}
        body={`This mode allows ${attemptLimit} incorrect attempts per room. The lock has reset its defenses.`}
        primary="Retry room" onPrimary={restartRoom} secondary="Abort heist" onSecondary={() => navigate("/results")} />}
    </AnimatePresence>
  </PageFrame>;
}

function Overlay({ title, eyebrow, icon, body, primary, onPrimary, secondary, onSecondary }) {
  return <motion.div className="overlay-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div className="overlay-card" initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <div className="overlay-icon">{icon}</div><span className="section-index">{eyebrow}</span>
      <h2>{title}</h2><p>{body}</p>
      <button className="button button-primary" onClick={onPrimary}>{primary} <ArrowRight size={15} /></button>
      <button className="text-button" onClick={onSecondary}>{secondary}</button>
    </motion.div>
  </motion.div>;
}

function Complete({ game, setGame, onInstructions }) {
  const { room: roomParam } = useParams();
  const navigate = useNavigate();
  const room = Number(roomParam);
  const stats = game.roomStats || { elapsed: 0, roomScore: 0, hints: 0 };
  const next = room < 5;
  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions} className="completion-page">
    <main className="completion-content">
      <div className="completion-visual"><div className="completion-rays" /><div className="completion-door"><div className="completion-wheel"><DoorOpen size={47} /></div></div>
        <div className="success-orbit">ACCESS GRANTED · ACCESS GRANTED ·</div></div>
      <span className="section-index"><span className="live-dot" /> VAULT {String(room).padStart(2, "0")} BREACHED</span>
      <h1>Seal<br /><em>broken.</em></h1>
      <p className="completion-intro">{ROOM_INFO[room - 1]?.title} is open. The next security layer is already waking up.</p>
      <div className="completion-stats"><div><span>ROOM TIME</span><b>{formatTime(stats.elapsed)}</b></div><div><span>ROOM SCORE</span><b>+{stats.roomScore.toLocaleString()}</b></div><div><span>HINTS USED</span><b>{stats.hints} / 4</b></div></div>
      <div className="completion-actions">
        <button className="button button-primary button-large" onClick={() => navigate(next ? `/game/${room + 1}` : "/results")}>
          {next ? "Enter next vault" : "See final results"} <ArrowRight size={17} />
        </button>
        <button className="button button-outline" onClick={() => navigate("/results")}>End heist</button>
      </div>
      <div className="completion-progress">{game.completed.length} OF 5 VAULTS SECURED <span>{game.completed.length === 5 ? "ALL ACCESS POINTS CLEAR" : "KEEP MOVING"}</span></div>
    </main>
  </PageFrame>;
}

function Results({ game, setGame, onInstructions }) {
  const navigate = useNavigate();
  const accuracy = game.correct + game.incorrect ? Math.round((game.correct / (game.correct + game.incorrect)) * 100) : 0;
  const mastered = [...new Set(game.completed.flatMap((room) => ROOM_INFO[room - 1]?.skill.split(" & ") || []))];
  const achieved = game.completed.length === 5;
  const restart = () => {
    const bestScore = Math.max(game.bestScore, game.score);
    setGame({ ...freshSave(), bestScore, sound: game.sound });
    navigate("/");
  };
  return <PageFrame game={game} setGame={setGame} onInstructions={onInstructions} className="results-page">
    <main className="results-content">
      <span className="section-index"><span className={`live-dot ${achieved ? "" : "muted-dot"}`} /> {achieved ? "OPERATION COMPLETE / ALL VAULTS BREACHED" : "OPERATION DEBRIEF / SIGNAL LOST"}</span>
      <h1>{achieved ? <>You made<br /><em>history.</em></> : <>The city<br /><em>remembers.</em></>}</h1>
      <div className="rank-plaque"><Award size={22} /><div><span>YOUR RANK</span><b>{rankForScore(game.score)}</b></div><span className="rank-score">{game.score.toLocaleString()} PTS</span></div>
      <div className="result-layout">
        <section className="result-main">
          <div className="result-score-card"><span>FINAL SCORE</span><b>{game.score.toLocaleString()}</b><small>PERSONAL BEST {Math.max(game.bestScore, game.score).toLocaleString()}</small></div>
          <div className="result-stats-grid"><div><DoorClosed /><span>VAULTS OPENED</span><b>{game.completed.length} <small>/ 5</small></b></div>
            <div><Clock3 /><span>TIME IN THE VAULT</span><b>{formatTime(game.totalSeconds)}</b></div>
            <div><BadgeCheck /><span>ACCURACY</span><b>{accuracy}%</b></div>
            <div><Lightbulb /><span>HINTS USED</span><b>{game.hints}</b></div></div>
        </section>
        <aside className="result-side"><span className="section-index">SKILLS IN YOUR TOOLKIT</span>
          {mastered.length ? mastered.map((skill) => <div className="mastered-skill" key={skill}><Check size={13} />{skill}</div>) : <p className="no-skills">Complete a vault to build your skill record.</p>}
          <div className="achievement-box"><span><Sparkles size={13} /> BADGES</span>
            {game.achievements.includes("clean") && <small><Award size={12} /> Clean getaway</small>}
            {game.achievements.includes("master") && <small><Award size={12} /> Master of the vault</small>}
            {!game.achievements.length && <small>Badges unlock as you play.</small>}
          </div>
        </aside>
      </div>
      <div className="results-actions"><button className="button button-primary button-large" onClick={restart}><RotateCcw size={15} /> Run it back</button><button className="button button-outline" onClick={() => navigate("/")}>Return to surface</button></div>
    </main>
  </PageFrame>;
}

function InstructionsModal({ close }) {
  return <motion.div className="overlay-backdrop instructions-backdrop" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div className="instructions-card" onClick={(event) => event.stopPropagation()} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <button className="modal-close" onClick={close} aria-label="Close instructions"><X size={18} /></button>
      <span className="section-index">FIELD MANUAL / QUICK START</span><h2>How to<br /><em>crack the vault.</em></h2>
      <div className="manual-step"><span>01</span><p><b>Read the lock.</b> Use the displayed matrix, key, and room briefing to understand the challenge.</p></div>
      <div className="manual-step"><span>02</span><p><b>Work it out.</b> Enter integers or simplified fractions. For Hill ciphers, enter the plaintext letters.</p></div>
      <div className="manual-step"><span>03</span><p><b>Use hints wisely.</b> Four steps reveal the method gradually. Timed modes cost 15 seconds and 80 points each.</p></div>
      <div className="manual-step"><span>04</span><p><b>Pause with Esc.</b> Practice has no timer. Your progress saves automatically on this device.</p></div>
      <div className="manual-formula"><span>2×2 INVERSE</span><b>A⁻¹ = <span>1</span>/<i>ad − bc</i> · [[d, −b], [−c, a]]</b></div>
      <button className="button button-primary" onClick={close}>Got it <Check size={15} /></button>
    </motion.div>
  </motion.div>;
}

export default function App() {
  const [game, setGame] = useGame();
  const [showInstructions, setShowInstructions] = useState(false);
  const closeInstructions = useCallback(() => setShowInstructions(false), []);
  return <>
    <AnimatePresence>{showInstructions && <InstructionsModal close={closeInstructions} />}</AnimatePresence>
    <Routes>
      <Route path="/" element={<Landing game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="/briefing" element={<Briefing game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="/modes" element={<ModeSelect game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="/game/:room" element={<GameRoom game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="/complete/:room" element={<Complete game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="/results" element={<Results game={game} setGame={setGame} onInstructions={() => setShowInstructions(true)} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </>;
}
