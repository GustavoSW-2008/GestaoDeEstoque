import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { calculateBreakEven } from '../utils/mathEngine';

export const FinancialPage: React.FC = () => {
  const { state, productCosts, productPrices, setFixedCosts } = useStore();
  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => state.products[0]?.id ?? ''
  );

  const productIndex = Math.max(
    0,
    state.products.findIndex((p) => p.id === selectedProductId)
  );
  const product = state.products[productIndex];
  const cv = productCosts[productIndex] ?? 0;
  const price = productPrices[productIndex] ?? 0;

  const breakEven = useMemo(
    () => calculateBreakEven(state.fixedCosts, cv, price),
    [state.fixedCosts, cv, price]
  );

  const chartData = useMemo(() => {
    const targetX = breakEven.integerBreakEven ?? 100;
    const maxX = Math.max(20, Math.ceil(targetX * 1.8));
    const steps = 12;
    const stepSize = Math.max(1, Math.ceil(maxX / steps));
    const points: Array<{ x: number; custo: number; faturamento: number; lucro: number }> = [];

    for (let x = 0; x <= maxX; x += stepSize) {
      points.push({
        x,
        custo: Number(breakEven.costAt(x).toFixed(2)),
        faturamento: Number(breakEven.revenueAt(x).toFixed(2)),
        lucro: Number(breakEven.profitAt(x).toFixed(2)),
      });
    }
    return points;
  }, [breakEven]);

  if (!product) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        Cadastre pelo menos um produto para analisar o ponto de equilíbrio.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Funções do 1º Grau: Custo C(x), Faturamento F(x) e Lucro L(x)"
        concept="Funções Afins (1º Grau)"
      >
        <p className="text-xs text-slate-700">
          Para o produto <strong>{product.name}</strong>, modelamos as receitas e despesas mensais como funções lineares de{' '}
          <span className="font-mono">x</span> (unidades vendidas):
        </p>
        <div className="bg-white p-3.5 rounded-lg border border-indigo-200 font-mono text-xs space-y-1.5">
          <div>
            <strong>Custo Total:</strong> C(x) = {formatCurrency(state.fixedCosts)} + {formatCurrency(cv)} · x
          </div>
          <div>
            <strong>Faturamento:</strong> F(x) = {formatCurrency(price)} · x
          </div>
          <div>
            <strong>Lucro:</strong> L(x) = F(x) − C(x) = ({formatCurrency(price)} − {formatCurrency(cv)}) · x −{' '}
            {formatCurrency(state.fixedCosts)} ={' '}
            <strong className="text-indigo-700">
              {formatCurrency(breakEven.contributionMargin)} · x − {formatCurrency(state.fixedCosts)}
            </strong>
          </div>
          {breakEven.isViable && breakEven.exactBreakEven !== null && (
            <div className="pt-1 border-t border-indigo-100 text-emerald-700">
              <strong>Ponto de Equilíbrio (L(x) = 0):</strong> x = {formatCurrency(state.fixedCosts)} /{' '}
              {formatCurrency(breakEven.contributionMargin)} = {formatNumber(breakEven.exactBreakEven, 2)} →{' '}
              <strong>{breakEven.integerBreakEven} unidades</strong>
            </div>
          )}
        </div>
      </DidacticPanel>

      {/* Controles */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Produto Analisado
          </label>
          <select
            value={product.id}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {state.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Custos Fixos Mensais — C_f (R$)
          </label>
          <input
            type="number"
            step="50"
            min="0"
            value={state.fixedCosts}
            onChange={(e) => setFixedCosts(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />
        </div>
      </div>

      {/* Cards de Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Margem de Contribuição Unitária</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {formatCurrency(breakEven.contributionMargin)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Preço ({formatCurrency(price)}) − Custo ({formatCurrency(cv)})
          </div>
        </div>

        <div className="bg-blue-50/70 rounded-xl border border-blue-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-blue-700">Ponto de Equilíbrio</div>
          <div className="mt-1 text-2xl font-bold text-blue-900">
            {breakEven.isViable ? `${breakEven.integerBreakEven} un/mês` : 'Inviável'}
          </div>
          <div className="text-xs text-blue-700 mt-1">
            {breakEven.isViable
              ? `Exato: ${formatNumber(breakEven.exactBreakEven ?? 0, 2)} un`
              : 'Preço deve ser maior que o custo'}
          </div>
        </div>

        <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-emerald-700">Faturamento no Equilíbrio</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">
            {breakEven.breakEvenRevenue !== null
              ? formatCurrency(breakEven.breakEvenRevenue)
              : '—'}
          </div>
          <div className="text-xs text-emerald-700 mt-1">
            A partir daqui cada unidade gera lucro líquido
          </div>
        </div>
      </div>

      {/* Gráfico de Cruzamento das Retas C(x) e F(x) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Cruzamento das Retas: Custo Total C(x) × Faturamento F(x)
            </h2>
            <p className="text-xs text-slate-500">
              À esquerda do ponto de equilíbrio há prejuízo (C(x) &gt; F(x)); à direita há lucro (F(x) &gt; C(x)).
            </p>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 15, right: 30, left: 20, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, 'dataMax']}
                label={{ value: 'Quantidade (x)', position: 'insideBottomRight', offset: -5, fontSize: 12 }}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                tickFormatter={(v: number) => `R$ ${v}`}
                tick={{ fontSize: 12 }}
                width={85}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatCurrency(value), name]}
                labelFormatter={(label) => `Quantidade: ${label} un`}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="custo"
                name="Custo Total C(x)"
                stroke="#ef4444"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="faturamento"
                name="Faturamento F(x)"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={false}
              />
              {breakEven.isViable &&
                breakEven.exactBreakEven !== null &&
                breakEven.integerBreakEven !== null && (
                  <>
                    <ReferenceLine
                      x={breakEven.exactBreakEven}
                      stroke="#6366f1"
                      strokeDasharray="4 4"
                    />
                    <ReferenceDot
                      x={breakEven.exactBreakEven}
                      y={breakEven.costAt(breakEven.exactBreakEven)}
                      r={6}
                      fill="#4f46e5"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  </>
                )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
