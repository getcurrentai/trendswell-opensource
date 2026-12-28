/* eslint-disable react/no-unstable-nested-components */
/* eslint-disable react/jsx-one-expression-per-line */
/* eslint-disable comma-dangle */
/* eslint-disable react/jsx-curly-newline */
/* eslint-disable implicit-arrow-linebreak */
import React from "react";
import { Col, Row, Image, Spin, message } from "antd";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useRouter } from "next/router";
import { useQuery } from "react-query";
import axios from "axios";
import { gettingHistoryResult } from "../../services/history";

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

function ExpandedRow({ historyId }) {
  const router = useRouter();

  const { data: response, isLoading: resultLoading } = useQuery(
    ["historyResult", historyId],
    () =>
      gettingHistoryResult({
        historyId,
      }),
    {
      onError: (error) => {
        if (axios.isAxiosError(error)) {
          message.error(error?.response?.data.message);
        }
      },
    }
  );

const result = response?.history;

  const transformedData = result?.graph?.MonthlySearches?.map((i) => ({
    name: getMonthName(i.month),
    uv: parseInt(i.searchVolume),
    year: i.year,
  }));

  const uniqueYears = [
    ...new Set(transformedData?.map((dataPoint) => dataPoint.year)),
  ];

  return (
    <Spin spinning={resultLoading}>
      <Row style={resultLoading ? {display: 'hidden'}: {}} gutter={[32, 8]} className="flex justify-center items-center">
        <Col xxl={5} xl={5} lg={5} md={5} sm={12} xs={24}>
          <div
            onClick={() =>
              router.push(`/result-research?historyId=${historyId}`)
            }
            className="flex flex-col items-end  cursor-pointer justify-end w-full px-4 gap-y-4"
          >
            <div
              style={{ border: "1px solid #EEF1F4" }}
              className="rounded-[16px] px-6 py-3 bg-white flex flex-col justify-center items-center w-full h-full"
            >
              <div className="flex justify-center items-center">
                <Image
                  alt=""
                  src="/Assets/Images/result.png"
                  width={20}
                  height={20}
                  preview={false}
                />
                <div>
                  <div className="text-[#545F71] font-semibold ml-2">
                    Results
                  </div>
                </div>
              </div>
              <div className="text-[#030303] font-bold text-[24px]">
                {result?.totalGraphs}
              </div>
            </div>
            <div
              onClick={(e) => {
                // keep the click from also triggering the Results link above
                e.stopPropagation();
                router.push(
                  `/result-research?historyId=${historyId}&trends=${true}`
                );
              }}
              style={{ border: "1px solid #EEF1F4" }}
              className="rounded-[16px] px-6 py-3 cursor-pointer bg-white flex flex-col justify-center items-center w-full h-full"
            >
              <div className="flex justify-center items-center">
                <Image
                  alt=""
                  src="/Assets/Images/chart-2.svg"
                  width={20}
                  height={20}
                  preview={false}
                />
                <div>
                  <div className="text-[#545F71] font-semibold ml-2">
                    Trends
                  </div>
                </div>
              </div>
              <div className="text-[#030303] font-bold text-[24px]">
                {result?.trendingGraphs}
              </div>
            </div>
          </div>
        </Col>
        <Col xxl={19} xl={19} lg={19} md={19} sm={12} xs={24}>
          <div className="w-full">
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
                    stroke="black"
                    fill="#F3F7FF"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Col>
      </Row>
    </Spin>
  );
}

export default ExpandedRow;
