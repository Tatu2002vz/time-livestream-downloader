import { Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "./pages/Login";
import KeysPage from "./pages/Keys";
import ActivationsPage from "./pages/Activations";
import Layout from "./components/Layout";
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/keys" element={<KeysPage />} />
        <Route path="/activations" element={<ActivationsPage />} />
        <Route path="/" element={<Navigate to="/keys" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
