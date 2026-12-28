import {
  Alert, Button, Card, Input, Popconfirm, Space, Switch, Typography, message,
} from 'antd';
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import {
  getAddonStatus, enableAddon, disableAddon, makeNewAddonKey,
} from '../../services/claudeAddon';

const { Title, Text, Paragraph } = Typography;
const QUERY_KEY = 'claude-addon';

function NewKey({ value, onDone }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      message.success('Add-on key copied');
    } catch (error) {
      message.info('Select the key and copy it with Cmd+C (Ctrl+C on Windows).');
    }
  };
  return (
    <Alert
      type="warning"
      showIcon
      className="mb-6"
      message="Copy your add-on key now. It is shown only once."
      description={(
        <div className="mt-2">
          <Space.Compact className="w-full">
            <Input readOnly value={value} className="font-mono" onFocus={(e) => e.target.select()} />
            <Button type="primary" className="!bg-[#4180FF]" onClick={copy}>Copy</Button>
          </Space.Compact>
          <Paragraph className="!mt-3 !mb-2">
            Paste it into Claude Desktop when you install the TrendSwell add-on
            (see the steps below). TrendSwell does not keep a copy: if you lose
            it, make a new key.
          </Paragraph>
          <Button onClick={onDone}>I have copied it</Button>
        </div>
      )}
    />
  );
}

function ClaudeAddon() {
  const queryClient = useQueryClient();
  // only ever held in this page's memory, never saved
  const [newKey, setNewKey] = useState(null);

  const { data, isLoading } = useQuery(QUERY_KEY, getAddonStatus, {
    onError: () => message.error('Failed to load the add-on settings'),
  });
  const addon = data?.addon;

  const showError = (error) => message.error(
    error?.response?.data?.message || 'Something went wrong. Please try again.',
  );
  const onAnswer = (response) => {
    queryClient.setQueryData(QUERY_KEY, { addon: response.addon });
    if (response.key) setNewKey(response.key);
  };

  const { mutate: turnOn, isLoading: turningOn } = useMutation(enableAddon, {
    onSuccess: onAnswer,
    onError: showError,
  });
  const { mutate: turnOff, isLoading: turningOff } = useMutation(disableAddon, {
    onSuccess: (response) => {
      onAnswer(response);
      setNewKey(null);
    },
    onError: showError,
  });
  const { mutate: renewKey, isLoading: renewing } = useMutation(makeNewAddonKey, {
    onSuccess: (response) => {
      onAnswer(response);
      message.success('New key made. The old key no longer works.');
    },
    onError: showError,
  });

  return (
    <Card className="w-full shadow-lg rounded-2xl p-6" loading={isLoading}>
      <Title level={2} className="text-gray-800 mb-2">Claude add-on</Title>
      <Paragraph className="text-gray-600">
        Keep Claude&apos;s web research in TrendSwell. When Claude searches the
        web for you in Claude Desktop, it saves what it searched for, the
        useful web pages and the keywords it found in <b>Search History</b>
        (marked &quot;web research from Claude&quot;), and sends them to your
        webhooks. Claude can also read your Search History.
      </Paragraph>
      <Paragraph className="text-gray-600">
        This uses no API keys and costs nothing in TrendSwell: Claude does the
        searching itself. Claude cannot see or change your API keys or
        webhooks, and it cannot delete anything.
      </Paragraph>

      <div className="flex items-center gap-4 mb-6">
        <Switch
          checked={!!addon?.enabled}
          loading={turningOn || turningOff}
          checkedChildren="On"
          unCheckedChildren="Off"
          onChange={(checked) => (checked ? turnOn() : turnOff())}
        />
        <Text strong>
          {addon?.enabled ? 'The Claude add-on can use TrendSwell' : 'The Claude add-on is switched off'}
        </Text>
      </div>

      {newKey && <NewKey value={newKey} onDone={() => setNewKey(null)} />}

      {addon?.enabled && !newKey && (
        <div className="mb-6 flex items-center gap-4 flex-wrap">
          <Text>
            Add-on key ending in
            {' '}
            <Text code>{addon.keyHint}</Text>
          </Text>
          <Popconfirm
            title="Make a new add-on key?"
            description="The current key stops working at once. You will need to paste the new one into Claude Desktop."
            okText="Make new key"
            onConfirm={() => renewKey()}
          >
            <Button loading={renewing}>Make a new key</Button>
          </Popconfirm>
        </div>
      )}

      <div className="bg-blue-50 p-6 rounded-xl mb-6">
        <Title level={5} className="!mt-0">How to set it up</Title>
        <ol className="list-decimal ml-5 text-gray-700 space-y-1">
          <li>Switch the add-on on above and copy the add-on key.</li>
          <li>Get the <b>TrendSwell.mcpb</b> file from the TrendSwell releases page and open it. Claude Desktop shows an install window.</li>
          <li>When Claude Desktop asks for the <b>TrendSwell add-on key</b>, paste the key.</li>
          <li>Keep TrendSwell open while you use the add-on in Claude.</li>
        </ol>
      </div>

      <Text type="secondary">
        Switching the add-on off stops Claude from using TrendSwell straight
        away. Making a new key does the same for the old key.
      </Text>
    </Card>
  );
}

export default ClaudeAddon;
