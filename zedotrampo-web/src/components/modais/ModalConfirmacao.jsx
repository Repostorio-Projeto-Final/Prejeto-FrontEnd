import Modal from './Modal';

export default function ModalConfirmacao({
  titulo,
  mensagem,
  rotuloConfirmar = 'Confirmar',
  perigo = false,
  carregando = false,
  erro = '',
  onConfirmar,
  onFechar,
}) {
  return (
    <Modal titulo={titulo} onFechar={onFechar}>
      <p className="modal__subtitulo">{mensagem}</p>
      {erro && (
        <p className="alerta alerta--erro" role="alert">
          {erro}
        </p>
      )}
      <div className="modal__acoes">
        <button type="button" className="btn btn--secundario" onClick={onFechar} disabled={carregando}>
          Voltar
        </button>
        <button
          type="button"
          className={`btn ${perigo ? 'btn--perigo' : 'btn--primario'}`}
          onClick={onConfirmar}
          disabled={carregando}
        >
          {carregando ? 'Processando...' : rotuloConfirmar}
        </button>
      </div>
    </Modal>
  );
}
