import { coordValida, distanciaHaversineKm } from './geoRotas';

export function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatarCep(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

export function expandirLogradouro(rua) {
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

export function extrairCoordValida(lat, lng) {
  if (!coordValida(lat, lng)) return null;
  return {
    latitude: Number(Number(lat).toFixed(6)),
    longitude: Number(Number(lng).toFixed(6)),
  };
}

export function encontrarBairroPorNome(nomeBairro, listaBairros) {
  const alvo = normalizarTexto(nomeBairro);
  if (!alvo || !Array.isArray(listaBairros) || !listaBairros.length) return null;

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
export function encontrarBairroMaisProximo(lat, lng, listaBairros) {
  if (!coordValida(lat, lng) || !Array.isArray(listaBairros) || !listaBairros.length) return null;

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

export function montarEnderecoCompleto(form, nomeBairroCadastrado) {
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

export async function consultarCep(cepDigitos) {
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

async function buscarNominatim(params, signal) {
  const qs = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'br',
    limit: '5',
    ...params,
  });
  const resp = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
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

async function buscarPhoton(texto, bias, signal) {
  const qs = new URLSearchParams({
    q: texto,
    limit: '5',
  });
  if (coordValida(bias?.latitude, bias?.longitude)) {
    qs.set('lat', String(bias.latitude));
    qs.set('lon', String(bias.longitude));
  }
  const resp = await fetch(`https://photon.komoot.io/api/?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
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

export async function geocodificarEmCascata({ rua, numero, bairro, cidade, uf, cep, coordCep, bias }) {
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

export async function autocompleteEnderecos(consulta, bias, signal) {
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
    if (coordValida(bias?.latitude, bias?.longitude)) {
      qs.set('lat', String(bias.latitude));
      qs.set('lon', String(bias.longitude));
    }
    const resp = await fetch(`https://photon.komoot.io/api/?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
      signal,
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
    if (signal?.aborted) return [];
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
      signal,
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
    /* ignora falha transitória ou abort */
  }

  return resultados.slice(0, 5);
}

export async function geocodificarReverso(lat, lng, signal) {
  if (!coordValida(lat, lng)) return null;
  const resp = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${Number(lat)}&lon=${Number(lng)}`,
    { headers: { Accept: 'application/json' }, signal }
  );
  if (!resp.ok) return null;
  const dados = await resp.json();
  const a = dados?.address || {};
  return {
    cep: a.postcode ? formatarCep(a.postcode) : '',
    rua: a.road || a.pedestrian || '',
    numero: a.house_number || '',
    bairro: a.suburb || a.neighbourhood || a.city_district || '',
    cidade: a.city || a.town || a.municipality || 'Rio de Janeiro',
  };
}
