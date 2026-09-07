import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEstimate, parseWan } from '../lib/loan.ts';

const input = (industry: 'manufacturing' | 'trade' | 'service', sales: number, assets: number, liabilities: number) => ({
  industry,
  propertyUnits: assets * 100,
  vehicleUnits: 0,
  receivablesUnits: 0,
  inventoryUnits: 0,
  liabilitiesUnits: liabilities * 100,
  salesRevenueUnits: sales * 100,
});

void test('制造业固定样例取销售收入法 160 万', () => {
  const result = calculateEstimate(input('manufacturing', 1000, 800, 300));
  assert.deepEqual(
    [result.revenueCapUnits, result.incomeDebtCapUnits, result.assetDebtCapUnits, result.finalLimitWan],
    [16000, 35000, 34000, 160],
  );
});

void test('商贸业固定样例识别双重限制', () => {
  const result = calculateEstimate(input('trade', 2000, 1000, 600));
  assert.equal(result.finalLimitWan, 200);
  assert.deepEqual(result.limitingMethods, ['销售收入法', '资产负债法']);
});

void test('服务业最终额度受 300 万上限约束', () => {
  const result = calculateEstimate(input('service', 3000, 2000, 100));
  assert.equal(result.finalLimitWan, 300);
  assert.deepEqual(result.limitingMethods, ['300万上限']);
});

void test('负数候选额度归零，零收入与零资产安全处理', () => {
  const result = calculateEstimate(input('manufacturing', 0, 0, 100));
  assert.equal(result.finalLimitWan, 0);
  assert.equal(result.incomeDebtCapUnits, 0);
  assert.equal(result.assetDebtCapUnits, 0);
});

void test('万元输入保留两位小数并向下取整最终额度', () => {
  assert.equal(parseWan('999.99'), 99999);
  assert.equal(parseWan('1.234'), null);
  const result = calculateEstimate(input('manufacturing', 999.99, 5000, 0));
  assert.equal(result.revenueCapUnits, 15999);
  assert.equal(result.finalLimitWan, 159);
});
