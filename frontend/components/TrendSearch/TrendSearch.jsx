/* eslint-disable jsx-a11y/label-has-associated-control */
/* eslint-disable object-curly-newline */
/* eslint-disable comma-dangle */
/* eslint-disable react/jsx-wrap-multilines */
/* eslint-disable operator-linebreak */
/* eslint-disable no-shadow */
import React, { useState } from "react";
import { Alert, Button, Input, Select, Modal, message, Tooltip } from "antd";
import { LoadingOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "react-query";
import { useRouter } from "next/router";
import Image from "next/image";
import PageTitle from "../Shared/PageTitle/PageTitle";
// import BestPractices from "../Shared/BestPractices/BestPractices";
import getGptKeywords, { getDataSeo } from "../../services/gpt";
import gettingKeywordsGptTurbo from "../../utils/ai.utils";
import { userKeysService } from "../../services/userkeys.services";
import { getLocations } from "../../services/locations";
import useDebounce from "../../utils/debounce";
import { getLanguages } from "../../services/languages";

const { TextArea } = Input;

function TrendSearch() {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [aiStrength, setAiStrength] = useState(null);
  const [searchText, setSearchText] = useState(null);
  const [exampleText, setExampleText] = useState([]);
  const [progress, setProgress] = useState(0);
  // New state for niche fields
  const [shownicheFields, setShownicheFields] = useState(false);
  const [nicheInputs, setnicheInputs] = useState(["", ""]);
  const [isOpenRouter, setIsOpenRouter] = useState(false);
  const [missingKeys, setMissingKeys] = useState([]);
  const [aiModel, setAiModel] = useState(undefined);
  const [search, setSearch] = useState("");
  const debouncedSearchTerm = useDebounce(search, 300);
  const [locationData, setLocationData] = useState(null);
  const [countriesLanguages, setCountriesLanguages] = useState([]);

  // Which AI provider is chosen, and whether every key needed is saved.
  const { isLoading } = useQuery(["userKeys"], userKeysService.getUserKeys, {
    onSuccess: (keys) => {
      setIsOpenRouter(keys?.aiProvider === "openrouter");
      setMissingKeys(keys?.missing || []);
    },
    onError: (error) => {
      message.error(
        error?.response?.data?.message || "Failed to load your key settings."
      );
    },
    staleTime: 0, // makes data stale immediately (forces refetch on mount)
    cacheTime: 0, // optional: don't keep cached data between visits
    refetchOnMount: true, // ensures fetch runs whenever you open the page
  });

  const { data: locations } = useQuery(
    ["locations", debouncedSearchTerm],
    () => getLocations({ searchText: debouncedSearchTerm }),
    {
      select: (data) => data?.locations,
      onError: (error) => {
        message.error(
          error?.response?.data?.message || "Failed to fetch locations."
        );
      },
      // refetchInterval: 120000, // Refetch every 2 minutes
      staleTime: Infinity,
    }
  );

  const { mutate: dataSeoMutate } = useMutation(
    (values) => getDataSeo(values),
    {
      onSuccess: (success) => {
        setProgress(100);
        if (success.graphCreated) {
          setTimeout(() => {
            router.push(`/result-research?historyId=${success.historyId}`);
            setIsModalOpen(false);
          }, 1000);
        }
      },
      onError: (error) => {
        setIsModalOpen(false);
        setProgress(100);
        message.error(
          error?.response?.data?.message ||
            "Something went wrong. Please try again."
        );
      },
    }
  );

  const { mutate: mutateGetLanguages } = useMutation(
    ({ locationId }) => getLanguages({ locationId }),
    {
      onSuccess: (success) => {
        setLocationData({ region: success?.locationName });
        setCountriesLanguages(
          success?.languages?.map((language) => ({
            label: language.split("-")[0],
            value: language,
          }))
        );
      },
      onError: (error) => {
        setIsModalOpen(false);
        setProgress(100);
        message.error(
          error?.response?.data?.message ||
            "Something went wrong. Please try again."
        );
      },
    }
  );

  const { mutate: gptMutate } = useMutation(
    (values) => getGptKeywords(values),
    {
      onSuccess: (
        {
          keywords,
          longTailKeywords,
          languageCode,
          region,
          // countryCode,
          aiStrength,
          // locationCode,
          languageName,
          aiProvider,
          aiModel: currentAiModel,
        },
        { searchText }
      ) => {
        const { mergedWithTagKeywords } = gettingKeywordsGptTurbo(
          keywords,
          "Open Search"
        );
        // adding search text to the keywords array
        mergedWithTagKeywords.unshift({
          keyword: searchText,
          dummyTag: "topic",
        });

        if (longTailKeywords) {
          const longKeywords = longTailKeywords?.flatMap((item) => item.data);
          // long tail keywords
          const keywordWithResults =
            longTailKeywords && longKeywords.filter((str) => str.results);
          const filteredKeywords = keywordWithResults
            .map((item) => item.results.map((result) => result.query))
            .flat();

          const addingLongTailTag =
            filteredKeywords &&
            filteredKeywords.map((item) => ({
              keyword: item,
              dummyTag: "long tail",
            }));

          // // merged long tail keywords with existing tags
          const finalTags =
            mergedWithTagKeywords &&
            mergedWithTagKeywords.concat(addingLongTailTag);
          const filteredFinalTags =
            finalTags && finalTags.filter((tag) => tag.keyword !== undefined);
          const invalidChars = /[^\p{L}\p{N}\s]/gu;
          // const invalidChars = /[^\w\s]/g;
          const finalTagsWithoutInvalidChars =
            filteredFinalTags &&
            filteredFinalTags.map((item) => ({
              keyword: item.keyword && item.keyword.replace(invalidChars, ""),
              dummyTag: item.dummyTag,
            }));

          // for data SEO
          const onlyLongTailKeywords = filteredKeywords;
          const { mergedWithoutTagKeywords } =
            gettingKeywordsGptTurbo(keywords);

          const totalKeywords =
            // eslint-disable-next-line operator-linebreak
            mergedWithoutTagKeywords &&
            mergedWithoutTagKeywords.concat(onlyLongTailKeywords);

          const keywordsWithoutInvalidChars =
            totalKeywords &&
            totalKeywords.map(
              (keyword) => keyword && keyword.replace(invalidChars, "")
            );

          // adding searchText to the keywords
          keywordsWithoutInvalidChars.unshift(searchText);
          const uniqueKeywords = [...new Set(keywordsWithoutInvalidChars)];

          const shortWordsArray = [];
          const longWordsArray = [];

          uniqueKeywords.forEach((word) => {
            if (word.length <= 80 && word.split(" ").length <= 10) {
              shortWordsArray.push(word);
            } else {
              longWordsArray.push(word);
            }
          });
          setProgress(50);
          dataSeoMutate({
            uniqueKeywords: shortWordsArray,
            languageCode,
            locationName: region,
            // countryIsoCode: countryCode,
            finalTagsWithoutInvalidChars,
            searchText,
            aiStrength,
            // locationCode,
            languageName,
            aiProvider,
            aiModel: currentAiModel,
          });
        } else {
          // // merged long tail keywords with existing tags
          const finalTags = mergedWithTagKeywords;
          const filteredFinalTags =
            finalTags && finalTags.filter((tag) => tag.keyword !== undefined);
          const invalidChars = /[^\p{L}\p{N}\s]/gu;
          // const invalidChars = /[^\w\s]/g;
          const finalTagsWithoutInvalidChars =
            filteredFinalTags &&
            filteredFinalTags.map((item) => ({
              keyword: item.keyword && item.keyword.replace(invalidChars, ""),
              dummyTag: item.dummyTag,
            }));

          // for data SEO
          const { mergedWithoutTagKeywords } =
            gettingKeywordsGptTurbo(keywords);

          const totalKeywords = mergedWithoutTagKeywords;

          const keywordsWithoutInvalidChars =
            totalKeywords &&
            totalKeywords.map(
              (keyword) => keyword && keyword.replace(invalidChars, "")
            );

          // adding searchText to the keywords
          keywordsWithoutInvalidChars.unshift(searchText);
          const uniqueKeywords = [...new Set(keywordsWithoutInvalidChars)];

          const shortWordsArray = [];
          const longWordsArray = [];

          uniqueKeywords.forEach((word) => {
            if (word.length <= 80 && word.split(" ").length <= 10) {
              shortWordsArray.push(word);
            } else {
              longWordsArray.push(word);
            }
          });
          setProgress(50);
          dataSeoMutate({
            uniqueKeywords: shortWordsArray,
            languageCode,
            locationName: region,
            // countryIsoCode: countryCode,
            finalTagsWithoutInvalidChars,
            searchText,
            aiStrength,
            // locationCode,
            languageName,
            aiProvider,
            aiModel: currentAiModel,
          });
        }
      },
      onError: (error) => {
        setIsModalOpen(false);
        setProgress(100);
        message.error(
          error?.response?.data?.message ||
            "Something went wrong. Please try again."
        );
      },
    }
  );

  const onSelectLocation = (locationId) => {
    mutateGetLanguages({ locationId });
  };

  const handleChangeGoal = (value) => {
    setAiStrength(value);
  };

  const handleChangeModel = (value) => {
    setAiModel(value);
  };

  const example = (value, index) => {
    if (!Array.isArray(exampleText)) {
      setExampleText([value]);
      return;
    }
    const newArray = [...exampleText];
    newArray[index] = value;
    setExampleText(newArray);
  };

  // New handler for niche inputs
  const handlenicheInputChange = (value, index) => {
    const newnicheInputs = [...nicheInputs];
    newnicheInputs[index] = value;
    setnicheInputs(newnicheInputs);
  };

  const handleLanguages = (value) => {
    setLocationData((prev) => ({
      ...prev,
      language: value.split("-")[0], // Extracting language name
      languageCode: value.split("-")[1], // Extracting language code
    }));
  };

  const handleCancel = () => {
    setIsModalOpen(false);
  };

  const getKeywordsFromAi = async () => {
    gptMutate({
      searchText,
      // region: countryData.region,
      region: locationData?.region,
      // countryCode: countryData.countryCode,
      // locationCode: countryData.locationCode,
      language: locationData?.language,
      languageCode: locationData?.languageCode,
      examples: exampleText,
      aiStrength,
      ...(aiModel ? { aiModel } : {}),
      // Note: You can use the niche inputs from the state here
      niches: shownicheFields
        ? nicheInputs.filter((item) => item.trim() !== "")
        : [],
    });
    setIsModalOpen(true);
  };

  const examplesPlaceholders = [
    { id: 1, placeholder: "Zillow" },
    { id: 2, placeholder: "Trulia" },
    { id: 3, placeholder: "Redfin" },
  ];

  return (
    <div className="flex justify-center items-center w-full mt-[40px] flex-col gap-y-[0px]">
      <div className="flex justify-between items-center w-full">
        <div className="flex justify-start items-center flex-col mb-[10px] w-full px-[60px]">
          <div className="flex justify-start items-center w-full">
            <PageTitle title="Trend Search" />
          </div>
          <div className="flex justify-start items-center text-[14px] font-[500] text-[#939393d3] leading-normal w-full ">
            Search anything and find relevant trends in minutes
          </div>
        </div>
      </div>
      {!isLoading && missingKeys.length !== 0 && (
        <div className="w-full px-[60px] mt-[20px]">
          <Alert
            type="warning"
            showIcon
            message={`Before you can search, add the following: ${missingKeys.join(", ")}.`}
            action={
              <Button size="small" onClick={() => router.push("/api-key")}>
                Open API Keys
              </Button>
            }
          />
        </div>
      )}
      <div className="flex justify-start items-start w-full px-[60px] trendsbg h-full min-h-[200px] py-[10px] mt-[41px]">
        <div className="flex justify-center items-center bg-[#F8FAFC] p-[30px] flex-col gap-y-[10px] w-full rounded-[20px] relative">
          <div className="flex flex-col justify-center items-center px-[20px] gap-x-[20px] bg-[#EEF1F4] w-full py-2 max-w-[600px]  rounded-[10px] ">
            <div className="flex justify-start items-center w-full text-[21px] font-[600]">
              What is your research goal?
            </div>
            <div className="flex justify-center items-center w-full">
              <TextArea
                placeholder="Please create a list of companies in the real estate industry"
                rows={4}
                onChange={(e) => setSearchText(e.target.value)}
                style={{
                  resize: "none",
                  backgroundColor: "#ffffff",
                  border: "1px solid #DEE8F3",
                }}
                bordered={false}
              />
            </div>
            <div className="w-full flex items-center justify-start pt-2">
              <h3 className="font-[500]">
                Enter three example outputs (Optional)
              </h3>
            </div>
            <div className="flex justify-center gap-x-[20px] items-center w-full max-w-[600px] mt-3 mb-4">
              {examplesPlaceholders.map((item, index) => (
                <div
                  className="flex justify-center items-center w-full"
                  key={item.id}
                >
                  <Input
                    placeholder={item.placeholder}
                    style={{ width: "100%" }}
                    onChange={(e) => example(e.target.value, index)}
                  />
                </div>
              ))}
            </div>

            {/* niche Checkbox */}
            <div className="w-full flex items-center justify-start mt-1">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={shownicheFields}
                  onChange={() => setShownicheFields(!shownicheFields)}
                  className="mr-2 h-4 w-4"
                />
                <span className="font-[500]">Add niche topics (Optional)</span>
              </label>
            </div>

            {/* niche Input Fields - Visible only when checkbox is checked */}
            {shownicheFields && (
              <div className="flex justify-center gap-x-[20px] items-center w-full max-w-[600px] mt-3 mb-2">
                {[0, 1].map((index) => (
                  <div
                    className="flex justify-center items-center w-full"
                    key={`niche-${index}`}
                  >
                    <Input
                      placeholder={`niche ${index + 1} (1-2 words)`}
                      style={{ width: "100%" }}
                      onChange={(e) => handlenicheInputChange(e.target.value, index)}
                      maxLength={20} // Limiting to approximately 1-2 words
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-center gap-x-[20px] items-center w-full max-w-[600px] mt-4">
            <div className="flex justify-center items-center w-full ">
              <Select
                showSearch
                style={{ width: 200 }}
                onSelect={onSelectLocation}
                placeholder="Search"
                optionFilterProp="children"
                filterOption={false}
                onSearch={(e) => setSearch(e)}
                options={locations?.map((location) => ({
                  label: (
                    <Tooltip placement="right" title={location?.locationName}>
                      {location.locationType === "Country" ? (
                        <div className="flex items-center gap-2">
                          <div className="w-[20px] h-[20px] flex-shrink-0 relative">
                            <Image
                              loading="lazy"
                              src={`/Assets/flags/${location?.countryIsoCode?.toUpperCase()}.svg`}
                              alt="flag"
                              layout="fill"
                              style={{ objectFit: "contain" }}
                            />
                          </div>
                          <span className="truncate max-w-[140px]">
                            {location?.locationName}
                          </span>
                        </div>
                      ) : (
                        location?.locationName
                      )}
                    </Tooltip>
                  ),
                  value: location.id,
                }))}
              />
            </div>
            <div className="flex justify-center items-center w-full">
              <Select
                placeholder="Language"
                style={{ width: "100%" }}
                onSelect={handleLanguages}
                options={countriesLanguages}
                notFoundContent={
                  <div className="text-white w-full text-center">Not found</div>
                }
              />
            </div>
            <div className="flex justify-center items-center w-full">
              <Select
                placeholder="AI Strength"
                style={{ width: "100%", height: "34px" }}
                onChange={handleChangeGoal}
                options={[
                  { value: "Basic", label: "Basic" },
                  { value: "Premium", label: "Premium" },
                ]}
              />
            </div>
          </div>
          {isOpenRouter && (
            <div className="flex justify-center items-center max-w-[600px] w-full">
              <Select
                placeholder="OpenAI models"
                style={{ width: "100%", height: "34px" }}
                onChange={handleChangeModel}
                options={[
                  { label: "GPT-4.1", value: "gpt-4.1" },
                  { label: "GPT-4.1 Mini", value: "gpt-4.1-mini" },
                  { label: "GPT-4o", value: "gpt-4o" },
                  { label: "GPT-4o Mini", value: "gpt-4o-mini" },
                  // { label: "GPT-3.5 Turbo", value: "gpt-3.5-turbo" },
                  // { label: "GPT-3.5 Turbo 16K", value: "gpt-3.5-turbo-16k" },
                ]}
              />
            </div>
          )}
          <div className="flex justify-between items-center h-[55px] w-full max-w-[600px] bg-white rounded-[10px] mt-4">
            <Button
              className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff] hover:!!bg-[#4180FF]  py-[20px] z-10 !rounded-[11px] w-full"
              onClick={getKeywordsFromAi}
              disabled={
                !locationData?.region ||
                !locationData?.language ||
                !aiStrength ||
                // !exampleText[0] ||
                // !exampleText[1] ||
                // !exampleText[2] ||
                !searchText ||
                isLoading ||
                missingKeys.length !== 0
              }
            >
              Begin research
            </Button>
          </div>
        </div>
      </div>
      {/* these two components are switched off for now */}
      {/* <BestPractices /> */}

      {/* This is the modal for loading screen */}
      <Modal
        centered
        open={isModalOpen}
        onCancel={handleCancel}
        footer={false}
        closable={false}
        width={800}
        className="!rounded-[30px]"
      >
        <div className="py-5">
          <h1 className="text-[30px] font-bold text-center">
            Research Processing...
          </h1>
          <div className="flex justify-center items-center w-full">
            <p className="text-center w-full max-w-[350px]">
              Our AI is hard at work researching your request. This may take
              several minutes. Great things take time.
            </p>
          </div>
          <div className="flex justify-center items-center py-10">
            <LoadingOutlined className="text-[60px]" />
          </div>

          <div className="flex justify-center items-center w-full">
            <div className="w-full max-w-[600px] rounded overflow-hidden">
              <div
                className="bg-[#1F2937] text-white h-5 transition-width duration-300 ease-in-out rounded-[6px]"
                style={{ width: `${progress}%` }}
              />
              <div className="flex justify-between items-center px-1">
                <div className="text-start text-sm text-gray-600 mt-1">
                  Loading
                </div>
                <div className="text-end text-sm text-gray-600 mt-1">{`${progress}%`}</div>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default TrendSearch;
