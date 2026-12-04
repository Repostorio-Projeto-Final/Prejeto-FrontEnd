import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import RadarMapa from '../components/RadarMapa';
import { EsqueletoLista } from '../components/Esqueleto';
import { lerBusca, salvarBusca } from '../components/busca';
import { dataHora, km, moeda } from '../components/formatar';

const RAIOS = [5, 10, 20];

export default function BuscarServicos() {
  const navigate = useNavigate();
  const salvo = lerBusca();
  const [bairros, setBairros] = useState([]);
  const [bairroId, setBairroId] = useState(salvo.bairroId || null);
  const [raio, setRaio] = useState(salvo.raio || 10);
  const [servicos, setServicos] = useState([]);
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    api
      .bairros()
      .then((lista) => {
        setBairros(lista);
        setBairroId((atual) => atual || lista.find((b) => b.nome === 'Santa Cruz')?.id || lista[0]?.id);
      })
      .catch((e) => {
        setErro(e.message);
        setEstado('erro');
      });
  }, [tentativa]);

  const centro = useMemo(() => bairros.find((b) => b.id === Number(bairroId)), [bairros, bairroId]);

  useEffect(() => {
    if (!centro) return;
    let cancelado = false;
    setEstado('carregando');
    api
      .servicosProximos(centro.latitude, centro.longitude, raio)
      .then((lista) => {
        if (cancelado) return;
        setServicos(lista);
        setEstado('ok');
      })
      .catch((e) => {
        if (cancelado) return;
        setErro(e.message);
        setEstado('erro');
      });
    return () => {
      cancelado = true;
    };
  }, [centro, raio, tentativa]);

  function mudarBairro(id) {
    setBairroId(Number(id));
    salvarBusca({ bairroId: Number(id) });
  }

  function mudarRaio(r) {
    setRaio(r);
    salvarBusca({ raio: r });
  }

  function abrir(servico) {
    if (!servico) return;
    navigate(`/servicos/${servico.id}`, { state: { servico } });
  }

  const proximoRaio = RAIOS.find((r) => r > raio);

  return (
    <div className="pagina">
      <div className="pagina__cabeca">
        <div>
          <h2>Serviços perto de você</h2>
          <p className="muted">Ordenados por distância a partir de {centro?.nome ?? '...'}</p>
        </div>
        <div className="filtros">
          <label className="campo campo--inline">
            Partindo de
            <select value={bairroId ?? ''} onChange={(e) => mudarBairro(e.target.value)}>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="chips" role="group" aria-label="Raio de busca">
            <span className="muted">Raio</span>
            {RAIOS.map((r) => (
              <button
                key={r}
                type="button"
                className={r === raio ? 'chip chip--ativo' : 'chip'}
                onClick={() => mudarRaio(r)}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="busca">
        <div className="busca__lista">
          {estado === 'carregando' && <EsqueletoLista linhas={4} />}

          {estado === 'erro' && (
            <div className="estado cartao">
              <h3>Sem conexão</h3>
              <p>{erro}</p>
              <button type="button" className="btn btn--primario" onClick={() => setTentativa((t) => t + 1)}>
                Tentar de novo
              </button>
            </div>
          )}

          {estado === 'ok' && servicos.length === 0 && (
            <div className="estado cartao">
              <h3>Nenhum serviço no seu raio</h3>
              <p>Não há serviços abertos agora. Tente aumentar o raio de deslocamento.</p>
              {proximoRaio && (
                <button type="button" className="btn btn--primario" onClick={() => mudarRaio(proximoRaio)}>
                  Aumentar raio para {proximoRaio} km
                </button>
              )}
            </div>
          )}

          {estado === 'ok' &&
            servicos.map((s) => (
              <article
                key={s.id}
                className={'servico' + (s.id === selecionadoId ? ' servico--ativo' : '')}
                onMouseEnter={() => setSelecionadoId(s.id)}
              >
                <span className="servico__inicial">{s.titulo.charAt(0)}</span>
                <div className="servico__info">
                  <h3>{s.titulo}</h3>
                  <p className="muted">{s.empresa}</p>
                  <p className="muted">
                    {s.bairro}, <strong className="distancia">{km(s.distanciaKm)}</strong>
                  </p>
                  <p className="muted">{dataHora(s.inicioEm)}</p>
                </div>
                <div className="servico__acao">
                  <strong className="valor">{moeda(s.valor)}</strong>
                  <button type="button" className="btn btn--primario btn--pequeno" onClick={() => abrir(s)}>
                    Ver detalhes
                  </button>
                </div>
              </article>
            ))}
        </div>

        <div className="busca__mapa">
          {centro && (
            <RadarMapa
              centro={centro}
              raioKm={raio}
              servicos={estado === 'ok' ? servicos : []}
              selecionadoId={selecionadoId}
              onSelecionar={(id) => {
                setSelecionadoId(id);
                abrir(servicos.find((s) => s.id === id));
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
