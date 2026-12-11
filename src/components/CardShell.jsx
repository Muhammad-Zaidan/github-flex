import { forwardRef } from 'react';

const CardShell = forwardRef(function CardShell({ format, theme, kind, footLeft, children }, ref) {
  return (
    <div ref={ref} className={`card card-${format} card-${kind} theme-${theme}`}>
      <div className="card-glow" />
      <div className="card-grain" />
      {children}
      <footer className="card-foot">
        <span className="foot-left">{footLeft}</span>
        <span className="brand">
          <span className="brand-mark" /> github-flex
        </span>
      </footer>
    </div>
  );
});

export default CardShell;
