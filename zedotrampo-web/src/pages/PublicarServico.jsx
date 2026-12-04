import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const INICIAL = {
  titulo: '',
  categoriaId: '',
  bairroId: '',
  endereco: '',
  valor: '',
  inicioEm: '',
  duracaoEstimadaMin: '120',
  descricao: '',
};

export default function PublicarServico() {
  const { usuario } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INICIAL);
  const [categorias, setCategorias] = useState([]);
  const [bairros, setBairros] = useState([]);
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;
    Promise.all([api.categorias(), api.bairros()])
      .then(([cats, listaBairros]) => {
        if (cancelado) return;
        setCategorias(cats);
        setBairros(listaBairros);
        if (usuario?.bairroId) {
          setForm((prev) => ({ ...prev, bairroId: String(usuario.bairroId) }));
        }
      })
      .catch((e) => {
        if (!cancelado) setErro(e.message);
      })
      .finally(() => {
        if (!cancelado) setCarregandoDados(false);
      });

    return () => {
      cancelado = true;
    };
  }, [usuario?.bairroId]);

  const campo = (nome) => ({
    value: form[nome],
    onChange: (e) => setForm({ ...form, [nome]: e.target.value }),
  });

  async function aoEnviar(e) {
    e.preventDefault();
    setErro('');

    const valorNum = Number(form.valor);
    if (!(valorNum > 0)) {
      return setErro('O valor do serviço deve ser positivo.');
    }

    const dataInicio = new Date(form.inicioEm);
    if (!form.inicioEm || Number.isNaN(dataInicio.getTime()) || dataInicio <= new Date()) {
      return setErro('A data e hora de início devem estar no futuro.');
    }

    const duracaoNum = Number(form.duracaoEstimadaMin);
    if (!(duracaoNum > 0)) {
      return setErro('Informe uma duração estimada válida em minutos.');
    }

    setEnviando(true);
    try {
      await api.publicarServico({
        empresaId: usuario.empresaId,
        titulo: form.titulo.trim(),
        categoriaId: Number(form.categoriaId),
        bairroId: Number(form.bairroId),
        endereco: form.endereco.trim() || null,
        valor: valorNum,
        inicioEm: form.inicioEm.length === 16 ? `${form.inicioEm}:00` : form.inicioEm,
        duracaoEstimadaMin: duracaoNum,
        descricao: form.descricao.trim() || null,
      });

      navigate('/empresa/servicos', {
        replace: true,
        state: { aviso: 'Serviço publicado com sucesso!' },
      });
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina--estreita">
      <Link to="/empresa/servicos" className="voltar">
        ← Voltar para Meus serviços
      </Link>

      <form className="cartao perfil" onSubmit={aoEnviar}>
        <div>
          <h2>Publicar serviço</h2>
          <p className="muted">Preencha os dados da oportunidade para trabalhadores da região</p>
        </div>

        {erro && (
          <p className="alerta alerta--erro" role="alert">
            {erro}
          </p>
        )}

        <label className="campo">
          Título do serviço
          <input
            type="text"
            placeholder="Ex.: Reposição de estoque, Apoio de carga..."
            maxLength={120}
            {...campo('titulo')}
            required
          />
        </label>

        <div className="grade-form">
          <label className="campo">
            Categoria
            <select {...campo('categoriaId')} disabled={carregandoDados} required>
              <option value="">Selecione</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="campo">
            Bairro
            <select {...campo('bairroId')} disabled={carregandoDados} required>
              <option value="">Selecione</option>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="campo">
            Valor oferecido (R$)
            <input
              type="number"
              min="1"
              step="0.01"
              placeholder="120.00"
              {...campo('valor')}
              required
            />
          </label>

          <label className="campo">
            Data e hora de início
            <input type="datetime-local" {...campo('inicioEm')} required />
          </label>

          <label className="campo">
            Duração estimada (minutos)
            <input
              type="number"
              min="15"
              step="15"
              {...campo('duracaoEstimadaMin')}
              required
            />
          </label>

          <label className="campo">
            Endereço completo (liberado após aceite)
            <input
              type="text"
              placeholder="Rua, número e referência"
              maxLength={200}
              {...campo('endereco')}
            />
          </label>
        </div>

        <label className="campo">
          Descrição e requisitos (opcional)
          <textarea
            rows={4}
            maxLength={500}
            placeholder="Descreva as atividades, vestimenta ou detalhes importantes."
            {...campo('descricao')}
          />
          <span className="contador">{form.descricao.length}/500</span>
        </label>

        <div className="modal__acoes">
          <Link to="/empresa/servicos" className="btn btn--secundario">
            Cancelar
          </Link>
          <button type="submit" className="btn btn--primario" disabled={enviando || carregandoDados}>
            {enviando ? 'Publicando...' : 'Publicar serviço'}
          </button>
        </div>
      </form>
    </div>
  );
}
