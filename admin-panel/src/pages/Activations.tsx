import { useEffect, useState } from "react";
import { apiGet } from "../lib/api";

interface Activation {
  _id: string;
  licenseId: string;
  deviceId: string;
  appVersion?: string;
  createdAt: string;
}

export default function ActivationsPage() {
  const [items, setItems] = useState<Activation[]>([]);
  const [loading, setLoading] = useState(false);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await apiGet<{ ok: boolean; items: Activation[] }>(
        "/api/admin/activations"
      );
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Activations</h2>
        <button className="btn" onClick={fetchData} disabled={loading}>
          Refresh
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-400">
            <tr>
              <th className="py-2">When</th>
              <th className="py-2">LicenseId</th>
              <th className="py-2">Device</th>
              <th className="py-2">App</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it._id} className="border-t border-slate-700">
                <td className="py-2">
                  {new Date(it.createdAt).toLocaleString()}
                </td>
                <td className="py-2 font-mono">{it.licenseId}</td>
                <td className="py-2 font-mono break-all">{it.deviceId}</td>
                <td className="py-2">{it.appVersion || "—"}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td className="py-6 text-center text-slate-400" colSpan={4}>
                  No items
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
