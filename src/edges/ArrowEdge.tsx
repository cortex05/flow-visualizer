import { useMemo } from 'react'
import { BaseEdge, EdgeLabelRenderer, useNodes, useReactFlow, type EdgeProps } from '@xyflow/react'
import { DeleteButton } from '../nodes/DeleteButton'
import { routeOrthogonal, toRoundedPath, type Rect, type Side } from './routing'

// A right-angled arrow that routes around every node in its way (including its
// own two boxes), plus a × at its midpoint while it's selected.
export function ArrowEdge({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  style,
  markerEnd,
  selected,
}: EdgeProps) {
  const { deleteElements } = useReactFlow()
  // Re-renders whenever any node moves or resizes, so the route stays current.
  const nodes = useNodes()

  const { path, midX, midY } = useMemo(() => {
    const obstacles: Rect[] = nodes
      .filter((n) => n.measured?.width && n.measured?.height)
      .map((n) => ({ x: n.position.x, y: n.position.y, width: n.measured!.width!, height: n.measured!.height! }))
    const points = routeOrthogonal(
      { x: sourceX, y: sourceY },
      sourcePosition as Side, // Position values are 'top' | 'right' | 'bottom' | 'left'
      { x: targetX, y: targetY },
      targetPosition as Side,
      obstacles,
    )
    return toRoundedPath(points)
  }, [nodes, sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition])

  return (
    <>
      <BaseEdge path={path} style={style} markerEnd={markerEnd} />
      {selected && (
        <EdgeLabelRenderer>
          <DeleteButton
            label="Delete arrow"
            className="edge-delete"
            style={{ transform: `translate(-50%, -50%) translate(${midX}px, ${midY}px)` }}
            onClick={() => deleteElements({ edges: [{ id }] })}
          />
        </EdgeLabelRenderer>
      )}
    </>
  )
}
