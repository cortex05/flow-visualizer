import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  ConnectionMode,
  MarkerType,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  useNodesInitialized,
  type Connection,
  type Edge,
  type InternalNode,
  type IsValidConnection,
  type EdgeTypes,
  type NodeTypes,
  type OnConnect,
  type OnConnectEnd,
  type XYPosition,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './nodes/nodes.css'

import { SidePanel, type PanelAction } from './components/SidePanel'
import { ConfirmModal } from './components/ConfirmModal'
import { LoadModal } from './components/LoadModal'
import { listPlans, loadPlan, savePlan, snapshot } from './diagram/storage'
import { PlainNode } from './nodes/PlainNode'
import { BoxNode, type Side } from './nodes/BoxNode'
import { ArrowEdge } from './edges/ArrowEdge'
import { EDGE_COLOR, NODE_STYLES, newId, type CreatableNodeType, type DiagramNode } from './diagram/config'

const nodeTypes: NodeTypes = { label: PlainNode, box: BoxNode, lonebox: PlainNode }
const edgeTypes: EdgeTypes = { arrow: ArrowEdge }

// Every arrow gets the same look: a light dotted line, flowing from source to
// target, ending in a closed arrowhead.
const arrowEdge = (connection: Connection, id: string = newId()): Edge => ({
  ...connection,
  id,
  type: 'arrow',
  animated: true, // dotted line flowing toward the arrowhead (styled in index.css)
  style: { stroke: EDGE_COLOR, strokeWidth: 3 }, // 3px so the round dots read clearly
  markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_COLOR },
})

const centerOf = (node: InternalNode): XYPosition => ({
  x: node.internals.positionAbsolute.x + (node.measured.width ?? 0) / 2,
  y: node.internals.positionAbsolute.y + (node.measured.height ?? 0) / 2,
})

// The side of the target box that faces the source, so arrows come in naturally.
const sideFacing = (from: XYPosition, to: XYPosition): Side => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dy) > Math.abs(dx)) return dy > 0 ? 'top' : 'bottom'
  return dx > 0 ? 'left' : 'right'
}

const isValidConnection: IsValidConnection = (c) => c.source !== c.target

