from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import Incident
from datetime import datetime, timezone
import math
import urllib.request
import json

routing_bp = Blueprint("routing", __name__)

def haversine(lat1, lon1, lat2, lon2):
    """Distancia en metros entre dos coordenadas."""
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def min_distance_to_segment(px, py, ax, ay, bx, by):
    """Distancia mínima en metros desde el punto P al segmento AB."""
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return haversine(px, py, ax, ay)
    t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    cx = ax + t * dx
    cy = ay + t * dy
    return haversine(px, py, cx, cy)

def recency_weight(created_at):
    """Multiplicador según antigüedad del incidente."""
    now = datetime.now(timezone.utc)
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    days_old = (now - created_at).days
    if days_old <= 7:
        return 1.5
    elif days_old <= 30:
        return 1.2
    elif days_old <= 90:
        return 1.0
    else:
        return 0.6

def score_route(route_coords, incidents, radius_meters=200):
    """
    Calcula el puntaje de peligro de una ruta.
    - Distancia mínima real al segmento (no muestreo).
    - Pondera por categoría, recencia y proximidad.
    - Cada incidente se cuenta máximo una vez.
    """
    danger_score = 0.0

    for inc in incidents:
        min_dist = float("inf")
        for i in range(len(route_coords) - 1):
            lon_a, lat_a = route_coords[i]
            lon_b, lat_b = route_coords[i + 1]
            dist = min_distance_to_segment(
                inc.latitude, inc.longitude,
                lat_a, lon_a,
                lat_b, lon_b
            )
            if dist < min_dist:
                min_dist = dist

        if min_dist <= radius_meters:
            category_weight = 3.0 if inc.category == "robo" else \
                              2.5 if inc.category == "accidente" else \
                              1.5 if inc.category == "iluminacion" else 1.0
            rec_weight = recency_weight(inc.created_at)
            proximity_factor = 1 + (1 - min_dist / radius_meters)
            danger_score += category_weight * rec_weight * proximity_factor

    return round(danger_score, 2)

def get_danger_level(score):
    if score < 2:
        return "segura"
    elif score <= 8:
        return "precaucion"
    else:
        return "peligrosa"


@routing_bp.route("/route", methods=["POST"])
@jwt_required()
def calculate_route():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"msg": "Datos inválidos"}), 400

    origin = data.get("origin")
    destination = data.get("destination")

    if not origin or not destination:
        return jsonify({"msg": "Se requiere origen y destino"}), 400

    url = (
        f"http://router.project-osrm.org/route/v1/foot/"
        f"{origin[1]},{origin[0]};{destination[1]},{destination[0]}"
        f"?overview=full&geometries=geojson&steps=false&annotations=false"
    )

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "SafeRoutes/1.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            osrm_data = json.loads(resp.read().decode())
    except Exception as e:
        return jsonify({"msg": f"Error al calcular la ruta: {str(e)}"}), 503

    if osrm_data.get("code") != "Ok" or not osrm_data.get("routes"):
        return jsonify({"msg": "No se encontró ruta entre esos puntos"}), 404

    route = osrm_data["routes"][0]
    coords = route["geometry"]["coordinates"]
    distance_km = round(route["distance"] / 1000, 2)

    incidents = Incident.query.all()
    danger_score = score_route(coords, incidents)
    danger_level = get_danger_level(danger_score)

    return jsonify({
        "coordinates": coords,
        "distance_km": distance_km,
        "danger_score": danger_score,
        "danger_level": danger_level,
    }), 200