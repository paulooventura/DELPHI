import type { ReactNode } from "react";
import Link from "next/link";
import { RULES } from "../../lib/agon/rules";

/** Text with [blanks] drawn as fill-in spaces. */
export function Blanks({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[") && p.endsWith("]") ? (
          <span key={i} className="agd-blank">
            {p.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** The draft notice every Agon rules, terms and template page carries. */
export function DraftBanner({ children }: { children?: ReactNode }) {
  return (
    <div className="agd-draft" role="note">
      <b>Draft v{RULES.version}.</b> {RULES.status} {children}
    </div>
  );
}

export function DocHead({ kicker, title, meta }: { kicker: string; title: string; meta: string }) {
  return (
    <header className="pm-doc-box pm-doc-head">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/allow-access-gem.jpg" alt="" aria-hidden="true" />
      <div>
        <p className="pm-doc-kicker">{kicker}</p>
        <h1>{title}</h1>
        <p className="pm-doc-meta">{meta}</p>
      </div>
    </header>
  );
}

/** What should be in place at each size of event (public/agon-rules.json -> scale). */
export function Scale({ pickOne }: { pickOne?: boolean }) {
  return (
    <div>
      {pickOne ? <p>Tick the size of your event. Everything listed for it, and for the sizes below it, should be in place before the event.</p> : null}
      {RULES.scale.map((s) => (
        <div className="agd-scale" key={s.id} id={`scale-${s.id}`}>
          <h3>
            {s.name}
            <span>{s.size}</span>
          </h3>
          <p>For example: {s.example}</p>
          <ul>
            {s.min.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The links at the foot of every Agon document page. */
export function DocFoot({ here }: { here?: "rules" | "terms" | "agreements" | "privacy" }) {
  const l = (id: string, href: string, label: string) => (id === here ? <b key={id}>{label}</b> : <Link key={id} href={href}>{label}</Link>);
  return (
    <p className="pm-doc-foot">
      {l("rules", "/agonrules", "How Agon works and the rules")} · {l("agreements", "/agonagreements", "Agreement templates")} ·{" "}
      {l("terms", "/agonterms", "Terms")} · {l("privacy", "/agonprivacy", "Privacy")}
      <br />
      <Link href="/agon">← Back to Agon</Link>
    </p>
  );
}
