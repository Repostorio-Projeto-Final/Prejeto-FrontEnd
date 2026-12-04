import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);
const CHAVE = 'zdt_usuario';

function lerSalvo() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(lerSalvo);

  function entrar(dados) {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    setUsuario(dados);
  }

  function atualizarUsuario(parcial) {
    setUsuario((atual) => {
      if (!atual) return null;
      const proximo = { ...atual, ...parcial };
      localStorage.setItem(CHAVE, JSON.stringify(proximo));
      return proximo;
    });
  }

  function sair() {
    localStorage.removeItem(CHAVE);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, entrar, atualizarUsuario, sair }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

// eslint-disable-next-line react-refresh/only-export-components
export function rotaInicial(perfil) {
  if (perfil === 'EMPRESA') return '/empresa/servicos';
  if (perfil === 'ADMIN') return '/painel';
  return '/buscar';
}
