import type { Metadata } from "next";
import Link from "next/link";
import { TimeSound } from "../TimeSound";
import "../doc-pages.css";

export const metadata: Metadata = {
  title: "Agon privacy · Pneuma Mundi",
  description: "What Agon asks you for when you enroll, who can see it, where it is kept, and how to have it removed.",
  alternates: { canonical: "/agonprivacy" },
};

const UPDATED = "24 December 2026";

/** Keep this page true to the code: public/agon-enroll.js, app/api/agon/enroll, lib/agon/*. */
export default function AgonPrivacyPage() {
  return (
    <main className="pm-doc">
      <header className="pm-doc-box pm-doc-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/allow-access-gem.jpg" alt="" aria-hidden="true" />
        <div>
          <p className="pm-doc-kicker">Agon · Show Thyself</p>
          <h1>Agon privacy</h1>
          <p className="pm-doc-meta">Updated {UPDATED}. Applies to enrolling in Agon at delphi.pauloventura.org/agon.</p>
        </div>
      </header>
      <div className="pm-doc-box">

      <p>
        Agon asks only for what it needs to introduce clients, venues, promoters, backers and crew to each other. Nothing
        is sold, there are no ads, and nothing is sent until you press <b>Submit for review</b>. What you agree to by
        enrolling is in the <Link href="/agonterms">terms</Link> and <Link href="/agonrules">rules</Link>.
      </p>

      <h2>What we ask, by box</h2>
      <ul>
        <li>
          <b>Client:</b> your name or organization and city, the kind of event, how many people you expect, when it is,
          where it is (or the city you are looking at), the departments and roles you need, whether you want a company
          to run the staffing, whether the crew would be paid or volunteer, and a few lines about the event. A budget
          range is optional and is seen only by the Agon team.
        </li>
        <li><b>Venue:</b> the venue&apos;s name and city, a link (optional), the kind of room, its capacity, the hours it is open, the gear and services it has, and a few lines about it.</li>
        <li><b>Promoter:</b> your company name and city, what kind of organization you are (promoter, production or staffing company, corporate AV company, organizer, or a client putting an event together), the kinds of events you work with, a link (optional), and a few lines about who you are.</li>
        <li>
          <b>Backer:</b> how you would like to appear (as yourself, an alias, a philanthropist or anonymously), a name we
          can call you (it can be invented), your city (optional if anonymous), the vision you would like to see happen,
          and a note. No money details are asked.
        </li>
        <li>
          <b>Crew:</b> your name and city, the departments and roles you can work, whether you will volunteer or
          work-exchange, the times you are usually free, and a file for every certification you pick (a photo or PDF).
        </li>
        <li><b>Every box:</b> an email address and a phone number, so we can reach you.</li>
      </ul>
      <p>
        <b>We never ask for</b> a social security or tax number, a W-9, bank or card details. Please do not type them into
        any box. Payment platforms handle money if a booking becomes real.
      </p>

      <h2>Who can see what</h2>
      <ul>
        <li><b>Private, only for us:</b> your email, your phone, a real name you gave in addition to an alias, your certification files, and anything you asked us to keep to ourselves.</li>
        <li>
          <b>Public, only after review and only because you agreed:</b> your name, city, headline, about text and link can
          appear as a card in Agon&apos;s public directory.
        </li>
        <li>
          <b>Anonymous backers</b> appear only as &ldquo;Anonymous backer&rdquo;, with the vision and note. The name,
          email and phone stay private.
        </li>
        <li>
          <b>A client request is never public.</b> The Agon team reads it. Once it is approved, we may share what you
          wrote about the event with the companies and crew who could fit it. We never share your email, phone or
          budget range that way. If one of them should answer you, we introduce you.
        </li>
        <li>Other people can hide a card from their own view or report it. That does not change what is stored.</li>
      </ul>

      <h2>What happens when you submit</h2>
      <ul>
        <li>A few automatic checks run: the email&apos;s domain takes mail, the phone looks like a phone, the link opens, and whether the same email has enrolled in the same box before.</li>
        <li>If every check passes the enrollment can be approved automatically. Otherwise a person at the studio reviews it first.</li>
        <li>Your details are used to review your enrollment and to connect you for work. They are never shown publicly except as described above, and never sold.</li>
        <li>To stop abuse, we limit how often one connection can send an enrollment.</li>
        <li>Backers: what you send is an introduction, not an offer. Nothing is sold, signed or paid in Agon.</li>
        <li>
          We keep with your enrollment the version of the rules and terms that was shown to you when you ticked the
          box, so that we can show later what you agreed to.
        </li>
      </ul>

      <h2>Before you submit</h2>
      <p>
        A half-filled form is remembered only in this browser tab, so a refresh does not lose it. It is cleared when you
        cancel, when you submit, or when you close the tab.
      </p>

      <h2>Where it is kept</h2>
      <ul>
        <li>Enrollments are kept in the studio&apos;s database (Supabase), and a copy of each is added to a private enrollment log (Google Sheets) used by the team.</li>
        <li>Certification files are kept in private storage and opened only to review your enrollment.</li>
        <li>The page is hosted by Vercel, which keeps ordinary request logs for a short time.</li>
        <li>
          Agon counts anonymous visits (which screen, device type, approximate city and country) to tune the page. It
          never records what you type in the form. Turn it off by opening{" "}
          <Link href="/agon?notrack=1">delphi.pauloventura.org/agon?notrack=1</Link>.
        </li>
      </ul>

      <h2>Remove your entry</h2>
      <p>
        Write to <a href="mailto:contact@pauloventura.org">contact@pauloventura.org</a> from the email you enrolled with and
        say which box. We will remove your enrollment, your certification files and your public card.
      </p>

      <h2>Children</h2>
      <p>
        You must be 18 or older to enroll (see the <Link href="/agonterms">terms</Link>). Agon isn&apos;t directed at
        children under 13 and doesn&apos;t knowingly collect their data.
      </p>

      <h2>Contact</h2>
      <p>
        Questions, requests or a report about a card in the directory:{" "}
        <a href="mailto:contact@pauloventura.org">contact@pauloventura.org</a>. If this statement changes, the date at the
        top changes with it.
      </p>

      </div>
      <p className="pm-doc-foot">
        <Link href="/agonrules">How Agon works and the rules</Link> · <Link href="/agonagreements">Agreement templates</Link> ·{" "}
        <Link href="/agonterms">Terms</Link> · <b>Privacy</b>
        <br />
        <Link href="/agon">← Back to Agon</Link>
      </p>
      <TimeSound />
    </main>
  );
}
