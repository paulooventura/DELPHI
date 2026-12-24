import type { Metadata } from "next";
import Link from "next/link";
import { TimeSound } from "../TimeSound";
import "../doc-pages.css";

export const metadata: Metadata = {
  title: "Terms · Pneuma Mundi",
  description: "What you can expect from Pneuma Mundi, and what it asks of you.",
  alternates: { canonical: "/terms" },
};

/** Keep this page true to the code: lib/native/purchase, app/api/temple, public/portal.html (Adyton). Agon has its own terms. */
export default function TermsPage() {
  return (
    <main className="pm-doc">
      <header className="pm-doc-box pm-doc-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/allow-access-crystal.png" alt="" aria-hidden="true" />
        <div>
          <p className="pm-doc-kicker">Pneuma Mundi</p>
          <h1>Terms</h1>
          <p className="pm-doc-meta">Updated 24 December 2026. For the website and the apps. Agon has <Link href="/agonterms">its own terms</Link>.</p>
        </div>
      </header>
      <div className="pm-doc-box">
        <p>By using Pneuma Mundi you agree to these terms. They are short, so please read them.</p>

        <h2>What it is</h2>
        <p>
          Pneuma Mundi is a temple of time and sky: a live map of the heavens and the Earth, the world&apos;s calendars, a museum of
          opposites, safety facts about substances, and old ways of asking. It is for learning and reflection.
        </p>

        <h2>The divinations and the phrases</h2>
        <p>
          They are mirrors, not predictions. Draws fall by true chance. Nothing here is medical, legal, financial or psychological
          advice, and no choice of yours should rest on a draw alone. These traditions belong to living peoples; please treat them
          with respect.
        </p>

        <h2>The Adyton&apos;s safety facts</h2>
        <p>
          They are there to keep people alive, not to encourage use. They give no doses and no way to make anything. They are not
          medical advice, and they can be out of date. The accuracy scale collects what people report; it is not proof that anything
          is safe. In an emergency call your local number first (in the US, 911; Poison Control 1-800-222-1222; crisis line 988).
          You are responsible for knowing the law where you are.
        </p>

        <h2>The sky, the planes and the map</h2>
        <p>
          Positions come from public broadcasts and catalogs that can be late, incomplete or wrong. &ldquo;Unidentified&rdquo; means
          the public data doesn&apos;t say what something is, and nothing more. Don&apos;t use the app to navigate, to fly, to judge a
          flood, or to follow a person. Never look at the Sun through a lens, and mind your steps while you look up.
        </p>

        <h2>Buying the temple</h2>
        <p>
          The app is free to download and Agon is free. Where the other rooms are offered as a one-time purchase, the price is shown
          before you pay, there is no subscription, and it stays yours on your store account. In the apps, Apple or Google takes the
          payment and handles refunds under its own rules. On the website, Stripe takes it; write to us about a receipt or a refund and we will help.
        </p>

        <h2>What we ask</h2>
        <ul>
          <li>Don&apos;t break, copy, resell or overload the app or its data feeds, or use it to harm or harass anyone.</li>
          <li>You need to be at least 13, or the age your country asks for, and 18 to enroll in Agon.</li>
          <li>The films, music, words, art and code are Paulo Ventura&apos;s, except what is listed in <Link href="/credits">Credits &amp; data</Link>. You may share screenshots and your own readings.</li>
        </ul>

        <h2>No guarantee</h2>
        <p>
          We work to keep everything right and running, and it is provided as it is. To the extent the law allows, we are not
          responsible for loss that comes from relying on it. Nothing here takes away rights the law gives you.
        </p>

        <h2>Changes, and disagreements</h2>
        <p>
          If these terms change, the date at the top changes, and the new version applies from then on. If something is wrong, write
          to us first and we will try to settle it in good faith. The law of the State of Tennessee, USA, applies, along with any
          consumer protection you have where you live.
        </p>

        <h2>Contact</h2>
        <p>
          <a href="mailto:contact@pauloventura.org">contact@pauloventura.org</a>
        </p>
      </div>
      <p className="pm-doc-foot">
        <a href="/">← Back to Pneuma Mundi</a> · <Link href="/privacy">Privacy</Link> · <Link href="/credits">Credits &amp; data</Link>
      </p>
      <TimeSound />
    </main>
  );
}
