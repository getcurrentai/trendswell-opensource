// Web research Claude did with its own web search and saved in TrendSwell
// through the Claude add-on: its summary, the searches it ran, the keywords
// it found and the web pages it used.
import React from "react";
import { Card, Empty, Spin, Tag, Typography, message } from "antd";
import { useQuery } from "react-query";
import dayjs from "dayjs";
import PageTitle from "../Shared/PageTitle/PageTitle";
import { getResearch } from "../../services/history";

const { Paragraph, Text, Title } = Typography;

function WebResearch({ historyId }) {
  const { data, isLoading } = useQuery(
    ["webResearch", historyId],
    () => getResearch({ historyId }),
    {
      enabled: !!historyId,
      onError: (error) => {
        message.error(
          error?.response?.data?.message || "The research could not be loaded."
        );
      },
    }
  );
  const research = data?.research;

  return (
    <div className="my-[50px] px-[40px]">
      <PageTitle title="Web Research" />
      <Spin spinning={isLoading}>
        {research && (
          <div className="flex flex-col gap-6 mt-6">
            <Card className="rounded-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <Title level={3} className="!mb-0">
                  {research.topic}
                </Title>
                <Tag color="purple">from Claude</Tag>
              </div>
              <Text type="secondary">
                {dayjs(research.createdAt).format("MM-DD-YYYY")}
                {research.location ? ` · ${research.location}` : ""}
                {` · ${research.queries.length} web searches · ${research.sources.length} sources · ${research.keywords.length} keywords`}
              </Text>
              {research.summary && (
                <Paragraph className="!mt-4 !mb-0 text-[15px] whitespace-pre-line">
                  {research.summary}
                </Paragraph>
              )}
            </Card>

            {research.queries.length > 0 && (
              <Card className="rounded-2xl" title="What Claude searched for">
                <div className="flex flex-wrap gap-2">
                  {research.queries.map((query) => (
                    <Tag key={query} className="text-[14px] py-1 px-3">
                      {query}
                    </Tag>
                  ))}
                </div>
              </Card>
            )}

            {research.keywords.length > 0 && (
              <Card className="rounded-2xl" title="Keywords and topics">
                <ul className="flex flex-col gap-2">
                  {research.keywords.map((item) => (
                    <li key={item.keyword}>
                      <Text strong>{item.keyword}</Text>
                      {item.note && <Text type="secondary">{` — ${item.note}`}</Text>}
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card className="rounded-2xl" title="Sources">
              {research.sources.length === 0 ? (
                <Empty description="No web pages were saved" />
              ) : (
                <ol className="flex flex-col gap-4 list-decimal ml-5">
                  {research.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#4180FF] font-[500]"
                      >
                        {source.title || source.url}
                      </a>
                      <div>
                        <Text type="secondary" className="text-[12px] break-all">
                          {source.url}
                        </Text>
                      </div>
                      {source.snippet && (
                        <Paragraph className="!mb-0 text-gray-700">
                          {source.snippet}
                        </Paragraph>
                      )}
                      {source.query && (
                        <Text type="secondary" className="text-[12px]">
                          {`Found with: ${source.query}`}
                        </Text>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
      </Spin>
    </div>
  );
}

export default WebResearch;
