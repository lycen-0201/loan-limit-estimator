'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calculator,
  CarFront,
  CheckCircle2,
  ClipboardClock,
  Coins,
  History,
  House,
  LoaderCircle,
  PackageOpen,
  ReceiptText,
  ShieldCheck,
  WalletCards,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import type { EstimateRecord } from '@/db/estimates';
import { calculateEstimate, formatUnits, INDUSTRIES, type Industry, parseWan } from '@/lib/loan';

type MoneyField = 'property' | 'vehicle' | 'receivables' | 'inventory' | 'liabilities' | 'salesRevenue';
type MoneyState = Record<MoneyField, string>;
type ApiPayload = {
  customerName: string;
  notes: string;
  industry: Industry;
  propertyUnits: number;
  vehicleUnits: number;
  receivablesUnits: number;
  inventoryUnits: number;
  liabilitiesUnits: number;
  salesRevenueUnits: number;
};

const MONEY_FIELDS: Array<{
  key: MoneyField;
  label: string;
  icon: typeof House;
  group: 'assets' | 'business';
}> = [
  { key: 'property', label: '房产', icon: House, group: 'assets' },
  { key: 'vehicle', label: '车辆', icon: CarFront, group: 'assets' },
  { key: 'receivables', label: '应收账款', icon: ReceiptText, group: 'assets' },
  { key: 'inventory', label: '存货', icon: PackageOpen, group: 'assets' },
  { key: 'liabilities', label: '现有总负债', icon: WalletCards, group: 'business' },
  { key: 'salesRevenue', label: '销售收入', icon: Coins, group: 'business' },
];

const EMPTY_MONEY: MoneyState = {
  property: '',
  vehicle: '',
  receivables: '',
  inventory: '',
  liabilities: '',
  salesRevenue: '',
};

const TOOL_SCHEMA = {
  type: 'object',
  properties: {
    customerName: { type: 'string' },
    notes: { type: 'string' },
    industry: { type: 'string', enum: ['manufacturing', 'trade', 'service'] },
    property: { type: 'string', description: '房产金额，单位万元，最多两位小数' },
    vehicle: { type: 'string', description: '车辆金额，单位万元，最多两位小数' },
    receivables: { type: 'string', description: '应收账款，单位万元，最多两位小数' },
    inventory: { type: 'string', description: '存货金额，单位万元，最多两位小数' },
    liabilities: { type: 'string', description: '现有总负债，单位万元，最多两位小数' },
    salesRevenue: { type: 'string', description: '销售收入，单位万元，最多两位小数' },
  },
  required: ['industry', 'property', 'vehicle', 'receivables', 'inventory', 'liabilities', 'salesRevenue'],
  additionalProperties: false,
};

function parseMoneyState(money: MoneyState): Record<MoneyField, number> | null {
  const entries = Object.entries(money).map(([key, value]) => [key, parseWan(value)] as const);
  if (entries.some(([, value]) => value === null)) return null;
  return Object.fromEntries(entries) as Record<MoneyField, number>;
}

function buildPayload(customerName: string, notes: string, industry: Industry, money: MoneyState): ApiPayload | null {
  const parsed = parseMoneyState(money);
  if (!parsed || !customerName.trim()) return null;
  return {
    customerName: customerName.trim(),
    notes: notes.trim(),
    industry,
    propertyUnits: parsed.property,
    vehicleUnits: parsed.vehicle,
    receivablesUnits: parsed.receivables,
    inventoryUnits: parsed.inventory,
    liabilitiesUnits: parsed.liabilities,
    salesRevenueUnits: parsed.salesRevenue,
  };
}

