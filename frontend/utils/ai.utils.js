const gettingKeywordsGptTurbo = (values, goal) => {
  const result = JSON.parse(values);
  if (result.keywords && result.keywords.length !== 0) {
    // Correct the property access and add checks for undefined

    let mergedWithTagKeywords = [];
    if (goal === "Product Research") {
      mergedWithTagKeywords = result.keywords.map((keyword) => ({
        keyword,
        dummyTag: "product",
      }));
    } else if (goal === "Competition") {
      mergedWithTagKeywords = result.keywords.map((keyword) => ({
        keyword,
        dummyTag: "company",
      }));
    } else if (goal === "Content Creation" || goal === "Open Search") {
      mergedWithTagKeywords = result.keywords.map((keyword) => ({
        keyword,
        dummyTag: "topic",
      }));
    }
    return { mergedWithTagKeywords, mergedWithoutTagKeywords: result.keywords };
  }
  return { mergedWithTagKeywords: [], mergedWithoutTagKeywords: [] };
};

export default gettingKeywordsGptTurbo;
