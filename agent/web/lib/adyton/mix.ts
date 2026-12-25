/**
 * What happens when two things meet in one body. Built from what each one does (slows breathing, pushes the heart,
 * floods serotonin …) plus the pairs known by name. Never says "safe": only what is known, and what isn't. No doses.
 * Checked against: FDA boxed warnings (opioids with benzodiazepines), NIDA, the CDC, TripSit's combination chart, NCCIH
 * and AAFP reviews of herbs with medicines, Cureus 2022 and J Clin Med 2024 on cocaethylene.
 */
export type MixLevel = "deadly" | "danger" | "care" | "quiet" | "unknown";
export type MixAnswer = { level: MixLevel; title: string; reasons: string[]; watch: string };

type Tag =
  | "opioid" | "downer" | "alcohol" | "benzo" | "ghb" | "calm" | "stim" | "hardstim" | "cocaine" | "mdma" | "caffeine" | "dissoc" | "nitrous" | "trip" | "maoi" | "serotonin" | "sjw" | "ssri" | "cannabis" | "delirium"
  | "nitrite" | "ed" | "thinblood" | "warfarin" | "aspirin" | "liver" | "acetaminophen" | "heartglyc" | "digoxin" | "licorice" | "cardiac" | "seizure" | "tramadol" | "dxm" | "poison" | "nicotine" | "iboga" | "lithium" | "bpdown" | "sugar" | "antihist" | "enzymes" | "food" | "quinine" | "hormone" | "yew" | "nightshade" | "coca" | "salvia" | "pill" | "barb" | "meo" | "kambo" | "sniff" | "vet";

