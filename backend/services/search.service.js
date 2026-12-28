// The second half of a search: fetch search volumes from DataForSEO with the
// user's own account, work out growth and trend, and save the results.

const axios = require('axios');
const dayjs = require('dayjs');
const { db } = require('../utils/db');
const { httpError } = require('../utils/errors');
const { logError } = require('../utils/log');
const { deliverSearchResults } = require('./webhook.service');

const DATAFORSEO_TIMEOUT_MS = 180000;

function calculateYoYGrowth(monthlySearches) {
  // Sort by year and month to ensure correct order
  monthlySearches.sort((a, b) => a.year - b.year || a.month - b.month);

  // Average of the most recent 12 months
  const recentSearchVolumes = monthlySearches
    .slice(-12)
    .map((item) => item.search_volume);
  const sumRecent = recentSearchVolumes.reduce((acc, val) => acc + val, 0);
  const averageRecent = sumRecent / recentSearchVolumes.length;

  // Average of the 12 months before that
  const precedingSearchVolumes = monthlySearches
    .slice(-24, -12)
    .map((item) => item.search_volume);
  const sumPreceding = precedingSearchVolumes.reduce(
    (acc, val) => acc + val,
    0
  );
  const averagePreceding = sumPreceding / precedingSearchVolumes.length;

  if (averagePreceding === 0) {
    return 1000;
  }

  const growthRate =
    ((averageRecent - averagePreceding) / averagePreceding) * 100;

  return Number.isFinite(growthRate) ? growthRate : 1000;
}

const calculateMean = (arr) => {
  const sum = arr.reduce((total, value) => total + value, 0);
  return sum / arr.length;
};

const calculateStandardDeviation = (arr) => {
  const mean = calculateMean(arr);
  const squaredDifferences = arr.map((value) => (value - mean) ** 2);
  const variance =
    squaredDifferences.reduce((total, value) => total + value, 0) / arr.length;
  return Math.sqrt(variance);
};

const removeOutliers = (data, threshold) => {
  const searchVolumes = data.map((item) => parseInt(item.search_volume, 10));
  const mean = calculateMean(searchVolumes);
  const standardDeviation = calculateStandardDeviation(searchVolumes);
  const lowerThreshold = mean - threshold * standardDeviation;
  const upperThreshold = mean + threshold * standardDeviation;

  return data.filter((item) => {
    const searchVolume = parseInt(item.search_volume, 10);
    return searchVolume >= lowerThreshold && searchVolume <= upperThreshold;
  });
};

const calculateSlope = (data) => {
  const n = data.length;
  let sumXY = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXSquare = 0;

  data.forEach(({ month, year, search_volume: searchVolume }) => {
    const x = year * 12 + month;
    const y = parseInt(searchVolume, 10);
    sumXY += x * y;
    sumX += x;
    sumY += y;
    sumXSquare += x * x;
  });

  return (n * sumXY - sumX * sumY) / (n * sumXSquare - sumX * sumX);
};

const dataForSeoError = (error) => {
  if (error.expose) return error;
  logError('DataForSEO request failed', error);
  const status = error?.response?.status;
  if (status === 401 || status === 403) {
    return httpError(
      403,
      'DataForSEO rejected your username or password. Please update them on the API Keys screen.'
    );
  }
  if (status === 402) {
    return httpError(
      402,
      'Your DataForSEO account has no credit left. Please top it up and try again.'
    );
  }
  return httpError(
    502,
    'DataForSEO could not be reached or returned an error. Please try again.'
  );
};

// Search volumes for the keywords, using the user's own DataForSEO account.
const fetchSearchVolumes = async ({
  keywords,
  languageCode,
  locationName,
  username,
  password,
}) => {
  const auth = { username, password };
  const headers = { 'content-type': 'application/json' };

  try {
    // Which month is the newest one DataForSEO already has data for?
    const statusResponse = await axios.request({
      method: 'get',
      url: 'https://api.dataforseo.com/v3/keywords_data/google_ads/status',
      auth,
      headers,
      timeout: 30000,
      maxRedirects: 0,
    });
    const statusResult = statusResponse.data?.tasks?.[0]?.result?.[0]
      || statusResponse.data?.tasks?.[0]?.result;

    // DataForSEO numbers months 1-12; dayjs numbers them 0-11.
    const today = dayjs();
    const lastMonth = today.subtract(1, 'month');
    const newestYear = Number(statusResult?.last_year_in_monthly_searches);
    const newestMonth = Number(statusResult?.last_month_in_monthly_searches);
    const hasLastMonth =
      Number.isInteger(newestYear) &&
      Number.isInteger(newestMonth) &&
      newestYear * 12 + newestMonth >=
        lastMonth.year() * 12 + (lastMonth.month() + 1);
    const lastDayOfMonth = hasLastMonth
      ? lastMonth.endOf('month')
      : today.subtract(2, 'month').endOf('month');

    const response = await axios.request({
      method: 'post',
      url: 'https://api.dataforseo.com/v3/keywords_data/google/search_volume/live',
      auth,
      headers,
      timeout: DATAFORSEO_TIMEOUT_MS,
      maxRedirects: 0,
      data: [
        {
          date_from: today.subtract(4, 'year').format('YYYY-MM-DD'),
          date_to: lastDayOfMonth.format('YYYY-MM-DD'),
          search_partners: false,
          keywords,
          language_code: languageCode,
          location_name: locationName,
          sort_by: 'search_volume',
        },
      ],
    });

    const task = response.data?.tasks?.[0];
    if (!task) throw httpError(502, 'DataForSEO returned an empty answer.');
    if (task.status_code && task.status_code >= 40000) {
      throw httpError(
        502,
        `DataForSEO: ${String(task.status_message || 'request failed').slice(0, 300)}`
      );
    }
    return Array.isArray(task.result) ? task.result : [];
  } catch (error) {
    throw dataForSeoError(error);
  }
};

