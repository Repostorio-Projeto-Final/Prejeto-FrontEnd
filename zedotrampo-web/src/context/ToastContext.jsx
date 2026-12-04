import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remover = useCallback((id) => {
    setToasts((lista) => lista.filter((t) => t.id !== id));
  }, []);

  const adicionar = useCallback(
    (mensagem, tipo = 'ok', duracaoMs = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((lista) => [...lista, { id, mensagem, tipo }]);
      if (duracaoMs > 0) {
        setTimeout(() => remover(id), duracaoMs);
      }
    },
    [remover],
  );

  const valor = {
    mostrarSucesso: (msg) => adicionar(msg, 'ok'),
    mostrarErro: (msg) => adicionar(msg, 'erro', 6000),
    mostrarAviso: (msg) => adicionar(msg, 'aviso', 5500),
  };

  return (
    <ToastContext.Provider value={valor}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tipo}`} role="status">
            <span>{t.mensagem}</span>
            <button
              type="button"
              className="toast__fechar"
              onClick={() => remover(t.id)}
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext);
}
