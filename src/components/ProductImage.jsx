import { useState } from 'react';

function SneakerVectorIllustration({ variant = 'salomon-xt6', alt }) {
  const isTrail = variant.includes('salomon');
  const accent = isTrail ? '#3f3f46' : '#b45309';
  const upper = isTrail ? '#e4e4e7' : '#f5f5f4';
  const sole = isTrail ? '#18181b' : '#a16207';

  return (
    <svg
      viewBox="0 0 400 300"
      className="h-full w-full p-6"
      role="img"
      aria-label={alt || 'Sneaker studio silhouette'}
    >
      <ellipse cx="200" cy="238" rx="138" ry="12" fill="#d4d4d8" opacity="0.55" />
      <path
        d="M66 196c8-30 34-54 58-74 20-16 32-38 44-46 10-7 22-4 32 10 18 24 44 36 78 44 26 6 52 16 60 36 5 12 2 28-8 38H66v-8z"
        fill={upper}
        stroke="#27272a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M116 146c22 14 48 24 82 24 24 0 50-8 72-18"
        fill="none"
        stroke={accent}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M158 92l24 24M172 86l24 24M186 80l22 22"
        stroke="#27272a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M64 204h268c8 0 12 8 10 16-2 10-12 16-26 16H82c-14 0-22-8-22-18 0-8 2-14 4-14z"
        fill={sole}
      />
      <path
        d="M78 214h244"
        stroke="#ffffff"
        strokeWidth="2"
        strokeDasharray={isTrail ? '10 6' : 'none'}
        opacity="0.65"
      />
    </svg>
  );
}

/**
 * ProductImage enforces our zero-broken-image guarantee across generated assets,
 * uploaded product images, external URLs, and vector illustrations.
 */
export default function ProductImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || src.startsWith('svg://') || failed) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-zinc-100 ${className}`}>
        <SneakerVectorIllustration variant={src || 'default'} alt={alt} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
