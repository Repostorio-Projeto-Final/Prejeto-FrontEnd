import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { coordValida, distanciaHaversineKm } from '../components/geoRotas';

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
  html: `
    <span style="
      display:block;
      width:22px;
      height:22px;
      border-radius:50%;
      background:#e41e2b;
      border:3px solid #ffffff;
      box-shadow:0 2px 10px rgba(0,0,0,0.4);
      cursor:grab;
    "></span>
  `,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatarCep(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

function expandirLogradouro(rua) {
  return String(rua || '')
    .trim()
    .replace(/^r\.\s*/i, 'Rua ')
    .replace(/^av\.\s*/i, 'Avenida ')
    .replace(/^est\.\s*/i, 'Estrada ')
    .replace(/^estr\.\s*/i, 'Estrada ')
    .replace(/^tv\.\s*/i, 'Travessa ')
    .replace(/^trav\.\s*/i, 'Travessa ')
    .replace(/^pc\.\s*/i, 'Praça ')
    .replace(/^pç\.\s*/i, 'Praça ')
    .replace(/^al\.\s*/i, 'Alameda ')
    .replace(/^rod\.\s*/i, 'Rodovia ');
}

function encontrarBairroPorNome(nomeBairro, listaBairros) {
  const alvo = normalizarTexto(nomeBairro);
  if (!alvo || !listaBairros.length) return null;

  const exato = listaBairros.find((b) => normalizarTexto(b.nome) === alvo);
  if (exato) return exato;

  return (
    listaBairros.find((b) => {
      const nb = normalizarTexto(b.nome);
      return nb.includes(alvo) || alvo.includes(nb);
    }) || null
  );
}

// Quando o bairro real do CEP (ex.: Gamboa) não existe na tabela fixa de bairros,
// encontra automaticamente o bairro cadastrado mais próximo pela coordenada (ex.: Centro).
function encontrarBairroMaisProximo(lat, lng, listaBairros) {
  if (!coordValida(lat, lng) || !listaBairros.length) return null;

  let melhor = null;
  let menorDist = Infinity;

  for (const b of listaBairros) {
    if (!coordValida(b.latitude, b.longitude)) continue;
    const dist = distanciaHaversineKm(lat, lng, b.latitude, b.longitude);
    if (dist < menorDist) {
      menorDist = dist;
      melhor = b;
    }
  }
  return melhor;
}

function montarEnderecoCompleto(form, nomeBairroCadastrado) {
  const rua = form.rua.trim();
  const numero = form.numero.trim();
  const complemento = form.complemento.trim();
  const cep = formatarCep(form.cep);
  const bairroTexto = form.bairroReal.trim() || nomeBairroCadastrado || '';

  const partes = [];
  if (rua) {
    partes.push(numero ? `${rua}, ${numero}` : rua);
  }
  if (complemento) {
    partes.push(complemento);
  }
  if (bairroTexto) {
    partes.push(bairroTexto);
  }
  if (cep.length === 9) {
    partes.push(`CEP ${cep}`);
  }

  return partes.join(' - ').slice(0, 255);
}

function extrairCoordValida(lat, lng) {
  if (!coordValida(lat, lng)) return null;
  return { latitude: Number(Number(lat).toFixed(6)), longitude: Number(Number(lng).toFixed(6)) };
}

async function consultarCep(cepDigitos) {
  // 1) BrasilAPI v2 (retorna logradouro, bairro, cidade, UF e muitas vezes lat/lng do CEP)
  try {
    const resp = await fetch(`https://brasilapi.com.br/api/cep/v2/${cepDigitos}`, {
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const dados = await resp.json();
      const coord = extrairCoordValida(
        dados?.location?.coordinates?.latitude,
        dados?.location?.coordinates?.longitude
      );
      return {
        rua: dados.street || '',
        bairro: dados.neighborhood || '',
        cidade: dados.city || 'Rio de Janeiro',
        uf: dados.state || 'RJ',
        coordCep: coord,
      };
    }
  } catch {
    /* tenta ViaCEP */
  }

  // 2) Fallback: ViaCEP (base oficial dos Correios)
  const respVia = await fetch(`https://viacep.com.br/ws/${cepDigitos}/json/`, {
    headers: { Accept: 'application/json' },
  });
  if (!respVia.ok) {
    throw new Error('Não foi possível consultar o CEP agora.');
  }
  const dadosVia = await respVia.json();
  if (dadosVia?.erro) {
    throw new Error('CEP não encontrado. Confira os números digitados.');
  }
  return {
    rua: dadosVia.logradouro || '',
    bairro: dadosVia.bairro || '',
    cidade: dadosVia.localidade || 'Rio de Janeiro',
    uf: dadosVia.uf || 'RJ',
    coordCep: null,
  };
}

async function buscarNominatim(params) {
  const qs = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'br',
    limit: '5',
    ...params,
  });
  const resp = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];
  const lista = await resp.json();
  if (!Array.isArray(lista)) return [];
  return lista
    .map((item) => {
      const coord = extrairCoordValida(item.lat, item.lon);
      if (!coord) return null;
      return {
        ...coord,
        rotulo: item.display_name,
        origem: 'OpenStreetMap',
      };
    })
    .filter(Boolean);
}

