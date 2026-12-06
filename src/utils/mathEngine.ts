import type { Product, RawMaterial, Unit } from '../types/inventory';

const EPSILON = 1e-7;

/**
 * Fatores de conversão para a unidade canônica de cada grandeza:
 * - Massa: grama ('g')
 * - Volume: mililitro ('mL')
 * - Contagem: unidade ('un')
 */
const UNIT_GROUP: Record<Unit, 'mass' | 'volume' | 'count'> = {
  kg: 'mass',
  g: 'mass',
  L: 'volume',
  mL: 'volume',
  un: 'count',
};

const UNIT_TO_CANONICAL: Record<Unit, number> = {
  kg: 1000,
  g: 1,
  L: 1000,
  mL: 1,
  un: 1,
};

/**
 * Verifica se duas unidades pertencem à mesma grandeza física (massa, volume ou unidade).
 */
export function areUnitsCompatible(from: Unit, to: Unit): boolean {
  return UNIT_GROUP[from] === UNIT_GROUP[to];
}

/**
 * Retorna as unidades compatíveis com a unidade informada.
 */
export function getCompatibleUnits(unit: Unit): Unit[] {
  const group = UNIT_GROUP[unit];
  return (Object.keys(UNIT_GROUP) as Unit[]).filter((u) => UNIT_GROUP[u] === group);
}

/**
 * Converte um valor numérico entre unidades compatíveis usando Razão e Proporção.
 * Fórmula: valor_destino = valor_origem * (fator_origem / fator_destino)
 * Exemplo: 500 g -> kg = 500 * (1 / 1000) = 0,5 kg.
 */
export function convertUnit(value: number, from: Unit, to: Unit): number {
  if (from === to) return value;
  if (!areUnitsCompatible(from, to)) {
    throw new Error(`Unidades incompatíveis para conversão: ${from} -> ${to}`);
  }
  return value * (UNIT_TO_CANONICAL[from] / UNIT_TO_CANONICAL[to]);
}

/**
 * Calcula o custo unitário base (vetor U) usando Regra de Três Simples.
 * Fórmula: custo_base = preço_embalagem / quantidade_embalagem_convertida
 * Exemplo: R$ 30,00 por 5 kg -> R$ 6,00/kg.
 */
export function calculateBaseUnitCost(
  packagePrice: number,
  packageQuantity: number,
  packageUnit: Unit,
  baseUnit: Unit
): number {
  if (packageQuantity <= 0) return 0;
  const convertedQty = convertUnit(packageQuantity, packageUnit, baseUnit);
  if (convertedQty <= 0) return 0;
  return packagePrice / convertedQty;
}

/**
 * Aplica o Fator de Correção para Taxa de Perda/Desperdício p (0 <= p <= 0,80).
 * Fórmula: Q_real = Q_receita / (1 - p)
 * Onde p é a taxa decimal (ex.: 5% = 0,05 -> FC = 1 / 0,95 ≈ 1,0526).
 */
export function applyLossFactor(netQuantity: number, lossRate: number): number {
  const clampedLoss = Math.min(Math.max(lossRate, 0), 0.8);
  return netQuantity / (1 - clampedLoss);
}

/**
 * Constrói o vetor linha U (1 x m) com os custos unitários base de cada matéria-prima.
 */
export function buildUnitCostVector(materials: RawMaterial[]): number[] {
  return materials.map((m) =>
    calculateBaseUnitCost(m.packagePrice, m.packageQuantity, m.packageUnit, m.baseUnit)
  );
}

/**
 * Constrói a Matriz de Receitas R (m x n), onde:
 * - m = número de matérias-primas (linhas)
 * - n = número de produtos (colunas)
 * Cada elemento R[i][j] representa a quantidade REAL (já corrigida pela taxa de perda)
 * da matéria-prima i consumida por 1 unidade do produto j, na unidade base de i.
 */
export function buildRecipeMatrix(materials: RawMaterial[], products: Product[]): number[][] {
  return materials.map((material) =>
    products.map((product) => {
      const totalNetInBase = product.recipe
        .filter((item) => item.materialId === material.id)
        .reduce((acc, item) => {
          if (!areUnitsCompatible(item.unit, material.baseUnit)) return acc;
          return acc + convertUnit(item.quantity, item.unit, material.baseUnit);
        }, 0);

      if (totalNetInBase <= 0) return 0;
      return applyLossFactor(totalNetInBase, material.lossRate);
    })
  );
}

