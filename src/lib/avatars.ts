export interface AvatarTone {
  badgeClass: string;
  softBgClass: string;
}

// Cohesive purple-anchored palette with crisp contrast (>= 4.5:1)
const AVATAR_TONES: AvatarTone[] = [
  {
    badgeClass: 'bg-violet-600 text-white',
    softBgClass: 'bg-violet-100 text-violet-900',
  },
  {
    badgeClass: 'bg-fuchsia-600 text-white',
    softBgClass: 'bg-fuchsia-100 text-fuchsia-900',
  },
  {
    badgeClass: 'bg-indigo-600 text-white',
    softBgClass: 'bg-indigo-100 text-indigo-900',
  },
  {
    badgeClass: 'bg-purple-700 text-white',
    softBgClass: 'bg-purple-100 text-purple-900',
  },
  {
    badgeClass: 'bg-rose-600 text-white',
    softBgClass: 'bg-rose-100 text-rose-900',
  },
  {
    badgeClass: 'bg-slate-700 text-white',
    softBgClass: 'bg-slate-200 text-slate-900',
  },
  {
    badgeClass: 'bg-violet-800 text-white',
    softBgClass: 'bg-violet-200 text-violet-950',
  },
  {
    badgeClass: 'bg-pink-600 text-white',
    softBgClass: 'bg-pink-100 text-pink-900',
  },
];

export function getInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const chars = Array.from(trimmed);
  return chars[0].toUpperCase();
}

export function getAvatarTone(seed: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