function normalizeToolInput(value: unknown, requireCustomer: boolean) {
  if (!value || typeof value !== 'object') throw new Error('输入格式不正确');
  const input = value as Record<string, unknown>;
  if (!(input.industry === 'manufacturing' || input.industry === 'trade' || input.industry === 'service')) {
    throw new Error('行业不正确');
  }
  const money = Object.fromEntries(
    (['property', 'vehicle', 'receivables', 'inventory', 'liabilities', 'salesRevenue'] as MoneyField[]).map((key) => [
      key,
      typeof input[key] === 'string' ? input[key] : '',
    ]),
  ) as MoneyState;
  if (!parseMoneyState(money)) throw new Error('金额必须是最多两位小数的非负数');
  const customerName = typeof input.customerName === 'string' ? input.customerName : '';
  if (requireCustomer && !customerName.trim()) throw new Error('保存时必须填写客户名称');
  return {
    customerName,
    notes: typeof input.notes === 'string' ? input.notes : '',
    industry: input.industry as Industry,
    money,
  };
}

function MoneyInput({ field, value, onChange }: {
  field: (typeof MONEY_FIELDS)[number];
  value: string;
  onChange: (value: string) => void;
}) {
  const Icon = field.icon;
  const invalid = parseWan(value) === null;
  return (
    <div className="space-y-2">
      <Label htmlFor={field.key} className="text-slate-600">
        <Icon className="size-4 text-teal-700" />
        {field.label}
      </Label>
      <div className="relative">
        <Input
          id={field.key}
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          aria-invalid={invalid}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 rounded-xl border-slate-200 bg-white pr-14 text-right text-lg font-semibold tabular-nums shadow-sm"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">万元</span>
      </div>
      {invalid && <p className="text-xs text-red-600">请输入最多两位小数的非负金额</p>}
    </div>
  );
}

