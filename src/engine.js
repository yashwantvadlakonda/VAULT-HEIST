const abs = (n) => (n < 0n ? -n : n);

function gcdBigInt(a, b) {
  a = abs(a);
  b = abs(b);
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

export function rational(numerator, denominator = 1n) {
  let n = BigInt(numerator);
  let d = BigInt(denominator);
  if (d === 0n) throw new RangeError("A fraction cannot have a zero denominator.");
  if (d < 0n) [n, d] = [-n, -d];
  const divisor = gcdBigInt(n, d) || 1n;
  return { n: n / divisor, d: d / divisor };
}

export function parseRational(value) {
  const text = String(value).trim();
  if (!text) return null;
  const fraction = text.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (fraction) {
    if (BigInt(fraction[2]) === 0n) return null;
    return rational(fraction[1], fraction[2]);
  }
  if (!/^[+-]?\d+$/.test(text)) return null;
  return rational(text);
}

const rAdd = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const rSub = (a, b) => rational(a.n * b.d - b.n * a.d, a.d * b.d);
const rMul = (a, b) => rational(a.n * b.n, a.d * b.d);
const rDiv = (a, b) => rational(a.n * b.d, a.d * b.n);
const rNeg = (a) => rational(-a.n, a.d);
export const formatRational = (value) => value.d === 1n ? String(value.n) : `${value.n}/${value.d}`;
export const sameRational = (a, b) => a.n === b.n && a.d === b.d;

function asRationalMatrix(matrix) {
  return matrix.map((row) => row.map((entry) => typeof entry === "object" && "n" in entry ? entry : rational(entry)));
}

export function determinant(matrix) {
  const m = asRationalMatrix(matrix);
  if (!m.length || m.some((row) => row.length !== m.length)) throw new TypeError("Determinant requires a square matrix.");
  if (m.length === 1) return m[0][0];
  if (m.length === 2) return rSub(rMul(m[0][0], m[1][1]), rMul(m[0][1], m[1][0]));
  return m[0].reduce((sum, entry, column) => {
    const minor = m.slice(1).map((row) => row.filter((_, index) => index !== column));
    const term = rMul(entry, determinant(minor));
    return column % 2 ? rSub(sum, term) : rAdd(sum, term);
  }, rational(0));
}

export function minorsMatrix(matrix) {
  const size = matrix.length;
  if (size !== 2 && size !== 3) throw new RangeError("Only 2×2 and 3×3 matrices are supported.");
  return matrix.map((row, i) => row.map((_, j) => {
    const minor = matrix.filter((__, r) => r !== i).map((values) => values.filter((___, c) => c !== j));
    return determinant(minor);
  }));
}

export function cofactorMatrix(matrix) {
  return minorsMatrix(matrix).map((row, i) => row.map((value, j) => (i + j) % 2 ? rNeg(value) : value));
}

export function transpose(matrix) {
  return matrix[0].map((_, column) => matrix.map((row) => row[column]));
}

export function adjugate(matrix) {
  return transpose(cofactorMatrix(matrix));
}

export function inverseMatrix(matrix) {
  const det = determinant(matrix);
  if (det.n === 0n) return null;
  return adjugate(matrix).map((row) => row.map((value) => rDiv(value, det)));
}

export function matrixEqualsInput(values, expected) {
  if (values.length !== expected.length) return false;
  return values.every((row, i) => row.length === expected[i].length && row.every((value, j) => {
    const parsed = parseRational(value);
    return parsed !== null && sameRational(parsed, expected[i][j]);
  }));
}

export function extendedGcd(a, b) {
  if (b === 0) return { gcd: Math.abs(a), x: Math.sign(a), y: 0 };
  const next = extendedGcd(b, a % b);
  return { gcd: next.gcd, x: next.y, y: next.x - Math.trunc(a / b) * next.y };
}

export function mod(value, base = 26) {
  return ((value % base) + base) % base;
}

export function modularInverse(value, base = 26) {
  const { gcd, x } = extendedGcd(mod(value, base), base);
  return gcd === 1 ? mod(x, base) : null;
}

export function determinantMod(matrix, base = 26) {
  const det = determinant(matrix);
  if (det.d !== 1n) throw new TypeError("Modular determinant requires integer matrix entries.");
  return mod(Number(det.n % BigInt(base)), base);
}

export function inverseMatrixMod2(matrix, base = 26) {
  if (matrix.length !== 2 || matrix.some((row) => row.length !== 2)) throw new TypeError("Hill keys must be 2×2.");
  const det = determinantMod(matrix, base);
  const detInverse = modularInverse(det, base);
  if (detInverse === null) return null;
  const [[a, b], [c, d]] = matrix;
  return [[mod(detInverse * d, base), mod(-detInverse * b, base)],
    [mod(-detInverse * c, base), mod(detInverse * a, base)]];
}

export function generateHillKey(random = Math.random) {
  for (let tries = 0; tries < 500; tries += 1) {
    const key = Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => Math.floor(random() * 26)));
    if (modularInverse(determinantMod(key), 26) !== null) return key;
  }
  return [[3, 3], [2, 5]];
}