// Saves one search (History) with all its keyword graphs in one transaction.
const saveSearchResults = async ({
  results,
  tags,
  searchText,
  aiStrength,
  region,
  languageName,
  locationType,
  aiProvider,
  aiModel,
}) => {
  const tagByKeyword = new Map(
    (tags || []).map((item) => [item.keyword, item.dummyTag])
  );

  const history = await db().history.create({
    data: {
      searchKeyword: searchText,
      aiStrength,
      aiProvider: aiProvider || null,
      aiModel: aiModel || null,
      region,
    },
  });

  const graphs = [];
  results.forEach((tag) => {
    if (!tag || !tag.keyword || !tag.search_volume) return;
    // a month without a proper month/year number is skipped, so one odd
    // row cannot make a search that was already paid for fail to save
    const monthly = Array.isArray(tag.monthly_searches)
      ? tag.monthly_searches.filter(
          (m) => Number.isInteger(m?.month) && Number.isInteger(m?.year)
        )
      : [];
    // nothing to draw if every month is zero
    if (monthly.length !== 0 && monthly.every((m) => m?.search_volume === 0)) {
      return;
    }

    const keyword = String(tag.keyword);
    const searchVolume = parseInt(tag.search_volume, 10);
    const volumeGrowth = monthly.length !== 0 ? calculateYoYGrowth(monthly) : 0;
    const slope =
      monthly.length !== 0 ? calculateSlope(removeOutliers(monthly, 2)) : 0;

    graphs.push({
      keyword,
      competition: `${tag.competition}`,
      cpc: `${tag.cpc}`,
      volumeGrowth,
      language: languageName,
      locationType,
      searchVolume,
      tagName: tagByKeyword.get(keyword) || null,
      pinned: keyword === searchText,
      trending: searchVolume > 10 && slope > 0,
      historyId: history.id,
      ...(monthly.length !== 0
        ? {
            MonthlySearches: {
              createMany: {
                data: monthly.map((m) => ({
                  month: m.month,
                  year: m.year,
                  searchVolume: `${m.search_volume}`,
                })),
              },
            },
          }
        : {}),
    });
  });

  try {
    await db().$transaction(
      graphs.map((data) => db().graph.create({ data }))
    );
  } catch (error) {
    // do not leave an empty search behind
    await db().history.delete({ where: { id: history.id } }).catch(() => {});
    throw error;
  }

  return { historyId: history.id, graphCount: graphs.length };
};

// Full second half of a search. Used by the app's search screen and, later,
// by anything else that starts a search (for example the Claude add-on).
const runVolumeSearch = async ({
  keys,
  keywords,
  tags,
  searchText,
  languageCode,
  languageName,
  locationName,
  aiStrength,
  aiProvider,
  aiModel,
}) => {
  const cleanKeywords = [
    ...new Set(keywords.map((word) => word.trim()).filter((word) => word !== '')),
  ];
  if (cleanKeywords.length === 0) {
    throw httpError(400, 'There are no keywords to look up.');
  }

  const results = await fetchSearchVolumes({
    keywords: cleanKeywords,
    languageCode,
    locationName,
    username: keys.dataSeoUsername,
    password: keys.dataSeoPassword,
  });

  const location = await db().location.findFirst({
    where: { locationName },
    select: { locationType: true },
  });

  const saved = await saveSearchResults({
    results,
    tags,
    searchText,
    aiStrength,
    region: locationName,
    languageName,
    locationType: location?.locationType || 'Country',
    aiProvider,
    aiModel,
  });

  // Fire the webhooks in the background. Each records its own success or
  // failure and can never fail the search.
  deliverSearchResults(saved.historyId).catch(() => {});

  return saved;
};

module.exports = {
  runVolumeSearch,
  fetchSearchVolumes,
  saveSearchResults,
  calculateYoYGrowth,
};
