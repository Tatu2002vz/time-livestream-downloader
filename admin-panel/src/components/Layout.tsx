import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { clearAdminToken } from "../lib/api";

export default function Layout() {
  const nav = useNavigate();

  const logout = () => {
    clearAdminToken();
    nav("/login");
  };

  return (
    <div className="min-h-screen grid grid-rows-[auto,1fr]">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="font-semibold">
            License Admin
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <NavLink
              to="/keys"
              className={({ isActive }) =>
                isActive ? "text-brand-500" : "text-slate-300 hover:text-white"
              }
            >
              Keys
            </NavLink>
            <NavLink
              to="/activations"
              className={({ isActive }) =>
                isActive ? "text-brand-500" : "text-slate-300 hover:text-white"
              }
            >
              Activations
            </NavLink>
            <button
              onClick={logout}
              className="text-slate-400 hover:text-white"
            >
              Logout
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto w-full p-4">
        <Outlet />
      </main>
    </div>
  );
}
