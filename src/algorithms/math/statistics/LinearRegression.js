/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Giuseppe Aruta
 *
 * Regressione lineare semplice con metodo dei minimi quadrati ordinari (OLS):
 * y = intercept + slope * x.
 */
export class LinearRegression {
  /**
   * @param {ArrayLike<number>} x Variabile indipendente
   * @param {ArrayLike<number>} y Variabile dipendente
   */
  constructor(x, y) {
    if (!x || !y || x.length !== y.length) {
      throw new Error('Gli array x e y devono avere la stessa lunghezza.');
    }
    const count = x.length;
    this.n = count;

    if (count === 0) {
      this.slope = NaN;
      this.intercept = NaN;
      this.r2 = NaN;
      this._residualVar = NaN;
      this._slopeVar = NaN;
      this._interceptVar = NaN;
      return;
    }

    let meanX = 0;
    let meanY = 0;
    for (let i = 0; i < count; i++) {
      meanX += x[i];
      meanY += y[i];
    }
    meanX /= count;
    meanY /= count;

    let sumXX = 0;
    let sumYY = 0;
    let sumXY = 0;
    for (let i = 0; i < count; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      sumXX += dx * dx;
      sumYY += dy * dy;
      sumXY += dx * dy;
    }

    this.slope = sumXX !== 0 ? sumXY / sumXX : 0;
    this.intercept = meanY - this.slope * meanX;

    let residualSumSq = 0;
    let explainedSumSq = 0;
    for (let i = 0; i < count; i++) {
      const predicted = this.intercept + this.slope * x[i];
      const err = y[i] - predicted;
      const dev = predicted - meanY;
      residualSumSq += err * err;
      explainedSumSq += dev * dev;
    }

    const dof = count - 2;
    this.r2 = sumYY !== 0 ? explainedSumSq / sumYY : 0;
    this._residualVar = dof > 0 ? residualSumSq / dof : NaN;
    this._slopeVar = sumXX !== 0 ? this._residualVar / sumXX : NaN;
    this._interceptVar =
      sumXX !== 0 ? this._residualVar / count + meanX * meanX * this._slopeVar : NaN;
  }

  /** Errore standard dell'intercetta. */
  interceptStdErr() {
    return Math.sqrt(this._interceptVar);
  }

  /** Errore standard del coefficiente angolare. */
  slopeStdErr() {
    return Math.sqrt(this._slopeVar);
  }

  /** Valore stimato per `x`. */
  predict(x) {
    return this.intercept + this.slope * x;
  }

  toString() {
    return `y = ${this.slope.toFixed(4)} * x + ${this.intercept.toFixed(4)} (R² = ${this.r2.toFixed(4)})`;
  }
}

export default LinearRegression;
