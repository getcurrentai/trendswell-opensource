import {
  Button, Card, Form, Input, Switch, Typography, Space, message, Popconfirm,
  Table, Modal, Tag, Tooltip, Empty,
} from 'antd';
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import dayjs from 'dayjs';
import {
  getWebhooks, addWebhook, updateWebhook, removeWebhook, sendTestWebhook,
} from '../../services/webhooks';

const { Title, Text, Paragraph } = Typography;

const QUERY_KEY = 'webhooks';

function LastDelivery({ webhook }) {
  if (webhook.unreadable) {
    return (
      <Tooltip title="This address can no longer be read on this computer. Remove it and add it again.">
        <Tag color="warning">Needs re-adding</Tag>
      </Tooltip>
    );
  }
  if (!webhook.lastAttemptAt) {
    return <Text type="secondary">Nothing sent yet</Text>;
  }
  const when = dayjs(webhook.lastAttemptAt).format('MMM D, YYYY h:mm A');
  const ok = webhook.lastStatus === 'success';
  return (
    <div>
      <Tag color={ok ? 'success' : 'error'}>{ok ? 'Delivered' : 'Failed'}</Tag>
      <div>
        <Text type="secondary" className="text-[12px]">{when}</Text>
      </div>
      {!ok && webhook.lastMessage && (
        <div>
          <Text type="danger" className="text-[12px]">{webhook.lastMessage}</Text>
        </div>
      )}
    </div>
  );
}

