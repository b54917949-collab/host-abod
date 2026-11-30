import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  BotInstance,
  BotStatus,
  CreateBotInput,
  EdgeNode,
  EnvVar,
  LogEntry,
} from './src/types/hosting';
import {
  calculatePlanPrice,
  validateBotConfig,
  validateLeadSubmission,
} from './src/utils/hostingLogic';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'bots-store.json');

interface StoreData {
  bots: BotInstance[];
  leads: Array<{
    id: string;
    name: string;
    email: string;
    workload: string;
    createdAt: string;
  }>;
}

const EDGE_NODES: EdgeNode[] = [
  {
    id: 'ruh-1',
    cityAr: 'الرياض',
    countryAr: 'المملكة العربية السعودية',
    code: 'RUH-01',
    latencyMs: 14,
    loadPercent: 38,
    activeBots: 1240,
    nvmePoolTb: 64,
    status: 'operational',
  },
  {
    id: 'dxb-1',
    cityAr: 'دبي',
    countryAr: 'الإمارات العربية المتحدة',
    code: 'DXB-02',
    latencyMs: 18,
    loadPercent: 44,
    activeBots: 980,
    nvmePoolTb: 48,
    status: 'operational',
  },
  {
    id: 'fra-1',
    cityAr: 'فرانكفورت',
    countryAr: 'ألمانيا',
    code: 'FRA-01',
    latencyMs: 36,
    loadPercent: 52,
    activeBots: 2150,
    nvmePoolTb: 96,
    status: 'operational',
  },
  {
    id: 'ams-1',
    cityAr: 'أمستردام',
    countryAr: 'هولندا',
    code: 'AMS-01',
    latencyMs: 41,
    loadPercent: 29,
    activeBots: 860,
    nvmePoolTb: 48,
    status: 'operational',
  },
  {
    id: 'sin-1',
    cityAr: 'سنغافورة',
    countryAr: 'سنغافورة',
    code: 'SIN-01',
    latencyMs: 68,
    loadPercent: 71,
    activeBots: 1520,
    nvmePoolTb: 64,
    status: 'high-load',
  },
];

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function makeLog(level: LogEntry['level'], message: string): LogEntry {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowTimeStr(),
    level,
    message,
  };
}

