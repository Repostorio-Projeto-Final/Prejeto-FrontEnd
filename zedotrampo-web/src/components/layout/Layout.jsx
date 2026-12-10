import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, rotaInicial } from '../../context/AuthContext';
import { aplicarConfiguracoesNoDocumento } from '../../utils/configuracoes';

const LINKS_POR_PERFIL = {
  TRABALHADOR: [
    { para: '/buscar', texto: 'Buscar serviços' },
    { para: '/meus-servicos', texto: 'Meus serviços' },
    { para: '/perfil', texto: 'Perfil' },
    { para: '/configuracoes', texto: 'Configurações' },
  ],
  EMPRESA: [
    { para: '/empresa/servicos', texto: 'Meus serviços' },
    { para: '/empresa/publicar', texto: 'Publicar serviço' },
    { para: '/perfil', texto: 'Perfil' },
    { para: '/configuracoes', texto: 'Configurações' },
  ],
  ADMIN: [
    { para: '/painel', texto: 'Painel' },
    { para: '/perfil', texto: 'Perfil' },
    { para: '/configuracoes', texto: 'Configurações' },
  ],
};

function rotuloPerfil(perfil) {
  if (perfil === 'EMPRESA') return 'Empresa';
  if (perfil === 'ADMIN') return 'Prefeitura';
  if (perfil === 'TRABALHADOR') return 'Trabalhador';
  return 'Usuário';
}

export default function Layout() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuAberto, setMenuAberto] = useState(false);
  const menuContainerRef = useRef(null);

  useEffect(() => {
    aplicarConfiguracoesNoDocumento();
  }, []);

  useEffect(() => {
    setMenuAberto(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuAberto) return;

    function aoClicarFora(e) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setMenuAberto(false);
      }
    }

    function aoTeclarEsc(e) {
      if (e.key === 'Escape') setMenuAberto(false);
    }

    document.addEventListener('mousedown', aoClicarFora);
    document.addEventListener('keydown', aoTeclarEsc);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('keydown', aoTeclarEsc);
    };
  }, [menuAberto]);

  function aoSair() {
    setMenuAberto(false);
    sair();
    navigate('/login', { replace: true });
  }

  const links = LINKS_POR_PERFIL[usuario?.perfil] || [
    { para: '/perfil', texto: 'Perfil' },
    { para: '/configuracoes', texto: 'Configurações' },
  ];
  const inicial = usuario?.nome?.charAt(0)?.toUpperCase() || '?';
  const rotaInicio = rotaInicial(usuario?.perfil);

  return (
    <div className="app">
      <header className="topo">
        <div className="topo__conteudo">
          <Link to={rotaInicio} className="marca" aria-label="Zé do Trampo — Início">
            Zé do Trampo
          </Link>

          <nav className="topo__links" aria-label="Navegação principal">
            {links.map((l) => (
              <NavLink
                key={l.para}
                to={l.para}
                className={({ isActive }) => (isActive ? 'ativo' : '')}
              >
                {l.texto}
              </NavLink>
            ))}
          </nav>

          <div className="topo__usuario" ref={menuContainerRef}>
            <div className="topo__perfil-resumo">
              <span className="avatar" aria-hidden="true">
                {inicial}
              </span>
              <div className="topo__identidade">
                <span className="topo__nome">{usuario?.nome}</span>
                <span className="topo__papel">{rotuloPerfil(usuario?.perfil)}</span>
              </div>
            </div>

            <button
              type="button"
              className="menu-gatilho"
              aria-expanded={menuAberto}
              aria-haspopup="menu"
              aria-label="Abrir menu do sistema"
              onClick={() => setMenuAberto((aberto) => !aberto)}
            >
              <span className="menu-gatilho__linhas" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="menu-gatilho__rotulo">Menu</span>
            </button>

            <Link to="/configuracoes" className="btn btn--secundario btn--pequeno topo__config-btn">
              Configurações
            </Link>

            {menuAberto && (
              <div className="menu-gaveta" role="menu" aria-label="Menu do sistema">
                <div className="menu-gaveta__cabeca">
                  <span className="avatar avatar--pequeno" aria-hidden="true">
                    {inicial}
                  </span>
                  <div className="menu-gaveta__usuario-info">
                    <strong>{usuario?.nome || 'Conta'}</strong>
                    <span className="menu-gaveta__papel">{rotuloPerfil(usuario?.perfil)}</span>
                  </div>
                </div>

                <div className="menu-gaveta__secao">
                  <span className="menu-gaveta__titulo">Navegação</span>
                  {links.map((l) => (
                    <NavLink
                      key={l.para}
                      to={l.para}
                      role="menuitem"
                      className={({ isActive }) =>
                        `menu-gaveta__item ${isActive ? 'is-ativo' : ''}`
                      }
                      onClick={() => setMenuAberto(false)}
                    >
                      <span>{l.texto}</span>
                      <span className="menu-gaveta__indicador" aria-hidden="true" />
                    </NavLink>
                  ))}
                </div>

                <div className="menu-gaveta__rodape">
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-gaveta__sair"
                    onClick={aoSair}
                  >
                    Sair da conta
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
