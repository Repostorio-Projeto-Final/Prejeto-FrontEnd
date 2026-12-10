import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { km, moeda } from '../../utils/formatar';
import { buscarRotaOsrm, coordValida, formatarTempo } from '../../services/geoRotas';

const CENTRO_PADRAO = { nome: 'Rio de Janeiro', latitude: -22.9068, longitude: -43.1729 };

const ESTILOS_CATEGORIA = [
  { match: ['limpeza', 'faxina', 'diaria', 'diária', 'domest'], classe: 'pino--cat-limpeza', rotulo: 'Limpeza' },
  { match: ['obra', 'reforma', 'pedreiro', 'pintura', 'constru', 'eletr', 'elétr', 'encan', 'hidrául', 'hidraul'], classe: 'pino--cat-obra', rotulo: 'Obra e reparos' },
  { match: ['entrega', 'frete', 'logíst', 'logist', 'mudança', 'mudanca', 'moto', 'transporte'], classe: 'pino--cat-entrega', rotulo: 'Entrega e frete' },
  { match: ['cozinha', 'alimento', 'evento', 'garçom', 'garcom', 'buffet'], classe: 'pino--cat-evento', rotulo: 'Eventos e cozinha' },
];

function estiloPorCategoria(categoria) {
  const texto = String(categoria || '').toLowerCase();
  if (!texto) return { classe: '', rotulo: 'Geral' };
  for (const item of ESTILOS_CATEGORIA) {
    if (item.match.some((chave) => texto.includes(chave))) {
      return { classe: item.classe, rotulo: item.rotulo };
    }
  }
  return { classe: '', rotulo: categoria };
}

function desvioSobreposicao(indice, total) {
  if (total <= 1) return { dLat: 0, dLng: 0 };
  const ang = (indice * 2 * Math.PI) / total;
  return { dLat: Math.sin(ang) * 0.0012, dLng: Math.cos(ang) * 0.0012 };
}

function criarIconePreco(servico, ativo) {
  const cat = estiloPorCategoria(servico.categoria);
  const classes = ['pino', cat.classe, ativo ? 'pino--ativo' : ''].filter(Boolean).join(' ');
  return L.divIcon({
    className: 'pino-leaflet-wrapper',
    html: `<span class="${classes}">${moeda(servico.valor)}</span>`,
    iconSize: [82, 28],
    iconAnchor: [41, 28],
  });
}

function criarIconeGrupo(quantidade, menorValor, ativo) {
  return L.divIcon({
    className: 'pino-leaflet-wrapper',
    html: `<span class="pino pino--grupo ${ativo ? 'pino--ativo' : ''}" title="${quantidade} serviços · a partir de ${moeda(menorValor)}">${quantidade} vagas · ${moeda(menorValor)}</span>`,
    iconSize: [116, 30],
    iconAnchor: [58, 30],
  });
}

const iconeCentro = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="radar__centro-pino" title="Ponto de busca"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const iconeGps = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="radar__gps-pino" title="Sua localização atual"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function ControladorMapa({
  lat,
  lng,
  raioKm,
  centralizarTrigger,
  focoServico,
  onZoomChange,
  registrarRef,
}) {
  const map = useMap();

  useEffect(() => {
    if (registrarRef) registrarRef(map);
    const container = map.getContainer();
    const atualizarTamanho = () => {
      map.invalidateSize({ animate: false });
    };
    const timer1 = setTimeout(atualizarTamanho, 60);
    const timer2 = setTimeout(atualizarTamanho, 260);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      observer = new ResizeObserver(() => atualizarTamanho());
      observer.observe(container);
    }
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      if (observer) observer.disconnect();
    };
  }, [map, registrarRef]);

  useEffect(() => {
    const zoom = raioKm <= 3 ? 14 : raioKm <= 5 ? 13 : raioKm <= 10 ? 12 : 11;
    map.setView([lat, lng], zoom, { animate: true });
    onZoomChange?.(zoom);
  }, [map, lat, lng, raioKm, centralizarTrigger, onZoomChange]);

  useEffect(() => {
    if (!focoServico || !coordValida(focoServico.latitude, focoServico.longitude)) return;
    const alvoLat = Number(focoServico.latitude);
    const alvoLng = Number(focoServico.longitude);
    const zoomAtual = map.getZoom();
    map.panTo([alvoLat, alvoLng], { animate: true, duration: 0.35 });
    if (zoomAtual < 13) {
      map.setZoom(13, { animate: true });
    }
  }, [map, focoServico?.id, focoServico?.latitude, focoServico?.longitude]);

  useEffect(() => {
    const aoZoom = () => onZoomChange?.(map.getZoom());
    map.on('zoomend', aoZoom);
    return () => {
      map.off('zoomend', aoZoom);
    };
  }, [map, onZoomChange]);

  return null;
}

