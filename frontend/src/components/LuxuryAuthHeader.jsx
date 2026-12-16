import React from 'react';

export const LuxuryMonogram = () => (
  <div className="luxury-auth-brand-badge" title="Salon Moods">
    <svg width="46" height="46" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f7d988" />
          <stop offset="50%" stopColor="#e5b642" />
          <stop offset="100%" stopColor="#b68925" />
        </linearGradient>
      </defs>

      {/* Elegant circular laurel / foliage border */}
      <circle cx="50" cy="50" r="42" stroke="url(#goldGradient)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
      <circle cx="50" cy="50" r="38" stroke="url(#goldGradient)" strokeWidth="0.75" opacity="0.8" />

      {/* Decorative leaf accents top and bottom */}
      <path d="M50 8 C48 13, 52 13, 50 16 C48 13, 52 13, 50 8 Z" fill="url(#goldGradient)" />
      <path d="M50 92 C48 87, 52 87, 50 84 C48 87, 52 87, 50 92 Z" fill="url(#goldGradient)" />
      <path d="M8 50 C13 48, 13 52, 16 50 C13 48, 13 52, 8 50 Z" fill="url(#goldGradient)" />
      <path d="M92 50 C87 48, 87 52, 84 50 C87 48, 87 52, 92 50 Z" fill="url(#goldGradient)" />

      {/* Interlocking Monogram: S and M */}
      <text
        x="42"
        y="57"
        fill="url(#goldGradient)"
        fontSize="34"
        fontFamily="'Cormorant Garamond', 'Playfair Display', Georgia, serif"
        fontStyle="italic"
        fontWeight="600"
        textAnchor="middle"
      >
        S
      </text>
      <text
        x="58"
        y="59"
        fill="url(#goldGradient)"
        fontSize="34"
        fontFamily="'Cormorant Garamond', 'Playfair Display', Georgia, serif"
        fontStyle="italic"
        fontWeight="600"
        textAnchor="middle"
        opacity="0.95"
      >
        M
      </text>

      {/* Tiny Subtext */}
      <text
        x="50"
        y="75"
        fill="url(#goldGradient)"
        fontSize="6.5"
        fontFamily="'Montserrat', sans-serif"
        letterSpacing="2"
        fontWeight="500"
        textAnchor="middle"
        opacity="0.85"
      >
        SALON MOODS
      </text>
    </svg>
  </div>
);

export const LuxuryAuthHeader = ({ subtitle = "Experience bespoke beauty & tranquil indulgence. Begin your journey." }) => {
  return (
    <>
      <LuxuryMonogram />

      <h1 className="luxury-auth-title">
        SALON MOODS
      </h1>

      <div className="luxury-auth-divider">
        <span className="divider-line" />
        <span className="divider-leaf">✦</span>
        <span className="divider-line" />
      </div>

      <p className="luxury-auth-subtitle">
        {subtitle}
      </p>
    </>
  );
};

export const LuxuryAuthFooter = ({ isLogin = true }) => {
  return (
    <div className="luxury-auth-bottom">
      <div className="luxury-switch-link">
        {isLogin ? (
          <>
            Don't have an account? <a href="/register">Create Account &gt;</a>
          </>
        ) : (
          <>
            Already have an account? <a href="/login">Sign In &gt;</a>
          </>
        )}
      </div>

      <div className="luxury-encryption-badge">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="me-1">
          <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
        </svg>
        256-Bit Encrypted Sanctuary
      </div>

      <p className="luxury-cities-line">
        Paris • Milan • New York
      </p>
    </div>
  );
};