function Editor() {
  const [nodes, setNodes, onNodesChange] = useNodesState<DiagramNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const { screenToFlowPosition, getInternalNode, getNodes, getEdges, fitView } = useReactFlow<DiagramNode, Edge>()
  const [saveOpen, setSaveOpen] = useState(false)
  const [loadKeys, setLoadKeys] = useState<string[] | null>(null) // null = load modal closed
  const nodesInitialized = useNodesInitialized()
  const fitAfterLoad = useRef(false)
  const [discardKey, setDiscardKey] = useState<string | null>(null) // flow waiting on "Discard unsaved changes?"
  // Snapshot of the field as last saved or loaded; anything different is unsaved.
  const lastSaved = useRef(snapshot([], []))

  const hasUnsavedChanges = useCallback(() => {
    const nodes = getNodes()
    return nodes.length > 0 && snapshot(nodes, getEdges()) !== lastSaved.current
  }, [getNodes, getEdges])
  const [toast, setToast] = useState<{ text: string; kind: 'success' | 'info' } | null>(null)

  // Hide the confirmation after a few seconds.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(timer)
  }, [toast])

  const confirmSave = useCallback(() => {
    try {
      const key = savePlan(getNodes(), getEdges())
      if (key) lastSaved.current = snapshot(getNodes(), getEdges())
      setToast(key ? { text: `Saved as ${key}`, kind: 'success' } : { text: 'Nothing to save', kind: 'info' })
    } catch (err) {
      console.error(err)
      window.alert('Could not save the plan to local storage.')
    }
    setSaveOpen(false)
  }, [getNodes, getEdges])

  // Replaces whatever is on the field with a saved flow.
  const loadIntoField = useCallback(
    (key: string) => {
      const plan = loadPlan(key)
      setLoadKeys(null)
      setDiscardKey(null)
      if (!plan) {
        setToast({ text: `Could not load ${key}`, kind: 'info' })
        return
      }
      const nodes = plan.nodes.map((n) => ({ ...n, data: { ...n.data } }) as DiagramNode)
      const edges = plan.edges.map(({ id, source, target, sourceHandle, targetHandle }) =>
        arrowEdge({ source, target, sourceHandle: sourceHandle ?? null, targetHandle: targetHandle ?? null }, id),
      )
      setNodes(nodes)
      setEdges(edges)
      lastSaved.current = snapshot(nodes, edges)
      fitAfterLoad.current = true
      setToast({ text: `Loaded ${key}`, kind: 'success' })
    },
    [setNodes, setEdges],
  )

  // Clicking a date: ask first if loading would throw away unsaved work.
  const pickPlan = useCallback(
    (key: string) => {
      if (hasUnsavedChanges()) {
        setLoadKeys(null)
        setDiscardKey(key)
      } else {
        loadIntoField(key)
      }
    },
    [hasUnsavedChanges, loadIntoField],
  )

  // Once the loaded nodes have been measured, zoom/pan so they're all in view.
  useEffect(() => {
    if (nodesInitialized && fitAfterLoad.current) {
      fitAfterLoad.current = false
      fitView({ padding: 0.2, maxZoom: 1 })
    }
  }, [nodesInitialized, fitView])

  const onPanelAction = useCallback((action: PanelAction) => {
    if (action === 'save') setSaveOpen(true)
    else setLoadKeys(listPlans())
  }, [])

  // Adds a node, selects it and opens its text for editing.
  const addTextNode = useCallback(
    (type: CreatableNodeType, position: XYPosition, id = newId()) => {
      setNodes((nds) => [
        ...nds.map((n) => (n.selected ? { ...n, selected: false } : n)),
        { id, type, position, data: { text: '', editing: true, createdAt: Date.now() }, selected: true },
      ])
      return id
    },
    [setNodes],
  )

  // Dropped from the side panel: screen point → flow coordinates.
  const createFromPanel = useCallback(
    (type: CreatableNodeType, screenTopLeft: XYPosition) => {
      addTextNode(type, screenToFlowPosition(screenTopLeft))
    },
    [addTextNode, screenToFlowPosition],
  )

  // Handle-to-handle connection.
  const onConnect: OnConnect = useCallback(
    (connection) => setEdges((eds) => addEdge(arrowEdge(connection), eds)),
    [setEdges],
  )

  // An arrow released somewhere other than a handle:
  //  - on another box's body → connect to that box
  //  - on a label or the source box itself → do nothing
  //  - on empty canvas → create a new box there and connect to it
  const onConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      if (state.isValid || !state.fromNode) return

      const { clientX, clientY } = 'changedTouches' in event ? event.changedTouches[0] : event
      const source = state.fromNode
      const sourceCenter = centerOf(source)
      const sourceHandle = state.fromHandle?.id ?? null

      const hit = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('.react-flow__node')
      if (hit) {
        const target = hit.dataset.id ? getInternalNode(hit.dataset.id) : undefined
        if (!target || target.id === source.id || target.type !== 'box') return
        setEdges((eds) =>
          addEdge(
            arrowEdge({
              source: source.id,
              sourceHandle,
              target: target.id,
              targetHandle: sideFacing(sourceCenter, centerOf(target)),
            }),
            eds,
          ),
        )
        return
      }

      const drop = screenToFlowPosition({ x: clientX, y: clientY })
      const { width, height } = NODE_STYLES.box
      const targetId = addTextNode('box', { x: drop.x - width / 2, y: drop.y - height / 2 })
      setEdges((eds) =>
        addEdge(
          arrowEdge({
            source: source.id,
            sourceHandle,
            target: targetId,
            targetHandle: sideFacing(sourceCenter, drop),
          }),
          eds,
        ),
      )
    },
    [addTextNode, getInternalNode, screenToFlowPosition, setEdges],
  )

  return (
    <div className="app">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        connectionMode={ConnectionMode.Loose}
        forceColorMode="dark"
        zoomOnDoubleClick={false}
        deleteKeyCode={null} // deleting is done only with the × buttons
      >
        <Background />
        <Controls />
        <MiniMap
          nodeColor={(n) => NODE_STYLES[n.type as CreatableNodeType]?.color ?? '#888'}
          pannable
          zoomable
        />
      </ReactFlow>
      <SidePanel onCreate={createFromPanel} onAction={onPanelAction} />
      {saveOpen && <ConfirmModal message="Save current plan?" onYes={confirmSave} onNo={() => setSaveOpen(false)} />}
      {loadKeys && <LoadModal keys={loadKeys} onPick={pickPlan} onClose={() => setLoadKeys(null)} />}
      {discardKey && (
        <ConfirmModal
          message="Discard unsaved changes?"
          onYes={() => loadIntoField(discardKey)}
          onNo={() => setDiscardKey(null)}
        />
      )}
      {toast && (
        <div className={`toast ${toast.kind}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  )
}
