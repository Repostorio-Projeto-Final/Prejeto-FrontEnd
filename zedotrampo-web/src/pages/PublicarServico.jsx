import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { coordValida } from '../components/geoRotas';
import { lerConfiguracoes } from '../components/configuracoes';
import {
  autocompleteEnderecos,
  consultarCep,
  encontrarBairroMaisProximo,
  encontrarBairroPorNome,
  formatarCep,
  geocodificarEmCascata,
  geocodificarReverso,
  montarEnderecoCompleto,
  normalizarTexto,
} from '../components/geocodificacao';

const INICIAL = {
  titulo: '',
  categoriaId: '',
  bairroId: '',
  bairroReal: '',
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  cidade: 'Rio de Janeiro',
  uf: 'RJ',
  valor: '',
  inicioEm: '',
  duracaoEstimadaMin: '120',
  descricao: '',
};

const CENTRO_RIO = { latitude: -22.9068, longitude: -43.1729 };

const iconeLocalServico = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="mapa-servico__pino-destino mapa-servico__pino-destino--arrastavel"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function ControladorMapaPublicar({ lat, lng, zoom }) {
  const map = useMap();

  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(id);
  }, [map]);

  useEffect(() => {
    if (coordValida(lat, lng)) {
      map.setView([lat, lng], zoom, { animate: true });
    }
  }, [map, lat, lng, zoom]);

  return null;
}

