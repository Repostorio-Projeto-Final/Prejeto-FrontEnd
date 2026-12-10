// Utilitários de geolocalização, distância e rotas reais pelas ruas (OSRM gratuito)

const CACHE_ROTAS = new Map();
const CHAVE_GPS = 'jobs_gps';

export function coordValida(lat, lng) {
  return (
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    lat !== '' &&
    lng !== '' &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng)) &&
    !(Number(lat) === 0 && Number(lng) === 0)
  );
}

export function distanciaHaversineKm(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const dLat = (Number(lat2) - Number(lat1)) * rad;
  const dLng = (Number(lng2) - Number(lng1)) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * rad) *
      Math.cos(Number(lat2) * rad) *
      Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function lerGpsSalvo() {
  try {
    const bruto = sessionStorage.getItem(CHAVE_GPS);
    if (!bruto) return null;
    const dados = JSON.parse(bruto);
    if (coordValida(dados?.latitude, dados?.longitude)) {
      return {
        latitude: Number(dados.latitude),
        longitude: Number(dados.longitude),
        precisao: Number(dados.precisao || 0),
        usandoGps: true,
      };
    }
  } catch {
    /* ignora erro de storage */
  }
  return null;
}

export function salvarGps(pos) {
  if (!coordValida(pos?.latitude, pos?.longitude)) return;
  try {
    sessionStorage.setItem(
      CHAVE_GPS,
      JSON.stringify({
        latitude: Number(pos.latitude),
        longitude: Number(pos.longitude),
        precisao: Math.round(Number(pos.precisao || 0)),
      })
    );
  } catch {
    /* ignora erro de storage */
  }
}

export function formatarTempo(minutos) {
  const m = Math.max(1, Math.round(Number(minutos) || 1));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const resto = m % 60;
  return resto > 0 ? `${h}h ${resto}min` : `${h}h`;
}

// Gera um deslocamento determinístico (~140m) para a área aproximada antes do aceite,
// garantindo que o local real continue dentro do círculo de 500m sem expor a porta exata.
export function centroAproximadoPrivacidade(lat, lng, semente = 1) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  const ang = ((Number(semente) || 1) * 137.5 * Math.PI) / 180;
  const raioGraus = 0.0013; // ~140 metros
  return {
    latitude: Number((nLat + Math.sin(ang) * raioGraus).toFixed(6)),
    longitude: Number((nLng + Math.cos(ang) * raioGraus).toFixed(6)),
  };
}

export async function buscarRotaOsrm(origem, destino, signal) {
  if (
    !coordValida(origem?.latitude, origem?.longitude) ||
    !coordValida(destino?.latitude, destino?.longitude)
  ) {
    return null;
  }

  const oLat = Number(origem.latitude);
  const oLng = Number(origem.longitude);
  const dLat = Number(destino.latitude);
  const dLng = Number(destino.longitude);

  const chave = `${oLat.toFixed(4)},${oLng.toFixed(4)}->${dLat.toFixed(4)},${dLng.toFixed(4)}`;
  if (CACHE_ROTAS.has(chave)) {
    return CACHE_ROTAS.get(chave);
  }

  const controller = new AbortController();
  const onAbortExterno = () => controller.abort();
  if (signal) {
    if (signal.aborted) return null;
    signal.addEventListener('abort', onAbortExterno, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), 6500);

  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson`;

    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!resp.ok) throw new Error('OSRM indisponível');
    const dados = await resp.json();
    const rota = dados?.routes?.[0];
    const coordsGeo = rota?.geometry?.coordinates;

    if (!rota || !Array.isArray(coordsGeo) || coordsGeo.length < 2) {
      throw new Error('Rota não encontrada');
    }

    const distanciaKm = Number((rota.distance / 1000).toFixed(2));
    const tempoCarroMin = Math.max(1, Math.round(rota.duration / 60));
    // Velocidade média urbana de caminhada: 4,8 km/h
    const tempoPeMin = Math.max(1, Math.round((distanciaKm / 4.8) * 60));

    const resultado = {
      pontos: coordsGeo.map(([lng, lat]) => [lat, lng]),
      distanciaKm,
      tempoCarroMin,
      tempoPeMin,
      estimada: false,
    };

    CACHE_ROTAS.set(chave, resultado);
    return resultado;
  } catch (err) {
    if (signal?.aborted) return null;

    // Fallback seguro caso o OSRM esteja lento ou fora do ar
    const retaKm = distanciaHaversineKm(oLat, oLng, dLat, dLng);
    const estimadaKm = Number((retaKm * 1.25).toFixed(2));
    return {
      pontos: [
        [oLat, oLng],
        [dLat, dLng],
      ],
      distanciaKm: estimadaKm,
      tempoCarroMin: Math.max(1, Math.round((estimadaKm / 25) * 60)),
      tempoPeMin: Math.max(1, Math.round((estimadaKm / 4.8) * 60)),
      estimada: true,
    };
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onAbortExterno);
  }
}

export function linkGoogleMaps(destino, origem = null) {
  if (coordValida(destino?.latitude, destino?.longitude)) {
    const dest = `${Number(destino.latitude)},${Number(destino.longitude)}`;
    if (coordValida(origem?.latitude, origem?.longitude)) {
      const orig = `${Number(origem.latitude)},${Number(origem.longitude)}`;
      return `https://www.google.com/maps/dir/?api=1&origin=${orig}&destination=${dest}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  }
  if (destino?.endereco) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino.endereco)}`;
  }
  return null;
}

export function linkWaze(destino) {
  if (coordValida(destino?.latitude, destino?.longitude)) {
    return `https://waze.com/ul?ll=${Number(destino.latitude)},${Number(destino.longitude)}&navigate=yes`;
  }
  if (destino?.endereco) {
    return `https://waze.com/ul?q=${encodeURIComponent(destino.endereco)}&navigate=yes`;
  }
  return null;
}
