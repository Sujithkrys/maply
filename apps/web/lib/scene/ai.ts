/**
 * MOCK of the AI scene editor. In production Claude receives the SceneDoc + library ids and returns
 * exactly these JSON ops; here we parse English / simple Hindi / Telugu keywords locally and
 * deterministically. Geometry never comes from the model: only ops referencing library ids.
 */
import type { SceneDoc, SceneObject } from "@/lib/scene/types";
import { libById } from "@/lib/scene/library";
import { MATERIAL_PRESETS, newId, type AnchorId, type SceneInfo } from "@/lib/scene/templates";

export type MaterialSlot = keyof SceneDoc["materials"];
export type SceneOp =
  | { op: "add"; kind: string; count: number; near?: AnchorId; color?: string }
  | { op: "remove"; kind: string; count: number | "all" }
  | { op: "setMaterial"; target: MaterialSlot; color: string; name: string }
  | { op: "move"; kind: string; near: AnchorId }
  | { op: "setColor"; kind: string; color: string; name: string };

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));

const KINDS: [string, string[]][] = [
  // specific names first: the first table entry whose words appear wins
  // people (architectural scale figures): before vehicles and furniture so "a family near the car" adds people
  ["familyGroup", ["family", "families", "परिवार", "కుటుంబం"]],
  ["coupleWalking", ["couple walking", "walking couple", "a couple of people", "जोड़ा", "दंपति", "జంట", "దంపతులు"]],
  ["elderWithStick", ["elder", "walking stick", "cane", "old man", "old woman", "grandfather", "grandmother", "बुज़ुर्ग", "बुजुर्ग", "दादा", "दादी", "వృద్ధ", "పెద్దాయన", "తాత", "బామ్మ"]],
  ["childPlaying", ["child", "children", "kid playing", "kids playing", "बच्चा", "बच्चे", "పిల్లవాడు", "పిల్లలు", "పిల్ల"]],
  ["personSeated", ["sitting", "seated", "बैठा", "बैठे", "కూర్చున్న"]],
  ["personWalking", ["walking", "pedestrian", "चलता", "चलते", "నడుస్తున్న"]],
  ["personStanding", ["people", "person", "persons", "human figure", "scale figure", "लोग", "व्यक्ति", "इंसान", "ప్రజలు", "మనుషులు", "వ్యక్తి", "మనిషి"]],
  // photo-real models (lib/scene/models/glb.ts): their specific names before the generic sofa / bed / lamp / plant words.
  // Hindi: never the bare "दिया": it is also the verb "gave / did" ("सोफ़ा हटा दिया जाए", "कुर्सी जोड़ दिया जाए",
  // "बेड को बालकनी के पास खिसका दिया जाए", "एक पौधा लगा दिया जाए" must stay about the sofa, chair, bed and plant)
  ["diyaStand", ["diya", "deepam", "vilakku", "oil lamp", "brass lamp", "pooja lamp", "puja lamp", "lamp stand", "kuthuvilakku", "samai", "diya stand", "दीया", "दीपक", "पीतल का दिया", "पीतल के दिये", "दिया स्टैंड", "दिये का स्टैंड", "दीप स्तंभ", "दीपस्तंभ", "దీపపు స్తంభం", "దీప స్తంభం", "కుందె", "ఇత్తడి దీపం", "దీపారాధన", "సెమ్మె"]],
  ["sofaMustard", ["mustard sofa", "mustard couch", "yellow sofa", "yellow couch", "ochre sofa", "सरसों के रंग का सोफ़ा", "पीला सोफ़ा", "पीला सोफा", "पीले रंग का सोफ़ा", "పసుపు సోఫా", "పసుపు రంగు సోఫా"]],
  ["sofaCharcoal", ["charcoal sofa", "leather sofa", "grey leather sofa", "चारकोल सोफ़ा", "चारकोल सोफा", "लेदर सोफ़ा", "लेदर सोफा", "చార్‌కోల్ సోఫా", "లెదర్ సోఫా", "తోలు సోఫా"]],
  ["sofaAnthracite", ["anthracite", "dark grey sofa", "dark gray sofa", "dark sofa", "minimal sofa", "गहरा ग्रे सोफ़ा", "गहरे रंग का सोफ़ा", "ముదురు బూడిద సోఫా", "ముదురు రంగు సోఫా"]],
  // "swivel chair" alone stays the office chair (below)
  ["armchairLeather", ["swivel armchair", "leather swivel chair", "swivel lounge chair", "leather armchair", "lounge chair", "brown armchair", "लेदर आरामकुर्सी", "घूमने वाली आरामकुर्सी", "లెదర్ ఆర్మ్‌చైర్", "తోలు కుర్చీ"]],
  ["bedUpholstered", ["upholstered bed", "grey bed", "gray bed", "cushioned bed", "गद्देदार बेड", "ग्रे बेड", "కుషన్ బెడ్", "బూడిద రంగు బెడ్"]],
  ["bedPlatform", ["platform bed", "wooden bed", "wood bed", "लकड़ी का बेड", "लकड़ी का पलंग", "చెక్క మంచం", "చెక్క బెడ్"]],
  ["monsteraReal", ["monstera in a terracotta pot", "terracotta monstera", "real monstera", "मिट्टी के गमले में मॉन्स्टेरा", "మట్టి కుండీలో మాన్‌స్టెరా"]],
  ["snakePlantReal", ["snake plant in a stone pot", "real snake plant", "पत्थर के गमले में स्नेक प्लांट", "రాతి కుండీలో స్నేక్ ప్లాంట్"]],
  ["lawnLamp", ["lawn lamp", "garden light", "garden lamp", "post light", "लॉन लैंप", "गार्डन लाइट", "గార్డెన్ లైట్", "లాన్ ల్యాంప్"]],
  ["bollard", ["bollard", "pathway light", "बोलार्ड", "బొల్లార్డ్"]],
  ["lampPost", ["lamp post", "street light", "streetlight", "स्ट्रीट लाइट", "వీధి దీపం"]],
  ["tulsiKota", ["tulsi", "brindavan", "तुलसी", "తులసి"]],
  ["arecaPalm", ["areca", "indoor palm", "एरेका", "అరేకా"]],
  ["monstera", ["monstera", "मॉन्स्टेरा", "మాన్‌స్టెరా"]],
  ["snakePlant", ["snake plant", "sansevieria", "स्नेक प्लांट", "స్నేక్ ప్లాంట్"]],
  ["bougainvillea", ["bougainvillea", "बोगनविलिया", "బోగన్‌విల్లా"]],
  ["hedge", ["hedge", "हेज", "హెడ్జ్"]],
  ["neem", ["neem", "tree", "trees", "नीम", "पेड़", "पेड", "वृक्ष", "చెట్టు", "చెట్లు", "వేప"]],
  ["palm", ["palm", "coconut", "ताड़", "नारियल", "తాటి", "కొబ్బరి"]],
  ["ashoka", ["ashoka", "cypress", "अशोक", "అశోక"]],
  ["shrub", ["shrub", "bush", "झाड़ी", "పొద", "పొదలు"]],
  ["plantPot", ["plant", "pot", "पौधा", "पौधे", "गमला", "మొక్క", "కుండీ"]],
  ["lsofa", ["l-sofa", "l sofa", "sectional", "chaise", "एल सोफ़ा", "ఎల్ సోఫా"]],
  ["sofa3", ["sofa", "couch", "सोफ़ा", "सोफा", "సోఫా"]],
  ["accentChair", ["accent chair", "tub chair", "एक्सेंट कुर्सी", "యాక్సెంట్ కుర్చీ"]],
  ["officeChair", ["office chair", "desk chair", "swivel", "ऑफ़िस कुर्सी", "ఆఫీస్ కుర్చీ"]],
  ["armchair", ["armchair", "आरामकुर्सी", "ఆర్మ్‌చైర్"]],
  ["marbleCoffeeTable", ["marble coffee table", "marble table", "round coffee table", "मार्बल टेबल", "మార్బుల్ టేబుల్"]],
  ["coffeeTable", ["coffee table", "center table", "centre table", "कॉफ़ी टेबल", "కాఫీ టేబుల్"]],
  ["diningTable6", ["dining", "डाइनिंग", "खाने की मेज़", "డైనింగ్"]],
  ["sideboard", ["sideboard", "crockery", "credenza", "साइडबोर्ड", "క్రాకరీ", "సైడ్‌బోర్డ్"]],
  ["tvUnit", ["tv", "television", "टीवी", "టీవీ"]],
  ["rug", ["rug", "carpet", "कालीन", "दरी", "తివాచీ", "కార్పెట్"]],
  ["floorLamp", ["floor lamp", "lamp", "लैंप", "దీపం", "ల్యాంప్"]],
  ["bookshelf", ["bookshelf", "shelf", "books", "किताब", "అలమర", "పుస్తకాల"]],
  ["bunkBed", ["bunk", "बंक", "బంక్"]],
  ["bedSingle", ["single bed", "kids bed", "सिंगल बेड", "సింగిల్ బెడ్"]],
  ["bedQueen", ["queen bed", "queen", "क्वीन बेड", "క్వీన్ బెడ్"]],
  ["bedKing", ["bed", "बेड", "पलंग", "మంచం", "బెడ్"]],
  ["wardrobe", ["wardrobe", "almirah", "cupboard", "अलमारी", "బీరువా"]],
  ["dressingTable", ["dressing table", "dresser", "vanity", "mirror", "ड्रेसिंग", "డ్రెస్సింగ్"]],
  ["studySet", ["study set", "desk and chair", "work from home", "स्टडी सेट", "స్టడీ సెట్"]],
  ["studyDesk", ["desk", "study", "डेस्क", "स्टडी", "డెస్క్"]],
  ["chair", ["chair", "कुर्सी", "కుర్చీ"]],
  ["kitchenCounter", ["counter", "kitchen", "रसोई", "किचन", "వంటగది", "కిచెన్"]],
  ["fridge", ["fridge", "refrigerator", "फ्रिज", "ఫ్రిజ్"]],
  ["poojaUnit", ["pooja", "puja", "mandir", "पूजा", "मंदिर", "పూజ", "మందిరం"]],
  ["wallArt", ["wall art", "artwork", "painting", "frame", "पेंटिंग", "चित्र", "చిత్రం", "పెయింటింగ్"]],
  ["curtain", ["curtain", "drape", "पर्दा", "पर्दे", "కర్టెన్", "తెర"]],
  ["suv", ["suv", "jeep", "एसयूवी", "ఎస్‌యూవీ"]],
  ["car", ["car", "sedan", "कार", "गाड़ी", "గాడి", "కారు"]],
  ["scooter", ["scooter", "activa", "स्कूटर", "స్కూటర్"]],
  ["bike", ["bike", "motorcycle", "motorbike", "बाइक", "బైక్"]],
  ["swing", ["swing", "jhula", "झूला", "ఉయ్యాల", "ఊయల"]],
  ["waterTank", ["water tank", "tank", "sintex", "टंकी", "ట్యాంక్"]],
  ["solarPanel", ["solar", "सोलर", "సోలార్"]],
  ["pergola", ["pergola", "पर्गोला", "పెర్గోలా"]],
  ["bench", ["bench", "बेंच", "బెంచ్"]],
  ["gate", ["gate", "गेट", "గేటు", "గేట్"]],
];

