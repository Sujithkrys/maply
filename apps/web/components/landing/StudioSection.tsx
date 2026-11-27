"use client";
import { useState } from "react";
import { projectById } from "@/lib/mock";
import { IsoScene, type IsoOptions } from "./IsoScene";
import { Icon, type IconName } from "./icons";
import { useLandingT } from "./useLandingT";
import s from "./Landing.module.css";

const PROJECT = projectById("sunrise-meadows")!;
type PromptId = "g1" | "g2" | "trees" | "car";
const PROMPTS: PromptId[] = ["g1", "g2", "trees", "car"];
const OBJECTS: { key: string; icon: IconName; toggles?: "trees" | "car" }[] = [
  { key: "studio.o.tree", icon: "tree", toggles: "trees" }, { key: "studio.o.car", icon: "car", toggles: "car" },
  { key: "studio.o.gate", icon: "gate" }, { key: "studio.o.wall", icon: "wall" },
  { key: "studio.o.sofa", icon: "sofa" }, { key: "studio.o.bed", icon: "bed" },
  { key: "studio.o.wardrobe", icon: "wardrobe" }, { key: "studio.o.pooja", icon: "pooja" },
];
const INITIAL: IsoOptions = { floors: 1, trees: false, car: false };

interface Edit { id: number; op: "~" | "+"; k: string; v?: Record<string, number> }
let editId = 0;

