import { Router } from "express";
import { z } from "zod";
import License from "../models/License";
import Activation from "../models/Activation";
import DeviceTrial from "../models/DeviceTrial";
import { signLicenseToken, verifyLicenseToken } from "../utils/jwt";

const router = Router();

const ActivateInput = z.object({
  key: z.string().min(3), // 'free1days' or monthly key
  deviceId: z.string().min(16), // hashed from client
  appVersion: z.string().optional(),
});

router.post("/activate", async (req, res) => {
  const { key, deviceId, appVersion } = ActivateInput.parse(req.body);

  // Trial path
  if (key.toLowerCase() === "free1days") {
    const existing = await DeviceTrial.findOne({ deviceId });
    if (existing) {
      const now = new Date();
      const valid = now <= existing.endAt;
      console.log('now: ', now);
      console.log('existing.endAt: ', existing.endAt);
      console.log(valid)
      if (!valid)
        return res.status(403).json({ ok: false, reason: "TRIAL_EXPIRED" });
      const seconds = Math.floor(
        (existing.endAt.getTime() - now.getTime()) / 1000
      );
      const token = signLicenseToken(
        { kind: "trial", deviceId },
        Math.max(seconds, 60)
      );
      return res.json({
        ok: true,
        type: "trial",
        expiresAt: existing.endAt,
        token,
      });
    }
    const startAt = new Date();
    const endAt = new Date(startAt.getTime() + 24 * 3600 * 1000);
    await DeviceTrial.create({ deviceId, startAt, endAt });
    const token = signLicenseToken({ kind: "trial", deviceId }, 24 * 3600);
    return res.json({ ok: true, type: "trial", expiresAt: endAt, token });
  }

  // Paid license path
  const lic = await License.findOne({ key: key.toUpperCase() });
  if (!lic)
    return res.status(404).json({ ok: false, reason: "LICENSE_NOT_FOUND" });
  if (lic.status !== "active")
    return res.status(403).json({ ok: false, reason: "LICENSE_REVOKED" });
  if (lic.type !== "monthly")
    return res.status(400).json({ ok: false, reason: "INVALID_TYPE" });

  // Start window on first activation
  if (!lic.startAt || !lic.endAt) {
    const startAt = new Date();
    const endAt = new Date(
      startAt.getTime() + lic.durationDays * 24 * 3600 * 1000
    );
    lic.startAt = startAt;
    lic.endAt = endAt;
    await lic.save();
  }

  // Activations count
  const count = await Activation.countDocuments({ licenseId: lic._id });
  if (count >= lic.maxActivations) {
    // Allow re-activation on the same device
    const sameDevice = await Activation.findOne({
      licenseId: lic._id,
      deviceId,
    });
    if (!sameDevice)
      return res.status(403).json({ ok: false, reason: "MAX_ACTIVATIONS" });
  }

  // Record activation (idempotent per device)
  await Activation.updateOne(
    { licenseId: lic._id, deviceId },
    { $setOnInsert: { licenseId: lic._id, deviceId, appVersion } },
    { upsert: true }
  );
  const now = new Date();
  if (now > lic.endAt!)
    return res.status(403).json({ ok: false, reason: "LICENSE_EXPIRED" });
  const seconds = Math.floor((lic.endAt!.getTime() - now.getTime()) / 1000);
  const token = signLicenseToken(
    { kind: "monthly", licenseId: String(lic._id), deviceId },
    Math.max(seconds, 60)
  );

  return res.json({ ok: true, type: "monthly", expiresAt: lic.endAt, token });
});

router.get("/license/validate", async (req, res) => {
  const token = String(req.query.token || "");
  if (!token) return res.status(400).json({ ok: false, reason: "NO_TOKEN" });
  try {
    const payload = verifyLicenseToken<any>(token);
    if (payload.kind === "trial") {
      const trial = await DeviceTrial.findOne({ deviceId: payload.deviceId });
      if (!trial)
        return res.status(404).json({ ok: false, reason: "TRIAL_NOT_FOUND" });
      const valid = new Date() <= trial.endAt;
      return res.json({ ok: valid, type: "trial", expiresAt: trial.endAt });
    }
    if (payload.kind === "monthly") {
      const lic = await License.findById(payload.licenseId);
      if (!lic)
        return res.status(404).json({ ok: false, reason: "LICENSE_NOT_FOUND" });
      const valid = lic.status === "active" && new Date() <= lic.endAt!;
      return res.json({ ok: valid, type: "monthly", expiresAt: lic.endAt });
    }
    return res.status(400).json({ ok: false, reason: "BAD_KIND" });
  } catch (e) {
    return res.status(401).json({ ok: false, reason: "BAD_TOKEN" });
  }
});
const DESKTOP_VERSION = process.env.DESKTOP_CURRENT_VERSION || "1.0.0";
router.get("/app/version", (_req, res) => {
  res.json({ ok: true, desktopCurrentVersion: DESKTOP_VERSION });
});

export default router;