const COLORS: [string, string, string[]][] = [
  ["white", "#F4F1EA", ["white", "सफ़ेद", "सफेद", "తెలుపు", "తెల్ల"]],
  ["cream", "#EDE4D3", ["cream", "ivory", "क्रीम", "క్రీమ్"]],
  ["beige", "#D9C8A9", ["beige", "sand", "बेज", "రేత"]],
  ["grey", "#9E9A93", ["grey", "gray", "ग्रे", "स्लेटी", "బూడిద"]],
  ["terracotta", "#B0644A", ["terracotta", "brick", "टेराकोटा", "ईंट", "ఇటుక"]],
  ["wood", "#8A5A35", ["wood", "wooden", "teak", "oak", "लकड़ी", "सागौन", "చెక్క", "టేకు"]],
  ["marble", "#E2DCD2", ["marble", "संगमरमर", "మార్బుల్", "పాలరాయి"]],
  ["green", "#8FA07A", ["green", "sage", "हरा", "हरी", "ఆకుపచ్చ"]],
  ["blue", "#7D93A6", ["blue", "नीला", "नीली", "నీలం", "నీలి"]],
  ["yellow", "#E3C77A", ["yellow", "पीला", "पीली", "పసుపు"]],
  ["black", "#2A2A2A", ["black", "charcoal", "काला", "काली", "నలుపు", "నల్ల"]],
  ["red", "#A4513A", ["red", "लाल", "ఎరుపు", "ఎర్ర"]],
];

