import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { lerBusca } from '../components/busca';
import { dataHoraCompleta, duracao, km, moeda } from '../components/formatar';

export default function DetalheServico() {
  const { id } = useParams();
  const { state } = useLocation();
  const { usuario } = useAuth();
  const toast = useToast();
  const [servico, setServico] = useState(state?.servico ?? null);
  const [carregando, setCarregando] = useState(!state?.servico);
  const [fase, setFase] = useState('ver');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (servico) return;
    let cancelado = false;
    (async () => {
      try {
        const { bairroId, raio = 10 } = lerBusca();
        const bairros = await api.bairros();
        const centro = bairros.find((b) => b.id === Number(bairroId)) || bairros.find((b) => b.nome === 'Santa Cruz') || bairros[0];
        if (!centro) {
          if (!cancelado) setCarregando(false);
          return;
        }
        const lista = await api.servicosProximos(centro.latitude, centro.longitude, raio);
        if (!cancelado) setServico(lista.find((s) => s.id === Number(id)) ?? null);
      } catch (e) {
        if (!cancelado) setErro(e.message);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [id, servico]);

  async function aceitar() {
    setErro('');
    setFase('aceitando');
    try {
      const trabalhadorId = usuario?.trabalhadorId ?? usuario?.perfilId;
      const atualizado = await api.aceitarServico(servico.id, trabalhadorId);
      if (atualizado) setServico((prev) => ({ ...prev, ...atualizado, status: 'ACEITO' }));
      setFase('aceito');
      toast?.mostrarSucesso('Serviço aceito com sucesso!');
    } catch (e) {
      if (e.status === 409) {
        setFase('jaAceito');
      } else {
        setErro(e.message);
        setFase('ver');
      }
    }
  }

  if (carregando) return <p className="estado">Carregando serviço...</p>;

  if (!servico) {
    return (
      <div className="pagina pagina--estreita">
        <div className="estado cartao">
          <h3>Serviço não encontrado</h3>
          <p>{erro || 'Ele pode ter sido aceito ou ficado fora do seu raio.'}</p>
          <Link className="btn btn--primario" to="/buscar">
            Ver outros serviços
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina pagina--estreita">
      <Link to="/buscar" className="voltar">
        ← Voltar para a busca
      </Link>

      <div className="detalhe">
        <section className="cartao detalhe__principal">
          <div>
            <span className="selo selo--aberto">ABERTO</span>
            <span className="selo selo--cinza">{servico.categoria}</span>
          </div>
          <h2>{servico.titulo}</h2>
          <p className="muted">
            {servico.empresa}, {servico.bairro}
          </p>

          <dl className="dados">
            <dt>Início</dt>
            <dd>{dataHoraCompleta(servico.inicioEm)}</dd>
            <dt>Duração estimada</dt>
            <dd>{duracao(servico.duracaoEstimadaMin)}</dd>
            <dt>Bairro</dt>
            <dd>{servico.bairro}</dd>
          </dl>

          {servico.descricao && (
            <>
              <h4>Descrição</h4>
              <p>{servico.descricao}</p>
            </>
          )}

          {fase === 'aceito' && servico.endereco ? (
            <p className="alerta alerta--ok">
              Endereço liberado: {servico.endereco}
              {servico.contato ? ` · Contato: ${servico.contato}` : ''}
            </p>
          ) : (
            <p className="alerta alerta--aviso">
              Você vê só o bairro. O endereço exato é liberado depois do aceite.
            </p>
          )}
        </section>

        <aside className="cartao detalhe__lateral">
          <span className="muted">Valor</span>
          <strong className="valor valor--grande">{moeda(servico.valor, 2)}</strong>
          <p className="muted">
            Distância <strong className="distancia">{km(servico.distanciaKm)}</strong>
          </p>

          {fase === 'aceito' ? (
            <>
              <div className="alerta alerta--ok" role="status">
                Serviço aceito! Ele já aparece nos seus serviços.
              </div>
              <Link className="btn btn--secundario btn--cheio" to="/meus-servicos">
                Ir para Meus serviços
              </Link>
            </>
          ) : fase === 'jaAceito' ? (
            <>
              <div className="alerta alerta--erro" role="alert">
                Outro trabalhador aceitou este serviço antes de você.
              </div>
              <Link className="btn btn--primario btn--cheio" to="/buscar">
                Ver outros serviços
              </Link>
            </>
          ) : (
            <>
              {erro && (
                <p className="alerta alerta--erro" role="alert">
                  {erro}
                </p>
              )}
              <button
                type="button"
                className="btn btn--primario btn--cheio"
                onClick={aceitar}
                disabled={fase === 'aceitando'}
              >
                {fase === 'aceitando' ? 'Aceitando...' : 'Aceitar serviço'}
              </button>
              <p className="muted pequeno">Se outro trabalhador aceitar antes, você será avisado.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}