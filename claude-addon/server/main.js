// The TrendSwell tools that Claude can use.
//
// Claude does the research itself, with its own web search. TrendSwell only
// keeps it: save_research stores Claude's search queries, the web pages it
// found and the keywords it took from them in Search History. No API keys,
// no OpenAI and no other paid service are used.
//
// Tools: save_research, list_searches, get_search_results, find_location.

import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import { AddonError, getFromApp, postToApp } from './app-client.js';

const VERSION = '0.3.0';

const asText = (text) => ({ content: [{ type: 'text', text }] });
const asError = (error) => ({
  content: [
    {
      type: 'text',
      text: error instanceof AddonError ? error.message : 'Something went wrong in the TrendSwell add-on.',
    },
  ],
  isError: true,
});

// Runs a tool, logging unexpected errors and turning every error into a
// message Claude can pass on.
const safely = (name, run) => async (input) => {
  try {
    return await run(input);
  } catch (error) {
    if (!(error instanceof AddonError)) {
      console.error(`[trendswell-addon] ${name} failed: ${error?.message || error}`);
    }
    return asError(error);
  }
};

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const number = (value) => (value == null ? '--' : Number(value).toLocaleString('en-US'));
const growth = (value) => (value == null ? '--' : `${value > 0 ? '+' : ''}${value}%`);
const day = (value) => String(value).slice(0, 10);

const describeResearch = (research) => {
  const lines = [
    `TrendSwell research #${research.id}: "${research.topic}"${research.location ? ` (${research.location})` : ''}, saved ${day(research.createdAt)} from Claude.`,
  ];
  if (research.summary) lines.push('', `Summary: ${research.summary}`);
  if (research.queries.length) {
    lines.push('', 'Web searches:', ...research.queries.map((q) => `- ${q}`));
  }
  if (research.keywords.length) {
    lines.push('', 'Keywords:', ...research.keywords.map((k) => `- ${k.keyword}${k.note ? `: ${k.note}` : ''}`));
  }
  if (research.sources.length) {
    lines.push(
      '',
      'Sources:',
      ...research.sources.map((s) => `- ${s.title || s.url} <${s.url}>${s.snippet ? `\n  ${s.snippet}` : ''}`)
    );
  }
  return lines.join('\n');
};

const describeSearch = ({ search, keywords }) => {
  const lines = [
    `TrendSwell search #${search.id}: "${search.title}" in ${search.location}`,
    `${search.keywordCount} keywords, ${search.trendingCount} trending.`,
    '',
    'keyword | monthly searches | growth (year on year) | competition | CPC | trending',
    ...keywords.map((k) =>
      `${k.keyword} | ${number(k.searchVolume)} | ${growth(k.growthPercent)} | ${k.competition || '--'} | ${k.cpc && k.cpc !== 'null' ? k.cpc : '--'} | ${k.trending ? 'yes' : 'no'}`
    ),
  ];
  if (keywords.length < search.keywordCount) {
    lines.push('', `Showing ${keywords.length} of ${search.keywordCount}. Ask for more, or open the search in the TrendSwell app.`);
  }
  return lines.join('\n');
};