const TARGETS: [MaterialSlot, string[]][] = [
  ["wall", ["wall", "walls", "दीवार", "दीवारें", "गोड", "గోడ", "గోడలు", "paint"]],
  ["floor", ["floor", "flooring", "tiles", "फ़र्श", "फर्श", "నేల", "ఫ్లోర్"]],
  ["roof", ["roof", "छत", "పైకప్పు", "రూఫ్"]],
  ["accent", ["door", "doors", "accent", "gate colour", "दरवाज़ा", "दरवाजा", "తలుపు"]],
];

const ANCHORS: [AnchorId, string[]][] = [
  ["gate", ["gate", "entrance", "गेट", "प्रवेश", "గేటు", "గేట్", "ద్వారం"]],
  ["garden", ["garden", "lawn", "बगीचा", "बगीचे", "తోట"]],
  ["rear", ["back", "rear", "पीछे", "వెనుక"]],
  ["front", ["front", "आगे", "ముందు"]],
  ["living", ["living", "hall", "लिविंग", "हॉल", "బైఠక్", "హాల్", "లివింగ్"]],
  ["bedroom", ["bedroom", "बेडरूम", "शयनकक्ष", "పడకగది", "బెడ్‌రూమ్"]],
  ["kitchen", ["kitchen", "रसोई", "किचन", "వంటగది", "కిచెన్"]],
  ["dining", ["dining", "डाइनिंग", "డైనింగ్"]],
  ["balcony", ["balcony", "बालकनी", "బాల్కనీ"]],
  ["pooja", ["pooja room", "पूजा घर", "పూజ గది"]],
];

