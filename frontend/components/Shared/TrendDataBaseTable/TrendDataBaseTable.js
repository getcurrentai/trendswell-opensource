/* eslint-disable react/jsx-one-expression-per-line */
/* eslint-disable comma-dangle */
import React, { useState } from "react";
import { Table, message } from "antd";
import { Tooltip, Line, LineChart } from "recharts";
import {
  UpCircleFilled,
  GoogleOutlined,
  HeartOutlined,
  HeartFilled,
} from "@ant-design/icons";
import { useMutation, useQueryClient } from "react-query";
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

function TrendDataBaseTable({
  data,
  setAlteredGraph = false,
  alteredGraph = false,
  refetch,
}) {
  const [isLiked, setIsLiked] = useState();

  const handleLinkClick = (searchTag) => {
    const searchQuery = searchTag;
    const encodedQuery = encodeURIComponent(searchQuery);
    const googleSearchUrl = `https://www.google.com/search?q=${encodedQuery}`;
    window.open(googleSearchUrl, "_blank");
  };

  const queryClient = useQueryClient();
  const { mutate } = useMutation((id) => likeUnlike({ graphId: id }), {
    onSuccess: (res) => {
      if (res) {
        message.success(res?.message);
        // The Liked Keywords page keeps its own cached list; mark it out of date.
        queryClient.invalidateQueries("keywordTracking");
        if (refetch) refetch();
      }
    },
  });

  const handleClick = (id) => {
    setIsLiked(!isLiked);
    mutate(id);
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

  const columns = [
    {
      title: "Keyword",
      dataIndex: "keyword",
      key: "keyword",
      sorter: (a, b) => a.keyword.localeCompare(b.keyword),
      align: "center",
      render: (_, text) => (
        <div
          className={
            text?.trending
              ? "bg-[#1F2937] rounded-full px-4 py-[2px] font-semibold text-white text-center"
              : "bg-[#ececec6b] rounded-full px-4 py-[2px] font-semibold text-black text-center"
          }
        >
          <div>{text?.keyword}</div>
        </div>
      ),
    },
    // {
    //   title: "Tag",
    //   dataIndex: "tag",
    //   key: "tag",
    //   sorter: (a, b) => a.tag.localeCompare(b.tag),
    //   align: "center",
    //   render: (text) => (
    // eslint-disable-next-line max-len
    //     <div className="bg-[#93DFC05b] rounded-full px-4 py-[2px] font-semibold text-[#4FCE9A] text-center">
    //       <div>{text}</div>
    //     </div>
    //   ),
    // },
    {
      title: "Chart",
      dataIndex: "chart",
      key: "chart",
      align: "center",
      render: (text) => {
        const transformedData = text?.MonthlySearches?.map((i) => ({
          name: getMonthName(i.month),
          uv: parseInt(i.searchVolume),
          year: i.year,
        }));

        return (
          <LineChart
            width={200}
            height={100}
            data={transformedData}
            margin={{
              top: 20,
              right: 60,
              left: 60,
              bottom: 20,
            }}
          >
            <Tooltip
              // eslint-disable-next-line react/no-unstable-nested-components
              labelFormatter={(value, sv) => (
                <span className="text-[black]">
                  <span>
                    {value} {sv[0] && sv[0]?.payload?.year}
                  </span>
                  <br />
                  <span>{sv[0] && sv[0]?.payload?.uv}</span>
                </span>
              )}
              formatter={(value) => value}
            />
            <Line
              type="monotone"
              dataKey="uv"
              name="SV"
              dot={false}
              strokeWidth={2}
              stroke="#1F2937"
            />
          </LineChart>
        );
      },
    },
    {
      title: "YoY Growth",
      dataIndex: "yoy",
      key: "yoy",
      align: "center",
      sorter: (a, b) => {
        const yoyGrowthA = parseFloat(a?.yoy) || 0;
        const yoyGrowthB = parseFloat(b?.yoy) || 0;
        return yoyGrowthA - yoyGrowthB;
      },
      render: (text) => (
        <div className="bg-[#4180FF3b] rounded-full px-2 py-[2px] font-semibold text-[#4180FF] text-center">
          <div>
            {text}
            % &nbsp;
            <UpCircleFilled />
          </div>
        </div>
      ),
    },
    {
      title: "Search Volume",
      dataIndex: "searchVolume",
      key: "searchVolume",
      align: "center",
      sorter: (a, b) => {
        const searchVolumeA = a?.searchVolume?.toString() || "";
        const searchVolumeB = b?.searchVolume?.toString() || "";
        return searchVolumeA.localeCompare(searchVolumeB);
      },
    },
    {
      title: "Cost per Click",
      dataIndex: "costPerClick",
      key: "costPerClick",
      align: "center",
      sorter: (a, b) => a.costPerClick.localeCompare(b.costPerClick),
      render: (text) => (
        <>{text !== "null" ? <div>${text}</div> : <div>--</div>}</>
      ),
    },
    {
      title: "Competition",
      dataIndex: "competition",
      key: "competition",
      align: "center",
      sorter: (a, b) => a.competition.localeCompare(b.competition),
      render: (text) => (
        <>
          {parseFloat(text) >= 0.0 && parseFloat(text) <= 0.3333 ? (
            <span>LOW</span>
          ) : parseFloat(text) >= 0.3333 && parseFloat(text) <= 0.6667 ? (
            <span>MEDIUM</span>
          ) : (
            <span>HIGH</span>
          )}
        </>
      ),
    },
    {
      title: "",
      dataIndex: "icon",
      key: "icon",
      align: "center",
      render: (text) => (
        <div className="flex justify-between items-center">
          <GoogleOutlined
            className="text-[18px] cursor-pointer !text-[#728390] mr-2 ml-1"
            onClick={() => handleLinkClick(text?.keyword)}
          />
          {(text?.Like || text?.Likes)?.length > 0 ? (
            <HeartFilled
              onClick={() => handleClick(text?.id)}
              className="text-[18px] cursor-pointer !text-[#FF0000]"
            />
          ) : (
            <HeartOutlined
              className="text-[18px] cursor-pointer !text-[#728390] "
              onClick={() => handleClick(text?.id)}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <Table
      className="w-full px-5 py-5"
      pagination={false}
      columns={columns}
      dataSource={data?.map((item) => ({
        key: item?.id,
        id: item?.id,
        keyword: item?.keyword,
        tag: item?.tagName,
        yoy: item?.volumeGrowth ? item?.volumeGrowth?.toFixed(2) : 0,
        searchVolume: item?.searchVolume,
        costPerClick: item?.cpc,
        competition: item?.competition,
        icon: item,
        chart: item,
        trending: item?.trending,
      }))}
    />
  );
}

export default TrendDataBaseTable;
