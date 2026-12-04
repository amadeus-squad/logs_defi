import { notifyLog } from "./_notify.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  try {
    await notifyLog(req.body || {});
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("log api failed", err);
    res.status(500).json({ ok: false });
  }
}
