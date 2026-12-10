import { EsqueletoMetricas } from '../../components/ui/Esqueleto';
import { km, percentual } from '../../utils/formatar';

export function MetricasResumo({ carregando, totalConcluidos, distanciaMedia, pctPertoCasa, raio }) {
  if (carregando) {
    return <EsqueletoMetricas quantidade={3} />;
  }

  return (
    <section className="grade-metricas" aria-label="Resumo geral">
      <article className="cartao metrica metrica--destaque">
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
        <div className="metrica__topo">
          <span className="muted">Trabalhando perto de casa</span>
          <span className="metrica__pill">Raio {raio} km</span>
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
        <span className="muted pequeno">Atuação dentro do raio selecionado</span>
      </article>
    </section>
  );
}

export function GraficoServicosPorBairro({
  carregando,
  bairrosOrdenados,
  maiorBairro,
  ordenacao,
  onMudarOrdenacao,
  bairroFoco,
  onSelecionarBairro,
  normalizarBairro,
}) {
  return (
    <section className="cartao painel-bloco">
      <div className="pagina__cabeca">
        <div>
          <h3>Serviços por bairro</h3>
          <p className="muted">Clique em um bairro para centralizar no mapa territorial</p>
        </div>
        <label className="campo campo--inline">
          Ordenar
          <select value={ordenacao} onChange={(e) => onMudarOrdenacao(e.target.value)}>
            <option value="DESC">Maior volume</option>
            <option value="ASC">Menor volume</option>
            <option value="NOME">Nome (A–Z)</option>
          </select>
        </label>
      </div>

      {carregando ? (
        <p className="muted">Carregando dados por bairro...</p>
      ) : bairrosOrdenados.length === 0 ? (
        <div className="estado">
          <h3>Nenhum serviço registrado por bairro</h3>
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
                onClick={() => onSelecionarBairro(ativo ? null : b.bairro)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelecionarBairro(ativo ? null : b.bairro);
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
  );
}

export function GraficoOfertaDemanda({
  carregando,
  ofertaDemanda,
  maiorOfertaDemanda,
  ofertaDemandaFallback,
  mostrarExportar,
  onExportarCsv,
}) {
  return (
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
          {mostrarExportar && (
            <button type="button" className="btn btn--primario btn--pequeno" onClick={onExportarCsv}>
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

      {carregando ? (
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
  );
}