export function StudioSection() {
  const { t, tc } = useLandingT();
  const [opts, setOpts] = useState<IsoOptions>(INITIAL);
  const [pending, setPending] = useState<PromptId | null>("g1");
  const [edits, setEdits] = useState<Edit[]>([]);

  const applyPrompt = (p: PromptId) => {
    const next: IsoOptions = { ...opts };
    let e: Edit;
    if (p === "g1" || p === "g2") { next.floors = p === "g1" ? 2 : 3; e = { id: ++editId, op: "~", k: "studio.e.floors", v: { n: next.floors } }; }
    else if (p === "trees") { next.trees = true; e = { id: ++editId, op: "+", k: "studio.e.trees" }; }
    else { next.car = true; e = { id: ++editId, op: "+", k: "studio.e.car" }; }
    setOpts(next);
    setEdits((x) => [...x, e].slice(-5));
    setPending(null);
  };
  const toggleObject = (k: "trees" | "car") => {
    if (opts[k]) setOpts({ ...opts, [k]: false });
    else applyPrompt(k);
  };
  const setFloors = (n: 1 | 2 | 3) => {
    if (n === opts.floors) return;
    setOpts({ ...opts, floors: n });
    setEdits((x) => [...x, { id: ++editId, op: "~" as const, k: "studio.e.floors", v: { n } }].slice(-5));
  };
  const reset = () => { setOpts(INITIAL); setEdits([]); setPending("g1"); };

  const features = [
    { n: "01", title: "studio.f1.title", body: "studio.f1.body", icon: "cube" as IconName },
    { n: "02", title: "studio.f2.title", body: "studio.f2.body", icon: "sofa" as IconName },
    { n: "03", title: "studio.f3.title", body: "studio.f3.body", icon: "spark" as IconName },
  ];

  return (
    <section id="studio" className={s.pad}>
      <div className={s.head} data-reveal>
        <div>
          <span className="eyebrow">{t("studio.eyebrow")}</span>
          <h2 className={`h2 ${s.h2}`}>{t("studio.title")}</h2>
        </div>
        <p className={`lead ${s.leadSm}`}>{t("studio.lead")}</p>
      </div>

      <div className={s.studio} data-reveal>
        <div className={s.studioLeft}>
        <ol className={s.features}>
          {features.map((f) => (
            <li key={f.n}>
              <span className={s.num}>{f.n}</span>
              <div>
                <h3 className="title">{t(f.title)}</h3>
                <p>{t(f.body)}</p>
              </div>
              <span className={s.ico}><Icon name={f.icon} size={16} /></span>
            </li>
          ))}
        </ol>

        <div className={s.tpls}>
          <span className="mono-label">{t("studio.f1.title")}</span>
          <div className={s.tplGrid}>
            {([1, 2, 3] as const).map((n) => (
              <button key={n} type="button" className={`${s.tpl} ${opts.floors === n ? s.tplOn : ""}`} aria-pressed={opts.floors === n} onClick={() => setFloors(n)}>
                <MiniHouse floors={n} />
                <b>{n === 1 ? "G" : `G+${n - 1}`}</b>
                <small>{t("chip.house")}</small>
              </button>
            ))}
            {(["2BHK", "3BHK"] as const).map((x) => (
              <a key={x} href="#units" className={s.tpl}>
                <Icon name="plan" size={24} strokeWidth={1.4} className={s.tplPlan} />
                <b>{x}</b>
                <small>{tc("service.interior3d")}</small>
              </a>
            ))}
          </div>
        </div>
        </div>

        <div className={`panel ${s.studioPanel}`}>
          <div className={s.studioCanvas}>
            <IsoScene project={PROJECT} unitId="sunrise-meadows:42" options={opts} className={s.studioSvg} title={t("studio.eyebrow")} />
            <div className={s.studioBadges}>
              <span className="tag">G{opts.floors > 1 ? `+${opts.floors - 1}` : ""}</span>
              <span className="mono-label">{PROJECT.name} · {tc("unit.plot")} 42</span>
            </div>
            <p className={s.studioAi}>{tc("label.ai")}</p>
          </div>

          <div className={s.lib}>
            <span className="mono-label">{t("studio.f2.title")}</span>
            <div className={s.libGrid}>
              {OBJECTS.map((o) => {
                const on = o.toggles ? opts[o.toggles] : false;
                return o.toggles
                  ? <button key={o.key} type="button" className={`${s.libItem} ${on ? s.libOn : ""}`} aria-pressed={on} onClick={() => toggleObject(o.toggles!)}><Icon name={o.icon} size={17} /><span>{t(o.key)}</span></button>
                  : <span key={o.key} className={s.libItem}><Icon name={o.icon} size={17} /><span>{t(o.key)}</span></span>;
              })}
            </div>
          </div>

          <div className={s.composer}>
            <div className={s.suggest}>
              {PROMPTS.map((p) => (
                <button key={p} type="button" className={`chip ${pending === p ? "on" : ""}`} onClick={() => setPending(p)}>{t(`studio.p.${p}`)}</button>
              ))}
            </div>
            <div className={s.composeBox}>
              <Icon name="spark" size={15} className={s.composeIcon} />
              <span className={pending ? s.composeText : s.composePh} aria-live="polite">{pending ? t(`studio.p.${pending}`) : t("studio.composer")}</span>
              <button type="button" className="btn btn-primary btn-sm" disabled={!pending} onClick={() => pending && applyPrompt(pending)}>
                {t("studio.apply")}<Icon name="arrow" size={13} className={s.flip} />
              </button>
            </div>
            <div className={s.edits}>
              <div className={s.editsHd}>
                <span className="mono-label">{t("studio.edits")}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>{t("studio.reset")}</button>
              </div>
              <div className="log">
                {edits.length === 0
                  ? <span className="faint">{t("studio.e.empty")}</span>
                  : edits.map((e) => <div key={e.id} className={s.editLine}><b className={e.op === "+" ? "ok" : undefined}>{e.op}</b> {t(e.k, e.v)}</div>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function MiniHouse({ floors }: { floors: 1 | 2 | 3 }) {
  const h = 4 + floors * 6;
  return (
    <svg width="44" height="38" viewBox="0 0 44 38" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
        <path d={`M4 30 L20 35 L20 ${35 - h} L4 ${30 - h} Z`} fill="color-mix(in srgb, var(--accent) 10%, var(--surface))" />
        <path d={`M20 35 L40 28 L40 ${28 - h} L20 ${35 - h} Z`} fill="color-mix(in srgb, var(--accent) 24%, var(--surface))" />
        <path d={`M4 ${30 - h} L20 ${35 - h} L40 ${28 - h} L24 ${23 - h} Z`} fill="var(--surface)" />
        {Array.from({ length: floors - 1 }, (_, i) => {
          const z = 4 + (i + 1) * 6;
          return <path key={i} d={`M4 ${30 - z} L20 ${35 - z} L40 ${28 - z}`} fill="none" strokeOpacity=".45" />;
        })}
      </g>
    </svg>
  );
}
