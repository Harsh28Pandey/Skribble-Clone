import { DrawTool } from '../types';

export const COLOR_SWATCHES = [
  '#000000',
  '#FFFFFF',
  '#7F7F7F',
  '#C1C1C1',
  '#EF130B',
  '#FF7100',
  '#FFE400',
  '#00CC00',
  '#00B2FF',
  '#231FD3',
  '#A300BA',
  '#DF69A7',
  '#A0522D',
  '#740B07',
  '#005510',
  '#0E0865',
];

export const BRUSH_SIZES = [
  { label: 'Thin', size: 4 },
  { label: 'Medium', size: 10 },
  { label: 'Thick', size: 20 },
  { label: 'XL', size: 32 },
];

interface ToolbarProps {
  color: string;
  size: number;
  tool: DrawTool;
  onColorChange: (color: string) => void;
  onSizeChange: (size: number) => void;
  onToolChange: (tool: DrawTool) => void;
  onUndo: () => void;
  onClear: () => void;
}

export function Toolbar({
  color,
  size,
  tool,
  onColorChange,
  onSizeChange,
  onToolChange,
  onUndo,
  onClear,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="swatch-grid">
        {COLOR_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            className={`swatch-btn ${
              color === swatch && tool !== 'eraser' ? 'active' : ''
            }`}
            style={{ backgroundColor: swatch }}
            title={`Color ${swatch}`}
            onClick={() => {
              onColorChange(swatch);
              if (tool === 'eraser') {
                onToolChange('pen');
              }
            }}
          />
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="tool-group">
        <button
          type="button"
          className={`tool-btn ${tool === 'pen' ? 'active' : ''}`}
          title="Brush"
          onClick={() => onToolChange('pen')}
        >
          ✏️
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
          title="Eraser"
          onClick={() => onToolChange('eraser')}
        >
          🧽
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === 'fill' ? 'active' : ''}`}
          title="Fill Bucket"
          onClick={() => onToolChange('fill')}
        >
          🪣
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="size-group">
        {BRUSH_SIZES.map((item) => (
          <button
            key={item.size}
            type="button"
            className={`size-btn ${size === item.size ? 'active' : ''}`}
            title={`${item.label} (${item.size}px)`}
            onClick={() => onSizeChange(item.size)}
          >
            <span
              className="size-dot"
              style={{
                width: Math.max(6, Math.min(22, item.size * 0.7)),
                height: Math.max(6, Math.min(22, item.size * 0.7)),
                backgroundColor: tool === 'eraser' ? '#94a3b8' : color,
              }}
            />
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="tool-group">
        <button
          type="button"
          className="tool-btn"
          title="Undo (Ctrl+Z)"
          onClick={onUndo}
        >
          ↩️
        </button>
        <button
          type="button"
          className="tool-btn btn-clear-canvas"
          title="Clear Canvas"
          onClick={onClear}
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
