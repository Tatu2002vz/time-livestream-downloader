import { Router } from "express";
import { z } from "zod";
import { ENV } from "../env";
import License from "../models/License";
import Activation from "../models/Activation";
import { generateKey } from "../utils/keygen";

const router = Router();

router.use((req, res, next) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (token !== ENV.ADMIN_TOKEN) return res.status(401).json({ ok: false });
  next();
});

const CreateKeysInput = z.object({
  count: z.number().min(1).max(1000),
  durationDays: z.number().default(30),
  maxActivations: z.number().default(1),
});
router.post("/keys", async (req, res) => {
  const { count, durationDays, maxActivations } = CreateKeysInput.parse(
    req.body
  );
  const docs = [] as any[];
  for (let i = 0; i < count; i++) {
    docs.push({
      key: generateKey(),
      type: "monthly",
      durationDays,
      maxActivations,
    });
  }
  const items = await License.insertMany(docs);
  res.json({ ok: true, items });
});

router.get("/keys", async (_req, res) => {
  const items = await License.find().sort({ createdAt: -1 }).limit(500);
  res.json({ ok: true, items });
});

router.post("/keys/revoke", async (req, res) => {
  const key = String(req.body.key || "").toUpperCase();
  const lic = await License.findOneAndUpdate(
    { key },
    { status: "revoked" },
    { new: true }
  );
  res.json({ ok: !!lic, item: lic });
});

router.get("/activations", async (_req, res) => {
  const items = await Activation.find().sort({ createdAt: -1 }).limit(500);
  res.json({ ok: true, items });
});

export default router;
