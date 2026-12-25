import { useId } from 'react';

/** La marca: la escena reducida a cuatro piezas (sol, monte, mar y arena). Es el mismo
 *  dibujo que `public/favicon.svg`; aquí va en línea, junto al título. Decorativa. */
export function Mark({ size = 34 }: { size?: number }) {
  const id = `mk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className="mark"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={id}>
        <rect width="32" height="32" rx="7.5" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect className="mark-sky" width="32" height="32" />
        <circle className="mark-sun" cx="10.5" cy="10.5" r="5" />
        <path
          className="mark-hill"
          d="M10,22 C15,20 18,9.5 24,8.2 C27.5,7.5 30,10 32,12 V24 H10 Z"
        />
        <path className="mark-sea" d="M0,19.5 H32 V32 H0 Z" />
        <path className="mark-sand" d="M0,32 V23.5 C6.5,22.8 13,26 19,32 Z" />
        <path className="mark-foam" d="M0,23.5 C6.5,22.8 13,26 19,32" />
      </g>
    </svg>
  );
}
