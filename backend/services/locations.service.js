// Location search, shared by the search screen and the Claude add-on.

const { db } = require('../utils/db');

const SELECT = {
  id: true,
  countryIsoCode: true,
  locationName: true,
  locationType: true,
};

// The full list has about 74,000 places, so only the best matches are
// returned: countries first, then names that start with the text, then
// names that contain it.
const searchLocations = async (searchText, { take = 100, withLanguages = false } = {}) => {
  const select = withLanguages ? { ...SELECT, languages: true } : SELECT;
  const orderBy = { locationName: 'asc' };
  if (!searchText) {
    return db().location.findMany({
      where: { locationType: 'Country' },
      select,
      orderBy,
    });
  }
  const [countries, startsWith, contains] = await Promise.all([
    db().location.findMany({
      where: { locationType: 'Country', locationName: { contains: searchText } },
      select,
      orderBy,
    }),
    db().location.findMany({
      where: { locationName: { startsWith: searchText } },
      select,
      orderBy,
      take,
    }),
    db().location.findMany({
      where: { locationName: { contains: searchText } },
      select,
      orderBy,
      take,
    }),
  ]);
  const seen = new Set();
  return [...countries, ...startsWith, ...contains]
    .filter((location) => {
      if (seen.has(location.id)) return false;
      seen.add(location.id);
      return true;
    })
    .slice(0, take);
};

// Stored as ["English-en", "Spanish-es"]; returned as { name, code } pairs.
const parseLanguages = (stored) => {
  let list = [];
  try {
    list = JSON.parse(stored);
  } catch (error) {
    list = [];
  }
  return (Array.isArray(list) ? list : [])
    .map((entry) => {
      const text = String(entry);
      const cut = text.lastIndexOf('-');
      return cut > 0
        ? { name: text.slice(0, cut), code: text.slice(cut + 1) }
        : null;
    })
    .filter(Boolean);
};

module.exports = { searchLocations, parseLanguages };
