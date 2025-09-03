import { Navigate, useLocation } from "react-router-dom";

export default function RequireAuth({ children }: { children: any }) {
  const token = localStorage.getItem("ADMIN_TOKEN");
  const loc = useLocation();
  if (!token) return <Navigate to="/login" state={{ from: loc }} replace />;
  return children;
}
