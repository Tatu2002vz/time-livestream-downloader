import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../lib/api";

interface License {
  _id: string;
  key: string;
  type: "trial" | "monthly";
  durationDays: number;
  maxActivations: number;
  status: "active" | "revoked";
  startAt?: string;
  endAt?: string;
  createdAt: string;
  updatedAt: string;
}

export default function KeysPage() {
  const [count, setCount] = useState(10);
  const [durationDays, setDurationDays] = useState(30);
  const [maxActivations, setMaxActivations] = useState(1);
  const [items, setItems] = useState<License[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((it) => it.key.toLowerCase().includes(s));
  }, [q, items]);

  async function fetchKeys() {
    setLoading(true);
    try {
      const res = await apiGet<{ ok: boolean; items: License[] }>(
        "/api/admin/keys"
      );
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchKeys();
  }, []);

  async function generateKeys() {
    setLoading(true);
    try {
      const res = await apiPost<{ ok: boolean; items: License[] }>(
        "/api/admin/keys",
        { count, durationDays, maxActivations }
      );
      // prepend new keys for visibility
      setItems((prev) => [...(res.items || []), ...prev]);
    } finally {
      setLoading(false);
    }
  }

  async function revoke(key: string) {
    if (!confirm(`Revoke key ${key}?`)) return;
    setLoading(true);
    try {
      await apiPost("/api/admin/keys/revoke", { key });
      await fetchKeys();
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="card">
        <h2 className="text-lg font-semibold mb-3">Generate Keys</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="label">Count</label>
            <input
              type="number"
              className="input"
              value={count}
              min={1}
              max={1000}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label">Duration (days)</label>
            <input
              type="number"
              className="input"
              value={durationDays}
              min={1}
              max={3650}
              onChange={(e) => setDurationDays(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label">Max Activations</label>
            <input
              type="number"
              className="input"
              value={maxActivations}
              min={1}
              max={10}
              onChange={(e) => setMaxActivations(Number(e.target.value))}
            />
          </div>
          <div className="flex items-end">
            <button
              className="btn w-full"
              onClick={generateKeys}
              disabled={loading}
            >
              Generate
            </button>
          </div>
        </div>
        <div className="card">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <h2 className="text-lg font-semibold">Keys</h2>
            <input
              className="input md:w-64"
              placeholder="Search key..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-2">Key</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Duration</th>
                  <th className="py-2">Max Dev</th>
                  <th className="py-2">Start</th>
                  <th className="py-2">End</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((it) => (
                  <tr key={it._id} className="border-t border-slate-700">
                    <td className="py-2 font-mono">{it.key}</td>
                    <td className="py-2">{it.status}</td>
                    <td className="py-2">{it.durationDays}d</td>
                    <td className="py-2">{it.maxActivations}</td>
                    <td className="py-2">
                      {it.startAt ? new Date(it.startAt).toLocaleString() : "—"}
                    </td>
                    <td className="py-2">
                      {it.endAt ? new Date(it.endAt).toLocaleString() : "—"}
                    </td>
                    <td className="py-2">
                      <button
                        className="text-red-400 hover:text-red-300"
                        onClick={() => revoke(it.key)}
                        disabled={loading || it.status === "revoked"}
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td className="py-6 text-center text-slate-400" colSpan={7}>
                      No items
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
