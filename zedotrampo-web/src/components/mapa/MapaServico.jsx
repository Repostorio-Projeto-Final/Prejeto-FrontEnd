import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { km } from '../../utils/formatar';
import { lerConfiguracoes } from '../../utils/configuracoes';
import {
  buscarRotaOsrm,
  centroAproximadoPrivacidade,
  coordValida,
  formatarTempo,
  lerGpsSalvo,
  linkGoogleMaps,
  linkWaze,
  salvarGps,
} from '../../services/geoRotas';

const iconeDestino = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="mapa-servico__pino-destino" title="Local exato do serviço"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const iconeUsuario = L.divIcon({
  className: 'pino-leaflet-wrapper',
  html: '<span class="radar__gps-pino" title="Sua localização"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function ControladorEnquadramento({ pontos, centroLat, centroLng, zoomFallback, gatilhoCentralizar }) {
  const map = useMap();

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [map]);

  useEffect(() => {
    if (Array.isArray(pontos) && pontos.length >= 2) {
      const bounds = L.latLngBounds(pontos);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: true });
        return;
      }
    }
    if (coordValida(centroLat, centroLng)) {
      map.setView([centroLat, centroLng], zoomFallback, { animate: true });
    }
  }, [map, pontos, centroLat, centroLng, zoomFallback, gatilhoCentralizar]);

  return null;
}

