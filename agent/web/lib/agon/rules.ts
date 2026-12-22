/**
 * Agon's rules, roles and benefits: one data file (public/agon-rules.json) feeds the /agonrules page,
 * the "what you agree to" panel in the enrollment form, and the version stored with every enrollment.
 * Draft for a lawyer's review (Paulo 2026-12-04): keep the wording plain, and keep it true to the code.
 */
import raw from "../../public/agon-rules.json";

type Box = { label: string; who: string; benefits: string[]; agree: string[] };
type Level = { id: string; name: string; status: string; what: string; you: string; agon: string };
type Scale = { id: string; name: string; size: string; example: string; min: string[] };

export const RULES = raw as {
  version: string;
  updated: string;
  status: string;
  tagline: string;
  potential: string;
  role: { is: string[]; isNot: string[] };
  reviewed: { title: string; does: string[]; doesNot: string[] };
  levels: Level[];
  boxes: Record<"client" | "venue" | "promoter" | "investor" | "role", Box>;
  rules: { h: string; p: string }[];
  scale: Scale[];
  today: {
    title: string;
    line: string;
    rules: string[];
    servicesTitle: string;
    servicesLine: string;
    services: { name: string; url: string; fit: string }[];
  };
  hiring: {
    title: string;
    line: string;
    steps: string[];
    presets: { id: string; roles: string; start: string; pay: string; check: string }[];
    quickTitle: string;
    quickLine: string;
    quick: string[];
    note: string;
    sources: { name: string; url: string }[];
  };
  pay: { title: string; status: string; rules: string[] };
  disputes: string[];
};

/** Stored with every enrollment, so we can show which text a person agreed to. */
export const TERMS_VERSION = RULES.version;
