import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedData } from '../data/seedData';
import type { AppState, Product, RawMaterial, StockMovement } from '../types/inventory';
import {
  buildRecipeMatrix,
  buildUnitCostVector,
  calculateFinalStock,
  calculateProductUnitCosts,
  calculateProductionConsumption,
  calculateSellingPrice,
} from '../utils/mathEngine';

const STORAGE_KEY = 'matestoque_confeitaria_v1';

interface StoreContextValue {
  state: AppState;
  didacticMode: boolean;
  setDidacticMode: (val: boolean) => void;
  /** Vetor U (custo unitário base de cada matéria-prima) */
  unitCosts: number[];
  /** Matriz R (m x n) já ajustada pelo fator de correção */
  recipeMatrix: number[][];
  /** Vetor K = U · R (custo unitário de cada produto) */
  productCosts: number[];
  /** Preços de venda calculados para cada produto */
  productPrices: number[];
  /** Lucro unitário (margem de contribuição) de cada produto */
  productProfits: number[];
  addMaterial: (material: Omit<RawMaterial, 'id'>) => void;
  updateMaterial: (material: RawMaterial) => void;
  deleteMaterial: (id: string) => void;
  restockMaterial: (id: string, amount: number, note?: string) => void;
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  setFixedCosts: (value: number) => void;
  registerProduction: (productionVector: number[], note?: string) => { ok: boolean; error?: string };
  restoreSeedData: () => void;
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (Array.isArray(parsed.materials) && Array.isArray(parsed.products)) {
      return {
        materials: parsed.materials,
        products: parsed.products,
        fixedCosts: typeof parsed.fixedCosts === 'number' ? parsed.fixedCosts : 2500,
        movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      };
    }
  } catch {
    // Fallback para dados iniciais
  }
  return createSeedData();
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [didacticMode, setDidacticMode] = useState<boolean>(true);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora erro de quota
    }
  }, [state]);

  const unitCosts = useMemo(() => buildUnitCostVector(state.materials), [state.materials]);
  const recipeMatrix = useMemo(
    () => buildRecipeMatrix(state.materials, state.products),
    [state.materials, state.products]
  );
  const productCosts = useMemo(
    () => calculateProductUnitCosts(unitCosts, recipeMatrix),
    [unitCosts, recipeMatrix]
  );
  const productPrices = useMemo(
    () =>
      state.products.map((p, idx) =>
        calculateSellingPrice(productCosts[idx] ?? 0, p.marginPercent, p.useManualPrice, p.manualPrice)
      ),
    [state.products, productCosts]
  );
  const productProfits = useMemo(
    () => productPrices.map((price, idx) => price - (productCosts[idx] ?? 0)),
    [productPrices, productCosts]
  );

  const addMaterial = (material: Omit<RawMaterial, 'id'>) => {
    const id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      materials: [...prev.materials, { ...material, id }],
    }));
  };

  const updateMaterial = (material: RawMaterial) => {
    setState((prev) => ({
      ...prev,
      materials: prev.materials.map((m) => (m.id === material.id ? material : m)),
    }));
  };

  const deleteMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      materials: prev.materials.filter((m) => m.id !== id),
      products: prev.products.map((p) => ({
        ...p,
        recipe: p.recipe.filter((r) => r.materialId !== id),
      })),
    }));
  };

  const restockMaterial = (id: string, amount: number, note?: string) => {
    if (amount <= 0) return;
    setState((prev) => {
      const mat = prev.materials.find((m) => m.id === id);
      if (!mat) return prev;
      const movement: StockMovement = {
        id: `mov_${Date.now()}`,
        date: new Date().toISOString(),
        type: 'entrada_reposicao',
        description: note?.trim() || `Reposição de ${mat.name}`,
        materialChanges: [
          {
            materialId: mat.id,
            materialName: mat.name,
            delta: amount,
            unit: mat.baseUnit,
          },
        ],
      };
      return {
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === id ? { ...m, currentStock: m.currentStock + amount } : m
        ),
        movements: [movement, ...prev.movements].slice(0, 50),
      };
    });
  };

  const addProduct = (product: Omit<Product, 'id'>) => {
    const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      products: [...prev.products, { ...product, id }],
    }));
  };

  const updateProduct = (product: Product) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === product.id ? product : p)),
    }));
  };

  const deleteProduct = (id: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const setFixedCosts = (value: number) => {
    setState((prev) => ({ ...prev, fixedCosts: Math.max(0, value) }));
  };

  const registerProduction = (
    productionVector: number[],
    note?: string
  ): { ok: boolean; error?: string } => {
    const totalUnits = productionVector.reduce((s, q) => s + q, 0);
    if (totalUnits <= 0) {
      return { ok: false, error: 'Informe pelo menos 1 unidade para produzir.' };
    }

    const consumption = calculateProductionConsumption(recipeMatrix, productionVector);
    const initialStock = state.materials.map((m) => m.currentStock);
    const finalStock = calculateFinalStock(initialStock, consumption);

    const insufficient = state.materials.filter((_, i) => finalStock[i] < -1e-7);
    if (insufficient.length > 0) {
      return {
        ok: false,
        error: `Estoque insuficiente de: ${insufficient.map((m) => m.name).join(', ')}.`,
      };
    }

    const prodMap: Record<string, number> = {};
    const summaryParts: string[] = [];
    state.products.forEach((p, idx) => {
      const qty = productionVector[idx] ?? 0;
      if (qty > 0) {
        prodMap[p.id] = qty;
        summaryParts.push(`${qty}× ${p.name}`);
      }
    });

    const movement: StockMovement = {
      id: `mov_${Date.now()}`,
      date: new Date().toISOString(),
      type: 'saida_producao',
      description: note?.trim() || `Produção: ${summaryParts.join(', ')}`,
      productionVector: prodMap,
      materialChanges: state.materials
        .map((m, i) => ({
          materialId: m.id,
          materialName: m.name,
          delta: -(consumption[i] ?? 0),
          unit: m.baseUnit,
        }))
        .filter((c) => Math.abs(c.delta) > 1e-7),
    };

    setState((prev) => ({
      ...prev,
      materials: prev.materials.map((m, i) => ({
        ...m,
        currentStock: Math.max(0, Number((finalStock[i] ?? 0).toFixed(6))),
      })),
      movements: [movement, ...prev.movements].slice(0, 50),
    }));

    return { ok: true };
  };

  const restoreSeedData = () => {
    setState(createSeedData());
  };

  const exportJson = () => JSON.stringify(state, null, 2);

  const importJson = (raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (!Array.isArray(parsed.materials) || !Array.isArray(parsed.products)) {
        return { ok: false, error: 'Arquivo JSON inválido: estrutura de materiais/produtos ausente.' };
      }
      setState({
        materials: parsed.materials,
        products: parsed.products,
        fixedCosts: typeof parsed.fixedCosts === 'number' ? parsed.fixedCosts : 2500,
        movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Não foi possível ler o JSON informado.' };
    }
  };

  return (
    <StoreContext.Provider
      value={{
        state,
        didacticMode,
        setDidacticMode,
        unitCosts,
        recipeMatrix,
        productCosts,
        productPrices,
        productProfits,
        addMaterial,
        updateMaterial,
        deleteMaterial,
        restockMaterial,
        addProduct,
        updateProduct,
        deleteProduct,
        setFixedCosts,
        registerProduction,
        restoreSeedData,
        exportJson,
        importJson,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider');
  return ctx;
}
