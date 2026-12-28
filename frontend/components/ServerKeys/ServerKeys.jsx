import {
  Button, Form, Input, Card, message, Typography, Divider, Space, Radio, Alert, Popconfirm, Tag,
} from 'antd';
import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { userKeysService } from '../../services/userkeys.services';

const { Title, Text, Link } = Typography;

function SectionTitle({
  title, description, link, linkText,
}) {
  return (
    <div className="mb-6">
      <Title level={4} className="text-gray-800 mb-2">{title}</Title>
      <Space direction="vertical" size={1} className="mb-2">
        <Text className="text-gray-600">{description}</Text>
        {link && <Link href={link} target="_blank" rel="noreferrer" className="text-blue-500 font-medium">{linkText || "Get your keys here"}</Link>}
      </Space>
      <Divider className="my-4" />
    </div>
  );
}

// Saved keys are never shown again. This line tells the user one is saved.
function SavedHint({ info }) {
  if (!info?.set) return <Text type="secondary">Not saved yet.</Text>;
  return (
    <Space size={6}>
      <Tag color="green">Saved</Tag>
      <Text type="secondary">
        {info.hint && info.hint !== '••••' ? `Ends in ${info.hint.replace(/•/g, '')}. ` : ''}
        Leave empty to keep it, or type a new one to replace it.
      </Text>
    </Space>
  );
}

