const BOOK_THEMES_BY_ISBN = {
  // Fiction
  '9780061120084': {
    bgTop: '#1b3a2f',
    bgBottom: '#0f241d',
    accent: '#eab308',
    motif: 'bird',
  }, // To Kill a Mockingbird
  '9780451524935': {
    bgTop: '#7f1d1d',
    bgBottom: '#1c1917',
    accent: '#f87171',
    motif: 'eye',
  }, // 1984
  '9780743273565': {
    bgTop: '#0f172a',
    bgBottom: '#1e293b',
    accent: '#fbbf24',
    motif: 'deco',
  }, // The Great Gatsby
  '9781400033416': {
    bgTop: '#4c1d4b',
    bgBottom: '#2a1029',
    accent: '#fda4af',
    motif: 'blossom',
  }, // Beloved

  // Science Fiction
  '9780441172719': {
    bgTop: '#9a3412',
    bgBottom: '#431407',
    accent: '#fdba74',
    motif: 'dune',
  }, // Dune
  '9780441569595': {
    bgTop: '#1e1b4b',
    bgBottom: '#090d16',
    accent: '#22d3ee',
    motif: 'cyber',
  }, // Neuromancer
  '9780441478125': {
    bgTop: '#1e3a5f',
    bgBottom: '#0f172a',
    accent: '#bae6fd',
    motif: 'winter',
  }, // The Left Hand of Darkness

  // Non-Fiction
  '9780062316097': {
    bgTop: '#78350f',
    bgBottom: '#292524',
    accent: '#fcd34d',
    motif: 'horizon',
  }, // Sapiens
  '9780399590504': {
    bgTop: '#365314',
    bgBottom: '#1a2e05',
    accent: '#bef264',
    motif: 'peaks',
  }, // Educated
  '9780374533557': {
    bgTop: '#1e40af',
    bgBottom: '#172554',
    accent: '#fb923c',
    motif: 'dual',
  }, // Thinking, Fast and Slow

  // Mystery & Thriller
  '9780062693662': {
    bgTop: '#581c2c',
    bgBottom: '#1f1218',
    accent: '#f59e0b',
    motif: 'train',
  }, // Murder on the Orient Express
  '9780307454546': {
    bgTop: '#18181b',
    bgBottom: '#09090b',
    accent: '#f43f5e',
    motif: 'dragon',
  }, // The Girl with the Dragon Tattoo
  '9780307588371': {
    bgTop: '#334155',
    bgBottom: '#0f172a',
    accent: '#fda4af',
    motif: 'mirror',
  }, // Gone Girl

  // Computer Science
  '9780132350884': {
    bgTop: '#064e3b',
    bgBottom: '#022c22',
    accent: '#34d399',
    motif: 'code',
  }, // Clean Code
  '9781449373320': {
    bgTop: '#1d4ed8',
    bgBottom: '#0f172a',
    accent: '#fb7185',
    motif: 'nodes',
  }, // Designing Data-Intensive Applications
  '9780135957059': {
    bgTop: '#115e59',
    bgBottom: '#042f2e',
    accent: '#fbbf24',
    motif: 'craft',
  }, // The Pragmatic Programmer
};

const GENRE_FALLBACK_THEMES = {
  fiction: {
    bgTop: '#3b2f63',
    bgBottom: '#1e1633',
    accent: '#e9d5ff',
    motif: 'bookmark',
  },
  'science fiction': {
    bgTop: '#0f3460',
    bgBottom: '#09192f',
    accent: '#38bdf8',
    motif: 'orbit',
  },
  'non-fiction': {
    bgTop: '#5c3a21',
    bgBottom: '#2d1a0d',
    accent: '#fde68a',
    motif: 'horizon',
  },
  'mystery & thriller': {
    bgTop: '#3f1d2b',
    bgBottom: '#1a0c12',
    accent: '#fda4af',
    motif: 'mirror',
  },
  'computer science': {
    bgTop: '#0f4c5c',
    bgBottom: '#07222b',
    accent: '#5eead4',
    motif: 'code',
  },
};

const DEFAULT_FALLBACK_PALETTES = [
  { bgTop: '#1e3a8a', bgBottom: '#0f172a', accent: '#93c5fd', motif: 'bookmark' },
  { bgTop: '#1e3a5f', bgBottom: '#0f1d30', accent: '#7dd3fc', motif: 'bookmark' },
  { bgTop: '#2d4a3e', bgBottom: '#15241e', accent: '#a7f3d0', motif: 'bookmark' },
  { bgTop: '#3b2f63', bgBottom: '#1e1633', accent: '#e9d5ff', motif: 'bookmark' },
];

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function hashString(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function wrapTitle(title, maxChars = 19, maxLines = 3) {
  const words = String(title || 'Untitled Book').trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current =
        word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] =
        last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
    }
  }

  return lines;
}

