export interface Point {
  x: number;
  y: number;
}

export interface CanvasElement {
  id: string;
  type: 'pen' | 'rectangle' | 'circle' | 'line' | 'text' | 'sticky';
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  fillColor?: string;
  strokeWidth: number;
  text?: string;
  points?: Point[];
  authorId: string;
  authorName?: string;
  timestamp: number;
}
