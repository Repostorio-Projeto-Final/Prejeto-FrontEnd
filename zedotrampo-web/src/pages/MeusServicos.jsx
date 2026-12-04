import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusSelo from '../components/StatusSelo';
import ModalCancelar from '../components/ModalCancelar';
import ModalAvaliar from '../components/ModalAvaliar';
import ModalDetalhes from '../components/ModalDetalhes';
import { EsqueletoCartoes } from '../components/Esqueleto';
import { jaAvaliou } from '../components/avaliados';
import { dataHora, moeda } from '../components/formatar';

const ABAS = [
  { id: 'TODOS', rotulo: 'Todos', filtro: () => true },
  { id: 'ACEITO', rotulo: 'Aceitos', filtro: (s) => s.status === 'ACEITO' },
  { id: 'EM_ANDAMENTO', rotulo: 'Em andamento', filtro: (s) => s.status === 'EM_ANDAMENTO' },
  { id: 'CONCLUIDO', rotulo: 'Concluídos', filtro: (s) => s.status === 'CONCLUIDO' },
];

export default function MeusServicos() {
  const { usuario } = useAuth();
  const toast = useToast();
  const [servicos, setServicos] = useState([]);
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('TODOS');
  const [modal, setModal] = useState(null);

  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      setServicos(await api.servicosDoTrabalhador(usuario.trabalhadorId));
      setEstado('ok');
    } catch (e) {
      setErro(e.message);
      setEstado('erro');
    }
  }, [usuario.trabalhadorId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function fecharModal() {
    setModal(null);
  }

  function depoisDeCancelar() {
    fecharModal();
    toast?.mostrarSucesso('Serviço cancelado. Ele voltou para o mapa para outro trabalhador aceitar.');
    carregar();
  }

  function depoisDeAvaliar(mensagem) {
    fecharModal();
    toast?.mostrarSucesso(mensagem);
  }

  const abaAtual = ABAS.find((a) => a.id === aba);
  const visiveis = servicos.filter(abaAtual.filtro);

  return (
    <div className="pagina">
      <div className="pagina__cabeca">
        <h2>Meus serviços</h2>
        <div className="chips" role="tablist" aria-label="Filtrar por status">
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
          <h3>{aba === 'TODOS' ? 'Você ainda não aceitou nenhum serviço' : 'Nada por aqui'}</h3>
          <p>
            {aba === 'TODOS'
              ? 'Veja os serviços abertos perto de você e aceite o primeiro.'
              : 'Nenhum serviço neste status.'}
          </p>
          {aba === 'TODOS' && (
            <Link className="btn btn--primario" to="/buscar">
              Buscar serviços
            </Link>
          )}
        </div>
      )}

      {estado === 'ok' && visiveis.length > 0 && (
        <div className="grade-cartoes">
          {visiveis.map((s) => (
            <article key={s.id} className="meu cartao">
              <div className="meu__topo">
                <StatusSelo status={s.status} />
                <strong className="valor">{moeda(s.valor)}</strong>
              </div>
              <h3>{s.titulo}</h3>
              <p className="muted">
                {s.empresa}, {s.bairro}
              </p>
              <p className="muted">{dataHora(s.inicioEm)}</p>

              <div className="meu__acoes">
                <button
                  type="button"
                  className="btn btn--secundario btn--pequeno"
                  onClick={() => setModal({ tipo: 'detalhes', servico: s })}
                >
                  Ver detalhes
                </button>
                {s.status === 'ACEITO' && (
                  <button
                    type="button"
                    className="btn btn--perigo btn--pequeno"
                    onClick={() => setModal({ tipo: 'cancelar', servico: s })}
                  >
                    Cancelar
                  </button>
                )}
                {s.status === 'CONCLUIDO' &&
                  (jaAvaliou(usuario.usuarioId, s.id) ? (
                    <span className="muted">Avaliado</span>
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
          ))}
        </div>
      )}

      {modal?.tipo === 'detalhes' && <ModalDetalhes servico={modal.servico} onFechar={fecharModal} />}

      {modal?.tipo === 'cancelar' && (
        <ModalCancelar
          servico={modal.servico}
          usuarioId={usuario.usuarioId}
          onFechar={fecharModal}
          onCancelado={depoisDeCancelar}
        />
      )}

      {modal?.tipo === 'avaliar' && (
        <ModalAvaliar
          servico={modal.servico}
          avaliadorId={usuario.usuarioId}
          avaliadoId={
            modal.servico.empresaUsuarioId ??
            modal.servico.usuarioEmpresaId ??
            modal.servico.empresaObj?.usuarioId
          }
          nomeAvaliado={modal.servico.empresa}
          onFechar={fecharModal}
          onAvaliado={depoisDeAvaliar}
        />
      )}
    </div>
  );
}
