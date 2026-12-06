import React, { useState } from 'react';
import { AlertTriangle, Edit3, PackagePlus, Plus, Trash2, X } from 'lucide-react';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import type { RawMaterial, Unit } from '../types/inventory';
import { formatCurrency, formatNumber, formatPercent } from '../utils/formatters';
import {
  applyLossFactor,
  calculateBaseUnitCost,
  convertUnit,
  getCompatibleUnits,
} from '../utils/mathEngine';

const ALL_UNITS: Unit[] = ['kg', 'g', 'L', 'mL', 'un'];

interface MaterialFormState {
  name: string;
  baseUnit: Unit;
  packageQuantity: number;
  packageUnit: Unit;
  packagePrice: number;
  lossPercent: number;
  currentStock: number;
  minStock: number;
}

const DEFAULT_FORM: MaterialFormState = {
  name: '',
  baseUnit: 'kg',
  packageQuantity: 1,
  packageUnit: 'kg',
  packagePrice: 10,
  lossPercent: 0,
  currentStock: 10,
  minStock: 2,
};

export const MaterialsPage: React.FC = () => {
  const { state, unitCosts, addMaterial, updateMaterial, deleteMaterial, restockMaterial } =
    useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<MaterialFormState>(DEFAULT_FORM);
  const [restockTarget, setRestockTarget] = useState<RawMaterial | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(5);

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setShowForm(true);
  };

  const openEdit = (m: RawMaterial) => {
    setEditingId(m.id);
    setForm({
      name: m.name,
      baseUnit: m.baseUnit,
      packageQuantity: m.packageQuantity,
      packageUnit: m.packageUnit,
      packagePrice: m.packagePrice,
      lossPercent: Number((m.lossRate * 100).toFixed(2)),
      currentStock: m.currentStock,
      minStock: m.minStock,
    });
    setShowForm(true);
  };

  const handleBaseUnitChange = (newBase: Unit) => {
    const compat = getCompatibleUnits(newBase);
    setForm((prev) => ({
      ...prev,
      baseUnit: newBase,
      packageUnit: compat.includes(prev.packageUnit) ? prev.packageUnit : newBase,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      name: form.name.trim(),
      baseUnit: form.baseUnit,
      packageQuantity: Math.max(0.001, form.packageQuantity),
      packageUnit: form.packageUnit,
      packagePrice: Math.max(0, form.packagePrice),
      lossRate: Math.min(0.8, Math.max(0, form.lossPercent / 100)),
      currentStock: Math.max(0, form.currentStock),
      minStock: Math.max(0, form.minStock),
    };
    if (editingId) {
      updateMaterial({ ...payload, id: editingId });
    } else {
      addMaterial(payload);
    }
    setShowForm(false);
  };

  const previewCost = calculateBaseUnitCost(
    form.packagePrice,
    form.packageQuantity,
    form.packageUnit,
    form.baseUnit
  );

  const firstMat = state.materials[0];
  const firstUnitCost = unitCosts[0] ?? 0;

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Regra de Três Simples, Conversão de Unidades e Fator de Correção"
        concept="Razão, Proporção e Porcentagem"
      >
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white p-3.5 rounded-lg border border-indigo-200 space-y-1.5">
            <div className="font-semibold text-indigo-800">
              1. Custo Unitário Base (Regra de Três)
            </div>
            <p className="text-xs text-slate-600">
              Convertemos a embalagem para a unidade base de uso e dividimos o preço pago pela quantidade convertida:
            </p>
            <div className="font-mono text-xs bg-slate-50 p-2 rounded border border-slate-200">
              custo_base = Preço / Qtd_convertida
              {firstMat && (
                <div className="mt-1 text-indigo-700">
                  Ex ({firstMat.name}): {formatCurrency(firstMat.packagePrice)} /{' '}
                  {formatNumber(
                    convertUnit(firstMat.packageQuantity, firstMat.packageUnit, firstMat.baseUnit),
                    3
                  )}{' '}
                  {firstMat.baseUnit} = <strong>{formatCurrency(firstUnitCost)}/{firstMat.baseUnit}</strong>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-indigo-200 space-y-1.5">
            <div className="font-semibold text-indigo-800">
              2. Fator de Correção por Perda (Desperdício p)
            </div>
            <p className="text-xs text-slate-600">
              Se p% do insumo se perde no preparo, apenas (1 − p) é aproveitado. Logo, o consumo real do estoque é:
            </p>
            <div className="font-mono text-xs bg-slate-50 p-2 rounded border border-slate-200">
              Q_real = Q_receita / (1 - p)
              {firstMat && (
                <div className="mt-1 text-indigo-700">
                  Ex ({firstMat.name}, p = {formatPercent(firstMat.lossRate)}): 1 {firstMat.baseUnit}{' '}
                  líquido consome{' '}
                  <strong>
                    {formatNumber(applyLossFactor(1, firstMat.lossRate), 4)} {firstMat.baseUnit}
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </DidacticPanel>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Cadastro de Matérias-Primas</h2>
          <p className="text-sm text-slate-500">
            Configure embalagens de compra, perdas de processo e controle o estoque atual (E₀).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nova Matéria-Prima
        </button>
      </div>

      {/* Tabela de Matérias-Primas */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-3">Insumo</th>
                <th className="px-4 py-3">Embalagem Compra</th>
                <th className="px-4 py-3">Custo Base (U)</th>
                <th className="px-4 py-3">Perda / Fator</th>
                <th className="px-4 py-3">Estoque (E₀)</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.materials.map((m, idx) => {
                const isLow = m.currentStock <= m.minStock;
                const fc = applyLossFactor(1, m.lossRate);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        {isLow && (
                          <AlertTriangle
                            className="w-4 h-4 text-red-500 shrink-0"
                            aria-label="Estoque crítico"
                          />
                        )}
                        <span>{m.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatNumber(m.packageQuantity, 2)} {m.packageUnit} por{' '}
                      <strong>{formatCurrency(m.packagePrice)}</strong>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-900">
                      {formatCurrency(unitCosts[idx] ?? 0)}/{m.baseUnit}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-slate-900">{formatPercent(m.lossRate)}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        FC = {formatNumber(fc, 4)}×
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          isLow
                            ? 'bg-red-100 text-red-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {formatNumber(m.currentStock, 2)} {m.baseUnit}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Mín: {formatNumber(m.minStock, 2)} {m.baseUnit}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRestockTarget(m);
                            setRestockAmount(m.packageQuantity);
                          }}
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          title="Repor estoque"
                        >
                          <PackagePlus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Editar matéria-prima"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMaterial(m.id)}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                          title="Excluir matéria-prima"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar/Editar Matéria-Prima */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingId ? 'Editar Matéria-Prima' : 'Nova Matéria-Prima'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Ex.: Chocolate em Pó"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unidade Base
                  </label>
                  <select
                    value={form.baseUnit}
                    onChange={(e) => handleBaseUnitChange(e.target.value as Unit)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {ALL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  Embalagem de Compra (Regra de Três Automática)
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Quantidade</label>
                    <input
                      type="number"
                      step="any"
                      min="0.001"
                      required
                      value={form.packageQuantity}
                      onChange={(e) =>
                        setForm({ ...form, packageQuantity: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Unidade</label>
                    <select
                      value={form.packageUnit}
                      onChange={(e) => setForm({ ...form, packageUnit: e.target.value as Unit })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    >
                      {getCompatibleUnits(form.baseUnit).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Preço Pago (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.packagePrice}
                      onChange={(e) => setForm({ ...form, packagePrice: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                </div>
                <div className="text-xs text-blue-700 font-mono">
                  Custo unitário calculado: <strong>{formatCurrency(previewCost)}/{form.baseUnit}</strong>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Perda (%) (0–80%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="80"
                    value={form.lossPercent}
                    onChange={(e) => setForm({ ...form, lossPercent: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estoque ({form.baseUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.currentStock}
                    onChange={(e) => setForm({ ...form, currentStock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mínimo ({form.baseUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.minStock}
                    onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reposição */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Repor {restockTarget.name}</h3>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantidade a adicionar ({restockTarget.baseUnit})
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                value={restockAmount}
                onChange={(e) => setRestockAmount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="text-xs text-slate-500 mt-1">
                Novo saldo previsto:{' '}
                <strong>
                  {formatNumber(restockTarget.currentStock + Math.max(0, restockAmount), 2)}{' '}
                  {restockTarget.baseUnit}
                </strong>
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  restockMaterial(restockTarget.id, restockAmount);
                  setRestockTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                Confirmar Entrada
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