const TAGS: Array<[RegExp, Tag[]]> = [
  [/opium|heroin|oxycodone/i, ["opioid"]], [/fentanyl|nitazene/i, ["opioid", "serotonin"]], [/methadone/i, ["opioid", "cardiac", "serotonin"]],
  [/kratom/i, ["opioid", "liver", "seizure"]], [/^alcohol/i, ["alcohol", "downer", "liver"]], [/benzodiazepine/i, ["benzo", "downer"]], [/^GHB/i, ["ghb", "downer"]],
  [/coffee|^tea$|mate|guarana/i, ["caffeine", "stim"]], [/cacao/i, ["food"]], [/^cocaine/i, ["cocaine", "hardstim", "stim", "cardiac", "seizure"]], [/coca leaf/i, ["coca", "stim"]],
  [/MDMA/i, ["mdma", "hardstim", "stim", "serotonin"]], [/adderall|methamphetamine/i, ["hardstim", "stim"]], [/cathinone/i, ["hardstim", "stim", "serotonin"]], [/khat|ephedra/i, ["hardstim", "stim"]], [/betel/i, ["stim"]],
  [/nicotine|tobacco/i, ["nicotine", "stim"]], [/psilocybin|LSD|DMT|morning glory/i, ["trip"]], [/2C-B/i, ["trip", "stim"]], [/mescaline|peyote/i, ["trip", "stim"]], [/ayahuasca/i, ["trip", "maoi"]],
  [/iboga/i, ["iboga", "trip", "cardiac"]], [/ketamine|^PCP/i, ["dissoc"]], [/DXM/i, ["dissoc", "dxm", "serotonin"]], [/nitrous/i, ["nitrous", "dissoc"]], [/salvia/i, ["salvia"]],
  [/datura|belladonna|henbane|mandrake/i, ["delirium", "nightshade"]], [/fly agaric/i, ["delirium", "downer"]], [/cannabis/i, ["cannabis"]], [/synthetic cannab/i, ["cannabis", "seizure", "cardiac"]], [/^CBD/i, ["enzymes", "liver", "calm"]],
  [/nitrite|poppers/i, ["nitrite", "bpdown"]], [/kava/i, ["calm", "liver"]], [/valerian|passionflower|hops|chamomile|lavender|lemon balm/i, ["calm"]], [/ashwagandha/i, ["calm", "liver"]],
  [/acetaminophen/i, ["acetaminophen", "liver"]], [/willow|meadowsweet/i, ["aspirin", "thinblood"]], [/ginkgo|garlic|ginger|turmeric|clove/i, ["thinblood"]], [/ginseng/i, ["stim", "thinblood"]], [/rhodiola/i, ["stim"]],
  [/foxglove/i, ["heartglyc", "poison"]], [/hawthorn/i, ["bpdown", "cardiac"]], [/cinchona/i, ["quinine", "cardiac"]], [/licorice/i, ["licorice"]], [/st john/i, ["sjw", "serotonin", "enzymes"]], [/comfrey/i, ["liver"]],
  [/hemlock/i, ["poison"]], [/pacific yew/i, ["yew", "poison"]], [/periwinkle/i, ["poison"]], [/^wormwood/i, ["seizure"]], [/nutmeg/i, ["delirium"]], [/^sugar/i, ["sugar"]], [/black cohosh/i, ["liver", "hormone"]], [/chaste tree/i, ["hormone"]],
  // the newer pages (public/adyton-more.js)
  [/5-MeO/i, ["meo"]], [/7-OH|buprenorphine|codeine|tianeptine/i, ["opioid"]], [/angel's trumpet|scopolamine/i, ["delirium", "nightshade"]], [/barbiturate|methaqualone/i, ["barb", "downer"]], [/blue lotus/i, ["calm"]],
  [/bufotenin|yopo|woodrose/i, ["trip"]], [/diphenhydramine \(/i, ["antihist", "downer", "delirium", "nightshade", "cardiac"]], [/^DOx|NBOMe/i, ["trip", "hardstim", "stim", "serotonin"]], [/gabapentin|phenibut/i, ["downer"]],
  [/hemp-derived/i, ["cannabis"]], [/kambo/i, ["kambo"]], [/kanna/i, ["serotonin"]], [/mad honey/i, ["cardiac", "bpdown"]], [/^MDA/i, ["mdma", "hardstim", "stim", "serotonin"]], [/medetomidine|xylazine/i, ["downer", "vet", "bpdown"]],
  [/solvents/i, ["downer", "sniff", "cardiac"]], [/syrian rue/i, ["maoi"]], [/tusi/i, ["dissoc", "mdma", "hardstim", "stim", "serotonin"]], [/Z-drugs/i, ["benzo", "downer"]],
  // medicines people often take
  [/antidepressants \(SSRI/i, ["ssri", "serotonin"]], [/older antidepressants/i, ["maoi"]], [/blood thinners/i, ["warfarin", "thinblood"]], [/tramadol/i, ["opioid", "tramadol", "serotonin", "seizure"]], [/lithium/i, ["lithium"]],
  [/viagra/i, ["ed", "bpdown"]], [/digoxin/i, ["digoxin", "heartglyc"]], [/birth control/i, ["hormone", "pill"]],
];

/** Looked at, and nothing in the rules applies to them. */
const PLAIN_HERBS = /^(aloe|calendula|echinacea|elderberry|andrographis|peppermint|fennel|milk thistle|dandelion|burdock|mullein|thyme|capsaicin|holy basil|sweet wormwood)/i;
export const considered = (name: string): boolean => tagsOf(name).size > 0 || PLAIN_HERBS.test(name);

export const MEDICINES = ["Antidepressants (SSRI, SNRI)", "Older antidepressants (MAOI)", "Blood thinners (warfarin)", "Lithium", "Viagra, Cialis", "Digoxin", "Birth control pills"] as const;

export const tagsOf = (name: string): Set<Tag> => {
  const out = new Set<Tag>();
  for (const [re, tags] of TAGS) if (re.test(name)) tags.forEach(t => out.add(t));
  if (/synthetic cannab/i.test(name)) out.delete("trip");
  if (/amphetamine \/ MDMA/i.test(name)) out.add("mdma");
  return out;
};

const BREATH = "Won't wake up, slow or gapped breathing, blue or grey lips, a snoring gasp. Call 911, give naloxone if an opioid could be involved, lay them on their side and stay.";
const HEAT = "Very hot skin, shaking or stiff muscles, a racing heart, confusion, or a fit. Call 911 and cool them down while you wait.";
const HEART = "Chest pain, a pounding or uneven heartbeat, a crushing headache, trouble breathing, or passing out. Call 911.";
const MIND = "Panic, confusion or not knowing where they are. Move somewhere quiet, stay with them, and call 911 if they can't be calmed, overheat or have a fit.";
const BLEED = "Bruises that spread, a nosebleed that won't stop, black or bloody stool, or a bad headache after a knock. Get medical help the same day, or 911 if it is heavy.";
const LIVER = "Yellow eyes or skin, dark urine, pain under the right ribs, or deep tiredness. See a doctor right away; for a possible overdose call Poison Control, 1-800-222-1222.";
const PLAIN = "Anything that feels wrong. Poison Control answers day and night: 1-800-222-1222.";

type Rule = [Tag, Tag, MixLevel, string, string];
/** Worst first: the first match names the answer, the rest add their reasons. */
const RULES: Rule[] = [
  ["cardiac", "hardstim", "danger", "One pushes the heart hard while the other unsettles its rhythm.", HEART],
  ["cardiac", "cocaine", "danger", "One pushes the heart hard while the other unsettles its rhythm.", HEART],
  ["cardiac", "stim", "care", "Anything that speeds the heart adds to something that unsettles its rhythm.", HEART],
  ["cardiac", "bpdown", "care", "Two different hands on the heart and the blood pressure.", HEART],
  ["bpdown", "bpdown", "care", "Blood pressure can drop far enough to faint.", HEART],
  ["bpdown", "alcohol", "care", "Both lower blood pressure: dizziness and falls.", HEART],
  ["nitrite", "downer", "care", "Blood pressure drops while you are already unsteady.", HEART],
  ["nitrite", "opioid", "care", "Blood pressure drops while breathing is already slow.", BREATH],
  ["downer", "trip", "care", "Judgment and balance go twice over, and vomiting while drowsy is the real danger.", MIND],
  ["opioid", "trip", "care", "Nausea and vomiting while drowsy, with breathing already slow.", BREATH],
  ["opioid", "delirium", "danger", "Confusion with slowed breathing, and no clear memory of what was taken.", BREATH],
  ["opioid", "nightshade", "danger", "Both slow the gut and the breath, and confusion hides how far it has gone.", BREATH],
  ["seizure", "seizure", "danger", "Each makes a fit more likely; together more so.", HEAT],
  ["seizure", "dissoc", "danger", "A fit is more likely, and no sense of the body to warn you.", MIND],
  ["seizure", "downer", "care", "Sedation, and a fit is more likely.", BREATH],
  ["liver", "acetaminophen", "care", "Both pass through the liver, and acetaminophen is the one that scars it quietly.", LIVER],
  ["liver", "enzymes", "care", "Both lean on the liver's clearing work.", LIVER],
  ["alcohol", "thinblood", "care", "Both make bleeding a little easier, and drink makes a fall more likely.", BLEED],
  ["lithium", "hardstim", "danger", "Stimulants and lithium together strain the heart, and sweating raises the lithium level.", HEART],
  ["lithium", "alcohol", "care", "Losing water changes how much lithium is in the blood.", PLAIN],
  ["maoi", "meo", "deadly", "The enzyme that clears 5-MeO-DMT is switched off, so it hits far harder and serotonin runs wild. People have died from this pair.", HEAT],
  ["vet", "opioid", "deadly", "This animal sedative is often hidden in street opioids. It slows the heart and breathing, and naloxone does not undo its part. Give naloxone anyway, and help them breathe until 911 arrives.", BREATH],
  ["barb", "alcohol", "deadly", "One of the oldest deadly pairs in medicine: each multiplies the other until breathing stops.", BREATH],
  ["barb", "downer", "deadly", "Two heavy sedatives multiply each other until breathing stops.", BREATH],
  ["sniff", "hardstim", "deadly", "Solvents make the heart unsteady, and a rush of adrenaline can stop it on the spot.", HEART],
  ["sniff", "cocaine", "deadly", "Solvents make the heart unsteady, and a rush of adrenaline can stop it on the spot.", HEART],
  ["sniff", "stim", "danger", "Solvents make the heart unsteady, and anything that speeds it adds to the danger.", HEART],
  ["maoi", "trip", "danger", "Much stronger and much longer than either alone, and hard to foresee.", MIND],
  ["meo", "trip", "danger", "Each makes the other stronger, and 5-MeO-DMT is already overwhelming.", MIND],
  ["meo", "mdma", "danger", "Both push serotonin, body heat and blood pressure.", HEAT],
  ["meo", "hardstim", "danger", "Blood pressure and heart rate climb from both sides.", HEART],
  ["meo", "alcohol", "danger", "Vomiting while unaware of your body can choke you.", BREATH],
  ["meo", "downer", "danger", "Vomiting while unaware of your body can choke you.", BREATH],
  ["meo", "opioid", "danger", "Vomiting while unaware of your body, with breathing already slow.", BREATH],
  ["meo", "dissoc", "danger", "No sense of the body to warn you, and vomiting while out.", BREATH],
  ["meo", "cannabis", "care", "Cannabis can tip it into panic.", MIND],
  ["meo", "ssri", "danger", "Both act on serotonin. Never stop an antidepressant to make room for this.", HEAT],
  ["meo", "lithium", "danger", "People taking lithium have had fits with psychedelics.", HEAT],
  ["kambo", "meo", "danger", "Some ceremonies pair them. Each strains the heart alone, and deaths have followed frog and toad ceremonies.", HEART],
  ["kambo", "alcohol", "danger", "Both drain water and salts, and that can stop a heart or bring on fits.", HEART],
  ["kambo", "stim", "danger", "Blood pressure is thrown about while the heart is pushed.", HEART],
  ["kambo", "maoi", "danger", "Hard purging with a drug that already changes blood pressure.", HEART],
  ["kambo", "downer", "danger", "Violent vomiting while sedated can choke you.", BREATH],
  ["kambo", "opioid", "danger", "Violent vomiting while sedated can choke you.", BREATH],
  ["kambo", "bpdown", "danger", "Blood pressure can fall far enough to faint or worse.", HEART],
  ["kambo", "cardiac", "danger", "Both can disturb the heart.", HEART],
  ["kambo", "ssri", "danger", "Drinking a lot of water around it can wash out the body's salt, and these medicines make that more likely.", HEAT],
  ["kambo", "lithium", "danger", "Losing water and salt makes lithium climb to a poisonous level.", HEAT],
  ["opioid", "benzo", "deadly", "Both quiet the part of the brain that keeps you breathing. Together they can stop it in your sleep. US regulators put their strongest warning on this pair.", BREATH],
  ["opioid", "alcohol", "deadly", "Alcohol deepens an opioid's pull on breathing. Many overdose deaths are this pair, not one drug alone.", BREATH],
  ["opioid", "ghb", "deadly", "Two breathing-stoppers at once, and sleep can come without warning.", BREATH],
  ["opioid", "opioid", "deadly", "Opioids add up. A little of each can be too much together, and street supplies often hide fentanyl.", BREATH],
  ["opioid", "downer", "deadly", "Both slow breathing, and the effects multiply instead of adding.", BREATH],
  ["ghb", "alcohol", "deadly", "The body clears both by the same slow road. This pair is known for sudden unconsciousness, vomiting while asleep, and stopped breathing.", BREATH],
  ["ghb", "benzo", "deadly", "Both press the same brake in the brain, hard. Breathing can stop.", BREATH],
  ["alcohol", "benzo", "deadly", "Each multiplies the other: blackout, choking on vomit, stopped breathing.", BREATH],
  ["ghb", "dissoc", "deadly", "Vomiting while unconscious, with no reflex to clear the airway.", BREATH],
  ["opioid", "dissoc", "deadly", "Breathing slows and vomiting while numb can choke you.", BREATH],
  ["alcohol", "dissoc", "danger", "Sudden collapse, heavy vomiting while numb, and slowed breathing.", BREATH],
  ["benzo", "dissoc", "danger", "Deep sedation with slowed breathing, and vomiting you may not wake for.", BREATH],
  ["nitrite", "ed", "deadly", "Both open the blood vessels. Blood pressure can crash within minutes, enough to stop the heart.", HEART],
  ["maoi", "mdma", "deadly", "One floods the brain with serotonin while the other blocks its clean-up. People have died of overheating from this pair.", HEAT],
  ["maoi", "dxm", "deadly", "Serotonin builds with no way out: fever, stiffness, fits.", HEAT],
  ["maoi", "hardstim", "deadly", "The clean-up of adrenaline-like chemicals is blocked, so blood pressure can spike high enough to burst a vessel in the brain.", HEART],
  ["maoi", "cocaine", "deadly", "Blood pressure can spike suddenly and dangerously.", HEART],
  ["maoi", "tramadol", "deadly", "Serotonin syndrome and fits.", HEAT],
  ["maoi", "ssri", "deadly", "The classic cause of serotonin syndrome. Doctors leave weeks between these two, and stopping an antidepressant suddenly has its own risks: ask whoever prescribed it.", HEAT],
  ["maoi", "sjw", "danger", "Both raise serotonin; together it can run too high.", HEAT],
  ["maoi", "opioid", "danger", "Some opioids also raise serotonin, and breathing can slow more than expected.", BREATH],
  ["maoi", "maoi", "danger", "Two blockers of the same enzyme: blood pressure and serotonin can both run away.", HEAT],
  ["maoi", "coca", "danger", "Blood pressure can jump when the enzyme that clears stimulants is blocked.", HEART],
  ["maoi", "food", "care", "People on these antidepressants are told to go easy on chocolate and aged foods, which can raise blood pressure.", HEART],
  ["maoi", "stim", "care", "Even milder stimulants hit harder when the enzyme that clears them is blocked.", HEART],
  ["heartglyc", "digoxin", "deadly", "Foxglove is what digoxin was made from: the same heart poison twice, with almost no room between medicine and death.", HEART],
  ["heartglyc", "licorice", "danger", "Real licorice drains potassium, and low potassium makes foxglove's heart poison far stronger.", HEART],
  ["heartglyc", "cardiac", "danger", "Two things steering the heartbeat at once.", HEART],
  ["iboga", "opioid", "deadly", "Iboga can stop the heart by itself, and it changes how strongly opioids hit. People have died this way while trying to quit alone; clinics watch the heart the whole time.", HEART],
  ["iboga", "cardiac", "deadly", "Both can disturb the heart's rhythm, sometimes fatally.", HEART],
  ["iboga", "stim", "deadly", "A strained heart plus a disturbed rhythm.", HEART],
  ["cocaine", "alcohol", "danger", "The liver joins them into a third drug, cocaethylene, which lasts longer and is harder on the heart than cocaine alone. Alcohol also hides how far gone you are.", HEART],
  ["cocaine", "opioid", "deadly", "The rush hides how slowly you are breathing, then wears off first and leaves the opioid alone. Cocaine is also often cut with fentanyl.", BREATH],
  ["hardstim", "opioid", "deadly", "The upper hides the opioid's effect on breathing, then wears off first.", BREATH],
  ["cocaine", "hardstim", "danger", "Two hard pushes on one heart: spasm, uneven rhythm, stroke.", HEART],
  ["hardstim", "hardstim", "danger", "Heart rate, blood pressure and body heat all climb together.", HEART],
  ["mdma", "dxm", "deadly", "Both raise serotonin sharply. This pair is known for overheating and fits.", HEAT],
  ["mdma", "tramadol", "deadly", "Serotonin syndrome, and tramadol makes fits more likely.", HEAT],
  ["hardstim", "tramadol", "danger", "Both make fits more likely.", HEAT],
  ["mdma", "ssri", "danger", "Risk of too much serotonin, and the antidepressant blunts the effect, which tempts people to take more.", HEAT],
  ["mdma", "alcohol", "danger", "Alcohol dries you out and hides the warning signs while body heat climbs.", HEAT],
  ["hardstim", "alcohol", "danger", "You feel sober when you aren't, so drinking runs past the body's limit, and the heart works harder.", HEART],
  ["mdma", "sjw", "danger", "Both raise serotonin.", HEAT],
  ["ssri", "dxm", "danger", "Both raise serotonin; it can tip into serotonin syndrome.", HEAT],
  ["ssri", "tramadol", "danger", "Serotonin syndrome and fits. If both were prescribed, ask the prescriber; don't stop on your own.", HEAT],
  ["ssri", "sjw", "danger", "St John's wort works like a second antidepressant on top: too much serotonin.", HEAT],
  ["serotonin", "serotonin", "danger", "Both raise serotonin, and too much of it is an emergency.", HEAT],
  ["lithium", "trip", "danger", "People taking lithium have had fits and heart trouble with classic psychedelics. This is one of the firmest warnings there is.", HEAT],
  ["lithium", "mdma", "danger", "Fits, overheating, and lithium building up as you sweat.", HEAT],
  ["lithium", "caffeine", "care", "Caffeine flushes lithium out; changing how much you drink changes your level.", PLAIN],
  ["tramadol", "trip", "danger", "Tramadol makes fits more likely, and so can some psychedelics.", HEAT],
  ["nightshade", "nightshade", "deadly", "Both block the same messenger in the body, so they add up: a racing heart, overheating, and a waking nightmare that can last days.", HEAT],
  ["delirium", "delirium", "danger", "Confusion on confusion, long and hard to climb out of.", MIND],
  ["nightshade", "hardstim", "deadly", "Both drive up heart rate and body heat, and this kind of poison stops you sweating it off.", HEAT],
  ["delirium", "alcohol", "danger", "Confusion on confusion, with vomiting and slowed breathing.", BREATH],
  ["delirium", "downer", "danger", "Deep confusion plus sedation.", BREATH],
  ["delirium", "trip", "danger", "Real delirium, where you can't tell what is happening. Accidents are the usual harm.", MIND],
  ["delirium", "cannabis", "danger", "Heart racing and confusion both deepen.", MIND],
  ["acetaminophen", "alcohol", "danger", "Both are broken down by the liver, and regular drinking leaves it with less defence. This is a leading road to liver failure, and it is quiet for the first day.", LIVER],
  ["nitrous", "alcohol", "danger", "Fainting, falls, and vomiting while out.", BREATH],
  ["nitrous", "opioid", "danger", "Breathing slows while oxygen is already low.", BREATH],
  ["dissoc", "hardstim", "danger", "Blood pressure climbs from both sides, and confusion rises with it.", HEART],
  ["dissoc", "dissoc", "danger", "Numbness stacks: no balance, no pain to warn you, vomiting while out.", BREATH],
  ["warfarin", "aspirin", "danger", "Two different brakes on clotting at once.", BLEED],
  ["warfarin", "sjw", "danger", "St John's wort speeds up the clearing of warfarin, so clots can form.", "A swollen painful leg, sudden breathlessness, or a drooping face. Call 911."],
  ["warfarin", "thinblood", "danger", "Bleeding becomes more likely. With ginkgo this has been shown in patients.", BLEED],
  ["warfarin", "alcohol", "danger", "Heavy drinking swings warfarin's strength up and down.", BLEED],
  ["warfarin", "enzymes", "danger", "It changes how fast warfarin is cleared, so the level drifts.", BLEED],
  ["aspirin", "thinblood", "care", "Both make bleeding a little easier. Matters most before surgery or a birth.", BLEED],
  ["thinblood", "thinblood", "care", "In food, fine. As concentrated supplements they may make bleeding a little easier, mostly a concern before surgery.", BLEED],
  ["digoxin", "sjw", "danger", "St John's wort lowers digoxin, so the heart loses its protection.", HEART],
  ["digoxin", "bpdown", "care", "Hawthorn may add to digoxin's effect on the heart.", HEART],
  ["digoxin", "quinine", "danger", "Cinchona's quinine family raises digoxin toward the poisonous range.", HEART],
  ["nitrite", "bpdown", "danger", "Both lower blood pressure: fainting, or worse.", HEART],
  ["nitrite", "hardstim", "danger", "Pressure thrown up and down at the same time strains the heart.", HEART],
  ["nitrite", "cocaine", "danger", "Pressure thrown up and down at the same time strains the heart.", HEART],
  ["seizure", "hardstim", "danger", "Both make fits more likely.", HEAT],
  ["seizure", "alcohol", "danger", "Fits, and heavier sedation than either alone.", BREATH],
  ["alcohol", "nicotine", "care", "Each makes you want the other, and together they raise the risk of mouth and throat cancer far more than either alone.", PLAIN],
  ["alcohol", "caffeine", "care", "Caffeine hides how drunk you are without making you any less drunk, so people drink further.", BREATH],
  ["alcohol", "cannabis", "care", "Each strengthens the other: spinning, vomiting, blacking out. Never drive on this.", MIND],
  ["alcohol", "coca", "care", "Drink with coca makes a little of the same third drug that cocaine and alcohol make, which is hard on the heart.", HEART],
  ["acetaminophen", "opioid", "care", "Many opioid pills already have acetaminophen inside, so people double it without knowing, and the liver pays.", LIVER],
  ["acetaminophen", "warfarin", "care", "Taken day after day it can make warfarin stronger.", BLEED],
  ["ssri", "warfarin", "danger", "These antidepressants make bleeding a little easier, and warfarin more so. If both were prescribed, ask; don't stop on your own.", BLEED],
  ["ssri", "thinblood", "care", "Both can make bleeding a little easier.", BLEED],
  ["sjw", "opioid", "care", "St John's wort clears some opioids faster, which can bring on withdrawal, and the level climbs back when it is stopped.", BREATH],
  ["ed", "alcohol", "care", "Both lower blood pressure: dizziness and fainting.", HEART],
  ["salvia", "trip", "care", "Salvia can cut off all sense of where you are. On top of a psychedelic it is hard to come back from calmly.", MIND],
  ["salvia", "cannabis", "care", "Disorienting together. Someone sober should be there.", MIND],
  ["salvia", "alcohol", "care", "Falls and accidents: you can lose the room entirely while unsteady.", MIND],
  ["salvia", "dissoc", "danger", "No sense of the body or the room to warn you.", MIND],
  ["alcohol", "liver", "danger", "Both are hard on the liver.", LIVER],
  ["alcohol", "calm", "care", "More drowsy than you'd expect. Don't drive.", BREATH],
  ["alcohol", "downer", "danger", "Two things that slow you down, multiplied.", BREATH],
  ["alcohol", "ssri", "care", "Heavier drunkenness and lower mood the next day.", MIND],
  ["alcohol", "trip", "care", "Nausea and confusion, and judgment gone twice over.", MIND],
  ["benzo", "calm", "danger", "Calming herbs like kava and valerian deepen the sedation.", BREATH],
  ["opioid", "calm", "danger", "Even gentle sedatives add to slowed breathing.", BREATH],
  ["ghb", "calm", "danger", "Anything calming adds to sudden sleep.", BREATH],
  ["downer", "downer", "danger", "Two sedatives multiply each other.", BREATH],
  ["downer", "calm", "care", "Drowsiness adds up. Don't drive.", BREATH],
  ["downer", "hardstim", "danger", "Each hides the other. When the upper fades, the full weight of the downer lands.", BREATH],
  ["opioid", "cannabis", "care", "More sedation than expected. Watch their breathing.", BREATH],
  ["benzo", "cannabis", "care", "Heavier sedation and clumsiness. Don't drive.", BREATH],
  ["trip", "cannabis", "care", "Cannabis can turn a psychedelic suddenly stronger and stranger. A common start of panic.", MIND],
  ["cannabis", "hardstim", "care", "The heart races from both, and anxiety with it.", HEART],
  ["cannabis", "cocaine", "care", "The heart races from both.", HEART],
  ["trip", "trip", "care", "They build on each other in ways no one can predict, and the mind is what carries the risk.", MIND],
  ["trip", "hardstim", "danger", "Heart strain with an overwhelmed mind. Panic and overheating are more likely.", HEAT],
  ["trip", "cocaine", "danger", "Heart strain with an overwhelmed mind.", HEART],
  ["trip", "dissoc", "danger", "Very disorienting, with no sense of the body to warn you.", MIND],
  ["trip", "ssri", "care", "Antidepressants usually blunt these. Never stop one to feel more: stopping suddenly is its own danger.", MIND],
  ["sjw", "pill", "danger", "St John's wort makes the pill clear out faster, and it can fail.", "Bleeding between periods is a sign it isn't working. Use another method and ask a pharmacist."],
  ["nicotine", "pill", "danger", "Smoking on the combined pill raises the risk of clots and stroke, most of all past 35.", "A swollen painful leg, chest pain, sudden breathlessness, or a drooping face. Call 911."],
  ["hormone", "pill", "care", "Herbs that act on hormones may work against it. Little is known.", PLAIN],
  ["licorice", "bpdown", "care", "Real licorice raises blood pressure and pulls the other way.", HEART],
  ["licorice", "stim", "care", "Both push blood pressure up.", HEART],
  ["caffeine", "hardstim", "danger", "One more push on a heart already pushed hard.", HEART],
  ["caffeine", "cocaine", "danger", "One more push on a heart already pushed hard.", HEART],
  ["nicotine", "hardstim", "care", "More strain on the heart and vessels.", HEART],
  ["caffeine", "caffeine", "care", "It adds up: jitters, a racing heart, no sleep.", HEART],
  ["stim", "stim", "care", "Two stimulants add up: jitters, a racing heart, no sleep.", HEART],
  ["liver", "liver", "care", "Both ask a lot of the liver.", LIVER],
  ["cardiac", "cardiac", "danger", "Both can disturb the heart's rhythm.", HEART],
  ["enzymes", "opioid", "danger", "It changes how fast the liver clears other drugs, so the level can drift up or down.", BREATH],
  ["enzymes", "benzo", "care", "It changes how fast the liver clears the other.", BREATH],
  ["calm", "calm", "care", "Gentle, but drowsiness adds up. Don't drive.", PLAIN],
];

const TITLE: Record<MixLevel, string> = { deadly: "This pair can kill", danger: "Dangerous together", care: "Take care", unknown: "Not known here", quiet: "No well-known clash" };
const RANK: Record<MixLevel, number> = { deadly: 3, danger: 2, care: 1, unknown: 0, quiet: 0 };

export function mix(a: string, b: string): MixAnswer {
  const A = tagsOf(a);
  const B = tagsOf(b);
  if (a === b) return { level: "care", title: "The same thing twice", reasons: ["More of it is simply more of it: a stronger effect, and closer to too much."], watch: PLAIN };
  if (A.has("poison") || B.has("poison")) {
    const p = A.has("poison") ? a : b;
    if (!(A.has("heartglyc") && B.has("heartglyc"))) return { level: "deadly", title: `${p} is a poison on its own`, reasons: [`${p} can kill without any help. Nothing you add makes it safer, and nothing here is a cure for it.`], watch: `Don't wait for signs. Call Poison Control, 1-800-222-1222, or 911.` };
  }
  const blank = [a, b].filter(n => !considered(n));
  if (blank.length) return { level: "unknown", title: TITLE.unknown, reasons: [`This checker has no facts on ${blank.join(" or ")} yet. Not knowing is a reason to hold back, not a green light.`], watch: PLAIN };
  const hit = RULES.filter(([x, y]) => (A.has(x) && B.has(y)) || (A.has(y) && B.has(x))).sort((p, q) => RANK[q[2]] - RANK[p[2]]);
  if (!hit.length)
    return { level: "quiet", title: TITLE.quiet, reasons: ["Nothing serious is widely reported for this pair. That is not the same as safe: many pairs were never studied, and street supplies are often not what they claim."], watch: PLAIN };
  const top = hit[0]!;
  const reasons = [...new Set(hit.filter(r => RANK[r[2]] >= Math.max(1, RANK[top[2]] - 1)).map(r => r[3]))].slice(0, 2);
  return { level: top[2], title: TITLE[top[2]], reasons, watch: top[4] };
}
