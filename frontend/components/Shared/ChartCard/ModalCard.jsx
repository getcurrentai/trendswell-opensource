/* eslint-disable react/jsx-one-expression-per-line */
/* eslint-disable comma-dangle */
/* eslint-disable indent */
/* eslint-disable react/jsx-indent */
/* eslint-disable operator-linebreak */
/* eslint-disable react/no-unstable-nested-components */
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  GoogleOutlined,
  HeartFilled,
  HeartOutlined,
  UpSquareFilled,
} from "@ant-design/icons";
import React from "react";
import { Image } from "antd";
import { useWindowSize } from "../../../hooks/windowDimensions";
import { likeUnlike } from "../../../services/likeunlike";

const boldWordStyles =
  "text-[18px] tracking-standard text-[#728390] mobile:text-[14px]";

function ModalCard({
  item,
  setIsLiked,
  isLiked,
  getMonthName,
  setAlteredGraph = false,
  alteredGraph = false,
  index,
}) {
  const { width } = useWindowSize();

  const transformedData = item.MonthlySearches.map((items) => ({
    name: getMonthName(items.month),
    uv: parseInt(items.searchVolume),
    year: items.year,
  }));

  const uniqueYears = [
    ...new Set(transformedData.map((dataPoint) => dataPoint.year)),
  ];

  const { mutate } = () => likeUnlike({ graphId: item.id });

  const handleClick = () => {
    setIsLiked(!isLiked);
    mutate();
    if (alteredGraph) {
      setAlteredGraph(
        alteredGraph.map((graph, graphNumber) => {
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

  return (
    <div
      className="py-5 px-3 w-full h-[327px] rounded-[4.5px] fjcic flex-col cursor-pointer"
      style={
        width > 575
          ? { height: "80vh" }
          : width <= 575
          ? { height: "350px" }
          : {}
      }
    >
      <div className="w-full fjbic">
        <div
          className={`${boldWordStyles} pt-2 pb-3 flex w-full justify-between items-center`}
        >
          <div className="flex flex-col items-start justify-start gap-y-3">
            <div>{item.keyword}</div>
            <div className="w-full">
              <div className="bg-[#93DFC04b] text-center w-full  rounded-full text-[14px] text-[#4FCE9A] px-5 font-medium">
                {item.tagName}
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-end items-end gap-y-3">
            <div>
              <GoogleOutlined
                className="text-[18px] cursor-pointer !text-[#728390] mr-2"
                onClick={() => handleLinkClick(item.keyword)}
              />
              {isLiked ? (
                <HeartFilled
                  style={{ color: "red" }}
                  onClick={() => handleClick()}
                  className="text-[18px] cursor-pointer !text-[red] mr-7"
                />
              ) : (
                <HeartOutlined
                  className="text-[18px] cursor-pointer !text-[#728390] mr-7"
                  onClick={() => handleClick()}
                />
              )}
            </div>
            <div className="w-full">
              <div className="bg-[#4180FF4b] text-center w-full  rounded-full text-[14px] text-[#4180FF] px-5 font-medium">
                {item?.volumeGrowth ? item?.volumeGrowth?.toFixed(2) : 0}%{" "}
                <UpSquareFilled className="!text-[#4180FF] ml-1 text-[15px]" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between gap-x-2 items-center mt-5">
        <div className="rounded-[10px] px-5 py-3 border-1 border border-[#EEF1F4] flex justify-between items-center gap-x-5 shadow-sm">
          <div className="px-5">
            <div className="text-[#939393] text-[14px] font-medium">
              Search Volume
            </div>
            <div className="text-[#1F2937] font-medium">
              {item.searchVolume !== "null" ? item.searchVolume : "--"}
            </div>
          </div>
          <div>
            <Image preview={false} alt="" src="/Assets/Images/sv-folder.svg" />
          </div>
        </div>
        <div className="rounded-[10px] px-5 py-3 border-1 border border-[#EEF1F4] flex justify-between items-center gap-x-5 shadow-sm">
          <div className="px-5">
            <div className="text-[#939393] text-[14px] font-medium">
              Cost Per Click
            </div>
            <div className="text-[#1F2937] font-medium">
              {item?.cpc !== "null" ? <div>${item?.cpc}</div> : <div>--</div>}
            </div>
          </div>
          <div>
            <Image preview={false} alt="" src="/Assets/Images/cpc.svg" />
          </div>
        </div>
        <div className="rounded-[10px] px-5 py-3 border-1 border border-[#EEF1F4] flex justify-between items-center gap-x-5 shadow-sm">
          <div className="px-5">
            <div className="text-[#939393] text-[14px] font-medium">
              Competition
            </div>
            <div className="text-[#1F2937] font-medium">
              {parseFloat(item.competition) >= 0.0 &&
              parseFloat(item.competition) <= 0.3333 ? (
                <span>LOW</span>
              ) : parseFloat(item.competition) >= 0.3333 &&
                parseFloat(item.competition) <= 0.6667 ? (
                <span>MEDIUM</span>
              ) : (
                <span>HIGH</span>
              )}
            </div>
          </div>
          <div>
            <Image preview={false} alt="" src="/Assets/Images/comp.svg" />
          </div>
        </div>
      </div>
      <div className="w-full mt-2">
        <div
          style={width > 575 ? { height: "calc(80vh - 120px)" } : {}}
          className="h-[200px] pt-3 w-[calc(100%-30px)]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={transformedData}
              margin={{
                top: 10,
                right: 0,
                bottom: 80,
              }}
            >
              <defs>
                <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F3F7FF" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#F3F7FF" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="year"
                ticks={uniqueYears} // Use unique years as ticks
                tickFormatter={(tick) => `${tick}`} // Format tick labels
                padding={{ left: 10 }}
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
              <Area
                type="monotone"
                dataKey="uv"
                name="SV"
                strokeWidth={2}
                stroke="#4180FF"
                fill="#F3F7FF"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default ModalCard;
