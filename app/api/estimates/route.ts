import { insertEstimate, listEstimates, type EstimateRecord } from '@/db/estimates';
import { calculateEstimate, INDUSTRIES, POLICY_VERSION, type EstimateInputUnits } from '@/lib/loan';

export const dynamic = 'force-dynamic';

type EstimatePayload = EstimateInputUnits & { customerName: string; notes?: string };

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store, private' } });
}

function authenticatedUser(request: Request) {
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  return id && email ? { id, email } : null;
}

function isUnits(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function validatePayload(value: unknown): EstimatePayload | null {
  if (!value || typeof value !== 'object') return null;
  const payload = value as Partial<EstimatePayload>;
  if (
    typeof payload.customerName !== 'string' ||
    !payload.customerName.trim() ||
    payload.customerName.trim().length > 120 ||
    (payload.notes !== undefined && (typeof payload.notes !== 'string' || payload.notes.length > 1000)) ||
    typeof payload.industry !== 'string' ||
    !(payload.industry in INDUSTRIES) ||
    !isUnits(payload.propertyUnits) ||
    !isUnits(payload.vehicleUnits) ||
    !isUnits(payload.receivablesUnits) ||
    !isUnits(payload.inventoryUnits) ||
    !isUnits(payload.liabilitiesUnits) ||
    !isUnits(payload.salesRevenueUnits)
  ) return null;
  return payload as EstimatePayload;
}

export async function GET(request: Request) {
  if (!authenticatedUser(request)) return response({ error: '请登录后查看历史记录' }, 401);
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get('limit') ?? 50);
  const cursor = url.searchParams.get('cursor') ?? undefined;
  try {
    return response(await listEstimates(Number.isFinite(limit) ? limit : 50, cursor));
  } catch {
    return response({ error: '历史记录暂时无法加载' }, 500);
  }
}

export async function POST(request: Request) {
  const user = authenticatedUser(request);
  if (!user) return response({ error: '请登录后保存测算' }, 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return response({ error: '请求内容格式不正确' }, 400);
  }
  const payload = validatePayload(body);
  if (!payload) return response({ error: '请检查客户名称和金额格式' }, 400);

  const result = calculateEstimate(payload);
  const record: EstimateRecord = {
    id: crypto.randomUUID(),
    customerName: payload.customerName.trim(),
    notes: payload.notes?.trim() ?? '',
    industry: payload.industry,
    propertyUnits: payload.propertyUnits,
    vehicleUnits: payload.vehicleUnits,
    receivablesUnits: payload.receivablesUnits,
    inventoryUnits: payload.inventoryUnits,
    liabilitiesUnits: payload.liabilitiesUnits,
    salesRevenueUnits: payload.salesRevenueUnits,
    totalAssetsUnits: result.totalAssetsUnits,
    revenueCapUnits: result.revenueCapUnits,
    incomeDebtCapUnits: result.incomeDebtCapUnits,
    assetDebtCapUnits: result.assetDebtCapUnits,
    finalLimitUnits: result.finalLimitWan * 100,
    limitingMethods: result.limitingMethods,
    policyVersion: POLICY_VERSION,
    createdById: user.id,
    createdByEmail: user.email,
    createdAt: new Date().toISOString(),
  };

  try {
    await insertEstimate(record);
    return response({ record }, 201);
  } catch {
    return response({ error: '保存失败，请稍后重试' }, 500);
  }
}
