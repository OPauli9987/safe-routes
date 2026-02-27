import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password.trim()) {
      setError("Por favor ingresa usuario y contraseña");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post("/auth/login", { username, password });
      localStorage.setItem("token", response.data.access_token);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.msg || "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <form className="login-card" onSubmit={handleLogin}>
        <h1 className="login-title">🗺️ Safe Routes</h1>
        <p className="login-subtitle">Reporta incidentes en tu ciudad</p>

        <input className="input-field" type="text" placeholder="Usuario"
          value={username} onChange={(e) => setUsername(e.target.value)}
          disabled={loading} autoComplete="username" />
        <input className="input-field" type="password" placeholder="Contraseña"
          value={password} onChange={(e) => setPassword(e.target.value)}
          disabled={loading} autoComplete="current-password" />

        {error && <p className="error-msg">{error}</p>}

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? "Ingresando..." : "Iniciar sesión"}
        </button>

        <p className="login-link">
          ¿No tienes cuenta? <Link to="/register">Regístrate</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;