function CliqueNoMapa({ onMarcar }) {
  useMapEvents({
    click(e) {
      onMarcar(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function PublicarServico() {
  const { usuario } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INICIAL);
  const [categorias, setCategorias] = useState([]);
  const [bairros, setBairros] = useState([]);
  const [ponto, setPonto] = useState(null);
  const [coordCep, setCoordCep] = useState(null);
  const [zoomMapa, setZoomMapa] = useState(14);
  const [pontoExato, setPontoExato] = useState(false);
  const [sugestoes, setSugestoes] = useState([]);
  const [sugestoesRua, setSugestoesRua] = useState([]);
  const [buscandoSugestoesRua, setBuscandoSugestoesRua] = useState(false);
  const [suprimirAutocomplete, setSuprimirAutocomplete] = useState(false);
  const [camadaMapa, setCamadaMapa] = useState(() => lerConfiguracoes().camadaMapaPadrao || 'mapa');
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [buscandoEndereco, setBuscandoEndereco] = useState(false);
  const [avisoMapa, setAvisoMapa] = useState('');
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const ultimoCepConsultadoRef = useRef('');
  const numeroInputRef = useRef(null);

  useEffect(() => {
    let cancelado = false;
    Promise.all([api.categorias(), api.bairros()])
      .then(([cats, listaBairros]) => {
        if (cancelado) return;
        setCategorias(cats);
        setBairros(listaBairros);
        if (usuario?.bairroId) {
          const bairroInicial = listaBairros.find((b) => b.id === Number(usuario.bairroId));
          setForm((prev) => ({ ...prev, bairroId: String(usuario.bairroId) }));
          if (bairroInicial && coordValida(bairroInicial.latitude, bairroInicial.longitude)) {
            setPonto({
              latitude: Number(bairroInicial.latitude),
              longitude: Number(bairroInicial.longitude),
            });
          }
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

  const bairroSelecionado = useMemo(
    () => bairros.find((b) => b.id === Number(form.bairroId)),
    [bairros, form.bairroId]
  );

  const centroMapa = useMemo(() => {
    if (coordValida(ponto?.latitude, ponto?.longitude)) {
      return { latitude: Number(ponto.latitude), longitude: Number(ponto.longitude) };
    }
    if (coordValida(bairroSelecionado?.latitude, bairroSelecionado?.longitude)) {
      return {
        latitude: Number(bairroSelecionado.latitude),
        longitude: Number(bairroSelecionado.longitude),
      };
    }
    return CENTRO_RIO;
  }, [
    ponto?.latitude,
    ponto?.longitude,
    bairroSelecionado?.latitude,
    bairroSelecionado?.longitude,
  ]);

  useEffect(() => {
    if (suprimirAutocomplete) {
      setSuprimirAutocomplete(false);
      return;
    }
    const termo = form.rua.trim();
    if (termo.length < 3) {
      setSugestoesRua([]);
      setBuscandoSugestoesRua(false);
      return;
    }

    const controller = new AbortController();
    setBuscandoSugestoesRua(true);
    const timer = setTimeout(() => {
      autocompleteEnderecos(termo, centroMapa, controller.signal)
        .then((lista) => {
          if (!controller.signal.aborted) setSugestoesRua(lista);
        })
        .finally(() => {
          if (!controller.signal.aborted) setBuscandoSugestoesRua(false);
        });
    }, 340);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.rua, suprimirAutocomplete, centroMapa.latitude, centroMapa.longitude]);

  function selecionarSugestaoRua(item) {
    setSuprimirAutocomplete(true);
    setSugestoesRua([]);
    setSugestoes([]);

    const bairroEncontrado = item.bairro ? encontrarBairroPorNome(item.bairro, bairros) : null;
    const bairroPorCoord = !bairroEncontrado
      ? encontrarBairroMaisProximo(item.latitude, item.longitude, bairros)
      : null;
    const bairroAlvo = bairroEncontrado || bairroPorCoord;

    setForm((prev) => ({
      ...prev,
      rua: item.rua || prev.rua,
      cep: item.cep || prev.cep,
      cidade: item.cidade || prev.cidade,
      uf: item.uf || prev.uf,
      bairroId: bairroAlvo ? String(bairroAlvo.id) : prev.bairroId,
      bairroReal: item.bairro || prev.bairroReal,
    }));

    setPonto({ latitude: item.latitude, longitude: item.longitude });
    setPontoExato(true);
    setZoomMapa(17);
    setAvisoMapa('Endereço selecionado! Ajuste o número ou arraste o pino se precisar.');
  }

  const campo = (nome) => ({
    value: form[nome],
    onChange: (e) => setForm((prev) => ({ ...prev, [nome]: e.target.value })),
  });

  function sincronizarBairroPorPonto(lat, lng, nomeBairroReal = '') {
    const porNome = nomeBairroReal ? encontrarBairroPorNome(nomeBairroReal, bairros) : null;
    if (porNome) {
      setForm((prev) => ({
        ...prev,
        bairroId: String(porNome.id),
        bairroReal: nomeBairroReal || porNome.nome,
      }));
      return { bairroVinculado: porNome, foiAproximado: false };
    }

    const maisProximo = encontrarBairroMaisProximo(lat, lng, bairros);
    if (maisProximo) {
      setForm((prev) => ({
        ...prev,
        bairroId: String(maisProximo.id),
        bairroReal: nomeBairroReal || prev.bairroReal,
      }));
      return { bairroVinculado: maisProximo, foiAproximado: Boolean(nomeBairroReal) };
    }

    return { bairroVinculado: null, foiAproximado: false };
  }

  function aoMudarBairro(e) {
    const novoId = e.target.value;
    setForm((prev) => ({ ...prev, bairroId: novoId, bairroReal: '' }));
    const bairro = bairros.find((b) => b.id === Number(novoId));
    if (bairro && !pontoExato && coordValida(bairro.latitude, bairro.longitude)) {
      setPonto({ latitude: Number(bairro.latitude), longitude: Number(bairro.longitude) });
      setZoomMapa(14);
      setAvisoMapa('');
    }
  }

  async function preencherEnderecoPorCoordenada(lat, lng, sobrescreverCampos = false) {
    setBuscandoEndereco(true);
    try {
      const rev = await geocodificarReverso(lat, lng);
      if (!rev) return false;

      const bairroEncontrado =
        encontrarBairroPorNome(rev.bairro, bairros) ||
        encontrarBairroMaisProximo(lat, lng, bairros);

      setSuprimirAutocomplete(true);
      setForm((prev) => ({
        ...prev,
        cep: sobrescreverCampos ? rev.cep || prev.cep : prev.cep || rev.cep,
        rua: sobrescreverCampos ? rev.rua || prev.rua : prev.rua || rev.rua,
        numero: sobrescreverCampos ? rev.numero || prev.numero : prev.numero || rev.numero,
        cidade: rev.cidade || prev.cidade,
        bairroId: bairroEncontrado ? String(bairroEncontrado.id) : prev.bairroId,
        bairroReal: rev.bairro || prev.bairroReal,
      }));
      return Boolean(rev.rua || rev.cep);
    } catch {
      return false;
    } finally {
      setBuscandoEndereco(false);
    }
  }

  async function marcarNoMapa(lat, lng, mensagem = 'Ponto ajustado manualmente no mapa.') {
    if (!coordValida(lat, lng)) return;
    const latFix = Number(Number(lat).toFixed(6));
    const lngFix = Number(Number(lng).toFixed(6));
    setPonto({ latitude: latFix, longitude: lngFix });
    setPontoExato(true);
    setZoomMapa((z) => (z < 16 ? 16 : z));
    setSugestoes([]);

    const { bairroVinculado, foiAproximado } = sincronizarBairroPorPonto(
      latFix,
      lngFix,
      form.bairroReal
    );

    if (!form.rua.trim()) {
      setAvisoMapa(`${mensagem} Buscando endereço do ponto marcado...`);
      const preencheu = await preencherEnderecoPorCoordenada(latFix, lngFix, false);
      if (preencheu) {
        setAvisoMapa('Ponto marcado e endereço preenchido automaticamente! Confira o número.');
        return;
      }
    }

    if (foiAproximado && bairroVinculado && form.bairroReal) {
      setAvisoMapa(
        `${mensagem} Região vinculada automaticamente: ${bairroVinculado.nome} (mantendo ${form.bairroReal} no endereço).`
      );
    } else {
      setAvisoMapa(mensagem);
    }
  }

  async function localizarNoMapa(dadosPersonalizados = null) {
    const base = dadosPersonalizados || form;
    const bairroAtual =
      bairros.find((b) => b.id === Number(base.bairroId)) || bairroSelecionado;
    const nomeBairroBusca = base.bairroReal || base.bairroNome || bairroAtual?.nome || '';

    if (!base.rua.trim() && String(base.cep || '').replace(/\D/g, '').length < 8) {
      setAvisoMapa('Digite o CEP ou o nome da rua para localizar no mapa.');
      return null;
    }

    setBuscandoEndereco(true);
    setSugestoes([]);
    setAvisoMapa('Localizando endereço exato no mapa...');

    try {
      const { resultados, precisao } = await geocodificarEmCascata({
        rua: base.rua,
        numero: base.numero,
        bairro: nomeBairroBusca,
        cidade: base.cidade,
        uf: base.uf,
        cep: base.cep,
        coordCep: dadosPersonalizados?.coordCep ?? coordCep,
        bias: dadosPersonalizados?.coordCep || bairroAtual || CENTRO_RIO,
      });

      if (!resultados.length) {
        setAvisoMapa(
          'Não localizamos esse ponto automaticamente. Clique ou arraste o pino no mapa para marcar a porta exata.'
        );
        return null;
      }

      const principal = resultados[0];
      setPonto({ latitude: principal.latitude, longitude: principal.longitude });
      setPontoExato(true);
      setZoomMapa(precisao === 'exata' ? 17 : 16);

      const bairroRealAtual = base.bairroReal || base.bairroNome || '';
      const { bairroVinculado, foiAproximado } = sincronizarBairroPorPonto(
        principal.latitude,
        principal.longitude,
        bairroRealAtual
      );

      if (resultados.length > 1) {
        setSugestoes(resultados.slice(0, 4));
      }

      const notaRegiao =
        foiAproximado && bairroVinculado && bairroRealAtual
          ? ` Bairro do CEP (${bairroRealAtual}) vinculado à região ${bairroVinculado.nome}.`
          : '';

      if (precisao === 'exata') {
        setAvisoMapa(
          `Endereço localizado! Arraste o pino se quiser ajuste fino.${notaRegiao}`
        );
      } else if (precisao === 'rua') {
        setAvisoMapa(
          `Rua localizada! Arraste o pino até a altura do número, se necessário.${notaRegiao}`
        );
      } else {
        setAvisoMapa(
          `CEP localizado no mapa! Informe o número ou arraste o pino para o ponto exato.${notaRegiao}`
        );
      }

      return principal;
    } catch {
      setAvisoMapa('Serviço de mapa instável agora. Clique ou arraste o pino para marcar o local.');
      return null;
    } finally {
      setBuscandoEndereco(false);
    }
  }

  async function aoDigitarCep(e) {
    const formatado = formatarCep(e.target.value);
    const digitos = formatado.replace(/\D/g, '');
    setForm((prev) => ({ ...prev, cep: formatado }));

    if (digitos.length < 8) {
      ultimoCepConsultadoRef.current = '';
      setCoordCep(null);
      return;
    }

    if (ultimoCepConsultadoRef.current === digitos) return;
    ultimoCepConsultadoRef.current = digitos;

    setBuscandoCep(true);
    setAvisoMapa('Consultando CEP...');
    setSugestoes([]);

    try {
      const info = await consultarCep(digitos);
      const bairroEncontrado = encontrarBairroPorNome(info.bairro, bairros);
      const bairroPorCoord =
        !bairroEncontrado && info.coordCep
          ? encontrarBairroMaisProximo(info.coordCep.latitude, info.coordCep.longitude, bairros)
          : null;
      const bairroAlvo = bairroEncontrado || bairroPorCoord;
      const novoBairroId = bairroAlvo ? String(bairroAlvo.id) : form.bairroId;

      setCoordCep(info.coordCep);
      setSuprimirAutocomplete(true);
      setForm((prev) => ({
        ...prev,
        cep: formatado,
        rua: info.rua || prev.rua,
        cidade: info.cidade || prev.cidade,
        uf: info.uf || prev.uf,
        bairroId: novoBairroId,
        bairroReal: info.bairro || '',
      }));

      await localizarNoMapa({
        ...form,
        cep: formatado,
        rua: info.rua || form.rua,
        cidade: info.cidade || form.cidade,
        uf: info.uf || form.uf,
        bairroId: novoBairroId,
        bairroReal: info.bairro || '',
        bairroNome: info.bairro || bairroAlvo?.nome || '',
        coordCep: info.coordCep,
      });

      numeroInputRef.current?.focus();
    } catch (err) {
      setAvisoMapa(err.message || 'CEP não encontrado.');
    } finally {
      setBuscandoCep(false);
    }
  }

  async function aoSairDoNumero() {
    if (form.rua.trim() && form.numero.trim()) {
      await localizarNoMapa();
    }
  }

  function usarLocalizacaoAtual() {
    if (!('geolocation' in navigator)) {
      setAvisoMapa('Seu navegador não suporta geolocalização.');
      return;
    }
    setAvisoMapa('Obtendo sua localização atual via GPS...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setPonto({ latitude: lat, longitude: lng });
        setPontoExato(true);
        setZoomMapa(17);
        setSugestoes([]);
        setAvisoMapa('Localização atual marcada! Preenchendo endereço...');

        const preencheu = await preencherEnderecoPorCoordenada(lat, lng, true);
        if (preencheu) {
          setAvisoMapa('Localização atual e endereço preenchidos! Confira o número se necessário.');
        } else {
          sincronizarBairroPorPonto(lat, lng);
          setAvisoMapa('Localização atual marcada no mapa.');
        }
      },
      () => {
        setAvisoMapa('Não foi possível acessar seu GPS. Informe o CEP ou clique no mapa.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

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
      let pontoFinal = ponto;
      let bairroIdFinal = Number(form.bairroId);

      if (!pontoExato && (form.rua.trim() || form.cep.replace(/\D/g, '').length === 8)) {
        const encontrado = await localizarNoMapa();
        if (encontrado) {
          pontoFinal = { latitude: encontrado.latitude, longitude: encontrado.longitude };
        }
      }

      if (coordValida(pontoFinal?.latitude, pontoFinal?.longitude) && form.bairroReal) {
        const porNome = encontrarBairroPorNome(form.bairroReal, bairros);
        const maisProximo =
          porNome || encontrarBairroMaisProximo(pontoFinal.latitude, pontoFinal.longitude, bairros);
        if (maisProximo) bairroIdFinal = maisProximo.id;
      }

      const bairroFinalObj = bairros.find((b) => b.id === bairroIdFinal) || bairroSelecionado;
      const enderecoMontado = montarEnderecoCompleto(form, bairroFinalObj?.nome);

      await api.publicarServico({
        empresaId: usuario.empresaId,
        titulo: form.titulo.trim(),
        categoriaId: Number(form.categoriaId),
        bairroId: bairroIdFinal,
        endereco: enderecoMontado || null,
        latitude: coordValida(pontoFinal?.latitude, pontoFinal?.longitude) ? pontoFinal.latitude : null,
        longitude: coordValida(pontoFinal?.latitude, pontoFinal?.longitude) ? pontoFinal.longitude : null,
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

  const enderecoPreview = montarEnderecoCompleto(form, bairroSelecionado?.nome);
  const bairroRealDiferente =
    form.bairroReal &&
    bairroSelecionado &&
    normalizarTexto(form.bairroReal) !== normalizarTexto(bairroSelecionado.nome);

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
        </div>

        <div>
          <h3>Local do serviço</h3>
          <p className="muted">
            Digite o CEP para preencher automaticamente. O endereço completo só é liberado ao trabalhador após o aceite.
          </p>
        </div>

        <div className="grade-form">
          <label className="campo">
            CEP {buscandoCep && <span className="muted">(buscando...)</span>}
            <input
              type="text"
              inputMode="numeric"
              placeholder="00000-000"
              maxLength={9}
              value={form.cep}
              onChange={aoDigitarCep}
            />
          </label>

          <label className="campo">
            Região / Bairro no sistema
            <select value={form.bairroId} onChange={aoMudarBairro} disabled={carregandoDados} required>
              <option value="">Selecione</option>
              {bairros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
            {bairroRealDiferente && (
              <span className="muted pequeno">
                Bairro do CEP: <strong>{form.bairroReal}</strong> (vinculado à região mais próxima:{' '}
                {bairroSelecionado.nome})
              </span>
            )}
          </label>

          <div className="campo autocomplete-campo">
            <label htmlFor="pub-rua">Rua / Avenida ou ponto de referência</label>
            <input
              id="pub-rua"
              type="text"
              autoComplete="off"
              placeholder="Ex.: Rua Coronel Agostinho ou Av. Brasil"
              maxLength={140}
              {...campo('rua')}
            />
            {buscandoSugestoesRua && (
              <span className="muted pequeno autocomplete-campo__status">Buscando endereços...</span>
            )}
            {sugestoesRua.length > 0 && (
              <div className="autocomplete-lista" role="listbox" aria-label="Sugestões de endereço">
                {sugestoesRua.map((item, idx) => (
                  <button
                    key={`${item.latitude}-${item.longitude}-${idx}`}
                    type="button"
                    role="option"
                    className="autocomplete-item"
                    onClick={() => selecionarSugestaoRua(item)}
                  >
                    <strong>{item.titulo}</strong>
                    <span>{item.subtitulo}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="campo">
            Número
            <input
              ref={numeroInputRef}
              type="text"
              placeholder="Ex.: 142 ou S/N"
              maxLength={20}
              value={form.numero}
              onChange={(e) => setForm((prev) => ({ ...prev, numero: e.target.value }))}
              onBlur={aoSairDoNumero}
            />
          </label>

          <label className="campo">
            Complemento / Referência (opcional)
            <input
              type="text"
              placeholder="Loja 2, Sala 304, portão azul..."
              maxLength={80}
              {...campo('complemento')}
            />
          </label>

          <label className="campo">
            Cidade / UF
            <input
              type="text"
              value={`${form.cidade} - ${form.uf}`}
              readOnly
              disabled
            />
          </label>
        </div>

        <div className="campo">
          <div className="mapa-acoes-topo">
            <div className="mapa-acoes-topo__grupo">
              <button
                type="button"
                className="btn btn--secundario btn--pequeno"
                onClick={() => localizarNoMapa()}
                disabled={buscandoEndereco || buscandoCep}
              >
                {buscandoEndereco ? 'Localizando...' : 'Ir para o endereço no mapa'}
              </button>
              <button
                type="button"
                className="btn btn--secundario btn--pequeno"
                onClick={usarLocalizacaoAtual}
              >
                Usar minha localização (GPS)
              </button>
              {pontoExato && coordValida(ponto?.latitude, ponto?.longitude) && (
                <button
                  type="button"
                  className="btn btn--secundario btn--pequeno"
                  disabled={buscandoEndereco}
                  onClick={async () => {
                    const ok = await preencherEnderecoPorCoordenada(ponto.latitude, ponto.longitude, true);
                    setAvisoMapa(
                      ok
                        ? 'Endereço atualizado a partir do pino no mapa!'
                        : 'Não foi possível obter a rua exata nesse ponto.'
                    );
                  }}
                >
                  Preencher endereço pelo pino
                </button>
              )}
            </div>

            <div className="camada-seletor" role="group" aria-label="Estilo de camada do mapa">
              <button
                type="button"
                className={`camada-seletor__btn ${camadaMapa === 'mapa' ? 'is-ativa' : ''}`}
                onClick={() => setCamadaMapa('mapa')}
              >
                Mapa
              </button>
              <button
                type="button"
                className={`camada-seletor__btn ${camadaMapa === 'satelite' ? 'is-ativa' : ''}`}
                onClick={() => setCamadaMapa('satelite')}
              >
                Satélite
              </button>
            </div>
          </div>

          {sugestoes.length > 1 && (
            <div className="mapa-publicar__sugestoes">
              <span className="muted pequeno">
                Encontramos mais de uma opção — clique na correta se precisar ajustar:
              </span>
              {sugestoes.map((item, idx) => (
                <button
                  key={`${item.latitude}-${item.longitude}-${idx}`}
                  type="button"
                  className="btn btn--secundario btn--pequeno mapa-publicar__sugestao-btn"
                  onClick={() => {
                    setPonto({ latitude: item.latitude, longitude: item.longitude });
                    setPontoExato(true);
                    setZoomMapa(17);
                    setSugestoes([]);
                    sincronizarBairroPorPonto(item.latitude, item.longitude, form.bairroReal);
                    setAvisoMapa('Ponto selecionado! Você pode arrastar o pino para ajuste fino.');
                  }}
                >
                  {item.rotulo}
                </button>
              ))}
            </div>
          )}

          <div className="mapa-publicar__quadro">
            <MapContainer
              center={[centroMapa.latitude, centroMapa.longitude]}
              zoom={zoomMapa}
              scrollWheelZoom={false}
              className="mapa-leaflet"
            >
              <ControladorMapaPublicar
                lat={centroMapa.latitude}
                lng={centroMapa.longitude}
                zoom={zoomMapa}
              />
              <CliqueNoMapa onMarcar={(lat, lng) => marcarNoMapa(lat, lng)} />
              {camadaMapa === 'satelite' ? (
                <TileLayer
                  attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
              ) : (
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
              )}
              {coordValida(ponto?.latitude, ponto?.longitude) && (
                <Marker
                  position={[Number(ponto.latitude), Number(ponto.longitude)]}
                  icon={iconeLocalServico}
                  draggable
                  eventHandlers={{
                    dragend(e) {
                      const pos = e.target.getLatLng();
                      marcarNoMapa(pos.lat, pos.lng, 'Pino ajustado manualmente no mapa.');
                    },
                  }}
                >
                  <Tooltip direction="top" offset={[0, -12]}>
                    Local do serviço (arraste para ajustar)
                  </Tooltip>
                </Marker>
              )}
            </MapContainer>
          </div>

          <span className="muted">
            {avisoMapa ||
              (pontoExato
                ? `Ponto exato marcado (${ponto.latitude}, ${ponto.longitude}). Arraste o pino para ajustar.`
                : 'Digite o CEP e o número para ir direto ao local, ou clique/arraste o pino no mapa.')}
          </span>

          {enderecoPreview && (
            <span className="muted pequeno">
              Endereço salvo: <strong>{enderecoPreview}</strong>
            </span>
          )}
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