function ResultCard({ result }: { result: ReturnType<typeof calculateEstimate> }) {
  return (
    <section className="relative mb-5 overflow-hidden rounded-[1.75rem] bg-teal-950 p-5 text-white shadow-xl shadow-teal-950/15 sm:p-7">
      <div className="absolute -right-12 -top-16 size-44 rounded-full bg-cyan-300/10" />
      <div className="relative">
        <div className="flex items-center gap-2 text-sm text-teal-100"><ShieldCheck className="size-4" />预估可贷额度</div>
        <div className="mt-3 flex items-end gap-2">
          <strong className="text-5xl font-bold tabular-nums tracking-tight sm:text-6xl">{result.finalLimitWan.toLocaleString('zh-CN')}</strong>
          <span className="pb-1 text-lg text-teal-100">万元</span>
        </div>
        <p className="mt-3 text-sm text-teal-100/90">当前限制：{result.limitingMethods.join('、')}</p>
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
          {[
            ['销售收入法', result.revenueCapUnits],
            ['收入负债法', result.incomeDebtCapUnits],
            ['资产负债法', result.assetDebtCapUnits],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <p className="text-[11px] text-teal-200/75">{label}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatUnits(Number(value))}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DetailSheet({ record, onClose }: { record: EstimateRecord | null; onClose: () => void }) {
  if (!record) return null;
  const rows = [
    ['房产', record.propertyUnits], ['车辆', record.vehicleUnits], ['应收账款', record.receivablesUnits],
    ['存货', record.inventoryUnits], ['总资产', record.totalAssetsUnits], ['现有总负债', record.liabilitiesUnits],
    ['销售收入', record.salesRevenueUnits], ['销售收入法', record.revenueCapUnits],
    ['收入负债法', record.incomeDebtCapUnits], ['资产负债法', record.assetDebtCapUnits],
  ];
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[88dvh] max-w-2xl overflow-y-auto rounded-t-[1.75rem] border-slate-200 bg-[#f7faf9] px-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <SheetHeader className="px-5 pt-6">
          <SheetTitle className="text-xl font-bold">{record.customerName}</SheetTitle>
          <SheetDescription>{INDUSTRIES[record.industry].label} · {new Date(record.createdAt).toLocaleString('zh-CN')}</SheetDescription>
        </SheetHeader>
        <div className="px-5">
          <div className="rounded-2xl bg-teal-950 p-5 text-white">
            <p className="text-sm text-teal-100">最终预估额度</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">{formatUnits(record.finalLimitUnits)} <span className="text-base font-normal">万元</span></p>
            <p className="mt-2 text-xs text-teal-100">限制：{record.limitingMethods.join('、')}</p>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2">
            {rows.map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-3">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatUnits(Number(value))} 万元</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-600">
            <p>测算人：{record.createdByEmail}</p>
            <p className="mt-1">规则版本：{record.policyVersion}</p>
            {record.notes && <p className="mt-3 border-t border-slate-100 pt-3">备注：{record.notes}</p>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function Home() {
  const [industry, setIndustry] = useState<Industry>('manufacturing');
  const [money, setMoney] = useState<MoneyState>(EMPTY_MONEY);
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'calculator' | 'history'>('calculator');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [records, setRecords] = useState<EstimateRecord[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<EstimateRecord | null>(null);

  const parsed = useMemo(() => parseMoneyState(money), [money]);
  const result = useMemo(
    () => calculateEstimate({
      industry,
      propertyUnits: parsed?.property ?? 0,
      vehicleUnits: parsed?.vehicle ?? 0,
      receivablesUnits: parsed?.receivables ?? 0,
      inventoryUnits: parsed?.inventory ?? 0,
      liabilitiesUnits: parsed?.liabilities ?? 0,
      salesRevenueUnits: parsed?.salesRevenue ?? 0,
    }),
    [industry, parsed],
  );

  async function loadHistory(cursor?: string) {
    if (!navigator.onLine) {
      setHistoryError('当前处于离线状态，联网后可查看团队历史。');
      return;
    }
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const query = cursor ? `?limit=50&cursor=${encodeURIComponent(cursor)}` : '?limit=50';
      const response = await fetch(`/api/estimates${query}`, { cache: 'no-store' });
      const data = (await response.json()) as { items?: EstimateRecord[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(data.error || '历史记录暂时无法加载');
      setRecords((current) => (cursor ? [...current, ...(data.items ?? [])] : data.items ?? []));
      setNextCursor(data.nextCursor ?? null);
      setHistoryLoaded(true);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : '历史记录暂时无法加载');
    } finally {
      setLoadingHistory(false);
    }
  }

  function openHistory() {
    setActiveTab('history');
    if (!historyLoaded && !loadingHistory) void loadHistory();
  }

  async function saveEstimate() {
    setMessage('');
    const payload = buildPayload(customerName, notes, industry, money);
    if (!payload) {
      setMessage(!customerName.trim() ? '请填写客户名称' : '请检查金额格式');
      return;
    }
    if (!navigator.onLine) {
      setMessage('当前处于离线状态，联网后才能保存。');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/estimates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { record?: EstimateRecord; error?: string };
      if (!response.ok || !data.record) throw new Error(data.error || '保存失败，请稍后重试');
      setRecords((current) => [data.record!, ...current]);
      setHistoryLoaded(true);
      setMessage('本次测算已保存到团队历史');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');

    const context = (document as Document & {
      modelContext?: { registerTool: (tool: unknown, options?: { signal?: AbortSignal }) => void | Promise<void> };
    }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();

    const register = async () => {
      await context.registerTool({
        name: 'calculate_loan_estimate',
        title: '测算贷款额度',
        description: '按当前行业政策测算三个候选额度和最终额度，并将输入显示在页面中。',
        inputSchema: TOOL_SCHEMA,
        annotations: { readOnlyHint: true, untrustedContentHint: false },
        execute: (input: unknown) => {
          const normalized = normalizeToolInput(input, false);
          setIndustry(normalized.industry);
          setMoney(normalized.money);
          setCustomerName(normalized.customerName);
          setNotes(normalized.notes);
          setActiveTab('calculator');
          const values = parseMoneyState(normalized.money)!;
          return calculateEstimate({
            industry: normalized.industry,
            propertyUnits: values.property,
            vehicleUnits: values.vehicle,
            receivablesUnits: values.receivables,
            inventoryUnits: values.inventory,
            liabilitiesUnits: values.liabilities,
            salesRevenueUnits: values.salesRevenue,
          });
        },
      }, { signal: lifecycle.signal });
      await context.registerTool({
        name: 'save_loan_estimate',
        title: '保存贷款测算',
        description: '测算并保存一条团队可见、不可编辑的客户贷款额度快照。',
        inputSchema: { ...TOOL_SCHEMA, required: ['customerName', ...TOOL_SCHEMA.required] },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute: async (input: unknown) => {
          const normalized = normalizeToolInput(input, true);
          const payload = buildPayload(normalized.customerName, normalized.notes, normalized.industry, normalized.money)!;
          const response = await fetch('/api/estimates', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
          });
          const data = (await response.json()) as { record?: EstimateRecord; error?: string };
          if (!response.ok || !data.record) throw new Error(data.error || '保存失败');
          setIndustry(normalized.industry);
          setMoney(normalized.money);
          setCustomerName(normalized.customerName);
          setNotes(normalized.notes);
          setRecords((current) => [data.record!, ...current]);
          setHistoryLoaded(true);
          setMessage('本次测算已保存到团队历史');
          setActiveTab('calculator');
          return { id: data.record.id, finalLimitWan: data.record.finalLimitUnits / 100, status: 'saved' };
        },
      }, { signal: lifecycle.signal });
    };
    void register().catch(() => undefined);
    return () => lifecycle.abort();
  }, []);

  const updateMoney = (key: MoneyField, value: string) => setMoney((current) => ({ ...current, [key]: value }));

  return (
    <main className="min-h-dvh bg-[#f2f7f6] pb-28 text-slate-950">
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <header className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-teal-700">CREDIT DESK</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">贷款额度快估</h1>
          </div>
          <div className="grid size-11 place-items-center rounded-2xl bg-teal-900 text-white shadow-lg shadow-teal-950/15">
            {activeTab === 'calculator' ? <Calculator className="size-5" /> : <History className="size-5" />}
          </div>
        </header>

        {activeTab === 'calculator' ? (
          <>
            <ResultCard result={result} />
            <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-5">
                <section className="panel-card">
                  <div className="section-heading"><Building2 className="size-5" /><div><h2>所属行业</h2><p>行业决定收入与负债核定比例</p></div></div>
                  <RadioGroup value={industry} onValueChange={(value) => setIndustry(value as Industry)} className="mt-4 grid grid-cols-3 gap-2">
                    {(Object.entries(INDUSTRIES) as Array<[Industry, (typeof INDUSTRIES)[Industry]]>).map(([key, policy]) => (
                      <Label key={key} className="flex min-h-14 cursor-pointer flex-col items-start justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 has-[[data-checked]]:border-teal-700 has-[[data-checked]]:bg-teal-50">
                        <span className="flex items-center gap-2"><RadioGroupItem value={key} />{policy.label}</span>
                        <span className="pl-6 text-[11px] font-normal text-slate-500">收入法 {policy.revenueRate}%</span>
                      </Label>
                    ))}
                  </RadioGroup>
                </section>
                <section className="panel-card">
                  <div className="section-heading"><House className="size-5" /><div><h2>资产情况</h2><p>总资产 {formatUnits(result.totalAssetsUnits)} 万元</p></div></div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {MONEY_FIELDS.filter((field) => field.group === 'assets').map((field) => <MoneyInput key={field.key} field={field} value={money[field.key]} onChange={(value) => updateMoney(field.key, value)} />)}
                  </div>
                </section>
              </div>
              <div className="space-y-5">
                <section className="panel-card">
                  <div className="section-heading"><WalletCards className="size-5" /><div><h2>经营与负债</h2><p>用于收入负债比与资产负债比测算</p></div></div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    {MONEY_FIELDS.filter((field) => field.group === 'business').map((field) => <MoneyInput key={field.key} field={field} value={money[field.key]} onChange={(value) => updateMoney(field.key, value)} />)}
                  </div>
                </section>
                <section className="panel-card">
                  <h2 className="font-bold">客户信息</h2>
                  <div className="mt-4 space-y-4">
                    <div className="space-y-2"><Label htmlFor="customerName">客户名称</Label><Input id="customerName" value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} className="h-12 rounded-xl" placeholder="例如：华星制造有限公司" /></div>
                    <div className="space-y-2"><Label htmlFor="notes">备注（选填）</Label><Textarea id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} placeholder="补充说明" className="rounded-xl" /></div>
                    <Button onClick={() => void saveEstimate()} className="h-12 w-full rounded-xl bg-teal-800 text-base hover:bg-teal-900" disabled={saving}>
                      {saving ? <><LoaderCircle className="animate-spin" />正在保存</> : '保存本次测算'}
                    </Button>
                    {message && <output className={`flex items-center justify-center gap-1 text-center text-sm ${message.includes('已保存') ? 'text-teal-700' : 'text-red-600'}`}>{message.includes('已保存') && <CheckCircle2 className="size-4" />}{message}</output>}
                    <p className="text-center text-xs leading-5 text-slate-500">仅供初步测算，最终额度以正式审批结果为准</p>
                  </div>
                </section>
              </div>
            </div>
          </>
        ) : (
          <section className="space-y-4">
            <div><h2 className="text-xl font-bold">团队历史</h2><p className="mt-1 text-sm text-slate-500">所有获准客户经理保存的测算快照</p></div>
            {historyError && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><WifiOff className="mt-0.5 size-5 shrink-0" /><div><p>{historyError}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void loadHistory()}>重新加载</Button></div></div>}
            {!historyError && !loadingHistory && records.length === 0 && (
              <Empty className="min-h-72 border border-slate-200 bg-white"><EmptyHeader><EmptyMedia variant="icon"><ClipboardClock /></EmptyMedia><EmptyTitle>还没有测算记录</EmptyTitle><EmptyDescription>保存第一条客户测算后，会在这里留下可追溯的快照。</EmptyDescription></EmptyHeader></Empty>
            )}
            <div className="space-y-3">
              {records.map((record) => (
                <button key={record.id} type="button" aria-label={`查看 ${record.customerName} 的测算详情`} onClick={() => setSelectedRecord(record)} className="flex min-h-24 w-full items-center justify-between rounded-2xl border border-white bg-white p-4 text-left shadow-[0_6px_24px_rgb(15_73_70/6%)] transition hover:border-teal-200 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-teal-600/30">
                  <div className="min-w-0"><p className="truncate font-bold">{record.customerName}</p><p className="mt-1 text-sm text-slate-500">{INDUSTRIES[record.industry].label} · {record.createdByEmail}</p><p className="mt-1 text-xs text-slate-400">{new Date(record.createdAt).toLocaleString('zh-CN')}</p></div>
                  <div className="ml-3 shrink-0 text-right"><p className="text-2xl font-bold tabular-nums text-teal-800">{formatUnits(record.finalLimitUnits)}</p><p className="text-xs text-slate-400">万元</p></div>
                </button>
              ))}
            </div>
            {loadingHistory && <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><LoaderCircle className="size-5 animate-spin" />正在加载</div>}
            {nextCursor && !loadingHistory && <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => void loadHistory(nextCursor)}>加载更多</Button>}
          </section>
        )}
      </div>

      <nav aria-label="主导航" className="bottom-nav">
        <button type="button" className={activeTab === 'calculator' ? 'bottom-nav-active' : ''} onClick={() => setActiveTab('calculator')}><Calculator />额度测算</button>
        <button type="button" className={activeTab === 'history' ? 'bottom-nav-active' : ''} onClick={openHistory}><ClipboardClock />历史记录</button>
      </nav>
      <DetailSheet record={selectedRecord} onClose={() => setSelectedRecord(null)} />
    </main>
  );
}
