from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.extensions import db
from app.models import Incident, CATEGORIES

incidents_bp = Blueprint("incidents", __name__)


@incidents_bp.route("/", methods=["GET"])
@jwt_required()
def get_incidents():
    incidents = Incident.query.order_by(Incident.created_at.desc()).all()
    return jsonify([i.to_dict() for i in incidents]), 200


@incidents_bp.route("/", methods=["POST"])
@jwt_required()
def create_incident():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"msg": "Cuerpo de la petición inválido"}), 400

    description = data.get("description", "").strip()
    category = data.get("category", "otro").strip()
    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not description:
        return jsonify({"msg": "La descripción es requerida"}), 400
    if latitude is None or longitude is None:
        return jsonify({"msg": "Las coordenadas son requeridas"}), 400
    if category not in CATEGORIES:
        category = "otro"

    user_id = int(get_jwt_identity())
    incident = Incident(
        description=description,
        category=category,
        latitude=latitude,
        longitude=longitude,
        user_id=user_id,
    )
    db.session.add(incident)
    db.session.commit()
    return jsonify(incident.to_dict()), 201


@incidents_bp.route("/<int:incident_id>", methods=["DELETE"])
@jwt_required()
def delete_incident(incident_id):
    user_id = int(get_jwt_identity())
    incident = Incident.query.get_or_404(incident_id)

    if incident.user_id != user_id:
        return jsonify({"msg": "No autorizado"}), 403

    db.session.delete(incident)
    db.session.commit()
    return jsonify({"msg": "Incidente eliminado"}), 200


@incidents_bp.route("/categories", methods=["GET"])
def get_categories():
    return jsonify(CATEGORIES), 200