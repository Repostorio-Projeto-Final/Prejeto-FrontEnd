import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { km } from './formatar';
import {
  buscarRotaOsrm,
  centroAproximadoPrivacidade,
  coordValida,
  formatarTempo,
  lerGpsSalvo,
  linkGoogleMaps,
  linkWaze,
  salvarGps,
} from './geoRotas';

const iconeDestino = L.divIcon({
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
    " title="Local exato do serviço"></span>
  `,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const iconeUsuario = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: `
    <span style="
      display:block;
      width:18px;
      height:18px;
      border-radius:50%;
      background:#2563eb;
      border:3px solid #ffffff;
      box-shadow:0 0 0 6px rgba(37,99,235,0.28);
    " title="Sua localização"></span>
  `,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function AjustarEnquadramento({ pontos, centroFallback, zoomFallback }) {
  const map = useMap();

  useEffect(() => {
    if (Array.isArray(pontos) && pontos.length >= 2) {
      const bounds = L.latLngBounds(pontos);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: true });
        return;
      }
    }
    if (centroFallback) {
      map.setView(centroFallback, zoomFallback, { animate: true });
    }
  }, [map, pontos, centroFallback, zoomFallback]);

  return null;
}

export default function MapaServico({
  servico,
  origemInicial = null,
  revelarExato = false,
  altura = '280px',
  mostrarAcoesExternas = true,
}) {
  const [origem, setOrigem] = useState(() =>
    coordValida(origemInicial?.latitude, origemInicial?.longitude) ? origemInicial : lerGpsSalvo()
  );
  const [rota, setRota] = useState(null);
  const [carregandoRota, setCarregandoRota] = useState(false);

  // Atualiza origem caso a prop chegue depois
  useEffect(() => {
    if (coordValida(origemInicial?.latitude, origemInicial?.longitude)) {
      setOrigem(origemInicial);
    }
  }, [origemInicial?.latitude, origemInicial?.longitude]);

  // Se não houver GPS salvo, tenta obter a localização atual silenciosamente para traçar a rota
  useEffect(() => {
    if (coordValida(origem?.latitude, origem?.longitude)) return;
    if (!('geolocation' in navigator)) return;

    let cancelado = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelado) return;
        const atual = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          precisao: Math.round(pos.coords.accuracy || 0),
          usandoGps: true,
        };
        salvarGps(atual);
        setOrigem(atual);
      },
      () => {
        /* mantém sem origem caso o usuário não autorize */
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 8000 }
    );

    return () => {
      cancelado = true;
    };
  }, [origem]);

  const temDestino = coordValida(servico?.latitude, servico?.longitude);

  const destinoMapa = useMemo(() => {
    if (!temDestino) return null;
    if (revelarExato) {
      return {
        latitude: Number(servico.latitude),
        longitude: Number(servico.longitude),
      };
    }
    return centroAproximadoPrivacidade(servico.latitude, servico.longitude, servico.id);
  }, [temDestino, revelarExato, servico?.latitude, servico?.longitude, servico?.id]);

  // Calcula rota real pelas ruas (OSRM)
  useEffect(() => {
    if (!destinoMapa || !coordValida(origem?.latitude, origem?.longitude)) {
      setRota(null);
      return;
    }

    const controller = new AbortController();
    setCarregandoRota(true);

    buscarRotaOsrm(origem, destinoMapa, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setRota(res);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregandoRota(false);
      });

    return () => controller.abort();
  }, [origem?.latitude, origem?.longitude, destinoMapa?.latitude, destinoMapa?.longitude]);

  const pontosEnquadramento = useMemo(() => {
    if (rota?.pontos?.length >= 2) return rota.pontos;
    const pts = [];
    if (coordValida(origem?.latitude, origem?.longitude)) {
      pts.push([Number(origem.latitude), Number(origem.longitude)]);
    }
    if (destinoMapa) {
      pts.push([destinoMapa.latitude, destinoMapa.longitude]);
    }
    return pts;
  }, [rota, origem?.latitude, origem?.longitude, destinoMapa]);

  if (!temDestino) {
    return null;
  }

  const urlMaps = revelarExato ? linkGoogleMaps(servico, origem) : null;
  const urlWaze = revelarExato ? linkWaze(servico) : null;
  const centroInicial = [destinoMapa.latitude, destinoMapa.longitude];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <strong style={{ fontSize: '0.95rem' }}>
          {revelarExato ? 'Local exato e rota até o serviço' : 'Região aproximada do serviço'}
        </strong>
        <span className="muted pequeno">
          {revelarExato
            ? 'Endereço liberado'
            : 'Raio de privacidade (~500 m) · ponto exato após o aceite'}
        </span>
      </div>

      <div
        style={{
          height: altura,
          width: '100%',
          borderRadius: '10px',
          overflow: 'hidden',
          border: '1px solid #d4d4d8',
        }}
      >
        <MapContainer
          center={centroInicial}
          zoom={revelarExato ? 15 : 14}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <AjustarEnquadramento
            pontos={pontosEnquadramento}
            centroFallback={centroInicial}
            zoomFallback={revelarExato ? 15 : 14}
          />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {coordValida(origem?.latitude, origem?.longitude) && (
            <Marker position={[Number(origem.latitude), Number(origem.longitude)]} icon={iconeUsuario}>
              <Tooltip direction="top" offset={[0, -10]}>
                Sua posição
              </Tooltip>
            </Marker>
          )}

          {rota?.pontos?.length >= 2 && (
            <Polyline
              positions={rota.pontos}
              pathOptions={{
                color: revelarExato ? '#2563eb' : '#64748b',
                weight: 4,
                opacity: 0.85,
                dashArray: rota.estimada || !revelarExato ? '8 8' : undefined,
              }}
            />
          )}

          {revelarExato ? (
            <Marker position={centroInicial} icon={iconeDestino}>
              <Tooltip direction="top" offset={[0, -12]}>
                {servico.endereco || servico.titulo}
              </Tooltip>
            </Marker>
          ) : (
            <Circle
              center={centroInicial}
              radius={500}
              pathOptions={{
                color: '#e41e2b',
                weight: 2,
                fillColor: '#e41e2b',
                fillOpacity: 0.16,
              }}
            >
              <Tooltip sticky>Região aproximada: {servico.bairro}</Tooltip>
            </Circle>
          )}
        </MapContainer>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '8px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          fontSize: '0.9rem',
        }}
      >
        {carregandoRota ? (
          <span className="muted">Calculando trajeto real pelas ruas...</span>
        ) : rota ? (
          <span>
            <strong>{km(rota.distanciaKm)}</strong>{' '}
            {rota.estimada ? '(estimativa)' : 'pelas ruas'} · Carro:{' '}
            <strong>~{formatarTempo(rota.tempoCarroMin)}</strong> · A pé:{' '}
            <strong>~{formatarTempo(rota.tempoPeMin)}</strong>
          </span>
        ) : (
          <span className="muted">
            {revelarExato
              ? 'Ative o GPS no navegador para ver o tempo de deslocamento.'
              : `Região de ${servico.bairro}. Ative o GPS para estimar o deslocamento.`}
          </span>
        )}

        {revelarExato && mostrarAcoesExternas && (urlMaps || urlWaze) && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {urlMaps && (
              <a
                href={urlMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primario btn--pequeno"
              >
                Google Maps
              </a>
            )}
            {urlWaze && (
              <a
                href={urlWaze}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--secundario btn--pequeno"
              >
                Waze
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
