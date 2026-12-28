import React, { useEffect, useState } from "react";
import {
  Col, Row, Spin, message,
} from "antd";
import { RightSquareFilled } from "@ant-design/icons";
import { useQuery } from "react-query";
import { useRouter } from "next/router";
import ChartCard from "../Shared/ChartCard/ChartCard";
import { getkeywordTracking } from "../../services/likeunlike";

function Graph() {
  const router = useRouter();

  const { data, isLoading } = useQuery(
    ["keywordTracking"],
    () => getkeywordTracking({ skip: 0, take: 3 }),
    {
      onError: (error) => {
        message.error(error?.response?.data?.message);
      },
    },
  );

  const [alteredGraph, setAlteredGraph] = useState(
    data?.graphs?.map((graph) => ({
      ...graph,
      liked: true,
    })),
  );

  useEffect(() => {
    setAlteredGraph(
      data?.graphs?.map((graph) => ({
        ...graph,
        liked: true,
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return (
    <Spin size="large" spinning={isLoading}>
      <div className="w-full h-full flex items-center justify-center flex-col">
        <Row className="w-full h-full" gutter={[24, 8]}>
          {alteredGraph
            ?.filter((graph) => graph?.liked)
            ?.map(
              (item, index) => index < 3 && (
              <Col
                key={index}
                className="w-full"
                sm={24}
                xs={24}
                md={12}
                lg={12}
                xl={8}
                xxl={8}
              >
                <ChartCard item={item} />
              </Col>
              ),
            )}
        </Row>
        <div className="flex items-center justify-center mt-10 cursor-pointer w-full">
          <div
            className="px-6 py-2 text-[black] font-medium border-solid border-[1px] border-[black] w-fit rounded-[11px]"
            onClick={() => router.push("/favorited-trend")}
          >
            <RightSquareFilled />
            &nbsp; View All
          </div>
        </div>
      </div>
    </Spin>
  );
}

export default Graph;
