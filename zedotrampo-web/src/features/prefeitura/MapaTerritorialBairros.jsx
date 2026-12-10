import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { coordValida } from '../../services/geoRotas';

const CENTRO_RIO_PADRAO = { latitude: -22.9068, longitude: -43.1729 };

function EnquadrarMapaBolhas({ pontos, bolhaFoco, resetSeq }) {
  const map = useMap();

  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(id);
  }, [map]);

  useEffect(() => {
    if (bolhaFoco && coordValida(bolhaFoco.lat, bolhaFoco.lng)) {
      map.flyTo([bolhaFoco.lat, bolhaFoco.lng], 13, { duration: 0.45 });
      return;
    }
    if (!Array.isArray(pontos) || pontos.length === 0) {
      map.setView([CENTRO_RIO_PADRAO.latitude, CENTRO_RIO_PADRAO.longitude], 11, { animate: false });
      return;
    }
    if (pontos.length === 1) {
      map.setView([pontos[0].lat, pontos[0].lng], 12, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(pontos.map((p) => [p.lat, p.lng]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13, animate: true });
    }
  }, [map, pontos, bolhaFoco?.lat, bolhaFoco?.lng, resetSeq]);

  return null;
}

export default function MapaTerritorialBairros({
  carregandoGraficos,
  bolhasBairros,
  bairroFoco,
  bolhaSelecionada,
  resetSeq,
  camadaMapa,
  onMudarCamada,
  onSelecionarBairro,
  onLimparFoco,
  normalizarBairro,
}) {
  return (
    <section className="cartao painel-bloco">
      <div className="pagina__cabeca">
        <div>
          <h3>Observatório territorial por bairro</h3>
          <p className="muted">
            Tamanho indica volume de atividade; cor indica taxa de absorção (aceitos ÷ publicados)
          </p>
        </div>
        <div className="mapa-servico__controles">
          <div className="legenda-grafico">
            <span>
              <i className="legenda-cor" style={{ background: '#0f9d58' }} /> Alta absorção (≥75%)
            </span>
            <span>
              <i className="legenda-cor" style={{ background: '#ea580c' }} /> Moderada (45–74%)
            </span>
            <span>
              <i className="legenda-cor" style={{ background: '#dc2626' }} /> Gap de oferta (&lt;45%)
            </span>
          </div>

          <div className="camada-seletor" role="group" aria-label="Camada do mapa territorial">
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

          {bolhasBairros.length > 0 && (
            <button
              type="button"
              className="btn btn--secundario btn--pequeno"
              onClick={onLimparFoco}
            >
              Ver todos
            </button>
          )}
        </div>
      </div>

      {carregandoGraficos ? (
        <p className="muted">Carregando mapa territorial de bairros...</p>
      ) : bolhasBairros.length === 0 ? (
        <div className="estado">
          <h3>Sem dados territoriais ainda</h3>
          <p>Assim que houver serviços publicados ou concluídos, o mapa de bolhas será exibido.</p>
        </div>
      ) : (
        <>
          <div className="prefeitura__mapa-wrap">
            <MapContainer
              center={[CENTRO_RIO_PADRAO.latitude, CENTRO_RIO_PADRAO.longitude]}
              zoom={11}
              scrollWheelZoom={false}
              className="mapa-leaflet"
            >
              <EnquadrarMapaBolhas
                pontos={bolhasBairros}
                bolhaFoco={bolhaSelecionada}
                resetSeq={resetSeq}
              />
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
              {bolhasBairros.map((b) => {
                const ativa = normalizarBairro(b.bairro) === normalizarBairro(bairroFoco);
                return (
                  <CircleMarker
                    key={b.bairro}
                    center={[b.lat, b.lng]}
                    radius={ativa ? b.raioBolha + 4 : b.raioBolha}
                    pathOptions={{
                      color: ativa ? '#111318' : '#ffffff',
                      weight: ativa ? 3 : 2,
                      fillColor: b.cor,
                      fillOpacity: ativa ? 0.92 : 0.78,
                    }}
                    eventHandlers={{
                      click: () => onSelecionarBairro(ativa ? null : b.bairro),
                    }}
                  >
                    <Tooltip direction="top">
                      <strong>{b.bairro}</strong>
                      <br />
                      Concluídos: {b.concluidos} · Publicados: {b.publicados} · Aceitos: {b.aceitos} ({b.pctAceite}%)
                    </Tooltip>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>

          {bolhaSelecionada && (
            <div className="prefeitura__destaque-bairro">
              <div>
                <strong className="prefeitura__destaque-titulo">{bolhaSelecionada.bairro}</strong>
                <p className="muted pequeno">
                  Concluídos: <strong>{bolhaSelecionada.concluidos}</strong> · Publicados (30d):{' '}
                  <strong>{bolhaSelecionada.publicados}</strong> · Aceitos (30d):{' '}
                  <strong>{bolhaSelecionada.aceitos}</strong> · Taxa de aceite:{' '}
                  <strong>{bolhaSelecionada.pctAceite}%</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn btn--secundario btn--pequeno"
                onClick={onLimparFoco}
              >
                Limpar foco
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
