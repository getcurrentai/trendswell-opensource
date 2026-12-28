/* eslint-disable implicit-arrow-linebreak */
/* eslint-disable import/prefer-default-export */
import { axios } from "../utils/axios";

export const getLanguages = async ({ locationId }) =>
  axios
    .get("/locations/languages", {
      params: {
        locationId,
      },
    })
    .then((response) => response.data);
