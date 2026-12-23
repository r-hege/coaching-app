// Kameraflug von draußen bis ins Foyer. Eigene Datei, damit das Gelände die Strecke von Bäumen freihalten kann.
import { V, THREE } from './kit.js';
import { H } from './haus.js';
export const kurve = p => new THREE.CatmullRomCurve3(p.map(q => V(...q)), false, 'centripetal');
export const EYE = [H.TX - 1.3, 1.72, 0], LOOK = [6, 2.85, 0];
// Start hoch über dem Ort rechts: Tribüne, Vereinsheim, beide Kunstrasen und See im Bild. Dann im Bogen über den Kreisel in die Allee
export const FP = kurve([[120, 67, 184], [58, 55, 152], [-20, 39, 108], [-76, 23, 56], [-106, 11.5, 17], [-101, 6.2, 1.6], [-85, 4.4, 0], [-58, 3.1, 0], [-28, 2.05, 0], [-11.5, 1.76, 0], EYE]);
export const FT = kurve([[0, 0, -66], [8, 1, -56], [12, 2, -34], [0, 4, -12], [-24, 5, -2], [-32, 5, 0], [-4, 6.8, 0], [-3.6, 6.6, 0], [-3.4, 5.6, 0], [0, 3.8, 0], LOOK]);
export const STRECKE = Array.from({ length: 160 }, (_, i) => FP.getPoint(i / 159));
