import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { moeda } from './formatar';

const CENTRO_PADRAO = { nome: 'Rio de Janeiro', latitude: -22.9068, longitude: -43.1729 };

function coordValida(lat, lng) {
  return (
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  );
}

function desvioCoords(id) {
  const ang = (id * 137.5 * Math.PI) / 180;
  return { dLat: Math.sin(ang) * 0.0022, dLng: Math.cos(ang) * 0.0022 };
}

function criarIconePreco(valor, ativo) {
  return L.divIcon({
    className: 'pino-leaflet-wrapper',
    html: `<span class="pino ${ativo ? 'pino--ativo' : ''}">${moeda(valor)}</span>`,
    iconSize: [74, 28],
    iconAnchor: [37, 28],
  });
}

const iconeCentro = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="radar__centro-pino" title="Seu bairro"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function AtualizarVista({ lat, lng, raioKm }) {
  const map = useMap();
  useEffect(() => {
    const zoom = raioKm <= 5 ? 13 : raioKm <= 10 ? 12 : 11;
    map.setView([lat, lng], zoom, { animate: true });
  }, [map, lat, lng, raioKm]);
  return null;
}

export default function RadarMapa({ centro, raioKm, servicos = [], selecionadoId, onSelecionar }) {
  const centroSeguro = coordValida(centro?.latitude, centro?.longitude)
    ? { nome: centro.nome, latitude: Number(centro.latitude), longitude: Number(centro.longitude) }
    : CENTRO_PADRAO;

  const posicaoCentro = [centroSeguro.latitude, centroSeguro.longitude];

  const servicosComCoords = servicos.filter((s) => coordValida(s?.latitude, s?.longitude));

  return (
    <div
      className="radar"
      role="group"
      aria-label={`Mapa com ${servicosComCoords.length} serviços no raio de ${raioKm} km`}
    >
      <span className="radar__legenda">
        {centroSeguro.nome}, raio de {raioKm} km
      </span>

      <MapContainer
        center={posicaoCentro}
        zoom={12}
        scrollWheelZoom={false}
        className="mapa-leaflet"
      >
        <AtualizarVista lat={centroSeguro.latitude} lng={centroSeguro.longitude} raioKm={raioKm} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Circle
          center={posicaoCentro}
          radius={raioKm * 1000}
          pathOptions={{
            color: '#e41e2b',
            weight: 2,
            fillColor: '#e41e2b',
            fillOpacity: 0.12,
          }}
        />

        <Marker position={posicaoCentro} icon={iconeCentro}>
          <Tooltip direction="top" offset={[0, -8]}>
            Ponto de partida: {centroSeguro.nome}
          </Tooltip>
        </Marker>

        {servicosComCoords.map((s) => {
          const { dLat, dLng } = desvioCoords(s.id);
          return (
            <Marker
              key={s.id}
              position={[Number(s.latitude) + dLat, Number(s.longitude) + dLng]}
              icon={criarIconePreco(s.valor, s.id === selecionadoId)}
              eventHandlers={{
                click: () => onSelecionar(s.id),
              }}
            >
              <Tooltip direction="top" offset={[0, -28]}>
                {s.titulo} · {moeda(s.valor)}
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}