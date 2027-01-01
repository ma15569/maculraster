/**
 * LinearRegression.js
 * Porting di org.openjump.core.rasterimage.algorithms.math.statistics.LinearRegression
 * Regressione lineare semplice (OLS) y = intercept + slope * x.
 */
export class LinearRegression {
  /**
   * @param {number[]} x
   * @param {number[]} y
   */
  constructor(x, y) {
    if (x.length !== y.length) throw new Error('Gli array x e y devono avere la stessa lunghezza.');
    const n = x.length;
    this.n = n;
    let sumx = 0, sumy = 0;
    for (let i = 0; i < n; i++) {
      sumx += x[i];
      sumy += y[i];
    }
    const xbar = sumx / n;
    const ybar = sumy / n;

    let xxbar = 0, yybar = 0, xybar = 0;
    for (let i = 0; i < n; i++) {
      xxbar += (x[i] - xbar) * (x[i] - xbar);
      yybar += (y[i] - ybar) * (y[i] - ybar);
      xybar += (x[i] - xbar) * (y[i] - ybar);
    }

    this.slope = xxbar !== 0 ? xybar / xxbar : 0;
    this.intercept = ybar - this.slope * xbar;

    let rss = 0, ssr = 0;
    for (let i = 0; i < n; i++) {
      const fit = this.slope * x[i] + this.intercept;
      rss += (fit - y[i]) * (fit - y[i]);
      ssr += (fit - ybar) * (fit - ybar);
    }
    const df = n - 2;
    this.r2 = yybar !== 0 ? ssr / yybar : 0;
    this.svar = df > 0 ? rss / df : NaN;
    this.svar1 = xxbar !== 0 ? this.svar / xxbar : NaN;
    this.svar0 = n > 0 && xxbar !== 0 ? this.svar / n + xbar * xbar * this.svar1 : NaN;
  }

  interceptStdErr() { return Math.sqrt(this.svar0); }
  slopeStdErr() { return Math.sqrt(this.svar1); }
  predict(x) { return this.slope * x + this.intercept; }

  toString() {
    return `y = ${this.slope.toFixed(4)} * x + ${this.intercept.toFixed(4)} (R² = ${this.r2.toFixed(4)})`;
  }
}

export default LinearRegression;