/**
 * Multiplicação de matrizes K = U · R
 * - U: vetor linha 1 x m (custo unitário de cada matéria-prima)
 * - R: matriz m x n (consumo real por produto)
 * Resultado K: vetor linha 1 x n com o custo unitário de produção de cada produto.
 * Fórmula: K[j] = Σ (U[i] * R[i][j]) para i = 0..m-1
 */
export function calculateProductUnitCosts(
  unitCostVector: number[],
  recipeMatrix: number[][]
): number[] {
  if (recipeMatrix.length === 0) return [];
  const numProducts = recipeMatrix[0].length;
  const result = new Array<number>(numProducts).fill(0);

  for (let j = 0; j < numProducts; j++) {
    let sum = 0;
    for (let i = 0; i < recipeMatrix.length; i++) {
      sum += (unitCostVector[i] ?? 0) * (recipeMatrix[i][j] ?? 0);
    }
    result[j] = sum;
  }
  return result;
}

/**
 * Calcula o preço de venda a partir do custo unitário e da margem percentual:
 * Fórmula: P_venda = c * (1 + m), onde m = marginPercent / 100.
 * Se useManualPrice estiver ativo e manualPrice for válido, retorna o preço manual.
 */
export function calculateSellingPrice(
  unitCost: number,
  marginPercent: number,
  useManualPrice = false,
  manualPrice: number | null = null
): number {
  if (useManualPrice && manualPrice !== null && Number.isFinite(manualPrice) && manualPrice >= 0) {
    return manualPrice;
  }
  return unitCost * (1 + marginPercent / 100);
}

/**
 * Multiplicação de matrizes C = R · P
 * - R: matriz m x n (receitas corrigidas por perda)
 * - P: vetor coluna n x 1 (quantidades a produzir de cada produto)
 * Resultado C: vetor coluna m x 1 com o consumo total previsto de cada matéria-prima.
 * Fórmula: C[i] = Σ (R[i][j] * P[j]) para j = 0..n-1
 */
export function calculateProductionConsumption(
  recipeMatrix: number[][],
  productionVector: number[]
): number[] {
  return recipeMatrix.map((row) =>
    row.reduce((sum, coeff, j) => sum + coeff * (productionVector[j] ?? 0), 0)
  );
}

/**
 * Subtração vetorial de estoque: E_f = E₀ - C
 * Fórmula: E_f[i] = E₀[i] - C[i]
 */
export function calculateFinalStock(
  initialStock: number[],
  consumptionVector: number[]
): number[] {
  return initialStock.map((e0, i) => e0 - (consumptionVector[i] ?? 0));
}

export interface BreakEvenResult {
  fixedCosts: number;
  unitVariableCost: number;
  sellingPrice: number;
  contributionMargin: number;
  isViable: boolean;
  /** Ponto de equilíbrio exato (pode ser decimal) */
  exactBreakEven: number | null;
  /** Ponto de equilíbrio arredondado para cima em unidades inteiras */
  integerBreakEven: number | null;
  /** Receita no ponto de equilíbrio */
  breakEvenRevenue: number | null;
  /** Avalia C(x) = Cf + cv * x */
  costAt: (x: number) => number;
  /** Avalia F(x) = p * x */
  revenueAt: (x: number) => number;
  /** Avalia L(x) = (p - cv) * x - Cf */
  profitAt: (x: number) => number;
}

/**
 * Calcula as funções do 1º Grau e o Ponto de Equilíbrio (Break-Even Point):
 * - Custo Total: C(x) = Cf + cv · x
 * - Faturamento: F(x) = p · x
 * - Lucro:       L(x) = (p - cv) · x - Cf
 * Ponto de Equilíbrio: L(x) = 0 => x_eq = Cf / (p - cv)
 */
export function calculateBreakEven(
  fixedCosts: number,
  unitVariableCost: number,
  sellingPrice: number
): BreakEvenResult {
  const contributionMargin = sellingPrice - unitVariableCost;
  const isViable = contributionMargin > EPSILON;
  const exactBreakEven = isViable ? fixedCosts / contributionMargin : null;
  const integerBreakEven =
    exactBreakEven !== null ? Math.ceil(Math.max(0, exactBreakEven) - EPSILON) : null;
  const breakEvenRevenue =
    integerBreakEven !== null ? integerBreakEven * sellingPrice : null;

  return {
    fixedCosts,
    unitVariableCost,
    sellingPrice,
    contributionMargin,
    isViable,
    exactBreakEven,
    integerBreakEven,
    breakEvenRevenue,
    costAt: (x: number) => fixedCosts + unitVariableCost * x,
    revenueAt: (x: number) => sellingPrice * x,
    profitAt: (x: number) => contributionMargin * x - fixedCosts,
  };
}

