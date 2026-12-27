import { useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * GPU-accelerated 3D perspective tilt container with soft specular highlight.
 * Automatically disables tilt when prefers-reduced-motion is enabled.
 */
export function TiltCard({ children, className = '', maxTilt = 6, disabled = false }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const [style, setStyle] = useState({
    transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)',
    glowX: '50%',
    glowY: '50%',
    active: false,
  });

  if (disabled || prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - py) * maxTilt * 2;
    setStyle({
      transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01,1.01,1.01)`,
      glowX: `${(px * 100).toFixed(1)}%`,
      glowY: `${(py * 100).toFixed(1)}%`,
      active: true,
    });
  };

  const handleLeave = () => {
    setStyle({
      transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)',
      glowX: '50%',
      glowY: '50%',
      active: false,
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: style.transform,
        transition: style.active ? 'transform 100ms ease-out' : 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative will-change-transform ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: style.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${style.glowX} ${style.glowY}, rgba(255, 104, 69, 0.14), transparent 65%)`,
        }}
      />
      {children}
    </div>
  );
}
