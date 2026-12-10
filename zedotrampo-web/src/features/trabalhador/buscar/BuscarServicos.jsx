import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../../services/apiClient';
import { distanciaHaversineKm, salvarGps } from '../../../services/geoRotas';
import { lerBusca, salvarBusca } from '../../../utils/storageBusca';
import { lerConfiguracoes } from '../../../utils/configuracoes';
import RadarMapa from '../../../components/mapa/RadarMapa';
import { EsqueletoLista } from '../../../components/ui/Esqueleto';
import FiltrosBusca from './FiltrosBusca';
import CardServicoBusca from './CardServicoBusca';

const RAIOS = [3, 5, 10, 20];
const INTERVALO_ATUALIZACAO_MS = 15000;
const DISTANCIA_MINIMA_ATUALIZAR_KM = 0.15; // 150 metros

function normalizarTexto(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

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

  // Filtros locais de descoberta (texto, categoria e ordenação)
  const [buscaTexto, setBuscaTexto] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState('TODAS');
  const [ordenacao, setOrdenacao] = useState('DISTANCIA'); // 'DISTANCIA' | 'MAIOR_VALOR' | 'MAIS_CEDO'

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

  // Carrega lista de bairros (plano B e seletor manual)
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
  }, [modoGps, tentativa]);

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

  useEffect(() => {
    if (!centro) return;
    carregarServicos(false);
  }, [centro, raio, tentativa, carregarServicos]);

  useEffect(() => {
    if (!centro || cfgSistema.atualizacaoAutomatica === false) return;
    const id = setInterval(() => {
      carregarServicos(true);
    }, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(id);
  }, [centro, carregarServicos, cfgSistema.atualizacaoAutomatica]);

  // Categorias dinâmicas extraídas dos serviços disponíveis no raio
  const categoriasDisponiveis = useMemo(() => {
    const mapa = new Map();
    for (const s of servicos) {
      const cat = String(s.categoria || '').trim();
      if (!cat) continue;
      mapa.set(cat, (mapa.get(cat) || 0) + 1);
    }
    return Array.from(mapa.entries())
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [servicos]);

  useEffect(() => {
    if (categoriaAtiva === 'TODAS') return;
    const aindaExiste = categoriasDisponiveis.some((c) => c.nome === categoriaAtiva);
    if (!aindaExiste && servicos.length > 0) {
      setCategoriaAtiva('TODAS');
    }
  }, [categoriasDisponiveis, categoriaAtiva, servicos.length]);

  const servicosFiltrados = useMemo(() => {
    const termo = normalizarTexto(buscaTexto);

    const filtrados = servicos.filter((s) => {
      if (categoriaAtiva !== 'TODAS' && String(s.categoria || '').trim() !== categoriaAtiva) {
        return false;
      }
      if (!termo) return true;

      const alvo = normalizarTexto(
        [s.titulo, s.empresa, s.bairro, s.categoria, s.descricao].filter(Boolean).join(' ')
      );
      return alvo.includes(termo);
    });

    const ordenados = [...filtrados];
    if (ordenacao === 'MAIOR_VALOR') {
      ordenados.sort((a, b) => (Number(b.valor) || 0) - (Number(a.valor) || 0));
    } else if (ordenacao === 'MAIS_CEDO') {
      ordenados.sort((a, b) => {
        const ta = a.inicioEm ? new Date(a.inicioEm).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.inicioEm ? new Date(b.inicioEm).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
    } else {
      ordenados.sort((a, b) => {
        const da = a.distanciaKm != null ? Number(a.distanciaKm) : Number.MAX_SAFE_INTEGER;
        const db = b.distanciaKm != null ? Number(b.distanciaKm) : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }

    return ordenados;
  }, [servicos, buscaTexto, categoriaAtiva, ordenacao]);

  useEffect(() => {
    if (selecionadoId == null) return;
    const visivel = servicosFiltrados.some((s) => s.id === selecionadoId);
    if (!visivel) setSelecionadoId(null);
  }, [servicosFiltrados, selecionadoId]);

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

  function limparFiltros() {
    setBuscaTexto('');
    setCategoriaAtiva('TODAS');
    setOrdenacao('DISTANCIA');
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
  const temFiltroAtivo = Boolean(buscaTexto.trim()) || categoriaAtiva !== 'TODAS';

  return (
    <div className={`pagina busca-pagina--mobile-${vistaMobile}`}>
      <div className="busca__cabeca">
        <div className="busca__titulo-linha">
          <div>
            <h2>Serviços perto de você</h2>
            <p className="muted">
              Ponto de busca: <strong>{centro?.nome ?? '...'}</strong>
              {atualizadoEm &&
                ` · Atualizado às ${atualizadoEm.toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`}
            </p>
          </div>

          {estado === 'ok' && (
            <span className="busca__contador" aria-live="polite">
              {servicosFiltrados.length}{' '}
              {servicosFiltrados.length === 1 ? 'serviço disponível' : 'serviços disponíveis'}
            </span>
          )}
        </div>

        <FiltrosBusca
          usandoGps={usandoGps}
          gpsStatus={gpsStatus}
          modoGps={modoGps}
          onAtivarGps={ativarGps}
          bairros={bairros}
          bairroId={bairroId}
          onMudarBairro={mudarBairro}
          raios={RAIOS}
          raio={raio}
          onMudarRaio={mudarRaio}
          buscaTexto={buscaTexto}
          onMudarBuscaTexto={setBuscaTexto}
          categorias={categoriasDisponiveis}
          totalServicos={servicos.length}
          categoriaAtiva={categoriaAtiva}
          onMudarCategoria={setCategoriaAtiva}
          ordenacao={ordenacao}
          onMudarOrdenacao={setOrdenacao}
          temFiltroAtivo={temFiltroAtivo}
          onLimparFiltros={limparFiltros}
        />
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
          Lista ({estado === 'ok' ? servicosFiltrados.length : '…'})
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
              <p>Não há serviços abertos agora em {raio} km. Tente ampliar o raio de busca.</p>
              {proximoRaio && (
                <button type="button" className="btn btn--primario" onClick={() => mudarRaio(proximoRaio)}>
                  Aumentar raio para {proximoRaio} km
                </button>
              )}
            </div>
          )}

          {estado === 'ok' && servicos.length > 0 && servicosFiltrados.length === 0 && (
            <div className="estado cartao">
              <h3>Nenhum serviço combina com os filtros</h3>
              <p>
                Existem {servicos.length} {servicos.length === 1 ? 'serviço' : 'serviços'} neste raio, mas nenhum
                corresponde à busca atual.
              </p>
              <button type="button" className="btn btn--primario" onClick={limparFiltros}>
                Limpar filtros
              </button>
            </div>
          )}

          {estado === 'ok' &&
            servicosFiltrados.map((s) => (
              <CardServicoBusca
                key={s.id}
                servico={s}
                selecionado={s.id === selecionadoId}
                registrarRef={(el) => {
                  if (el) itemRefs.current.set(s.id, el);
                  else itemRefs.current.delete(s.id);
                }}
                onSelecionar={(id) => setSelecionadoId(id)}
                onAbrir={abrir}
              />
            ))}
        </div>

        <div className="busca__mapa">
          {centro && (
            <RadarMapa
              centro={centro}
              raioKm={raio}
              servicos={estado === 'ok' ? servicosFiltrados : []}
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
