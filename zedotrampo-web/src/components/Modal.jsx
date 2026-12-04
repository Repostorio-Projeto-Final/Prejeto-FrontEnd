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
      <div className="modal__corpo">
        <h3 id="modal-titulo">{titulo}</h3>
        {children}
      </div>
    </dialog>
  );
}