export interface LinearConstraint2D {
  id: string;
  label: string;
  unit: Unit;
  /** Coeficiente do produto X (consumo real por unidade de X) */
  a: number;
  /** Coeficiente do produto Y (consumo real por unidade de Y) */
  b: number;
  /** Estoque disponível (E₀) */
  limit: number;
}

export interface FeasibleVertex {
  x: number;
  y: number;
  profit: number;
  /** Nomes/IDs das restrições ativas neste vértice */
  activeConstraintIds: string[];
}

export interface IntegerSolution {
  x: number;
  y: number;
  profit: number;
  bottleneckIds: string[];
}

export interface LinearProgram2DResult {
  /** Vértices do polígono convexo da região viável ordenados em sentido anti-horário */
  vertices: FeasibleVertex[];
  /** Vértice ótimo contínuo (números reais) */
  optimalVertex: FeasibleVertex | null;
  /** Melhor combinação inteira viável (unidades inteiras de X e Y) */
  optimalInteger: IntegerSolution | null;
  /** IDs das matérias-primas gargalo que limitam a solução ótima contínua */
  bottleneckIds: string[];
  /** Máximo valor de X e Y considerando restrições individuais para escala do gráfico */
  maxX: number;
  maxY: number;
}

/**
 * Verifica se um ponto (x, y) satisfaz todas as restrições:
 * a_i * x + b_i * y <= limit_i, com x >= 0 e y >= 0.
 */
function isPointFeasible(
  x: number,
  y: number,
  constraints: LinearConstraint2D[]
): boolean {
  if (x < -EPSILON || y < -EPSILON) return false;
  for (const c of constraints) {
    if (c.a * x + c.b * y - c.limit > EPSILON) {
      return false;
    }
  }
  return true;
}

/**
 * Resolve um sistema linear 2x2 pela Regra de Cramer:
 *   a1*x + b1*y = c1
 *   a2*x + b2*y = c2
 * Determinante Δ = a1*b2 - a2*b1.
 */
function solve2x2System(
  a1: number,
  b1: number,
  c1: number,
  a2: number,
  b2: number,
  c2: number
): { x: number; y: number } | null {
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < EPSILON) return null; // Retas paralelas ou coincidentes
  const x = (c1 * b2 - c2 * b1) / det;
  const y = (a1 * c2 - a2 * c1) / det;
  return { x, y };
}

/**
 * Resolve o Problema de Programação Linear em 2 Variáveis (x, y):
 * Maximizar L(x, y) = profitX * x + profitY * y
 * Sujeito a: a_i * x + b_i * y <= E_{0,i}, x >= 0, y >= 0.
 */
