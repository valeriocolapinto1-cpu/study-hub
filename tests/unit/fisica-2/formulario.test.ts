/**
 * Verifica numerica indipendente delle formule del formulario di Fisica 2 (CLAUDE.md: «ogni formula
 * è verificata»): la formula chiusa si confronta con un'integrazione numerica diretta della definizione
 * (Coulomb, Biot–Savart, Gauss…), o con un caso limite noto.
 */
import { describe, expect, it } from 'vitest';

const PI = Math.PI;
const EPS0 = 8.8541878128e-12;
const MU0 = 4e-7 * PI;
const K = 1 / (4 * PI * EPS0);

/** Integrale con la regola di Simpson su [a, b] con n (pari) intervalli. */
function integrate(f: (x: number) => number, a: number, b: number, n = 4000): number {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
const close = (a: number, b: number, rel = 1e-6) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(rel * Math.abs(b));

describe('elettrostatica', () => {
  it("anello-asse: somma di Coulomb sugli elementi dell'anello", () => {
    const Q = 3e-9,
      R = 0.05,
      z = 0.08;
    const num = integrate(() => (K * (Q / (2 * PI)) * z) / Math.pow(R * R + z * z, 1.5), 0, 2 * PI);
    close(num, (K * Q * z) / Math.pow(R * R + z * z, 1.5));
  });
  it('disco-asse: somma di anelli', () => {
    const sigma = 2e-6,
      R = 0.1,
      z = 0.07;
    const num = integrate((r) => (K * sigma * 2 * PI * r * z) / Math.pow(r * r + z * z, 1.5), 0, R);
    close(num, (sigma / (2 * EPS0)) * (1 - z / Math.hypot(z, R)));
  });
  it("filo-finito: integrale lungo il filo sull'asse perpendicolare", () => {
    const lam = 1e-8,
      L = 0.4,
      r = 0.1;
    const num = integrate((x) => (K * lam * r) / Math.pow(r * r + x * x, 1.5), -L / 2, L / 2);
    close(num, (lam / (4 * PI * EPS0 * r)) * (L / Math.sqrt(r * r + (L * L) / 4)));
  });
  it('filo-finito tende al filo infinito per L grande', () => {
    const lam = 1e-8,
      r = 0.1,
      L = 1e4;
    close(
      (lam / (4 * PI * EPS0 * r)) * (L / Math.sqrt(r * r + (L * L) / 4)),
      lam / (2 * PI * EPS0 * r),
      1e-6,
    );
  });
  it('dipolo-e: campo esatto di due cariche per r ≫ d', () => {
    const q = 1e-9,
      d = 1e-4,
      r = 0.5,
      th = 0.7;
    const p = q * d;
    const pos: [number, number] = [r * Math.sin(th), r * Math.cos(th)]; // (x, z)
    const field = (cz: number, s: number): [number, number] => {
      const dx = pos[0],
        dz = pos[1] - cz,
        dist = Math.hypot(dx, dz);
      return [(s * K * q * dx) / dist ** 3, (s * K * q * dz) / dist ** 3];
    };
    const a = field(d / 2, +1),
      b = field(-d / 2, -1);
    const Ex = a[0] + b[0],
      Ez = a[1] + b[1];
    const Er = Ex * Math.sin(th) + Ez * Math.cos(th);
    const Et = Ex * Math.cos(th) - Ez * Math.sin(th);
    close(Er, (2 * p * Math.cos(th) * K) / r ** 3, 1e-3);
    close(Et, (p * Math.sin(th) * K) / r ** 3, 1e-3);
  });
  it('cap-sferico e cap-cil: C = Q / ∫E dr', () => {
    const R1 = 0.02,
      R2 = 0.05,
      L = 0.3,
      Q = 1e-9;
    const dVs = integrate((r) => (K * Q) / (r * r), R1, R2);
    close(Q / dVs, 4 * PI * EPS0 * ((R1 * R2) / (R2 - R1)));
    const dVc = integrate((r) => Q / L / (2 * PI * EPS0 * r), R1, R2);
    close(Q / dVc, (2 * PI * EPS0 * L) / Math.log(R2 / R1));
  });
  it('press-el: p = σ²/2ε0 = ½ε0E²', () => {
    const s = 3e-6;
    close((s * s) / (2 * EPS0), 0.5 * EPS0 * (s / EPS0) ** 2);
  });
  it('forza-armature: F = −dU/dd a Q costante', () => {
    const Q = 2e-8,
      S = 0.01,
      d = 1e-3,
      h = 1e-9;
    const U = (x: number) => (Q * Q * x) / (2 * EPS0 * S);
    close(-(U(d + h) - U(d - h)) / (2 * h), -(Q * Q) / (2 * EPS0 * S));
  });
  it('immagine: forza di Coulomb con carica a distanza 2d', () => {
    const q = 1e-9,
      d = 0.1;
    close((K * q * q) / (2 * d) ** 2, (q * q) / (16 * PI * EPS0 * d * d));
  });
});

describe('corrente', () => {
  it('rc-energia: W_gen = CE², U = W_J = ½CE²', () => {
    const R = 1e3,
      C = 1e-6,
      E = 5,
      tau = R * C;
    const I = (t: number) => (E / R) * Math.exp(-t / tau);
    const Wj = integrate((t) => R * I(t) ** 2, 0, 40 * tau, 20000);
    const Wg = integrate((t) => E * I(t), 0, 40 * tau, 20000);
    close(Wj, 0.5 * C * E * E, 1e-6);
    close(Wg, C * E * E, 1e-6);
  });
  it('r-geometrie: R = ∫ρ dr / S(r)', () => {
    const rho = 20,
      R1 = 0.01,
      R2 = 0.08,
      L = 0.5;
    close(
      integrate((r) => rho / (4 * PI * r * r), R1, R2),
      (rho / (4 * PI)) * (1 / R1 - 1 / R2),
    );
    close(
      integrate((r) => rho / (2 * PI * r * L), R1, R2),
      (rho / (2 * PI * L)) * Math.log(R2 / R1),
    );
  });
  it('max-pot: massimo di P(R_L) per R_L = R_Th', () => {
    const V = 12,
      Rth = 4;
    const P = (r: number) => (V * V * r) / (Rth + r) ** 2;
    expect(P(Rth)).toBeGreaterThan(P(Rth * 0.9));
    expect(P(Rth)).toBeGreaterThan(P(Rth * 1.1));
    close(P(Rth), (V * V) / (4 * Rth));
  });
  it('wheatstone: ponte equilibrato → stessa tensione ai nodi intermedi', () => {
    const R1 = 100,
      R2 = 250,
      R3 = 40,
      R4 = 100;
    expect(R1 / R2).toBeCloseTo(R3 / R4, 12);
    close(R2 / (R1 + R2), R4 / (R3 + R4));
  });
  it('inserzione: R_mis a valle < R < R_mis a monte', () => {
    const R = 100,
      RV = 1e4,
      RA = 0.5;
    const valle = (R * RV) / (R + RV),
      monte = R + RA;
    expect(valle).toBeLessThan(R);
    expect(monte).toBeGreaterThan(R);
  });
});

describe('magnetostatica', () => {
  const biotSegment = (I: number, d: number, a1: number, a2: number) =>
    // integra dB = μ0 I/(4π) sinφ dl / r², con l = d tanα
    integrate((a) => ((MU0 * I) / (4 * PI * d)) * Math.cos(a), a1, a2);
  it('b-segmento: integrale di Biot–Savart', () => {
    const I = 3,
      d = 0.05,
      a1 = -0.4,
      a2 = 1.1;
    close(biotSegment(I, d, a1, a2), ((MU0 * I) / (4 * PI * d)) * (Math.sin(a2) - Math.sin(a1)));
  });
  it('b-segmento → filo infinito', () => {
    close(((MU0 * 2) / (4 * PI * 0.1)) * (Math.sin(PI / 2) - Math.sin(-PI / 2)), (MU0 * 2) / (2 * PI * 0.1));
  });
  it("b-spira: Biot–Savart sull'asse", () => {
    const I = 2,
      R = 0.04,
      z = 0.06;
    const num = integrate(() => (((MU0 * I) / (4 * PI)) * (R * R)) / Math.pow(R * R + z * z, 1.5), 0, 2 * PI);
    close(num, (MU0 * I * R * R) / (2 * Math.pow(R * R + z * z, 1.5)));
  });
  it('b-sol-fin: somma di spire e limite del solenoide infinito', () => {
    const n = 2000,
      I = 1.5,
      R = 0.01,
      L = 0.4,
      z = 0.03;
    const closed = (L_: number) =>
      ((MU0 * n * I) / 2) *
      ((z + L_ / 2) / Math.hypot(z + L_ / 2, R) - (z - L_ / 2) / Math.hypot(z - L_ / 2, R));
    const num = integrate(
      (zp) => (MU0 * n * I * R * R) / (2 * Math.pow(R * R + (z - zp) ** 2, 1.5)),
      -L / 2,
      L / 2,
    );
    close(num, closed(L), 1e-6);
    close(closed(1e4), MU0 * n * I, 1e-6);
  });
  it('l-bifilare: flusso tra i fili', () => {
    const I = 1,
      a = 1e-3,
      d = 0.05;
    const phi = integrate((x) => ((MU0 * I) / (2 * PI)) * (1 / x + 1 / (d - x)), a, d - a);
    close(phi, ((MU0 * I) / PI) * Math.log((d - a) / a));
    close(((MU0 * I) / PI) * Math.log((d - a) / a), ((MU0 * I) / PI) * Math.log(d / a), 0.01);
  });
  it('l-coass: flusso nello spazio tra i conduttori', () => {
    const a = 1e-3,
      b = 4e-3;
    close(
      integrate((r) => MU0 / (2 * PI * r), a, b),
      (MU0 / (2 * PI)) * Math.log(b / a),
    );
  });
  it('hall: V_H = I B /(n q t)', () => {
    const n = 8.5e28,
      q = 1.602e-19,
      t = 1e-4,
      w = 2e-2,
      I = 3,
      B = 0.7;
    const vd = I / (n * q * w * t);
    close(vd * B * w, (I * B) / (n * q * t));
  });
  it('spettrometro: m/q = B²r²/2ΔV', () => {
    const m = 1.67e-27,
      q = 1.602e-19,
      dV = 1000,
      B = 0.2;
    const v = Math.sqrt((2 * q * dV) / m),
      r = (m * v) / (q * B);
    close(m / q, (B * B * r * r) / (2 * dV));
  });
});

describe('induzione, onde, ottica', () => {
  it('sbarretta-rot: ∫ωBr dr', () => {
    const w = 30,
      B = 0.2,
      L = 0.5;
    close(
      integrate((r) => w * B * r, 0, L),
      0.5 * B * w * L * L,
    );
  });
  it("rl: τ = L/R e energia ½LI0² dissipata dopo l'apertura", () => {
    const L = 0.2,
      R = 50,
      I0 = 1.2,
      tau = L / R;
    close(
      integrate((t) => R * (I0 * Math.exp(-t / tau)) ** 2, 0, 40 * tau, 20000),
      0.5 * L * I0 * I0,
      1e-6,
    );
  });
  it('dipolo-s: la potenza è il flusso del Poynting medio', () => {
    const p0 = 1e-12,
      w = 2 * PI * 1e8,
      c = 1 / Math.sqrt(MU0 * EPS0),
      r = 100;
    const S = (th: number) => ((MU0 * p0 * p0 * w ** 4) / (32 * PI * PI * c)) * (Math.sin(th) ** 2 / (r * r));
    const P = integrate((th) => S(th) * r * r * 2 * PI * Math.sin(th), 0, PI);
    close(P, (MU0 * p0 * p0 * w ** 4) / (12 * PI * c), 1e-6);
  });
  it('larmor coincide con il dipolo oscillante: ⟨P⟩ = μ0 q²a²/(6πc) con a = ω²x0 mediato', () => {
    const q = 1.6e-19,
      x0 = 1e-9,
      w = 1e15,
      c = 1 / Math.sqrt(MU0 * EPS0);
    const avg =
      integrate((t) => (MU0 * q * q * (w * w * x0 * Math.cos(w * t)) ** 2) / (6 * PI * c), 0, (2 * PI) / w) /
      ((2 * PI) / w);
    close(avg, (MU0 * (q * x0) ** 2 * w ** 4) / (12 * PI * c), 1e-6);
  });
  it('intensità: ½ε0cE0² = E0²/(2Z0)', () => {
    const c = 1 / Math.sqrt(MU0 * EPS0),
      Z0 = Math.sqrt(MU0 / EPS0),
      E0 = 40;
    close(0.5 * EPS0 * c * E0 * E0, (E0 * E0) / (2 * Z0));
    close(Z0, 376.73, 1e-4);
  });
  it('brewster: r_p = 0 a tanθ = n2/n1 e R + T = 1', () => {
    const n1 = 1,
      n2 = 1.5,
      thB = Math.atan(n2 / n1);
    const tt = Math.asin((n1 * Math.sin(thB)) / n2);
    const rp = (n2 * Math.cos(thB) - n1 * Math.cos(tt)) / (n2 * Math.cos(thB) + n1 * Math.cos(tt));
    expect(Math.abs(rp)).toBeLessThan(1e-12);
    expect(thB + tt).toBeCloseTo(PI / 2, 12);
    const R = ((n1 - n2) / (n1 + n2)) ** 2,
      T = (4 * n1 * n2) / (n1 + n2) ** 2;
    close(R + T, 1);
  });
  it('fresnel: a incidenza normale r_s e r_p valgono ±(n1−n2)/(n1+n2)', () => {
    const n1 = 1,
      n2 = 1.5;
    const rs = (n1 - n2) / (n1 + n2),
      rp = (n2 - n1) / (n2 + n1);
    close(Math.abs(rs), Math.abs(rp));
    close(rs * rs, ((n1 - n2) / (n1 + n2)) ** 2);
  });
  it('fibra: NA = √(ncore² − nclad²) da Snell + riflessione totale', () => {
    const nc = 1.48,
      ncl = 1.46,
      thc = Math.asin(ncl / nc);
    close(nc * Math.cos(thc), Math.sqrt(nc * nc - ncl * ncl));
  });
  it('young-i: 4I0cos²(πd sinθ/λ) = 2I0(1 + cosδ)', () => {
    const lam = 600e-9,
      d = 1e-4,
      th = 2e-3,
      I0 = 2;
    const delta = (2 * PI * d * Math.sin(th)) / lam;
    close(4 * I0 * Math.cos((PI * d * Math.sin(th)) / lam) ** 2, 2 * I0 * (1 + Math.cos(delta)));
  });
  it("fraunhofer: I = (sinβ/β)² è l'integrale al quadrato sulla fenditura", () => {
    const a = 5e-6,
      lam = 600e-9,
      th = 0.05;
    const k = (2 * PI) / lam,
      beta = (k * a * Math.sin(th)) / 2;
    const re = integrate((x) => Math.cos(k * x * Math.sin(th)), -a / 2, a / 2) / a;
    close(re * re, (Math.sin(beta) / beta) ** 2, 1e-6);
  });
  it('dilatazione e contrazione: orologio a luce', () => {
    const c = 3e8,
      v = 0.8 * c,
      h = 1.5,
      g = 1 / Math.sqrt(1 - 0.64);
    const dt0 = (2 * h) / c;
    const dt = dt0 * g;
    // il cammino obliquo (c dt/2)² = h² + (v dt/2)²
    close(Math.pow((c * dt) / 2, 2), h * h + Math.pow((v * dt) / 2, 2));
  });
  it('comp-vel: c resta c', () => {
    const c = 3e8,
      v = 0.9 * c;
    close((c + v) / (1 + (c * v) / (c * c)), c);
  });
  it('energia-rel: E² = (pc)² + (mc²)²', () => {
    const m = 9.109e-31,
      c = 2.998e8,
      v = 0.6 * c,
      g = 1 / Math.sqrt(1 - 0.36);
    close((g * m * c * c) ** 2, (g * m * v * c) ** 2 + (m * c * c) ** 2);
  });
});

describe('laboratorio', () => {
  it('minimi-quadrati: la retta passa per i valori medi e le equazioni normali sono soddisfatte', () => {
    const x = [1, 2, 3, 4, 5, 6],
      y = [2.1, 3.9, 6.2, 7.8, 10.1, 12.2];
    const N = x.length,
      sx = x.reduce((s, v) => s + v, 0),
      sy = y.reduce((s, v) => s + v, 0);
    const sxx = x.reduce((s, v) => s + v * v, 0),
      sxy = x.reduce((s, v, i) => s + v * (y[i] ?? 0), 0);
    const D = N * sxx - sx * sx,
      b = (N * sxy - sx * sy) / D,
      a = (sxx * sy - sx * sxy) / D;
    close(a + b * (sx / N), sy / N);
    close(sy, N * a + b * sx);
    close(sxy, a * sx + b * sxx);
  });
  it('risoluzione: σ = Δ/√12 per distribuzione uniforme', () => {
    const D = 0.1;
    close(Math.sqrt(integrate((x) => (x * x) / D, -D / 2, D / 2)), D / Math.sqrt(12));
  });
  it('incertezze-retta: Σ c_i² = N/Δ', () => {
    const x = [1, 2, 3, 4, 5, 6];
    const N = x.length,
      sx = x.reduce((s, v) => s + v, 0),
      sxx = x.reduce((s, v) => s + v * v, 0);
    const D = N * sxx - sx * sx;
    close(
      x.reduce((s, v) => s + ((N * v - sx) / D) ** 2, 0),
      N / D,
    );
  });
});
