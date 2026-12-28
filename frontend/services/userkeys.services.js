// The user's own API keys.
//
// Keys are sent to the local backend as typed. The backend encrypts them
// before saving and never sends them back: this page only learns which keys
// are saved, plus a hint (the last four characters).
import { axios } from "../utils/axios";

export const userKeysService = {
  getUserKeys: async () => {
    const response = await axios.get(`/user-keys`);
    return response.data.userKeys;
  },

  // Empty fields are left out, which tells the backend to keep the saved value.
  saveUserKeys: async (values) => {
    const body = { aiProvider: values.aiProvider };
    [
      "openai",
      "openrouter",
      "dataSeoUsername",
      "dataSeoPassword",
      "rapidApiKey",
    ].forEach((field) => {
      const value = (values[field] || "").trim();
      if (value) body[field] = value;
    });
    if (values.aiProvider === "openai") {
      body.openaiOrg = (values.openaiOrg || "").trim();
    }
    const response = await axios.post(`/user-keys`, body);
    return response.data;
  },

  removeAllKeys: async () => {
    const response = await axios.delete(`/user-keys`);
    return response.data;
  },
};

export default userKeysService;