export default function RadarMapa({
  centro,
  raioKm,
  servicos = [],
  selecionadoId,
  onSelecionar,
  onAbrir,
  minhaPosicao = null,
  usandoGps = false,
}) {
  const [centralizarTrigger, setCentralizarTrigger] = useState(0);
  const [rotaAtiva, setRotaAtiva] = useState(null);
  const [carregandoRota, setCarregandoRota] = useState(false);
  const [focoId, setFocoId] = useState(null);
  const [zoomAtual, setZoomAtual] = useState(12);
  const [grupoAbertoChave, setGrupoAbertoChave] = useState(null);

  const mapInstanceRef = useRef(null);

  const centroSeguro = coordValida(centro?.latitude, centro?.longitude)
    ? { nome: centro.nome, latitude: Number(centro.latitude), longitude: Number(centro.longitude) }
    : CENTRO_PADRAO;

  const posicaoCentro = [centroSeguro.latitude, centroSeguro.longitude];
  const temGps = coordValida(minhaPosicao?.latitude, minhaPosicao?.longitude);
  const posicaoGps = temGps ? [Number(minhaPosicao.latitude), Number(minhaPosicao.longitude)] : null;
  const origemRota = temGps ? minhaPosicao : centroSeguro;

  const itensMapa = useMemo(() => {
    const validos = servicos.filter((s) => coordValida(s?.latitude, s?.longitude));
    const gruposExatos = new Map();

    for (const s of validos) {
      const chave = `${Number(s.latitude).toFixed(5)},${Number(s.longitude).toFixed(5)}`;
      if (!gruposExatos.has(chave)) gruposExatos.set(chave, []);
      gruposExatos.get(chave).push(s);
    }

    const deslocados = [];
    for (const lista of gruposExatos.values()) {
      lista.forEach((s, idx) => {
        const { dLat, dLng } = desvioSobreposicao(idx, lista.length);
        deslocados.push({
          ...s,
          latMapa: Number(s.latitude) + dLat,
          lngMapa: Number(s.longitude) + dLng,
        });
      });
    }

    if (zoomAtual > 11 || deslocados.length <= 4) {
      return deslocados.map((s) => ({ tipo: 'pino', servico: s }));
    }

    const tamanhoCelula = zoomAtual <= 10 ? 0.035 : 0.02;
    const celulas = new Map();

    for (const s of deslocados) {
      const iLat = Math.round(s.latMapa / tamanhoCelula);
      const iLng = Math.round(s.lngMapa / tamanhoCelula);
      const chaveCelula = `${iLat}:${iLng}`;
      if (!celulas.has(chaveCelula)) celulas.set(chaveCelula, []);
      celulas.get(chaveCelula).push(s);
    }

    const saida = [];
    for (const [chave, lista] of celulas.entries()) {
      const contemSelecionado = lista.some((item) => item.id === selecionadoId);
      if (lista.length === 1 || grupoAbertoChave === chave || contemSelecionado) {
        lista.forEach((item) => saida.push({ tipo: 'pino', servico: item }));
      } else {
        const mediaLat = lista.reduce((acc, item) => acc + item.latMapa, 0) / lista.length;
        const mediaLng = lista.reduce((acc, item) => acc + item.lngMapa, 0) / lista.length;
        const menorValor = Math.min(...lista.map((item) => Number(item.valor) || 0));
        saida.push({
          tipo: 'grupo',
          chave,
          latitude: mediaLat,
          longitude: mediaLng,
          quantidade: lista.length,
          menorValor,
          servicos: lista,
        });
      }
    }
    return saida;
  }, [servicos, zoomAtual, grupoAbertoChave, selecionadoId]);

  const servicosPlanos = useMemo(() => {
    const lista = [];
    for (const item of itensMapa) {
      if (item.tipo === 'pino') lista.push(item.servico);
      else lista.push(...item.servicos);
    }
    return lista;
  }, [itensMapa]);

  const servicoSelecionado = useMemo(
    () => servicosPlanos.find((s) => s.id === selecionadoId) || null,
    [servicosPlanos, selecionadoId]
  );

  const servicoEmFoco = useMemo(
    () => servicosPlanos.find((s) => s.id === focoId) || null,
    [servicosPlanos, focoId]
  );

  useEffect(() => {
    if (!servicoSelecionado || !coordValida(origemRota?.latitude, origemRota?.longitude)) {
      setRotaAtiva(null);
      setCarregandoRota(false);
      return;
    }

    const controller = new AbortController();
    setCarregandoRota(true);

    const timer = setTimeout(() => {
      buscarRotaOsrm(
        origemRota,
        { latitude: servicoSelecionado.latitude, longitude: servicoSelecionado.longitude },
        controller.signal
      )
        .then((res) => {
          if (!controller.signal.aborted) setRotaAtiva(res);
        })
        .finally(() => {
          if (!controller.signal.aborted) setCarregandoRota(false);
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    servicoSelecionado?.id,
    servicoSelecionado?.latitude,
    servicoSelecionado?.longitude,
    origemRota?.latitude,
    origemRota?.longitude,
  ]);

  function clicarPino(servico) {
    setFocoId(servico.id);
    onSelecionar?.(servico.id);
  }

  function clicarGrupo(grupo) {
    setGrupoAbertoChave(grupo.chave);
    const map = mapInstanceRef.current;
    if (map) {
      const proximoZoom = Math.min(14, (map.getZoom() || 11) + 2);
      map.setView([grupo.latitude, grupo.longitude], proximoZoom, { animate: true });
    }
  }

  return (
    <div
      className="radar"
      role="group"
      aria-label={`Mapa com ${servicosPlanos.length} serviços no raio de ${raioKm} km`}
    >
      <span className="radar__legenda">
        {usandoGps && <span className="radar__legenda-vivo">● Ao vivo ·</span>}
        {centroSeguro.nome}, raio de {raioKm} km
      </span>

      <div className="radar__categorias" aria-hidden="true">
        {ESTILOS_CATEGORIA.map((cat) => (
          <span key={cat.rotulo} className="radar__cat-item">
            <i className={`radar__cat-dot ${cat.classe}`} />
            {cat.rotulo}
          </span>
        ))}
      </div>

      <button
        type="button"
        className="btn btn--secundario btn--pequeno radar__centralizar"
        onClick={() => {
          setGrupoAbertoChave(null);
          setCentralizarTrigger((n) => n + 1);
        }}
      >
        Centralizar mapa
      </button>

      {servicoSelecionado && (
        <div className="radar__card" role="region" aria-label="Serviço selecionado no mapa">
          <div className="radar__card-topo">
            <div>
              <strong className="radar__card-titulo">{servicoSelecionado.titulo}</strong>
              {servicoSelecionado.categoria && (
                <span className="radar__card-cat">{servicoSelecionado.categoria}</span>
              )}
            </div>
            <strong className="valor radar__card-valor">{moeda(servicoSelecionado.valor)}</strong>
          </div>

          <span className="muted pequeno">
            {servicoSelecionado.bairro}
            {carregandoRota
              ? ' · Calculando rota pelas ruas...'
              : rotaAtiva
                ? ` · ${km(rotaAtiva.distanciaKm)} pelas ruas · ~${formatarTempo(rotaAtiva.tempoCarroMin)} carro · ~${formatarTempo(rotaAtiva.tempoPeMin)} a pé`
                : servicoSelecionado.distanciaKm != null
                  ? ` · ${km(servicoSelecionado.distanciaKm)}`
                  : ''}
          </span>

          <div className="radar__card-acoes">
            <button
              type="button"
              className="btn btn--primario btn--pequeno"
              onClick={() => (onAbrir ? onAbrir(servicoSelecionado) : onSelecionar?.(servicoSelecionado.id))}
            >
              Ver detalhes
            </button>
            <button
              type="button"
              className="btn btn--secundario btn--pequeno"
              onClick={() => {
                setFocoId(null);
                onSelecionar?.(null);
              }}
            >
              Fechar rota
            </button>
          </div>
        </div>
      )}

      <MapContainer
        center={posicaoCentro}
        zoom={12}
        scrollWheelZoom={true}
        className="mapa-leaflet"
      >
        <ControladorMapa
          lat={centroSeguro.latitude}
          lng={centroSeguro.longitude}
          raioKm={raioKm}
          centralizarTrigger={centralizarTrigger}
          focoServico={servicoEmFoco}
          onZoomChange={setZoomAtual}
          registrarRef={(inst) => {
            mapInstanceRef.current = inst;
          }}
        />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Circle
          center={posicaoCentro}
          radius={raioKm * 1000}
          pathOptions={{
            color: '#2563eb',
            weight: 2,
            fillColor: '#2563eb',
            fillOpacity: 0.12,
          }}
        />

        {rotaAtiva?.pontos?.length >= 2 && (
          <Polyline
            positions={rotaAtiva.pontos}
            pathOptions={{
              color: '#2563eb',
              weight: 4,
              opacity: 0.9,
              dashArray: rotaAtiva.estimada ? '8 8' : undefined,
            }}
          />
        )}

        {!usandoGps && (
          <Marker position={posicaoCentro} icon={iconeCentro}>
            <Tooltip direction="top" offset={[0, -8]}>
              Ponto de busca: {centroSeguro.nome}
            </Tooltip>
          </Marker>
        )}

        {posicaoGps && (
          <>
            {minhaPosicao?.precisao > 0 && minhaPosicao.precisao <= 500 && (
              <Circle
                center={posicaoGps}
                radius={minhaPosicao.precisao}
                pathOptions={{
                  color: '#2563eb',
                  weight: 1,
                  fillColor: '#3b82f6',
                  fillOpacity: 0.12,
                }}
              />
            )}
            <Marker position={posicaoGps} icon={iconeGps}>
              <Tooltip direction="top" offset={[0, -10]}>
                Você está aqui (GPS ao vivo)
              </Tooltip>
            </Marker>
          </>
        )}

        {itensMapa.map((item) => {
          if (item.tipo === 'grupo') {
            return (
              <Marker
                key={item.chave}
                position={[item.latitude, item.longitude]}
                icon={criarIconeGrupo(item.quantidade, item.menorValor, false)}
                eventHandlers={{
                  click: () => clicarGrupo(item),
                }}
              >
                <Tooltip direction="top" offset={[0, -28]}>
                  {item.quantidade} serviços nesta região · a partir de {moeda(item.menorValor)} (clique para ampliar)
                </Tooltip>
              </Marker>
            );
          }

          const s = item.servico;
          return (
            <Marker
              key={s.id}
              position={[s.latMapa, s.lngMapa]}
              icon={criarIconePreco(s, s.id === selecionadoId)}
              eventHandlers={{
                click: () => clicarPino(s),
              }}
            >
              <Tooltip direction="top" offset={[0, -28]}>
                {s.titulo} · {moeda(s.valor)}
                {s.categoria ? ` · ${s.categoria}` : ''}
                {s.distanciaKm != null ? ` (${km(s.distanciaKm)})` : ''}
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
