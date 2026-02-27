import {
  MapContainer, TileLayer, Marker, Popup,
  useMapEvents, useMap, Polyline
} from "react-leaflet";
import { useEffect, useState, useCallback } from "react";
import L from "leaflet";
import api from "../services/api";
import Navbar from "../components/Navbar";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CATEGORY_CONFIG = {
  robo:        { label: "🔴 Robo",        color: "red" },
  accidente:   { label: "🟠 Accidente",   color: "orange" },
  bache:       { label: "🟡 Bache",       color: "gold" },
  iluminacion: { label: "🔵 Iluminación", color: "blue" },
  otro:        { label: "⚪ Otro",        color: "grey" },
};

const DANGER_COLORS = {
  segura:     "#38a169",
  precaucion: "#d69e2e",
  peligrosa:  "#e53e3e",
};

const DANGER_LABELS = {
  segura:     "✅ Ruta segura",
  precaucion: "⚠️ Precaución",
  peligrosa:  "🚨 Ruta peligrosa",
};

const userLocationIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png",
  iconRetinaUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

function getCategoryIcon(color) {
  return new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${color}.png`,
    iconRetinaUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
  });
}

function MapController({ onMapClick, flyTo }) {
  const map = useMap();
  useMapEvents({ click: (e) => onMapClick(e.latlng) });
  useEffect(() => {
    if (flyTo) map.flyTo(flyTo.center, flyTo.zoom || 15, { duration: 1.5 });
  }, [flyTo, map]);
  return null;
}

function StatsPanel({ incidents, onClose }) {
  const total = incidents.length;
  const byCategory = Object.keys(CATEGORY_CONFIG).map((cat) => ({
    cat,
    count: incidents.filter((i) => i.category === cat).length,
  }));
  const recent = incidents.filter((i) => {
    const diff = Date.now() - new Date(i.created_at).getTime();
    return diff < 7 * 24 * 60 * 60 * 1000;
  }).length;

  return (
    <div className="stats-panel">
      <div className="stats-header">
        <h3>📊 Estadísticas</h3>
        <button className="stats-close" onClick={onClose}>✕</button>
      </div>
      <div className="stats-total">
        <span className="stats-number">{total}</span>
        <span className="stats-label">incidentes totales</span>
      </div>
      <div className="stats-total">
        <span className="stats-number">{recent}</span>
        <span className="stats-label">últimos 7 días</span>
      </div>
      <div className="stats-categories">
        {byCategory.map(({ cat, count }) => (
          <div key={cat} className="stats-cat-row">
            <span>{CATEGORY_CONFIG[cat].label}</span>
            <div className="stats-bar-wrap">
              <div
                className="stats-bar"
                style={{ width: total ? `${(count / total) * 100}%` : "0%" }}
              />
            </div>
            <span className="stats-cat-count">{count}</span>
          </div>
        ))}
      </div>
      <div className="stats-list">
        <h4>Recientes</h4>
        {incidents.slice(0, 5).map((i) => (
          <div key={i.id} className="stats-list-item">
            <span>{CATEGORY_CONFIG[i.category]?.label || "⚪ Otro"}</span>
            <span className="stats-list-desc">{i.description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IncidentModal({ onSubmit, onClose }) {
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("otro");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!description.trim()) return;
    onSubmit(description.trim(), category);
  };

  return (
    <div className="modal-overlay">
      <form className="modal-card" onSubmit={handleSubmit}>
        <h3>Nuevo incidente</h3>
        <select
          className="input-field"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {Object.entries(CATEGORY_CONFIG).map(([val, { label }]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
        <textarea
          className="input-field"
          placeholder="Describe el incidente..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          autoFocus
        />
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" style={{ width: "auto" }}>Reportar</button>
        </div>
      </form>
    </div>
  );
}

function Dashboard() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userLocation, setUserLocation] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [flyTo, setFlyTo] = useState(null);
  const [showStats, setShowStats] = useState(false);
  const [pendingClick, setPendingClick] = useState(null);
  const [filterCategory, setFilterCategory] = useState("all");
  const [routeMode, setRouteMode] = useState(false);
  const [routePoints, setRoutePoints] = useState([]);
  const [routeResult, setRouteResult] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const loadIncidents = useCallback(async () => {
    try {
      const response = await api.get("/incidents/");
      setIncidents(response.data);
    } catch {
      setError("Error al cargar los incidentes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadIncidents(); }, [loadIncidents]);

  const handleGoToMyLocation = () => {
    if (!navigator.geolocation) return alert("Tu navegador no soporta geolocalización");
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const center = [pos.coords.latitude, pos.coords.longitude];
        setUserLocation(center);
        setFlyTo({ center, zoom: 16 });
        setGpsLoading(false);
      },
      () => { alert("No se pudo obtener tu ubicación."); setGpsLoading(false); }
    );
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSearchError("");
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`,
        { headers: { "Accept-Language": "es" } }
      );
      const data = await res.json();
      if (!data?.length) { setSearchError("No se encontró esa dirección"); return; }
      setFlyTo({ center: [parseFloat(data[0].lat), parseFloat(data[0].lon)], zoom: 15 });
    } catch { setSearchError("Error al buscar"); }
    finally { setSearchLoading(false); }
  };

  const calculateRoute = async (origin, destination) => {
    setRouteLoading(true);
    setRouteResult(null);
    try {
      const res = await api.post("/routing/route", { origin, destination });
      setRouteResult(res.data);
    } catch (err) {
      alert(err.response?.data?.msg || "Error al calcular la ruta");
    } finally {
      setRouteLoading(false);
    }
  };

  const handleMapClick = (latlng) => {
    if (routeMode) {
      setRoutePoints((prev) => {
        const next = [...prev, [latlng.lat, latlng.lng]];
        if (next.length === 2) {
          calculateRoute(next[0], next[1]);
        }
        return next;
      });
      return;
    }
    setPendingClick(latlng);
  };

  const clearRoute = () => {
    setRoutePoints([]);
    setRouteResult(null);
    setRouteMode(false);
  };

  const handleModalSubmit = async (description, category) => {
    try {
      const response = await api.post("/incidents/", {
        description,
        category,
        latitude: pendingClick.lat,
        longitude: pendingClick.lng,
      });
      setIncidents((prev) => [response.data, ...prev]);
    } catch (err) {
      alert(err.response?.data?.msg || "Error al crear el incidente");
    } finally {
      setPendingClick(null);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar este incidente?")) return;
    try {
      await api.delete(`/incidents/${id}`);
      setIncidents((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      alert(err.response?.data?.msg || "No puedes eliminar este incidente");
    }
  };

  const filtered = filterCategory === "all"
    ? incidents
    : incidents.filter((i) => i.category === filterCategory);

  return (
    <div className="dashboard-wrapper">
      <Navbar />
      {error && <div className="error-banner">{error}</div>}

      <div className="map-toolbar">
        <form className="search-form" onSubmit={handleSearch}>
          <input
            className="search-input"
            type="text"
            placeholder="Buscar dirección..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setSearchError(""); }}
            disabled={searchLoading}
          />
          <button className="btn-search" type="submit" disabled={searchLoading}>
            {searchLoading ? "⏳" : "🔍"}
          </button>
        </form>

        <button className="btn-gps" onClick={handleGoToMyLocation} disabled={gpsLoading}>
          {gpsLoading ? "⏳" : "📍 Mi ubicación"}
        </button>

        <select
          className="filter-select"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="all">Todas las categorías</option>
          {Object.entries(CATEGORY_CONFIG).map(([val, { label }]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>

        <button className="btn-stats" onClick={() => setShowStats((s) => !s)}>
          📊 Estadísticas
        </button>

        <button
          className={`btn-route ${routeMode ? "active" : ""}`}
          onClick={() => {
            if (routeMode) { clearRoute(); }
            else { setRouteMode(true); setRoutePoints([]); setRouteResult(null); }
          }}
        >
          {routeMode ? "✕ Cancelar ruta" : "🛣️ Ruta segura"}
        </button>

        {routeMode && (
          <span className="route-hint">
            {routePoints.length === 0 && "Haz click en el origen"}
            {routePoints.length === 1 && "Ahora haz click en el destino"}
            {routePoints.length === 2 && routeLoading && "⏳ Calculando..."}
          </span>
        )}

        {searchError && <span className="search-error">{searchError}</span>}
      </div>

      {loading ? (
        <div className="loading">Cargando mapa...</div>
      ) : (
        <div style={{ position: "relative", flex: 1 }}>
          <MapContainer
            center={[19.4326, -99.1332]}
            zoom={12}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapController onMapClick={handleMapClick} flyTo={flyTo} />

            {userLocation && (
              <Marker position={userLocation} icon={userLocationIcon}>
                <Popup>📍 Tu ubicación actual</Popup>
              </Marker>
            )}

            {routeResult && (
              <Polyline
                positions={routeResult.coordinates.map(([lon, lat]) => [lat, lon])}
                pathOptions={{
                  color: DANGER_COLORS[routeResult.danger_level],
                  weight: 5,
                  opacity: 0.85,
                }}
              />
            )}

            {routePoints.map((point, i) => (
              <Marker key={`rp-${i}`} position={point}>
                <Popup>{i === 0 ? "📍 Origen" : "🏁 Destino"}</Popup>
              </Marker>
            ))}

            {filtered.map((incident) => (
              <Marker
                key={incident.id}
                position={[incident.latitude, incident.longitude]}
                icon={getCategoryIcon(CATEGORY_CONFIG[incident.category]?.color || "grey")}
              >
                <Popup>
                  <strong>{CATEGORY_CONFIG[incident.category]?.label || "Otro"}</strong><br />
                  {incident.description}<br />
                  <small>{new Date(incident.created_at).toLocaleString("es-MX")}</small><br />
                  <button className="btn-delete-popup" onClick={() => handleDelete(incident.id)}>
                    Eliminar
                  </button>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {showStats && (
            <StatsPanel incidents={incidents} onClose={() => setShowStats(false)} />
          )}

          {routeResult && (
            <div className={`route-result-panel danger-${routeResult.danger_level}`}>
              <strong>{DANGER_LABELS[routeResult.danger_level]}</strong>
              <span>📏 {routeResult.distance_km} km</span>
              <span>⚠️ {routeResult.danger_score} incidentes cercanos</span>
              <button className="btn-secondary" style={{ marginTop: "0.5rem" }} onClick={clearRoute}>
                Limpiar ruta
              </button>
            </div>
          )}
        </div>
      )}

      {pendingClick && (
        <IncidentModal
          onSubmit={handleModalSubmit}
          onClose={() => setPendingClick(null)}
        />
      )}
    </div>
  );
}

export default Dashboard;