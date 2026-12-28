/* eslint-disable no-return-await */
import { axios } from "../utils/axios";

export const gettingHistoryKeywords = async ({ searchText, skip, take }) =>
  // eslint-disable-next-line implicit-arrow-linebreak
  await axios
    .get("/history", {
      params: {
        searchText,
        skip,
        take,
      },
    })
    .then((response) => response.data);

export const gettingHistoryResult = async ({ historyId }) =>
  // eslint-disable-next-line implicit-arrow-linebreak
  await axios
    .get(`/history/detail/${historyId}`)
    .then((response) => response.data);

export const getResearch = async ({ historyId }) =>
  // eslint-disable-next-line implicit-arrow-linebreak
  await axios
    .get(`/history/research/${historyId}`)
    .then((response) => response.data);

export const getHistoryGraph = async ({
  historyId,
  skip,
  take,
  isTrending,
  tagNames,
  order,
  orderBy,
  search,
}) =>
  // eslint-disable-next-line implicit-arrow-linebreak
  await axios
    .post("/history/graph", {
      historyId,
      skip,
      take,
      isTrending,
      tagNames,
      order,
      orderBy,
      search,
    })
    .then((response) => response.data);
