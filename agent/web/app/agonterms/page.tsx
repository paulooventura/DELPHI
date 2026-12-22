import type { Metadata } from "next";
import Link from "next/link";
import "../doc-pages.css";
import "../agon-docs.css";
import { RULES } from "../../lib/agon/rules";
import { DocFoot, DocHead, DraftBanner } from "../agonagreements/Parts";

export const metadata: Metadata = {
  title: "Agon terms · Pneuma Mundi",
  description: "What you agree to when you enroll in Agon, and what Agon does and does not do.",
  alternates: { canonical: "/agonterms" },
  robots: { index: false, follow: true },
};

/** Keep this page true to the code and to public/agon-rules.json. A lawyer reviews it before money moves. */
export default function AgonTermsPage() {
  return (
    <main className="pm-doc">
      <DocHead kicker="Agon · Show Thyself" title="Agon terms" meta={`Version ${RULES.version}, ${RULES.updated}. Applies when you enroll at delphi.pauloventura.org/agon.`} />
      <DraftBanner>
          The governing law, the court and the name of the company that runs Agon are to be confirmed by a lawyer.
      </DraftBanner>
      <div className="pm-doc-box">
        <p>
          These are the terms for enrolling in Agon. They are short on purpose. Read them with{" "}
          <Link href="/agonrules">How Agon works and the rules</Link> and the <Link href="/agonprivacy">privacy statement</Link>.
          When you tick the consent box in an enrollment form, you agree to all three.
        </p>

        <h2>1. What Agon is</h2>
        <p>
          Agon is a gathering place run by Pneuma Mundi (&ldquo;we&rdquo;). It helps clients, venues, producers, backers and crew
          find each other. We review each enrollment and introduce people who fit. We also offer plain rules and agreement
          templates.
        </p>

        <h2>2. Who can enroll</h2>
        <p>
          You must be at least 18, and able to make agreements where you live. You can enroll for yourself, or for a company you are
          allowed to act for. One enrollment is for one box. You may enroll in more than one.
        </p>

        <h2>3. What you tell us</h2>
        <ul>
          <li>Tell the truth, and keep it up to date. That includes your skills, certifications, capacity, insurance and licences.</li>
          <li>Send only real documents. Never send a document that is not yours, or that you have changed.</li>
          <li>Do not pretend to be someone else, and do not post anything that you have no right to post.</li>
          <li>Never send a social security number, tax form, bank or card details. We do not ask for them.</li>
        </ul>

        <h2>4. What we do with it</h2>
        <ul>
          <li>We review your enrollment, and we may decline it or remove it, for example when something is untrue or the rules are broken.</li>
          <li>What may appear in the public directory, and who sees the rest, is described in the privacy statement. A client request is never public.</li>
          <li>You give us permission to show the details you agreed to make public, for as long as your entry is listed. You keep ownership of what you wrote.</li>
        </ul>

        <h2>5. The rules</h2>
        <p>
          The rules on <Link href="/agonrules">the rules page</Link> apply to everyone: safety first, consent and respect, honesty, and
          if you worked, you get paid. They grow with the size of the event.
        </p>

        <h2>6. Introductions, not agreements</h2>
        <ul>
          <li>Agon introduces people. Any deal is between you and the other people. Agon is not a party to it, unless we sign something that says so.</li>
          <li>Agon is not an employer, a staffing agency, a talent agent, a promoter, an insurer, a lawyer, an accountant or a financial adviser.</li>
          <li>You are responsible for your own agreements, insurance, licences, permits and taxes, and for how you engage the people who work for you.</li>
          <li>
            If you hold an event&apos;s budget, the event is yours: its safety, its money, and paying everyone who works on it. Before you
            confirm any crew, you show them or the steward that their pay is set aside.
          </li>
          <li>A dispute about an event, a payment or someone&apos;s conduct is between the people involved. Agon may help you talk, but does not have to, and does not decide it.</li>
          <li>
            The <Link href="/agonagreements">templates</Link> are drafts for planning and discussion. They are not legal advice. Have a lawyer
            read any agreement before you rely on it.
          </li>
          <li>We cannot promise that anyone shows up, is qualified, is insured, or pays. Ask for the paper you need and keep copies.</li>
        </ul>

        <h2>7. Money</h2>
        <p>
          Agon does not hold, move or guarantee anyone&apos;s money today. If that changes, extra terms will be shown, and you will accept them,
          before any money moves. Nothing here makes Agon a party to a payment between participants, or responsible for one.
        </p>
        <ul>
          <li>The organizer, meaning whoever holds the event&apos;s budget, pays the crew, the venue and the vendors directly.</li>
          <li>
            When an event is put together through Agon, the organizer pays a platform fee: 5% of the first $10,000 of the event&apos;s
            budget, and 2.5% of the rest. The budget is counted before the fee. Nothing is taken from anyone&apos;s pay.
          </li>
          <li>The fee is invoiced by Music Mecca Records LLC, through Stripe, and is due 7 days before the event.</li>
        </ul>

        <h2>8. Safety</h2>
        <p>
          Anyone may stop work they believe is unsafe. In an emergency, call your local emergency number first. Then tell the event&apos;s
          steward, and write an incident report within 48 hours.
        </p>

        <h2>9. Leaving, and removal</h2>
        <p>
          You can leave at any time: write to <a href="mailto:delphi@pauloventura.org">delphi@pauloventura.org</a> from the email you
          enrolled with, and we will remove your entry. We may remove an entry, or end a connection, when the rules are broken. We may tell
          the people involved when safety requires it.
        </p>

        <h2>10. No guarantee</h2>
        <p>
          Agon is provided as it is. To the extent the law allows, we are not responsible for what participants do or fail to do, or for
          losses from deals between participants. Paying Agon&apos;s fee, or being reviewed or introduced by Agon, does not make Agon
          responsible for an event, for anyone&apos;s pay or for anyone&apos;s conduct. If someone makes a claim against Agon because of
          something you did or failed to do at your event, you are responsible for that claim. Nothing in these terms limits responsibility that the law does not allow to be limited.
        </p>

        <h2>11. If we disagree with you</h2>
        <p>
          Write to us first at <a href="mailto:delphi@pauloventura.org">delphi@pauloventura.org</a>, and we will try to settle it in good
          faith. The law of the State of Tennessee, USA, applies, and the courts of Davidson County, Tennessee decide what we cannot settle.
        </p>

        <h2>12. Changes</h2>
        <p>
          When these terms change in a way that matters, the version and date at the top change, and we tell enrolled people by email. We
          record which version you saw when you enrolled.
        </p>

        <h2>Contact</h2>
        <p>
          Questions, requests or a report: <a href="mailto:delphi@pauloventura.org">delphi@pauloventura.org</a>.
        </p>
      </div>
      <DocFoot here="terms" />
    </main>
  );
}
