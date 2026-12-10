export function EsqueletoLista({ linhas = 4 }) {
  return (
    <div className="busca__lista" aria-busy="true" aria-label="Carregando lista">
      {Array.from({ length: linhas }).map((_, i) => (
        <div key={i} className="servico esqueleto-card">
          <div className="esqueleto esqueleto--quadrado" />
          <div className="esqueleto-coluna">
            <div className="esqueleto esqueleto--titulo" />
            <div className="esqueleto esqueleto--linha" />
            <div className="esqueleto esqueleto--curta" />
          </div>
          <div className="esqueleto esqueleto--botao" />
        </div>
      ))}
    </div>
  );
}

export function EsqueletoCartoes({ quantidade = 3 }) {
  return (
    <div className="grade-cartoes" aria-busy="true" aria-label="Carregando cartões">
      {Array.from({ length: quantidade }).map((_, i) => (
        <div key={i} className="cartao esqueleto-coluna">
          <div className="esqueleto esqueleto--curta" />
          <div className="esqueleto esqueleto--titulo" />
          <div className="esqueleto esqueleto--linha" />
          <div className="esqueleto esqueleto--botao" />
        </div>
      ))}
    </div>
  );
}

export function EsqueletoMetricas({ quantidade = 3 }) {
  return (
    <div className="grade-metricas" aria-busy="true" aria-label="Carregando indicadores">
      {Array.from({ length: quantidade }).map((_, i) => (
        <div key={i} className="cartao esqueleto-coluna">
          <div className="esqueleto esqueleto--curta" />
          <div className="esqueleto esqueleto--grande" />
          <div className="esqueleto esqueleto--linha" />
        </div>
      ))}
    </div>
  );
}
