import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusSelo from '../../components/ui/StatusSelo';
import ModalCancelar from '../../components/modais/ModalCancelar';
import ModalAvaliar from '../../components/modais/ModalAvaliar';
import ModalDetalhes from '../../components/modais/ModalDetalhes';
import MapaServico from '../../components/mapa/MapaServico';
import { EsqueletoCartoes } from '../../components/ui/Esqueleto';
import { jaAvaliou } from '../../utils/storageAvaliados';
import { dataHora, linkWhatsApp, moeda } from '../../utils/formatar';
import { coordValida } from '../../services/geoRotas';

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

  useEffect(() => {
    if (modal?.tipo !== 'mapa') return;
    const aoTeclar = (e) => {
      if (e.key === 'Escape') setModal(null);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [modal?.tipo]);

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
          {visiveis.map((s) => {
            const podeFalarWhatsApp = s.status === 'ACEITO' || s.status === 'EM_ANDAMENTO';
            const urlWhatsApp = podeFalarWhatsApp
              ? linkWhatsApp(
                  s.empresaTelefone ?? s.contato,
                  `Olá! Aceitei o serviço "${s.titulo}" (${dataHora(s.inicioEm)}) pelo Zé do Trampo e gostaria de combinar os detalhes.`
                )
              : null;

            return (
              <article key={s.id} className="meu cartao">
                <div className="meu__topo">
                  <StatusSelo status={s.status} />
                  <strong className="valor">{moeda(s.valor)}</strong>
                </div>

                <div className="meu__corpo">
                  <h3>{s.titulo}</h3>
                  <p className="muted">
                    {s.empresa}, {s.bairro}
                  </p>
                  {s.endereco && (
                    <p className="meu__local">
                      Local: <strong>{s.endereco}</strong>
                    </p>
                  )}
                  <p className="muted pequeno">{dataHora(s.inicioEm)}</p>
                </div>

                <div className="meu__acoes">
                  {urlWhatsApp && (
                    <a
                      href={urlWhatsApp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn--whatsapp btn--pequeno"
                    >
                      Falar no WhatsApp
                    </a>
                  )}
                  {coordValida(s.latitude, s.longitude) && (
                    <button
                      type="button"
                      className="btn btn--primario btn--pequeno"
                      onClick={() => setModal({ tipo: 'mapa', servico: s })}
                    >
                      Mapa e rota
                    </button>
                  )}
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

      {modal?.tipo === 'mapa' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mapa e rota do serviço"
          className="modal-mapa-backdrop"
          onClick={fecharModal}
        >
          <div className="cartao modal-mapa-caixa" onClick={(e) => e.stopPropagation()}>
            <div className="modal-mapa-caixa__topo">
              <div>
                <h3>{modal.servico.titulo}</h3>
                <p className="muted">
                  {modal.servico.empresa} · {modal.servico.endereco || modal.servico.bairro}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--secundario btn--pequeno"
                onClick={fecharModal}
              >
                Fechar
              </button>
            </div>

            <MapaServico
              servico={modal.servico}
              revelarExato
              altura="340px"
              mostrarAcoesExternas
            />
          </div>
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
          tipoAvaliado="EMPRESA"
          onFechar={fecharModal}
          onAvaliado={depoisDeAvaliar}
        />
      )}
    </div>
  );
}
