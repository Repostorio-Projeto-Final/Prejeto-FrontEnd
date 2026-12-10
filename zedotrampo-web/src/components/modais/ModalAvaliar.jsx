import { useState } from 'react';
import Modal from './Modal';
import Estrelas from '../ui/Estrelas';
import { api } from '../../services/apiClient';
import { marcarAvaliado } from '../../utils/storageAvaliados';

const TAGS_POR_PERFIL = {
  TRABALHADOR: ['Pontual', 'Proativo', 'Caprichoso', 'Boa comunicação'],
  EMPRESA: ['Pagamento em dia', 'Local organizado', 'Descrição fiel'],
};

export default function ModalAvaliar({
  servico,
  avaliadorId,
  avaliadoId,
  nomeAvaliado,
  tipoAvaliado = 'TRABALHADOR',
  onFechar,
  onAvaliado,
}) {
  const [nota, setNota] = useState(0);
  const [tagsSelecionadas, setTagsSelecionadas] = useState([]);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const opcoesTags = TAGS_POR_PERFIL[tipoAvaliado] || TAGS_POR_PERFIL.TRABALHADOR;

  function alternarTag(tag) {
    setTagsSelecionadas((atual) =>
      atual.includes(tag) ? atual.filter((item) => item !== tag) : [...atual, tag]
    );
  }

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      await api.avaliar({
        servicoId: servico.id,
        avaliadorId,
        avaliadoId,
        nota,
        comentario: comentario.trim() || null,
        tags: tagsSelecionadas,
      });
      marcarAvaliado(avaliadorId, servico.id);
      onAvaliado('Avaliação enviada. Obrigado!');
    } catch (e) {
      if (e.status === 409) {
        marcarAvaliado(avaliadorId, servico.id);
        onAvaliado('Você já avaliou este serviço.');
        return;
      }
      setErro(e.message);
      setEnviando(false);
    }
  }

  return (
    <Modal titulo="Avaliar serviço" onFechar={onFechar}>
      <p className="modal__subtitulo">
        {servico.titulo}
        {nomeAvaliado ? ` · ${nomeAvaliado}` : ''}
      </p>

      <div className="modal__destaque">
        <span className="campo">Como foi o serviço?</span>
        <Estrelas valor={nota} onChange={setNota} />
        <span className="muted pequeno">
          {nota ? `Nota selecionada: ${nota} de 5` : 'Escolha uma nota de 1 a 5 estrelas'}
        </span>
      </div>

      <div className="campo">
        Destaques rápidos (opcional)
        <div className="chips" role="group" aria-label="Tags rápidas de avaliação">
          {opcoesTags.map((tag) => {
            const ativa = tagsSelecionadas.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={ativa}
                className={ativa ? 'chip chip--ativo' : 'chip'}
                onClick={() => alternarTag(tag)}
              >
                {ativa ? `✓ ${tag}` : tag}
              </button>
            );
          })}
        </div>
      </div>

      <label className="campo">
        Comentário (opcional, até 255 caracteres)
        <textarea
          rows={3}
          maxLength={255}
          placeholder="Conte como foi a experiência..."
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
        />
        <span className="contador">{comentario.length}/255</span>
      </label>

      {!avaliadoId && (
        <p className="alerta alerta--aviso" role="alert">
          O back-end ainda não envia o ID de usuário da outra parte no serviço, por isso a avaliação não pode ser
          enviada.
        </p>
      )}
      {erro && (
        <p className="alerta alerta--erro" role="alert">
          {erro}
        </p>
      )}

      <div className="modal__acoes">
        <button type="button" className="btn btn--secundario" onClick={onFechar} disabled={enviando}>
          Cancelar
        </button>
        <button
          type="button"
          className="btn btn--primario"
          onClick={enviar}
          disabled={enviando || !nota || !avaliadoId}
        >
          {enviando ? 'Enviando...' : 'Enviar avaliação'}
        </button>
      </div>
    </Modal>
  );
}
