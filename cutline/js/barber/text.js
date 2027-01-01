export const text = (v) => (typeof v === 'string' ? v.trim() : '');
export const lower = (v) => text(v).toLowerCase();
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const cm = (v) => `${Math.round(v * 2) / 2} cm`;
