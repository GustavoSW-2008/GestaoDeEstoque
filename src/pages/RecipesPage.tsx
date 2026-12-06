import React, { useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import type { Product, RecipeItem, Unit } from '../types/inventory';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { getCompatibleUnits } from '../utils/mathEngine';

export const RecipesPage: React.FC = () => {
  const {
    state,
    unitCosts,
    recipeMatrix,
    productCosts,
    productPrices,
    productProfits,
    addProduct,
    updateProduct,
    deleteProduct,
  } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [marginPercent, setMarginPercent] = useState(150);
  const [useManualPrice, setUseManualPrice] = useState(false);
  const [manualPrice, setManualPrice] = useState<number>(0);
  const [recipe, setRecipe] = useState<RecipeItem[]>([]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setMarginPercent(150);
    setUseManualPrice(false);
    setManualPrice(0);
    setRecipe(
      state.materials[0]
        ? [{ materialId: state.materials[0].id, quantity: 0.1, unit: state.materials[0].baseUnit }]
        : []
    );
    setShowForm(true);
  };

  const openEdit = (p: Product, idx: number) => {
    setEditingId(p.id);
    setName(p.name);
    setMarginPercent(p.marginPercent);
    setUseManualPrice(p.useManualPrice);
    setManualPrice(p.manualPrice ?? Number((productPrices[idx] ?? 0).toFixed(2)));
    setRecipe(p.recipe.map((r) => ({ ...r })));
    setShowForm(true);
  };

  const addRecipeRow = () => {
    const first = state.materials[0];
    if (!first) return;
    setRecipe((prev) => [...prev, { materialId: first.id, quantity: 0.1, unit: first.baseUnit }]);
  };

  const updateRecipeRow = (index: number, patch: Partial<RecipeItem>) => {
    setRecipe((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, ...patch };
        if (patch.materialId) {
          const mat = state.materials.find((m) => m.id === patch.materialId);
          if (mat) next.unit = mat.baseUnit;
        }
        return next;
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      marginPercent: Math.max(0, marginPercent),
      useManualPrice,
      manualPrice: useManualPrice ? Math.max(0, manualPrice) : null,
      recipe: recipe.filter((r) => r.quantity > 0),
    };
    if (editingId) {
      updateProduct({ ...payload, id: editingId });
    } else {
      addProduct(payload);
    }
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Multiplicação de Matrizes: Custo Unitário K = U · R e Precificação"
        concept="Matrizes e Porcentagem"
      >
        <p className="text-xs text-slate-700">
          Multiplicamos o vetor linha de custos unitários <strong>U</strong> (1 × {state.materials.length}) pela{' '}
          <strong>Matriz de Receitas R</strong> ({state.materials.length} × {state.products.length}, já corrigida pelas perdas) para obter o custo de cada produto <strong>K = U · R</strong>:
        </p>
        <div className="bg-white p-3 rounded-lg border border-indigo-200 font-mono text-xs overflow-x-auto space-y-2">
          {state.products.map((p, j) => (
            <div key={p.id}>
              <span className="font-semibold text-indigo-700">K[{p.name}]</span> ={' '}
              {state.materials
                .map((_, i) => `(${formatCurrency(unitCosts[i] ?? 0)} × ${formatNumber(recipeMatrix[i]?.[j] ?? 0, 4)})`)
                .join(' + ')}{' '}
              = <strong>{formatCurrency(productCosts[j] ?? 0)}</strong>
              {'  →  '}
              P_venda = {formatCurrency(productCosts[j] ?? 0)} × (1 + {formatNumber(p.marginPercent, 1)}%) ={' '}
              <strong className="text-emerald-700">{formatCurrency(productPrices[j] ?? 0)}</strong>
            </div>
          ))}
        </div>
      </DidacticPanel>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Matriz de Receitas (R) & Precificação</h2>
          <p className="text-sm text-slate-500">
            Valores na matriz já incluem o fator de correção de perda de cada ingrediente.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {/* Matriz R interativa */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">
            Matriz R ({state.materials.length} insumos × {state.products.length} produtos)
          </span>
          <span className="text-xs font-mono text-slate-500">R[i,j] = Q_receita / (1 - perda_i)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Matéria-Prima (i)</th>
                <th className="px-4 py-3">Custo U[i]</th>
                {state.products.map((p) => (
                  <th key={p.id} className="px-4 py-3 text-right">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-xs">
              {state.materials.map((m, i) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-sans font-medium text-slate-900">
                    {m.name} <span className="text-slate-400">({m.baseUnit})</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatCurrency(unitCosts[i] ?? 0)}</td>
                  {state.products.map((p, j) => (
                    <td key={p.id} className="px-4 py-3 text-right text-slate-800">
                      {formatNumber(recipeMatrix[i]?.[j] ?? 0, 4)} {m.baseUnit}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-indigo-50/70 border-t-2 border-indigo-200 font-mono text-xs font-semibold">
              <tr>
                <td className="px-4 py-3 font-sans text-indigo-900" colSpan={2}>
                  Custo Unitário Total (K = U · R)
                </td>
                {state.products.map((p, j) => (
                  <td key={p.id} className="px-4 py-3 text-right text-indigo-900">
                    {formatCurrency(productCosts[j] ?? 0)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Cards de Precificação por Produto */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.products.map((p, idx) => {
          const cost = productCosts[idx] ?? 0;
          const price = productPrices[idx] ?? 0;
          const profit = productProfits[idx] ?? 0;
          const effectiveMargin = cost > 0 ? (profit / cost) * 100 : 0;

          return (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base text-slate-900">{p.name}</h3>
                    <span className="text-xs text-slate-500">
                      {p.useManualPrice
                        ? 'Preço manual'
                        : `Margem configurada: ${formatNumber(p.marginPercent, 1)}%`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(p, idx)}
                      className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                      title="Editar ficha técnica"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(p.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      title="Excluir produto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  {p.recipe.map((item, rIdx) => {
                    const mat = state.materials.find((m) => m.id === item.materialId);
                    if (!mat) return null;
                    return (
                      <div key={`${item.materialId}-${rIdx}`} className="flex justify-between">
                        <span>{mat.name}</span>
                        <span className="font-mono">
                          {formatNumber(item.quantity, 3)} {item.unit}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2.5 rounded-lg">
                  <div>
                    <div className="text-[11px] text-slate-500">Custo (K)</div>
                    <div className="text-xs font-bold text-slate-800">{formatCurrency(cost)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Venda</div>
                    <div className="text-xs font-bold text-blue-700">{formatCurrency(price)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Lucro/un</div>
                    <div className="text-xs font-bold text-emerald-700">
                      +{formatCurrency(profit)}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-center text-slate-500 font-mono">
                  Markup efetivo: {formatNumber(effectiveMargin, 1)}%
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Criar/Editar Produto */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingId ? 'Editar Ficha Técnica' : 'Novo Produto'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do Produto
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Ex.: Cupcake de Chocolate"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Precificação</span>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useManualPrice}
                      onChange={(e) => setUseManualPrice(e.target.checked)}
                    />
                    Usar preço manual
                  </label>
                </div>
                {!useManualPrice ? (
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Margem sobre custo (%) — P_venda = c · (1 + m)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={marginPercent}
                      onChange={(e) => setMarginPercent(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Preço de Venda Manual (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={manualPrice}
                      onChange={(e) => setManualPrice(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Ingredientes da Receita (Quantidade líquida)
                  </span>
                  <button
                    type="button"
                    onClick={addRecipeRow}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    + Adicionar Ingrediente
                  </button>
                </div>

                {recipe.map((item, idx) => {
                  const mat = state.materials.find((m) => m.id === item.materialId);
                  const compatUnits = mat ? getCompatibleUnits(mat.baseUnit) : (['un'] as Unit[]);
                  return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <select
                        value={item.materialId}
                        onChange={(e) => updateRecipeRow(idx, { materialId: e.target.value })}
                        className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                      >
                        {state.materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.quantity}
                        onChange={(e) =>
                          updateRecipeRow(idx, { quantity: Number(e.target.value) })
                        }
                        className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) => updateRecipeRow(idx, { unit: e.target.value as Unit })}
                        className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                      >
                        {compatUnits.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setRecipe((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