function textToNumbers(text) {
  return [...text.toUpperCase()].filter((char) => char >= "A" && char <= "Z").map((char) => char.charCodeAt(0) - 65);
}

export function hillTransform(text, key) {
  const numbers = textToNumbers(text);
  while (numbers.length % key.length) numbers.push(23);
  let output = "";
  for (let index = 0; index < numbers.length; index += key.length) {
    const block = numbers.slice(index, index + key.length);
    const transformed = key.map((row) => mod(row.reduce((sum, value, i) => sum + value * block[i], 0), 26));
    output += transformed.map((value) => String.fromCharCode(value + 65)).join("");
  }
  return output;
}

export function createHillChallenge(random = Math.random) {
  const words = ["NIGHTFALL", "OPENVAULT", "MATRIXCODE", "QUIETENTRY", "GOLDENKEY"];
  const plainText = words[Math.floor(random() * words.length)];
  const key = generateHillKey(random);
  const encrypted = hillTransform(plainText, key);
  const inverseKey = inverseMatrixMod2(key);
  return { kind: "cipher", key, inverseKey, determinant: determinantMod(key), plainText, encrypted };
}

export const ROOM_INFO = [
  { title: "The Entry Vault", skill: "Determinants & minors", kind: "determinant", icon: "01" },
  { title: "The Security Vault", skill: "Cofactors, adjoint & inverse", kind: "inverse2", icon: "02" },
  { title: "The Trap Vault", skill: "3×3 determinants & singularity", kind: "determinant3", icon: "03" },
  { title: "The Cipher Vault", skill: "Hill cipher decryption", kind: "cipher", icon: "04" },
  { title: "The Master Vault", skill: "Inverse matrices & cipher", kind: "final", icon: "05" },
];

const randomInt = (min, max, random) => Math.floor(random() * (max - min + 1)) + min;

function randomInvertible2(random, min = -4, max = 5) {
  for (let i = 0; i < 100; i += 1) {
    const matrix = Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => randomInt(min, max, random)));
    if (determinant(matrix).n !== 0n) return matrix;
  }
  return [[2, 1], [1, 1]];
}

function randomInvertible3(random, min = -3, max = 4) {
  for (let i = 0; i < 100; i += 1) {
    const matrix = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randomInt(min, max, random)));
    if (determinant(matrix).n !== 0n) return matrix;
  }
  return [[1, 2, 0], [0, 1, 1], [2, 0, 1]];
}

export function generateChallenge(room, recentSignatures = [], random = Math.random, mode = "heist") {
  const info = ROOM_INFO[room - 1];
  if (!info) throw new RangeError("Unknown room.");
  if (info.kind === "cipher") return { ...createHillChallenge(random), kind: "cipher" };
  const expert = mode === "expert";
  if (info.kind === "final") {
    const matrix = randomInvertible3(random, expert ? -5 : -3, expert ? 5 : 4);
    return { ...createHillChallenge(random), kind: "final", matrix, inverse: inverseMatrix(matrix) };
  }
  let matrix;
  let signature;
  for (let attempts = 0; attempts < 50; attempts += 1) {
    matrix = info.kind === "inverse2" ? randomInvertible2(random, expert ? -9 : -4, expert ? 9 : 5) : info.kind === "determinant3"
      ? Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randomInt(expert ? -5 : -3, expert ? 5 : 4, random)))
      : randomInvertible2(random, expert ? -7 : -4, expert ? 7 : 5);
    if (info.kind === "determinant3" && random() < 0.25) matrix[2] = matrix[0].map((value, i) => value + matrix[1][i]);
    signature = JSON.stringify(matrix);
    if (!recentSignatures.includes(signature) && (info.kind !== "inverse2" || determinant(matrix).n !== 0n)) break;
  }
  return {
    kind: info.kind,
    matrix,
    determinant: determinant(matrix),
    minors: minorsMatrix(matrix),
    cofactors: cofactorMatrix(matrix),
    adjugate: adjugate(matrix),
    inverse: inverseMatrix(matrix),
    signature,
  };
}

export function rankForScore(score) {
  if (score >= 4500) return "Legendary Vault Hacker";
  if (score >= 3200) return "Master Cryptographer";
  if (score >= 2100) return "Matrix Specialist";
  if (score >= 1000) return "Code Breaker";
  return "Rookie Thief";
}

export function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}