function renderMotif(motif, accent) {
  switch (motif) {
    case 'bird':
      return `
        <circle cx="176" cy="74" r="24" fill="${accent}" fill-opacity="0.16" />
        <path d="M150 82 C164 62, 184 62, 198 72 C188 74, 182 80, 176 90 C168 84, 158 84, 150 82 Z" fill="${accent}" fill-opacity="0.88" />
        <path d="M132 96 Q175 88 214 96" stroke="${accent}" stroke-width="2" stroke-opacity="0.55" fill="none" />`;
    case 'eye':
      return `
        <path d="M132 76 Q176 44 220 76 Q176 108 132 76 Z" fill="none" stroke="${accent}" stroke-width="2.5" />
        <circle cx="176" cy="76" r="14" fill="${accent}" fill-opacity="0.25" stroke="${accent}" stroke-width="2" />
        <circle cx="176" cy="76" r="5" fill="${accent}" />`;
    case 'deco':
      return `
        <path d="M140 98 A36 36 0 0 1 212 98" fill="none" stroke="${accent}" stroke-width="2.2" />
        <path d="M152 98 A24 24 0 0 1 200 98" fill="none" stroke="${accent}" stroke-width="1.6" />
        <line x1="176" y1="54" x2="176" y2="98" stroke="${accent}" stroke-width="1.8" />
        <line x1="146" y1="68" x2="176" y2="98" stroke="${accent}" stroke-width="1.4" stroke-opacity="0.7" />
        <line x1="206" y1="68" x2="176" y2="98" stroke="${accent}" stroke-width="1.4" stroke-opacity="0.7" />`;
    case 'blossom':
      return `
        <circle cx="176" cy="74" r="10" fill="${accent}" />
        <circle cx="176" cy="56" r="10" fill="${accent}" fill-opacity="0.35" />
        <circle cx="192" cy="68" r="10" fill="${accent}" fill-opacity="0.35" />
        <circle cx="186" cy="86" r="10" fill="${accent}" fill-opacity="0.35" />
        <circle cx="166" cy="86" r="10" fill="${accent}" fill-opacity="0.35" />
        <circle cx="160" cy="68" r="10" fill="${accent}" fill-opacity="0.35" />`;
    case 'dune':
      return `
        <circle cx="152" cy="58" r="11" fill="${accent}" fill-opacity="0.9" />
        <circle cx="184" cy="52" r="7" fill="${accent}" fill-opacity="0.6" />
        <path d="M126 98 Q158 70 190 90 T228 96 L228 106 L126 106 Z" fill="${accent}" fill-opacity="0.35" />
        <path d="M126 102 Q170 78 228 102" stroke="${accent}" stroke-width="2" fill="none" />`;
    case 'cyber':
      return `
        <rect x="142" y="50" width="68" height="48" rx="4" fill="none" stroke="${accent}" stroke-width="1.8" stroke-opacity="0.75" />
        <line x1="142" y1="66" x2="210" y2="66" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.5" />
        <line x1="142" y1="82" x2="210" y2="82" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.5" />
        <line x1="164" y1="50" x2="164" y2="98" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.5" />
        <line x1="188" y1="50" x2="188" y2="98" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.5" />
        <circle cx="188" cy="66" r="4" fill="${accent}" />`;
    case 'winter':
      return `
        <circle cx="166" cy="74" r="18" fill="${accent}" fill-opacity="0.28" />
        <circle cx="188" cy="74" r="18" fill="none" stroke="${accent}" stroke-width="2" />
        <line x1="138" y1="98" x2="214" y2="98" stroke="${accent}" stroke-width="1.8" stroke-opacity="0.6" />`;
    case 'horizon':
      return `
        <circle cx="176" cy="78" r="18" fill="${accent}" fill-opacity="0.22" />
        <path d="M134 94 L164 64 L182 80 L196 68 L218 94 Z" fill="${accent}" fill-opacity="0.65" />`;
    case 'peaks':
      return `
        <path d="M134 98 L166 52 L196 98 Z" fill="${accent}" fill-opacity="0.38" stroke="${accent}" stroke-width="2" />
        <path d="M166 98 L194 60 L220 98 Z" fill="${accent}" fill-opacity="0.58" />`;
    case 'dual':
      return `
        <circle cx="162" cy="74" r="18" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="2" />
        <circle cx="190" cy="74" r="18" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="2" />`;
    case 'train':
      return `
        <rect x="142" y="58" width="68" height="28" rx="6" fill="${accent}" fill-opacity="0.25" stroke="${accent}" stroke-width="2" />
        <circle cx="156" cy="92" r="5" fill="${accent}" />
        <circle cx="176" cy="92" r="5" fill="${accent}" />
        <circle cx="196" cy="92" r="5" fill="${accent}" />
        <line x1="134" y1="99" x2="218" y2="99" stroke="${accent}" stroke-width="1.8" />`;
    case 'dragon':
      return `
        <path d="M150 92 C148 64, 174 48, 198 58 C186 64, 184 74, 196 84 C178 82, 166 90, 150 92 Z" fill="${accent}" fill-opacity="0.8" />
        <circle cx="182" cy="60" r="2.5" fill="#ffffff" />`;
    case 'mirror':
      return `
        <polygon points="176,48 206,74 176,100 146,74" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="2" />
        <line x1="158" y1="58" x2="192" y2="92" stroke="${accent}" stroke-width="2" />`;
    case 'code':
      return `
        <text x="176" y="84" text-anchor="middle" fill="${accent}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="34" font-weight="700">{ }</text>`;
    case 'nodes':
      return `
        <line x1="150" y1="62" x2="202" y2="62" stroke="${accent}" stroke-width="2" stroke-opacity="0.65" />
        <line x1="150" y1="62" x2="176" y2="92" stroke="${accent}" stroke-width="2" stroke-opacity="0.65" />
        <line x1="202" y1="62" x2="176" y2="92" stroke="${accent}" stroke-width="2" stroke-opacity="0.65" />
        <circle cx="150" cy="62" r="7" fill="${accent}" />
        <circle cx="202" cy="62" r="7" fill="${accent}" />
        <circle cx="176" cy="92" r="7" fill="${accent}" />`;
    case 'craft':
      return `
        <circle cx="176" cy="74" r="18" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="7 5" />
        <circle cx="176" cy="74" r="7" fill="${accent}" />`;
    case 'orbit':
      return `
        <ellipse cx="176" cy="74" rx="34" ry="13" transform="rotate(-20 176 74)" fill="none" stroke="${accent}" stroke-width="2" />
        <circle cx="176" cy="74" r="10" fill="${accent}" fill-opacity="0.85" />`;
    case 'bookmark':
    default:
      return `
        <path d="M160 52 H192 V98 L176 86 L160 98 Z" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="2" />`;
  }
}

