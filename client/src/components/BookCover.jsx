import { useId } from 'react';
import { getBookCoverData } from '../utils/bookCover';

function CoverMotif({ motif, accent }) {
  switch (motif) {
    case 'bird':
      return (
        <>
          <circle cx="176" cy="74" r="24" fill={accent} fillOpacity="0.16" />
          <path
            d="M150 82 C164 62, 184 62, 198 72 C188 74, 182 80, 176 90 C168 84, 158 84, 150 82 Z"
            fill={accent}
            fillOpacity="0.88"
          />
          <path
            d="M132 96 Q175 88 214 96"
            stroke={accent}
            strokeWidth="2"
            strokeOpacity="0.55"
            fill="none"
          />
        </>
      );
    case 'eye':
      return (
        <>
          <path
            d="M132 76 Q176 44 220 76 Q176 108 132 76 Z"
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
          />
          <circle
            cx="176"
            cy="76"
            r="14"
            fill={accent}
            fillOpacity="0.25"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx="176" cy="76" r="5" fill={accent} />
        </>
      );
    case 'deco':
      return (
        <>
          <path
            d="M140 98 A36 36 0 0 1 212 98"
            fill="none"
            stroke={accent}
            strokeWidth="2.2"
          />
          <path
            d="M152 98 A24 24 0 0 1 200 98"
            fill="none"
            stroke={accent}
            strokeWidth="1.6"
          />
          <line x1="176" y1="54" x2="176" y2="98" stroke={accent} strokeWidth="1.8" />
          <line
            x1="146"
            y1="68"
            x2="176"
            y2="98"
            stroke={accent}
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
          <line
            x1="206"
            y1="68"
            x2="176"
            y2="98"
            stroke={accent}
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
        </>
      );
    case 'blossom':
      return (
        <>
          <circle cx="176" cy="74" r="10" fill={accent} />
          <circle cx="176" cy="56" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="192" cy="68" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="186" cy="86" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="166" cy="86" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="160" cy="68" r="10" fill={accent} fillOpacity="0.35" />
        </>
      );
    case 'dune':
      return (
        <>
          <circle cx="152" cy="58" r="11" fill={accent} fillOpacity="0.9" />
          <circle cx="184" cy="52" r="7" fill={accent} fillOpacity="0.6" />
          <path
            d="M126 98 Q158 70 190 90 T228 96 L228 106 L126 106 Z"
            fill={accent}
            fillOpacity="0.35"
          />
          <path
            d="M126 102 Q170 78 228 102"
            stroke={accent}
            strokeWidth="2"
            fill="none"
          />
        </>
      );
    case 'cyber':
      return (
        <>
          <rect
            x="142"
            y="50"
            width="68"
            height="48"
            rx="4"
            fill="none"
            stroke={accent}
            strokeWidth="1.8"
            strokeOpacity="0.75"
          />
          <line
            x1="142"
            y1="66"
            x2="210"
            y2="66"
            stroke={accent}
            strokeWidth="1.2"
            strokeOpacity="0.5"
          />
          <line
            x1="142"
            y1="82"
            x2="210"
            y2="82"
            stroke={accent}
            strokeWidth="1.2"
            strokeOpacity="0.5"
          />
          <line
            x1="164"
            y1="50"
            x2="164"
            y2="98"
            stroke={accent}
            strokeWidth="1.2"
            strokeOpacity="0.5"
          />
          <line
            x1="188"
            y1="50"
            x2="188"
            y2="98"
            stroke={accent}
            strokeWidth="1.2"
            strokeOpacity="0.5"
          />
          <circle cx="188" cy="66" r="4" fill={accent} />
        </>
      );
    case 'winter':
      return (
        <>
          <circle cx="166" cy="74" r="18" fill={accent} fillOpacity="0.28" />
          <circle
            cx="188"
            cy="74"
            r="18"
            fill="none"
            stroke={accent}
            strokeWidth="2"
          />
          <line
            x1="138"
            y1="98"
            x2="214"
            y2="98"
            stroke={accent}
            strokeWidth="1.8"
            strokeOpacity="0.6"
          />
        </>
      );
    case 'horizon':
      return (
        <>
          <circle cx="176" cy="78" r="18" fill={accent} fillOpacity="0.22" />
          <path
            d="M134 94 L164 64 L182 80 L196 68 L218 94 Z"
            fill={accent}
            fillOpacity="0.65"
          />
        </>
      );
    case 'peaks':
      return (
        <>
          <path
            d="M134 98 L166 52 L196 98 Z"
            fill={accent}
            fillOpacity="0.38"
            stroke={accent}
            strokeWidth="2"
          />
          <path
            d="M166 98 L194 60 L220 98 Z"
            fill={accent}
            fillOpacity="0.58"
          />
        </>
      );
    case 'dual':
      return (
        <>
          <circle
            cx="162"
            cy="74"
            r="18"
            fill={accent}
            fillOpacity="0.28"
            stroke={accent}
            strokeWidth="2"
          />
          <circle
            cx="190"
            cy="74"
            r="18"
            fill="#ffffff"
            fillOpacity="0.16"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </>
      );
    case 'train':
      return (
        <>
          <rect
            x="142"
            y="58"
            width="68"
            height="28"
            rx="6"
            fill={accent}
            fillOpacity="0.25"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx="156" cy="92" r="5" fill={accent} />
          <circle cx="176" cy="92" r="5" fill={accent} />
          <circle cx="196" cy="92" r="5" fill={accent} />
          <line x1="134" y1="99" x2="218" y2="99" stroke={accent} strokeWidth="1.8" />
        </>
      );
    case 'dragon':
      return (
        <>
          <path
            d="M150 92 C148 64, 174 48, 198 58 C186 64, 184 74, 196 84 C178 82, 166 90, 150 92 Z"
            fill={accent}
            fillOpacity="0.8"
          />
          <circle cx="182" cy="60" r="2.5" fill="#ffffff" />
        </>
      );
    case 'mirror':
      return (
        <>
          <polygon
            points="176,48 206,74 176,100 146,74"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="2"
          />
          <line x1="158" y1="58" x2="192" y2="92" stroke={accent} strokeWidth="2" />
        </>
      );
    case 'code':
      return (
        <text
          x="176"
          y="84"
          textAnchor="middle"
          fill={accent}
          fontFamily="ui-monospace, Menlo, Consolas, monospace"
          fontSize="34"
          fontWeight="700"
        >
          {'{ }'}
        </text>
      );
    case 'nodes':
      return (
        <>
          <line
            x1="150"
            y1="62"
            x2="202"
            y2="62"
            stroke={accent}
            strokeWidth="2"
            strokeOpacity="0.65"
          />
          <line
            x1="150"
            y1="62"
            x2="176"
            y2="92"
            stroke={accent}
            strokeWidth="2"
            strokeOpacity="0.65"
          />
          <line
            x1="202"
            y1="62"
            x2="176"
            y2="92"
            stroke={accent}
            strokeWidth="2"
            strokeOpacity="0.65"
          />
          <circle cx="150" cy="62" r="7" fill={accent} />
          <circle cx="202" cy="62" r="7" fill={accent} />
          <circle cx="176" cy="92" r="7" fill={accent} />
        </>
      );
    case 'craft':
      return (
        <>
          <circle
            cx="176"
            cy="74"
            r="18"
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeDasharray="7 5"
          />
          <circle cx="176" cy="74" r="7" fill={accent} />
        </>
      );
    case 'orbit':
      return (
        <>
          <ellipse
            cx="176"
            cy="74"
            rx="34"
            ry="13"
            transform="rotate(-20 176 74)"
            fill="none"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx="176" cy="74" r="10" fill={accent} fillOpacity="0.85" />
        </>
      );
    case 'bookmark':
    default:
      return (
        <path
          d="M160 52 H192 V98 L176 86 L160 98 Z"
          fill={accent}
          fillOpacity="0.28"
          stroke={accent}
          strokeWidth="2"
        />
      );
  }
}

