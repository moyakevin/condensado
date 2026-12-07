// Fracciones exactas para las pulgadas (77⅛, 8-1/16…), como fractions.Fraction de Python.
// Con decimales, 77.125 − 3 × 1.125 saldría con basura en el último dígito; así la cuenta del filler es exacta.

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export class Frac {
  constructor(n, d = 1) {
    if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error(`fracción inválida ${n}/${d}`);
    if (d < 0) [n, d] = [-n, -d];
    const g = gcd(n, d) || 1;
    this.n = n / g;
    this.d = d / g;
  }

  static of(x) {
    return x instanceof Frac ? x : new Frac(x, 1);
  }

  add(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
  cmp(o) { o = Frac.of(o); return this.n * o.d - o.n * this.d; }
  eq(o) { return this.cmp(o) === 0; }
  abs() { return new Frac(Math.abs(this.n), this.d); }
  /** la parte entera, hacia el cero (como int() de Python) */
  get whole() { return Math.trunc(this.n / this.d); }
  /** clave para comparar o agrupar: "617/8" */
  key() { return `${this.n}/${this.d}`; }
  toString() { return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`; }
}

export const F = (n, d = 1) => new Frac(n, d);

const VULGAR = { '1/8': '⅛', '1/4': '¼', '3/8': '⅜', '1/2': '½', '5/8': '⅝', '3/4': '¾', '7/8': '⅞' };

/** pulgadas como se escriben en la hoja: 77⅛, 30, 8-1/16 */
export function inch(x) {
  x = Frac.of(x);
  const whole = x.whole;
  const frac = x.sub(whole);
  if (frac.n === 0) return String(whole);
  const v = VULGAR[frac.key()];
  if (v) return (whole ? String(whole) : '') + v;
  return (whole ? `${whole}-` : '') + `${frac.n}/${frac.d}`;
}
