import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { setAdminToken } from "../lib/api";

export default function LoginPage() {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();
  const loc = useLocation() as any;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return setError("Please provide admin token");
    // We don't ping server here; pages will 401 if wrong.
    setAdminToken(token.trim());
    nav(loc?.state?.from?.pathname || "/");
  };

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Admin Login</h1>
          <p className="text-sm text-slate-400">
            Paste your ADMIN_TOKEN from the server .env
          </p>
        </div>
        <div>
          <label className="label">Admin Token</label>
          <input
            className="input"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="kaisar-admin-secret"
          />
        </div>
        {error && <div className="text-red-400 text-sm">{error}</div>}
        <button className="btn w-full" type="submit">
          Sign in
        </button>
      </form>
    </div>
  );
}
