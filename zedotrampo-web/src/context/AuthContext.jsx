import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);
const CHAVE = 'zdt_usuario';

function normalizarUsuario(dados) {
  if (!dados || typeof dados !== 'object') return null;

  const perfil =
    dados.perfil ??
    (dados.cnpj || dados.razaoSocial ? 'EMPRESA' : dados.cpf ? 'TRABALHADOR' : undefined);

  const perfilId =
    dados.perfilId ??
    dados.entidadeId ??
    (dados.usuarioId != null && dados.id != null ? dados.id : undefined);

  const empresaId =
    dados.empresaId ??
    dados.empresa?.id ??
    (perfil === 'EMPRESA' ? perfilId : undefined);

  const trabalhadorId =
    dados.trabalhadorId ??
    dados.trabalhador?.id ??
    (perfil === 'TRABALHADOR' ? perfilId : undefined);

  const usuarioId = dados.usuarioId ?? dados.usuario?.id ?? dados.id;

  return {
    ...dados,
    perfil,
    usuarioId,
    empresaId,
    trabalhadorId,
  };
}

function lerSalvo() {
  try {
    return normalizarUsuario(JSON.parse(localStorage.getItem(CHAVE)));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(lerSalvo);

  function entrar(dados) {
    const normalizado = normalizarUsuario(dados);
    localStorage.setItem(CHAVE, JSON.stringify(normalizado));
    setUsuario(normalizado);
  }

  function atualizarUsuario(parcial) {
    setUsuario((atual) => {
      if (!atual) return null;
      const proximo = normalizarUsuario({ ...atual, ...parcial });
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
