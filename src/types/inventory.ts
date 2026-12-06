export type Unit = 'kg' | 'g' | 'L' | 'mL' | 'un';

export interface RawMaterial {
  id: string;
  name: string;
  baseUnit: Unit;
  packageQuantity: number;
  packageUnit: Unit;
  packagePrice: number;
  /** Taxa de perda decimal entre 0 e 0.80 (ex.: 0.02 = 2%) */
  lossRate: number;
  /** Estoque atual (E₀) na unidade base */
  currentStock: number;
  /** Limite mínimo para alerta visual na unidade base */
  minStock: number;
}

export interface RecipeItem {
  materialId: string;
  /** Quantidade líquida usada na receita na unidade especificada */
  quantity: number;
  unit: Unit;
}

export interface Product {
  id: string;
  name: string;
  /** Margem percentual sobre o custo (ex.: 150 = 150%) */
  marginPercent: number;
  manualPrice: number | null;
  useManualPrice: boolean;
  recipe: RecipeItem[];
}

export interface MaterialChange {
  materialId: string;
  materialName: string;
  delta: number;
  unit: Unit;
}

export interface StockMovement {
  id: string;
  date: string;
  type: 'saida_producao' | 'entrada_reposicao';
  description: string;
  productionVector?: Record<string, number>;
  materialChanges: MaterialChange[];
}

export interface AppState {
  materials: RawMaterial[];
  products: Product[];
  /** Custos fixos mensais (Cf) em R$ */
  fixedCosts: number;
  movements: StockMovement[];
}