const NUMS: [number, string[]][] = [
  [2, ["two", "couple", "दो", "రెండు"]], [3, ["three", "तीन", "మూడు"]],
  [4, ["four", "चार", "నాలుగు"]], [5, ["five", "पांच", "पाँच", "ఐదు"]], [6, ["six", "छह", "ఆరు"]],
  [1, ["one", "एक", "ఒక", "ఒకటి"]],
];

const REMOVE = ["remove", "delete", "take out", "get rid", "हटाओ", "हटा", "हटाएं", "निकालो", "తీసేయ్", "తొలగించు", "తీసివేయి"];
const ADD = ["add", "place", "put a", "put an", "put some", "insert", "जोड़ो", "जोड़ें", "जोड़", "लगाओ", "लगाएं", "रखो", "జోడించు", "జోడించండి", "పెట్టు", "పెట్టండి", "ఉంచు", "ఉంచండి"];
const MOVE = ["move", "shift", "put the", "खिसका", "ले जाओ", "शिफ्ट", "జరుపు", "తరలించు"];
const ALL = ["all", "सब", "सारे", "అన్ని"];

function count(t: string): number {
  const m = t.match(/\b(\d{1,2})\b/);
  if (m) return Math.min(12, Math.max(1, parseInt(m[1], 10)));
  for (const [n, w] of NUMS) if (has(` ${t} `, w)) return n;
  return 1;
}

