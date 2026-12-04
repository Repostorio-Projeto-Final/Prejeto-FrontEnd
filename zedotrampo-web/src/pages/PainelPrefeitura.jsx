import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { EsqueletoMetricas } from '../components/Esqueleto';
import { km, percentual } from '../components/formatar';

const RAIOS = [5, 10, 20];

const SECOES = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'servicos', rotulo: 'Serviços' },
  { id: 'bairros', rotulo: 'Bairros' },
  { id: 'relatorios', rotulo: 'Relatórios' },
];

export default function PainelPrefeitura() {
  const [secao, setSecao] = useState('painel');
  const [raio, setRaio] = useState(10);
  const [ordenacao, setOrdenacao] = useState('DESC');

  const [resumo, setResumo] = useState(null);
  const [porBairro, setPorBairro] = useState([]);
  const [ofertaDemanda, setOfertaDemanda] = useState([]);
  const [ofertaDemandaFallback, setOfertaDemandaFallback] = useState(false);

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
      const listaBairros = await api.painelServicosPorBairro();
      const normalizados = (Array.isArray(listaBairros) ? listaBairros : []).map((item) => ({
        bairro: item.bairro ?? item.nomeBairro ?? item.nome ?? 'Não informado',
        total: Number(item.total ?? item.quantidade ?? item.totalServicos ?? 0),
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
          })),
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
    [bairrosOrdenados],
  );

  const maiorOfertaDemanda = useMemo(
    () => Math.max(1, ...ofertaDemanda.flatMap((o) => [o.publicados, o.aceitos])),
    [ofertaDemanda],
  );

  const totalConcluidos =
    resumo?.totalConcluidos ?? resumo?.servicosConcluidos ?? resumo?.totalServicosConcluidos ?? 0;
  const distanciaMedia = resumo?.distanciaMediaKm ?? resumo?.distanciaMedia ?? 0;
  const pctPertoCasa = Math.min(
    100,
    Math.max(
      0,
      Number(
        resumo?.percentualPertoDeCasa ??
          resumo?.trabalhandoPertoDeCasaPercentual ??
          resumo?.percentualDentroDoRaio ??
          0,
      ),
    ),
  );

  function exportarCsv() {
    const cabecalho = 'Bairro,Servicos Concluidos,Publicados (30d),Aceitos (30d)\n';
    const linhas = bairrosOrdenados
      .map((b) => {
        const od = ofertaDemanda.find((item) => item.bairro === b.bairro);
        return `"${b.bairro}",${b.total},${od?.publicados ?? 0},${od?.aceitos ?? 0}`;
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
                <h3>Serviços por bairro</h3>
                <p className="muted">Distribuição de atendimentos realizados por região</p>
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
                {bairrosOrdenados.map((item) => {
                  const largura = Math.max(4, Math.round((item.total / maiorBairro) * 100));
                  return (
                    <div key={item.bairro} className="barra-linha" role="listitem">
                      <span className="barra-linha__rotulo">{item.bairro}</span>
                      <div className="barra-linha__trilho">
                        <div className="barra-linha__valor" style={{ width: `${largura}%` }} />
                      </div>
                      <strong className="barra-linha__numero">{item.total}</strong>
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
