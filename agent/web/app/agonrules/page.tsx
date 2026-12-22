import type { Metadata } from "next";
import Link from "next/link";
import "../doc-pages.css";
import "../agon-docs.css";
import { RULES } from "../../lib/agon/rules";
import { DocFoot, DocHead, DraftBanner, Scale } from "../agonagreements/Parts";

export const metadata: Metadata = {
  title: "How Agon works, and the rules · Pneuma Mundi",
  description: "What Agon is and is not, what each box gets and agrees to, how involved Agon is, and the rules everyone works by.",
  alternates: { canonical: "/agonrules" },
  robots: { index: false, follow: true },
};

const ORDER = ["client", "venue", "promoter", "investor", "role"] as const;

/** Keep this page true to public/agon-rules.json (it is the only source) and to the code. */
export default function AgonRulesPage() {
  return (
    <main className="pm-doc">
      <DocHead kicker="Agon · Show Thyself" title="How Agon works, and the rules" meta={`Version ${RULES.version}, ${RULES.updated}.`} />
      <DraftBanner>Where a plan is not built yet, it says so.</DraftBanner>
      <div className="pm-doc-box">
        <p>
          <b>{RULES.tagline}</b>
        </p>
        <p>{RULES.potential}</p>

        <h2>What Agon is, and is not</h2>
        <div className="agd-cols">
          <div className="agd-col">
            <h3>Agon is</h3>
            <ul>
              {RULES.role.is.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="agd-col">
            <h3>Agon is not</h3>
            <ul>
              {RULES.role.isNot.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>

        <h2>{RULES.reviewed.title}</h2>
        <div className="agd-cols">
          <div className="agd-col">
            <h3>What we do</h3>
            <ul>
              {RULES.reviewed.does.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="agd-col">
            <h3>What we do not</h3>
            <ul>
              {RULES.reviewed.doesNot.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>

        <h2>How involved Agon is</h2>
        <p>Agon grows in steps. Each step says what you do, and what Agon does.</p>
        {RULES.levels.map((l, i) => (
          <div className="agd-level" key={l.id}>
            <h3>
              {i + 1}. {l.name}
              <span>{l.status}</span>
            </h3>
            <p>{l.what}</p>
            <p>
              <i>You:</i> {l.you}
            </p>
            <p>
              <i>Agon:</i> {l.agon}
            </p>
          </div>
        ))}

        <h2>What each box gets, and agrees to</h2>
        {ORDER.map((id) => {
          const b = RULES.boxes[id];
          return (
            <div key={id} id={`box-${id}`}>
              <h3 style={{ margin: "1.1rem 0 .1rem", fontFamily: "Bodoni Moda, serif", fontWeight: 500 }}>{b.label}</h3>
              <p style={{ margin: ".1rem 0 .4rem" }}>{b.who}</p>
              <div className="agd-cols">
                <div className="agd-col">
                  <h3>You get</h3>
                  <ul>
                    {b.benefits.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="agd-col">
                  <h3>You agree to</h3>
                  <ul>
                    {b.agree.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}

        <h2>The rules everyone works by</h2>
        <ul>
          {RULES.rules.map((r) => (
            <li key={r.h}>
              <b>{r.h}.</b> {r.p}
            </li>
          ))}
        </ul>

        <h2>What should be in place, by size of event</h2>
        <p>
          The bigger the event, the more is asked of everyone. These are minimums to plan around. Local law and the venue may ask for
          more, and a lawyer should read the agreements for any large event.
        </p>
        <Scale />

        <h2>{RULES.today.title}</h2>
        <p>
          <b>{RULES.today.line}</b>
        </p>
        <ul>
          {RULES.today.rules.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h3>{RULES.today.servicesTitle}</h3>
        <p>{RULES.today.servicesLine}</p>
        <ul>
          {RULES.today.services.map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>
              : {s.fit}
            </li>
          ))}
        </ul>

        <h2 id="hiring">{RULES.hiring.title}</h2>
        <p>
          <b>{RULES.hiring.line}</b>
        </p>
        <ol>
          {RULES.hiring.steps.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        {RULES.hiring.presets.map((p) => (
          <div className="agd-level" key={p.id}>
            <h3>
              {p.roles}
              <span>{p.start}</span>
            </h3>
            <p>
              <i>Pay by:</i> {p.pay}.
            </p>
            <p>
              <i>Know:</i> {p.check}
            </p>
          </div>
        ))}
        <h3>{RULES.hiring.quickTitle}</h3>
        <p>{RULES.hiring.quickLine}</p>
        <ul>
          {RULES.hiring.quick.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p>{RULES.hiring.note}</p>
        <p>
          Read more:{" "}
          {RULES.hiring.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 ? " · " : ""}
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>
            </span>
          ))}
        </p>

        <h2>{RULES.pay.title}</h2>
        <p>
          <b>{RULES.pay.status}</b>
        </p>
        <ul>
          {RULES.pay.rules.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <h2>If we disagree</h2>
        <ol>
          {RULES.disputes.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>

        <h2>Read more</h2>
        <ul>
          <li>
            <Link href="/agonagreements">Agreement templates</Link>: the plain agreements for owners, clients, producers, venues,
            backers, stewards and crew.
          </li>
          <li>
            <Link href="/agonterms">Terms</Link>: what you agree to when you enroll.
          </li>
          <li>
            <Link href="/agonprivacy">Privacy</Link>: what we ask for, and who can see it.
          </li>
        </ul>
      </div>
      <DocFoot here="rules" />
    </main>
  );
}