export function solveLinearProgram2D(
  constraints: LinearConstraint2D[],
  profitX: number,
  profitY: number
): LinearProgram2DResult {
  // Filtra apenas restrições com pelo menos um coeficiente positivo
  const activeConstraints = constraints.filter((c) => c.a > EPSILON || c.b > EPSILON);

  // Gera todas as retas de fronteira:
  // - Eixo Y (x = 0 => 1*x + 0*y = 0)
  // - Eixo X (y = 0 => 0*x + 1*y = 0)
  // - Cada restrição de matéria-prima (a*x + b*y = limit)
  interface Line {
    id: string;
    a: number;
    b: number;
    c: number;
  }

  const lines: Line[] = [
    { id: '__axis_x0', a: 1, b: 0, c: 0 },
    { id: '__axis_y0', a: 0, b: 1, c: 0 },
    ...activeConstraints.map((con) => ({
      id: con.id,
      a: con.a,
      b: con.b,
      c: con.limit,
    })),
  ];

  // Encontra todas as interseções de pares de retas
  const candidatePoints: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const intersection = solve2x2System(
        lines[i].a,
        lines[i].b,
        lines[i].c,
        lines[j].a,
        lines[j].b,
        lines[j].c
      );
      if (intersection && isPointFeasible(intersection.x, intersection.y, activeConstraints)) {
        const cleanX = Math.abs(intersection.x) < EPSILON ? 0 : intersection.x;
        const cleanY = Math.abs(intersection.y) < EPSILON ? 0 : intersection.y;
        candidatePoints.push({ x: cleanX, y: cleanY });
      }
    }
  }

  // Remove pontos duplicados (dentro da tolerância)
  const uniquePoints: Array<{ x: number; y: number }> = [];
  for (const pt of candidatePoints) {
    const exists = uniquePoints.some(
      (u) => Math.hypot(u.x - pt.x, u.y - pt.y) < 1e-5
    );
    if (!exists) {
      uniquePoints.push(pt);
    }
  }

  // Ordena os vértices no sentido anti-horário em torno do centroide para formar o polígono convexo
  if (uniquePoints.length > 0) {
    const cx = uniquePoints.reduce((s, p) => s + p.x, 0) / uniquePoints.length;
    const cy = uniquePoints.reduce((s, p) => s + p.y, 0) / uniquePoints.length;
    uniquePoints.sort(
      (p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx)
    );
  }

  // Monta os vértices com lucro e restrições ativas
  const vertices: FeasibleVertex[] = uniquePoints.map((pt) => {
    const activeIds = activeConstraints
      .filter((c) => Math.abs(c.a * pt.x + c.b * pt.y - c.limit) <= 1e-4)
      .map((c) => c.id);
    return {
      x: pt.x,
      y: pt.y,
      profit: profitX * pt.x + profitY * pt.y,
      activeConstraintIds: activeIds,
    };
  });

  // Determina o vértice ótimo contínuo (maior lucro)
  let optimalVertex: FeasibleVertex | null = null;
  for (const v of vertices) {
    if (!optimalVertex || v.profit > optimalVertex.profit + EPSILON) {
      optimalVertex = v;
    }
  }

  // Calcula limites de escala para o gráfico (máximo intercepto viável ou individual)
  let maxX = 10;
  let maxY = 10;
  if (vertices.length > 0) {
    const vxMax = Math.max(...vertices.map((v) => v.x));
    const vyMax = Math.max(...vertices.map((v) => v.y));
    maxX = Math.max(vxMax, 1);
    maxY = Math.max(vyMax, 1);
  }

  // Encontra a melhor combinação INTEIRA viável
  // Estratégia exata para pequenos/médios limites + busca local ao redor dos vértices para grandes escalas
  let optimalInteger: IntegerSolution | null = null;
  const maxIntX = Math.floor(maxX + EPSILON);
  const maxIntY = Math.floor(maxY + EPSILON);

  const evaluateIntCandidate = (ix: number, iy: number) => {
    if (ix < 0 || iy < 0) return;
    if (!isPointFeasible(ix, iy, activeConstraints)) return;
    const p = profitX * ix + profitY * iy;
    if (!optimalInteger || p > optimalInteger.profit + EPSILON) {
      // Identifica quais insumos impedem aumentar +1 em X ou +1 em Y
      const bottlenecks = activeConstraints
        .filter(
          (c) =>
            (c.a > EPSILON && c.a * (ix + 1) + c.b * iy - c.limit > EPSILON) ||
            (c.b > EPSILON && c.a * ix + c.b * (iy + 1) - c.limit > EPSILON)
        )
        .map((c) => c.id);

      optimalInteger = {
        x: ix,
        y: iy,
        profit: p,
        bottleneckIds: bottlenecks,
      };
    }
  };

  if (maxIntX <= 500 && maxIntY <= 500 && activeConstraints.length > 0) {
    // Varredura por linha x = 0..maxIntX calculando o maior y inteiro possível diretamente
    for (let ix = 0; ix <= maxIntX; ix++) {
      let upperY = maxIntY;
      for (const c of activeConstraints) {
        if (c.b > EPSILON) {
          const allowedY = (c.limit - c.a * ix + EPSILON) / c.b;
          upperY = Math.min(upperY, Math.floor(allowedY));
        } else if (c.a * ix - c.limit > EPSILON) {
          upperY = -1;
          break;
        }
      }
      if (upperY >= 0) {
        evaluateIntCandidate(ix, upperY);
        evaluateIntCandidate(ix, 0);
      }
    }
  } else {
    // Para escalas muito grandes, avalia vizinhança inteira de todos os vértices viáveis
    for (const v of vertices) {
      const fx = Math.floor(v.x);
      const fy = Math.floor(v.y);
      for (let dx = -3; dx <= 1; dx++) {
        for (let dy = -3; dy <= 1; dy++) {
          evaluateIntCandidate(fx + dx, fy + dy);
        }
      }
    }
    evaluateIntCandidate(0, 0);
  }

  return {
    vertices,
    optimalVertex,
    optimalInteger,
    bottleneckIds: optimalVertex ? optimalVertex.activeConstraintIds : [],
    maxX,
    maxY,
  };
}