export default function BookCover({ book, variant = 'card' }) {
  const gradientId = useId();
  const title = book?.title || 'Book';
  const authorSuffix = book?.author ? ` by ${book.author}` : '';
  const { theme, titleLines, author, yearLabel, genreLabel } =
    getBookCoverData(book);

  return (
    <div className={`book-cover-frame book-cover-${variant}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 320 260"
        className="book-cover-img"
        role="img"
        aria-label={`Cover art for ${title}${authorSuffix}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.bgTop} />
            <stop offset="100%" stopColor={theme.bgBottom} />
          </linearGradient>
        </defs>
        <rect width="320" height="260" rx="10" fill={`url(#${gradientId})`} />
        <rect x="0" y="0" width="24" height="260" fill="#000000" fillOpacity="0.24" />
        <line
          x1="25"
          y1="0"
          x2="25"
          y2="260"
          stroke="#ffffff"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />
        <rect
          x="34"
          y="14"
          width="272"
          height="232"
          rx="6"
          fill="none"
          stroke={theme.accent}
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <text
          x="176"
          y="34"
          textAnchor="middle"
          fill={theme.accent}
          fontFamily="system-ui, -apple-system, sans-serif"
          fontSize="10"
          fontWeight="700"
          letterSpacing="1.6"
        >
          {genreLabel.toUpperCase()}
        </text>
        <CoverMotif motif={theme.motif} accent={theme.accent} />
        <line
          x1="76"
          y1="118"
          x2="276"
          y2="118"
          stroke={theme.accent}
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        {titleLines.map((line, index) => (
          <text
            key={`${index}-${line}`}
            x="176"
            y={148 + index * 24}
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="19"
            fontWeight="700"
          >
            {line}
          </text>
        ))}
        <text
          x="176"
          y="226"
          textAnchor="middle"
          fill="#e2e8f0"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontSize="12"
          fontWeight="500"
        >
          {author}
        </text>
        {yearLabel && (
          <text
            x="294"
            y="240"
            textAnchor="end"
            fill={theme.accent}
            fillOpacity="0.85"
            fontFamily="ui-monospace, Menlo, monospace"
            fontSize="10"
          >
            {yearLabel}
          </text>
        )}
      </svg>
    </div>
  );
}
