function RoughStroke() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="rough-stroke" filterUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="1.8" />
      </filter>
    </svg>
  )
}

export default RoughStroke
