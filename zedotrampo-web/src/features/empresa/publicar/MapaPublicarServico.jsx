import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { coordValida } from '../../../services/geoRotas';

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

export default function MapaPublicarServico({
  centroMapa,
  zoomMapa,
  ponto,
  pontoExato,
  camadaMapa,
  onMudarCamada,
  buscandoEndereco,
  buscandoCep,
  onLocalizarNoMapa,
  onUsarGps,
  onPreencherPeloPino,
  sugestoes,
  onSelecionarSugestaoMapa,
  onMarcarNoMapa,
  avisoMapa,
  enderecoPreview,
}) {
  return (
    <div className="campo">
      <div className="mapa-acoes-topo">
        <div className="mapa-acoes-topo__grupo">
          <button
            type="button"
            className="btn btn--secundario btn--pequeno"
            onClick={onLocalizarNoMapa}
            disabled={buscandoEndereco || buscandoCep}
          >
            {buscandoEndereco ? 'Localizando...' : 'Ir para o endereço no mapa'}
          </button>
          <button
            type="button"
            className="btn btn--secundario btn--pequeno"
            onClick={onUsarGps}
          >
            Usar minha localização (GPS)
          </button>
          {pontoExato && coordValida(ponto?.latitude, ponto?.longitude) && (
            <button
              type="button"
              className="btn btn--secundario btn--pequeno"
              disabled={buscandoEndereco}
              onClick={onPreencherPeloPino}
            >
              Preencher endereço pelo pino
            </button>
          )}
        </div>

        <div className="camada-seletor" role="group" aria-label="Estilo de camada do mapa">
          <button
            type="button"
            className={`camada-seletor__btn ${camadaMapa === 'mapa' ? 'is-ativa' : ''}`}
            onClick={() => onMudarCamada('mapa')}
          >
            Mapa
          </button>
          <button
            type="button"
            className={`camada-seletor__btn ${camadaMapa === 'satelite' ? 'is-ativa' : ''}`}
            onClick={() => onMudarCamada('satelite')}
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
              onClick={() => onSelecionarSugestaoMapa(item)}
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
          <CliqueNoMapa onMarcar={(lat, lng) => onMarcarNoMapa(lat, lng)} />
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
                  onMarcarNoMapa(pos.lat, pos.lng, 'Pino ajustado manualmente no mapa.');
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
  );
}
