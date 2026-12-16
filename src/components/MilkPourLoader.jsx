import React from 'react';

/**
 * Animated SVG milk pouring into glass loader, framed inside a 16:9 spatial container.
 */
export default function MilkPourLoader({
  label = 'Pouring Fresh Dairy Data...',
  compact = false,
}) {
  return (
    <div className="flex flex-col items-center justify-center">
      <div
        className={`relative aspect-video w-full overflow-hidden rounded-[1.75rem] border border-white/30 shadow-[0_24px_60px_-14px_rgba(7,16,20,0.45)] ${
          compact ? 'max-w-[380px]' : 'max-w-[460px]'
        }`}
      >
        <svg
          className="pour"
          viewBox="0 0 800 450"
          preserveAspectRatio="xMidYMid slice"
          width="100%"
          height="100%"
          role="img"
          aria-label="Milk pouring into a glass"
          style={{ position: 'absolute', inset: 0, display: 'block' }}
        >
          <defs>
            <radialGradient id="pour-bg" cx="50%" cy="40%" r="65%">
              <stop offset="0" stopColor="#21414a" />
              <stop offset="1" stopColor="#071014" />
            </radialGradient>
            <linearGradient id="pour-milk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#dbe5e0" />
            </linearGradient>
            <linearGradient id="pour-stream" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#c9d6d0" />
              <stop offset=".35" stopColor="#ffffff" />
              <stop offset=".7" stopColor="#eef4f0" />
              <stop offset="1" stopColor="#bccac3" />
            </linearGradient>
            <linearGradient id="pour-round" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#05161c" stopOpacity=".42" />
              <stop offset=".28" stopColor="#05161c" stopOpacity="0" />
              <stop offset=".72" stopColor="#05161c" stopOpacity="0" />
              <stop offset="1" stopColor="#05161c" stopOpacity=".42" />
            </linearGradient>
            <linearGradient id="pour-glass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity=".14" />
              <stop offset=".5" stopColor="#fff" stopOpacity=".03" />
              <stop offset="1" stopColor="#fff" stopOpacity=".1" />
            </linearGradient>
            <clipPath id="pour-clip">
              <path d="M336 205 L464 205 L451 402 Q449 409 442 409 L358 409 Q351 409 349 402 Z" />
            </clipPath>
          </defs>

          <rect width="800" height="450" fill="url(#pour-bg)" />
          <ellipse cx="400" cy="420" rx="135" ry="13" fill="#000" opacity=".5" />

          <g className="scene">
            <path
              d="M328 198 L472 198 L457 404 Q455 416 443 416 L357 416 Q345 416 343 404 Z"
              fill="url(#pour-glass)"
            />

            <g clipPath="url(#pour-clip)">
              <g transform="translate(0 205)">
                <g className="lvl">
                  <g className="w2">
                    <path
                      d="M0 0 q50 -9 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 V260 H0 Z"
                      fill="#b9c9c2"
                    />
                  </g>
                  <g className="w1">
                    <path
                      d="M0 0 q50 -9 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 V260 H0 Z"
                      fill="url(#pour-milk)"
                    />
                  </g>
                  <g className="spl">
                    <ellipse
                      className="rip"
                      cx="400"
                      cy="0"
                      rx="34"
                      ry="4.5"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                      style={{ '--d': '0s' }}
                    />
                    <ellipse
                      className="rip"
                      cx="400"
                      cy="0"
                      rx="34"
                      ry="4.5"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                      style={{ '--d': '.4s' }}
                    />
                    <ellipse
                      className="rip"
                      cx="400"
                      cy="0"
                      rx="34"
                      ry="4.5"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                      style={{ '--d': '.8s' }}
                    />
                  </g>
                </g>
              </g>
              <rect x="330" y="200" width="140" height="215" fill="url(#pour-round)" />
            </g>

            <g className="reach">
              <g className="cut">
                <g className="sway">
                  <path
                    d="M388 -6 Q392 150 394 404 H406 Q408 150 412 -6 Z"
                    fill="url(#pour-stream)"
                  />
                </g>
              </g>
            </g>

            <path
              d="M328 198 L472 198 L457 404 Q455 416 443 416 L357 416 Q345 416 343 404 Z"
              fill="none"
              stroke="#e8f1ed"
              strokeOpacity=".6"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M344 214 L353 392"
              stroke="#fff"
              strokeOpacity=".38"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M457 236 L451 330"
              stroke="#fff"
              strokeOpacity=".16"
              strokeWidth="2"
              strokeLinecap="round"
            />

            <g transform="translate(0 205)">
              <g className="lvl">
                <g className="spl" fill="#f4f8f5">
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="3.4"
                    style={{ '--x': '-30px', '--h': 40, '--d': '0s' }}
                  />
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="2.6"
                    style={{ '--x': '26px', '--h': 48, '--d': '.14s' }}
                  />
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="3"
                    style={{ '--x': '-16px', '--h': 56, '--d': '.31s' }}
                  />
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="2.2"
                    style={{ '--x': '38px', '--h': 32, '--d': '.47s' }}
                  />
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="2.8"
                    style={{ '--x': '-40px', '--h': 28, '--d': '.62s' }}
                  />
                  <circle
                    className="dr"
                    cx="400"
                    cy="-3"
                    r="2.4"
                    style={{ '--x': '14px', '--h': 62, '--d': '.76s' }}
                  />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>

      {label && (
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.26em] text-[#8D1319]">
          {label}
        </p>
      )}
    </div>
  );
}
