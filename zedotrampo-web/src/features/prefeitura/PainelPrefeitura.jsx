import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/apiClient';
import { coordValida } from '../../services/geoRotas';
import { lerConfiguracoes } from '../../utils/configuracoes';
import MapaTerritorialBairros from './MapaTerritorialBairros';
import {
  GraficoOfertaDemanda,
  GraficoServicosPorBairro,
  MetricasResumo,
} from './GraficosPrefeitura';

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
          <MetricasResumo
            carregando={carregandoResumo}
            totalConcluidos={totalConcluidos}
            distanciaMedia={distanciaMedia}
            pctPertoCasa={pctPertoCasa}
            raio={raio}
          />
        )}

        {(secao === 'painel' || secao === 'bairros') && (
          <>
            <MapaTerritorialBairros
              carregandoGraficos={carregandoGraficos}
              bolhasBairros={bolhasBairros}
              bairroFoco={bairroFoco}
              bolhaSelecionada={bolhaSelecionada}
              resetSeq={resetSeq}
              camadaMapa={camadaMapa}
              onMudarCamada={setCamadaMapa}
              onSelecionarBairro={setBairroFoco}
              onLimparFoco={() => {
                setBairroFoco(null);
                setResetSeq((n) => n + 1);
              }}
              normalizarBairro={normalizarBairro}
            />

            <GraficoServicosPorBairro
              carregando={carregandoGraficos}
              bairrosOrdenados={bairrosOrdenados}
              maiorBairro={maiorBairro}
              ordenacao={ordenacao}
              onMudarOrdenacao={setOrdenacao}
              bairroFoco={bairroFoco}
              onSelecionarBairro={setBairroFoco}
              normalizarBairro={normalizarBairro}
            />
          </>
        )}

        {(secao === 'painel' || secao === 'relatorios') && (
          <GraficoOfertaDemanda
            carregando={carregandoGraficos}
            ofertaDemanda={ofertaDemanda}
            maiorOfertaDemanda={maiorOfertaDemanda}
            ofertaDemandaFallback={ofertaDemandaFallback}
            mostrarExportar={secao === 'relatorios'}
            onExportarCsv={exportarCsv}
          />
        )}
      </div>
    </div>
  );
}
