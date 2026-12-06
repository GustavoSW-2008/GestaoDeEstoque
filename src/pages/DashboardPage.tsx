import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Package,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import type { PageId } from '../components/Layout';
import { formatCurrency, formatDateTime, formatNumber, formatPercent } from '../utils/formatters';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { state, unitCosts, productCosts, productPrices, productProfits } = useStore();

  const totalInventoryValue = state.materials.reduce(
    (sum, m, i) => sum + m.currentStock * (unitCosts[i] ?? 0),
    0
  );

  const criticalMaterials = state.materials.filter((m) => m.currentStock <= m.minStock);

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Visão Integrada dos Pilares Matemáticos"
        concept="Matrizes, Razão e Funções"
      >
        <p>
          Este painel consolida os resultados calculados em tempo real a partir dos vetores e matrizes do seu negócio:
        </p>
        <div className="grid sm:grid-cols-2 gap-3 font-mono text-xs bg-white p-3 rounded-lg border border-indigo-200">
          <div>
            <div className="text-indigo-700 font-semibold mb-1">Vetor Estoque Atual (E₀):</div>
            <div>
              E₀ = [{state.materials.map((m) => `${formatNumber(m.currentStock, 2)} ${m.baseUnit}`).join('; ')}]
            </div>
          </div>
          <div>
            <div className="text-indigo-700 font-semibold mb-1">Vetor Custo Unitário Base (U):</div>
            <div>
              U = [{unitCosts.map((u) => formatCurrency(u)).join('; ')}]
            </div>
          </div>
          <div className="sm:col-span-2">
            <div className="text-indigo-700 font-semibold mb-1">
              Valor Total em Estoque (Produto Escalar E₀ · U):
            </div>
            <div>
              V = Σ (E₀[i] × U[i]) ={' '}
              {state.materials
                .map((m, i) => `(${formatNumber(m.currentStock)} × ${formatCurrency(unitCosts[i] ?? 0)})`)
                .join(' + ')}{' '}
              = <strong>{formatCurrency(totalInventoryValue)}</strong>
            </div>
          </div>
        </div>
      </DidacticPanel>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Produtos Cadastrados</span>
            <ShoppingBag className="w-5 h-5 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{state.products.length}</div>
          <button
            type="button"
            onClick={() => onNavigate('recipes')}
            className="mt-2 text-xs font-medium text-blue-600 hover:underline"
          >
            Ver fichas técnicas →
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Valor em Estoque</span>
            <Wallet className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatCurrency(totalInventoryValue)}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {state.materials.length} matérias-primas ativas
          </p>
        </div>

        <div
          className={`rounded-xl border p-5 shadow-sm ${
            criticalMaterials.length > 0
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
            <span>Alertas de Estoque</span>
            {criticalMaterials.length > 0 ? (
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            )}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {criticalMaterials.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="mt-2 text-xs font-medium text-blue-600 hover:underline"
          >
            {criticalMaterials.length > 0 ? 'Repor insumos críticos →' : 'Níveis saudáveis →'}
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Custos Fixos Mensais</span>
            <TrendingUp className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatCurrency(state.fixedCosts)}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('financial')}
            className="mt-2 text-xs font-medium text-blue-600 hover:underline"
          >
            Analisar ponto de equilíbrio →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status das Matérias-Primas */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-slate-600" />
              <h2 className="font-semibold text-slate-900">Níveis de Estoque (E₀)</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('materials')}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Gerenciar
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {state.materials.map((m, idx) => {
              const isCritical = m.currentStock <= m.minStock;
              const isLow = !isCritical && m.currentStock <= m.minStock * 1.5;
              return (
                <div key={m.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-slate-900">{m.name}</div>
                    <div className="text-xs text-slate-500">
                      Custo base: {formatCurrency(unitCosts[idx] ?? 0)}/{m.baseUnit} · Perda:{' '}
                      {formatPercent(m.lossRate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        isCritical
                          ? 'bg-red-100 text-red-800'
                          : isLow
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {formatNumber(m.currentStock, 2)} {m.baseUnit}
                    </span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Mín: {formatNumber(m.minStock, 2)} {m.baseUnit}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Resumo de Produtos e Rentabilidade */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-slate-600" />
              <h2 className="font-semibold text-slate-900">Catálogo & Margem Unitária</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('optimizer')}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Otimizar Lucro →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {state.products.map((p, idx) => (
              <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">
                    Custo (K): {formatCurrency(productCosts[idx] ?? 0)} · Preço:{' '}
                    {formatCurrency(productPrices[idx] ?? 0)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-emerald-700">
                    +{formatCurrency(productProfits[idx] ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">lucro / un</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Últimas Movimentações */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Últimas Movimentações de Estoque</h2>
          <button
            type="button"
            onClick={() => onNavigate('production')}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Registrar nova saída →
          </button>
        </div>
        {state.movements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhuma saída ou reposição registrada ainda. Vá até{' '}
            <button
              type="button"
              onClick={() => onNavigate('production')}
              className="text-blue-600 font-medium hover:underline"
            >
              Saída & Baixa
            </button>{' '}
            para simular e registrar sua primeira produção!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {state.movements.slice(0, 6).map((mov) => (
              <div key={mov.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 p-1.5 rounded-lg ${
                      mov.type === 'saida_producao'
                        ? 'bg-red-50 text-red-600'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    {mov.type === 'saida_producao' ? (
                      <ArrowDownRight className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-slate-900">{mov.description}</div>
                    <div className="text-xs text-slate-500">{formatDateTime(mov.date)}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:justify-end">
                  {mov.materialChanges.map((c) => (
                    <span
                      key={c.materialId}
                      className={`text-xs font-mono px-2 py-0.5 rounded ${
                        c.delta < 0
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {c.materialName}: {c.delta > 0 ? '+' : ''}
                      {formatNumber(c.delta, 2)} {c.unit}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
