/**
 * ExpressionParser.js
 * Parser matematico sicuro a discesa ricorsiva che sostituisce Java JEP.
 * Nessun uso di `eval` o `new Function`.
 *
 * Supporta:
 *  - Operatori aritmetici: +, -, *, /, %, ^ (potenza associativa a destra)
 *  - Confronti: ==, !=, <, <=, >, >=
 *  - Logici: &&, ||, !
 *  - Funzioni: if(cond, a, b), abs, exp, ln, log, log10, sqrt, sin, cos, tan,
 *              asin, acos, atan, sinh, cosh, tanh, asinh, acosh, atanh,
 *              round(v, d), floor, ceil, min(a,b), max(a,b), pow(a,b), nodata
 */

const FUNCTIONS = {
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  sqrt: (x) => Math.sqrt(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  asinh: (x) => Math.asinh(x),
  acosh: (x) => Math.acosh(x),
  atanh: (x) => Math.atanh(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x, d = 0) => {
    const f = Math.pow(10, d);
    return Math.round(x * f) / f;
  },
  trunc: (x, d = 0) => {
    const f = Math.pow(10, Math.max(0, d));
    return Math.trunc(x * f) / f;
  },
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  pow: (a, b) => Math.pow(a, b),
  if: (c, a, b) => (c ? a : b),
};

const CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
};

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  const n = expr.length;
  while (i < n) {
    const ch = expr[i];
    if (/\s/.test(ch)) { i++; continue; }

    // Numeri (es. 3.14, .5, 1e-3)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1]))) {
      let num = '';
      while (i < n && /[0-9.]/.test(expr[i])) num += expr[i++];
      if (i < n && (expr[i] === 'e' || expr[i] === 'E')) {
        num += expr[i++];
        if (i < n && (expr[i] === '+' || expr[i] === '-')) num += expr[i++];
        while (i < n && /[0-9]/.test(expr[i])) num += expr[i++];
      }
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }

    // Identificatori e variabili
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < n && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: 'id', value: id });
      continue;
    }

    // Operatori a due caratteri
    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/%^<>!(),'.includes(ch)) {
      const type = ch === '(' || ch === ')' || ch === ',' ? ch : 'op';
      tokens.push({ type, value: ch });
      i++;
      continue;
    }

    throw new Error(`Carattere non valido nell'espressione: "${ch}" alla posizione ${i}`);
  }
  return tokens;
}

/**
 * Compila un'espressione matematica in un albero sintattico (AST) eseguibile velocemente su milioni di celle.
 * @param {string} expr
 * @returns {{ evaluate: (vars: Record<string, number>) => number, variables: string[] }}
 */
export function compileExpression(expr) {
  const tokens = tokenize(expr);
  let pos = 0;
  const varsFound = new Set();

  const peek = () => tokens[pos] ?? null;
  const consume = () => tokens[pos++];

  function parseOr() {
    let left = parseAnd();
    while (peek()?.type === 'op' && peek().value === '||') {
      consume();
      const right = parseAnd();
      const l = left;
      left = (v) => (l(v) || right(v) ? 1 : 0);
    }
    return left;
  }

  function parseAnd() {
    let left = parseComparison();
    while (peek()?.type === 'op' && peek().value === '&&') {
      consume();
      const right = parseComparison();
      const l = left;
      left = (v) => (l(v) && right(v) ? 1 : 0);
    }
    return left;
  }

  function parseComparison() {
    let left = parseAdditive();
    while (peek()?.type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(peek().value)) {
      const op = consume().value;
      const right = parseAdditive();
      const l = left;
      switch (op) {
        case '==': left = (v) => (l(v) === right(v) ? 1 : 0); break;
        case '!=': left = (v) => (l(v) !== right(v) ? 1 : 0); break;
        case '<': left = (v) => (l(v) < right(v) ? 1 : 0); break;
        case '<=': left = (v) => (l(v) <= right(v) ? 1 : 0); break;
        case '>': left = (v) => (l(v) > right(v) ? 1 : 0); break;
        case '>=': left = (v) => (l(v) >= right(v) ? 1 : 0); break;
      }
    }
    return left;
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMultiplicative();
      const l = left;
      left = op === '+' ? (v) => l(v) + right(v) : (v) => l(v) - right(v);
    }
    return left;
  }

  function parseMultiplicative() {
    let left = parsePower();
    while (peek()?.type === 'op' && ['*', '/', '%'].includes(peek().value)) {
      const op = consume().value;
      const right = parsePower();
      const l = left;
      if (op === '*') left = (v) => l(v) * right(v);
      else if (op === '/') left = (v) => { const d = right(v); return d === 0 ? NaN : l(v) / d; };
      else left = (v) => l(v) % right(v);
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower(); // associativo a destra
      const b = base;
      base = (v) => Math.pow(b(v), exp(v));
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && peek().value === '-') {
      consume();
      const arg = parseUnary();
      return (v) => -arg(v);
    }
    if (peek()?.type === 'op' && peek().value === '+') {
      consume();
      return parseUnary();
    }
    if (peek()?.type === 'op' && peek().value === '!') {
      consume();
      const arg = parseUnary();
      return (v) => (arg(v) ? 0 : 1);
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Fine inattesa dell\'espressione.');

    if (tok.type === 'num') {
      consume();
      const val = tok.value;
      return () => val;
    }

    if (tok.type === '(') {
      consume();
      const inner = parseOr();
      if (peek()?.type !== ')') throw new Error('Parentesi chiusa mancante.');
      consume();
      return inner;
    }

    if (tok.type === 'id') {
      consume();
      const name = tok.value;
      const lower = name.toLowerCase();

      if (peek()?.type === '(') {
        consume();
        const args = [];
        if (peek()?.type !== ')') {
          args.push(parseOr());
          while (peek()?.type === ',') {
            consume();
            args.push(parseOr());
          }
        }
        if (peek()?.type !== ')') throw new Error(`Parentesi chiusa mancante in ${name}()`);
        consume();
        const fn = FUNCTIONS[lower];
        if (!fn) throw new Error(`Funzione sconosciuta: ${name}`);
        if (lower === 'if') {
          const [c, a, b] = args;
          return (v) => (c(v) ? a(v) : b(v));
        }
        return (v) => fn(...args.map((fnArg) => fnArg(v)));
      }

      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
        const c = CONSTANTS[lower];
        return () => c;
      }

      varsFound.add(name);
      return (v) => (v[name] !== undefined ? v[name] : NaN);
    }

    throw new Error(`Token inatteso: "${tok.value}"`);
  }

  const fn = parseOr();
  if (pos < tokens.length) {
    throw new Error(`Token extra inatteso: "${tokens[pos].value}"`);
  }

  return {
    evaluate: fn,
    variables: Array.from(varsFound),
  };
}

export default { compileExpression };
