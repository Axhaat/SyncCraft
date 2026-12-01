export interface UserPresence {
  userId: string;
  username: string;
  color: string;
  activeMode: 'editor' | 'whiteboard';
  cursorLine?: number;
  cursorColumn?: number;
  selectionStartLine?: number;
  selectionStartColumn?: number;
  selectionEndLine?: number;
  selectionEndColumn?: number;
  canvasX?: number;
  canvasY?: number;
  isDrawing?: boolean;
  nodeOrigin?: string;
  lastSeenTimestamp?: number;
}
