import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../doc-pages.css";
import "../../agon-docs.css";
import { AGREEMENTS, AGREEMENTS_VERSION, bySlug, fingerprint, toPlainText } from "../../../lib/agon/agreements";
import Actions from "../Actions";
import { Blanks, DocFoot, DocHead, DraftBanner, Scale } from "../Parts";

export const dynamicParams = false;

export function generateStaticParams() {
  return AGREEMENTS.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = bySlug((await params).slug);
  if (!a) return {};
  return {
    title: `${a.title} · Agon templates`,
    description: a.line,
    alternates: { canonical: `/agonagreements/${a.slug}` },
    robots: { index: false, follow: true },
  };
}

export default async function AgreementPage({ params }: { params: Promise<{ slug: string }> }) {
  const a = bySlug((await params).slug);
  if (!a) notFound();
  const text = toPlainText(a);
  return (
    <main className="pm-doc">
      <DocHead kicker="Agon · Agreement template" title={a.title} meta={`Template v${AGREEMENTS_VERSION}, 22 December 2026. ${a.line}`} />
      <DraftBanner>
        This template is for planning and discussion. A lawyer should read it before you sign, and the law where you are decides what
        it means.
      </DraftBanner>
      <div className="pm-doc-box">
        <Actions text={text} />
        <p>
          <b>Between:</b> {a.who}
        </p>
        <p>
          <b>Use it:</b> {a.use}
        </p>
        <div className="agd-short">
          <p>In short</p>
          <ul>
            {a.short.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>

        <h2>Fill in</h2>
        <ul className="agd-fill">
          {a.fill.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>

        <h2>The agreement</h2>
        <ol className="agd-clauses">
          {a.clauses.map((c) => (
            <li key={c.h}>
              <b>{c.h}.</b> <Blanks text={c.p} />
            </li>
          ))}
        </ol>

        {a.table ? (
          <table className="agd-table">
            <thead>
              <tr>
                {a.table.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: a.table.rows }).map((_, r) => (
                <tr key={r}>
                  {a.table!.columns.map((c) => (
                    <td key={c} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}

        {a.scale ? (
          <>
            <h2>What should be in place, by size of event</h2>
            <Scale pickOne />
          </>
        ) : null}

        <h2>Signed</h2>
        <div className="agd-sign">
          {a.sign.map((s) => (
            <div key={s}>
              {s}: name, signature, date
            </div>
          ))}
        </div>

        <p className="agd-print">
          Agon template v{AGREEMENTS_VERSION} · text fingerprint (SHA-256, first 12): {fingerprint(a)}. Write this on your signed copy so
          you can show which version it was.
        </p>
        <Actions text={text} />
      </div>
      <DocFoot here="agreements" />
      <p className="pm-doc-foot">
        <Link href="/agonagreements">← All templates</Link>
      </p>
    </main>
  );
}
