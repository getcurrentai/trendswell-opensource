import { axios } from "../utils/axios";

// Every call answers with the full, up-to-date list of webhooks.
export const getWebhooks = async () =>
  axios.get("/webhooks").then((response) => response.data);

export const addWebhook = async ({ name, url, enabled }) =>
  axios.post("/webhooks", { name, url, enabled }).then((response) => response.data);

export const updateWebhook = async ({ id, ...changes }) =>
  axios.patch(`/webhooks/${id}`, changes).then((response) => response.data);

export const removeWebhook = async (id) =>
  axios.delete(`/webhooks/${id}`).then((response) => response.data);

export const sendTestWebhook = async (id) =>
  axios.post(`/webhooks/${id}/test`).then((response) => response.data);
