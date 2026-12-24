import type { Metadata } from "next";
import Link from "next/link";
import { TimeSound } from "../TimeSound";
import "../doc-pages.css";
import { WIX_HOME } from "../../lib/site";

export const metadata: Metadata = {
  title: "Privacy · Pneuma Mundi",
  description: "What Pneuma Mundi keeps on your device, what it sends, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

const UPDATED = "24 December 2026";


/** Keep this page true to the code: lib/lore/birthStore, lib/vault, public/pm-telemetry.js, lib/native/skyAlerts. */
export default function PrivacyPage() {
  return (
    <main className="pm-doc">
      <header className="pm-doc-box pm-doc-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/allow-access-crystal.png" alt="" aria-hidden="true" />
        <div>
          <p className="pm-doc-kicker">Pneuma Mundi</p>
          <h1>Privacy</h1>
          <p className="pm-doc-meta">Updated {UPDATED}. Applies to delphi.pauloventura.org and the Pneuma Mundi apps for iPhone, iPad and Android.</p>
        </div>
      </header>
      <div className="pm-doc-box">

      <p>
        No ads, no tracking across other apps or websites, and nothing is sold. Most of Pneuma Mundi runs on your
        device. Below is everything that leaves it.
      </p>

      <h2>Stays on your device</h2>
      <ul>
        <li>Your birth date, hour and place (Psyche), your casts and your preferences, stored in the app&apos;s local storage.</li>
        <li>
          Your phone&apos;s senses (motion, magnetic field, light, sound level and others): read live on the Senses page, each with
          its own switch, never saved and never sent. The microphone stays off until you turn it on; it measures loudness and
          pitch and records nothing.
        </li>
        <li>Sky alerts: the place you save for alerts (rounded to about 1 km) and the alert schedule. Notifications are planned and delivered by your phone.</li>
        <li>The sky, orrery and clock math. Your live location is used on the device to draw your sky.</li>
        <li>Place search and the name of the place you&apos;re in: both use a list of towns built into the app, so what you type and where you are aren&apos;t sent anywhere.</li>
        <li>For offline use: the satellite orbits last downloaded, and the map pieces you&apos;ve viewed (up to 60 MB; the oldest are dropped first).</li>
        <li>
          The Pythia&apos;s guide narration is a recording bundled in the app. If a recording is missing, your
          device&apos;s own voice reads the guide. Nothing you read or type is sent to a voice service; the Voice
          switch turns narration off at once.
        </li>
      </ul>

      <h2>Sent to our servers, used only to answer the request</h2>
      <ul>
        <li>Your location, when you open the live sky or the world map, so we can return the aircraft and satellites near you. Our server asks the aircraft service about an area, rounded to about 10 km or to a map square, never your exact spot. We don&apos;t store it; our host may keep ordinary request logs for a short time.</li>
        <li>When you open the card of a satellite, a plane, or a river gauge: its public number, or the area of the map you are looking at, so we can look up whose it is or how high the water stands.</li>
        <li>For the phrase of the moment in Psyche: derived numbers (the &quot;axis math&quot;), never your birth data. The phrase is made on your phone; if you choose the deeper wording, these numbers may be passed to an AI provider (Anthropic, OpenAI or Google) to word the phrase.</li>
        <li>
          Questions you type into the Research console, which go to research and AI providers (Anthropic, OpenAI,
          Google, Perplexity, Exa, Serper and Valyu) to find sources. The app asks your permission once before the
          first question is sent, and sends nothing else with it.
        </li>
      </ul>

      <h2>Sent to weather, place and map services</h2>
      <ul>
        <li>
          For the weather, our server passes your coordinates, rounded to about 1 km, to MET Norway&apos;s forecast
          service (the Norwegian Meteorological Institute). We don&apos;t store them.
        </li>
        <li>
          The world map&apos;s pieces come straight from OpenFreeMap, and the heights for 3D ground, Topography, the drained sea and
          the Stand here view from Terrain Tiles on Amazon Web Services. Like any website, they see your IP address and which
          pieces of the map were asked for.
        </li>
        <li>
          If you turn on the world map&apos;s Clouds, Rain, Snow or Night lights layers, your device loads those map pieces
          straight from NASA&apos;s GIBS service, in the same way.
        </li>
      </ul>

      <h2>Stored by us</h2>
      <ul>
        <li>
          <b>Anonymous usage counts</b>, to tune Pneuma: time per screen, taps on buttons (labels with digits blanked), named
          feature events, entry page, the site that sent you, device type, OS, browser, screen size, build, a random visitor
          id, and the approximate city, region and country our host derives from your IP address (the IP itself isn&apos;t
          kept). Never typed text or birth data; on Psyche only the names of buttons. Turn it off on a device with{" "}
          <b>Don&apos;t share</b> under About, or by opening{" "}
          <Link href="/?notrack=1">delphi.pauloventura.org/?notrack=1</Link>; anything not yet sent is dropped. Global
          Privacy Control is honoured.
        </li>
        <li>
          <b>In the iPhone app, usage counts are off</b> unless you choose <b>Share</b> under About. If you do, each
          session is counted on its own: no lasting visitor id, no city, region or country, no referring site. Choose{" "}
          <b>Don&apos;t share</b> any time; anything not yet sent is dropped. Every feature works the same either way.
        </li>
        <li>
          <b>An optional account</b> (email sign-in code) for encrypted backup. Your data is encrypted on your device before
          upload, with a key only your recovery key can open; we hold only the ciphertext and your email.
        </li>
        <li>
          <b>Accuracy answers in the Adyton</b>, only if you tap one: the page&apos;s name, your answer on the five-step scale, and
          the day. No name, account, device or address is kept with it, so we can&apos;t tell whose it is, and can&apos;t remove a
          single answer later.
        </li>
        <li>
          <b>Agon enrollment</b>, only if you submit it. The{" "}
          <Link href="/agonprivacy">Agon privacy statement</Link> lists what each box asks and who can see it. Email,
          phone, certification files and a client request stay private. Nothing is sold, and the form never asks for a
          social security number, a W-9, or bank details.
        </li>
      </ul>
      <h2>If you buy the unlock</h2>
      <ul>
        <li>
          In the apps, Apple or Google takes the payment. On the website, <b>Stripe</b> does. We never see your card
          number. For website purchases Stripe shows us your email, name, country and the amount, so we can help with a
          receipt or refund.
        </li>
      </ul>
      <p>Providers: Vercel (hosting), Stripe (website payments), Supabase (database and sign-in) and Google Sheets (usage and enrollment log).</p>

      <h2>Delete it</h2>
      <ul>
        <li>Account and backup: Psyche → your account card → Delete account. It removes the account and its encrypted backup at once.</li>
        <li>On-device data: clear your birth data in Psyche, or delete the app (or clear this site&apos;s data in your browser).</li>
        <li>Sky alerts: Orrery → Controls → Alerts → turn them off or Forget place. Pending notifications are removed.</li>
      </ul>

      <h2>Children</h2>
      <p>Pneuma Mundi isn&apos;t directed at children under 13 and doesn&apos;t knowingly collect their data.</p>

      <h2>Contact</h2>
      <p>
        Questions, requests or a report about something you saw in the app:{" "}
        <a href="mailto:contact@pauloventura.org">contact@pauloventura.org</a>. More about the studio:{" "}
        <a href={WIX_HOME}>pauloventura.org</a>. If this policy changes, the date at the top changes with it.
      </p>

      </div>
      <p className="pm-doc-foot">
        <a href="/">← Back to Pneuma Mundi</a> · <Link href="/terms">Terms</Link> · <Link href="/credits">Credits &amp; data</Link>
      </p>
      <TimeSound />
    </main>
  );
}
