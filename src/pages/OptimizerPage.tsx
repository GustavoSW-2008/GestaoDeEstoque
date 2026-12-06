import React, { useMemo, useState } from 'react';
import { Award, AlertTriangle, Crosshair } from 'lucide-react';
import { DidacticPanel } from '../components/DidacticPanel';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { solveLinearProgram2D, type LinearConstraint2D } from '../utils/mathEngine';

const LINE_COLORS = [
  '#2563eb', // blue-600
  '#dc2626', // red-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
  '#0891b2', // cyan-600
  '#db2777', // pink-600
];

export const OptimizerPage: React.FC = () => {
  const { state, recipeMatrix, productProfits } = useStore();

  const [prodXId, setProdXId] = useState<string>(() => state.products[0]?.id ?? '');
  const [prodYId, setProdYId] = useState<string>(
    () => state.products[1]?.id ?? state.products[0]?.id ?? ''
  );
  const [hoveredVertexIdx, setHoveredVertexIdx] = useState<number | null>(null);

  const idxX = state.products.findIndex((p) => p.id === prodXId);
  const idxY = state.products.findIndex((p) => p.id === prodYId);

  const prodX = state.products[idxX >= 0 ? idxX : 0];
  const prodY = state.products[idxY >= 0 ? idxY : Math.min(1, state.products.length - 1)];
  const safeIdxX = idxX >= 0 ? idxX : 0;
  const safeIdxY = idxY >= 0 ? idxY : Math.min(1, state.products.length - 1);

  const profitX = productProfits[safeIdxX] ?? 0;
  const profitY = productProfits[safeIdxY] ?? 0;

  const constraints: LinearConstraint2D[] = useMemo(() => {
    return state.materials.map((m, i) => ({
      id: m.id,
      label: m.name,
      unit: m.baseUnit,
      a: recipeMatrix[i]?.[safeIdxX] ?? 0,
      b: recipeMatrix[i]?.[safeIdxY] ?? 0,
      limit: m.currentStock,
    }));
  }, [state.materials, recipeMatrix, safeIdxX, safeIdxY]);

  const solution = useMemo(
    () => solveLinearProgram2D(constraints, profitX, profitY),
    [constraints, profitX, profitY]
  );

  if (state.products.length < 2 || !prodX || !prodY) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        Cadastre pelo menos 2 produtos para usar o otimizador no plano cartesiano.
      </div>
    );
  }

  // Dimensões do SVG
  const width = 640;
  const height = 440;
  const pad = { top: 24, right: 28, bottom: 48, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Escala do plano cartesiano (inclui folga de 15% acima da região viável)
  const plotMaxX = Math.max(5, Math.ceil(solution.maxX * 1.18));
  const plotMaxY = Math.max(5, Math.ceil(solution.maxY * 1.18));

  const toSvgX = (x: number) => pad.left + (x / plotMaxX) * plotW;
  const toSvgY = (y: number) => pad.top + plotH - (y / plotMaxY) * plotH;

  // Calcula segmento de reta ax + by = c dentro da caixa [0, plotMaxX] x [0, plotMaxY]
  const getLineSegment = (a: number, b: number, c: number) => {
    const pts: Array<{ x: number; y: number }> = [];
    if (b > 1e-9) {
      const yAt0 = c / b;
      if (yAt0 >= -1e-7 && yAt0 <= plotMaxY + 1e-7) pts.push({ x: 0, y: Math.max(0, yAt0) });
      const yAtMax = (c - a * plotMaxX) / b;
      if (yAtMax >= -1e-7 && yAtMax <= plotMaxY + 1e-7)
        pts.push({ x: plotMaxX, y: Math.max(0, yAtMax) });
    }
    if (a > 1e-9) {
      const xAt0 = c / a;
      if (xAt0 >= -1e-7 && xAt0 <= plotMaxX + 1e-7) pts.push({ x: Math.max(0, xAt0), y: 0 });
      const xAtMax = (c - b * plotMaxY) / a;
      if (xAtMax >= -1e-7 && xAtMax <= plotMaxX + 1e-7)
        pts.push({ x: Math.max(0, xAtMax), y: plotMaxY });
    }
    // Deduplica e pega os 2 extremos
    const unique: Array<{ x: number; y: number }> = [];
    for (const p of pts) {
      if (!unique.some((u) => Math.hypot(u.x - p.x, u.y - p.y) < 1e-4)) {
        unique.push(p);
      }
    }
    if (unique.length < 2) return null;
    return [unique[0], unique[1]] as const;
  };

  const polygonPoints = solution.vertices
    .map((v) => `${toSvgX(v.x).toFixed(1)},${toSvgY(v.y).toFixed(1)}`)
    .join(' ');

  const xTicks = Array.from({ length: 6 }, (_, i) => Number(((plotMaxX / 5) * i).toFixed(1)));
  const yTicks = Array.from({ length: 6 }, (_, i) => Number(((plotMaxY / 5) * i).toFixed(1)));

  const bottleneckNames = constraints
    .filter((c) => solution.bottleneckIds.includes(c.id))
    .map((c) => c.label);

  const intBottleneckNames = solution.optimalInteger
    ? constraints
        .filter((c) => solution.optimalInteger!.bottleneckIds.includes(c.id))
        .map((c) => c.label)
    : [];

  return (
    <div className="space-y-6">
      <DidacticPanel
        title="Programação Linear: Sistema de Inequações, Região Viável e Função Objetivo"
        concept="Sistemas Lineares 2×2 e Inequações"
      >
        <div className="grid md:grid-cols-2 gap-4 font-mono text-xs">
          <div className="bg-white p-3.5 rounded-lg border border-indigo-200 space-y-1.5">
            <div className="font-sans font-semibold text-indigo-800">
              Sistema de Inequações Restritivas (x = {prodX.name}, y = {prodY.name})
            </div>
            {constraints
              .filter((c) => c.a > 0 || c.b > 0)
              .map((c) => (
                <div key={c.id}>
                  {formatNumber(c.a, 3)}x + {formatNumber(c.b, 3)}y ≤ {formatNumber(c.limit, 2)}{' '}
                  <span className="text-slate-400">({c.label})</span>
                </div>
              ))}
            <div className="text-slate-500">x ≥ 0, y ≥ 0</div>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-indigo-200 space-y-1.5">
            <div className="font-sans font-semibold text-indigo-800">
              Função Objetivo (Maximizar Lucro)
            </div>
            <div className="text-sm font-bold text-emerald-700">
              L(x, y) = {formatCurrency(profitX)}·x + {formatCurrency(profitY)}·y
            </div>
            <p className="font-sans text-slate-600 text-xs">
              Pelo Teorema Fundamental da Programação Linear, o lucro máximo ocorre em um dos{' '}
              <strong>{solution.vertices.length} vértices</strong> da Região Viável (encontrados resolvendo pares de equações 2×2).
            </p>
          </div>
        </div>
      </DidacticPanel>

      {/* Seletores dos 2 Produtos */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Produto no Eixo X (Horizontal)
          </label>
          <select
            value={prodX.id}
            onChange={(e) => setProdXId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {state.products.map((p) => (
              <option key={p.id} value={p.id} disabled={p.id === prodY.id}>
                {p.name}
              </option>
            ))}
          </select>
          <div className="text-xs text-slate-500 mt-1">
            Lucro unitário: <strong>{formatCurrency(profitX)}</strong>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Produto no Eixo Y (Vertical)
          </label>
          <select
            value={prodY.id}
            onChange={(e) => setProdYId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {state.products.map((p) => (
              <option key={p.id} value={p.id} disabled={p.id === prodX.id}>
                {p.name}
              </option>
            ))}
          </select>
          <div className="text-xs text-slate-500 mt-1">
            Lucro unitário: <strong>{formatCurrency(profitY)}</strong>
          </div>
        </div>
      </div>

      {/* Cards de Resultado Ótimo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-50/80 rounded-xl border border-emerald-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 uppercase">
            <Award className="w-4 h-4" />
            Melhor Produção Inteira
          </div>
          {solution.optimalInteger ? (
            <>
              <div className="mt-2 text-xl font-bold text-emerald-950">
                {solution.optimalInteger.x}× {prodX.name} + {solution.optimalInteger.y}× {prodY.name}
              </div>
              <div className="mt-1 text-sm font-semibold text-emerald-700">
                Lucro Máximo: {formatCurrency(solution.optimalInteger.profit)}
              </div>
            </>
          ) : (
            <div className="mt-2 text-sm text-slate-600">Sem combinação inteira viável.</div>
          )}
        </div>

        <div className="bg-indigo-50/80 rounded-xl border border-indigo-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 uppercase">
            <Crosshair className="w-4 h-4" />
            Vértice Ótimo (Real)
          </div>
          {solution.optimalVertex ? (
            <>
              <div className="mt-2 text-xl font-bold font-mono text-indigo-950">
                ({formatNumber(solution.optimalVertex.x, 2)}; {formatNumber(solution.optimalVertex.y, 2)})
              </div>
              <div className="mt-1 text-sm font-semibold text-indigo-700">
                Lucro Teórico: {formatCurrency(solution.optimalVertex.profit)}
              </div>
            </>
          ) : (
            <div className="mt-2 text-sm text-slate-600">—</div>
          )}
        </div>

        <div className="bg-amber-50/80 rounded-xl border border-amber-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 uppercase">
            <AlertTriangle className="w-4 h-4" />
            Insumos Gargalo
          </div>
          <div className="mt-2 text-sm font-bold text-amber-950">
            {bottleneckNames.length > 0
              ? bottleneckNames.join(', ')
              : intBottleneckNames.length > 0
              ? intBottleneckNames.join(', ')
              : 'Nenhum gargalo ativo'}
          </div>
          <p className="mt-1 text-xs text-amber-800">
            São as matérias-primas que se esgotam primeiro e limitam um lucro ainda maior.
          </p>
        </div>
      </div>

      {/* Plano Cartesiano Interativo + Tabela de Vértices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Plano Cartesiano — Região Viável e Retas de Restrição
            </h2>
            <p className="text-xs text-slate-500">
              A área sombreada representa todas as combinações possíveis dentro do estoque atual E₀.
            </p>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto max-h-[440px] select-none"
              role="img"
              aria-label="Plano cartesiano das inequações de produção"
            >
              {/* Grid */}
              {xTicks.map((t) => (
                <g key={`xg-${t}`}>
                  <line
                    x1={toSvgX(t)}
                    y1={pad.top}
                    x2={toSvgX(t)}
                    y2={pad.top + plotH}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={toSvgX(t)}
                    y={pad.top + plotH + 18}
                    textAnchor="middle"
                    className="fill-slate-500 text-[11px] font-mono"
                  >
                    {formatNumber(t, 1)}
                  </text>
                </g>
              ))}
              {yTicks.map((t) => (
                <g key={`yg-${t}`}>
                  <line
                    x1={pad.left}
                    y1={toSvgY(t)}
                    x2={pad.left + plotW}
                    y2={toSvgY(t)}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pad.left - 8}
                    y={toSvgY(t) + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[11px] font-mono"
                  >
                    {formatNumber(t, 1)}
                  </text>
                </g>
              ))}

              {/* Eixos principais */}
              <line
                x1={pad.left}
                y1={pad.top + plotH}
                x2={pad.left + plotW}
                y2={pad.top + plotH}
                stroke="#334155"
                strokeWidth={1.5}
              />
              <line
                x1={pad.left}
                y1={pad.top}
                x2={pad.left}
                y2={pad.top + plotH}
                stroke="#334155"
                strokeWidth={1.5}
              />

              {/* Rótulos dos eixos */}
              <text
                x={pad.left + plotW / 2}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-700 text-xs font-semibold"
              >
                {prodX.name} (x)
              </text>
              <text
                x={16}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
                className="fill-slate-700 text-xs font-semibold"
              >
                {prodY.name} (y)
              </text>

              {/* Região Viável */}
              {solution.vertices.length >= 3 && (
                <polygon
                  points={polygonPoints}
                  fill="rgba(16, 185, 129, 0.18)"
                  stroke="#059669"
                  strokeWidth={2}
                />
              )}

              {/* Retas das restrições */}
              {constraints
                .filter((c) => c.a > 1e-7 || c.b > 1e-7)
                .map((c, idx) => {
                  const seg = getLineSegment(c.a, c.b, c.limit);
                  if (!seg) return null;
                  const color = LINE_COLORS[idx % LINE_COLORS.length];
                  return (
                    <line
                      key={c.id}
                      x1={toSvgX(seg[0].x)}
                      y1={toSvgY(seg[0].y)}
                      x2={toSvgX(seg[1].x)}
                      y2={toSvgY(seg[1].y)}
                      stroke={color}
                      strokeWidth={2}
                      strokeOpacity={0.85}
                    />
                  );
                })}

              {/* Ponto Inteiro Ótimo */}
              {solution.optimalInteger && (
                <circle
                  cx={toSvgX(solution.optimalInteger.x)}
                  cy={toSvgY(solution.optimalInteger.y)}
                  r={5}
                  fill="#059669"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              )}

              {/* Vértices da Região Viável */}
              {solution.vertices.map((v, idx) => {
                const isOptimal =
                  solution.optimalVertex &&
                  Math.hypot(v.x - solution.optimalVertex.x, v.y - solution.optimalVertex.y) < 1e-4;
                const isHovered = hoveredVertexIdx === idx;
                return (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredVertexIdx(idx)}
                    onMouseLeave={() => setHoveredVertexIdx(null)}
                    className="cursor-pointer"
                  >
                    {isOptimal && (
                      <circle
                        cx={toSvgX(v.x)}
                        cy={toSvgY(v.y)}
                        r={11}
                        fill="rgba(245, 158, 11, 0.28)"
                        stroke="#d97706"
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={toSvgX(v.x)}
                      cy={toSvgY(v.y)}
                      r={isHovered || isOptimal ? 6 : 4.5}
                      fill={isOptimal ? '#f59e0b' : '#1e293b'}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    {(isOptimal || isHovered) && (
                      <text
                        x={Math.min(toSvgX(v.x) + 10, width - 110)}
                        y={Math.max(toSvgY(v.y) - 10, 20)}
                        className="fill-slate-900 text-[11px] font-mono font-bold"
                      >
                        ({formatNumber(v.x, 1)}; {formatNumber(v.y, 1)})
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Legenda das Retas */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs">
            {constraints
              .filter((c) => c.a > 1e-7 || c.b > 1e-7)
              .map((c, idx) => (
                <div key={c.id} className="flex items-center gap-1.5">
                  <span
                    className="w-3 h-1 rounded-full inline-block"
                    style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                  />
                  <span className="text-slate-700">{c.label}</span>
                </div>
              ))}
          </div>
        </div>

        {/* Tabela Comparativa dos Vértices */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="font-semibold text-sm text-slate-900">
              Vértices da Região Viável ({solution.vertices.length})
            </h3>
            <p className="text-xs text-slate-500">
              Avaliação de L(x, y) em cada interseção viável.
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Vértice (x; y)</th>
                  <th className="px-4 py-2.5 text-right">Lucro L(x, y)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-xs">
                {solution.vertices.map((v, idx) => {
                  const isOptimal =
                    solution.optimalVertex &&
                    Math.hypot(v.x - solution.optimalVertex.x, v.y - solution.optimalVertex.y) <
                      1e-4;
                  return (
                    <tr
                      key={idx}
                      onMouseEnter={() => setHoveredVertexIdx(idx)}
                      onMouseLeave={() => setHoveredVertexIdx(null)}
                      className={
                        isOptimal
                          ? 'bg-amber-50 font-bold text-amber-950'
                          : 'hover:bg-slate-50 text-slate-800'
                      }
                    >
                      <td className="px-4 py-2.5">
                        ({formatNumber(v.x, 2)}; {formatNumber(v.y, 2)})
                        {isOptimal && (
                          <span className="ml-2 font-sans text-[10px] uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                            Ótimo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">{formatCurrency(v.profit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
