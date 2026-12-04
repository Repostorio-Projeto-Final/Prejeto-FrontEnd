import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LINKS = {
  TRABALHADOR: [
    { para: '/buscar', texto: 'Buscar serviços' },
    { para: '/meus-servicos', texto: 'Meus serviços' },
    { para: '/perfil', texto: 'Perfil' },
  ],
  EMPRESA: [
    { para: '/empresa/servicos', texto: 'Meus serviços' },
    { para: '/empresa/publicar', texto: 'Publicar serviço' },
    { para: '/perfil', texto: 'Perfil' },
  ],
  ADMIN: [{ para: '/painel', texto: 'Painel' }],
};

export default function Layout() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();

  function aoSair() {
    sair();
    navigate('/login');
  }

  const links = LINKS[usuario?.perfil] || [];
  const inicial = usuario?.nome?.charAt(0)?.toUpperCase() || '?';

  return (
    <div className="app">
      <header className="topo">
        <div className="topo__conteudo">
          <span className="marca">Zé do Trampo</span>
          <nav className="topo__links" aria-label="Navegação principal">
            {links.map((l) => (
              <NavLink key={l.para} to={l.para} className={({ isActive }) => (isActive ? 'ativo' : '')}>
                {l.texto}
              </NavLink>
            ))}
          </nav>
          <div className="topo__usuario">
            <span className="avatar" aria-hidden="true">
              {inicial}
            </span>
            <span className="topo__nome">{usuario?.nome}</span>
            <button type="button" className="btn btn--texto" onClick={aoSair}>
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
