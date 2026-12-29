/** Decorative compass behind the home hero: a slowly turning tick ring and fixed N, E, S, W axes. */
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

export function Compass() {
  return (
    <div className="qp-compass" aria-hidden="true">
      <svg className="qp-compass-ring" viewBox="0 0 600 600" fill="none" stroke="currentColor">
        <circle cx="300" cy="300" r="292" strokeWidth="1" />
        <circle cx="300" cy="300" r="214" strokeWidth="0.6" strokeDasharray="2 8" />
        {TICKS.map((deg) => {
          const major = deg % 30 === 0;
          return (
            <line
              key={deg}
              x1="300"
              y1="8"
              x2="300"
              y2={major ? 34 : 20}
              strokeWidth={major ? 1.2 : 0.7}
              transform={`rotate(${deg} 300 300)`}
            />
          );
        })}
      </svg>
      <svg className="qp-compass-axes" viewBox="0 0 600 600" fill="none" stroke="currentColor">
        <line x1="300" y1="86" x2="300" y2="514" strokeWidth="0.6" />
        <line x1="86" y1="300" x2="514" y2="300" strokeWidth="0.6" />
        <g fill="currentColor" stroke="none" fontSize="16" textAnchor="middle" dominantBaseline="middle">
          <text x="300" y="66">N</text>
          <text x="534" y="300">E</text>
          <text x="300" y="534">S</text>
          <text x="66" y="300">W</text>
        </g>
      </svg>
    </div>
  );
}
