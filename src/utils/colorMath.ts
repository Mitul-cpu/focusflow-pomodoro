export interface HSVA {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
  a: number; // 0..1
}

export interface RGBA {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface HSLA {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function hsvaToRgba({ h, s, v, a }: HSVA): RGBA {
  const hue = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hue < 60) {
    r1 = c; g1 = x; b1 = 0;
  } else if (hue < 120) {
    r1 = x; g1 = c; b1 = 0;
  } else if (hue < 180) {
    r1 = 0; g1 = c; b1 = x;
  } else if (hue < 240) {
    r1 = 0; g1 = x; b1 = c;
  } else if (hue < 300) {
    r1 = x; g1 = 0; b1 = c;
  } else {
    r1 = c; g1 = 0; b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
    a: clamp(a, 0, 1),
  };
}

export function rgbaToHsva({ r, g, b, a }: RGBA, fallbackHue = 0): HSVA {
  const r1 = clamp(r, 0, 255) / 255;
  const g1 = clamp(g, 0, 255) / 255;
  const b1 = clamp(b, 0, 255) / 255;

  const max = Math.max(r1, g1, b1);
  const min = Math.min(r1, g1, b1);
  const d = max - min;

  let h = fallbackHue;
  if (d > 0) {
    if (max === r1) {
      h = 60 * (((g1 - b1) / d) % 6);
    } else if (max === g1) {
      h = 60 * ((b1 - r1) / d + 2);
    } else {
      h = 60 * ((r1 - g1) / d + 4);
    }
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;

  return { h, s, v, a: clamp(a, 0, 1) };
}

export function hsvaToHsla(hsva: HSVA): HSLA {
  const { h, s, v, a } = hsva;
  const l = v * (1 - s / 2);
  const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
  return {
    h: Math.round(((h % 360) + 360) % 360),
    s: Math.round(sl * 100),
    l: Math.round(l * 100),
    a: clamp(a, 0, 1),
  };
}

export function hslaToHsva({ h, s, l, a }: HSLA): HSVA {
  const s1 = clamp(s, 0, 100) / 100;
  const l1 = clamp(l, 0, 100) / 100;
  const v = l1 + s1 * Math.min(l1, 1 - l1);
  const sv = v === 0 ? 0 : 2 * (1 - l1 / v);
  return {
    h: ((h % 360) + 360) % 360,
    s: clamp(sv, 0, 1),
    v: clamp(v, 0, 1),
    a: clamp(a, 0, 1),
  };
}

function toHex2(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
}

export function rgbaToHex({ r, g, b, a }: RGBA, includeAlpha = false): string {
  const rgb = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
  if (!includeAlpha || a >= 0.999) return rgb;
  return `${rgb}${toHex2(a * 255)}`;
}

export function hsvaToHex(hsva: HSVA, includeAlpha = false): string {
  return rgbaToHex(hsvaToRgba(hsva), includeAlpha);
}

export function hsvaToCssRgba(hsva: HSVA): string {
  const { r, g, b, a } = hsvaToRgba(hsva);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function parseHexToHsva(input: string, fallbackHue = 240): HSVA | null {
  let clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    clean = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return rgbaToHsva({ r, g, b, a: 1 }, fallbackHue);
  }
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = parseInt(clean.slice(6, 8), 16) / 255;
    return rgbaToHsva({ r, g, b, a }, fallbackHue);
  }
  return null;
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let bufferLength = len * 0.75;
  if (clean.endsWith('==')) bufferLength -= 2;
  else if (clean.endsWith('=')) bufferLength -= 1;

  const bytes = new Uint8Array(Math.max(0, Math.floor(bufferLength)));
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const e1 = chars.indexOf(clean[i]);
    const e2 = chars.indexOf(clean[i + 1]);
    const e3 = chars.indexOf(clean[i + 2]);
    const e4 = chars.indexOf(clean[i + 3]);

    const c1 = (e1 << 2) | (e2 >> 4);
    const c2 = ((e2 & 15) << 4) | (e3 >> 2);
    const c3 = ((e3 & 3) << 6) | e4;

    if (p < bytes.length) bytes[p++] = c1;
    if (e3 !== -1 && p < bytes.length) bytes[p++] = c2;
    if (e4 !== -1 && p < bytes.length) bytes[p++] = c3;
  }
  return bytes;
}
