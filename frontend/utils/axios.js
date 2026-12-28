/* eslint-disable no-param-reassign */
// All API requests go to the local TrendSwell backend on this computer.
//
// Each time the app starts, the backend creates a random "launch token".
// In normal use the token lives in a cookie that this page's scripts cannot
// read; the browser sends it along by itself. Other websites and other
// programs cannot get the token, so they cannot use the local API.
//
// Only while developing the frontend (`next dev` on another port, where the
// cookie cannot be shared) is the token fetched and sent in a header.
import Axios from "axios";

const apiOrigin = process.env.NEXT_PUBLIC_API_ORIGIN || "";
const isFrontendDev = apiOrigin !== "";

export const baseurl = `${apiOrigin}/api`;

let tokenPromise = null;

const fetchToken = () =>
  Axios.get(`${baseurl}/session`, {
    headers: { "x-trendswell-client": "1" },
  }).then((response) => response.data.token);

const getToken = () => {
  if (!tokenPromise) {
    tokenPromise = fetchToken().catch((error) => {
      tokenPromise = null;
      throw error;
    });
  }
  return tokenPromise;
};

export const axios = Axios.create({
  baseURL: baseurl,
  // a foreign website is not allowed to send this header, so the backend
  // uses it to tell the app's own requests apart
  headers: { "x-trendswell-client": "1" },
});

axios.interceptors.request.use(async (config) => {
  if (isFrontendDev) {
    config.headers["x-trendswell-token"] = await getToken();
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config;
    if (error?.response?.status === 401 && original && !original.retried) {
      if (isFrontendDev) {
        // The backend was restarted and has a new token: fetch it and retry.
        original.retried = true;
        tokenPromise = null;
        return axios(original);
      }
      // TrendSwell was restarted, so this page's pass is no longer valid.
      // Reloading shows the instructions for getting back in.
      if (typeof window !== "undefined") window.location.reload();
    }
    throw error;
  }
);
