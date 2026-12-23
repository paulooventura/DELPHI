import type { Metadata } from "next";
import Link from "next/link";
import { TimeSound } from "../TimeSound";
import "../doc-pages.css";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Credits & data · Pneuma Mundi",
  description: "The open data, software and type Pneuma Mundi is built on, and how to cite them.",
  alternates: { canonical: "/credits" },
};

const ODBL = "https://opendatacommons.org/licenses/odbl/1-0/";

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Text from Homebase staging/pneuma-launch/biz/CREDITS.md (Seal, T297). Keep the two in step. */
export default function CreditsPage() {
  return (
    <main className="pm-doc">
      <header className="pm-doc-box pm-doc-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/allow-access-crystal.png" alt="" aria-hidden="true" />
        <div>
          <p className="pm-doc-kicker">Pneuma Mundi</p>
          <h1>Credits &amp; data</h1>
        </div>
      </header>
      <div className="pm-doc-box">
      <p>Made by Paulo Ventura. Films, music, words and design by Paulo Ventura and his studio.</p>

      <h2>The sky and the solar system</h2>
      <ul>
        <li>
          Planets, Sun and Moon: computed on your phone with{" "}
          <Out href="https://github.com/cosinekitty/astronomy">astronomy-engine</Out> by Don Cross (MIT).
        </li>
        <li>
          Asteroids, comets, Kuiper belt, centaurs, moons and spacecraft paths:{" "}
          <Out href="https://ssd.jpl.nasa.gov/">NASA/JPL Solar System Dynamics</Out>, Small-Body Database and Horizons.
        </li>
        <li>Stars: Yale Bright Star Catalogue, 5th revised edition (Hoffleit &amp; Warren, 1991).</li>
        <li>
          Magnetic declination: <Out href="https://www.ncei.noaa.gov/products/world-magnetic-model">NOAA NCEI World Magnetic Model</Out>.
        </li>
      </ul>

      <h2>Earth orbit</h2>
      <ul>
        <li>
          Satellite and debris orbital elements: <Out href="https://celestrak.org/">CelesTrak</Out>, from US Space Force
          tracking data. Positions are propagated on your phone with SGP4 via{" "}
          <Out href="https://github.com/shashwatak/satellite-js">satellite.js</Out> (MIT).
        </li>
        <li>
          Land outline: <Out href="https://www.naturalearthdata.com/">Natural Earth</Out> (public domain).
        </li>
      </ul>

      <h2>The world map</h2>
      <ul>
        <li>
          Live aircraft and flight routes: contains information from <Out href="https://adsb.lol/">adsb.lol</Out>, made
          available under the <Out href={ODBL}>Open Database License (ODbL)</Out>. Thank you to the volunteers who feed
          it. Our aircraft feed is offered on the same ODbL terms.
        </li>
        <li>
          Map tiles: <Out href="https://openfreemap.org/">OpenFreeMap</Out> © <Out href="https://openmaptiles.org/">OpenMapTiles</Out>.
          Map data © <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap</Out> contributors, under the{" "}
          <Out href={ODBL}>ODbL</Out>.
        </li>
        <li>
          Map rendering: <Out href="https://maplibre.org/">MapLibre GL JS</Out> (BSD-3-Clause).
        </li>
        <li>
          Seafloor: imagery reproduced from the <Out href="https://www.gebco.net/">GEBCO_2026 Grid</Out>, GEBCO
          Compilation Group (2026), doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa.
        </li>
        <li>
          Ancient coastlines (Ages, 0-250 million years): Müller, R.D. et al. (2019), &ldquo;A global plate model
          including lithospheric deformation along major rifts and orogens since the Triassic&rdquo;, Tectonics 38,
          reconstructed with the <Out href="https://gws.gplates.org/">GPlates Web Service</Out> (EarthByte, University
          of Sydney). Licensed <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out>; simplified for the
          app.
        </li>
        <li>
          Ice ages: heights above and below the sea from{" "}
          <Out href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles on AWS</Out> (Mapzen and partners;
          sources include GEBCO, SRTM, ETOPO1, USGS and others). Global sea level is approximate, after Lambeck et
          al. (2014), PNAS 111, and Spratt &amp; Lisiecki (2016), Climate of the Past 12.
        </li>
        <li>
          Wrecks: <Out href="https://encdirect.noaa.gov/">NOAA</Out> Electronic Navigational Charts (ENC Direct), US
          waters. <b>Not for navigation.</b>
        </li>
        <li>
          Earthquakes: <Out href="https://earthquake.usgs.gov/earthquakes/feed/">USGS</Out> real-time feed, magnitude 2.5
          and up over the past day (public domain). Aurora: <Out href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast">NOAA
          SWPC</Out> OVATION 30-minute forecast (public domain).
        </li>
      </ul>

      <h2>Weather and places</h2>
      <ul>
        <li>
          Weather: <Out href="https://api.met.no/">MET Norway</Out> (Norwegian Meteorological Institute), Locationforecast,
          under <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out> and NLOD.
        </li>
        <li>
          Places (search and naming where you are, on the device): <Out href="https://www.geonames.org/">GeoNames</Out>{" "}
          (towns of 5,000 people and more, <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out>).
        </li>
      </ul>

      <h2>Type</h2>
      <ul>
        <li>
          Bodoni Moda, Manrope and Geist Mono, under the{" "}
          <Out href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</Out>.
        </li>
      </ul>

      <h2>Guide voice</h2>
      <ul>
        <li>
          The Pythia&apos;s narration is generated ahead of time with{" "}
          <Out href="https://huggingface.co/hexgrad/Kokoro-82M">Kokoro-82M</Out> (Apache-2.0) and its American
          female voice <i>af_bella</i>, with{" "}
          <Out href="https://github.com/hexgrad/misaki">Misaki</Out> (Apache-2.0) for pronunciation. The clips are
          bundled in the app; nothing is sent to a voice service while you use it. Kokoro training audio includes
          Koniwa tnc (<Out href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</Out>) and SIWIS (
          <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out>).
        </li>
      </ul>

      <h2>Open-source software</h2>
      <p>
        Pneuma Mundi is built with Next.js, React, Capacitor and many other open-source projects.{" "}
        <Link href="/credits/open-source">
          Full list and licence texts
        </Link>
        .
      </p>

      <h2>Accuracy</h2>
      <p>
        Positions are computed from published data and can be off by minutes or kilometres, more so when data is old.
        Aircraft data comes from volunteers and can be missing or wrong. Nothing here is for navigation or safety
        decisions.
      </p>
      <p>Data sources don&apos;t endorse Pneuma Mundi. Thank you to every one of them.</p>

      <h2>Contact</h2>
      <p>
        Questions, corrections or a report about something you saw in the app:{" "}
        <a href="mailto:delphi@pauloventura.org">
          delphi@pauloventura.org
        </a>
        .
      </p>

      </div>
      <p className="pm-doc-foot">
        <a href="/">← Back to Pneuma Mundi</a> · <Link href="/privacy">Privacy</Link>
      </p>
      <TimeSound />
    </main>
  );
}