export function resolveBookCoverTheme(book) {
  const isbn = String(book?.isbn || '').replaceAll('-', '').trim();
  if (isbn && BOOK_THEMES_BY_ISBN[isbn]) {
    return BOOK_THEMES_BY_ISBN[isbn];
  }

  const genreKey = String(book?.genre?.name || '').trim().toLowerCase();
  if (genreKey && GENRE_FALLBACK_THEMES[genreKey]) {
    return GENRE_FALLBACK_THEMES[genreKey];
  }

  const seed = `${book?.title || ''}:${book?.author || ''}:${isbn}`;
  const idx = hashString(seed) % DEFAULT_FALLBACK_PALETTES.length;
  return DEFAULT_FALLBACK_PALETTES[idx];
}

export function getBookCoverData(book) {
  const theme = resolveBookCoverTheme(book);
  const titleLines = wrapTitle(book?.title);
  const author = String(book?.author || 'Library Collection');
  const yearLabel =
    book?.publishedYear !== null && book?.publishedYear !== undefined
      ? String(book.publishedYear)
      : '';
  const genreLabel = String(book?.genre?.name || 'Catalog');

  return {
    theme,
    titleLines,
    author,
    yearLabel,
    genreLabel,
  };
}

/**
 * Builds a deterministic, first-party data-URI SVG cover illustration for a book.
 * Safe under strict `img-src 'self' data:` Content Security Policy.
 */
export function buildBookCoverDataUri(book) {
  const theme = resolveBookCoverTheme(book);
  const titleLines = wrapTitle(book?.title);
  const author = escapeXml(book?.author || 'Library Collection');
  const yearLabel =
    book?.publishedYear !== null && book?.publishedYear !== undefined
      ? escapeXml(String(book.publishedYear))
      : '';
  const genreLabel = escapeXml(book?.genre?.name || 'Catalog');

  const titleStartY = 148;
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="176" y="${titleStartY + index * 24}" text-anchor="middle" fill="#ffffff" font-family="Georgia, 'Times New Roman', serif" font-size="19" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 260" role="img" aria-label="${escapeXml(book?.title || 'Book cover')}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.bgTop}" />
      <stop offset="100%" stop-color="${theme.bgBottom}" />
    </linearGradient>
  </defs>
  <rect width="320" height="260" rx="10" fill="url(#bg)" />
  <rect x="0" y="0" width="24" height="260" fill="#000000" fill-opacity="0.24" />
  <line x1="25" y1="0" x2="25" y2="260" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5" />
  <rect x="34" y="14" width="272" height="232" rx="6" fill="none" stroke="${theme.accent}" stroke-opacity="0.45" stroke-width="1.4" />
  <text x="176" y="34" text-anchor="middle" fill="${theme.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="700" letter-spacing="1.6">${genreLabel.toUpperCase()}</text>
  ${renderMotif(theme.motif, theme.accent)}
  <line x1="76" y1="118" x2="276" y2="118" stroke="${theme.accent}" stroke-opacity="0.35" stroke-width="1" />
  ${titleSvg}
  <text x="176" y="226" text-anchor="middle" fill="#e2e8f0" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="500">${author}</text>
  ${yearLabel ? `<text x="294" y="240" text-anchor="end" fill="${theme.accent}" fill-opacity="0.8" font-family="ui-monospace, Menlo, monospace" font-size="10">${yearLabel}</text>` : ''}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
