import { useState } from 'react';

export default function Avatar({ src, name, className = 'avatar' }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    const initials = (name || '?')
      .split(/[\s_-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    return <div className={`${className} avatar-fallback`}>{initials}</div>;
  }
  return <img className={className} src={src} alt="" onError={() => setFailed(true)} />;
}
