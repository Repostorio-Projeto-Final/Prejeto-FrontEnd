import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusSelo from '../../components/ui/StatusSelo';
import ModalCancelar from '../../components/modais/ModalCancelar';
import ModalAvaliar from '../../components/modais/ModalAvaliar';
import { EsqueletoCartoes } from '../../components/ui/Esqueleto';
import { jaAvaliou } from '../../utils/storageAvaliados';
import { dataHora, moeda } from '../../utils/formatar';

const ABAS = [
  { id: 'TODOS', rotulo: 'Todos', filtro: () => true },
  { id: 'ABERTO', rotulo: 'Abertos', filtro: (s) => s.status === 'ABERTO' },
  { id: 'ACEITO', rotulo: 'Aceitos', filtro: (s) => s.status === 'ACEITO' },
  { id: 'EM_ANDAMENTO', rotulo: 'Em andamento', filtro: (s) => s.status === 'EM_ANDAMENTO' },
  { id: 'CONCLUIDO', rotulo: 'Concluídos', filtro: (s) => s.status === 'CONCLUIDO' },
];

export default function EmpresaServicos() {
  const { usuario } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [servicos, setServicos] = useState([]);
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('TODOS');
  const [processandoId, setProcessandoId] = useState(null);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    if (location.state?.aviso) {
      toast?.mostrarSucesso(location.state.aviso);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate, toast]);

  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      setServicos(await api.servicosDaEmpresa(usuario.empresaId));
      setEstado('ok');
    } catch (e) {
      setErro(e.message);
      setEstado('erro');
    }
  }, [usuario.empresaId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function executarTransicao(servico, acao) {
    setProcessandoId(servico.id);
    try {
      if (acao === 'iniciar') {
        await api.iniciarServico(servico.id, usuario.empresaId);
        toast?.mostrarSucesso('Serviço iniciado!');
      } else {
        await api.concluirServico(servico.id, usuario.empresaId);
        toast?.mostrarSucesso('Serviço concluído com sucesso!');
      }
      await carregar();
    } catch (e) {
      toast?.mostrarErro(e.message);
    } finally {
      setProcessandoId(null);
    }
  }

  function depoisDeCancelar() {
    setModal(null);
    toast?.mostrarSucesso('Serviço cancelado.');
    carregar();
  }

  function depoisDeAvaliar(mensagem) {
    setModal(null);
    toast?.mostrarSucesso(mensagem);
  }

  const resumo = useMemo(() => {
    const abertos = servicos.filter((s) => s.status === 'ABERTO').length;
    const ativos = servicos.filter(
      (s) => s.status === 'ACEITO' || s.status === 'EM_ANDAMENTO'
    ).length;
    const concluidos = servicos.filter((s) => s.status === 'CONCLUIDO').length;
    const totalInvestido = servicos
      .filter((s) => s.status === 'CONCLUIDO')
      .reduce((acc, s) => acc + Number(s.valor || 0), 0);
    return { abertos, ativos, concluidos, totalInvestido };
  }, [servicos]);

  const abaAtual = ABAS.find((a) => a.id === aba);
  const visiveis = servicos.filter(abaAtual.filtro);

  return (
    <div className="pagina">
      <div className="pagina__cabeca">
        <div>
          <h2>Meus serviços</h2>
          <p className="muted">Gerencie os serviços publicados pela sua empresa</p>
        </div>
        <Link className="btn btn--primario" to="/empresa/publicar">
          + Publicar serviço
        </Link>
      </div>

      {estado === 'ok' && servicos.length > 0 && (
        <section className="empresa-resumo" aria-label="Resumo dos serviços da empresa">
          <div className="empresa-resumo__card">
            <span className="empresa-resumo__rotulo">Abertos</span>
            <strong className="empresa-resumo__valor">{resumo.abertos}</strong>
          </div>
          <div className="empresa-resumo__card">
            <span className="empresa-resumo__rotulo">Aceitos / Em andamento</span>
            <strong className="empresa-resumo__valor">{resumo.ativos}</strong>
          </div>
          <div className="empresa-resumo__card">
            <span className="empresa-resumo__rotulo">Concluídos</span>
            <strong className="empresa-resumo__valor">{resumo.concluidos}</strong>
          </div>
          <div className="empresa-resumo__card empresa-resumo__card--destaque">
            <span className="empresa-resumo__rotulo">Valor concluído</span>
            <strong className="empresa-resumo__valor">{moeda(resumo.totalInvestido)}</strong>
          </div>
        </section>
      )}

      <div className="chips" role="tablist" aria-label="Filtrar serviços da empresa">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={a.id === aba}
            className={a.id === aba ? 'chip chip--ativo' : 'chip'}
            onClick={() => setAba(a.id)}
          >
            {a.rotulo} ({servicos.filter(a.filtro).length})
          </button>
        ))}
      </div>

      {estado === 'carregando' && <EsqueletoCartoes quantidade={3} />}

      {estado === 'erro' && (
        <div className="estado cartao">
          <h3>Sem conexão</h3>
          <p>{erro}</p>
          <button type="button" className="btn btn--primario" onClick={carregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {estado === 'ok' && visiveis.length === 0 && (
        <div className="estado cartao">
          <h3>{aba === 'TODOS' ? 'Nenhum serviço publicado ainda' : 'Nada neste status'}</h3>
          <p>
            {aba === 'TODOS'
              ? 'Publique seu primeiro serviço para encontrar trabalhadores próximos.'
              : 'Não há serviços nesta categoria no momento.'}
          </p>
          {aba === 'TODOS' && (
            <Link className="btn btn--primario" to="/empresa/publicar">
              + Publicar serviço
            </Link>
          )}
        </div>
      )}

      {estado === 'ok' && visiveis.length > 0 && (
        <div className="grade-cartoes">
          {visiveis.map((s) => {
            const ocupando = processandoId === s.id;
            const nomeTrabalhador = s.trabalhadorNome ?? s.nomeTrabalhador ?? s.trabalhador?.nome;

            return (
              <article key={s.id} className="meu cartao">
                <div className="meu__topo">
                  <StatusSelo status={s.status} />
                  <strong className="valor">{moeda(s.valor)}</strong>
                </div>

                <div className="meu__corpo">
                  <h3>{s.titulo}</h3>
                  <p className="muted">
                    {s.categoria} · {s.bairro}
                  </p>
                  <p className="muted pequeno">{dataHora(s.inicioEm)}</p>
                  {nomeTrabalhador && (
                    <p className="meu__local">
                      Trabalhador: <strong>{nomeTrabalhador}</strong>
                    </p>
                  )}
                </div>

                <div className="meu__acoes">
                  <Link
                    to={`/empresa/servicos/${s.id}`}
                    state={{ servico: s }}
                    className="btn btn--secundario btn--pequeno"
                  >
                    Ver detalhes
                  </Link>

                  {s.status === 'ABERTO' && (
                    <button
                      type="button"
                      className="btn btn--perigo btn--pequeno"
                      onClick={() => setModal({ tipo: 'cancelar', servico: s })}
                    >
                      Cancelar
                    </button>
                  )}

                  {s.status === 'ACEITO' && (
                    <button
                      type="button"
                      className="btn btn--primario btn--pequeno"
                      disabled={ocupando}
                      onClick={() => executarTransicao(s, 'iniciar')}
                    >
                      {ocupando ? 'Iniciando...' : 'Iniciar'}
                    </button>
                  )}

                  {s.status === 'EM_ANDAMENTO' && (
                    <button
                      type="button"
                      className="btn btn--primario btn--pequeno"
                      disabled={ocupando}
                      onClick={() => executarTransicao(s, 'concluir')}
                    >
                      {ocupando ? 'Concluindo...' : 'Concluir'}
                    </button>
                  )}

                  {s.status === 'CONCLUIDO' &&
                    (jaAvaliou(usuario.usuarioId, s.id) ? (
                      <span className="meu__avaliado">Avaliado</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--primario btn--pequeno"
                        onClick={() => setModal({ tipo: 'avaliar', servico: s })}
                      >
                        Avaliar
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal?.tipo === 'cancelar' && (
        <ModalCancelar
          servico={modal.servico}
          usuarioId={usuario.usuarioId}
          onFechar={() => setModal(null)}
          onCancelado={depoisDeCancelar}
        />
      )}

      {modal?.tipo === 'avaliar' && (
        <ModalAvaliar
          servico={modal.servico}
          avaliadorId={usuario.usuarioId}
          avaliadoId={
            modal.servico.trabalhadorUsuarioId ??
            modal.servico.usuarioTrabalhadorId ??
            modal.servico.trabalhador?.usuarioId
          }
          nomeAvaliado={
            modal.servico.trabalhadorNome ??
            modal.servico.nomeTrabalhador ??
            modal.servico.trabalhador?.nome
          }
          tipoAvaliado="TRABALHADOR"
          onFechar={() => setModal(null)}
          onAvaliado={depoisDeAvaliar}
        />
      )}
    </div>
  );
}
