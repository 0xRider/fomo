interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 32, className = "" }: LogoProps) {
  // Scale factor based on original 500x300 viewBox
  const scale = size / 300;
  const width = Math.round(500 * scale);
  const height = size;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 500 300"
      width={width}
      height={height}
      className={className}
    >
      <defs>
        <pattern
          id="scanlines"
          patternUnits="userSpaceOnUse"
          width="4"
          height="4"
        >
          <line
            x1="0"
            y1="0"
            x2="4"
            y2="0"
            stroke="#000000"
            strokeWidth="2"
            opacity="0.2"
          />
        </pattern>

        <linearGradient id="urgentGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ff4e00" stopOpacity="1" />
          <stop offset="100%" stopColor="#ff0000" stopOpacity="1" />
        </linearGradient>

        <linearGradient id="funTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffd700" stopOpacity="1" />
          <stop offset="100%" stopColor="#ff6600" stopOpacity="1" />
        </linearGradient>

        <filter id="softGlow" height="300%" width="300%" x="-75%" y="-75%">
          <feGaussianBlur stdDeviation="4" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <filter id="hardShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feOffset dx="6" dy="6" result="offset" />
          <feFlood floodColor="#000000" floodOpacity="0.5" result="color" />
          <feComposite in="color" in2="offset" operator="in" />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="100%" height="100%" fill="#1a1a1a" />
      <rect width="100%" height="100%" fill="url(#scanlines)" />

      <g transform="translate(250, 150)">
        <g transform="skewX(-5)" filter="url(#hardShadow)">
          <text
            x="-165"
            y="35"
            fontFamily="Verdana, sans-serif"
            fontWeight="900"
            fontSize="120"
            fill="url(#funTextGrad)"
            stroke="#000000"
            strokeWidth="12"
            strokeLinejoin="round"
            style={{ paintOrder: "stroke fill", letterSpacing: "-2px" }}
            textAnchor="middle"
          >
            F
          </text>

          <text
            x="5"
            y="35"
            fontFamily="Verdana, sans-serif"
            fontWeight="900"
            fontSize="120"
            fill="url(#funTextGrad)"
            stroke="#000000"
            strokeWidth="12"
            strokeLinejoin="round"
            style={{ paintOrder: "stroke fill", letterSpacing: "-2px" }}
            textAnchor="middle"
          >
            M
          </text>
        </g>

        <g transform="translate(-80, -10)">
          <circle
            cx="0"
            cy="0"
            r="42"
            fill="none"
            stroke="#333333"
            strokeWidth="14"
            transform="rotate(-90)"
          />
          <circle
            cx="0"
            cy="0"
            r="42"
            fill="none"
            stroke="url(#urgentGradient)"
            strokeWidth="14"
            strokeDasharray="35 230"
            strokeLinecap="round"
            filter="url(#softGlow)"
            transform="rotate(-90)"
          >
            <animate
              attributeName="stroke-width"
              values="14;18;14"
              dur="0.6s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="0" cy="0" r="6" fill="#ffffff" />
        </g>

        <g transform="translate(85, -10)">
          <circle
            cx="0"
            cy="0"
            r="42"
            fill="none"
            stroke="#333333"
            strokeWidth="14"
            transform="rotate(-90)"
          />
          <circle
            cx="0"
            cy="0"
            r="42"
            fill="none"
            stroke="url(#urgentGradient)"
            strokeWidth="14"
            strokeDasharray="130 135"
            strokeLinecap="round"
            filter="url(#softGlow)"
            transform="rotate(-90)"
          >
            <animate
              attributeName="stroke-width"
              values="14;16;14"
              dur="1.2s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="0" cy="0" r="6" fill="#ffffff" />
        </g>
      </g>
    </svg>
  );
}

export function LogoWithText({ className = "" }: { className?: string }) {
  return (
    <div className={`logo-container ${className}`}>
      <Logo size={36} />
      <span className="logo-text">FOMO</span>
    </div>
  );
}
