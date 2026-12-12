import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface WorkflowNode {
  id: string;
  step: string;
  title: string;
  detail: string;
  x: number;
  y: number;
  actionLabel: string;
  targetView: 'parser' | 'discover' | 'districts' | 'workspace';
}

const WORKFLOW_NODES: WorkflowNode[] = [
  {
    id: 'spec',
    step: '01',
    title: 'Breakdown or Datasheet Input',
    detail:
      'Shift engineers enter a part number, millimeter dimensions, or upload an OEM PDF specification sheet.',
    x: 92,
    y: 168,
    actionLabel: 'Open AI Spec Parser',
    targetView: 'parser',
  },
  {
    id: 'match',
    step: '02',
    title: '8-Stage Specification Engine',
    detail:
      'Deterministic SKU, OEM cross-reference, dimensional tolerance, and semantic ranking highlight exact fitment.',
    x: 256,
    y: 112,
    actionLabel: 'Test Part Matching',
    targetView: 'discover',
  },
  {
    id: 'network',
    step: '03',
    title: '36-District MIDC & Surplus Routing',
    detail:
      'Surfaces nearby Maharashtra manufacturers, verified industrial directories, and peer-plant unused surplus.',
    x: 422,
    y: 168,
    actionLabel: 'Explore 36-District DB',
    targetView: 'districts',
  },
  {
    id: 'procure',
    step: '04',
    title: 'RFQ, Quotation & Order Dispatch',
    detail:
      'Issue structured RFQs, compare line-item quotations, confirm stock timestamps, and track plant dispatch.',
    x: 586,
    y: 112,
    actionLabel: 'Open Procurement Workspace',
    targetView: 'workspace',
  },
];

/**
 * Architectural isometric SVG procurement network diagram with interactive stage inspection.
 */
export function IsometricProcurementGraphic({
  onSelectTarget,
}: {
  onSelectTarget?: (view: 'parser' | 'discover' | 'districts' | 'workspace') => void;
}) {
  const [activeId, setActiveId] = useState<string>('match');
  const activeNode =
    WORKFLOW_NODES.find((n) => n.id === activeId) ?? WORKFLOW_NODES[1];

  return (
    <div className="rounded-lg bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/11 overflow-hidden">
      <div className="p-4 sm:p-6 bg-[#F4F4F2]/70 dark:bg-[#09090B] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10">
        <svg
          viewBox="0 0 680 265"
          className="w-full h-auto"
          role="img"
          aria-label="Isometric industrial procurement workflow from specification intake through 8-stage matching and Maharashtra 36-district sourcing to RFQ dispatch"
        >
          {/* Subtle isometric drafting base grid */}
          <g stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" className="text-[#09090B] dark:text-[#F4F4F2]">
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={`g1-${i}`} x1={40 + i * 75} y1={245} x2={160 + i * 75} y2={25} />
            ))}
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={`g2-${i}`} x1={40 + i * 75} y1={25} x2={160 + i * 75} y2={245} />
            ))}
          </g>

          {/* Animated connecting isometric rails */}
          {WORKFLOW_NODES.slice(0, -1).map((node, idx) => {
            const next = WORKFLOW_NODES[idx + 1];
            const isHighlighted = activeId === node.id || activeId === next.id;
            return (
              <g key={`${node.id}-${next.id}`}>
                <line
                  x1={node.x + 34}
                  y1={node.y - 6}
                  x2={next.x - 34}
                  y2={next.y + 6}
                  stroke={isHighlighted ? '#B8F34A' : 'currentColor'}
                  strokeOpacity={isHighlighted ? 0.95 : 0.25}
                  strokeWidth={isHighlighted ? 2.2 : 1.25}
                  className={isHighlighted ? 'indiq-corridor-line' : 'text-zinc-500'}
                />
              </g>
            );
          })}

          {/* Isometric Stacked Architectural Modules */}
          {WORKFLOW_NODES.map((node) => {
            const selected = node.id === activeId;
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setActiveId(node.id)}
                onMouseEnter={() => setActiveId(node.id)}
                className="cursor-pointer"
              >
                {/* Ground shadow diamond */}
                <polygon
                  points="0,34 48,10 0,-14 -48,10"
                  fill="#09090B"
                  fillOpacity="0.14"
                />

                {/* Isometric bottom plinth */}
                <polygon
                  points="0,18 44,-4 44,10 0,32"
                  fill={selected ? '#18181B' : '#27272A'}
                  stroke={selected ? '#B8F34A' : '#52525B'}
                  strokeWidth="1"
                />
                <polygon
                  points="0,18 -44,-4 -44,10 0,32"
                  fill={selected ? '#09090B' : '#18181B'}
                  stroke={selected ? '#B8F34A' : '#52525B'}
                  strokeWidth="1"
                />
                {/* Isometric top face */}
                <polygon
                  points="0,-26 44,-4 0,18 -44,-4"
                  fill={selected ? '#B8F34A' : '#F4F4F2'}
                  stroke={selected ? '#09090B' : '#A1A1AA'}
                  strokeWidth="1.2"
                  className={selected ? '' : 'dark:fill-[#18181B] dark:stroke-[#52525B]'}
                />

                {/* Floating upper layer slab when active */}
                {selected && (
                  <polygon
                    points="0,-42 30,-27 0,-12 -30,-27"
                    fill="#09090B"
                    stroke="#B8F34A"
                    strokeWidth="1.2"
                  />
                )}

                {/* Step code on top */}
                <text
                  x="0"
                  y={selected ? -23 : -1}
                  textAnchor="middle"
                  className={`font-mono text-[11px] font-semibold ${
                    selected
                      ? 'fill-[#B8F34A]'
                      : 'fill-[#09090B] dark:fill-[#F4F4F2]'
                  }`}
                >
                  {node.step}
                </text>

                {/* Caption beneath module */}
                <text
                  x="0"
                  y="54"
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    selected
                      ? 'fill-[#09090B] dark:fill-[#B8F34A] font-semibold'
                      : 'fill-zinc-600 dark:fill-[#A1A1AA]'
                  }`}
                >
                  {node.title.split(' ').slice(0, 2).join(' ')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Stage Detail Bar */}
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
            <span className="text-[#09090B] dark:text-[#B8F34A] font-semibold">
              STAGE {activeNode.step}
            </span>
            <span>·</span>
            <span>{activeNode.title}</span>
          </div>
          <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] max-w-2xl">
            {activeNode.detail}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectTarget?.(activeNode.targetView)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <span>{activeNode.actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
