/* eslint-disable react/jsx-curly-newline */
/* eslint-disable comma-dangle */
/* eslint-disable operator-linebreak */
/* eslint-disable no-confusing-arrow */
/* eslint-disable implicit-arrow-linebreak */
/* eslint-disable react/no-unstable-nested-components */
import React, { useState } from "react";
import { Table, Tag, message } from "antd";
import { DownOutlined, UpOutlined } from "@ant-design/icons";
import { useInfiniteQuery } from "react-query";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import PageTitle from "../Shared/PageTitle/PageTitle";
import { gettingHistoryKeywords } from "../../services/history";
import ExpandedRow from "./ExpandedRow";

function SearchHistoryTable() {
  const router = useRouter();
  const [take, setTake] = useState(10);
  const [skip, setSkip] = useState(0);

  const {
    data: historyKeywords,
    isLoading: historyKeywordIsLoading,
    isRefetching,
  } = useInfiniteQuery(
    ["historyKeywords", skip],
    () =>
      gettingHistoryKeywords({
        take,
        skip,
      }),
    {
      onError: (error) => {
        if (axios.isAxiosError(error)) {
          message.error(error?.response?.data.message);
        }
      },
      keepPreviousData: true,
      getNextPageParam: (lastPage) => lastPage.nextFrom,
      staleTime: Infinity,
    }
  );

  const flattedData = historyKeywords?.pages.map((val) => val?.history).flat();

  const handlePagenation = (page, pagesize) => {
    setSkip(take * (page - 1));
    setTake(pagesize || 10);
  };

  const columns = [
    {
      title: "Search",
      dataIndex: "search",
      key: "search",
      width: 250,
      sorter: (a, b) => a.search.localeCompare(b.search),
      render: (text, record) => (
        <div
          className="cursor-pointer"
          onClick={() =>
            router.push(`/result-research?historyId=${record.key}`)
          }
        >
          {record.search}
          {record.goal === "Claude" && (
            <Tag color="purple" className="ml-2">
              {record.kind === "web" ? "web research from Claude" : "from Claude"}
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      sorter: (a, b) => new Date(a.date) - new Date(b.date),
    },
    // {
    //   title: "Topic",
    //   dataIndex: "topic",
    //   key: "topic",
    //   sorter: (a, b) => {
    //     if (a.topic && b.topic) {
    //       return a.topic.localeCompare(b.topic);
    //     }
    //     return 0;
    //   },
    // },
    {
      title: "Region",
      dataIndex: "region",
      key: "region",
      sorter: (a, b) => a.region.localeCompare(b.region),
    },
    {
      title: "Model",
      dataIndex: "aiModel",
      key: "aiModel",
      sorter: (a, b) => a.aiModel.localeCompare(b.aiModel),
    },
    {
      title: "Model Strength",
      dataIndex: "strength",
      key: "strength",
      sorter: (a, b) => a.strength.localeCompare(b.strength),
    },
  ];

  return (
    <div>
      <div className="flex justify-start items-center flex-col mb-[20px] w-full px-[60px]  mt-[40px]">
        <div className="flex justify-start items-center w-full">
          <PageTitle title="Research History" />
        </div>
        <div className="flex justify-start items-center text-[16px] font-[500] text-[#939393d3] leading-normal w-full ">
          Review your previous research requests
        </div>
      </div>
      <div className="flex justify-center items-center w-full px-[20px] ">
        <Table
          columns={columns}
          expandable={{
            expandedRowRender: (record) => (
              <p style={{ margin: 0 }}>
                <ExpandedRow historyId={record?.key}  />
              </p>
            ),
            // web research has no keyword chart to show here
            rowExpandable: (record) =>
              record.search !== "Not Expandable" && record.kind !== "web",
            expandIconColumnIndex: columns.length,
            expandIcon: ({ expanded, onExpand, record }) =>
              expanded ? (
                <UpOutlined onClick={(e) => onExpand(record, e)} />
              ) : (
                <DownOutlined onClick={(e) => onExpand(record, e)} />
              ),
          }}
          dataSource={flattedData?.map((item) => ({
            key: item?.id,
            graphId: item?.graph?.id,
            action: item?.id,
            search: item?.searchKeyword,
            date: item?.createdAt
              ? dayjs(item?.createdAt).format("MM-DD-YYYY")
              : "N/A",
            topic: item?.graph?.tagName,
            goal: item?.goal ? item?.goal : "N/A",
            kind: item?.kind,
            region: item?.region ? item?.region : "N/A",
            strength: item?.aiStrength ? item?.aiStrength : "N/A",
            result: item,
            aiModel: item?.aiModel,
          }))}
          style={{ width: "100%" }}
          pagination={{
            pageSize: 10,
            total: historyKeywords?.pages[0]?.count || 0,
            showTitle: true,
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} items`,
            itemRender: (current, type, originalElement) => {
              if (type === "page") {
                return <span>{current}</span>;
              }
              return originalElement;
            },
            showSizeChanger: false,
            onChange: handlePagenation,
          }}
          loading={historyKeywordIsLoading || isRefetching}
        />
      </div>
    </div>
  );
}

export default SearchHistoryTable;