/** Parse a free-text instruction into JSON ops (deterministic). */
export function parseCommand(text: string): SceneOp[] {
  const ops: SceneOp[] = [];
  const clauses = text.toLowerCase().split(/,|;|\.|\band\b|\bthen\b| और | तथा | మరియు | ఇంకా /).map((s) => s.trim()).filter(Boolean);
  for (const c of clauses) {
    const color = COLORS.find(([, , w]) => has(c, w));
    const target = TARGETS.find(([, w]) => has(c, w));
    // "make walls white" / "दीवारें सफ़ेद करो" / "గోడలు తెలుపు"
    if (color && target) {
      ops.push({ op: "setMaterial", target: target[0], color: color[1], name: color[0] });
      continue;
    }
    // match the place first and strip its words, so "near the gate" / "गेट के पास" never adds a gate
    const anchorHit = ANCHORS.find(([, w]) => has(c, w));
    const anchor = anchorHit?.[0];
    let rest = c;
    if (anchorHit) for (const w of anchorHit[1]) rest = rest.split(w).join(" ");
    const hit = KINDS.find(([, w]) => has(rest, w)) ?? KINDS.find(([, w]) => has(c, w));
    if (!hit) continue;
    const kind = hit[0];
    // "add a yellow sofa" / "a charcoal sofa" name an item (the colour is part of its name), not a recolour
    const named = hit[1].find((w) => c.includes(w)) ?? "";
    const colourIsName = !!color && color[2].some((w) => named.includes(w));
    // "add a black sofa" adds one in that colour; "make the sofa black" recolours what is there
    const recolour = color && !colourIsName ? color : undefined;
    if (has(c, REMOVE)) {
      ops.push({ op: "remove", kind, count: has(c, ALL) ? "all" : count(rest) });
    } else if (has(c, MOVE) && anchor) {
      ops.push({ op: "move", kind, near: anchor });
    } else if (recolour && !has(c, ADD)) {
      ops.push({ op: "setColor", kind, color: recolour[1], name: recolour[0] });
    } else {
      ops.push({ op: "add", kind, count: count(rest), ...(anchor ? { near: anchor } : {}), ...(recolour ? { color: recolour[1] } : {}) });
    }
  }
  return ops;
}

/**
 * Generic kinds also stand for their variants: "the sofa" is whichever sofa the room has (a template may
 * furnish it with a detailed model such as sofaCharcoal). Used by remove / move / setColor, not by add.
 */
const FAMILY: Record<string, string[]> = {
  sofa3: ["sofa3", "lsofa", "sofaCharcoal", "sofaAnthracite", "sofaMustard"],
  bedKing: ["bedKing", "bedQueen", "bedUpholstered", "bedPlatform"],
  armchair: ["armchair", "armchairLeather"],
  monstera: ["monstera", "monsteraReal"],
  snakePlant: ["snakePlant", "snakePlantReal"],
  plantPot: ["plantPot", "monstera", "monsteraReal", "snakePlant", "snakePlantReal", "arecaPalm"],
};
/** does an object of kind `have` answer an op about `want`? (aliases resolved: saved scenes keep old ids) */
export function kindMatches(have: string, want: string): boolean {
  const id = libById(have)?.id ?? have;
  return id === want || (FAMILY[want]?.includes(id) ?? false);
}