function getInitialStore(): StoreData {
  const seedBots: BotInstance[] = [
    {
      id: 'bot-madar-shield',
      name: 'درع الحماية والإدارة',
      platform: 'discord',
      runtime: 'nodejs-22',
      regionId: 'ruh-1',
      status: 'running',
      spec: {
        vcpu: 2,
        ramGb: 4,
        nvmeGb: 40,
        dedicatedIp: true,
        autoScale: true,
      },
      cpuUsagePercent: 27,
      ramUsedMb: 1180,
      uptimeSeconds: 412800,
      entryCommand: 'node dist/bot.js --shards=auto',
      repoUrl: 'https://github.com/madar-cloud/discord-shield-pro',
      monthlyCostUsd: calculatePlanPrice(
        { vcpu: 2, ramGb: 4, nvmeGb: 40, dedicatedIp: true, autoScale: true },
        'monthly'
      ).monthlyUsd,
      envVars: [
        { key: 'DISCORD_TOKEN', value: 'MTI4...k9LxQ2_masked', secret: true },
        { key: 'COMMAND_PREFIX', value: '!', secret: false },
        { key: 'REDIS_CLUSTER', value: 'redis://ruh-internal:6379', secret: true },
      ],
      logs: [
        makeLog('INFO', '[container] Booting Node.js 22.11.0 runtime on RUH-01'),
        makeLog('INFO', '[shard-0] Gateway connected (latency: 14ms, guilds: 184)'),
        makeLog('INFO', '[guard] Anti-raid heuristic filter active'),
      ],
      createdAt: '2026-11-12T08:15:00Z',
    },
    {
      id: 'bot-tele-commerce',
      name: 'بوت متجر المدفوعات الفورية',
      platform: 'telegram',
      runtime: 'python-3.12',
      regionId: 'dxb-1',
      status: 'running',
      spec: {
        vcpu: 2,
        ramGb: 4,
        nvmeGb: 30,
        dedicatedIp: false,
        autoScale: true,
      },
      cpuUsagePercent: 41,
      ramUsedMb: 1640,
      uptimeSeconds: 238400,
      entryCommand: 'uvicorn app.main:webhook --workers 4',
      repoUrl: 'https://github.com/madar-cloud/tg-checkout-agent',
      monthlyCostUsd: calculatePlanPrice(
        { vcpu: 2, ramGb: 4, nvmeGb: 30, dedicatedIp: false, autoScale: true },
        'monthly'
      ).monthlyUsd,
      envVars: [
        { key: 'TG_BOT_TOKEN', value: '7491...A8zM_masked', secret: true },
        { key: 'WEBHOOK_DOMAIN', value: 'https://tg-pay.madar.run', secret: false },
        { key: 'PAYMENT_PROVIDER', value: 'mada_applepay', secret: false },
      ],
      logs: [
        makeLog('INFO', '[uvicorn] Started server process on DXB-02'),
        makeLog('INFO', '[webhook] Telegram webhook verified over TLS 1.3'),
        makeLog('INFO', '[orders] Processed 48 invoices in the last hour'),
      ],
      createdAt: '2026-11-18T11:30:00Z',
    },
    {
      id: 'bot-wa-support',
      name: 'منسق خدمة عملاء واتساب',
      platform: 'whatsapp',
      runtime: 'go-1.23',
      regionId: 'fra-1',
      status: 'running',
      spec: {
        vcpu: 4,
        ramGb: 8,
        nvmeGb: 60,
        dedicatedIp: true,
        autoScale: false,
      },
      cpuUsagePercent: 19,
      ramUsedMb: 920,
      uptimeSeconds: 891200,
      entryCommand: './wa-router --port=8080',
      repoUrl: 'https://github.com/madar-cloud/whatsapp-cloud-router',
      monthlyCostUsd: calculatePlanPrice(
        { vcpu: 4, ramGb: 8, nvmeGb: 60, dedicatedIp: true, autoScale: false },
        'monthly'
      ).monthlyUsd,
      envVars: [
        { key: 'META_ACCESS_TOKEN', value: 'EAAQ...99Zp_masked', secret: true },
        { key: 'WA_PHONE_ID', value: '109482736192', secret: false },
      ],
      logs: [
        makeLog('INFO', '[go-runtime] Binary compiled cleanly in 1.8s'),
        makeLog('INFO', '[meta-api] Connected to WhatsApp Business Cloud API v21'),
        makeLog('INFO', '[queue] Worker pool listening on 8 goroutines'),
      ],
      createdAt: '2026-11-05T14:20:00Z',
    },
    {
      id: 'bot-ai-researcher',
      name: 'وكيل المعرفة والرد الآلي',
      platform: 'ai-agent',
      runtime: 'bun-1.1',
      regionId: 'ams-1',
      status: 'stopped',
      spec: {
        vcpu: 4,
        ramGb: 8,
        nvmeGb: 80,
        dedicatedIp: false,
        autoScale: true,
      },
      cpuUsagePercent: 0,
      ramUsedMb: 0,
      uptimeSeconds: 0,
      entryCommand: 'bun run src/agent.ts',
      repoUrl: 'https://github.com/madar-cloud/rag-support-agent',
      monthlyCostUsd: calculatePlanPrice(
        { vcpu: 4, ramGb: 8, nvmeGb: 80, dedicatedIp: false, autoScale: true },
        'monthly'
      ).monthlyUsd,
      envVars: [
        { key: 'VECTOR_DB_URL', value: 'https://qdrant.ams.internal', secret: true },
        { key: 'EMBEDDING_BATCH_SIZE', value: '32', secret: false },
      ],
      logs: [
        makeLog('INFO', '[bun] Indexed 12,400 knowledge base chunks'),
        makeLog('WARN', '[lifecycle] Container stopped manually by operator'),
      ],
      createdAt: '2026-11-24T09:10:00Z',
    },
  ];

  return {
    bots: seedBots,
    leads: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = getInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return JSON.parse(raw) as StoreData;
  } catch {
    return getInitialStore();
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize store on boot
  readStore();

  // API: List all bots
  app.get('/api/bots', (_req, res) => {
    const store = readStore();
    res.json({ bots: store.bots });
  });

  // API: List edge nodes
  app.get('/api/nodes', (_req, res) => {
    res.json({ nodes: EDGE_NODES });
  });

  // API: Create & deploy a new bot container
  app.post('/api/bots', (req, res) => {
    const input = req.body as CreateBotInput;
    const validation = validateBotConfig(input);
    if (!validation.valid) {
      res.status(400).json({
        error: 'بيانات البوت غير مكتملة أو غير صالحة.',
        details: validation.errors,
      });
      return;
    }

    const store = readStore();
    const pricing = calculatePlanPrice(input.spec, 'monthly');
    const id = `bot-${Date.now().toString(36)}`;

    const newBot: BotInstance = {
      id,
      name: input.name.trim(),
      platform: input.platform,
      runtime: input.runtime,
      regionId: input.regionId,
      status: 'running',
      spec: {
        vcpu: Number(input.spec.vcpu),
        ramGb: Number(input.spec.ramGb),
        nvmeGb: Number(input.spec.nvmeGb),
        dedicatedIp: Boolean(input.spec.dedicatedIp),
        autoScale: Boolean(input.spec.autoScale),
      },
      cpuUsagePercent: 12,
      ramUsedMb: Math.round(Number(input.spec.ramGb) * 1024 * 0.22),
      uptimeSeconds: 120,
      entryCommand: input.entryCommand.trim(),
      repoUrl: (input.repoUrl || '').trim(),
      monthlyCostUsd: pricing.monthlyUsd,
      envVars: [
        { key: 'NODE_ENV', value: 'production', secret: false },
        { key: 'BOT_REGION', value: input.regionId.toUpperCase(), secret: false },
      ],
      logs: [
        makeLog('INFO', `[scheduler] Provisioning container on node ${input.regionId.toUpperCase()}`),
        makeLog('INFO', `[builder] Runtime ${input.runtime} image verified`),
        makeLog('INFO', `[exec] Running command: ${input.entryCommand.trim()}`),
        makeLog('INFO', '[healthcheck] Bot container passed readiness probe (200 OK)'),
      ],
      createdAt: new Date().toISOString(),
    };

    store.bots.unshift(newBot);
    writeStore(store);

    res.status(201).json({ bot: newBot });
  });

  // API: Lifecycle actions (start / stop / restart)
  app.patch('/api/bots/:id/action', (req, res) => {
    const { id } = req.params;
    const { action } = req.body as { action?: 'start' | 'stop' | 'restart' };
    if (!action || !['start', 'stop', 'restart'].includes(action)) {
      res.status(400).json({ error: 'إجراء غير صالح.' });
      return;
    }

    const store = readStore();
    const index = store.bots.findIndex((b) => b.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'لم يتم العثور على البوت.' });
      return;
    }

    const bot = store.bots[index];
    let nextStatus: BotStatus = bot.status;

    if (action === 'stop') {
      nextStatus = 'stopped';
      bot.cpuUsagePercent = 0;
      bot.ramUsedMb = 0;
      bot.uptimeSeconds = 0;
      bot.logs.push(makeLog('WARN', '[lifecycle] SIGTERM received. Shutting down gracefully...'));
      bot.logs.push(makeLog('INFO', '[lifecycle] Container stopped.'));
    } else if (action === 'start') {
      nextStatus = 'running';
      bot.cpuUsagePercent = 16;
      bot.ramUsedMb = Math.round(bot.spec.ramGb * 1024 * 0.25);
      bot.uptimeSeconds = 60;
      bot.logs.push(makeLog('INFO', `[lifecycle] Starting ${bot.runtime} container...`));
      bot.logs.push(makeLog('INFO', `[exec] ${bot.entryCommand}`));
      bot.logs.push(makeLog('INFO', '[healthcheck] Bot is online and accepting events.'));
    } else if (action === 'restart') {
      nextStatus = 'running';
      bot.cpuUsagePercent = 22;
      bot.ramUsedMb = Math.round(bot.spec.ramGb * 1024 * 0.28);
      bot.uptimeSeconds = 60;
      bot.logs.push(makeLog('WARN', '[lifecycle] Rolling restart triggered by user.'));
      bot.logs.push(makeLog('INFO', `[exec] Reloaded ${bot.entryCommand} cleanly.`));
    }

    bot.status = nextStatus;
    bot.logs = bot.logs.slice(-60);
    store.bots[index] = bot;
    writeStore(store);

    res.json({ bot });
  });

  // API: Update environment variables
  app.put('/api/bots/:id/env', (req, res) => {
    const { id } = req.params;
    const { envVars } = req.body as { envVars?: EnvVar[] };
    if (!Array.isArray(envVars)) {
      res.status(400).json({ error: 'تنسيق متغيرات البيئة غير صحيح.' });
      return;
    }

    const sanitized = envVars
      .filter((v) => typeof v.key === 'string' && v.key.trim().length > 0)
      .map((v) => ({
        key: v.key.trim().toUpperCase().replace(/\s+/g, '_'),
        value: String(v.value ?? ''),
        secret: Boolean(v.secret),
      }));

    const store = readStore();
    const index = store.bots.findIndex((b) => b.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'لم يتم العثور على البوت.' });
      return;
    }

    store.bots[index].envVars = sanitized;
    store.bots[index].logs.push(
      makeLog('INFO', `[config] Environment variables updated (${sanitized.length} keys synced).`)
    );
    writeStore(store);

    res.json({ bot: store.bots[index] });
  });

  // API: Execute console command
  app.post('/api/bots/:id/command', (req, res) => {
    const { id } = req.params;
    const { command } = req.body as { command?: string };
    const cmd = (command || '').trim();
    if (!cmd) {
      res.status(400).json({ error: 'يرجى كتابة أمر للتنفيذ.' });
      return;
    }

    const store = readStore();
    const index = store.bots.findIndex((b) => b.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'لم يتم العثور على البوت.' });
      return;
    }

    const bot = store.bots[index];
    const lower = cmd.toLowerCase();

    if (lower === 'clear') {
      bot.logs = [makeLog('INFO', '[console] Terminal buffer cleared.')];
    } else {
      bot.logs.push(makeLog('CMD', `$ ${cmd}`));
      if (lower === 'help') {
        bot.logs.push(
          makeLog(
            'INFO',
            'Available commands: status | ping | env | restart | clear'
          )
        );
      } else if (lower === 'status') {
        bot.logs.push(
          makeLog(
            'INFO',
            `State=${bot.status} | CPU=${bot.cpuUsagePercent}% (${bot.spec.vcpu} vCPU) | RAM=${bot.ramUsedMb}MB/${bot.spec.ramGb * 1024}MB | Region=${bot.regionId.toUpperCase()}`
          )
        );
      } else if (lower === 'ping') {
        const node = EDGE_NODES.find((n) => n.id === bot.regionId);
        bot.logs.push(
          makeLog('INFO', `Gateway RTT to ${bot.regionId.toUpperCase()}: ${node?.latencyMs ?? 16}ms`)
        );
      } else if (lower === 'env') {
        bot.logs.push(
          makeLog(
            'INFO',
            `Loaded ${bot.envVars.length} variables: ${bot.envVars.map((e) => e.key).join(', ') || 'none'}`
          )
        );
      } else if (lower === 'restart') {
        bot.status = 'running';
        bot.cpuUsagePercent = 20;
        bot.ramUsedMb = Math.round(bot.spec.ramGb * 1024 * 0.25);
        bot.logs.push(makeLog('INFO', `[exec] Restarted via terminal: ${bot.entryCommand}`));
      } else {
        bot.logs.push(
          makeLog('INFO', `[shell] Executed "${cmd}" (exit code 0)`)
        );
      }
    }

    bot.logs = bot.logs.slice(-60);
    store.bots[index] = bot;
    writeStore(store);

    res.json({ bot });
  });

  // API: Delete bot
  app.delete('/api/bots/:id', (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const exists = store.bots.some((b) => b.id === id);
    if (!exists) {
      res.status(404).json({ error: 'لم يتم العثور على البوت.' });
      return;
    }
    store.bots = store.bots.filter((b) => b.id !== id);
    writeStore(store);
    res.json({ ok: true, id });
  });

  // API: Submit enterprise consultation lead
  app.post('/api/leads', (req, res) => {
    const body = req.body as { name?: string; email?: string; workload?: string };
    const validation = validateLeadSubmission({
      name: body.name || '',
      email: body.email || '',
      workload: body.workload || '',
    });

    if (!validation.valid) {
      res.status(400).json({
        error: 'يرجى التحقق من الحقول المطلوبة.',
        details: validation.errors,
      });
      return;
    }

    const store = readStore();
    const entry = {
      id: `lead-${Date.now().toString(36)}`,
      name: body.name!.trim(),
      email: body.email!.trim(),
      workload: body.workload!.trim(),
      createdAt: new Date().toISOString(),
    };
    store.leads.push(entry);
    writeStore(store);

    res.status(201).json({ lead: entry });
  });

  // Vite middleware in dev, static assets in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madar Cloud server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
