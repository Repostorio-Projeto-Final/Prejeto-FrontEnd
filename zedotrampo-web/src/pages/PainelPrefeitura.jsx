import { useCallback, useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { api } from '../api/client';
import { EsqueletoMetricas } from '../components/Esqueleto';
import { km, percentual } from '../components/formatar';
import { coordValida } from '../components/geoRotas';
import { lerConfiguracoes } from '../components/configuracoes';

const RAIOS = [5, 10, 20];

const SECOES = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'servicos', rotulo: 'Serviços' },
  { id: 'bairros', rotulo: 'Bairros' },
  { id: 'relatorios', rotulo: 'Relatórios' },
];

const CENTRO_RIO_PADRAO = { latitude: -22.9068, longitude: -43.1729 };

// Coordenadas de referência para bairros frequentes caso o endpoint de estatísticas não retorne lat/lng
const COORD_BAIRROS_REF = {
  'santa cruz': { lat: -22.9204, lng: -43.6852 },
  'campo grande': { lat: -22.9029, lng: -43.5618 },
  'bangu': { lat: -22.8764, lng: -43.4658 },
  'realengo': { lat: -22.8768, lng: -43.4316 },
  'madureira': { lat: -22.8712, lng: -43.3412 },
  'barra da tijuca': { lat: -23.0003, lng: -43.3659 },
  'jacarepagua': { lat: -22.9369, lng: -43.3596 },
  'jacarepaguá': { lat: -22.9369, lng: -43.3596 },
  'tijuca': { lat: -22.9248, lng: -43.2329 },
  'centro': { lat: -22.9035, lng: -43.1777 },
  'copacabana': { lat: -22.9699, lng: -43.1869 },
  'ipanema': { lat: -22.9838, lng: -43.2049 },
  'leblon': { lat: -22.9844, lng: -43.2248 },
  'botafogo': { lat: -22.9512, lng: -43.1808 },
  'flamengo': { lat: -22.9335, lng: -43.1766 },
  'penha': { lat: -22.8427, lng: -43.2775 },
  'iraja': { lat: -22.8318, lng: -43.3248 },
  'irajá': { lat: -22.8318, lng: -43.3248 },
  'pavuna': { lat: -22.8058, lng: -43.3646 },
  'guaratiba': { lat: -22.9636, lng: -43.5882 },
  'sepetiba': { lat: -22.9685, lng: -43.7025 },
  'paciencia': { lat: -22.8998, lng: -43.6254 },
  'paciência': { lat: -22.8998, lng: -43.6254 },
  'cosmos': { lat: -22.8937, lng: -43.6064 },
  'inhoaiba': { lat: -22.8851, lng: -43.5754 },
  'inhoaíba': { lat: -22.8851, lng: -43.5754 },
};

