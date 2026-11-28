import { useState } from "react";
import fondo from "../assets/login-fondo.webp";
import fondoChico from "../assets/login-fondo-800.webp";
import Icon from "../components/Icon";
import { useBanco } from "../context/BancoContext";


export default function Login() {
  const { login } = useBanco();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPass, setVerPass] = useState(false);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [sacudir, setSacudir] = useState(0);

  const fallar = (msg) => {
    setError(msg);
    setSacudir((n) => n + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cargando) return;
    if (!email.trim() || !password) return fallar("Completá todos los campos");

    setError("");
    setCargando(true);
    const r = await login(email, password);
    if (!r.ok) {
      setCargando(false);
      fallar(r.error);
    }
  };


  return (
    <div className="lg-page">
      <aside className="lg-lado" style={{ "--lg-fondo": `url(${fondo})`, "--lg-fondo-chico": `url(${fondoChico})` }}>
        <div className="lg-marca">
          <span className="lg-logo"><Icon name="bank" size={22} /></span>
          MiBanco
        </div>
        <h2 className="lg-frase">Juntos, cuidamos lo tuyo.</h2>
      </aside>

      <main className="lg-form-wrap">
        <form key={sacudir} className={`lg-form ${sacudir ? "sacudir" : ""}`} onSubmit={handleSubmit} noValidate>
          <h1>Ingresá a tu cuenta</h1>
          <p className="lg-sub">Usá tu correo y contraseña para continuar.</p>

          <label className="lg-label">Correo</label>
          <div className="lg-campo">
            <Icon name="mail" size={18} />
            <input
              type="email"
              placeholder="nombre@correo.com"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <label className="lg-label">Contraseña</label>
          <div className="lg-campo">
            <Icon name="lock" size={18} />
            <input
              type={verPass ? "text" : "password"}
              placeholder="••••••"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="lg-ojo"
              onClick={() => setVerPass(!verPass)}
              title={verPass ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              <Icon name={verPass ? "eyeOff" : "eye"} size={18} />
            </button>
          </div>

          {error && <p className="lg-error">{error}</p>}

          <button className="lg-entrar" type="submit" disabled={cargando}>
            {cargando ? <span className="lg-spinner" /> : "Entrar"}
          </button>

        </form>
      </main>
    </div>
  );
}
