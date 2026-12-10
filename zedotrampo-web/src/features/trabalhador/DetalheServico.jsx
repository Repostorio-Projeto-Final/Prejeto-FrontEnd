import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { lerBusca } from '../../utils/storageBusca';
import { dataHora, dataHoraCompleta, duracao, km, linkWhatsApp, moeda } from '../../utils/formatar';
import MapaServico from '../../components/mapa/MapaServico';
import ResumoReputacao from '../../components/ui/ResumoReputacao';
import { lerGpsSalvo, linkGoogleMaps, linkWaze } from '../../services/geoRotas';

export default function DetalheServico() {
  const { id } = useParams();
  const { state } = useLocation();
  const { usuario } = useAuth();
  const toast = useToast();

  const [servico, setServico] = useState(state?.servico ?? null);
  const [origem, setOrigem] = useState(() => state?.origem ?? lerGpsSalvo());
  const [carregando, setCarregando] = useState(!state?.servico);
  const [fase, setFase] = useState(() =>
    state?.servico && state.servico.status && state.servico.status !== 'ABERTO' ? 'aceito' : 'ver'
  );
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;

    (async () => {
      try {
        const detalhe = await api.detalheServico(id);
        if (!cancelado && detalhe) {
          setServico((prev) => ({
            ...detalhe,
            distanciaKm: prev?.distanciaKm ?? detalhe.distanciaKm,
          }));
          if (detalhe.status && detalhe.status !== 'ABERTO') {
            setFase('aceito');
          }
          setCarregando(false);
          return;
        }
      } catch {
        /* Fallback para busca por proximidade se GET /servicos/{id} falhar */
      }

      if (servico) {
        if (!cancelado) setCarregando(false);
        return;
      }

      try {
        const { bairroId, raio = 10 } = lerBusca();
        const gps = lerGpsSalvo();
        let centro = gps;

        if (!centro) {
          const bairros = await api.bairros();
          const bairro =
            bairros.find((b) => b.id === Number(bairroId)) ||
            bairros.find((b) => b.nome === 'Santa Cruz') ||
            bairros[0];
          if (bairro) {
            centro = {
              latitude: bairro.latitude,
              longitude: bairro.longitude,
              usandoGps: false,
            };
          }
        }

        if (!centro) {
          if (!cancelado) setCarregando(false);
          return;
        }

        if (!cancelado) setOrigem(centro);
        const lista = await api.servicosProximos(centro.latitude, centro.longitude, raio);
        const encontrado = lista.find((s) => s.id === Number(id)) ?? null;
        if (!cancelado) {
          setServico(encontrado);
          if (encontrado?.status && encontrado.status !== 'ABERTO') {
            setFase('aceito');
          }
        }
      } catch (e) {
        if (!cancelado) setErro(e.message);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function aceitar() {
    setErro('');
    setFase('aceitando');
    try {
      const trabalhadorId = usuario?.trabalhadorId ?? usuario?.perfilId;
      const coordenadas = origem ?? lerGpsSalvo();

      const atualizado = await api.aceitarServico(servico.id, trabalhadorId, coordenadas);

      if (atualizado) {
        setServico((prev) => ({ ...prev, ...atualizado, status: 'ACEITO' }));
      } else {
        try {
          const detalhe = await api.detalheServico(servico.id);
          if (detalhe) {
            setServico((prev) => ({ ...prev, ...detalhe, status: 'ACEITO' }));
          } else {
            const meus = await api.servicosDoTrabalhador(trabalhadorId);
            const completo = meus.find((item) => item.id === servico.id);
            setServico((prev) => ({ ...prev, ...(completo || {}), status: 'ACEITO' }));
          }
        } catch {
          try {
            const meus = await api.servicosDoTrabalhador(trabalhadorId);
            const completo = meus.find((item) => item.id === servico.id);
            setServico((prev) => ({ ...prev, ...(completo || {}), status: 'ACEITO' }));
          } catch {
            setServico((prev) => ({ ...prev, status: 'ACEITO' }));
          }
        }
      }

      setFase('aceito');
      toast?.mostrarSucesso('Serviço aceito com sucesso!');
    } catch (e) {
      if (e.status === 409) {
        setFase('jaAceito');
      } else {
        setErro(e.message);
        setFase('ver');
      }
    }
  }

  if (carregando) return <p className="estado">Carregando serviço...</p>;

  if (!servico) {
    return (
      <div className="pagina pagina--estreita">
        <div className="estado cartao">
          <h3>Serviço não encontrado</h3>
          <p>{erro || 'Ele pode ter sido aceito ou ficado fora do seu raio.'}</p>
          <Link className="btn btn--primario" to="/buscar">
            Ver outros serviços
          </Link>
        </div>
      </div>
    );
  }

  const statusAtual =
    fase === 'aceito' && (!servico.status || servico.status === 'ABERTO') ? 'ACEITO' : servico.status;
  const revelarExato = fase === 'aceito' || (statusAtual && statusAtual !== 'ABERTO');
  const podeFalarWhatsApp = statusAtual === 'ACEITO' || statusAtual === 'EM_ANDAMENTO';
  const telefoneEmpresa = servico.empresaTelefone ?? servico.contato;
  const urlWhatsApp = podeFalarWhatsApp
    ? linkWhatsApp(
        telefoneEmpresa,
        `Olá! Aceitei o serviço "${servico.titulo}" (${dataHora(servico.inicioEm)}) pelo Zé do Trampo e gostaria de combinar os detalhes.`
      )
    : null;

  const erroDeRaio = erro.toLowerCase().includes('raio');
  const urlMaps = revelarExato ? linkGoogleMaps(servico, origem) : null;
  const urlWaze = revelarExato ? linkWaze(servico) : null;

  return (
    <div className="pagina pagina--estreita">
      <Link to="/buscar" className="voltar">
        ← Voltar para a busca
      </Link>

      <div className="detalhe">
        <section className="cartao detalhe__principal">
          <div className="detalhe__selos">
            <span className={revelarExato ? 'selo selo--aceito' : 'selo selo--aberto'}>
              {revelarExato ? statusAtual || 'ACEITO' : 'ABERTO'}
            </span>
            {servico.categoria && <span className="selo selo--cinza">{servico.categoria}</span>}
          </div>

          <h2>{servico.titulo}</h2>
          <p className="muted">{[servico.empresa, servico.bairro].filter(Boolean).join(', ')}</p>

          <ResumoReputacao
            titulo="Reputação da empresa"
            reputacao={servico.empresaReputacao}
            compacto
          />

          <dl className="dados">
            {servico.inicioEm && (
              <>
                <dt>Início</dt>
                <dd>{dataHoraCompleta(servico.inicioEm)}</dd>
              </>
            )}
            {servico.duracaoEstimadaMin != null && (
              <>
                <dt>Duração estimada</dt>
                <dd>{duracao(servico.duracaoEstimadaMin)}</dd>
              </>
            )}
            <dt>Bairro</dt>
            <dd>{servico.bairro}</dd>
          </dl>

          {servico.descricao && (
            <div className="detalhe__descricao">
              <h4>Descrição</h4>
              <p>{servico.descricao}</p>
            </div>
          )}

          {revelarExato ? (
            servico.endereco ? (
              <p className="alerta alerta--ok">
                Endereço liberado: {servico.endereco}
                {telefoneEmpresa ? ` · Contato: ${telefoneEmpresa}` : ''}
              </p>
            ) : (
              <p className="alerta alerta--ok">
                Serviço aceito! Confira o trajeto no mapa abaixo ou em Meus serviços.
              </p>
            )
          ) : (
            <p className="alerta alerta--aviso">
              Por privacidade, você vê apenas a região aproximada no mapa. O pino exato, o endereço e o WhatsApp da empresa são liberados depois do aceite.
            </p>
          )}

          <MapaServico
            servico={servico}
            origemInicial={origem}
            revelarExato={revelarExato}
            altura="290px"
            mostrarAcoesExternas={revelarExato}
          />
        </section>

        <aside className="cartao detalhe__lateral">
          <div className="detalhe__lateral-topo">
            <span className="muted">Valor</span>
            <strong className="valor valor--grande">{moeda(servico.valor, 2)}</strong>
            {servico.distanciaKm != null && (
              <p className="muted">
                Distância <strong className="distancia">{km(servico.distanciaKm)}</strong>
              </p>
            )}
          </div>

          {revelarExato ? (
            <div className="detalhe__lateral-acoes">
              <div className="alerta alerta--ok" role="status">
                Serviço aceito! Ele já aparece nos seus serviços.
              </div>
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
              {urlMaps && (
                <a
                  href={urlMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primario btn--cheio"
                >
                  Abrir rota no Google Maps
                </a>
              )}
              {urlWaze && (
                <a
                  href={urlWaze}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--secundario btn--cheio"
                >
                  Abrir no Waze
                </a>
              )}
              <Link className="btn btn--secundario btn--cheio" to="/meus-servicos">
                Ir para Meus serviços
              </Link>
            </div>
          ) : fase === 'jaAceito' ? (
            <div className="detalhe__lateral-acoes">
              <div className="alerta alerta--erro" role="alert">
                Outro trabalhador aceitou este serviço antes de você.
              </div>
              <Link className="btn btn--primario btn--cheio" to="/buscar">
                Ver outros serviços
              </Link>
            </div>
          ) : (
            <div className="detalhe__lateral-acoes">
              {erro && (
                <div className="alerta alerta--erro" role="alert">
                  <p>{erro}</p>
                  {erroDeRaio && (
                    <Link to="/perfil" className="voltar" style={{ display: 'inline-block', marginTop: '6px' }}>
                      Ajustar meu raio no perfil →
                    </Link>
                  )}
                </div>
              )}
              <button
                type="button"
                className="btn btn--primario btn--cheio"
                onClick={aceitar}
                disabled={fase === 'aceitando'}
              >
                {fase === 'aceitando' ? 'Aceitando...' : 'Aceitar serviço'}
              </button>
              <p className="muted pequeno">Se outro trabalhador aceitar antes, você será avisado.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
