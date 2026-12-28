/* eslint-disable implicit-arrow-linebreak */
/* eslint-disable import/prefer-default-export */
import { axios } from "../utils/axios";

export const getLocations = async ({ searchText }) =>
  axios
    .get("/locations", {
      params: {
        searchText,
      },
    })
    .then((response) => response.data);
