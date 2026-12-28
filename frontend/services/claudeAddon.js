import { axios } from "../utils/axios";

export const getAddonStatus = async () =>
  axios.get("/claude-addon").then((response) => response.data);

// Answers include `key` only when a new key was just made.
export const enableAddon = async () =>
  axios.post("/claude-addon/enable").then((response) => response.data);

export const disableAddon = async () =>
  axios.post("/claude-addon/disable").then((response) => response.data);

export const makeNewAddonKey = async () =>
  axios.post("/claude-addon/new-key").then((response) => response.data);
