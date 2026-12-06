import { describe, expect, it } from 'vitest';
import {
  applyLossFactor,
  buildRecipeMatrix,
  buildUnitCostVector,
  calculateBaseUnitCost,
  calculateBreakEven,
  calculateFinalStock,
  calculateProductUnitCosts,
  calculateProductionConsumption,
  calculateSellingPrice,
  convertUnit,
  solveLinearProgram2D,
} from './mathEngine';
import type { Product, RawMaterial } from '../types/inventory';

const sampleMaterials: RawMaterial[] = [
  {
    id: 'farinha',
    name: 'Farinha de Trigo',
    baseUnit: 'kg',
    packageQuantity: 5,
    packageUnit: 'kg',
    packagePrice: 30,
    lossRate: 0.02,
    currentStock: 25,
    minStock: 5,
  },
  {
    id: 'acucar',
    name: 'Açúcar Refinado',
    baseUnit: 'kg',
    packageQuantity: 5,
    packageUnit: 'kg',
    packagePrice: 25,
    lossRate: 0,
    currentStock: 15,
    minStock: 3,
  },
  {
    id: 'manteiga',
    name: 'Manteiga',
    baseUnit: 'kg',
    packageQuantity: 1,
    packageUnit: 'kg',
    packagePrice: 40,
    lossRate: 0.05,
    currentStock: 10,
    minStock: 2,
  },
  {
    id: 'ovos',
    name: 'Ovos',
    baseUnit: 'un',
    packageQuantity: 30,
    packageUnit: 'un',
    packagePrice: 24,
    lossRate: 0.03,
    currentStock: 150,
    minStock: 30,
  },
];

const sampleProducts: Product[] = [
  {
    id: 'bolo',
    name: 'Bolo',
    marginPercent: 150,
    manualPrice: null,
    useManualPrice: false,
    recipe: [
      { materialId: 'farinha', quantity: 0.4, unit: 'kg' },
      { materialId: 'acucar', quantity: 0.25, unit: 'kg' },
      { materialId: 'manteiga', quantity: 0.15, unit: 'kg' },
      { materialId: 'ovos', quantity: 3, unit: 'un' },
    ],
  },
  {
    id: 'torta',
    name: 'Torta',
    marginPercent: 160,
    manualPrice: null,
    useManualPrice: false,
    recipe: [
      { materialId: 'farinha', quantity: 0.3, unit: 'kg' },
      { materialId: 'acucar', quantity: 0.2, unit: 'kg' },
      { materialId: 'manteiga', quantity: 0.2, unit: 'kg' },
      { materialId: 'ovos', quantity: 2, unit: 'un' },
    ],
  },
];

describe('mathEngine', () => {
  it('converte unidades e calcula custo unitário base por regra de três', () => {
    expect(convertUnit(500, 'g', 'kg')).toBeCloseTo(0.5, 6);
    expect(convertUnit(2, 'L', 'mL')).toBeCloseTo(2000, 6);
    expect(calculateBaseUnitCost(30, 5000, 'g', 'kg')).toBeCloseTo(6, 6);
    expect(calculateBaseUnitCost(24, 30, 'un', 'un')).toBeCloseTo(0.8, 6);
  });

  it('aplica fator de correção com taxa de perda corretamente', () => {
    // Q_real = Q_receita / (1 - p)
    expect(applyLossFactor(0.4, 0.02)).toBeCloseTo(0.4 / 0.98, 6);
    expect(applyLossFactor(10, 0.2)).toBeCloseTo(12.5, 6);
    expect(applyLossFactor(5, 0)).toBeCloseTo(5, 6);
  });

  it('calcula multiplicação matricial K = U · R, C = R · P e subtração E_f = E₀ - C', () => {
    const U = buildUnitCostVector(sampleMaterials);
    expect(U).toEqual([6, 5, 40, 0.8]);

    const R = buildRecipeMatrix(sampleMaterials, sampleProducts);
    // Farinha no Bolo: 0.40 / 0.98
    expect(R[0][0]).toBeCloseTo(0.4 / 0.98, 6);
    // Manteiga na Torta: 0.20 / 0.95
    expect(R[2][1]).toBeCloseTo(0.2 / 0.95, 6);

    const K = calculateProductUnitCosts(U, R);
    const expectedBoloCost =
      6 * (0.4 / 0.98) + 5 * 0.25 + 40 * (0.15 / 0.95) + 0.8 * (3 / 0.97);
    expect(K[0]).toBeCloseTo(expectedBoloCost, 6);

    const sellingBolo = calculateSellingPrice(K[0], 150);
    expect(sellingBolo).toBeCloseTo(K[0] * 2.5, 6);

    // Produção P = [10 Bolos, 5 Tortas]
    const P = [10, 5];
    const C = calculateProductionConsumption(R, P);
    expect(C[0]).toBeCloseTo(10 * (0.4 / 0.98) + 5 * (0.3 / 0.98), 6);
    expect(C[1]).toBeCloseTo(10 * 0.25 + 5 * 0.2, 6);

    const E0 = sampleMaterials.map((m) => m.currentStock);
    const Ef = calculateFinalStock(E0, C);
    expect(Ef[1]).toBeCloseTo(15 - 3.5, 6);
  });

  it('calcula ponto de equilíbrio e funções do 1º grau', () => {
    // Cf = 2500, cv = 10, p = 25 => margem = 15 => x_eq = 2500 / 15 = 166.666... => 167
    const be = calculateBreakEven(2500, 10, 25);
    expect(be.isViable).toBe(true);
    expect(be.exactBreakEven).toBeCloseTo(166.666667, 4);
    expect(be.integerBreakEven).toBe(167);
    expect(be.costAt(100)).toBe(3500);
    expect(be.revenueAt(100)).toBe(2500);
    expect(be.profitAt(100)).toBe(-1000);

    // Caso inviável (preço <= custo)
    const unviable = calculateBreakEven(2500, 30, 25);
    expect(unviable.isViable).toBe(false);
    expect(unviable.integerBreakEven).toBeNull();
  });

  it('resolve vértices da região viável e ponto de lucro máximo para dois produtos', () => {
    // Exemplo clássico:
    // Restrição 1: 2x + y <= 100
    // Restrição 2: x + 2y <= 80
    // Lucro: L(x, y) = 40x + 30y
    // Vértices esperados: (0,0), (50,0), (40,20), (0,40)
    // Lucro em (40,20) = 40*40 + 30*20 = 1600 + 600 = 2200 (máximo!)
    const result = solveLinearProgram2D(
      [
        { id: 'r1', label: 'Insumo A', unit: 'kg', a: 2, b: 1, limit: 100 },
        { id: 'r2', label: 'Insumo B', unit: 'kg', a: 1, b: 2, limit: 80 },
      ],
      40,
      30
    );

    expect(result.vertices.length).toBe(4);
    expect(result.optimalVertex).not.toBeNull();
    expect(result.optimalVertex!.x).toBeCloseTo(40, 5);
    expect(result.optimalVertex!.y).toBeCloseTo(20, 5);
    expect(result.optimalVertex!.profit).toBeCloseTo(2200, 5);
    expect(result.bottleneckIds).toContain('r1');
    expect(result.bottleneckIds).toContain('r2');
    expect(result.optimalInteger).toEqual({
      x: 40,
      y: 20,
      profit: 2200,
      bottleneckIds: ['r1', 'r2'],
    });
  });
});
