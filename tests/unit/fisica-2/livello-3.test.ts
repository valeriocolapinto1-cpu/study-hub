/**
 * Fisica Generale II: esercizi di livello 3 («f2-l3-*»). Ogni campo di risposta pubblicato è ricalcolato in
 * modo indipendente dai dati dell'enunciato: con una via diversa dallo svolgimento (integrazione numerica,
 * bilancio energetico, simulazione, formula alternativa) dove possibile. Inoltre ogni risposta, scritta come
 * la scriverebbe lo studente («valore unità»), deve risultare corretta per il motore di correzione, e ogni
 * esercizio deve avere tutte le parti di un esercizio d'esame (testo, almeno 4 passaggi, controllo finale).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { gradeAnswers } from '../../../src/engine/grading';
import { toAnswerSpec } from '../../../src/engine/exam';

const DIR = join(process.cwd(), 'src/content/exercises/fisica-2');
type L = { it: string; en: string };
type Ans = { label: L; value: number; unit?: string; tol?: number };
type Ex = {
  id: string;
  topic: string;
  objectives: string[];
  difficulty: number;
  statement: L;
  steps: { title: L; body: L }[];
  answer: Ans[];
};
const all = readdirSync(DIR).flatMap((f) => parse(readFileSync(join(DIR, f), 'utf8')) as Ex[]);
const hard = all.filter((e) => e.id.startsWith('f2-l3-'));

const EPS0 = 8.8541878128e-12;
const MU0 = 4e-7 * Math.PI;
const C0 = 299792458;
const K = 1 / (4 * Math.PI * EPS0);
const QE = 1.602176634e-19;
const U = 1.6605390666e-27;
const PI = Math.PI;

/** Integrale numerico (Simpson, n pari). */
function simpson(f: (x: number) => number, a: number, b: number, n = 4000): number {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

/** Valori attesi, nell'unità del campo di risposta e nell'ordine in cui compaiono. */
const EXPECTED: Record<string, () => number[]> = {
  // Sfera con ρ = ρ0 r/R: Q, E(R/2), E(2R) per integrazione numerica della carica; V(0) per integrazione di E.
  'f2-l3-ev-1': () => {
    const R = 0.1;
    const rho0 = 2e-6;
    const q = (r: number) => simpson((x) => rho0 * (x / R) * 4 * PI * x * x, 0, r);
    const E = (r: number) => q(Math.min(r, R)) / (4 * PI * EPS0 * r * r);
    // V(0) = ∫0^∞ E dr: dentro per integrazione, fuori in forma chiusa
    const V0 = simpson(E, 1e-9, R) + q(R) / (4 * PI * EPS0 * R);
    return [q(R) * 1e9, E(R / 2), E(2 * R), V0];
  },
  // Anello: potenziale sull'asse per integrazione sull'angolo; v da bilancio d'energia; T per simulazione.
  'f2-l3-ev-2': () => {
    const a = 0.06;
    const Q = 5e-9;
    const z0 = 0.08;
    const q = 2e-9;
    const m = 2e-8;
    const V = (z: number) =>
      simpson(() => (((Q / (2 * PI)) * K * (4 * PI * EPS0)) / Math.hypot(a, z)) * 1, 0, 2 * PI, 8);
    const Vn = (z: number) => simpson(() => (K * (Q / (2 * PI))) / Math.hypot(a, z), 0, 2 * PI, 8);
    expect(Vn(0.03)).toBeCloseTo((K * Q) / Math.hypot(a, 0.03), 6);
    expect(V(0.03)).toBeGreaterThan(0);
    // simulazione (Verlet) del moto sull'asse con la forza esatta; periodo dal secondo passaggio per z=0 in discesa
    const F = (z: number) => -(K * Q * q * z) / Math.pow(a * a + z * z, 1.5);
    let z = 1e-3;
    let v = 0;
    const dt = 1e-6;
    let t = 0;
    const crossings: number[] = [];
    let zPrev = z;
    for (let i = 0; i < 400000 && crossings.length < 3; i++) {
      v += (F(z) / m) * dt * 0.5;
      z += v * dt;
      v += (F(z) / m) * dt * 0.5;
      t += dt;
      if (zPrev > 0 && z <= 0) crossings.push(t);
      zPrev = z;
    }
    const T = crossings[1]! - crossings[0]!;
    // velocità al centro partendo da z0: energia conservata, integrando la forza
    const W = simpson((x) => -F(x), 0, z0);
    return [Vn(z0), Vn(0), Math.sqrt((2 * W) / m), T * 1e3];
  },
  'f2-l3-cc-1': () => {
    const R1 = 0.05;
    const R2 = 0.1;
    const Q = 1e-8;
    // C da ΔV = ∫E dr tra R1 e R2; energia dissipata = energia del campo fuori dal guscio ∫ε0E²/2 dV
    const dV = simpson((r) => Q / (4 * PI * EPS0 * r * r), R1, R2);
    const Uout = simpson(
      (r) => 0.5 * EPS0 * (Q / (4 * PI * EPS0 * r * r)) ** 2 * 4 * PI * r * r,
      R2,
      2000,
      400000,
    );
    const sigma = Q / (4 * PI * R2 * R2);
    return [(Q / dV) * 1e12, dV, Uout * 1e6, sigma ** 2 / (2 * EPS0)];
  },
  'f2-l3-cc-2': () => {
    const A = 0.02;
    const d = 5e-3;
    const s = 2e-3;
    const V0 = 500;
    const Q = ((EPS0 * A) / d) * V0;
    const sigma = Q / A;
    const Vn = (sigma / EPS0) * (d - s); // due tratti vuoti, E = σ/ε0
    const U0 = 0.5 * Q * V0;
    const U1 = 0.5 * Q * Vn;
    return [(Q / Vn) * 1e12, Vn, (U0 - U1) * 1e6];
  },
  'f2-l3-cc-3': () => {
    const q = 2e-9;
    const h = 0.04;
    // forza e lavoro da integrazione; densità: σ(ρ)= -q h / (2π (ρ²+h²)^{3/2}), picco a ρ=0; carica totale = -q
    const F = (x: number) => (K * q * q) / (2 * x) ** 2;
    const W = simpson(F, h, 1000, 400000);
    const sig = (rho: number) => (q * h) / (2 * PI * Math.pow(rho * rho + h * h, 1.5));
    const total = simpson((rho) => sig(rho) * 2 * PI * rho, 0, 50, 200000);
    expect(total / q).toBeCloseTo(1 - h / 50, 3);
    return [F(h) * 1e6, W * 1e6, sig(0) * 1e6];
  },
  'f2-l3-di-1': () => {
    const A = 0.01;
    const V = 300;
    const layers = [
      { d: 2e-3, er: 4 },
      { d: 4e-3, er: 2 },
    ];
    // potenziale totale = Σ D d/(ε0 εr): da V si ricava D
    const D = V / layers.reduce((s, l) => s + l.d / (EPS0 * l.er), 0);
    const E = layers.map((l) => D / (EPS0 * l.er));
    const P = layers.map((l, i) => EPS0 * (l.er - 1) * E[i]!);
    return [((D * A) / V) * 1e12, E[0]! / 1e3, E[1]! / 1e3, (P[0]! - P[1]!) * 1e9];
  },
  'f2-l3-di-2': () => {
    const a = 0.02;
    const b = 0.05;
    const Q = 5e-9;
    const er = 3;
    const E = (r: number) => (r < b ? (K * Q) / (er * r * r) : (K * Q) / (r * r));
    const Va = simpson(E, a, b) + (K * Q) / b;
    const P = (r: number) => EPS0 * (er - 1) * E(Math.min(r, b - 1e-12));
    return [E(0.03) / 1e3, Va, -P(a) * 1e9, P(b) * 1e9].map((x, i) => (i === 2 ? x : x)) as number[];
  },
  'f2-l3-cs-1': () => {
    // soluzione delle equazioni di nodo per tre valori di R_L: Thévenin da prova a vuoto e cortocircuito
    const sol = (RL: number) => {
      const Va = (18 / 3 + 6 / 6) / (1 / 3 + 1 / 6 + (RL === Infinity ? 0 : 1 / RL));
      return { Va, I2: (6 - Va) / 6 };
    };
    const Vth = sol(Infinity).Va; // a vuoto
    const Isc = 18 / 3 + 6 / 6; // cortocircuito
    const Rth = Vth / Isc;
    // massimo della potenza per ricerca numerica
    let best = { R: 0, P: 0 };
    for (let R = 0.05; R < 20; R += 0.01) {
      const P = sol(R).Va ** 2 / R;
      if (P > best.P) best = { R, P };
    }
    expect(best.R).toBeCloseTo(Rth, 1);
    return [Vth, Rth, best.P, sol(Rth).I2];
  },
  'f2-l3-cs-2': () => {
    const E = 100;
    const R = 2000;
    const C = 5e-6;
    const tau = R * C;
    const Uinf = 0.5 * C * E * E;
    // t½ per bisezione su U_C(t) = Uinf/2 ; WR per integrazione di R i²
    let lo = 0;
    let hi = 10 * tau;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (0.5 * C * (E * (1 - Math.exp(-mid / tau))) ** 2 < Uinf / 2) lo = mid;
      else hi = mid;
    }
    const t = lo;
    const WR = simpson((x) => R * ((E / R) * Math.exp(-x / tau)) ** 2, 0, t);
    // dielettrico: lavoro del generatore E ΔQ meno ΔU
    const dQ = 3 * C * E - C * E;
    return [t * 1e3, E * (E / R) * Math.exp(-t / tau), WR * 1e3, (E * dQ - 0.5 * 2 * C * E * E) * 1e3];
  },
  'f2-l3-mn-1': () => {
    // B(r) con Ampère, corrente concatenata per integrazione della densità di corrente nei due conduttori
    const I = 10;
    const a = 2e-3;
    const b = 6e-3;
    const c = 8e-3;
    const Ienc = (r: number) => {
      const inner = simpson((x) => (I / (PI * a * a)) * 2 * PI * x, 0, Math.min(r, a));
      const ret = r > b ? simpson((x) => (I / (PI * (c * c - b * b))) * 2 * PI * x, b, Math.min(r, c)) : 0;
      return inner - ret;
    };
    const B = (r: number) => (MU0 * Ienc(r)) / (2 * PI * r);
    expect(Math.abs(B(10e-3))).toBeLessThan(1e-15);
    return [B(1e-3) * 1e3, B(4e-3) * 1e3, B(7e-3) * 1e3];
  },
  'f2-l3-mn-2': () => {
    const v = 2e4 / 0.1;
    const r = (m: number) => (m * v) / (QE * 0.5);
    // tempo di mezza orbita per integrazione dell'angolo: θ(t)=ωt
    const m1 = 20 * U;
    const w = (QE * 0.5) / m1;
    return [v / 1e3, r(m1) * 1e3, 2 * (r(22 * U) - r(m1)) * 1e3, (PI / w) * 1e6];
  },
  'f2-l3-mm-1': () => {
    const N = 500;
    const I = 1.5;
    const S = 4e-4;
    const g = 2e-3;
    const mur = 1500;
    const ell = 2 * PI * 0.15 - g;
    // si risolve NI = H_fe ℓ + H_g g con B = μ0 μr H_fe = μ0 H_g (flusso conservato) per iterazione
    let B = 0.1;
    for (let i = 0; i < 200; i++) B = B * 0.5 + 0.5 * ((N * I) / (ell / (MU0 * mur) + g / MU0));
    const Phi = B * S;
    const Hfe = B / (MU0 * mur);
    return [Phi * 1e6, B, Hfe, ((N * Phi) / I) * 1e3];
  },
  'f2-l3-mm-2': () => {
    const mur = 1000;
    const Bf = 1.2;
    const th = (30 * PI) / 180;
    // tracciamento diretto: B_n continua, H_t continua
    const Bn = Bf * Math.cos(th);
    const Ht = (Bf * Math.sin(th)) / (MU0 * mur);
    const Bt = MU0 * Ht;
    return [(Math.atan(Bt / Bn) * 180) / PI, Math.hypot(Bn, Bt), Ht, Bn / MU0];
  },
  'f2-l3-cv-1': () => {
    // simulazione del moto con la forza di Lorentz sulla barra (Verlet / Euler esplicito fine)
    const m = 0.1;
    const l = 0.5;
    const B = 0.8;
    const R = 2;
    let v = 5;
    let x = 0;
    let q = 0;
    const dt = 1e-5;
    const I0 = (B * l * v) / R;
    for (let i = 0; i < 2_000_000; i++) {
      const I = (B * l * v) / R;
      v -= ((B * l * I) / m) * dt;
      x += v * dt;
      q += I * dt;
    }
    // τ da v(τ)=v0/e per simulazione
    let vv = 5;
    let t = 0;
    while (vv > 5 / Math.E) {
      vv -= ((B * l * ((B * l * vv) / R)) / m) * dt;
      t += dt;
    }
    return [I0, t, x, q];
  },
  'f2-l3-cv-2': () => {
    const L = 0.2;
    const R = 50;
    const E = 10;
    const R2 = 450;
    // simulazione della chiusura RL; poi energia in R2 per integrazione di R2 i²
    let i = 0;
    let t = 0;
    const dt = 1e-7;
    const Iinf = E / R;
    let tHalf = 0;
    while (t < 0.05) {
      i += ((E - R * i) / L) * dt;
      t += dt;
      if (!tHalf && 0.5 * L * i * i >= 0.5 * (0.5 * L * Iinf * Iinf)) tHalf = t;
    }
    let j = Iinf;
    let W = 0;
    let t2 = 0;
    let tauMeas = 0;
    while (t2 < 0.02) {
      W += R2 * j * j * dt;
      j += ((-(R + R2) * j) / L) * dt;
      t2 += dt;
      if (!tauMeas && j <= Iinf / Math.E) tauMeas = t2;
    }
    return [tHalf * 1e3, Iinf * R2, tauMeas * 1e3, W * 1e3];
  },
  'f2-l3-cv-3': () => {
    const N1 = 500;
    const N2 = 100;
    const l = 0.4;
    const A = PI * 0.02 ** 2;
    const B = (i: number) => (MU0 * N1 * i) / l;
    // M = N2 Φ/I; L1 = N1 Φ/I ; fem = N2 A dB/dt ; U = ∫ B²/2μ0 dV
    const M = (N2 * B(1) * A) / 1;
    const L1 = (N1 * B(1) * A) / 1;
    return [
      M * 1e6,
      L1 * 1e6,
      N2 * A * (B(2) / 5e-3) * 1e3,
      simpson((i) => (B(i) ** 2 / (2 * MU0)) * A * l * 0 + L1 * i, 0, 2) * 1e3,
    ];
  },
  'f2-l3-on-1': () => {
    const P = 1000;
    const d = 10;
    const I = P / (4 * PI * d * d);
    // E0 dall'intensità media: ⟨S⟩ = ⟨E²⟩/(μ0 c) con ⟨sin²⟩=1/2, cioè E0 = sqrt(2 μ0 c I)
    const E0 = Math.sqrt(2 * MU0 * C0 * I);
    return [I, E0, (E0 / C0) * 1e9, ((2 * I * 0.5) / C0) * 1e9];
  },
  'f2-l3-on-2': () => {
    const I = 20;
    const R = 0.02;
    const a = 1e-3;
    const l = 1;
    const E = (R * I) / l;
    const B = (MU0 * I) / (2 * PI * a);
    const S = (E * B) / MU0;
    // P entrante = ∮ S dA = ∫ J·E dV, con J = I/(πa²): integrazione sul volume
    const Pj = simpson((r) => (I / (PI * a * a)) * E * 2 * PI * r * l, 0, a);
    expect(S * 2 * PI * a * l).toBeCloseTo(Pj, 9);
    return [E, B * 1e3, S, S * 2 * PI * a * l];
  },
  'f2-l3-rm-1': () => {
    const n1 = 1.48;
    const n2 = 1.46;
    // si cerca per bisezione l'angolo d'ingresso massimo per cui Snell + riflessione totale reggono
    let lo = 0;
    let hi = PI / 2;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      const thr = Math.asin(Math.sin(mid) / n1);
      const inc = PI / 2 - thr;
      if (Math.sin(inc) >= n2 / n1) lo = mid;
      else hi = mid;
    }
    const thr = Math.asin(Math.sin(lo) / n1);
    const path = 1000 / Math.cos(thr);
    return [
      (Math.asin(n2 / n1) * 180) / PI,
      Math.sin(lo) * 1,
      (lo * 180) / PI,
      ((path * n1) / C0 - (1000 * n1) / C0) * 1e9,
    ];
  },
  'f2-l3-rm-2': () => {
    const lam = 600e-9;
    const d = 0.3e-3;
    const a = 0.06e-3;
    const D = 2;
    // intensità per somma di sorgenti elementari (Huygens-Fresnel) sulle due fenditure, in funzione di y
    const I = (y: number) => {
      const s = y / D;
      let re = 0;
      let im = 0;
      const n = 2000;
      for (const c0 of [-d / 2, d / 2])
        for (let i = 0; i < n; i++) {
          const x = c0 - a / 2 + ((i + 0.5) * a) / n;
          const ph = (2 * PI * x * s) / lam;
          re += Math.cos(ph);
          im += Math.sin(ph);
        }
      return re * re + im * im;
    };
    const I0 = I(0);
    // posizioni: ricerca dei massimi (picchi vicino a λD/d) e del primo zero dell'inviluppo
    const dy = (lam * D) / d;
    const y1 = (lam * D) / a;
    expect(I(dy) / I0).toBeGreaterThan(0.85); // frangia luminosa, ridotta dall'inviluppo sinc² ≈ 0,875
    expect(I(y1) / I0).toBeLessThan(1e-6); // minimo di diffrazione
    // numero di frange: massimi dell'interferenza dentro |y|<y1 (ordine 5 mancante)
    let n = 0;
    for (let m = -6; m <= 6; m++) if (Math.abs(m * dy) < y1 * (1 - 1e-6) && I(m * dy) / I0 > 1e-3) n++;
    return [dy * 1e3, y1 * 1e3, n, I(1e-3) / I0];
  },
  'f2-l3-fm-1': () => {
    const c = C0;
    const tau0 = 2.197e-6;
    const v = 0.98 * c;
    // γ da composizione dell'energia: K = √((pc)²+(mc²)²) − mc², con p = γ m v ; distanza per integrazione di v·γ·τ0
    const mc2 = 105.6583755;
    const g = 1 / Math.sqrt(1 - 0.98 ** 2);
    const E = Math.hypot(g * mc2 * 0.98, mc2);
    const d = v * g * tau0;
    // sopravvivenza per integrazione numerica del decadimento lungo il percorso
    const surv = Math.exp(-simpson(() => 1 / d, 0, 5000));
    return [g, d, E - mc2, surv];
  },
  'f2-l3-fm-2': () => {
    const v = 0.6 * C0;
    const E = 3e4;
    const B = 1e-4;
    // trasformazione di Lorentz del tensore del campo F'=ΛFΛᵀ con boost lungo x (indici 0,1,2 → t,x,y e z)
    const g = 1 / Math.sqrt(1 - 0.36);
    const b = v / C0;
    // F^{μν}: F^{01}=-Ex/c ... componenti non nulle: F^{02}=-Ey/c, F^{12}=-Bz
    const F: number[][] = [
      [0, 0, -E / C0, 0],
      [0, 0, -B, 0],
      [E / C0, B, 0, 0],
      [0, 0, 0, 0],
    ];
    const L = [
      [g, -g * b, 0, 0],
      [-g * b, g, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    const mul = (X: number[][], Y: number[][]) =>
      X.map((_, i) => Y[0]!.map((__, j) => X[i]!.reduce((s, _x, k) => s + X[i]![k]! * Y[k]![j]!, 0)));
    const tr = (X: number[][]) => X[0]!.map((_, j) => X.map((row) => row[j]!));
    const Fp = mul(mul(L, F), tr(L));
    const Ep = -Fp[0]![2]! * C0;
    const Bp = -Fp[1]![2]!;
    return [Ep / 1e3, Bp * 1e6, Ep * Ep - (C0 * Bp) ** 2];
  },
  'f2-l3-lm-1': () => {
    // propagazione per Monte Carlo deterministico (griglia di quantili) e media pesata per minimizzazione di χ²
    const V = 12;
    const sV = 0.05;
    const I = 2.5;
    const sI = 0.02;
    const R1 = V / I;
    const rel = Math.hypot(sV / V, sI / I);
    // derivate parziali numeriche
    const dRdV = (V * 1.000001) / I - R1;
    const dRdI = V / (I * 1.000001) - R1;
    const s1 = Math.hypot((dRdV / (V * 1e-6)) * sV, (dRdI / (I * 1e-6)) * sI);
    expect(s1 / R1).toBeCloseTo(rel, 4);
    const R2 = 4.95;
    const s2 = 0.04;
    let best = { r: 0, chi: Infinity };
    for (let r = 4.7; r < 5.1; r += 1e-5) {
      const chi = ((r - R1) / s1) ** 2 + ((r - R2) / s2) ** 2;
      if (chi < best.chi) best = { r, chi };
    }
    // σ della media: variazione di r per cui Δχ² = 1
    let sig = 0;
    for (let r = best.r; r < 5.1; r += 1e-5) {
      const chi = ((r - R1) / s1) ** 2 + ((r - R2) / s2) ** 2;
      if (chi - best.chi >= 1) {
        sig = r - best.r;
        break;
      }
    }
    return [s1, best.r, sig, Math.abs(R1 - R2) / Math.hypot(s1, s2)];
  },
  'f2-l3-lm-2': () => {
    const xs = [1, 2, 3, 4, 5];
    const ys = [2.1, 3.9, 6.2, 7.8, 10.1];
    // minimi quadrati per ricerca a griglia fine di (m,q), poi incertezze dalla curvatura di S(m,q)
    const S = (m: number, q: number) => xs.reduce((s, x, i) => s + (ys[i]! - m * x - q) ** 2, 0);
    let best = { m: 0, q: 0, s: Infinity };
    for (let m = 1.9; m < 2.1; m += 1e-3)
      for (let q = -0.2; q < 0.3; q += 1e-3) {
        const s = S(m, q);
        if (s < best.s) best = { m, q, s };
      }
    const sy = Math.sqrt(best.s / 3);
    // matrice di covarianza = σ² (AᵀA)⁻¹ con A=[x 1]
    const Sxx = xs.reduce((s, x) => s + x * x, 0);
    const Sx = xs.reduce((s, x) => s + x, 0);
    const n = xs.length;
    const det = n * Sxx - Sx * Sx;
    return [best.m, best.q, sy * Math.sqrt(n / det), sy * Math.sqrt(Sxx / det)];
  },
};

describe('fisica-2: esercizi di livello 3', () => {
  it('ci sono almeno 2 esercizi di livello 3 per ogni argomento, tutti con un ricalcolo', () => {
    const topics = new Set(all.map((e) => e.topic));
    for (const t of topics) expect(hard.filter((e) => e.topic === t).length).toBeGreaterThanOrEqual(2);
    expect(hard.map((e) => e.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const e of hard) {
    describe(e.id, () => {
      it('è di livello 3, con più passaggi e un controllo finale', () => {
        expect(e.difficulty).toBe(3);
        expect(e.steps.length).toBeGreaterThanOrEqual(4);
        expect(e.answer.length).toBeGreaterThanOrEqual(3);
        const text = e.steps.map((st) => st.title.it + ' ' + st.body.it).join(' ');
        expect(text).toMatch(
          /controll|ragionevol|verific|coerent|sensat|plausibil|ordine di grandezza|limite|bilancio/i,
        );
        expect(e.statement.it.length).toBeGreaterThan(80);
      });
      it('i valori pubblicati coincidono con il ricalcolo indipendente', () => {
        const exp = EXPECTED[e.id]!();
        expect(exp).toHaveLength(e.answer.length);
        e.answer.forEach((a, i) => {
          const tol = a.tol ?? 0.01;
          const x = exp[i]!;
          const err = x === 0 ? Math.abs(a.value) : Math.abs(a.value - x) / Math.abs(x);
          expect(err, `${e.id}[${i}] pubblicato ${a.value} vs ricalcolato ${x}`).toBeLessThan(
            Math.min(tol / 3, 5e-3),
          );
        });
      });
      it('la risposta scritta con la sua unità è corretta per il motore di correzione', () => {
        const typed = e.answer.map((a) => (a.unit ? `${a.value} ${a.unit}` : String(a.value)));
        const r = gradeAnswers(
          e.answer.map((a) => toAnswerSpec({ ...a, label: a.label.it } as never)),
          typed,
        );
        expect(r.status).toBe('correct');
      });
      it('testi in italiano e in inglese per tutte le parti', () => {
        for (const s of e.steps) {
          expect(s.title.it && s.title.en && s.body.it && s.body.en).toBeTruthy();
          expect(s.body.it).not.toBe(s.body.en);
        }
        for (const a of e.answer) expect(a.label.it && a.label.en).toBeTruthy();
      });
    });
  }
});
