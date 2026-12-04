import { useState } from 'react';

export default function Estrelas({ valor, onChange }) {
  const [hover, setHover] = useState(0);
  const ativo = hover || valor;

  return (
    <div className="estrelas" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
          className={n <= ativo ? 'estrela estrela--on' : 'estrela'}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
