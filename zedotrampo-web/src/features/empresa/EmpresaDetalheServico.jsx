import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusSelo from '../../components/ui/StatusSelo';
import ResumoReputacao from '../../components/ui/ResumoReputacao';
import ModalCancelar from '../../components/modais/ModalCancelar';
import ModalAvaliar from '../../components/modais/ModalAvaliar';
import MapaServico from '../../components/mapa/MapaServico';
import { jaAvaliou } from '../../utils/storageAvaliados';
import { dataHora, dataHoraCompleta, duracao, km, linkWhatsApp, moeda } from '../../utils/formatar';

export default function EmpresaDetalheServico() {
  const { id } = useParams();
  const { state } = useLocation();
  const { usuario } = useAuth();
  const toast = useToast();

  const [servico, setServico] = useState(state?.servico ?? null);
  const [carregando, setCarregando] = useState(!state?.servico);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState('');
  const [modal, setModal] = useState(null);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const dados = await api.detalheServico(id);
      setServico(dados);
    } catch (e) {
      if (e.status === 404 || e.status === 405) {
        try {
          const lista = await api.servicosDaEmpresa(usuario.empresaId);
          const encontrado = lista.find((item) => item.id === Number(id)) ?? null;
          setServico(encontrado);
        } catch (errLista) {
          setErro(errLista.message);
        }
      } else {
        setErro(e.message);
      }
    } finally {
      setCarregando(false);
    }
  }, [id, usuario.empresaId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function executarAcao(acao) {
    setProcessando(true);
    try {
      if (acao === 'iniciar') {
        await api.iniciarServico(servico.id, usuario.empresaId);
        toast?.mostrarSucesso('Serviço marcado como em andamento.');
      } else {
        await api.concluirServico(servico.id, usuario.empresaId);
        toast?.mostrarSucesso('Serviço concluído!');
      }
      await carregar();
    } catch (e) {
      toast?.mostrarErro(e.message);
    } finally {
      setProcessando(false);
    }
  }

  if (carregando) return <p className="estado">Carregando detalhes do serviço...</p>;

  if (!servico) {
    return (
      <div className="pagina pagina--estreita">
        <div className="estado cartao">
          <h3>Serviço não encontrado</h3>
          <p>{erro || 'Não foi possível localizar este serviço.'}</p>
          <Link className="btn btn--primario" to="/empresa/servicos">
            Voltar para Meus serviços
          </Link>
        </div>
      </div>
    );
  }

  const nomeTrabalhador =
    servico.trabalhadorNome ?? servico.nomeTrabalhador ?? servico.trabalhador?.nome;
  const bairroTrabalhador =
    servico.trabalhadorBairro ?? servico.bairroTrabalhador ?? servico.trabalhador?.bairro;
  const distanciaTrabalhador = servico.distanciaKm ?? servico.trabalhadorDistanciaKm;
  const temTrabalhador =
    ['ACEITO', 'EM_ANDAMENTO', 'CONCLUIDO'].includes(servico.status) || Boolean(nomeTrabalhador);

  const podeFalarWhatsApp = servico.status === 'ACEITO' || servico.status === 'EM_ANDAMENTO';
  const urlWhatsApp = podeFalarWhatsApp
    ? linkWhatsApp(
        servico.trabalhadorTelefone,
        `Olá${nomeTrabalhador ? `, ${nomeTrabalhador}` : ''}! Sobre o serviço "${servico.titulo}" (${dataHora(servico.inicioEm)}) no Zé do Trampo, vamos combinar os detalhes?`
      )
    : null;

  return (
    <div className="pagina pagina--estreita">
      <Link to="/empresa/servicos" className="voltar">
        ← Voltar para Meus serviços
      </Link>

      <div className="detalhe">
        <section className="cartao detalhe__principal">
          <div className="detalhe__selos">
            <StatusSelo status={servico.status} />
            <span className="selo selo--cinza">{servico.categoria}</span>
          </div>
          <h2>{servico.titulo}</h2>
          <p className="muted">Bairro: {servico.bairro}</p>

          <dl className="dados">
            <dt>Início</dt>
            <dd>{dataHoraCompleta(servico.inicioEm)}</dd>
            <dt>Duração estimada</dt>
            <dd>{duracao(servico.duracaoEstimadaMin)}</dd>
            <dt>Bairro</dt>
            <dd>{servico.bairro}</dd>
            {servico.endereco && (
              <>
                <dt>Endereço</dt>
                <dd>{servico.endereco}</dd>
              </>
            )}
          </dl>

          {servico.descricao && (
            <div className="detalhe__descricao">
              <h4>Descrição</h4>
              <p>{servico.descricao}</p>
            </div>
          )}

          <MapaServico
            servico={servico}
            revelarExato
            exibirRota={false}
            altura="250px"
            mostrarAcoesExternas
          />

          {temTrabalhador && (
            <div className="trabalhador-card">
              <h4>Trabalhador designado</h4>
              <dl className="dados dados--modal">
                <dt>Nome</dt>
                <dd>{nomeTrabalhador || 'Trabalhador confirmado'}</dd>
                <dt>Bairro</dt>
                <dd>{bairroTrabalhador || servico.bairro}</dd>
                {distanciaTrabalhador != null && (
                  <>
                    <dt>Distância aprox.</dt>
                    <dd className="distancia">{km(distanciaTrabalhador)}</dd>
                  </>
                )}
              </dl>

              <ResumoReputacao
                titulo="Reputação do profissional"
                reputacao={servico.trabalhadorReputacao}
                compacto
              />

              {urlWhatsApp && (
                <a
                  href={urlWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--whatsapp"
                >
                  Falar no WhatsApp
                </a>
              )}

              <p className="alerta alerta--aviso">
                Por privacidade (LGPD), o endereço residencial do trabalhador não é exibido.
              </p>
            </div>
          )}
        </section>

        <aside className="cartao detalhe__lateral">
          <div className="detalhe__lateral-topo">
            <span className="muted">Valor do serviço</span>
            <strong className="valor valor--grande">{moeda(servico.valor, 2)}</strong>
          </div>

          <div className="detalhe__lateral-acoes">
            {servico.status === 'ABERTO' && (
              <>
                <p className="muted pequeno">
                  Aguardando um trabalhador próximo aceitar este serviço.
                </p>
                <button
                  type="button"
                  className="btn btn--perigo btn--cheio"
                  onClick={() => setModal('cancelar')}
                >
                  Cancelar serviço
                </button>
              </>
            )}

            {servico.status === 'ACEITO' && (
              <>
                {urlWhatsApp && (
                  <a
                    href={urlWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--whatsapp btn--cheio"
                  >
                    Falar no WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn--primario btn--cheio"
                  disabled={processando}
                  onClick={() => executarAcao('iniciar')}
                >
                  {processando ? 'Iniciando...' : 'Iniciar serviço'}
                </button>
                <button
                  type="button"
                  className="btn btn--perigo btn--cheio"
                  disabled={processando}
                  onClick={() => setModal('cancelar')}
                >
                  Cancelar serviço
                </button>
              </>
            )}

            {servico.status === 'EM_ANDAMENTO' && (
              <>
                {urlWhatsApp && (
                  <a
                    href={urlWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--whatsapp btn--cheio"
                  >
                    Falar no WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn--primario btn--cheio"
                  disabled={processando}
                  onClick={() => executarAcao('concluir')}
                >
                  {processando ? 'Concluindo...' : 'Concluir serviço'}
                </button>
              </>
            )}

            {servico.status === 'CONCLUIDO' &&
              (jaAvaliou(usuario.usuarioId, servico.id) ? (
                <div className="alerta alerta--ok">Trabalhador já avaliado.</div>
              ) : (
                <button
                  type="button"
                  className="btn btn--primario btn--cheio"
                  onClick={() => setModal('avaliar')}
                >
                  Avaliar trabalhador
                </button>
              ))}

            {servico.status === 'CANCELADO' && (
              <div className="alerta alerta--erro">Este serviço foi cancelado.</div>
            )}
          </div>
        </aside>
      </div>

      {modal === 'cancelar' && (
        <ModalCancelar
          servico={servico}
          usuarioId={usuario.usuarioId}
          onFechar={() => setModal(null)}
          onCancelado={() => {
            setModal(null);
            toast?.mostrarSucesso('Serviço cancelado.');
            carregar();
          }}
        />
      )}

      {modal === 'avaliar' && (
        <ModalAvaliar
          servico={servico}
          avaliadorId={usuario.usuarioId}
          avaliadoId={
            servico.trabalhadorUsuarioId ??
            servico.usuarioTrabalhadorId ??
            servico.trabalhador?.usuarioId
          }
          nomeAvaliado={nomeTrabalhador}
          tipoAvaliado="TRABALHADOR"
          onFechar={() => setModal(null)}
          onAvaliado={(msg) => {
            setModal(null);
            toast?.mostrarSucesso(msg);
          }}
        />
      )}
    </div>
  );
}
