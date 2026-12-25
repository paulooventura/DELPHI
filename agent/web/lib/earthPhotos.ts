/**
 * Photographs of the ground from above, for the Earth map's closest levels: the sharpest open source for each place,
 * with satellite pictures of the whole world beneath. No keys; each is fetched straight from the agency that took it.
 */
export type PhotoSource = { id: string; name: string; /** centimetres of ground per dot, best case */ cm: number; url: string; box?: [number, number, number, number]; min: number; max: number; size: 256 | 512; /** Outside its borders a service may send an empty picture; anything this small is one. */ blank?: number };

const kvp = (base: string, layer: string, style: string, format: string, set: string) =>
  `photo://${base}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${style}&FORMAT=${format}&TILEMATRIXSET=${set}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
const arc = (base: string, format: string) => `photo://${base}?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=${format}&f=image`;

/** Bottom first: later ones are sharper and lie on top. */
export const PHOTO_SOURCES: PhotoSource[] = [
  { id: "world", name: "Sentinel-2 cloudless 2016 by EOX (Copernicus)", cm: 1000, url: "photo://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg", min: 9, max: 14, size: 256 },
  { id: "usgs", name: "USGS, USDA", cm: 200, url: "photo://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}", box: [-125, 24.4, -66.9, 49.4], min: 10, max: 16, size: 256 },
  { id: "naip", name: "USGS, USDA", cm: 60, url: arc("imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage", "jpgpng"), box: [-125, 24.4, -66.9, 49.4], min: 16, max: 18, size: 512, blank: 1500 },
  { id: "tn", name: "Tennessee DOT Aerial Surveys", cm: 15, url: arc("tnmap.tn.gov/arcgis/rest/services/BASEMAPS/IMAGERY_WEB_MERCATOR/MapServer/export", "jpg"), box: [-90.31, 34.98, -81.65, 36.68], min: 14, max: 19, size: 512, blank: 5000 },
  { id: "fr", name: "IGN France", cm: 20, url: kvp("data.geopf.fr/wmts", "ORTHOIMAGERY.ORTHOPHOTOS", "normal", "image/jpeg", "PM"), box: [-5.2, 41.3, 9.6, 51.1], min: 13, max: 19, size: 256 },
  { id: "es", name: "PNOA, IGN Spain (scne.es)", cm: 25, url: kvp("www.ign.es/wmts/pnoa-ma", "OI.OrthoimageCoverage", "default", "image/jpeg", "GoogleMapsCompatible"), box: [-9.4, 35.9, 4.4, 43.85], min: 13, max: 20, size: 256, blank: 1100 },
  { id: "nl", name: "Beeldmateriaal Nederland, PDOK", cm: 8, url: "photo://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg", box: [3.3, 50.72, 7.25, 53.6], min: 13, max: 21, size: 256, blank: 1700 },
  { id: "be", name: "Digitaal Vlaanderen", cm: 15, url: kvp("geo.api.vlaanderen.be/OMWRGBMRVL/wmts", "omwrgbmrvl", "", "image/png", "GoogleMapsVL"), box: [2.53, 50.67, 5.92, 51.51], min: 13, max: 21, size: 256 },
  { id: "ch", name: "swisstopo", cm: 10, url: "photo://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg", box: [5.95, 45.8, 10.5, 47.81], min: 13, max: 20, size: 256 },
];

/** The sharpest photograph for a place at this zoom. */
export function photoAt(lon: number, lat: number, zoom: number): PhotoSource {
  let best = PHOTO_SOURCES[0]!;
  for (const s of PHOTO_SOURCES) if ((!s.box || (lon >= s.box[0] && lon <= s.box[2] && lat >= s.box[1] && lat <= s.box[3])) && zoom >= s.min) best = s;
  return best;
}

const EMPTY = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), c => c.charCodeAt(0)).buffer;
const blanks = PHOTO_SOURCES.flatMap(s => (s.blank ? [[s.url.slice(8).split("/")[0]!, s.blank] as const] : []));

/** MapLibre's "photo://" loader: a missing or empty picture becomes clear, so the coarser one beneath shows through. */
export async function loadPhoto(req: { url: string }, abort: AbortController): Promise<{ data: ArrayBuffer }> {
  const url = `https://${req.url.slice(8)}`;
  const res = await fetch(url, { signal: abort.signal });
  if (!res.ok || !/^image\//.test(res.headers.get("content-type") ?? "")) {
    if (res.status >= 500 || res.status === 429) throw new Error(`photo ${res.status}`);
    return { data: EMPTY.slice(0) };
  }
  const data = await res.arrayBuffer();
  const floor = blanks.find(([host]) => url.startsWith(`https://${host}/`))?.[1] ?? 0;
  return { data: data.byteLength < floor ? EMPTY.slice(0) : data };
}
