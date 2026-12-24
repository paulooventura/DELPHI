/** The Agon web page's share of the app (public/agon-sound.js): the time sound and the light in the stone. */
import "./agonWheelSound";
import "./portalClock";
import { followSlabs } from "./slabLight";

if (typeof window !== "undefined") followSlabs();
