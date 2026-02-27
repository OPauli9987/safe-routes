from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from app.services.user_service import create_user, get_user_by_username

auth_bp = Blueprint("auth", __name__)


def _validate_fields(*fields):
    """Retorna True si algún campo está vacío o ausente."""
    return any(not f or not str(f).strip() for f in fields)


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"msg": "Cuerpo de la petición inválido"}), 400

    username = data.get("username", "").strip()
    password = data.get("password", "").strip()

    if _validate_fields(username, password):
        return jsonify({"msg": "Usuario y contraseña son requeridos"}), 400

    if len(password) < 6:
        return jsonify({"msg": "La contraseña debe tener al menos 6 caracteres"}), 400

    if get_user_by_username(username):
        return jsonify({"msg": "El usuario ya existe"}), 409

    user = create_user(username, password)
    return jsonify({"msg": "Usuario creado", "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"msg": "Cuerpo de la petición inválido"}), 400

    username = data.get("username", "").strip()
    password = data.get("password", "").strip()

    if _validate_fields(username, password):
        return jsonify({"msg": "Usuario y contraseña son requeridos"}), 400

    user = get_user_by_username(username)
    if not user or not user.check_password(password):
        return jsonify({"msg": "Credenciales inválidas"}), 401

    access_token = create_access_token(identity=str(user.id))
    return jsonify({"access_token": access_token, "user": user.to_dict()}), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    from app.models import User
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"msg": "Usuario no encontrado"}), 404
    return jsonify(user.to_dict()), 200
