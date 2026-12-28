/* eslint-disable implicit-arrow-linebreak */
import { axios } from "../utils/axios";

const getGptKeywords = async ({
  searchText,
  region,
  // countryCode,
  language,
  languageCode,
  // locationCode,
  examples,
  aiStrength,
  niches,
  aiModel,
}) => {
  const params = {
    searchText,
    region,
    // countryCode,
    language,
    languageCode,
    // locationCode,
    examples,
    aiStrength,
    niches,
    aiModel,
  };
  return axios
    .get("/current-ai/keyword-generation", {
      params,
    })
    .then((response) => response.data);
};

export const getDataSeo = async ({
  uniqueKeywords,
  languageCode,
  locationName,
  // locationCode,
  // countryIsoCode,
  finalTagsWithoutInvalidChars,
  searchText,
  aiStrength,
  languageName,
  aiProvider,
  aiModel,
}) =>
  axios
    .patch("/search/data-op", {
      uniqueKeywords,
      languageCode,
      locationName,
      // countryIsoCode,
      finalTagsWithoutInvalidChars,
      searchText,
      // locationCode,
      aiStrength,
      languageName,
      aiProvider,
      aiModel,
    })
    .then((response) => response.data);

export default getGptKeywords;
