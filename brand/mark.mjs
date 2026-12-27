// הלוגו של Saver: שקית קניות עם S, ומטבע שנחסך. שטח 108x108, כמו אייקון אנדרואיד.
export const GREEN = '#12523b', WHITE = '#ffffff', SUN = '#ffc857', DEEP = '#e0a02c';
export const PARTS = [
  { id: 'handle', d: 'M43.5,47 V41.5 A10.5,10.5 0 0 1 64.5,41.5 V47', stroke: WHITE, width: 5 },
  { id: 'coin', d: 'M71,27 a9.5,9.5 0 1 0 0.01,0 Z', fill: SUN },
  { id: 'ring', d: 'M71,31.2 a5.3,5.3 0 1 0 0.01,0 Z', stroke: DEEP, width: 1.8 },
  { id: 'bag', d: 'M35.5,45 H72.5 Q76,45 76.4,48.500 L79,75 Q79.600,81 73.600,81 H34.400 Q28.400,81 29,75 L31.600,48.500 Q32,45 35.500,45 Z', fill: WHITE },
  { id: 's', d: 'M61.8,56.2 C58.500,51.600 46.800,52 47,58.200 C47.200,64.300 61.200,61.600 61.200,68.200 C61.200,74.800 49.500,75.200 45.800,70.200', stroke: GREEN, width: 6 }
];
export const svg = ({ size = 108, bg = null, radius = 26, view = '0 0 108 108' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}" aria-hidden="true">${bg ? `<rect x="18" y="18" width="72" height="72" rx="${radius}" fill="${bg}"/>` : ''}${PARTS.map((p) => `<path class="${p.id}" d="${p.d}" ${p.fill ? `fill="${p.fill}"` : `fill="none" stroke="${p.stroke}" stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"`}/>`).join('')}</svg>`;
export const vector = () => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${PARTS.map((p) => `    <path android:pathData="${p.d}" ${p.fill ? `android:fillColor="${p.fill}"` : `android:strokeColor="${p.stroke}" android:strokeWidth="${p.width}" android:strokeLineCap="round" android:strokeLineJoin="round"`} />`).join('\n')}
</vector>
`;
