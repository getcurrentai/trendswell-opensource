/* eslint-disable react/jsx-wrap-multilines */
/* eslint-disable react/jsx-indent */
/* eslint-disable indent */
/* eslint-disable operator-linebreak */
/* eslint-disable comma-dangle */
/* eslint-disable react/jsx-one-expression-per-line */
/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  CloseOutlined,
  GoogleOutlined,
  HeartFilled,
  UpSquareFilled,
  HeartOutlined,
} from "@ant-design/icons";
import { Modal } from "antd";
import { useMutation, useQueryClient } from "react-query";
import ModalCard from "./ModalCard";
import { useWindowSize } from "../../../hooks/windowDimensions";
import { likeUnlike } from "../../../services/likeunlike";

function getMonthName(monthNumber) {
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];
  return months[monthNumber - 1];
}

function ChartCard({
  item,
  index = false,
  setAlteredGraph = false,
  alteredGraph = false,
  refetch,
}) {
  const { width } = useWindowSize();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLiked, setIsLiked] = useState();

  const showModal = () => {
    setIsModalOpen(true);
  };

  const handleCancel = () => {
    setIsModalOpen(false);
  };

  const queryClient = useQueryClient();
  const { mutate } = useMutation(() => likeUnlike({ graphId: item.id }), {
    onSuccess: () => {
      // The Liked Keywords page keeps its own cached list; mark it out of date.
      queryClient.invalidateQueries("keywordTracking");
      if (refetch) refetch();
    },
  });

  const handleClick = () => {
    setIsLiked(!isLiked);
    mutate();
    if (alteredGraph) {
      setAlteredGraph(
        alteredGraph?.map((graph, graphNumber) => {
          if (graphNumber === index) {
            return {
              ...graph,
              liked: false,
            };
          }
          return graph;
        })
      );
    }
  };

  const handleLinkClick = (searchTag) => {
    const searchQuery = searchTag;
    const encodedQuery = encodeURIComponent(searchQuery);
    const googleSearchUrl = `https://www.google.com/search?q=${encodedQuery}`;
    window.open(googleSearchUrl, "_blank");
  };

  const transformedData = item?.MonthlySearches?.map((i) => ({
    name: getMonthName(i.month),
    uv: parseInt(i.searchVolume),
    year: i.year,
  }));

  const uniqueYears = [
    ...new Set(transformedData?.map((dataPoint) => dataPoint.year)),
  ];

  useEffect(() => {
    const hasObject = (item?.Like || item?.Likes)?.some(
      (obj) => obj.graphId === item.id
    );
    setIsLiked(!!hasObject);
  }, [item]);

  return (
    <>
      <div className="py-5 px-5 w-full h-[415px] border-solid border-[1px] border-[#d9d9d926] rounded-[20px] mt-[50px] fjbic flex-col cursor-pointer shadow-2xl relative">
        {item?.trending && (
          <div
            className="w-full flex justify-center items-center"
            onClick={showModal}
          >
            <div className="bg-[#292929] top-[-14px] text-[white] w-fit px-4 py-1 rounded-full absolute">
              Trending
            </div>
          </div>
        )}
        {!item?.trending && item?.volumeGrowth?.toFixed(2) > 500 && (
          <div
            className="w-full flex justify-center items-center"
            onClick={showModal}
          >
            <div className="bg-[#292929] top-[-14px] text-[white] w-fit px-4 py-1 rounded-full absolute">
              Emerging
            </div>
          </div>
        )}

        <div className="w-full h-full card_container">
          <div className="flex justify-between items-center">
            <div className="text-[#728390] font-medium text-[18px]">
              {item?.keyword}
            </div>
            <div>
              <GoogleOutlined
                className="text-[18px] cursor-pointer !text-[#728390] mr-2 ml-1"
                onClick={() => handleLinkClick(item.keyword)}
              />
              {isLiked ? (
                <HeartFilled
                  onClick={() => handleClick()}
                  className="text-[18px] cursor-pointer !text-[#FF0000]"
                />
              ) : (
                <HeartOutlined
                  className="text-[18px] cursor-pointer !text-[#728390] "
                  onClick={() => handleClick()}
                />
              )}
            </div>
          </div>
          <div
            className="flex justify-between items-center mt-2"
            onClick={showModal}
          >
            {/* <div className="bg-[#93DFC03a] font-medium text-[#4FCE9A]
w-fit px-5 py-1 rounded-full">
              {item?.tagName}
            </div> */}
            <div className="bg-[#4180FF2a] font-medium text-[#4180FF] w-fit px-5 py-1 rounded-full">
              {item?.volumeGrowth?.toFixed(2)}%{" "}
              <UpSquareFilled className="!text-[#4180FF] ml-1 text-[15px]" />
            </div>
          </div>

          <div
            className="rounded-[10px] shadow-sm py-2 px-2 mt-4 flex justify-between items-center"
            onClick={showModal}
          >
            <div className="text-center">
              <div className="text-[#939393] font-medium">Search Vol.</div>
              <div className="text-[#1F2937] font-medium">
                {item?.searchVolume}
              </div>
            </div>
            <div style={{ borderLeft: "1px solid #EEF1F4", height: "40px" }} />
            <div className="text-center">
              <div className="text-[#939393] font-medium">CPC</div>
              <div className="text-[#1F2937] font-medium">
                {item?.cpc !== "null" ? <div>${item?.cpc}</div> : <div>--</div>}
              </div>
            </div>
            <div style={{ borderLeft: "1px solid #EEF1F4", height: "40px" }} />
            <div className="text-center">
              <div className="text-[#939393] font-medium">Competition</div>
              <div className="text-[#1F2937] font-medium">
                {parseFloat(item?.competition) >= 0.0 &&
                parseFloat(item?.competition) <= 0.3333 ? (
                  <span>LOW</span>
                ) : // eslint-disable-next-line indent
                parseFloat(item?.competition) >= 0.3333 &&
                  parseFloat(item?.competition) <= 0.6667 ? (
                  <span>MEDIUM</span>
                ) : (
                  <span>HIGH</span>
                )}
              </div>
            </div>
          </div>

          <div className="w-full" onClick={showModal}>
            <div className="h-[250px] pt-3 w-[calc(100%-20px)]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={transformedData}
                  margin={{
                    top: 10,
                    right: 0,
                    bottom: 10,
                  }}
                >
                  <defs>
                    <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F3F7FF" stopOpacity={0.9} />
                      <stop
                        offset="100%"
                        stopColor="#F3F7FF"
                        stopOpacity={0.1}
                      />
                    </linearGradient>
                  </defs>
                  {/* <CartesianGrid strokeDasharray="3 3" /> */}
                  <XAxis
                    dataKey="year"
                    ticks={uniqueYears} // Use unique years as ticks
                    tickFormatter={(tick) => `${tick}`} // Format tick labels
                    // padding={{ right: 30 }}
                  />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(value, sv) => {
                      const month = sv && sv[0]?.payload?.name; // Extract month from payload
                      return (
                        <span className="text-[black]">
                          <span>
                            {month}&nbsp;{value}
                          </span>
                          {/* Display month and year */}
                          <br />
                          <span>{sv[0]?.payload?.uv}</span>
                        </span>
                      );
                    }}
                    formatter={(value) => value}
                  />
                  {/* <Tooltip
                  labelFormatter={(value, sv) => (
                    <span className="text-[black]">
                      <span>
                        {value} &nbsp;
                        {sv[0] && sv[0]?.payload?.year}
                      </span>
                      <br />
                      <span>{sv[0] && sv[0]?.payload?.uv}</span>
                    </span>
                  )}
                  formatter={(value) => value}
                /> */}
                  <Area
                    type="monotone"
                    dataKey="uv"
                    name="SV"
                    strokeWidth={2}
                    stroke="black"
                    fill="#F3F7FF"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
      <Modal
        className="bg-[gray] pb-0"
        open={isModalOpen}
        onCancel={handleCancel}
        footer={false}
        width={width > 575 ? "80%" : "90%"}
        closeIcon={
          <CloseOutlined
            style={{ marginTop: "4px", fontSize: "18px", color: "black" }}
          />
        }
      >
        <div className="w-full h-full">
          <ModalCard
            getMonthName={getMonthName}
            isLiked={isLiked}
            item={item}
            setIsLiked={setIsLiked}
            setAlteredGraph={setAlteredGraph}
            alteredGraph={alteredGraph}
            index={index}
          />
        </div>
      </Modal>
    </>
  );
}

export default ChartCard;
