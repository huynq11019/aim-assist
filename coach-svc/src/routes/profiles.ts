import { Router } from "express";
import { profileSchema } from "../types.js";
import { findProfile, listProfiles, removeProfile, upsertProfile } from "../repositories/profileRepository.js";

export const profilesRouter = Router();

profilesRouter.get("/", (_req, res) => {
  res.json({ profiles: listProfiles() });
});

profilesRouter.post("/", (req, res) => {
  const parseResult = profileSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: parseResult.error.flatten() });
    return;
  }

  const profile = parseResult.data;
  upsertProfile(profile);
  res.status(201).json(profile);
});

profilesRouter.get("/:id", (req, res) => {
  const profile = findProfile(req.params.id);
  if (!profile) {
    res.status(404).json({ error: "profile not found" });
    return;
  }

  res.json(profile);
});

profilesRouter.put("/:id", (req, res) => {
  const parseResult = profileSchema.safeParse({ ...req.body, id: req.params.id });
  if (!parseResult.success) {
    res.status(400).json({ error: parseResult.error.flatten() });
    return;
  }

  const profile = parseResult.data;
  upsertProfile(profile);
  res.json(profile);
});

profilesRouter.delete("/:id", (req, res) => {
  if (!removeProfile(req.params.id)) {
    res.status(404).json({ error: "profile not found" });
    return;
  }

  res.status(204).send();
});
