export default function FiltrosBusca({
  usandoGps,
  gpsStatus,
  modoGps,
  onAtivarGps,
  bairros,
  bairroId,
  onMudarBairro,
  raios,
  raio,
  onMudarRaio,
  buscaTexto,
  onMudarBuscaTexto,
  categorias = [],
  totalServicos = 0,
  categoriaAtiva = 'TODAS',
  onMudarCategoria,
  ordenacao = 'DISTANCIA',
  onMudarOrdenacao,
  temFiltroAtivo = false,
  onLimparFiltros,
}) {
  return (
    <section className="filtros-painel" aria-label="Filtros de busca de serviços">
      <div className="filtros-painel__linha">
        <div className="filtros-painel__grupo">
          <button
            type="button"
            className={usandoGps ? 'chip chip--gps is-ativo' : 'chip chip--gps'}
            onClick={onAtivarGps}
            aria-pressed={usandoGps}
            title="Usar sua localização atual via GPS"
          >
            {gpsStatus === 'buscando' && modoGps ? (
              'Buscando GPS...'
            ) : usandoGps ? (
              <>
                <span className="filtros-painel__pulso" aria-hidden="true" />
                GPS ao vivo
              </>
            ) : (
              'Usar meu GPS'
            )}
          </button>

          <label className="campo campo--inline filtros-painel__bairro">
            <span>Bairro</span>
            <select value={bairroId ?? ''} onChange={(e) => onMudarBairro(e.target.value)}>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="filtros-painel__raios" role="group" aria-label="Raio de busca">
          <span className="filtros-painel__rotulo">Raio</span>
          <div className="filtros-painel__segmentado">
            {raios.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={r === raio}
                className={r === raio ? 'filtros-painel__seg is-ativo' : 'filtros-painel__seg'}
                onClick={() => onMudarRaio(r)}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="filtros-painel__linha filtros-painel__linha--busca">
        <div className="filtros-painel__campo-busca">
          <label className="sr-only" htmlFor="campo-busca-servicos">
            Buscar serviço por título, empresa ou bairro
          </label>
          <input
            id="campo-busca-servicos"
            type="search"
            value={buscaTexto}
            onChange={(e) => onMudarBuscaTexto(e.target.value)}
            placeholder="Buscar por função, empresa ou bairro..."
          />
          {buscaTexto && (
            <button
              type="button"
              className="filtros-painel__limpar-input"
              onClick={() => onMudarBuscaTexto('')}
              aria-label="Limpar texto da busca"
            >
              Limpar
            </button>
          )}
        </div>

        <label className="campo campo--inline filtros-painel__ordenar">
          <span>Ordenar</span>
          <select value={ordenacao} onChange={(e) => onMudarOrdenacao(e.target.value)}>
            <option value="DISTANCIA">Mais próximos</option>
            <option value="MAIOR_VALOR">Maior valor</option>
            <option value="MAIS_CEDO">Início mais próximo</option>
          </select>
        </label>
      </div>

      {(categorias.length > 0 || temFiltroAtivo) && (
        <div className="filtros-painel__rodape">
          <div className="chips" role="group" aria-label="Filtrar por categoria">
            <button
              type="button"
              aria-pressed={categoriaAtiva === 'TODAS'}
              className={categoriaAtiva === 'TODAS' ? 'chip chip--ativo' : 'chip'}
              onClick={() => onMudarCategoria('TODAS')}
            >
              Todas ({totalServicos})
            </button>
            {categorias.map((cat) => (
              <button
                key={cat.nome}
                type="button"
                aria-pressed={categoriaAtiva === cat.nome}
                className={categoriaAtiva === cat.nome ? 'chip chip--ativo' : 'chip'}
                onClick={() => onMudarCategoria(cat.nome)}
              >
                {cat.nome} ({cat.quantidade})
              </button>
            ))}
          </div>

          {temFiltroAtivo && (
            <button type="button" className="btn btn--texto btn--pequeno" onClick={onLimparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>
      )}
    </section>
  );
}
