import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const cachedGeo = (k, f) => f();
const worldUV = (g) => g;
const G = () => new THREE.Group();
const sm = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const gauss = (t, s) => Math.exp(-(t * t) / (s * s));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* ================================================================== outlines */
/** closed side outline in (z, y) with a rounding radius per point (how far the edge rolls in) */
class Outline {
    constructor() {
        this.p = [];
        this.r = [];
    }
    lp() { return this.p[this.p.length - 1]; }
    lr() { return this.r[this.r.length - 1]; }
    m(z, y, r) { this.p.push([z, y]); this.r.push(r); return this; }
    l(z, y, r) { return this.m(z, y, r); }
    q(cz, cy, z, y, r, n = 6) {
        const [z0, y0] = this.lp(), r0 = this.lr();
        for (let i = 1; i <= n; i++) {
            const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
            this.m(a * z0 + b * cz + c * z, a * y0 + b * cy + c * y, r0 + (r - r0) * t);
        }
        return this;
    }
    c(c1z, c1y, c2z, c2y, z, y, r, n = 8) {
        const [z0, y0] = this.lp(), r0 = this.lr();
        for (let i = 1; i <= n; i++) {
            const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
            this.m(a * z0 + b * c1z + c * c2z + d * z, a * y0 + b * c1y + c * c2y + d * y, r0 + (r - r0) * t);
        }
        return this;
    }
    arc(cz, cy, R, a0, a1, r, n = 12) {
        for (let i = 0; i <= n; i++) {
            const a = a0 + ((a1 - a0) * i) / n;
            this.m(cz + R * Math.cos(a), cy + R * Math.sin(a), r);
        }
        return this;
    }
}
/** polygon helpers for patch outlines (u, v) */
function rrect(u0, v0, u1, v1, rad, n = 3) {
    const r = Math.min(rad, (u1 - u0) / 2, (v1 - v0) / 2);
    const out = [];
    const corner = (cu, cv, a0) => { for (let i = 0; i <= n; i++) {
        const a = a0 + (Math.PI / 2) * (i / n);
        out.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]);
    } };
    corner(u1 - r, v0 + r, -Math.PI / 2);
    corner(u1 - r, v1 - r, 0);
    corner(u0 + r, v1 - r, Math.PI / 2);
    corner(u0 + r, v0 + r, Math.PI);
    return out;
}
function polySpan(poly, u) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if ((a[0] - u) * (b[0] - u) > 0 || a[0] === b[0])
            continue;
        const v = a[1] + ((u - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
    }
    return lo <= hi ? [lo, hi] : null;
}
class Pillow {
    constructor(o, hw, n = 3) {
        this.hw = hw;
        this.n = n;
        this.segs = [];
        this.poly = [];
        this.rad = [];
        this.zmin = Infinity;
        this.zmax = -Infinity;
        const p = [], r = [];
        o.p.forEach((q, i) => { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-5) {
            p.push(q);
            r.push(o.r[i]);
        } });
        if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-5) {
            p.pop();
            r.pop();
        }
        this.poly = p;
        this.rad = r;
        for (let i = 0; i < p.length; i++) {
            const j = (i + 1) % p.length;
            this.segs.push({ az: p[i][0], ay: p[i][1], bz: p[j][0], by: p[j][1], r: Math.max(0.004, (r[i] + r[j]) / 2) });
            this.zmin = Math.min(this.zmin, p[i][0]);
            this.zmax = Math.max(this.zmax, p[i][0]);
        }
    }
    /** signed distance to the outline in units of the local rounding radius (>0 inside) */
    q(z, y) {
        let best = Infinity, inside = false;
        for (const s of this.segs) {
            if ((s.ay > y) !== (s.by > y) && z < s.az + ((y - s.ay) * (s.bz - s.az)) / (s.by - s.ay))
                inside = !inside;
            const dz = s.bz - s.az, dy = s.by - s.ay, L2 = dz * dz + dy * dy;
            const t = L2 > 0 ? clamp(((z - s.az) * dz + (y - s.ay) * dy) / L2, 0, 1) : 0;
            const d = Math.hypot(z - s.az - t * dz, y - s.ay - t * dy) / s.r;
            if (d < best)
                best = d;
        }
        return inside ? best : -best;
    }
    /** half-width of the surface at (z, y): superellipse roll-off near the outline */
    X(z, y) {
        const q = this.q(z, y), a = Math.min(1, Math.abs(q));
        return Math.sign(q) * Math.pow(1 - Math.pow(1 - a, this.n), 1 / this.n) * this.hw(z, y);
    }
    vspan(z) {
        let lo = Infinity, hi = -Infinity, rlo = 0.05, rhi = 0.05;
        for (const s of this.segs) {
            if ((s.az - z) * (s.bz - z) > 0 || s.az === s.bz)
                continue;
            const y = s.ay + ((z - s.az) / (s.bz - s.az)) * (s.by - s.ay);
            if (y < lo) {
                lo = y;
                rlo = s.r;
            }
            if (y > hi) {
                hi = y;
                rhi = s.r;
            }
        }
        return lo < hi ? [lo, hi, rlo, rhi] : null;
    }
    hspan(y) {
        let lo = Infinity, hi = -Infinity;
        for (const s of this.segs) {
            if ((s.ay - y) * (s.by - y) > 0 || s.ay === s.by)
                continue;
            const z = s.az + ((y - s.ay) / (s.by - s.ay)) * (s.bz - s.az);
            lo = Math.min(lo, z);
            hi = Math.max(hi, z);
        }
        return lo < hi ? [lo, hi] : null;
    }
    grad(z, y) {
        const e = 0.002;
        return [(this.X(z, y + e) - this.X(z, y - e)) / (2 * e), (this.X(z + e, y) - this.X(z - e, y)) / (2 * e)];
    }
    hit(x, y, z, off) {
        const [gy, gz] = this.grad(z, y);
        const n = V(Math.sign(x), -gy, -gz).normalize();
        return { p: V(x, y, z).addScaledVector(n, off), n };
    }
    /** point on the side s (+1 = +x) at (z, y), pushed out by off along the normal */
    side(z, y, s, off = 0.003) {
        const x = this.X(z, y);
        if (x < -1e-4)
            return null;
        const [gy, gz] = this.grad(z, y);
        const n = V(s, -gy, -gz).normalize();
        return { p: V(s * Math.max(0, x), y, z).addScaledVector(n, off), n };
    }
    /** point on the front (dir +1) or rear (dir -1) face at (x, y) */
    end(x, y, dir, off = 0.003) {
        const sp = this.hspan(y);
        if (!sp)
            return null;
        const zb = dir > 0 ? sp[1] : sp[0];
        const ax = Math.abs(x), lim = Math.min(0.9, (sp[1] - sp[0]) * 0.5);
        // march inward from the outline until the surface is wide enough, then bisect
        let b = zb, a = zb, found = false;
        for (let t = 0.01; t <= lim; t += 0.01) {
            a = zb - dir * t;
            if (this.X(a, y) >= ax) {
                found = true;
                break;
            }
            b = a;
        }
        if (!found)
            return null;
        for (let i = 0; i < 24; i++) {
            const m = (a + b) / 2;
            if (this.X(m, y) >= ax)
                a = m;
            else
                b = m;
        }
        return this.hit(x, y, (a + b) / 2, off);
    }
    /** point on the top at (x, z) */
    top(x, z, off = 0.003) {
        const sp = this.vspan(z);
        if (!sp)
            return null;
        let a = sp[1] - Math.min(0.5, (sp[1] - sp[0]) * 0.5), b = sp[1];
        const ax = Math.abs(x);
        if (this.X(z, a) < ax)
            return null;
        for (let i = 0; i < 24; i++) {
            const m = (a + b) / 2;
            if (this.X(z, m) >= ax)
                a = m;
            else
                b = m;
        }
        return this.hit(x, (a + b) / 2, z, off);
    }
    /**
     * A skin over the part of this surface above y = yc (roofs): the outline is clipped at yc and pushed out
     * by `by` along its normal, and the half-width grows by `by`, so the skin sits just proud of the glass.
     */
    cap(yc, by, n = this.n) {
        const P = this.poly, Rr = this.rad, N = P.length;
        let area = 0;
        for (let i = 0; i < N; i++) {
            const a = P[i], b = P[(i + 1) % N];
            area += a[0] * b[1] - b[0] * a[1];
        }
        const sgn = area > 0 ? 1 : -1;
        const o = new Outline();
        for (let i = 0; i < N; i++) {
            const a = P[i], b = P[(i + 1) % N], ia = a[1] >= yc, ib = b[1] >= yc;
            if (ia) {
                const pr = P[(i - 1 + N) % N];
                let nz = (b[1] - pr[1]) * sgn, ny = -(b[0] - pr[0]) * sgn;
                const l = Math.hypot(nz, ny) || 1;
                nz /= l;
                ny /= l;
                o.m(a[0] + nz * by, a[1] + ny * by, Rr[i]);
            }
            if (ia !== ib) {
                const t = (yc - a[1]) / (b[1] - a[1]);
                o.m(a[0] + t * (b[0] - a[0]), yc, 0.008);
            }
        }
        return new Pillow(o, (z, y) => this.hw(z, y) + by, n);
    }
    /** the closed, smooth-shaded mesh (both halves merged on the centre seam) */
    geo(key, o = {}) {
        return cachedGeo(`pillow|${key}`, () => {
            const step = o.step ?? 0.1, eF = o.endF ?? 0.25, eR = o.endR ?? 0.25, K = o.k ?? 6;
            const span = this.zmax - this.zmin;
            let zs = [];
            for (let k = 0; k <= K; k++) {
                zs.push(this.zmax - Math.min(eF, span / 2) * (k / K) ** 2);
                zs.push(this.zmin + Math.min(eR, span / 2) * (k / K) ** 2);
            }
            for (let z = this.zmin + eR; z < this.zmax - eF; z += step)
                zs.push(z);
            for (const [a, b, s] of o.dense ?? [])
                for (let z = a; z <= b; z += s)
                    zs.push(z);
            const eps = span * 1e-4;
            zs = zs.map((z) => clamp(z, this.zmin + eps, this.zmax - eps)).sort((a, b) => a - b);
            const cols = [];
            for (const z of zs)
                if (!cols.length || z - cols[cols.length - 1] > 0.004)
                    cols.push(z);
            const [KB, KM, KT] = o.rows ?? [3, 3, 5];
            const R = KB + 1 + KM + KT + 1 + (o.lines?.length ?? 0);
            const pos = [];
            const colY = [];
            for (const z of cols) {
                const sp = this.vspan(z);
                const [yb, yt, rb_, rt] = sp ?? [0, 0, 0.05, 0.05];
                const h = yt - yb, bb = Math.min(rb_, 0.4 * h), bt = Math.min(rt, 0.4 * h);
                const ys = [];
                for (let k = 0; k <= KB; k++)
                    ys.push(yb + bb * (k / KB) ** 2);
                for (let k = 1; k <= KM; k++)
                    ys.push(yb + bb + ((h - bb - bt) * k) / (KM + 1));
                for (let k = KT; k >= 0; k--)
                    ys.push(yt - bt * (k / KT) ** 2);
                // fixed feature rows (shoulder creases) so slope breaks stay crisp
                for (const yl of o.lines ?? [])
                    ys.push(clamp(yl, yb, yt));
                ys.sort((p, q) => p - q);
                colY.push(ys);
            }
            // the extreme columns close to a point: the superellipse roll is vertical at the outline, so even a
            // hair inside it the surface is already wide, and a wide end column folds against its neighbour
            const last = cols.length - 1;
            for (const s of [1, -1])
                cols.forEach((z, i) => { for (const y of colY[i])
                    pos.push(i === 0 || i === last ? 0 : s * Math.max(0, this.X(z, y)), y, z); });
            const idx = [];
            const C = cols.length, half = C * R;
            for (let i = 0; i < C - 1; i++)
                for (let j = 0; j < R - 1; j++) {
                    const a = i * R + j, b = (i + 1) * R + j, c = b + 1, d = a + 1;
                    idx.push(a, c, b, a, d, c);
                    idx.push(half + a, half + b, half + c, half + a, half + c, half + d);
                }
            let g = new THREE.BufferGeometry();
            g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
            g.setIndex(idx);
            g = mergeVertices(g, 1e-5);
            g.computeVertexNormals();
            return worldUV(g, false);
        });
    }
}
function archArc(o, zc, yc, Ra, ys, r) {
    const a = Math.asin(clamp((ys - yc) / Ra, -0.9, 0.9));
    o.l(zc + Ra * Math.cos(a), ys, r).arc(zc, yc, Ra, a, Math.PI - a, r * 0.6, 12);
}
const SD = { L: 4.5, zf: 1.38, zr: -1.3, R: 0.33, w: 0.21, track: 1.54 };
function sedanBody() {
    const { zf, zr, R } = SD;
    const o = new Outline().m(2.04, 0.27, 0.06);
    archArc(o, zf, R, 0.378, 0.26, 0.05);
    archArc(o, zr, R, 0.378, 0.26, 0.05);
    o.l(-2.08, 0.28, 0.06)
        .q(-2.235, 0.3, -2.25, 0.5, 0.12, 3)
        .c(-2.262, 0.7, -2.24, 0.9, -2.13, 0.968, 0.15, 4)
        .q(-2.05, 1.0, -1.88, 0.998, 0.13, 3)
        .l(-1.6, 0.986, 0.12)
        .l(1.12, 0.892, 0.12)
        .q(1.82, 0.865, 2.12, 0.765, 0.17, 5)
        .c(2.24, 0.728, 2.272, 0.63, 2.268, 0.52, 0.17, 4)
        .c(2.262, 0.38, 2.22, 0.3, 2.04, 0.27, 0.08, 4);
    const hw = (z, y) => {
        const plan = 0.885 + 0.008 * gauss(z - zr, 0.5) - 0.07 * sm(z, 1.25, 2.27) - 0.06 * sm(-z, 1.45, 2.26);
        const prof = 1 - 0.035 * clamp((y - 0.78) / 0.2, 0, 1) - 0.05 * clamp((0.55 - y) / 0.3, 0, 1) ** 2;
        return plan * prof;
    };
    return new Pillow(o, hw, 3);
}
function sedanCabin() {
    const o = new Outline()
        .m(1.26, 0.85, 0.01)
        .l(1.18, 0.88, 0.22)
        .c(0.86, 1.1, 0.46, 1.38, 0.04, 1.44, 0.24, 8)
        .q(-0.42, 1.472, -0.86, 1.41, 0.13, 5)
        .c(-1.16, 1.31, -1.46, 1.1, -1.72, 0.996, 0.2, 6)
        .l(-1.79, 0.96, 0.01)
        .l(-1.7, 0.93, 0.01);
    const hw = (z, y) => {
        const t = clamp((y - 0.9) / 0.56, 0, 1);
        return (0.83 - 0.17 * Math.pow(t, 1.1)) * (1 - 0.05 * sm(-z, 0.5, 1.5) - 0.02 * sm(z, 0.4, 1.0));
    };
    return new Pillow(o, hw, 2.6);
}
const SU = { L: 4.6, zf: 1.43, zr: -1.33, R: 0.37, w: 0.23, track: 1.6 };
function suvBody() {
    const { zf, zr, R } = SU;
    const o = new Outline().m(2.1, 0.38, 0.06);
    archArc(o, zf, R, 0.425, 0.34, 0.05);
    archArc(o, zr, R, 0.425, 0.34, 0.05);
    o.l(-2.14, 0.38, 0.06)
        .q(-2.29, 0.42, -2.3, 0.62, 0.12, 3)
        .c(-2.31, 0.85, -2.3, 1.02, -2.24, 1.1, 0.13, 4)
        .l(-2.18, 1.12, 0.1)
        .l(1.25, 1.07, 0.12)
        .q(1.95, 1.06, 2.22, 1.0, 0.17, 5)
        .c(2.3, 0.97, 2.322, 0.88, 2.322, 0.78, 0.17, 4)
        .c(2.322, 0.55, 2.3, 0.42, 2.1, 0.38, 0.08, 4);
    const hw = (z, y) => {
        const plan = 0.93 - 0.065 * sm(z, 1.45, 2.32) - 0.05 * sm(-z, 1.7, 2.3);
        const prof = 1 - 0.03 * clamp((y - 0.98) / 0.14, 0, 1) - 0.04 * clamp((0.7 - y) / 0.35, 0, 1) ** 2;
        return plan * prof;
    };
    return new Pillow(o, hw, 3.2);
}
function suvCabin() {
    const o = new Outline()
        .m(1.35, 1.03, 0.01)
        .l(1.27, 1.06, 0.22)
        .c(0.98, 1.3, 0.66, 1.58, 0.28, 1.68, 0.24, 8)
        .q(-0.7, 1.73, -1.85, 1.7, 0.13, 6)
        .c(-2.02, 1.69, -2.14, 1.62, -2.19, 1.5, 0.16, 4)
        .l(-2.25, 1.14, 0.12)
        .l(-2.22, 1.1, 0.01)
        .l(-2.1, 1.07, 0.01);
    const hw = (z, y) => {
        const t = clamp((y - 1.08) / 0.62, 0, 1);
        return (0.875 - 0.13 * Math.pow(t, 1.1)) * (1 - 0.025 * sm(-z, 1.2, 2.25) - 0.02 * sm(z, 0.5, 1.1));
    };
    return new Pillow(o, hw, 2.8);
}
export { sedanBody, sedanCabin, suvBody, suvCabin, Pillow, Outline, SD, SU };
