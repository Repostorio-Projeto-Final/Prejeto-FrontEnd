import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import RadarMapa from '../components/RadarMapa';
import { EsqueletoLista } from '../components/Esqueleto';
import { lerBusca, salvarBusca } from '../components/busca';
import { dataHora, km, moeda } from '../components/formatar';
import { distanciaHaversineKm, salvarGps } from '../components/geoRotas';
import { lerConfiguracoes } from '../components/configuracoes';

const RAIOS = [3, 5, 10, 20];
const INTERVALO_ATUALIZACAO_MS = 15000;
const DISTANCIA_MINIMA_ATUALIZAR_KM = 0.15; // 150 metros

export default function BuscarServicos() {
  const navigate = useNavigate();
  const salvo = lerBusca();
  const cfgSistema = lerConfiguracoes();
  const [bairros, setBairros] = useState([]);
  const [bairroId, setBairroId] = useState(salvo.bairroId || null);
  const [raio, setRaio] = useState(salvo.raio || cfgSistema.raioPadraoKm || 10);
  const [servicos, setServicos] = useState([]);
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [vistaMobile, setVistaMobile] = useState('lista'); // 'lista' | 'mapa'

  // Estado de GPS em tempo real
  const [modoGps, setModoGps] = useState(() => 'geolocation' in navigator && cfgSistema.gpsAutomatico !== false);
  const [gpsStatus, setGpsStatus] = useState(() =>
    'geolocation' in navigator && cfgSistema.gpsAutomatico !== false ? 'buscando' : 'indisponivel'
  );
  const [gpsAviso, setGpsAviso] = useState('');
  const [minhaPosicao, setMinhaPosicao] = useState(null);
  const [centroGps, setCentroGps] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);

  const ultimoCentroGpsRef = useRef(null);
  const itemRefs = useRef(new Map());

  // Carrega lista de bairros (usada como plano B e seletor manual)
  useEffect(() => {
    api
      .bairros()
      .then((lista) => {
        setBairros(lista);
        setBairroId((atual) => atual || lista.find((b) => b.nome === 'Santa Cruz')?.id || lista[0]?.id);
      })
      .catch((e) => {
        setErro(e.message);
        setEstado('erro');
      });
  }, [tentativa]);

  // Monitora GPS em tempo real via watchPosition
  useEffect(() => {
    if (!modoGps) return;
    if (!('geolocation' in navigator)) {
      setGpsStatus('indisponivel');
      setModoGps(false);
      return;
    }

    setGpsStatus('buscando');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const novaPos = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          precisao: Math.round(pos.coords.accuracy || 0),
        };

        setMinhaPosicao(novaPos);
        setGpsStatus('ativo');
        setGpsAviso('');
        salvarGps(novaPos);

        const anterior = ultimoCentroGpsRef.current;
        const moveuBastante =
          !anterior ||
          distanciaHaversineKm(anterior.latitude, anterior.longitude, novaPos.latitude, novaPos.longitude) >=
            DISTANCIA_MINIMA_ATUALIZAR_KM;

        if (moveuBastante) {
          ultimoCentroGpsRef.current = novaPos;
          setCentroGps({
            nome: 'Sua localização atual',
            latitude: novaPos.latitude,
            longitude: novaPos.longitude,
          });
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('negado');
          setGpsAviso('Localização bloqueada no navegador. Usando o bairro selecionado.');
        } else {
          setGpsStatus('erro');
          setGpsAviso('Não foi possível obter seu GPS agora. Usando o bairro selecionado.');
        }
        setModoGps(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [tentativa]);

  const centroBairro = useMemo(
    () => bairros.find((b) => b.id === Number(bairroId)),
    [bairros, bairroId]
  );

  const usandoGps = modoGps && Boolean(centroGps);
  const centro = usandoGps ? centroGps : centroBairro;

  const carregarServicos = useCallback(
    async (silencioso = false) => {
      if (!centro) return;
      if (!silencioso) setEstado('carregando');
      try {
        const lista = await api.servicosProximos(centro.latitude, centro.longitude, raio);
        setServicos(lista);
        setEstado('ok');
        setErro('');
        setAtualizadoEm(new Date());
      } catch (e) {
        if (!silencioso) {
          setErro(e.message);
          setEstado('erro');
        }
      }
    },
    [centro, raio]
  );

  // Busca inicial e ao mudar centro/raio
  useEffect(() => {
    if (!centro) return;
    carregarServicos(false);
  }, [centro, raio, tentativa, carregarServicos]);

  // Atualização automática em segundo plano a cada 15 segundos (se habilitada nas configurações)
  useEffect(() => {
    if (!centro || cfgSistema.atualizacaoAutomatica === false) return;
    const id = setInterval(() => {
      carregarServicos(true);
    }, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(id);
  }, [centro, carregarServicos, cfgSistema.atualizacaoAutomatica]);

  // Rola suavemente até o card correspondente quando um pino é selecionado no mapa (no desktop ou na aba lista)
  useEffect(() => {
    if (selecionadoId == null || vistaMobile !== 'lista') return;
    const el = itemRefs.current.get(selecionadoId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selecionadoId, vistaMobile]);

  function mudarBairro(id) {
    setModoGps(false);
    setBairroId(Number(id));
    salvarBusca({ bairroId: Number(id) });
  }

  function ativarGps() {
    if (!('geolocation' in navigator)) {
      setGpsAviso('Seu navegador não suporta geolocalização.');
      return;
    }
    setGpsAviso('');
    setModoGps(true);
    if (!minhaPosicao) {
      setTentativa((t) => t + 1);
    } else {
      ultimoCentroGpsRef.current = minhaPosicao;
      setCentroGps({
        nome: 'Sua localização atual',
        latitude: minhaPosicao.latitude,
        longitude: minhaPosicao.longitude,
      });
    }
  }

  function mudarRaio(r) {
    setRaio(r);
    salvarBusca({ raio: r });
  }

  function abrir(servico) {
    if (!servico) return;
    navigate(`/servicos/${servico.id}`, {
      state: {
        servico,
        origem: centro
          ? {
              latitude: centro.latitude,
              longitude: centro.longitude,
              usandoGps,
            }
          : null,
      },
    });
  }

  const proximoRaio = RAIOS.find((r) => r > raio);

  return (
    <div className={`pagina busca-pagina--mobile-${vistaMobile}`}>
      <div className="pagina__cabeca">
        <div>
          <h2>Serviços perto de você</h2>
          <p className="muted">
            Ordenados por distância a partir de {centro?.nome ?? '...'}
            {atualizadoEm &&
              ` · Atualizado às ${atualizadoEm.toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`}
          </p>
        </div>
        <div className="filtros">
          <button
            type="button"
            className={usandoGps ? 'chip chip--ativo' : 'chip'}
            onClick={ativarGps}
            title="Usar sua localização atual via GPS"
          >
            {gpsStatus === 'buscando' && modoGps
              ? 'Buscando GPS...'
              : usandoGps
                ? '● GPS ao vivo'
                : 'Usar meu GPS'}
          </button>

          <label className="campo campo--inline">
            Bairro
            <select value={bairroId ?? ''} onChange={(e) => mudarBairro(e.target.value)}>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>

          <div className="chips" role="group" aria-label="Raio de busca">
            <span className="muted">Raio</span>
            {RAIOS.map((r) => (
              <button
                key={r}
                type="button"
                className={r === raio ? 'chip chip--ativo' : 'chip'}
                onClick={() => mudarRaio(r)}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Alternância rápida Lista ↔ Mapa no mobile */}
      <div className="mobile-alternancia" role="tablist" aria-label="Alternar entre lista e mapa no celular">
        <button
          type="button"
          role="tab"
          aria-selected={vistaMobile === 'lista'}
          className={`mobile-alternancia__btn ${vistaMobile === 'lista' ? 'is-ativo' : ''}`}
          onClick={() => setVistaMobile('lista')}
        >
          Lista ({estado === 'ok' ? servicos.length : '…'})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vistaMobile === 'mapa'}
          className={`mobile-alternancia__btn ${vistaMobile === 'mapa' ? 'is-ativo' : ''}`}
          onClick={() => setVistaMobile('mapa')}
        >
          Mapa em tela cheia
        </button>
      </div>

      {gpsAviso && (
        <p className="alerta alerta--aviso" role="status">
          {gpsAviso}
        </p>
      )}

      <div className="busca">
        <div className="busca__lista">
          {estado === 'carregando' && <EsqueletoLista linhas={4} />}

          {estado === 'erro' && (
            <div className="estado cartao">
              <h3>Sem conexão</h3>
              <p>{erro}</p>
              <button type="button" className="btn btn--primario" onClick={() => setTentativa((t) => t + 1)}>
                Tentar de novo
              </button>
            </div>
          )}

          {estado === 'ok' && servicos.length === 0 && (
            <div className="estado cartao">
              <h3>Nenhum serviço no seu raio</h3>
              <p>Não há serviços abertos agora. Tente aumentar o raio de deslocamento.</p>
              {proximoRaio && (
                <button type="button" className="btn btn--primario" onClick={() => mudarRaio(proximoRaio)}>
                  Aumentar raio para {proximoRaio} km
                </button>
              )}
            </div>
          )}

          {estado === 'ok' &&
            servicos.map((s) => (
              <article
                key={s.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(s.id, el);
                  else itemRefs.current.delete(s.id);
                }}
                className={'servico' + (s.id === selecionadoId ? ' servico--ativo' : '')}
                onMouseEnter={() => setSelecionadoId(s.id)}
                onClick={() => setSelecionadoId(s.id)}
              >
                <span className="servico__inicial">{s.titulo.charAt(0)}</span>
                <div className="servico__info">
                  <h3>{s.titulo}</h3>
                  {s.empresa && <p className="muted">{s.empresa}</p>}
                  <p className="muted">
                    {s.bairro}
                    {s.categoria ? ` · ${s.categoria}` : ''}
                    {s.distanciaKm != null && (
                      <>
                        , <strong className="distancia">{km(s.distanciaKm)}</strong>
                      </>
                    )}
                  </p>
                  {s.inicioEm && <p className="muted">{dataHora(s.inicioEm)}</p>}
                </div>
                <div className="servico__acao">
                  <strong className="valor">{moeda(s.valor)}</strong>
                  <button
                    type="button"
                    className="btn btn--primario btn--pequeno"
                    onClick={(e) => {
                      e.stopPropagation();
                      abrir(s);
                    }}
                  >
                    Ver detalhes
                  </button>
                </div>
              </article>
            ))}
        </div>

        <div className="busca__mapa">
          {centro && (
            <RadarMapa
              centro={centro}
              raioKm={raio}
              servicos={estado === 'ok' ? servicos : []}
              selecionadoId={selecionadoId}
              minhaPosicao={minhaPosicao}
              usandoGps={usandoGps}
              onSelecionar={(id) => setSelecionadoId(id)}
              onAbrir={(servico) => abrir(servico)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
