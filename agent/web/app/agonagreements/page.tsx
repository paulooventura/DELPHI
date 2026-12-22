import type { Metadata } from "next";
import Link from "next/link";
import "../doc-pages.css";
import "../agon-docs.css";
import { AGREEMENTS, AGREEMENTS_VERSION } from "../../lib/agon/agreements";
import { DocFoot, DocHead, DraftBanner } from "./Parts";

export const metadata: Metadata = {
  title: "Agon agreement templates · Pneuma Mundi",
  description: "Plain, thorough templates for the people who make events happen: owners, clients, producers, venues, backers, stewards and crew.",
  alternates: { canonical: "/agonagreements" },
  robots: { index: false, follow: true },
};

export default function AgreementsPage() {
  return (
    <main className="pm-doc">
      <DocHead
        kicker="Agon · Show Thyself"
        title="Agreement templates"
        meta={`Version ${AGREEMENTS_VERSION}, 22 December 2026. Simple words, real depth: for a bar night, a conference or a festival.`}
      />
      <DraftBanner>
        Use them to plan and to talk. Have a lawyer read any agreement before you rely on it, especially for larger events.
      </DraftBanner>
      <div className="pm-doc-box">
        <p>
          Each template is a few plain pages with blanks to fill in. They follow <Link href="/agonrules">Agon&apos;s rules</Link>: safety
          first, honesty, and if you worked, you get paid. Agon introduces people and offers these templates. It is not a party to
          the agreements you make, so keep a signed copy of whatever you sign.
        </p>
        <h2>The agreements</h2>
        <div className="agd-grid">
          {AGREEMENTS.map((a) => (
            <Link key={a.slug} href={`/agonagreements/${a.slug}`} className="agd-card">
              <h3>{a.title}</h3>
              <p>{a.line}</p>
            </Link>
          ))}
        </div>
        <h2>Which one do I need?</h2>
        <ul>
          <li><b>You are hiring a company to staff or produce an event:</b> Event Services Agreement. Add the Mutual Confidentiality Agreement if plans are private.</li>
          <li><b>You hold the budget:</b> Event Owner Agreement.</li>
          <li><b>You are booking a crew member:</b> Crew Call Agreement, and name a steward with the Steward&apos;s Charter. Not sure how to hire them? Start with the <Link href="/agonrules#hiring">default hiring setup</Link>.</li>
          <li><b>You are using a room or a site:</b> Venue Use Agreement.</li>
          <li><b>You want to back an event:</b> Backer Introduction Letter.</li>
          <li><b>On the day:</b> Call Sheet and Check-in Log, and an Incident Report if something happens.</li>
          <li><b>A festival, a multi-venue event or larger:</b> Endeavor Charter, read by counsel, before anything is booked.</li>
        </ul>
      </div>
      <DocFoot here="agreements" />
    </main>
  );
}
