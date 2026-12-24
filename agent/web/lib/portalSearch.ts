/**
 * Search for the Mouseion and the Adyton (Paulo, Dec 24 2026: "someone might search weed, they meant cannabis…
 * make it as wide as we can so it can be more precise"). Wide: slang, brand names, other spellings and related
 * words all count, and small typos are forgiven. Precise: the closest meaning comes first, and a loose match in
 * the small print is dropped when something matched by name.
 */

/** What people call it → the Adyton page's name (one page may be reached by many words). */
export const SUBSTANCE_WORDS: Record<string, string> = {
  Cannabis: "weed pot marijuana marihuana maconha ganja grass herb dope bud reefer joint blunt spliff doobie hash hashish kush sativa indica 420 mary jane dab dabs wax shatter edible edibles gummies thc hemp skunk chronic beck baseado erva porro mota hierba",
  CBD: "cannabidiol cbd oil hemp oil epidiolex",
  "Synthetic cannabinoids (K2/Spice)": "k2 spice fake weed black mamba k9",
  "Hemp-derived THC (delta-8, HHC)": "delta 8 delta8 d8 delta 9 thca thc-a hhc thcp delta 10 hemp gummies gas station weed",
  Cocaine: "coke crack blow snow yayo white powder nose candy eight ball freebase rock cola po pó farinha perico charlie",
  "Coca leaf": "coca mate de coca coca tea",
  Heroin: "smack dope h junk horse black tar brown sugar china white skag diacetylmorphine",
  Fentanyl: "fent fenty fetty blues m30 duragesic carfentanil fake pills pressed pills",
  Nitazenes: "nitazene iso isotonitazene etonitazene frankenstein",
  Oxycodone: "oxy oxys percocet percs perc 30 roxy roxicodone oxycontin hydrocodone vicodin norco painkiller painkillers pills",
  Methadone: "dolophine done",
  "Opium poppy": "opium morphine poppy seed tea laudanum papoula",
  "Codeine and lean": "lean purple drank sizzurp syrup cough syrup promethazine codeine dirty sprite",
  Tramadol: "ultram trammies tramal tapentadol",
  Buprenorphine: "suboxone subs subutex strips sublocade bupe",
  Kratom: "mitragyna mitragynine ketum",
  "7-OH (concentrated kratom)": "7oh 7-hydroxymitragynine seven oh 7 oh 7-ohmz kratom tablets",
  Tianeptine: "zaza tianna gas station heroin neptune's fix stablon coaxil",
  "Amphetamine / MDMA (class)": "molly ecstasy mdma e x xtc rolls rolling mandy bala love drug eccy speed amphetamine",
  MDA: "sass sally sassafras mda mellow drug",
  "Adderall / prescription amphetamine": "adderall addy vyvanse study drug ritalin concerta dexedrine methylphenidate adhd meds rebite",
  Methamphetamine: "meth crystal ice tina crank glass shard speed yaba tweak cristal",
  "Cathinones (bath salts)": "bath salts flakka mephedrone meow meow mcat 3-mmc 4-mmc methylone",
  Khat: "qat chat miraa",
  Ephedra: "ma huang ephedrine sudafed pseudoephedrine",
  Coffee: "caffeine espresso cafe café energy drink red bull monster java",
  Tea: "chai matcha green tea black tea chá",
  "Yerba mate": "chimarrao chimarrão terere tererê mate erva mate",
  Guarana: "guaraná",
  Cacao: "chocolate cocoa cacau theobromine",
  "Nicotine / Tobacco": "cigarette cigarettes cigs smoke smoking vape vaping juul zyn pouch cigar snus dip chew tabaco rapé hapé rape snuff",
  Tobacco: "cigarette cigarettes nicotine vape zyn cigar",
  Alcohol: "booze beer wine liquor drink drinks drunk vodka whiskey whisky rum tequila cachaça cachaca cerveja vinho ethanol shots",
  GHB: "g gbl liquid ecstasy liquid g georgia home boy roofie xyrem 1,4-butanediol date rape drug",
  Benzodiazepines: "benzo benzos xanax xannies bars xans alprazolam valium diazepam klonopin clonazepam ativan lorazepam rohypnol roofie roofies downers rivotril bromazolam",
  Barbiturates: "barbs phenobarbital seconal nembutal pentobarbital reds yellow jackets",
  "Z-drugs (sleeping pills)": "ambien zolpidem lunesta zopiclone sleeping pill sleep aid stilnox",
  "Gabapentin and pregabalin": "gabapentinoids gabapentin neurontin pregabalin lyrica gabbies johnnies",
  Methaqualone: "quaalude quaaludes ludes mandrax",
  Phenibut: "noofen party powder fenibut",
  Xylazine: "tranq tranq dope horse tranquilizer zombie drug philly dope sleep cut",
  Medetomidine: "dex mede dexmedetomidine rhino tranq rhino dope new tranq",
  Ketamine: "k special k ket kitty vitamin k k-hole khole esketamine spravato",
  "Tusi (pink cocaine)": "tuci tucibi tussi 2ci pink cocaine cocaina rosada pink powder",
  PCP: "angel dust sherm wet phencyclidine",
  DXM: "robo robotripping dextromethorphan triple c cough medicine robitussin skittles",
  "Nitrous oxide": "whippets whippits whip-its laughing gas nos nangs balloons galaxy gas hippie crack",
  "Amyl nitrite (poppers)": "poppers rush jungle juice alkyl nitrite",
  "Solvents and aerosols": "glue sniffing huffing gasoline petrol paint thinner toluene butane duster air duster whiff inhalants loló lolo lança perfume chroming cheirinho",
  Salvia: "salvia divinorum magic mint sally d diviner's sage",
  "Psilocybin mushrooms": "shrooms mushroom magic mushrooms boomers caps cogumelo cogumelos hongos psilocin golden teacher mushroom chocolate truffles",
  LSD: "acid tabs tab blotter lucy doses doce doces trip trips lysergic lsa",
  DMT: "dimitri spirit molecule changa businessman's trip n,n-dmt dmt vape",
  "5-MeO-DMT (Sonoran Desert toad)": "bufo toad toad venom sapo god molecule 5 meo five meo colorado river toad bufo alvarius",
  Bufotenin: "bufotenine bufotamine bufotonin bufotenina 5-ho-dmt cebil sapo skin love stone chan su",
  "Yopo and cebil": "yopo cebil vilca cohoba anadenanthera snuff parica paricá",
  "Syrian rue": "peganum harmala harmaline harmine esfand maoi harmal",
  Ayahuasca: "aya yage yagé daime santo daime hoasca vegetal ceremony vine medicine",
  Kambo: "kambô sapo frog frog medicine frog poison vacina do sapo",
  Iboga: "ibogaine ibogaína bwiti tabernanthe",
  "Mescaline (Peyote / San Pedro)": "peyote peyotl san pedro cactus mescaline huachuma wachuma buttons",
  "Peyote / San Pedro": "mescaline peyotl cactus huachuma",
  "2C-B": "nexus bees 2c 2ci 2c-i 2ce 2c-e venus",
  NBOMe: "n-bomb nbomb 25i 25i-nbome smiles fake acid fake lsd",
  "DOx (DOM, DOI, DOB)": "dom doi dob stp doc fake acid",
  "Morning glory": "ololiuqui tlitliltzin lsa seeds",
  "Hawaiian baby woodrose": "hbwr lsa seeds argyreia",
  "Fly agaric": "amanita muscaria amanita muscimol ibotenic toadstool red mushroom amanita gummies diamond shruumz",
  "Blue lotus": "blue lily nymphaea caerulea egyptian lotus lotus flower lotus vape",
  Kanna: "sceletium kougoed channa",
  "Mad honey": "deli bal grayanotoxin rhododendron honey hallucinogenic honey nepal honey",
  Datura: "jimsonweed jimson toloache devil's trumpet moonflower thornapple",
  "Angel's trumpet and scopolamine": "brugmansia scopolamine devil's breath burundanga floripondio toe toé trombeteira hyoscine saia branca",
  "Diphenhydramine (Benadryl)": "benadryl dph antihistamine nytol zzzquil hat man allergy pills dramamine",
  Kava: "kava kava awa 'awa yaqona",
  "Betel nut": "areca paan betel quid",
  Wormwood: "absinthe thujone artemisia",
  Acetaminophen: "tylenol paracetamol panadol headache pill",
  "St John's Wort": "hypericum saint john's wort",
  Sugar: "sucrose candy sweets açúcar",
  Belladonna: "deadly nightshade atropine",
  "Willow bark": "aspirin salicin",
};

