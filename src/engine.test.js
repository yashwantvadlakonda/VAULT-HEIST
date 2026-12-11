import test from "node:test";
import assert from "node:assert/strict";
import {
  adjugate, determinant, formatRational, inverseMatrix, inverseMatrixMod2,
  modularInverse, minorsMatrix, cofactorMatrix, hillTransform, createHillChallenge, generateChallenge,
} from "./engine.js";

test("2×2 determinant and inverse are exact", () => {
  const matrix = [[4, 7], [2, 6]];
  assert.equal(formatRational(determinant(matrix)), "10");
  assert.deepEqual(inverseMatrix(matrix).map((row) => row.map(formatRational)), [["3/5", "-7/10"], ["-1/5", "2/5"]]);
});

test("3×3 minors, cofactors, adjugate and determinant use correct signs", () => {
  const matrix = [[1, 2, 3], [0, 4, 5], [1, 0, 6]];
  assert.deepEqual(minorsMatrix(matrix).map((row) => row.map(formatRational)), [["24", "-5", "-4"], ["12", "3", "-2"], ["-2", "5", "4"]]);
  assert.deepEqual(cofactorMatrix(matrix).map((row) => row.map(formatRational)), [["24", "5", "-4"], ["-12", "3", "2"], ["-2", "-5", "4"]]);
  assert.deepEqual(adjugate(matrix).map((row) => row.map(formatRational)), [["24", "-12", "-2"], ["5", "3", "-5"], ["-4", "2", "4"]]);
  assert.equal(formatRational(determinant(matrix)), "22");
});

test("singular matrices and modular inverse edge cases are detected", () => {
  assert.equal(inverseMatrix([[1, 2], [2, 4]]), null);
  assert.equal(modularInverse(13, 26), null);
  assert.equal(modularInverse(5, 26), 21);
  assert.equal(inverseMatrixMod2([[2, 4], [2, 3]]), null);
});

test("Hill keys are invertible and encryption/decryption round trips", () => {
  const challenge = createHillChallenge(() => 0.42);
  assert.notEqual(challenge.inverseKey, null);
  assert.equal(hillTransform(challenge.encrypted, challenge.inverseKey).slice(0, challenge.plainText.length), challenge.plainText);
});

test("the final room always generates an invertible matrix and Hill key", () => {
  const challenge = generateChallenge(5, [], () => 0.42, "expert");
  assert.equal(challenge.kind, "final");
  assert.notEqual(challenge.inverse, null);
  assert.equal(modularInverse(Number(determinant(challenge.key).n), 26) !== null, true);
});
