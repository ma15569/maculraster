/**
 * matrix.js — Operazioni su matrici dense e risoluzione di sistemi lineari.
 * Sostituisce Jama.Matrix usato in LocalMorphometryAlgorithm.java.
 */

/**
 * Risolve un sistema lineare quadrato A * x = b tramite eliminazione di Gauss con pivoting parziale.
 * @param {number[][]} A Matrice quadrata n x n
 * @param {number[]} b Vettore dei termini noti (lunghezza n)
 * @returns {number[]|null} Soluzione x o null se la matrice è singolare
 */
export function solveLinearSystem(A, b) {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      M[r][col] = 0;
      for (let c = col + 1; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / M[r][r];
  }
  return x;
}

/**
 * Risolve il problema ai minimi quadrati min ||F * x - z||_2 tramite equazioni normali (F^T F) x = F^T z.
 * @param {number[][]} F Matrice m x k (m >= k)
 * @param {number[]} z Vettore osservazioni (lunghezza m)
 * @returns {number[]|null}
 */
export function solveLeastSquares(F, z) {
  const m = F.length;
  if (m === 0) return null;
  const k = F[0].length;
  const FtF = Array.from({ length: k }, () => new Array(k).fill(0));
  const Ftz = new Array(k).fill(0);

  for (let i = 0; i < m; i++) {
    const row = F[i];
    const zi = z[i];
    for (let a = 0; a < k; a++) {
      Ftz[a] += row[a] * zi;
      for (let b = a; b < k; b++) {
        FtF[a][b] += row[a] * row[b];
      }
    }
  }
  for (let a = 0; a < k; a++) {
    for (let b = 0; b < a; b++) {
      FtF[a][b] = FtF[b][a];
    }
  }
  return solveLinearSystem(FtF, Ftz);
}

/**
 * Inverte una matrice quadrata n x n usando Gauss-Jordan con pivoting parziale.
 * @param {number[][]} A
 * @returns {number[][]|null}
 */
export function invertMatrix(A) {
  const n = A.length;
  const aug = A.map((row, i) => {
    const ext = new Array(n).fill(0);
    ext[i] = 1;
    return [...row, ...ext];
  });

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(aug[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }
    const pivot = aug[col][col];
    for (let c = 0; c < 2 * n; c++) aug[col][c] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c++) {
        aug[r][c] -= factor * aug[col][c];
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

export default { solveLinearSystem, solveLeastSquares, invertMatrix };