export default function MapaServico({
  servico,
  origemInicial = null,
  revelarExato = false,
  altura = '280px',
  mostrarAcoesExternas = true,
  exibirRota = true,
}) {
  const [origem, setOrigem] = useState(() =>
    exibirRota
      ? coordValida(origemInicial?.latitude, origemInicial?.longitude)
        ? origemInicial
        : lerGpsSalvo()
      : null
  );
  const [rota, setRota] = useState(null);
  const [carregandoRota, setCarregandoRota] = useState(false);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [erroGps, setErroGps] = useState('');
  const [camada, setCamada] = useState(() => lerConfiguracoes().camadaMapaPadrao || 'mapa');
  const [gatilhoCentralizar, setGatilhoCentralizar] = useState(0);

  useEffect(() => {
    if (exibirRota && coordValida(origemInicial?.latitude, origemInicial?.longitude)) {
      setOrigem(origemInicial);
    }
  }, [exibirRota, origemInicial?.latitude, origemInicial?.longitude]);

  function solicitarGps(silencioso = false) {
    if (!('geolocation' in navigator)) {
      if (!silencioso) setErroGps('Geolocalização não suportada neste navegador.');
      return;
    }
    setBuscandoGps(true);
    setErroGps('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const atual = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          precisao: Math.round(pos.coords.accuracy || 0),
          usandoGps: true,
        };
        salvarGps(atual);
        setOrigem(atual);
        setBuscandoGps(false);
      },
      () => {
        setBuscandoGps(false);
        if (!silencioso) setErroGps('Não foi possível acessar seu GPS agora.');
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 8000 }
    );
  }

  useEffect(() => {
    if (!exibirRota) return;
    if (coordValida(origem?.latitude, origem?.longitude)) return;
    if (lerConfiguracoes().gpsAutomatico === false) return;
    solicitarGps(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exibirRota]);

  const temDestino = coordValida(servico?.latitude, servico?.longitude);

  const destinoMapa = useMemo(() => {
    if (!temDestino) return null;
    if (revelarExato) {
      return { latitude: Number(servico.latitude), longitude: Number(servico.longitude) };
    }
    return centroAproximadoPrivacidade(servico.latitude, servico.longitude, servico.id);
  }, [temDestino, revelarExato, servico?.latitude, servico?.longitude, servico?.id]);

  useEffect(() => {
    if (!exibirRota || !destinoMapa || !coordValida(origem?.latitude, origem?.longitude)) {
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
  }, [exibirRota, origem?.latitude, origem?.longitude, destinoMapa?.latitude, destinoMapa?.longitude]);

  const pontosEnquadramento = useMemo(() => {
    if (rota?.pontos?.length >= 2) return rota.pontos;
    const pts = [];
    if (exibirRota && coordValida(origem?.latitude, origem?.longitude)) {
      pts.push([Number(origem.latitude), Number(origem.longitude)]);
    }
    if (destinoMapa) {
      pts.push([destinoMapa.latitude, destinoMapa.longitude]);
    }
    return pts;
  }, [exibirRota, rota, origem?.latitude, origem?.longitude, destinoMapa]);

  if (!temDestino || !destinoMapa) return null;

  const urlMaps = revelarExato ? linkGoogleMaps(servico, origem) : null;
  const urlWaze = revelarExato ? linkWaze(servico) : null;
  const temOrigem = exibirRota && coordValida(origem?.latitude, origem?.longitude);

  return (
    <div className="mapa-servico">
      <div className="mapa-servico__topo">
        <div>
          <strong className="mapa-servico__titulo">
            {revelarExato
              ? exibirRota
                ? 'Local exato e rota até o serviço'
                : 'Local exato do serviço'
              : 'Região aproximada do serviço'}
          </strong>
          <p className="muted pequeno">
            {revelarExato
              ? 'Endereço liberado'
              : 'Raio de privacidade (~500 m) · ponto exato após o aceite'}
          </p>
        </div>

        <div className="mapa-servico__controles">
          <div className="camada-seletor" role="group" aria-label="Camada do mapa">
            <button
              type="button"
              className={`camada-seletor__btn ${camada === 'mapa' ? 'is-ativa' : ''}`}
              onClick={() => setCamada('mapa')}
            >
              Mapa
            </button>
            <button
              type="button"
              className={`camada-seletor__btn ${camada === 'satelite' ? 'is-ativa' : ''}`}
              onClick={() => setCamada('satelite')}
            >
              Satélite
            </button>
          </div>

          <button
            type="button"
            className="btn btn--secundario btn--pequeno"
            onClick={() => setGatilhoCentralizar((n) => n + 1)}
          >
            Centralizar
          </button>
        </div>
      </div>

      <div className="mapa-servico__quadro" style={{ height: altura }}>
        <MapContainer
          center={[destinoMapa.latitude, destinoMapa.longitude]}
          zoom={revelarExato ? 15 : 14}
          scrollWheelZoom={false}
          className="mapa-leaflet"
        >
          <ControladorEnquadramento
            pontos={pontosEnquadramento}
            centroLat={destinoMapa.latitude}
            centroLng={destinoMapa.longitude}
            zoomFallback={revelarExato ? 15 : 14}
            gatilhoCentralizar={gatilhoCentralizar}
          />
          {camada === 'satelite' ? (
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

          {temOrigem && (
            <Marker position={[Number(origem.latitude), Number(origem.longitude)]} icon={iconeUsuario}>
              <Tooltip direction="top" offset={[0, -10]}>
                Sua posição
              </Tooltip>
            </Marker>
          )}

          {exibirRota && rota?.pontos?.length >= 2 && (
            <Polyline
              positions={rota.pontos}
              pathOptions={{
                color: revelarExato ? '#2563eb' : '#64748b',
                weight: 4,
                opacity: 0.88,
                dashArray: rota.estimada || !revelarExato ? '8 8' : undefined,
              }}
            />
          )}

          {revelarExato ? (
            <Marker position={[destinoMapa.latitude, destinoMapa.longitude]} icon={iconeDestino}>
              <Tooltip direction="top" offset={[0, -12]}>
                {servico.endereco || servico.titulo}
              </Tooltip>
            </Marker>
          ) : (
            <Circle
              center={[destinoMapa.latitude, destinoMapa.longitude]}
              radius={500}
              pathOptions={{
                color: '#2563eb',
                weight: 2,
                fillColor: '#2563eb',
                fillOpacity: 0.14,
              }}
            >
              <Tooltip sticky>Região aproximada: {servico.bairro}</Tooltip>
            </Circle>
          )}
        </MapContainer>
      </div>

      {(exibirRota || (revelarExato && mostrarAcoesExternas && (urlMaps || urlWaze))) && (
        <div className="mapa-servico__rodape">
          <div className="mapa-servico__info">
            {exibirRota &&
              (carregandoRota ? (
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
                  {erroGps || `Região de ${servico.bairro}. Ative o GPS para calcular a rota.`}
                </span>
              ))}
          </div>

          <div className="mapa-servico__acoes">
            {exibirRota && (
              <button
                type="button"
                className="btn btn--secundario btn--pequeno"
                disabled={buscandoGps}
                onClick={() => solicitarGps(false)}
              >
                {buscandoGps ? 'Localizando...' : temOrigem ? 'Atualizar GPS' : 'Usar meu GPS'}
              </button>
            )}
            {revelarExato && mostrarAcoesExternas && urlMaps && (
              <a
                href={urlMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primario btn--pequeno"
              >
                Google Maps
              </a>
            )}
            {revelarExato && mostrarAcoesExternas && urlWaze && (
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
        </div>
      )}
    </div>
  );
}
