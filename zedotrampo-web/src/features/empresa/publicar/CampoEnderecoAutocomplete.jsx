export default function CampoEnderecoAutocomplete({
  value,
  onChange,
  buscando,
  sugestoes,
  onSelecionarSugestao,
}) {
  return (
    <div className="campo autocomplete-campo">
      <label htmlFor="pub-rua">Rua / Avenida ou ponto de referência</label>
      <input
        id="pub-rua"
        type="text"
        autoComplete="off"
        placeholder="Ex.: Rua Coronel Agostinho ou Av. Brasil"
        maxLength={140}
        value={value}
        onChange={onChange}
      />
      {buscando && (
        <span className="muted pequeno autocomplete-campo__status">Buscando endereços...</span>
      )}
      {sugestoes.length > 0 && (
        <div className="autocomplete-lista" role="listbox" aria-label="Sugestões de endereço">
          {sugestoes.map((item, idx) => (
            <button
              key={`${item.latitude}-${item.longitude}-${idx}`}
              type="button"
              role="option"
              className="autocomplete-item"
              onClick={() => onSelecionarSugestao(item)}
            >
              <strong>{item.titulo}</strong>
              <span>{item.subtitulo}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
