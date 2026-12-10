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
}) {
  return (
    <div className="filtros">
      <button
        type="button"
        className={usandoGps ? 'chip chip--ativo' : 'chip'}
        onClick={onAtivarGps}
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
        <select value={bairroId ?? ''} onChange={(e) => onMudarBairro(e.target.value)}>
          {bairros.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nome}
            </option>
          ))}
        </select>
      </label>

      <div className="chips" role="group" aria-label="Raio de busca">
        <span className="muted">Raio</span>
        {raios.map((r) => (
          <button
            key={r}
            type="button"
            className={r === raio ? 'chip chip--ativo' : 'chip'}
            onClick={() => onMudarRaio(r)}
          >
            {r} km
          </button>
        ))}
      </div>
    </div>
  );
}
