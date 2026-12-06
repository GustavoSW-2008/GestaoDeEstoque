import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Factory } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { calculateFinalStock, calculateProductionConsumption } from '../utils/mathEngine';

export const ProductionPage: React.FC = () => {
  const { state, recipeMatrix, productPrices, productProfits, registerProduction } = useStore();
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    state.products.forEach((p, idx) => {
      init[p.id] = idx === 0 ? 10 : idx === 1 ? 5 : 0;
    });
    return init;
  });
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const productionVector = useMemo(
    () => state.products.map((p) => Math.max(0, Math.floor(quantities[p.id] ?? 0))),
    [state.products, quantities]
  );

  const consumptionVector = useMemo(
    () => calculateProductionConsumption(recipeMatrix, productionVector),
    [recipeMatrix, productionVector]
  );

  const initialStock = useMemo(
    () => state.materials.map((m) => m.currentStock),
    [state.materials]
  );

  const finalStock = useMemo(
    () => calculateFinalStock(initialStock, consumptionVector),
    [initialStock, consumptionVector]
  );

  const hasShortage = finalStock.some((val) => val < -1e-7);
  const totalProduced = productionVector.reduce((s, q) => s + q, 0);

  const estimatedRevenue = productionVector.reduce(
    (s, q, idx) => s + q * (productPrices[idx] ?? 0),
    0
  );
  const estimatedProfit = productionVector.reduce(
    (s, q, idx) => s + q * (productProfits[idx] ?? 0),
    0
  );

  const chartData = state.materials.map((m, i) => {
    const consumed = consumptionVector[i] ?? 0;
    const pct = m.currentStock > 0 ? (consumed / m.currentStock) * 100 : consumed > 0 ? 999 : 0;
    return {
      name: m.name,
      percent: Number(pct.toFixed(1)),
      consumed,
      available: m.currentStock,
      final: finalStock[i] ?? 0,
      unit: m.baseUnit,
      shortage: (finalStock[i] ?? 0) < -1e-7,
    };
  });

  const handleConfirm = () => {
    const res = registerProduction(productionVector, note);
    if (res.ok) {
      setFeedback({ ok: true, msg: 'Saída confirmada e estoque abatido com sucesso!' });
      setNote('');
      const reset: Record<string, number> = {};
      state.products.forEach((p) => {
        reset[p.id] = 0;
      });
      setQuantities(reset);
    } else {
      setFeedback({ ok: false, msg: res.error ?? 'Erro ao registrar saída.' });
    }
    setTimeout(() => setFeedback(null), 5000);
  };

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Multiplicação C = R · P e Subtração de Vetores E_f = E₀ - C"
        concept="Álgebra Matricial"
      >
        <p className="text-xs text-slate-700">
          O vetor coluna de produção <strong>P</strong> multiplicado pela Matriz de Receitas <strong>R</strong> gera o
          vetor de consumo <strong>C</strong>. Em seguida, subtraímos <strong>C</strong> do estoque atual <strong>E₀</strong>:
        </p>
        <div className="bg-white p-3 rounded-lg border border-indigo-200 font-mono text-xs space-y-2 overflow-x-auto">
          <div>
            <strong>P</strong> = [{state.products.map((p, idx) => `${p.name}: ${productionVector[idx]}`).join('; ')}]ᵀ
          </div>
          <div className="space-y-1">
            {state.materials.map((m, i) => (
              <div key={m.id}>
                C[{m.name}] ={' '}
                {state.products
                  .map(
                    (_, j) =>
                      `(${formatNumber(recipeMatrix[i]?.[j] ?? 0, 3)} × ${productionVector[j]})`
                  )
                  .join(' + ')}{' '}
                = <strong>{formatNumber(consumptionVector[i] ?? 0, 3)} {m.baseUnit}</strong>
                {'  →  '}
                E_f = {formatNumber(initialStock[i] ?? 0, 2)} − {formatNumber(consumptionVector[i] ?? 0, 3)} ={' '}
                <strong className={(finalStock[i] ?? 0) < -1e-7 ? 'text-red-600' : 'text-emerald-700'}>
                  {formatNumber(finalStock[i] ?? 0, 3)} {m.baseUnit}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </DidacticPanel>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center gap-2.5 text-sm font-medium ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controles do Vetor de Produção P */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Vetor de Produção / Saída (P)</h2>
            <p className="text-xs text-slate-500">
              Ajuste as quantidades para simular o impacto no estoque em tempo real.
            </p>
          </div>

          <div className="space-y-4">
            {state.products.map((p, idx) => {
              const qty = productionVector[idx] ?? 0;
              return (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">{p.name}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={qty}
                        onChange={(e) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [p.id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-sm text-right font-mono"
                      />
                      <span className="text-xs text-slate-500">un</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.min(100, qty)}
                    onChange={(e) =>
                      setQuantities((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-center">
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-xs text-slate-500">Faturamento Previsto</div>
              <div className="text-base font-bold text-slate-900">
                {formatCurrency(estimatedRevenue)}
              </div>
            </div>
            <div className="bg-emerald-50 rounded-lg p-3">
              <div className="text-xs text-emerald-700">Margem Contribuição</div>
              <div className="text-base font-bold text-emerald-800">
                {formatCurrency(estimatedProfit)}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Encomenda festa sábado"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {hasShortage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Há matéria-prima insuficiente (saldo previsto negativo). Reduza a produção ou reponha o estoque antes de confirmar.
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={hasShortage || totalProduced <= 0}
            onClick={handleConfirm}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Factory className="w-4 h-4" />
            Confirmar Saída e Abater do Estoque
          </button>
        </div>

        {/* Gráfico de Consumo vs Estoque + Tabela E_f */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Consumo Previsto (% do Estoque Disponível)
                </h2>
                <p className="text-xs text-slate-500">
                  Linha tracejada em 100% indica o limite do estoque atual E₀.
                </p>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    domain={[0, (dataMax: number) => Math.max(110, Math.ceil(dataMax))]}
                    unit="%"
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: number) => [`${formatNumber(value, 1)}%`, 'Consumo']}
                  />
                  <ReferenceLine
                    x={100}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{ value: '100% (Limite)', position: 'top', fill: '#dc2626', fontSize: 11 }}
                  />
                  <Bar dataKey="percent" radius={[0, 6, 6, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.shortage
                            ? '#ef4444'
                            : entry.percent > 80
                            ? '#f59e0b'
                            : '#10b981'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              Saldo Previsto (E_f = E₀ − C)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Matéria-Prima</th>
                    <th className="px-4 py-2.5 text-right">Atual (E₀)</th>
                    <th className="px-4 py-2.5 text-right">Consumo (C)</th>
                    <th className="px-4 py-2.5 text-right">Previsto (E_f)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs">
                  {chartData.map((row) => (
                    <tr key={row.name} className={row.shortage ? 'bg-red-50/70' : ''}>
                      <td className="px-4 py-2.5 font-sans font-medium text-slate-900">
                        {row.name}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700">
                        {formatNumber(row.available, 2)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700">
                        -{formatNumber(row.consumed, 3)} {row.unit}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold ${
                          row.shortage ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatNumber(row.final, 3)} {row.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