/** Kinds of effect and situation → the pages they lead to. */
export const SUBSTANCE_THEMES: Array<[string, string[]]> = [
  ["sleep insomnia sleepy cant sleep dormir", ["Valerian", "Chamomile", "Passionflower", "Hops", "Lemon balm", "Z-drugs (sleeping pills)", "Diphenhydramine (Benadryl)", "Benzodiazepines"]],
  ["anxiety anxious calm relax stress nervous ansiedade", ["Chamomile", "Lavender", "Passionflower", "Lemon balm", "Kava", "Ashwagandha", "Benzodiazepines", "Phenibut"]],
  ["pain headache migraine ache dor", ["Willow bark", "Meadowsweet", "Acetaminophen", "Clove", "Turmeric", "Opium poppy", "Oxycodone", "Tramadol"]],
  ["energy focus awake study alert energia", ["Coffee", "Tea", "Yerba mate", "Guarana", "Rhodiola", "Ginseng", "Adderall / prescription amphetamine"]],
  ["depression sad mood depressão", ["St John's Wort", "Psilocybin mushrooms", "Ketamine", "Kanna", "Tianeptine"]],
  ["nausea stomach digestion indigestion bloating", ["Ginger", "Peppermint", "Fennel", "Chamomile", "Licorice root"]],
  ["cold flu cough immune immunity gripe", ["Echinacea", "Elderberry", "Thyme", "Andrographis", "Garlic", "Mullein"]],
  ["psychedelic psychedelics hallucinogen hallucinogens trippy entheogen entheogens plant medicine shaman shamanic", ["Psilocybin mushrooms", "LSD", "DMT", "Ayahuasca", "5-MeO-DMT (Sonoran Desert toad)", "Mescaline (Peyote / San Pedro)", "2C-B", "Bufotenin", "Yopo and cebil", "Iboga", "Salvia"]],
  ["toad frog animal venom", ["5-MeO-DMT (Sonoran Desert toad)", "Bufotenin", "Kambo"]],
  ["opioid opioids opiate opiates overdose od narcan naloxone", ["Fentanyl", "Heroin", "Oxycodone", "Nitazenes", "Methadone", "Opium poppy", "Codeine and lean", "Tramadol", "Buprenorphine", "7-OH (concentrated kratom)", "Tianeptine", "Xylazine"]],
  ["party club festival rave", ["Amphetamine / MDMA (class)", "Ketamine", "GHB", "Tusi (pink cocaine)", "Cocaine", "2C-B", "Alcohol", "Nitrous oxide"]],
  ["gas station smoke shop legal high supplement", ["Tianeptine", "7-OH (concentrated kratom)", "Kratom", "Phenibut", "Hemp-derived THC (delta-8, HHC)", "Fly agaric", "Kanna", "Blue lotus"]],
  ["spiked drink drugged roofied date rape", ["GHB", "Benzodiazepines", "Angel's trumpet and scopolamine", "Ketamine"]],
  ["stimulant stimulants upper uppers", ["Cocaine", "Methamphetamine", "Amphetamine / MDMA (class)", "Coffee", "Khat"]],
  ["depressant sedative sedatives downer downers", ["Alcohol", "Benzodiazepines", "GHB", "Barbiturates", "Xylazine", "Medetomidine"]],
  ["heart blood pressure cardiac", ["Hawthorn", "Foxglove", "Garlic"]],
];

