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
import { NameModal } from './components/NameModal'
import { listFlows, readFlow, snapshot, writeFlow } from './diagram/storage'
import { toFileName } from './diagram/names'
import { downloadFlowPng } from './diagram/exportImage'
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
  const [saveOpen, setSaveOpen] = useState(false) // "Save current plan?" — flow already has a file
  const [nameOpen, setNameOpen] = useState(false) // name box — first save of a new flow
  const [loadKeys, setLoadKeys] = useState<string[] | null>(null) // null = load modal closed
  // The flow on the field: its file (without .json) and the name the user typed.
  const [currentFlow, setCurrentFlow] = useState<{ file: string; name: string } | null>(null)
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

  const serverError = useCallback((err: unknown) => {
    console.error(err)
    setToast({ text: 'Could not reach the save server', kind: 'info' })
  }, [])

  // First save of a new flow: creates saved_diagrams/<file>.json.
  // Resolves false if that file already exists, so the name box can say so.
  const saveNew = useCallback(
    async (name: string) => {
      const file = toFileName(name)
      const nodes = getNodes()
      const edges = getEdges()
      try {
        if (!(await writeFlow(file, name, nodes, edges, false))) return false
      } catch (err) {
        serverError(err)
        setNameOpen(false)
        return true
      }
      lastSaved.current = snapshot(nodes, edges)
      setCurrentFlow({ file, name })
      setNameOpen(false)
      setToast({ text: `Saved as ${name}`, kind: 'success' })
      return true
    },
    [getNodes, getEdges, serverError],
  )

  // Re-save of the current flow: overwrites its own file.
  const confirmSave = useCallback(async () => {
    setSaveOpen(false)
    if (!currentFlow) return
    const nodes = getNodes()
    const edges = getEdges()
    try {
      await writeFlow(currentFlow.file, currentFlow.name, nodes, edges, true)
    } catch (err) {
      serverError(err)
      return
    }
    lastSaved.current = snapshot(nodes, edges)
    setToast({ text: `Saved ${currentFlow.name}`, kind: 'success' })
  }, [currentFlow, getNodes, getEdges, serverError])

  // Replaces whatever is on the field with a saved flow.
  const loadIntoField = useCallback(
    async (file: string) => {
      setLoadKeys(null)
      setDiscardKey(null)
      let flow
      try {
        flow = await readFlow(file)
      } catch (err) {
        serverError(err)
        return
      }
      if (!flow) {
        setToast({ text: `Could not load ${file}`, kind: 'info' })
        return
      }
      const nodes = flow.nodes.map((n) => ({ ...n, data: { ...n.data } }) as DiagramNode)
      const edges = flow.edges.map(({ id, source, target, sourceHandle, targetHandle }) =>
        arrowEdge({ source, target, sourceHandle: sourceHandle ?? null, targetHandle: targetHandle ?? null }, id),
      )
      setNodes(nodes)
      setEdges(edges)
      lastSaved.current = snapshot(nodes, edges)
      setCurrentFlow({ file, name: flow.flow_name })
      fitAfterLoad.current = true
      setToast({ text: `Loaded ${flow.flow_name}`, kind: 'success' })
    },
    [setNodes, setEdges, serverError],
  )

  // Clicking a name: ask first if loading would throw away unsaved work.
  const pickPlan = useCallback(
    (file: string) => {
      if (hasUnsavedChanges()) {
        setLoadKeys(null)
        setDiscardKey(file)
      } else {
        loadIntoField(file)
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

  // Downloads the whole flow as <flow file>.png (or flow.png if unsaved).
  const exportImage = useCallback(async () => {
    if (getNodes().length === 0) {
      setToast({ text: 'Nothing to export', kind: 'info' })
      return
    }
    // Keep the picture clean: commit any open text box and clear the selection
    // (which would otherwise show outlines and × buttons), then let it render.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)))
    setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

    const fileName = `${currentFlow?.file ?? 'flow'}.png`
    try {
      await downloadFlowPng(getNodes(), fileName)
      setToast({ text: `Exported ${fileName}`, kind: 'success' })
    } catch (err) {
      console.error(err)
      setToast({ text: 'Could not export the image', kind: 'info' })
    }
  }, [currentFlow, getNodes, setNodes, setEdges])

  const onPanelAction = useCallback(
    async (action: PanelAction) => {
      if (action === 'export') {
        exportImage()
        return
      }
      if (action === 'save') {
        if (getNodes().length === 0) setToast({ text: 'Nothing to save', kind: 'info' })
        else if (currentFlow) setSaveOpen(true)
        else setNameOpen(true)
        return
      }
      try {
        setLoadKeys(await listFlows())
      } catch (err) {
        serverError(err)
      }
    },
    [currentFlow, exportImage, getNodes, serverError],
  )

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
      <SidePanel onCreate={createFromPanel} onAction={onPanelAction} flowName={currentFlow?.name} />
      {saveOpen && <ConfirmModal message="Save current plan?" onYes={confirmSave} onNo={() => setSaveOpen(false)} />}
      {nameOpen && <NameModal onSave={saveNew} onCancel={() => setNameOpen(false)} />}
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