async function buscarPhoton(texto, bias) {
  const qs = new URLSearchParams({
    q: texto,
    limit: '5',
  });
  if (bias?.latitude && bias?.longitude) {
    qs.set('lat', String(bias.latitude));
    qs.set('lon', String(bias.longitude));
  }
  const resp = await fetch(`https://photon.komoot.io/api/?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];
  const dados = await resp.json();
  const features = Array.isArray(dados?.features) ? dados.features : [];
  return features
    .filter((f) => !f.properties?.countrycode || f.properties.countrycode.toUpperCase() === 'BR')
    .map((f) => {
      const [lng, lat] = f.geometry?.coordinates || [];
      const coord = extrairCoordValida(lat, lng);
      if (!coord) return null;
      const p = f.properties || {};
      const partes = [
        [p.street || p.name, p.housenumber].filter(Boolean).join(', '),
        p.district || p.locality,
        p.city,
        p.state,
        p.postcode,
      ].filter(Boolean);
      return {
        ...coord,
        rotulo: partes.join(' - ') || 'Local encontrado',
        origem: 'Photon',
      };
    })
    .filter(Boolean);
}

async function geocodificarEmCascata({ rua, numero, bairro, cidade, uf, cep, coordCep, bias }) {
  const ruaLimpa = expandirLogradouro(rua);
  const numeroLimpo = String(numero || '').trim();
  const cidadeSegura = cidade || 'Rio de Janeiro';
  const ufSegura = uf || 'RJ';
  const cepDigitos = String(cep || '').replace(/\D/g, '');

  // Tentativa 1: Nominatim estruturado (rua + número + cidade + UF)
  if (ruaLimpa) {
    const streetParam = numeroLimpo ? `${numeroLimpo} ${ruaLimpa}` : ruaLimpa;
    const r1 = await buscarNominatim({
      street: streetParam,
      city: cidadeSegura,
      state: ufSegura,
    });
    if (r1.length) {
      return { resultados: r1, precisao: numeroLimpo ? 'exata' : 'rua' };
    }
  }

  // Tentativa 2: Nominatim livre (rua, número, bairro, cidade, UF)
  if (ruaLimpa) {
    const qCompleta = [ruaLimpa, numeroLimpo, bairro, cidadeSegura, ufSegura, 'Brasil']
      .filter(Boolean)
      .join(', ');
    const r2 = await buscarNominatim({ q: qCompleta });
    if (r2.length) {
      return { resultados: r2, precisao: numeroLimpo ? 'exata' : 'rua' };
    }
  }

  // Tentativa 3: Photon
  const qPhoton = [ruaLimpa, numeroLimpo, bairro, cidadeSegura, ufSegura]
    .filter(Boolean)
    .join(', ');
  if (qPhoton) {
    const r3 = await buscarPhoton(qPhoton, bias);
    if (r3.length) {
      return { resultados: r3, precisao: numeroLimpo ? 'exata' : 'rua' };
    }
  }

  // Tentativa 4: Nominatim apenas com a rua
  if (ruaLimpa && numeroLimpo) {
    const r4 = await buscarNominatim({
      street: ruaLimpa,
      city: cidadeSegura,
      state: ufSegura,
    });
    if (r4.length) {
      return { resultados: r4, precisao: 'rua' };
    }
  }

  // Tentativa 5: Coordenada do CEP obtida via BrasilAPI v2
  if (coordCep) {
    return {
      resultados: [
        {
          ...coordCep,
          rotulo: `CEP ${formatarCep(cepDigitos)}${ruaLimpa ? ` - ${ruaLimpa}` : ''}`,
          origem: 'CEP',
        },
      ],
      precisao: 'cep',
    };
  }

  // Tentativa 6: Busca direta pelo CEP no Nominatim
  if (cepDigitos.length === 8) {
    const r6 = await buscarNominatim({ postalcode: formatarCep(cepDigitos), country: 'Brazil' });
    if (r6.length) {
      return { resultados: r6, precisao: 'cep' };
    }
  }

  return { resultados: [], precisao: 'nenhuma' };
}

function MoverMapa({ lat, lng, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], zoom, { animate: true });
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

async function autocompleteEnderecos(consulta, bias) {
  const limpo = String(consulta || '').trim();
  if (limpo.length < 3) return [];

  const resultados = [];
  const textoBusca = limpo.toLowerCase().includes('rio de janeiro')
    ? limpo
    : `${limpo}, Rio de Janeiro, RJ, Brasil`;

  try {
    const qs = new URLSearchParams({
      q: textoBusca,
      limit: '5',
      lang: 'pt',
    });
    if (bias?.latitude && bias?.longitude) {
      qs.set('lat', String(bias.latitude));
      qs.set('lon', String(bias.longitude));
    }
    const resp = await fetch(`https://photon.komoot.io/api/?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const dados = await resp.json();
      const features = Array.isArray(dados?.features) ? dados.features : [];
      for (const f of features) {
        if (f.properties?.countrycode && f.properties.countrycode.toUpperCase() !== 'BR') continue;
        const [lng, lat] = f.geometry?.coordinates || [];
        const coord = extrairCoordValida(lat, lng);
        if (!coord) continue;
        const p = f.properties || {};
        const ruaSug = p.street || p.name || limpo;
        const bairroSug = p.district || p.suburb || p.neighbourhood || p.locality || '';
        const cepSug = p.postcode ? formatarCep(p.postcode) : '';
        const linhaPrincipal = [ruaSug, p.housenumber].filter(Boolean).join(', ');
        const linhaSecundaria = [bairroSug, p.city || 'Rio de Janeiro', cepSug].filter(Boolean).join(' · ');
        resultados.push({
          ...coord,
          rua: ruaSug,
          bairro: bairroSug,
          cep: cepSug,
          cidade: p.city || 'Rio de Janeiro',
          uf: 'RJ',
          titulo: linhaPrincipal || 'Endereço encontrado',
          subtitulo: linhaSecundaria || 'Rio de Janeiro · RJ',
          rotulo: [linhaPrincipal, linhaSecundaria].filter(Boolean).join(' — '),
        });
      }
    }
  } catch {
    /* tenta Nominatim abaixo */
  }

  if (resultados.length >= 2) return resultados.slice(0, 5);

  try {
    const qsNom = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'br',
      limit: '5',
      q: textoBusca,
    });
    const respNom = await fetch(`https://nominatim.openstreetmap.org/search?${qsNom.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (respNom.ok) {
      const lista = await respNom.json();
      if (Array.isArray(lista)) {
        for (const item of lista) {
          const coord = extrairCoordValida(item.lat, item.lon);
          if (!coord) continue;
          const a = item.address || {};
          const ruaSug = a.road || a.pedestrian || a.suburb || item.display_name?.split(',')[0] || limpo;
          const bairroSug = a.suburb || a.neighbourhood || a.city_district || '';
          const cepSug = a.postcode ? formatarCep(a.postcode) : '';
          const linhaPrincipal = [ruaSug, a.house_number].filter(Boolean).join(', ');
          const linhaSecundaria = [bairroSug, a.city || a.town || 'Rio de Janeiro', cepSug].filter(Boolean).join(' · ');
          resultados.push({
            ...coord,
            rua: ruaSug,
            bairro: bairroSug,
            cep: cepSug,
            cidade: a.city || a.town || 'Rio de Janeiro',
            uf: 'RJ',
            titulo: linhaPrincipal || 'Endereço encontrado',
            subtitulo: linhaSecundaria || 'Rio de Janeiro · RJ',
            rotulo: [linhaPrincipal, linhaSecundaria].filter(Boolean).join(' — '),
          });
        }
      }
    }
  } catch {
    /* ignora falha transitória */
  }

  return resultados.slice(0, 5);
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
  const [camadaMapa, setCamadaMapa] = useState('mapa'); // 'mapa' | 'satelite'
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
          if (bairroInicial) {
            setPonto({ latitude: bairroInicial.latitude, longitude: bairroInicial.longitude });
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
      autocompleteEnderecos(termo, centroMapa)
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
  }, [form.rua, suprimirAutocomplete, centroMapa?.latitude, centroMapa?.longitude]);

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

  const centroMapa = ponto || bairroSelecionado || CENTRO_RIO;

  const campo = (nome) => ({
    value: form[nome],
    onChange: (e) => setForm((prev) => ({ ...prev, [nome]: e.target.value })),
  });

  // Garante que o bairroId sempre acompanhe o ponto real no mapa quando o bairro do CEP não está na tabela fixa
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
    if (bairro && !pontoExato) {
      setPonto({ latitude: bairro.latitude, longitude: bairro.longitude });
      setZoomMapa(14);
      setAvisoMapa('');
    }
  }

  function marcarNoMapa(lat, lng, mensagem = 'Ponto ajustado manualmente no mapa.') {
    const latFix = Number(lat.toFixed(6));
    const lngFix = Number(lng.toFixed(6));
    setPonto({ latitude: latFix, longitude: lngFix });
    setPontoExato(true);
    setZoomMapa((z) => (z < 16 ? 16 : z));
    setSugestoes([]);

    const { bairroVinculado, foiAproximado } = sincronizarBairroPorPonto(
      latFix,
      lngFix,
      form.bairroReal
    );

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
      setForm((prev) => ({
        ...prev,
        cep: formatado,
        rua: info.rua || prev.rua,
        cidade: info.cidade || prev.cidade,
        uf: info.uf || prev.uf,
        bairroId: novoBairroId,
        bairroReal: info.bairro || '',
      }));

      // Já posiciona no mapa imediatamente e vincula ao bairro mais próximo por coordenada se necessário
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

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`,
            { headers: { Accept: 'application/json' } }
          );
          if (resp.ok) {
            const dados = await resp.json();
            const a = dados?.address || {};
            const bairroTexto = a.suburb || a.neighbourhood || a.city_district || '';
            const bairroEncontrado =
              encontrarBairroPorNome(bairroTexto, bairros) ||
              encontrarBairroMaisProximo(lat, lng, bairros);

            setForm((prev) => ({
              ...prev,
              cep: a.postcode ? formatarCep(a.postcode) : prev.cep,
              rua: a.road || prev.rua,
              numero: a.house_number || prev.numero,
              cidade: a.city || a.town || prev.cidade,
              bairroId: bairroEncontrado ? String(bairroEncontrado.id) : prev.bairroId,
              bairroReal: bairroTexto || prev.bairroReal,
            }));
            setAvisoMapa('Localização atual e endereço preenchidos! Confira o número se necessário.');
          } else {
            sincronizarBairroPorPonto(lat, lng);
            setAvisoMapa('Localização atual marcada no mapa.');
          }
        } catch {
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

      // Se a empresa digitou rua/CEP mas ainda não cravou o ponto exato, localiza antes de publicar
      if (!pontoExato && (form.rua.trim() || form.cep.replace(/\D/g, '').length === 8)) {
        const encontrado = await localizarNoMapa();
        if (encontrado) {
          pontoFinal = { latitude: encontrado.latitude, longitude: encontrado.longitude };
        }
      }

      // Garante coerência final do bairroId caso o ponto tenha sido cravado longe do bairro inicial
      if (pontoFinal && form.bairroReal) {
        const porNome = encontrarBairroPorNome(form.bairroReal, bairros);
        const maisProximo = porNome || encontrarBairroMaisProximo(pontoFinal.latitude, pontoFinal.longitude, bairros);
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
        latitude: pontoFinal?.latitude ?? null,
        longitude: pontoFinal?.longitude ?? null,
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
                Usar minha localização atual (GPS)
              </button>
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
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                marginBottom: '10px',
                padding: '10px',
                borderRadius: '8px',
                background: '#f4f4f5',
              }}
            >
              <span className="muted pequeno">
                Encontramos mais de uma opção — clique na correta se precisar ajustar:
              </span>
              {sugestoes.map((item, idx) => (
                <button
                  key={`${item.latitude}-${item.longitude}-${idx}`}
                  type="button"
                  className="btn btn--secundario btn--pequeno"
                  style={{ textAlign: 'left', justifyContent: 'flex-start' }}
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

          <div
            style={{
              height: '280px',
              width: '100%',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1px solid #d4d4d8',
            }}
          >
            <MapContainer
              center={[centroMapa.latitude, centroMapa.longitude]}
              zoom={zoomMapa}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <MoverMapa lat={centroMapa.latitude} lng={centroMapa.longitude} zoom={zoomMapa} />
              <CliqueNoMapa onMarcar={(lat, lng) => marcarNoMapa(lat, lng)} />
              {camadaMapa === 'satelite' ? (
                <TileLayer
                  attribution='Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics'
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
              ) : (
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
              )}
              {ponto && (
                <Marker
                  position={[ponto.latitude, ponto.longitude]}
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