/** Words that sit near each other in everyday speech, for the polarity scales. */
export const SCALE_KIN: string[] = [
  "hot warm heat temperature thermal cold cool chilly freezing burning balmy fever ice fire",
  "light bright dark dim radiant shadow luminous glow night day sun",
  "loud quiet silence noise sound volume hush music murmur clamor",
  "sad happy joy sorrow grief bittersweet melancholy cheerful depressed ecstasy euphoria bliss despair",
  "fear courage brave afraid scared bold anxious anxiety terror panic dread reckless cowardice",
  "love hate affection romance heart attachment intimacy tenderness devotion partner relationship marriage",
  "anger calm rage peace serene fury mad angry patience irritation relax stress tension",
  "money wealth poverty rich poor debt profit economy market price finance greed generous saving spending investment",
  "power control authority freedom liberty dominance submission tyranny anarchy order rule law government politics",
  "work rest effort busy lazy burnout tired energy fatigue sleep awake labor productivity",
  "truth lie honest honesty deception false real illusion trust doubt belief faith skeptic",
  "life death birth alive dying mortality growth decay aging",
  "fast slow speed pace quick hurry rush still motion movement tempo rhythm",
  "strong weak strength soft hard firm rigid flexible stiff gentle",
  "smart ignorance knowledge wisdom learning mind thought intelligence curiosity focus attention distraction",
  "self ego identity other alone together lonely loneliness solitude community belonging individual collective crowd",
  "past future now present time memory history nostalgia moment eternity",
  "good evil right wrong moral ethics virtue justice fair unfair guilt mercy",
  "chaos order entropy balance harmony equilibrium stable unstable",
  "acid base alkaline ph chemistry reaction bond charge",
  "attraction repulsion magnet magnetic electric gravity force charge field push pull",
  "wet dry water moisture humid rain ocean flood drought",
  "heavy weight mass float buoyant dense",
  "big small size large tiny vast space near far distance expand contract",
  "music pitch note chord harmony dissonance consonance bass treble melody major minor frequency vibration",
  "beauty ugly art aesthetic style simple ornate minimal",
  "nature forest climate environment ecology earth sustainable wild garden soil",
  "computer ai artificial intelligence robot machine technology data information signal algorithm automation human",
  "stress nervous system fight flight rest digest breath breathing body",
  "yes no accept reject open closed welcome boundary boundaries consent",
  "war conflict fight cooperation competition rivalry alliance diplomacy enemy friend",
  "wave particle quantum interference phase coherence photon",
  "hunger full eat food appetite taste sweet bitter salty sour flavor",
  "sex desire lust pleasure pain numb touch sensation",
];