function ServerKeys() {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const [aiProvider, setAiProvider] = useState('openai');

  const { isLoading: isLoadingKeys, data: userKeys } = useQuery(
    'userKeys',
    userKeysService.getUserKeys,
    {
      onError: () => {
        message.error('Failed to load your key settings');
      },
    },
  );

  const clearSecretFields = () => {
    form.setFieldsValue({
      openai: '',
      openrouter: '',
      dataSeoUsername: '',
      dataSeoPassword: '',
      rapidApiKey: '',
    });
  };

  const { mutate: saveKeys, isLoading: isSaving } = useMutation(
    userKeysService.saveUserKeys,
    {
      onSuccess: () => {
        message.success('Keys checked and saved');
        clearSecretFields();
        queryClient.invalidateQueries('userKeys');
      },
      onError: (error) => {
        message.error(error?.response?.data?.message || 'Failed to save keys');
      },
    },
  );

  const { mutate: removeKeys, isLoading: isRemoving } = useMutation(
    userKeysService.removeAllKeys,
    {
      onSuccess: () => {
        message.success('All saved keys were removed from this computer');
        clearSecretFields();
        form.setFieldsValue({ openaiOrg: '' });
        queryClient.invalidateQueries('userKeys');
      },
      onError: (error) => {
        message.error(error?.response?.data?.message || 'Failed to remove keys');
      },
    },
  );

  useEffect(() => {
    if (userKeys) {
      const provider = userKeys.aiProvider || 'openai';
      setAiProvider(provider);
      form.setFieldsValue({
        aiProvider: provider,
        openaiOrg: userKeys.openaiOrg || '',
      });
    }
  }, [userKeys, form]);

  const anySaved = !!userKeys && [
    userKeys.openai, userKeys.openrouter, userKeys.dataSeoUsername,
    userKeys.dataSeoPassword, userKeys.rapidApiKey,
  ].some((item) => item?.set);

  return (
    <Card className="w-full h-full shadow-lg rounded-2xl p-6">
      <Title level={2} className="text-gray-800 mb-2">API Keys</Title>
      <Text className="text-gray-600">
        TrendSwell runs on your own accounts. Your keys are encrypted and stored
        only on this computer. After saving they are never shown again, here or
        anywhere else.
      </Text>

      {!isLoadingKeys && userKeys?.missing?.length > 0 && (
        <Alert
          className="mt-4"
          type="warning"
          showIcon
          message={`Still needed before you can search: ${userKeys.missing.join(', ')}.`}
        />
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={saveKeys}
        initialValues={{ aiProvider: 'openai' }}
        autoComplete="off"
        className="space-y-8 mt-6"
      >
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-xl">
          <SectionTitle
            title="1. AI Provider"
            description="Choose which AI service creates the keyword ideas."
          />

          <Form.Item name="aiProvider" label="Select AI Provider" required>
            <Radio.Group onChange={(e) => setAiProvider(e.target.value)} className="w-full">
              <Space direction="vertical" size={12} className="w-full">
                <Radio value="openai" className="w-full p-4 border rounded-lg hover:border-blue-400 transition-colors">
                  <div className="ml-2">
                    <Text strong className="text-base">OpenAI</Text>
                    <br />
                    <Text className="text-gray-500 text-sm">Use OpenAI&apos;s GPT models directly</Text>
                  </div>
                </Radio>
                <Radio value="openrouter" className="w-full p-4 border rounded-lg hover:border-purple-400 transition-colors">
                  <div className="ml-2">
                    <Text strong className="text-base">OpenRouter</Text>
                    <br />
                    <Text className="text-gray-500 text-sm">Access multiple AI models through OpenRouter</Text>
                  </div>
                </Radio>
              </Space>
            </Radio.Group>
          </Form.Item>
        </div>

        {aiProvider === 'openai' && (
          <div className="bg-blue-50 p-6 rounded-xl">
            <SectionTitle
              title="2. OpenAI"
              description="Your OpenAI API key. OpenAI charges your account for each search."
              link="https://platform.openai.com/api-keys"
              linkText="Click here to get your OpenAI key"
            />

            <Form.Item
              name="openai"
              label="OpenAI API Key"
              extra={<SavedHint info={userKeys?.openai} />}
            >
              <Input.Password placeholder="sk-..." className="py-2" autoComplete="new-password" />
            </Form.Item>

            <Form.Item
              name="openaiOrg"
              label="OpenAI Organization ID (optional)"
              tooltip="Only needed if your OpenAI account belongs to more than one organization"
            >
              <Input placeholder="org-..." className="py-2" />
            </Form.Item>
          </div>
        )}

        {aiProvider === 'openrouter' && (
          <div className="bg-purple-50 p-6 rounded-xl">
            <SectionTitle
              title="2. OpenRouter"
              description="Your OpenRouter API key. OpenRouter charges your account for each search."
              link="https://openrouter.ai/keys"
              linkText="Click here to get your OpenRouter API key"
            />

            <Form.Item
              name="openrouter"
              label="OpenRouter API Key"
              extra={<SavedHint info={userKeys?.openrouter} />}
            >
              <Input.Password placeholder="sk-or-v1-..." className="py-2" autoComplete="new-password" />
            </Form.Item>
          </div>
        )}

        <div className="bg-green-50 p-6 rounded-xl">
          <SectionTitle
            title="3. DataForSEO"
            description="DataForSEO supplies the search volume numbers for every keyword. Use the API login and API password from your DataForSEO dashboard."
            link="https://app.dataforseo.com/?aff=195528"
            linkText="Click here to set up your DataForSEO account"
          />

          <Form.Item
            name="dataSeoUsername"
            label="DataForSEO API Login"
            extra={<SavedHint info={userKeys?.dataSeoUsername} />}
          >
            <Input placeholder="Enter your DataForSEO API login..." className="py-2" autoComplete="off" />
          </Form.Item>

          <Form.Item
            name="dataSeoPassword"
            label="DataForSEO API Password"
            extra={<SavedHint info={userKeys?.dataSeoPassword} />}
          >
            <Input.Password placeholder="Enter your DataForSEO API password..." className="py-2" autoComplete="new-password" />
          </Form.Item>
        </div>

        <div className="bg-orange-50 p-6 rounded-xl">
          <SectionTitle
            title="4. Long-tail keywords key (required)"
            description={'This key lets TrendSwell collect "long-tail" keywords: the longer, more specific phrases people type into search engines, such as "standing desk for small spaces". It is used when you add niche topics to a search. The key comes from the "Web Search Autocomplete" service on RapidAPI: create a free RapidAPI account, subscribe to that service, and copy your X-RapidAPI-Key here. Searches will not run without it.'}
            link="https://rapidapi.com/letscrape-6bRBa3QguO5/api/web-search-autocomplete"
            linkText="Click here to get your Web Search Autocomplete key on RapidAPI"
          />

          <Form.Item
            name="rapidApiKey"
            label="RapidAPI Key (X-RapidAPI-Key)"
            extra={<SavedHint info={userKeys?.rapidApiKey} />}
          >
            <Input.Password placeholder="Enter your RapidAPI key..." className="py-2" autoComplete="new-password" />
          </Form.Item>
        </div>

        <Form.Item>
          <Space size={12} wrap>
            <Button
              htmlType="submit"
              className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff] py-[20px] px-8"
              loading={isSaving}
              disabled={isLoadingKeys}
              size="large"
            >
              {isSaving ? 'Checking and saving...' : 'Save Keys'}
            </Button>
            {anySaved && (
              <Popconfirm
                title="Remove all saved keys from this computer?"
                okText="Remove"
                okButtonProps={{ danger: true }}
                onConfirm={() => removeKeys()}
              >
                <Button danger size="large" className="py-[20px] px-8 flex justify-center items-center" loading={isRemoving}>
                  Remove all keys
                </Button>
              </Popconfirm>
            )}
          </Space>
        </Form.Item>
      </Form>
    </Card>
  );
}

export default ServerKeys;