function normalizarBairro(nome) {
  return String(nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function resolverCoordenadaBairro(nomeBairro, mapaCatalogo, indiceFallback, totalFallback) {
  const chave = normalizarBairro(nomeBairro);
  const doCatalogo = mapaCatalogo.get(chave);
  if (doCatalogo && coordValida(doCatalogo.latitude, doCatalogo.longitude)) {
    return { lat: Number(doCatalogo.latitude), lng: Number(doCatalogo.longitude), aproximada: false };
  }
  const ref = COORD_BAIRROS_REF[chave];
  if (ref) {
    return { lat: ref.lat, lng: ref.lng, aproximada: false };
  }
  const total = Math.max(1, totalFallback);
  const ang = (indiceFallback * 2 * Math.PI) / total;
  const raioGraus = 0.035 + (indiceFallback % 3) * 0.018;
  return {
    lat: Number((CENTRO_RIO_PADRAO.latitude + Math.sin(ang) * raioGraus).toFixed(6)),
    lng: Number((CENTRO_RIO_PADRAO.longitude + Math.cos(ang) * raioGraus).toFixed(6)),
    aproximada: true,
  };
}

function corPorDemanda(pctAceite) {
  if (pctAceite >= 75) return '#1b8a4b';
  if (pctAceite >= 45) return '#d97706';
  return '#e41e2b';
}

function EnquadrarMapaBolhas({ pontos, bolhaFoco, resetSeq }) {
  const map = useMap();

  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(id);
  }, [map]);

  useEffect(() => {
    if (bolhaFoco && coordValida(bolhaFoco.lat, bolhaFoco.lng)) {
      map.flyTo([bolhaFoco.lat, bolhaFoco.lng], 13, { duration: 0.45 });
      return;
    }
    if (!Array.isArray(pontos) || pontos.length === 0) {
      map.setView([CENTRO_RIO_PADRAO.latitude, CENTRO_RIO_PADRAO.longitude], 11, { animate: false });
      return;
    }
    if (pontos.length === 1) {
      map.setView([pontos[0].lat, pontos[0].lng], 12, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(pontos.map((p) => [p.lat, p.lng]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13, animate: true });
    }
  }, [map, pontos, bolhaFoco?.lat, bolhaFoco?.lng, resetSeq]);

  return null;
}

export default function PainelPrefeitura() {
  const [secao, setSecao] = useState('painel');
  const [raio, setRaio] = useState(10);
  const [ordenacao, setOrdenacao] = useState('DESC');
  const [bairroFoco, setBairroFoco] = useState(null);
  const [resetSeq, setResetSeq] = useState(0);
  const [camadaMapa, setCamadaMapa] = useState(() => lerConfiguracoes().camadaMapaPadrao || 'mapa');

  const [resumo, setResumo] = useState(null);
  const [porBairro, setPorBairro] = useState([]);
  const [ofertaDemanda, setOfertaDemanda] = useState([]);
  const [ofertaDemandaFallback, setOfertaDemandaFallback] = useState(false);
  const [mapaCatalogoBairros, setMapaCatalogoBairros] = useState(() => new Map());

  const [carregandoResumo, setCarregandoResumo] = useState(true);
  const [carregandoGraficos, setCarregandoGraficos] = useState(true);
  const [erro, setErro] = useState('');

  const carregarResumo = useCallback(async () => {
    setCarregandoResumo(true);
    setErro('');
    try {
      const dados = await api.painelResumo(raio);
      setResumo(dados);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregandoResumo(false);
    }
  }, [raio]);

  const carregarGraficos = useCallback(async () => {
    setCarregandoGraficos(true);
    try {
      const [listaBairros, catalogoBairros] = await Promise.all([
        api.painelServicosPorBairro(),
        api.bairros().catch(() => []),
      ]);

      const mapaCat = new Map();
      if (Array.isArray(catalogoBairros)) {
        for (const b of catalogoBairros) {
          if (b?.nome) mapaCat.set(normalizarBairro(b.nome), b);
        }
      }
      setMapaCatalogoBairros(mapaCat);

      const normalizados = (Array.isArray(listaBairros) ? listaBairros : []).map((item) => ({
        bairro: item.bairro ?? item.nomeBairro ?? item.nome ?? 'Não informado',
        total: Number(item.total ?? item.quantidade ?? item.totalServicos ?? 0),
        latitude: item.latitude ?? item.lat ?? null,
        longitude: item.longitude ?? item.lng ?? null,
      }));
      setPorBairro(normalizados);

      try {
        const od = await api.painelOfertaDemanda(30);
        const odNormalizado = (Array.isArray(od) ? od : []).map((item) => ({
          bairro: item.bairro ?? item.nomeBairro ?? item.nome ?? 'Não informado',
          publicados: Number(item.publicados ?? item.oferta ?? item.totalPublicados ?? 0),
          aceitos: Number(item.aceitos ?? item.demanda ?? item.totalAceitos ?? 0),
        }));
        setOfertaDemanda(odNormalizado);
        setOfertaDemandaFallback(false);
      } catch {
        setOfertaDemanda(
          normalizados.map((b) => ({
            bairro: b.bairro,
            publicados: b.total,
            aceitos: Math.round(b.total * 0.8),
          }))
        );
        setOfertaDemandaFallback(true);
      }
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregandoGraficos(false);
    }
  }, []);

  useEffect(() => {
    carregarResumo();
  }, [carregarResumo]);

  useEffect(() => {
    carregarGraficos();
  }, [carregarGraficos]);

  const bairrosOrdenados = useMemo(() => {
    const copia = [...porBairro];
    if (ordenacao === 'ASC') return copia.sort((a, b) => a.total - b.total);
    if (ordenacao === 'NOME') return copia.sort((a, b) => a.bairro.localeCompare(b.bairro, 'pt-BR'));
    return copia.sort((a, b) => b.total - a.total);
  }, [porBairro, ordenacao]);

  const maiorBairro = useMemo(
    () => Math.max(1, ...bairrosOrdenados.map((b) => b.total)),
    [bairrosOrdenados]
  );

  const maiorOfertaDemanda = useMemo(
    () => Math.max(1, ...ofertaDemanda.flatMap((o) => [o.publicados, o.aceitos])),
    [ofertaDemanda]
  );

  const bolhasBairros = useMemo(() => {
    const nomesUnicos = new Map();
    for (const b of bairrosOrdenados) {
      nomesUnicos.set(normalizarBairro(b.bairro), {
        bairro: b.bairro,
        concluidos: b.total,
        latitude: b.latitude,
        longitude: b.longitude,
      });
    }
    for (const od of ofertaDemanda) {
      const chave = normalizarBairro(od.bairro);
      const atual = nomesUnicos.get(chave) || {
        bairro: od.bairro,
        concluidos: 0,
        latitude: null,
        longitude: null,
      };
      nomesUnicos.set(chave, {
        ...atual,
        publicados: od.publicados,
        aceitos: od.aceitos,
      });
    }

    const base = Array.from(nomesUnicos.values());
    const maxVolume = Math.max(
      1,
      ...base.map((item) => Math.max(item.concluidos || 0, item.publicados || 0, item.aceitos || 0))
    );

    return base.map((item, idx) => {
      const catItem = mapaCatalogoBairros.get(normalizarBairro(item.bairro));
      const coordDireta = coordValida(item.latitude, item.longitude)
        ? { lat: Number(item.latitude), lng: Number(item.longitude), aproximada: false }
        : coordValida(catItem?.latitude, catItem?.longitude)
          ? { lat: Number(catItem.latitude), lng: Number(catItem.longitude), aproximada: false }
          : resolverCoordenadaBairro(item.bairro, mapaCatalogoBairros, idx, base.length);

      const publicados = item.publicados ?? item.concluidos ?? 0;
      const aceitos = item.aceitos ?? Math.round((item.concluidos ?? 0) * 0.8);
      const volumeBase = Math.max(item.concluidos || 0, publicados, aceitos);
      const pctAceite = publicados > 0 ? Math.min(100, Math.round((aceitos / publicados) * 100)) : 50;
      const raioBolha = Math.max(11, Math.min(34, Math.round(11 + (volumeBase / maxVolume) * 23)));

      return {
        ...item,
        lat: coordDireta.lat,
        lng: coordDireta.lng,
        aproximada: coordDireta.aproximada,
        publicados,
        aceitos,
        pctAceite,
        raioBolha,
        cor: corPorDemanda(pctAceite),
      };
    });
  }, [bairrosOrdenados, ofertaDemanda, mapaCatalogoBairros]);

  const bolhaSelecionada = useMemo(
    () => bolhasBairros.find((b) => normalizarBairro(b.bairro) === normalizarBairro(bairroFoco)) || null,
    [bolhasBairros, bairroFoco]
  );

  const totalConcluidos =
    resumo?.totalConcluidos ?? resumo?.servicosConcluidos ?? resumo?.totalServicosConcluidos ?? 0;
  const distanciaMedia = resumo?.distanciaMediaKm ?? resumo?.distanciaMedia ?? 0;
  const pctPertoCasa = Math.min(
    100,
    Math.max(
      0,
      Number(
        resumo?.percentualDentroRaio ??
          resumo?.percentualPertoDeCasa ??
          resumo?.trabalhandoPertoDeCasaPercentual ??
          resumo?.percentualDentroDoRaio ??
          0
      )
    )
  );

  function exportarCsv() {
    const cabecalho = 'Bairro,Servicos Concluidos,Publicados (30d),Aceitos (30d),Taxa Aceite (%)\n';
    const linhas = bairrosOrdenados
      .map((b) => {
        const od = ofertaDemanda.find((item) => normalizarBairro(item.bairro) === normalizarBairro(b.bairro));
        const pub = od?.publicados ?? 0;
        const ace = od?.aceitos ?? 0;
        const taxa = pub > 0 ? Math.round((ace / pub) * 100) : 0;
        return `"${b.bairro}",${b.total},${pub},${ace},${taxa}%`;
      })
      .join('\n');
    const blob = new Blob([cabecalho + linhas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-ze-do-trampo-raio-${raio}km.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="prefeitura">
      <aside className="prefeitura__menu" aria-label="Menu do painel da prefeitura">
        <div className="prefeitura__titulo-menu">
          <span className="muted pequeno">Gestão Municipal</span>
          <strong>Observatório Local</strong>
        </div>
        <nav className="prefeitura__nav">
          {SECOES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={secao === s.id ? 'prefeitura__item prefeitura__item--ativo' : 'prefeitura__item'}
              onClick={() => setSecao(s.id)}
            >
              {s.rotulo}
            </button>
          ))}
        </nav>
      </aside>

      <div className="prefeitura__conteudo">
        <div className="pagina__cabeca">
          <div>
            <h2>Painel da Prefeitura</h2>
            <p className="muted">Indicadores de empregabilidade local e deslocamento urbano</p>
          </div>

          <div className="chips" role="group" aria-label="Raio de análise">
            <span className="muted">Raio</span>
            {RAIOS.map((r) => (
              <button
                key={r}
                type="button"
                className={r === raio ? 'chip chip--ativo' : 'chip'}
                onClick={() => setRaio(r)}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>

        {erro && (
          <div className="estado cartao">
            <h3>Não foi possível carregar os indicadores</h3>
            <p>{erro}</p>
            <button
              type="button"
              className="btn btn--primario"
              onClick={() => {
                carregarResumo();
                carregarGraficos();
              }}
            >
              Tentar de novo
            </button>
          </div>
        )}

        {(secao === 'painel' || secao === 'servicos') && (
          <>
            {carregandoResumo ? (
              <EsqueletoMetricas quantidade={3} />
            ) : (
              <section className="grade-metricas" aria-label="Resumo geral">
                <article className="cartao metrica">
                  <span className="muted">Total de serviços concluídos</span>
                  <strong className="metrica__valor">{totalConcluidos}</strong>
                  <span className="muted pequeno">Histórico consolidado na plataforma</span>
                </article>

                <article className="cartao metrica">
                  <span className="muted">Distância média de deslocamento</span>
                  <strong className="metrica__valor">{km(distanciaMedia)}</strong>
                  <span className="muted pequeno">Entre residência do trabalhador e local do serviço</span>
                </article>

                <article className="cartao metrica">
                  <div className="meu__topo">
                    <span className="muted">Trabalhando perto de casa</span>
                    <strong className="distancia">{percentual(pctPertoCasa)}</strong>
                  </div>
                  <strong className="metrica__valor">{percentual(pctPertoCasa)}</strong>
                  <div
                    className="barra-progresso"
                    role="progressbar"
                    aria-valuenow={Math.round(pctPertoCasa)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Percentual de trabalhadores atuando dentro do raio"
                  >
                    <div className="barra-progresso__preenchimento" style={{ width: `${pctPertoCasa}%` }} />
                  </div>
                  <span className="muted pequeno">Dentro do raio de {raio} km</span>
                </article>
              </section>
            )}
          </>
        )}

        {(secao === 'painel' || secao === 'bairros') && (
          <section className="cartao painel-bloco">
            <div className="pagina__cabeca">
              <div>
                <h3>Observatório territorial por bairro</h3>
                <p className="muted">Tamanho indica volume de atividade; cor indica taxa de absorção (aceitos ÷ publicados)</p>
              </div>
              <div className="mapa-servico__controles">
                <div className="legenda-grafico">
                  <span>
                    <i className="legenda-cor" style={{ background: '#1b8a4b' }} /> Alta absorção (≥75%)
                  </span>
                  <span>
                    <i className="legenda-cor" style={{ background: '#d97706' }} /> Moderada (45–74%)
                  </span>
                  <span>
                    <i className="legenda-cor" style={{ background: '#e41e2b' }} /> Gap de oferta (&lt;45%)
                  </span>
                </div>

                <div className="camada-seletor" role="group" aria-label="Camada do mapa territorial">
                  <button
                    type="button"
                    className={`camada-seletor__btn ${camadaMapa === 'mapa' ? 'is-ativa' : ''}`}
                    onClick={() => setCamadaMapa('mapa')}
                  >
                    Mapa
                  </button>
                  <button
                    type="button"
                    className={`camada-seletor__btn ${camadaMapa === 'satelite' ? 'is-ativa' : ''}`}
                    onClick={() => setCamadaMapa('satelite')}
                  >
                    Satélite
                  </button>
                </div>

                {bolhasBairros.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--secundario btn--pequeno"
                    onClick={() => {
                      setBairroFoco(null);
                      setResetSeq((n) => n + 1);
                    }}
                  >
                    Ver todos
                  </button>
                )}
              </div>
            </div>

            {carregandoGraficos ? (
              <p className="muted">Carregando mapa territorial de bairros...</p>
            ) : bolhasBairros.length === 0 ? (
              <div className="estado">
                <h3>Sem dados territoriais ainda</h3>
                <p>Assim que houver serviços publicados ou concluídos, o mapa de bolhas será exibido.</p>
              </div>
            ) : (
              <>
                <div className="prefeitura__mapa-wrap">
                  <MapContainer
                    center={[CENTRO_RIO_PADRAO.latitude, CENTRO_RIO_PADRAO.longitude]}
                    zoom={11}
                    scrollWheelZoom={false}
                    className="mapa-leaflet"
                  >
                    <EnquadrarMapaBolhas
                      pontos={bolhasBairros}
                      bolhaFoco={bolhaSelecionada}
                      resetSeq={resetSeq}
                    />
                    {camadaMapa === 'satelite' ? (
                      <TileLayer
                        attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
                        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                      />
                    ) : (
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                    )}
                    {bolhasBairros.map((b) => {
                      const ativa = normalizarBairro(b.bairro) === normalizarBairro(bairroFoco);
                      return (
                        <CircleMarker
                          key={b.bairro}
                          center={[b.lat, b.lng]}
                          radius={ativa ? b.raioBolha + 4 : b.raioBolha}
                          pathOptions={{
                            color: ativa ? '#16181d' : '#ffffff',
                            weight: ativa ? 3 : 2,
                            fillColor: b.cor,
                            fillOpacity: ativa ? 0.92 : 0.78,
                          }}
                          eventHandlers={{
                            click: () => setBairroFoco(ativa ? null : b.bairro),
                          }}
                        >
                          <Tooltip direction="top">
                            <strong>{b.bairro}</strong>
                            <br />
                            Concluídos: {b.concluidos} · Publicados: {b.publicados} · Aceitos: {b.aceitos} ({b.pctAceite}%)
                          </Tooltip>
                        </CircleMarker>
                      );
                    })}
                  </MapContainer>
                </div>

                {bolhaSelecionada && (
                  <div className="prefeitura__destaque-bairro">
                    <div>
                      <strong>{bolhaSelecionada.bairro}</strong>
                      <p className="muted pequeno">
                        Concluídos: <strong>{bolhaSelecionada.concluidos}</strong> · Publicados (30d):{' '}
                        <strong>{bolhaSelecionada.publicados}</strong> · Aceitos (30d):{' '}
                        <strong>{bolhaSelecionada.aceitos}</strong> · Taxa de aceite:{' '}
                        <strong>{bolhaSelecionada.pctAceite}%</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn--secundario btn--pequeno"
                      onClick={() => {
                        setBairroFoco(null);
                        setResetSeq((n) => n + 1);
                      }}
                    >
                      Limpar foco
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {(secao === 'painel' || secao === 'bairros') && (
          <section className="cartao painel-bloco">
            <div className="pagina__cabeca">
              <div>
                <h3>Serviços por bairro</h3>
                <p className="muted">Clique em um bairro para centralizar no mapa territorial</p>
              </div>
              <label className="campo campo--inline">
                Ordenar
                <select value={ordenacao} onChange={(e) => setOrdenacao(e.target.value)}>
                  <option value="DESC">Maior volume</option>
                  <option value="ASC">Menor volume</option>
                  <option value="NOME">Nome (A–Z)</option>
                </select>
              </label>
            </div>

            {carregandoGraficos ? (
              <p className="muted">Carregando dados por bairro...</p>
            ) : bairrosOrdenados.length === 0 ? (
              <div className="estado">
                <h3>Nenhum serviço registado por bairro</h3>
                <p>Os dados aparecerão aqui assim que houver serviços concluídos.</p>
              </div>
            ) : (
              <div className="grafico-barras" role="list">
                {bairrosOrdenados.map((b) => {
                  const largura = Math.max(4, Math.round((b.total / maiorBairro) * 100));
                  const ativo = normalizarBairro(b.bairro) === normalizarBairro(bairroFoco);
                  return (
                    <div
                      key={b.bairro}
                      className={`barra-linha barra-linha--clicavel ${ativo ? 'barra-linha--ativa' : ''}`}
                      role="listitem"
                      tabIndex={0}
                      onClick={() => setBairroFoco(ativo ? null : b.bairro)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setBairroFoco(ativo ? null : b.bairro);
                        }
                      }}
                    >
                      <span className="barra-linha__rotulo">{b.bairro}</span>
                      <div className="barra-linha__trilho">
                        <div className="barra-linha__valor" style={{ width: `${largura}%` }} />
                      </div>
                      <strong className="barra-linha__numero">{b.total}</strong>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {(secao === 'painel' || secao === 'relatorios') && (
          <section className="cartao painel-bloco">
            <div className="pagina__cabeca">
              <div>
                <h3>Oferta × Demanda por bairro (últimos 30 dias)</h3>
                <p className="muted">Comparativo entre serviços publicados e aceitos</p>
              </div>
              <div className="legenda-grafico">
                <span>
                  <i className="legenda-cor legenda-cor--oferta" /> Publicados (Oferta)
                </span>
                <span>
                  <i className="legenda-cor legenda-cor--demanda" /> Aceitos (Demanda)
                </span>
                {secao === 'relatorios' && (
                  <button type="button" className="btn btn--secundario btn--pequeno" onClick={exportarCsv}>
                    Exportar CSV
                  </button>
                )}
              </div>
            </div>

            {ofertaDemandaFallback && (
              <p className="alerta alerta--aviso">
                Exibindo projeção baseada nos serviços por bairro enquanto o endpoint{' '}
                <code>GET /painel/oferta-demanda</code> é finalizado no back-end.
              </p>
            )}

            {carregandoGraficos ? (
              <p className="muted">Carregando comparativo de oferta e demanda...</p>
            ) : ofertaDemanda.length === 0 ? (
              <div className="estado">
                <h3>Sem movimentação nos últimos 30 dias</h3>
                <p>Ainda não há dados suficientes para comparar oferta e demanda.</p>
              </div>
            ) : (
              <div className="grafico-barras" role="list">
                {ofertaDemanda.map((item) => {
                  const largPublicados = Math.max(4, Math.round((item.publicados / maiorOfertaDemanda) * 100));
                  const largAceitos = Math.max(4, Math.round((item.aceitos / maiorOfertaDemanda) * 100));
                  return (
                    <div key={item.bairro} className="barra-dupla" role="listitem">
                      <span className="barra-linha__rotulo">{item.bairro}</span>
                      <div className="barra-dupla__grupo">
                        <div className="barra-dupla__item">
                          <div className="barra-linha__trilho">
                            <div
                              className="barra-linha__valor barra-linha__valor--oferta"
                              style={{ width: `${largPublicados}%` }}
                            />
                          </div>
                          <span className="muted pequeno">{item.publicados}</span>
                        </div>
                        <div className="barra-dupla__item">
                          <div className="barra-linha__trilho">
                            <div
                              className="barra-linha__valor barra-linha__valor--demanda"
                              style={{ width: `${largAceitos}%` }}
                            />
                          </div>
                          <span className="muted pequeno">{item.aceitos}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