export type Findable = { key: string; name: string; latin?: string; group?: string; more?: string };

export const fold = (s: string): string =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Edits between two words (a swapped pair counts once), stopping early once past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2: number[] = [];
  let p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p1[j]! + 1, row[j - 1]! + 1, p1[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2]! + 1);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p1;
    p1 = row;
  }
  return p1[b.length]!;
}

const typosAllowed = (w: string) => (w.length < 4 ? 0 : w.length < 8 ? 1 : 2);
/** plural and simple endings, so "stimulants" meets "stimulant" */
const stem = (w: string) => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/([^s])s$/, "$1") : w);
/** Whole words only: "ice" is not "rice". */
const hasPhrase = (hay: string, q: string) => ` ${hay} `.includes(` ${q} `);

/** 3 the same word, 2 the start of one, 1 a near spelling, 0 none. */
function wordFit(q: string, words: string[]): number {
  let best = 0;
  const qs = stem(q);
  for (const w of words) {
    if (w === q || stem(w) === qs) return 3;
    if (q.length >= 2 && w.startsWith(q)) best = Math.max(best, 2);
    else if (best < 1 && w[0] === q[0]) {
      const t = typosAllowed(q);
      if (t && w.length >= 4 && editDistance(q, w, t) <= t) best = 1;
    }
  }
  return best;
}

const STOP = new Set("a an the of and or to for in on is it my me i what how about with does do can u de da do o e".split(" "));

function nameScore(q: string, name: string): number {
  if (!name) return 0;
  if (name === q) return 100;
  if (name.startsWith(q)) return 92;
  if (hasPhrase(name, q)) return 90;
  const words = name.split(" ");
  const parts = q.split(" ").filter(w => !STOP.has(w));
  if (!parts.length) return 0;
  const fits = parts.map(w => wordFit(w, words));
  if (fits.some(f => !f)) return 0;
  const low = Math.min(...fits);
  return low === 3 ? 86 : low === 2 ? 78 : 56;
}

type Score = (q: string, it: Findable) => number;

const aliasOf = new Map(Object.entries(SUBSTANCE_WORDS).map(([k, v]) => [fold(k), fold(v)]));
const themes = SUBSTANCE_THEMES.map(([w, to]) => ({ words: fold(w).split(" "), to: to.map(fold) }));

