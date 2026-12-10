export default function ResumoReputacao({ reputacao, titulo = 'Reputação', compacto = false }) {
  if (!reputacao) return null;

  const notaMedia = reputacao.notaMedia != null ? Number(reputacao.notaMedia) : null;
  const totalAvaliacoes = Number(reputacao.totalAvaliacoes || 0);
  const totalConcluidos = Number(reputacao.totalConcluidos || 0);
  const taxaComparecimento =
    reputacao.taxaComparecimento != null ? Number(reputacao.taxaComparecimento) : null;
  const tags = Array.isArray(reputacao.principaisTags) ? reputacao.principaisTags : [];

  const semHistorico = totalAvaliacoes === 0 && totalConcluidos === 0;

  return (
    <div className={`reputacao ${compacto ? 'reputacao--compacta' : ''}`} aria-label={titulo}>
      {titulo && <span className="reputacao__titulo">{titulo}</span>}

      {semHistorico ? (
        <p className="muted pequeno">Primeiras atividades na plataforma · Sem avaliações ainda</p>
      ) : (
        <>
          <div className="reputacao__metricas">
            <span className="reputacao__nota">
              <span className="reputacao__estrela" aria-hidden="true">★</span>
              {notaMedia != null && totalAvaliacoes > 0 ? (
                <>
                  <strong>
                    {notaMedia.toLocaleString('pt-BR', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </strong>
                  <span className="muted">
                    {' '}
                    ({totalAvaliacoes} {totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'})
                  </span>
                </>
              ) : (
                <span className="muted">Sem notas ainda</span>
              )}
            </span>

            <span className="reputacao__item">
              <strong>{totalConcluidos}</strong>{' '}
              {totalConcluidos === 1 ? 'serviço concluído' : 'serviços concluídos'}
            </span>

            {taxaComparecimento != null && (
              <span className="reputacao__item">
                <strong>
                  {taxaComparecimento.toLocaleString('pt-BR', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 1,
                  })}
                  %
                </strong>{' '}
                comparecimento
              </span>
            )}
          </div>

          {tags.length > 0 && (
            <div className="reputacao__tags" aria-label="Destaques mais elogiados">
              {tags.map((item) => {
                const nome = typeof item === 'string' ? item : item.tag;
                const qtd = typeof item === 'object' && item?.quantidade ? item.quantidade : null;
                return (
                  <span key={nome} className="reputacao__tag">
                    {nome}
                    {qtd != null && qtd > 1 ? ` · ${qtd}` : ''}
                  </span>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