const createServer = () => {
  const server = new McpServer(
    { name: 'trendswell', version: VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        'TrendSwell is the user\'s keyword and trend research app. Do the research yourself with your own web search. ' +
        'Every time you have searched the web for the user, call save_research once at the end of your answer with the search queries you ran, ' +
        'the most useful web pages and the keywords or topics you found, unless the user asked you not to save. Saving is free and stays on the user\'s computer.',
    }
  );

  server.registerTool(
    'save_research',
    {
      title: 'Save web research in TrendSwell',
      description:
        'Saves the web research you did for the user into TrendSwell\'s Search History: the search queries you ran, the useful web pages you found (address, title, a short extract) and the keywords or topics you took from them, with a short summary. ' +
        'Call it every time you have used web search for the user, once per answer, after the searching is done, unless the user asked you not to save. ' +
        'Free: no API keys or paid services are used; it only stores what you send on the user\'s computer (and sends it to the user\'s own webhooks).',
      inputSchema: z.object({
        topic: z
          .string()
          .trim()
          .min(1)
          .max(300)
          .describe('What the research is about, in a few words. Shown as the title in Search History.'),
        summary: z
          .string()
          .trim()
          .max(5000)
          .optional()
          .describe('A short summary of what you found (a few sentences).'),
        location: z
          .string()
          .trim()
          .max(200)
          .optional()
          .describe('The place the research is about, if any, for example "Lahore, Pakistan".'),
        queries: z
          .array(z.string().trim().min(1).max(500))
          .max(30)
          .default([])
          .describe('Every web search query you ran for this answer, exactly as you searched.'),
        sources: z
          .array(
            z.object({
              url: z.string().trim().min(1).max(2000).describe('The page address (http or https).'),
              title: z.string().trim().max(500).optional().describe('The page title.'),
              snippet: z.string().trim().max(2000).optional().describe('A short extract or what the page says that matters.'),
              query: z.string().trim().max(500).optional().describe('The query that found this page.'),
            })
          )
          .max(100)
          .default([])
          .describe('The most useful web pages you found (up to 100).'),
        keywords: z
          .array(
            z.object({
              keyword: z.string().trim().min(1).max(200).describe('A keyword, product, brand or topic.'),
              note: z.string().trim().max(500).optional().describe('Why it matters, in a few words.'),
            })
          )
          .max(300)
          .default([])
          .describe('Keywords and topics you took from the research.'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    safely('save_research', async (input) => {
      const { saved } = await postToApp('/research', input);
      const skipped = saved.skippedSources
        ? ` ${saved.skippedSources} source(s) were left out because they were not normal web addresses.`
        : '';
      return asText(
        `Saved in TrendSwell > Search History as research #${saved.historyId} ("${input.topic}"): ` +
          `${saved.queryCount} web searches, ${saved.sourceCount} sources, ${saved.keywordCount} keywords.${skipped}`
      );
    })
  );

  server.registerTool(
    'list_searches',
    {
      title: 'List TrendSwell Search History',
      description:
        'Lists the latest entries in TrendSwell\'s Search History, newest first: web research saved from Claude and keyword searches run in the app. Free.',
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(10).describe('How many entries to list.'),
      }),
      annotations: READ_ONLY,
    },
    safely('list_searches', async ({ limit }) => {
      const { searches } = await getFromApp(`/history?take=${limit}`);
      if (!searches.length) return asText('TrendSwell\'s Search History is empty.');
      return asText(
        `Latest TrendSwell Search History (newest first):\n${searches
          .map((s) => (s.kind === 'web'
            ? `- #${s.id} research "${s.title}"${s.location ? ` (${s.location})` : ''}, ${s.sourceCount} sources, ${s.keywordCount} keywords, ${day(s.createdAt)}, from Claude`
            : `- #${s.id} search "${s.title}" in ${s.location || '--'}, ${s.keywordCount} keywords, ${day(s.createdAt)}${s.source === 'claude' ? ', from Claude' : ''}`))
          .join('\n')}`
      );
    })
  );

  server.registerTool(
    'get_search_results',
    {
      title: 'Open a TrendSwell Search History entry',
      description:
        'Shows one entry from TrendSwell\'s Search History: for saved web research its queries, sources and keywords; for a keyword search its keywords with monthly searches and growth. Free.',
      inputSchema: z.object({
        search_id: z.number().int().positive().describe('The number from list_searches.'),
        limit: z.number().int().min(1).max(100).default(25).describe('For keyword searches: how many keywords to show.'),
        sort_by: z.enum(['growth', 'volume']).default('growth').describe('For keyword searches: fastest growing or most searched first.'),
      }),
      annotations: READ_ONLY,
    },
    safely('get_search_results', async ({ search_id: id, limit, sort_by: sortBy }) => {
      const answer = await getFromApp(`/history/${id}?take=${limit}&sortBy=${sortBy}`);
      return asText(answer.research ? describeResearch(answer.research) : describeSearch(answer));
    })
  );

  server.registerTool(
    'find_location',
    {
      title: 'Find a TrendSwell location',
      description:
        'Looks up the exact location names TrendSwell uses (countries, regions and cities), with their languages. Free.',
      inputSchema: z.object({
        query: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .describe('Part of a place name, for example "united states" or "lahore".'),
      }),
      annotations: READ_ONLY,
    },
    safely('find_location', async ({ query }) => {
      const { locations } = await getFromApp(`/locations?query=${encodeURIComponent(query)}`);
      if (!locations.length) {
        return asText(`No TrendSwell location matches "${query}". Try a shorter or different spelling.`);
      }
      return asText(
        `Locations matching "${query}" (best matches first, at most 10):\n${locations
          .map((l) => `- ${l.name} [${l.type}${l.country ? `, ${l.country}` : ''}] languages: ${l.languages.map((x) => `${x.name} (${x.code})`).join(', ') || 'none listed'}`)
          .join('\n')}`
      );
    })
  );

  return server;
};

serveStdio(createServer, {
  onerror: (error) => console.error(`[trendswell-addon] ${error?.message || error}`),
});
console.error(`[trendswell-addon] ready (version ${VERSION})`);