const substanceScore: Score = (q, it) => {
  const name = fold(it.name);
  let best = nameScore(q, name);
  const alias = aliasOf.get(name) ?? "";
  if (alias && hasPhrase(alias, q)) best = Math.max(best, 95);
  else if (alias) {
    const words = alias.split(" ");
    const parts = q.split(" ").filter(w => !STOP.has(w));
    const fits = parts.map(w => Math.max(wordFit(w, words), wordFit(w, name.split(" "))));
    if (parts.length && fits.every(f => f >= 2)) best = Math.max(best, Math.min(...fits) === 3 ? 84 : 74);
    else if (parts.length && fits.every(f => f)) best = Math.max(best, 52);
  }
  best = Math.max(best, nameScore(q, fold(it.latin ?? "")) * 0.9);
  if (best >= 70) return best;
  for (const t of themes) {
    const at = t.to.indexOf(name);
    if (at >= 0 && q.split(" ").some(w => !STOP.has(w) && wordFit(w, t.words) >= (w.length > 3 ? 1 : 3))) best = Math.max(best, 66 - at * 0.5);
  }
  best = Math.max(best, nameScore(q, fold(it.group ?? "")) * 0.62);
  if (!best && q.length > 3 && ` ${fold(it.more ?? "")}`.includes(` ${q}`)) best = 25;
  return best;
};

/** Everyday word → scale numbers, nearest first (public/mouseion-words.json, about 26,000 words). */
let near = new Map<string, number[]>();
export function readWordMap(j: { words: string }): void {
  near = new Map(j.words.split(";").map(e => {
    const at = e.indexOf(" ");
    return [e.slice(0, at), e.slice(at + 1).split(",").map(Number)] as const;
  }));
}
/** The scales a word leads to: itself, its plain form, or the closest spelling. */
function wordScales(w: string): number[] {
  const hit = near.get(w) ?? near.get(stem(w));
  if (hit || !near.size || w.length < 4) return hit ?? [];
  let best: number[] = [];
  let far = typosAllowed(w) + 1;
  for (const [k, v] of near) {
    if (k[0] !== w[0]) continue;
    const d = editDistance(w, k, far - 1);
    if (d < far) {
      far = d;
      best = v;
      if (d <= 1) break;
    }
  }
  return best;
}

const kin = SCALE_KIN.map(k => fold(k).split(" "));
const reached = new Map<string, number[]>();
const reach = (w: string): number[] => {
  let r = reached.get(w);
  if (!r) {
    r = wordScales(w);
    if (near.size) reached.set(w, r);
  }
  return r;
};
const scaleScore: Score = (q, it) => {
  const name = fold(it.name);
  let best = nameScore(q, name);
  if (best >= 70) return best;
  best = Math.max(best, nameScore(q, fold(it.more ?? "")) * 0.8);
  const words = name.split(" ");
  for (const w of q.split(" ")) {
    if (STOP.has(w) || w.length < 2) continue;
    const at = reach(w).indexOf(Number(it.key));
    if (at >= 0) best = Math.max(best, 66 - at * 3);
    for (const k of kin) {
      if (!k.some(x => x === w || stem(x) === stem(w))) continue;
      const shared = k.filter(x => x.length > 2 && words.some(y => y === x || stem(y) === stem(x))).length;
      if (shared) best = Math.max(best, 48 + Math.min(12, shared * 4));
    }
  }
  return best;
};

/** Best first. When something matches by name or nickname, far looser matches are left out. */
export function portalSearch<T extends Findable>(kind: string, query: string, items: T[]): T[] {
  const q = fold(query);
  if (!q) return items;
  const score = kind === "scales" ? scaleScore : substanceScore;
  const hits = items.map((it, i) => ({ it, i, s: score(q, it) })).filter(h => h.s > 0);
  const top = Math.max(0, ...hits.map(h => h.s));
  // a scale that carries the word itself still brings its relatives along, below it
  const floor = kind === "scales" ? (top >= 40 ? 44 : 0) : top >= 95 ? 60 : top >= 70 ? 44 : top >= 40 ? 24 : 0;
  return hits.filter(h => h.s >= floor).sort((a, b) => b.s - a.s || a.i - b.i).map(h => h.it);
}
