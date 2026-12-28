// Shared colors for the Android splash, launcher and application.
globalThis.Sal ??= {};
await import('../ui/guide.js');
export const {accent:SUN, ink:INK, primary:PINK} = globalThis.Sal.brand, WHITE = '#ffffff';
export const PARTS = [
  { id:'bag', d:'M38,29 L62,25 Q72,24 74,34 L79,68 Q80,78 70,79 L45,83 Q35,84 34,74 L29,40 Q28,30 38,29Z',fill:PINK },
  { id:'handle',d:'M42,43 L62,40 M43,52 L57,50',stroke:WHITE,width:5 },
  { id:'s',d:'M44,63 Q57,77 67,58',stroke:SUN,width:6 }
];
export const svg = ({ size = 108, bg = null, radius = 26, view = '0 0 108 108' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}" aria-hidden="true">${bg ? `<rect x="18" y="18" width="72" height="72" rx="${radius}" fill="${bg}"/>` : ''}${PARTS.map((p) => `<path class="${p.id}" d="${p.d}" ${p.fill ? `fill="${p.fill}"` : `fill="none" stroke="${p.stroke}" stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"`}/>`).join('')}</svg>`;
export const vector = () => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${PARTS.map((p) => `    <path android:pathData="${p.d}" ${p.fill ? `android:fillColor="${p.fill}"` : `android:strokeColor="${p.stroke}" android:strokeWidth="${p.width}" android:strokeLineCap="round" android:strokeLineJoin="round"`} />`).join('\n')}
</vector>
`;
