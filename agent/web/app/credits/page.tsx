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
        <li>Stars: Yale Bright Star Catalogue, 5th revised edition (Hoffleit &amp; Warren, 1991). Distances:{" "}
          <Out href="https://github.com/astronexus/HYG-Database">HYG database v4.1</Out> (Hipparcos, Gaia), CC BY-SA 4.0; the star file we made from it is
          shared under the same licence.</li>
        <li>
          Star colors: Hipparcos catalogue; sizes and temperatures are worked out from color and brightness. Related words in search:{" "}
          <Out href="https://spacy.io/">spaCy</Out> word vectors (MIT). Meteor showers: dates, radiants and rates from the <Out href="https://www.imo.net/">International Meteor Organization</Out>.{" "}
          Constellations: lines from the western sky culture of <Out href="https://stellarium.org/">Stellarium</Out> (CC BY-SA), and
          its figures by <b>Johan Meuris</b>, under the <Out href="https://artlibre.org/licence/lal/en/">Free Art License 1.3</Out>.
          We recolored them as crystal; our versions are offered on the same terms. Star positions for them:{" "}
          <Out href="https://github.com/ofrohn/d3-celestial">d3-celestial</Out> by Olaf Frohn (BSD-3-Clause), from Hipparcos.
        </li>
        <li>
          Galaxies: positions, sizes, types and speeds from <Out href="https://github.com/mattiaverga/OpenNGC">OpenNGC</Out> by
          Mattia Verga (<Out href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Out>); our derived table is
          offered on the same terms. Distances: published star-based values for the nearest galaxies, cluster distances for
          cluster members, and otherwise the galaxy&apos;s speed with a Hubble constant of 70 km/s per megaparsec, so far ones are
          approximate. Dwarf galaxies of the Local Group: McConnachie (2012), AJ 144.
        </li>
        <li>
          Laniakea: Tully, Courtois, Hoffman &amp; Pomarède (2014), Nature 513, drawn as the round region about 160 megaparsecs
          across that they describe. Newer work (2024) suggests it may belong to an even larger basin around the Shapley
          concentration. The streams, and the stars inside other galaxies, are drawn for the eye.
        </li>
        <li>
          Galaxy highways: 44 superclusters of Abell clusters, positions and distances (Hubble constant 70 km/s per megaparsec)
          from the Atlas of the Universe by Richard Powell. The threads of the cosmic web that join them link nearest
          neighbours and are drawn for the eye. The edge of sight is the observable universe, 46.5 billion light-years
          away in every direction today; the web shown out there is a likeness.
        </li>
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
          What each object is, who owns it and when it was launched: the <Out href="https://celestrak.org/satcat/">CelesTrak satellite
          catalog (SATCAT)</Out>. If the catalog doesn&apos;t say, we show it as unidentified.
        </li>
        <li>
          Land outline: <Out href="https://www.naturalearthdata.com/">Natural Earth</Out> (public domain).
        </li>
      </ul>

      <h2>The world map</h2>
      <ul>
        <li>
          Live airplanes, helicopters, balloons, drones that broadcast on aviation radio, and flight routes: contains information from <Out href="https://adsb.lol/">adsb.lol</Out>, made
          available under the <Out href={ODBL}>Open Database License (ODbL)</Out>. Thank you to the volunteers who feed
          it. Our aircraft feed is offered on the same ODbL terms. Small drones use a short-range signal with no public live feed, so most can&apos;t be shown. When an owner has asked the FAA for privacy, we leave the name out.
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
          Ice ages, Topography, 3D ground, the drained sea and Stand here: heights above and below the sea from{" "}
          <Out href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles on AWS</Out> (Mapzen and partners;
          sources include GEBCO, SRTM, ETOPO1, USGS and others). Global sea level is approximate, after Lambeck et
          al. (2014), PNAS 111, and Spratt &amp; Lisiecki (2016), Climate of the Past 12.
        </li>
        <li>
          Wrecks: <Out href="https://encdirect.noaa.gov/">NOAA</Out> Electronic Navigational Charts (ENC Direct), US
          waters. <b>Not for navigation.</b>
        </li>
        <li>
          Ocean currents: <Out href="https://coastwatch.noaa.gov/">NOAA CoastWatch</Out> surface currents worked out from
          satellite measurements of sea height. They leave out tides and wind drift. The data may be used and redistributed for
          free, and is not intended for legal use, since it may contain inaccuracies.
        </li>
        <li>
          River and lake levels: <Out href="https://waterdata.usgs.gov/">USGS</Out> gauges in the United States (public domain),
          provisional and subject to revision. <b>Not a flood warning.</b>
        </li>
        <li>
          Clouds, rain, snow and night lights: <Out href="https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api">NASA
          GIBS</Out> (VIIRS, MODIS, IMERG and Black Marble 2016). Up close, the night lights follow the streets of OpenStreetMap.
        </li>
        <li>
          Ground photographs: <Out href="https://s2maps.eu">Sentinel-2 cloudless 2016</Out> by EOX IT Services GmbH (contains modified Copernicus
          Sentinel data 2016 &amp; 2017, CC BY 4.0); <Out href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</Out> and USDA NAIP; Tennessee DOT Aerial Surveys via TNMap; IGN France
          (Licence Ouverte 2.0); PNOA, CC BY 4.0 scne.es; Beeldmateriaal Nederland via PDOK (CC BY 4.0); Digitaal Vlaanderen; swisstopo.{" "}
          Buses, trams and trains: live positions shared by WeGo (Nashville), MBTA (Boston), RTD (Denver), SEPTA (Philadelphia),
          Metro Transit (Minneapolis–St. Paul), <Out href="https://developer.entur.no/">Entur</Out> (Norway, NLOD) and{" "}
          <Out href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</Out> (Finland, CC BY 4.0).{" "}
          Earthquakes: <Out href="https://earthquake.usgs.gov/earthquakes/feed/">USGS</Out> real-time feed, magnitude 2.5
          and up over the past day (public domain). Aurora: <Out href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast">NOAA
          SWPC</Out> OVATION 30-minute forecast (public domain).
        </li>
      </ul>

      <h2>The Adyton</h2>
      <p>
        Safety facts are written by the studio from public health sources, among them the CDC, the DEA, the FDA, NIDA, poison
        centers, DanceSafe, TripSit and published case reports. Tradition and history come from published ethnobotany. They are
        checked when written, and the supply and the law change faster than any page.
      </p>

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
        <a href="mailto:contact@pauloventura.org">
          contact@pauloventura.org
        </a>
        .
      </p>

      </div>
      <p className="pm-doc-foot">
        <a href="/">← Back to Pneuma Mundi</a> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link>
      </p>
      <TimeSound />
    </main>
  );
}
