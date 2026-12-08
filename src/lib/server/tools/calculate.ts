/** Recursive-descent evaluator for arithmetic expressions. Never executes code. */

const MAX_LENGTH = 500
const MAX_DEPTH = 50

const CONSTANTS = new Map<string, number>([
  ["pi", Math.PI],
  ["e", Math.E],
])

type MathFunction = { arity: 1 | "many"; run: (...args: number[]) => number }

const FUNCTIONS = new Map<string, MathFunction>([
  ["sqrt", { arity: 1, run: Math.sqrt }],
  ["abs", { arity: 1, run: Math.abs }],
  ["sin", { arity: 1, run: Math.sin }],
  ["cos", { arity: 1, run: Math.cos }],
  ["tan", { arity: 1, run: Math.tan }],
  ["ln", { arity: 1, run: Math.log }],
  ["log", { arity: 1, run: Math.log10 }],
  ["exp", { arity: 1, run: Math.exp }],
  ["round", { arity: 1, run: Math.round }],
  ["floor", { arity: 1, run: Math.floor }],
  ["ceil", { arity: 1, run: Math.ceil }],
  ["min", { arity: "many", run: Math.min }],
  ["max", { arity: "many", run: Math.max }],
])

export const FUNCTION_NAMES = [...FUNCTIONS.keys()]

const TOKEN = /\s*(?:(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([a-z][a-z0-9]*)|(\*\*|[-+*/%^(),]))/iy

type Token =
  | { type: "number"; value: number }
  | { type: "name"; value: string }
  | { type: "symbol"; value: string }

function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  const input = source.trimEnd()
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < input.length) {
    const position = TOKEN.lastIndex
    const match = TOKEN.exec(input)
    if (!match) {
      throw new Error(`Karakter tidak dikenal di posisi ${position + 1}`)
    }
    const [, number, name, symbol] = match
    if (number !== undefined) {
      tokens.push({ type: "number", value: Number(number) })
    } else if (name !== undefined) {
      tokens.push({ type: "name", value: name.toLowerCase() })
    } else {
      tokens.push({ type: "symbol", value: symbol === "**" ? "^" : symbol })
    }
  }
  return tokens
}

export function calculate(expression: string): number {
  if (expression.length > MAX_LENGTH) {
    throw new Error(`Ekspresi terlalu panjang (maksimal ${MAX_LENGTH} karakter)`)
  }

  const tokens = tokenize(expression)
  let index = 0
  let depth = 0

  const accept = (...symbols: string[]) => {
    const token = tokens[index]
    if (token?.type === "symbol" && symbols.includes(token.value)) {
      index++
      return token.value
    }
    return null
  }

  const expect = (symbol: string) => {
    if (!accept(symbol)) throw new Error(`Tanda "${symbol}" tidak ditemukan`)
  }

  function sum(): number {
    let value = product()
    for (let op = accept("+", "-"); op; op = accept("+", "-")) {
      const right = product()
      value = op === "+" ? value + right : value - right
    }
    return value
  }

  function product(): number {
    let value = unary()
    for (let op = accept("*", "/", "%"); op; op = accept("*", "/", "%")) {
      const right = unary()
      if (op === "*") {
        value *= right
        continue
      }
      if (right === 0) throw new Error("Pembagian dengan nol")
      value = op === "/" ? value / right : value % right
    }
    return value
  }

  // Every recursive path passes through here, so this is where depth is capped.
  function unary(): number {
    if (++depth > MAX_DEPTH) throw new Error("Ekspresi terlalu bersarang")
    const sign = accept("+", "-")
    const value = sign ? unary() : power()
    depth--
    return sign === "-" ? -value : value
  }

  // Binds tighter than unary minus on the left (-2^2 = -4) and is right-associative.
  function power(): number {
    const base = atom()
    return accept("^") ? base ** unary() : base
  }

  function atom(): number {
    if (accept("(")) {
      const value = sum()
      expect(")")
      return value
    }

    const token = tokens[index++]
    if (!token) throw new Error("Ekspresi tidak lengkap")
    if (token.type === "number") return token.value
    if (token.type === "symbol") {
      throw new Error(`Tanda "${token.value}" tidak terduga`)
    }

    const constant = CONSTANTS.get(token.value)
    if (constant !== undefined) return constant

    const fn = FUNCTIONS.get(token.value)
    if (!fn) throw new Error(`Nama "${token.value}" tidak dikenal`)
    expect("(")
    const args = [sum()]
    while (accept(",")) args.push(sum())
    expect(")")
    if (fn.arity === 1 && args.length !== 1) {
      throw new Error(`Fungsi ${token.value} menerima satu argumen`)
    }
    return fn.run(...args)
  }

  const result = sum()
  if (index < tokens.length) {
    throw new Error(`Tanda "${tokens[index].value}" tidak terduga`)
  }
  if (!Number.isFinite(result)) {
    throw new Error("Hasil bukan bilangan real yang terhingga")
  }
  // Drop binary floating-point noise: 0.1 + 0.2 -> 0.3
  return Number(result.toPrecision(15))
}
