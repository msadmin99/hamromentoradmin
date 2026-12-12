/**
 * A deliberately tiny, safe expression evaluator for single-variable
 * physics equations (ACS graph blocks, master prompt §11: "do not
 * execute arbitrary AI-generated code or expressions"). Ported
 * verbatim from mobile/src/lib/safeMathEval.ts (2026-12-08, Explanation
 * Builder graph preview) so the admin's graph preview parses the exact
 * same grammar the student-facing renderer does -- never `eval`,
 * `new Function`, or anything else that runs author-controlled JS. An
 * expression outside the grammar returns `null` rather than throwing
 * or executing.
 *
 * Grammar: numbers, `x`, `pi`, `e`, + - * / ^, unary -, parentheses,
 * and the whitelisted function calls below.
 */

const FUNCTIONS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, exp: Math.exp, log: Math.log, log10: Math.log10,
  abs: Math.abs,
};

const CONSTANTS = { pi: Math.PI, e: Math.E };

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j += 1;
      tokens.push({ kind: "num", value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      let j = i;
      while (j < src.length && /[a-zA-Z0-9]/.test(src[j])) j += 1;
      tokens.push({ kind: "ident", value: src.slice(i, j) });
      i = j;
      continue;
    }
    if ("+-*/^".includes(c)) { tokens.push({ kind: "op", value: c }); i += 1; continue; }
    if (c === "(") { tokens.push({ kind: "lparen", value: c }); i += 1; continue; }
    if (c === ")") { tokens.push({ kind: "rparen", value: c }); i += 1; continue; }
    return null; // unsupported character -- refuse rather than guess
  }
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  peek() {
    return this.tokens[this.pos];
  }

  next() {
    return this.tokens[this.pos++];
  }

  parseExpr() {
    let left = this.parseTerm();
    if (!left) return null;
    while (this.peek()?.kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.next().value;
      const right = this.parseTerm();
      if (!right) return null;
      left = { t: "bin", op, a: left, b: right };
    }
    return left;
  }

  parseTerm() {
    let left = this.parsePower();
    if (!left) return null;
    while (this.peek()?.kind === "op" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = this.next().value;
      const right = this.parsePower();
      if (!right) return null;
      left = { t: "bin", op, a: left, b: right };
    }
    return left;
  }

  parsePower() {
    const base = this.parseUnary();
    if (!base) return null;
    if (this.peek()?.kind === "op" && this.peek().value === "^") {
      this.next();
      const exp = this.parsePower(); // right-associative
      if (!exp) return null;
      return { t: "bin", op: "^", a: base, b: exp };
    }
    return base;
  }

  parseUnary() {
    if (this.peek()?.kind === "op" && this.peek().value === "-") {
      this.next();
      const v = this.parseUnary();
      if (!v) return null;
      return { t: "neg", v };
    }
    return this.parseAtom();
  }

  parseAtom() {
    const tok = this.peek();
    if (!tok) return null;
    if (tok.kind === "num") {
      this.next();
      return { t: "num", v: parseFloat(tok.value) };
    }
    if (tok.kind === "lparen") {
      this.next();
      const inner = this.parseExpr();
      if (!inner || this.peek()?.kind !== "rparen") return null;
      this.next();
      return inner;
    }
    if (tok.kind === "ident") {
      this.next();
      const name = tok.value.toLowerCase();
      if (this.peek()?.kind === "lparen") {
        if (!FUNCTIONS[name]) return null; // unknown function -- refuse
        this.next();
        const arg = this.parseExpr();
        if (!arg || this.peek()?.kind !== "rparen") return null;
        this.next();
        return { t: "call", fn: name, arg };
      }
      if (name === "x") return { t: "var" };
      if (CONSTANTS[name] !== undefined) return { t: "const", v: CONSTANTS[name] };
      return null; // unknown identifier -- refuse, never guess
    }
    return null;
  }
}

function evalNode(node, x) {
  switch (node.t) {
    case "num": return node.v;
    case "var": return x;
    case "const": return node.v;
    case "neg": return -evalNode(node.v, x);
    case "call": return FUNCTIONS[node.fn](evalNode(node.arg, x));
    case "bin": {
      const a = evalNode(node.a, x);
      const b = evalNode(node.b, x);
      if (node.op === "+") return a + b;
      if (node.op === "-") return a - b;
      if (node.op === "*") return a * b;
      if (node.op === "/") return b === 0 ? NaN : a / b;
      return Math.pow(a, b);
    }
    default:
      return NaN;
  }
}

/** Parses `expression` once; returns a function you can call repeatedly
 * for different `x` values, or `null` if the expression doesn't fit the
 * supported grammar. Never throws. */
export function compileExpression(expression) {
  if (!expression || !expression.trim()) return null;
  const tokens = tokenize(expression);
  if (!tokens || tokens.length === 0) return null;
  const parser = new Parser(tokens);
  const ast = parser.parseExpr();
  if (!ast || parser.pos !== tokens.length) return null; // trailing garbage -- refuse
  return (x) => {
    try {
      const result = evalNode(ast, x);
      return Number.isFinite(result) ? result : NaN;
    } catch {
      return NaN;
    }
  };
}