function Webhooks() {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  // null = closed, { id: null } = adding, { id: 3, ... } = editing that one
  const [editing, setEditing] = useState(null);
  const [testingId, setTestingId] = useState(null);

  const { data, isLoading } = useQuery(QUERY_KEY, getWebhooks, {
    onError: () => message.error('Failed to load your webhooks'),
  });
  const webhooks = data?.webhooks || [];
  const limit = data?.limit || 10;
  const atLimit = webhooks.length >= limit;

  const showError = (error) => message.error(
    error?.response?.data?.message || 'Something went wrong. Please try again.',
  );
  // every answer from the backend carries the fresh list
  const applyList = (response) => queryClient.setQueryData(QUERY_KEY, {
    webhooks: response.webhooks,
    limit: response.limit,
  });

  const closeForm = () => {
    setEditing(null);
    form.resetFields();
  };

  const { mutate: add, isLoading: isAdding } = useMutation(addWebhook, {
    onSuccess: (response) => {
      message.success('Webhook added');
      applyList(response);
      closeForm();
    },
    onError: showError,
  });

  const { mutate: save, isLoading: isSaving } = useMutation(updateWebhook, {
    onSuccess: (response) => {
      message.success('Webhook saved');
      applyList(response);
      closeForm();
    },
    onError: showError,
  });

  const { mutate: toggle, isLoading: isToggling, variables: toggling } = useMutation(
    updateWebhook,
    { onSuccess: applyList, onError: showError },
  );

  const { mutate: remove } = useMutation(removeWebhook, {
    onSuccess: (response) => {
      message.success('Webhook removed');
      applyList(response);
    },
    onError: showError,
  });

  const { mutate: sendTest } = useMutation(sendTestWebhook, {
    onMutate: (id) => setTestingId(id),
    onSettled: () => setTestingId(null),
    onSuccess: (response) => {
      if (response?.result?.status === 'success') {
        message.success('Test sent. Check your automation.');
      } else {
        message.error(response?.result?.message || 'The test could not be delivered.');
      }
      applyList(response);
    },
    onError: showError,
  });

  const openAdd = () => {
    form.setFieldsValue({ name: '', url: '', enabled: true });
    setEditing({ id: null });
  };
  const openEdit = (webhook) => {
    form.setFieldsValue({
      name: webhook.name,
      url: webhook.url || '',
      enabled: webhook.enabled,
    });
    setEditing(webhook);
  };
  const submit = (values) => {
    const body = {
      name: values.name.trim(),
      url: values.url.trim(),
      enabled: !!values.enabled,
    };
    if (editing?.id) save({ id: editing.id, ...body });
    else add(body);
  };

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 180,
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Address',
      dataIndex: 'url',
      ellipsis: true,
      render: (url) => (url
        ? <Tooltip title={url} placement="topLeft"><span>{url}</span></Tooltip>
        : <Text type="secondary">Cannot be read</Text>),
    },
    {
      title: 'Send results',
      dataIndex: 'enabled',
      width: 120,
      render: (enabled, webhook) => (
        <Switch
          checked={enabled}
          checkedChildren="On"
          unCheckedChildren="Off"
          disabled={webhook.unreadable}
          loading={isToggling && toggling?.id === webhook.id}
          onChange={(checked) => toggle({ id: webhook.id, enabled: checked })}
        />
      ),
    },
    {
      title: 'Last delivery',
      width: 210,
      render: (_, webhook) => <LastDelivery webhook={webhook} />,
    },
    {
      title: '',
      width: 250,
      render: (_, webhook) => (
        <Space size={8}>
          <Button
            onClick={() => sendTest(webhook.id)}
            loading={testingId === webhook.id}
            disabled={webhook.unreadable}
          >
            Send test
          </Button>
          <Button onClick={() => openEdit(webhook)}>Edit</Button>
          <Popconfirm
            title={`Remove "${webhook.name}"?`}
            okText="Remove"
            okButtonProps={{ danger: true }}
            onConfirm={() => remove(webhook.id)}
          >
            <Button danger>Remove</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card className="w-full shadow-lg rounded-2xl p-6" loading={isLoading}>
      <Title level={2} className="text-gray-800 mb-2">Webhooks</Title>
      <Paragraph className="text-gray-600">
        Send the results of every finished search to other tools automatically.
        This works with Zapier, Make, n8n and anything else that can receive a webhook.
        You can add several, for example one for each automation.
      </Paragraph>

      <div className="bg-blue-50 p-6 rounded-xl mb-6">
        <Title level={5} className="!mt-0">How to set it up</Title>
        <ol className="list-decimal ml-5 text-gray-700 space-y-1">
          <li>In Zapier, Make or n8n, create a new automation that starts with a <b>Webhook</b> step (Zapier calls it &quot;Catch Hook&quot;, Make calls it &quot;Custom webhook&quot;).</li>
          <li>Copy the web address that step gives you, press <b>Add webhook</b> below and paste it in.</li>
          <li>Press <b>Send test</b> next to it. Sample results will arrive in your automation so you can build the next steps.</li>
        </ol>
      </div>

      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <Text type="secondary">
          {webhooks.length} of {limit} webhooks used. Every finished search is
          sent to all the ones that are switched on.
        </Text>
        <Tooltip title={atLimit ? `You can have up to ${limit} webhooks. Remove one to add another.` : ''}>
          <Button
            className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff] py-[20px] px-8 disabled:!bg-gray-300"
            size="large"
            onClick={openAdd}
            disabled={atLimit}
          >
            Add webhook
          </Button>
        </Tooltip>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={webhooks}
        pagination={false}
        scroll={{ x: 900 }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description='No webhooks yet. Press "Add webhook" to create your first one.'
            />
          ),
        }}
      />

      <div className="mt-6">
        <Text type="secondary">
          What is sent: the search text and region, plus one entry per keyword
          with its search volume, growth, competition, cost per click and
          whether it is trending. Your API keys are never sent.
        </Text>
      </div>

      <Modal
        title={editing?.id ? 'Edit webhook' : 'Add webhook'}
        open={!!editing}
        onCancel={closeForm}
        onOk={() => form.submit()}
        okText={editing?.id ? 'Save' : 'Add webhook'}
        confirmLoading={isAdding || isSaving}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={submit}
          initialValues={{ name: '', url: '', enabled: true }}
          autoComplete="off"
          className="mt-4"
        >
          <Form.Item
            name="name"
            label="Name"
            rules={[{ required: true, whitespace: true, message: 'Give it a name you will recognise' }]}
            extra="Only for you, for example the automation it belongs to."
          >
            <Input placeholder="Zapier – content ideas" maxLength={60} className="py-2" />
          </Form.Item>

          <Form.Item
            name="url"
            label="Webhook address"
            rules={[{ required: true, whitespace: true, message: 'Paste the webhook address' }]}
            extra="Must start with https://. Plain http:// is only accepted for localhost or 127.0.0.1 (for example n8n running on this computer)."
          >
            <Input placeholder="https://hooks.zapier.com/hooks/catch/..." className="py-2" />
          </Form.Item>

          <Form.Item
            name="enabled"
            label="Send results after every search"
            valuePropName="checked"
            className="!mb-0"
          >
            <Switch checkedChildren="On" unCheckedChildren="Off" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

export default Webhooks;
