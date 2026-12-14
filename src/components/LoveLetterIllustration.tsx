export function LoveLetterIllustration({
  recipientName = "YOU",
  className = "",
}: {
  recipientName?: string;
  className?: string;
}) {
  return (
    <svg
      className={`love-letter ${className}`}
      viewBox="0 0 380 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <filter id="letter-shadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#6e201c" floodOpacity="0.25" />
        </filter>
        <linearGradient id="letter-paper" x1="120" y1="60" x2="300" y2="240" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fffaf0" />
          <stop offset="1" stopColor="#f7ead8" />
        </linearGradient>
      </defs>

      <circle cx="192" cy="151" r="126" fill="#fff6e9" fillOpacity="0.08" />
      <circle cx="192" cy="151" r="105" stroke="#fff6e9" strokeOpacity="0.18" strokeDasharray="2 8" />

      <g opacity="0.75">
        <path d="M56 72c14-8 21-16 24-29" stroke="#ffe5c4" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="2 5" />
        <path d="M67 84c9-3 15-8 19-15" stroke="#ffe5c4" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M315 48l2.7 7.3L325 58l-7.3 2.7L315 68l-2.7-7.3L305 58l7.3-2.7L315 48Z" fill="#ffe3b9" fillOpacity="0.8" />
        <path d="M341 118c8 1 13 5 16 12" stroke="#ffe5c4" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      <g filter="url(#letter-shadow)" transform="rotate(-4 196 160)">
        <rect x="83" y="116" width="244" height="135" rx="7" fill="#eed8bf" />
        <path d="M83 116h244v135H83z" fill="#e8cdb0" fillOpacity="0.25" />
        <g transform="translate(111 57) rotate(4 100 100)">
          <rect width="184" height="155" rx="5" fill="url(#letter-paper)" />
          <path d="M0 16C44 30 140 30 184 16" stroke="#e8d6c1" strokeWidth="1" />
          <text x="20" y="42" fill="#b05b50" fontSize="9" letterSpacing="2.2" fontFamily="Cormorant Garamond, serif">
            FOR MY FAVOURITE PERSON
          </text>
          <text x="20" y="77" fill="#4a3b33" fontSize="25" fontFamily="STKaiti, KaiTi, serif">
            见字如面
          </text>
          <path d="M21 94h138M21 105h117M21 116h86" stroke="#d8c5b2" strokeWidth="1.4" strokeLinecap="round" />
          <text x="20" y="145" fill="#9b8374" fontSize="10" fontFamily="Cormorant Garamond, serif" letterSpacing="1.7">
            {recipientName ? `TO: ${recipientName.toUpperCase()}` : "TO: YOU"}
          </text>
          <path d="M150 133c4-7 15-5 15 3 0 7-10 12-15 16-5-4-15-9-15-16 0-8 11-10 15-3Z" fill="#c56658" />
          <g transform="translate(139 17) rotate(3)">
            <rect width="50" height="60" rx="3" fill="#f2d9cb" stroke="#c47a6b" strokeOpacity="0.8" strokeDasharray="2 3" />
            <rect x="5" y="5" width="40" height="50" rx="2" stroke="#c47a6b" strokeOpacity="0.5" />
            <path d="M25 21c3-5 11-4 11 2 0 5-7 8-11 12-4-4-11-7-11-12 0-6 8-7 11-2Z" fill="#b95d50" opacity="0.75" />
            <text x="25" y="46" textAnchor="middle" fill="#9b574b" fontSize="6" letterSpacing="1.2" fontFamily="Cormorant Garamond, serif">
              WITH LOVE
            </text>
          </g>
        </g>
        <path d="M84 154L205 234 326 154v96a8 8 0 0 1-8 8H92a8 8 0 0 1-8-8v-96Z" fill="#f5e4d0" />
        <path d="M84 250v-95l121 79 121-79v95a8 8 0 0 1-8 8H92a8 8 0 0 1-8-8Z" stroke="#d8baa0" strokeWidth="1.2" />
        <path d="M84 250l92-76M327 250l-92-76" stroke="#dfc5ac" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="205" cy="234" r="29" fill="#b95347" />
        <circle cx="205" cy="234" r="23" stroke="#f4cfbd" strokeOpacity="0.55" strokeDasharray="1.5 4" />
        <path d="M205 223c3.7-6.4 13.7-4.7 13.7 2.6 0 6.4-9.3 11.4-13.7 15.4-4.4-4-13.7-9-13.7-15.4 0-7.3 10-9 13.7-2.6Z" fill="#ffe8d7" />
      </g>

      <g transform="translate(48 211) rotate(-9)">
        <circle cx="0" cy="0" r="25" stroke="#ffe4ca" strokeWidth="1.1" strokeOpacity="0.65" strokeDasharray="2 4" />
        <text x="0" y="-2" textAnchor="middle" fill="#ffe4ca" fontSize="7" letterSpacing="1.4" fontFamily="Cormorant Garamond, serif" opacity="0.9">
          SEALED
        </text>
        <text x="0" y="9" textAnchor="middle" fill="#ffe4ca" fontSize="7" letterSpacing="1.4" fontFamily="Cormorant Garamond, serif" opacity="0.9">
          WITH LOVE
        </text>
      </g>

      <g opacity="0.65" stroke="#ffe4ca" strokeWidth="1.2" strokeLinecap="round">
        <path d="M325 237c11-7 17-7 27 0" />
        <path d="M332 246c8-4 12-4 18 0" />
      </g>
    </svg>
  );
}