/** Apply ops to a document (pure). Returns the new document. */
export function applyOps(doc: SceneDoc, ops: SceneOp[], info: SceneInfo, fallback: [number, number]): SceneDoc {
  let objects = [...doc.objects];
  const materials = { ...doc.materials };
  for (const o of ops) {
    if (o.op === "setMaterial") materials[o.target] = o.color;
    else if (o.op === "setColor") objects = objects.map((x) => (kindMatches(x.kind, o.kind) && !x.locked ? { ...x, color: o.color } : x));
    else if (o.op === "remove") {
      const idx = objects.map((x, i) => (kindMatches(x.kind, o.kind) && !x.locked ? i : -1)).filter((i) => i >= 0);
      const drop = new Set(o.count === "all" ? idx : idx.slice(-o.count));
      objects = objects.filter((_, i) => !drop.has(i));
    } else if (o.op === "move") {
      const target = info.anchors[o.near] ?? fallback;
      objects = objects.map((x) => {
        if (!kindMatches(x.kind, o.kind) || x.locked) return x;
        const [px, pz] = findFreeSpot(objects.filter((y) => y.id !== x.id), x.kind, target, info);
        return { ...x, position: [px, 0, pz] };
      });
    } else if (o.op === "add") {
      if (!libById(o.kind)) continue;
      const near = (o.near && info.anchors[o.near]) || (libById(o.kind)?.outdoor ? info.anchors.garden ?? fallback : info.anchors.living ?? fallback);
      for (let i = 0; i < o.count; i++) {
        const [px, pz] = findFreeSpot(objects, o.kind, near, info);
        const added: SceneObject = { id: newId(), kind: o.kind, position: [px, 0, pz], rotationY: 0, scale: 1, ...(o.color ? { color: o.color } : {}) };
        objects = [...objects, added];
      }
    }
  }
  return { ...doc, materials, objects };
}

export const presetName = (slot: MaterialSlot, hex: string) => MATERIAL_PRESETS[slot].find((p) => p.hex === hex)?.id;

/** Free spot near a target: spiral search on a 0.1 m grid, inside the placement area, avoiding the house and other objects. */
export function findFreeSpot(objects: SceneObject[], kind: string, near: [number, number], info: SceneInfo): [number, number] {
  const item = libById(kind);
  const r = item ? Math.max(item.size[0], item.size[1]) / 2 : 0.5;
  const snap = (v: number) => Math.round(v * 10) / 10;
  const A = info.area;
  // pass 0: strict; pass 1: allow canopy overlap and edge placement; pass 2: only avoid exact stacking
  const passes = [{ margin: r * 0.6, overlap: 0.72, house: true }, { margin: 0.2, overlap: 0.4, house: true }, { margin: 0, overlap: 0.15, house: false }];
  for (const P of passes) {
    const inside = (x: number, z: number) => Math.abs(x - A.x) <= A.w / 2 - P.margin && Math.abs(z - A.z) <= A.d / 2 - P.margin;
    const blocked = (x: number, z: number) =>
      (P.house && item?.outdoor !== false && info.kind === "plot" ? info.blocked : []).some((b) => Math.abs(x - b.x) < b.w / 2 + r * 0.5 && Math.abs(z - b.z) < b.d / 2 + r * 0.5) ||
      objects.some((o) => {
        const it = libById(o.kind);
        if (!it || it.id === "rug") return false;
        const or = (Math.max(it.size[0], it.size[1]) / 2) * o.scale;
        return Math.hypot(o.position[0] - x, o.position[2] - z) < (or + r) * P.overlap;
      });
    for (let ring = 0; ring < 40; ring++) {
      const steps = Math.max(1, ring * 6);
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + ring * 0.37;
        const x = snap(near[0] + Math.cos(a) * ring * 0.35), z = snap(near[1] + Math.sin(a) * ring * 0.35);
        if (inside(x, z) && !blocked(x, z)) return [x, z];
      }
    }
  }
  // last resort: offset by how many objects already sit here, so nothing is ever stacked exactly
  const k = objects.filter((o) => Math.hypot(o.position[0] - near[0], o.position[2] - near[1]) < 0.5).length;
  return [snap(near[0] + (k % 3) * 0.8), snap(near[1] - Math.floor(k / 3) * 0.8)];
}
