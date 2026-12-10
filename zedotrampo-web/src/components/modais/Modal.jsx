import { useEffect, useRef } from 'react';

export default function Modal({ titulo, onFechar, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="modal-titulo"
      onClose={onFechar}
      onClick={(e) => {
        if (e.target === ref.current) onFechar();
      }}
    >
      <div className="modal__cabeca">
        <h3 id="modal-titulo">{titulo}</h3>
        <button
          type="button"
          className="modal__fechar"
          onClick={onFechar}
          aria-label="Fechar janela"
        >
          ×
        </button>
      </div>
      <div className="modal__corpo">{children}</div>
    </dialog>
  );
}
