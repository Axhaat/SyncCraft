import { Component, ElementRef, EventEmitter, HostListener, OnDestroy, OnInit, Output, ViewChild, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomService } from '../../services/room.service';
import { CanvasElement, Point } from '../../models/canvas.model';
import { UserPresence } from '../../models/user.model';

@Component({
  selector: 'app-whiteboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="h-full w-full bg-slate-950 flex flex-col relative select-none overflow-hidden">
      <!-- Whiteboard Floating Toolbar -->
      <div class="absolute top-4 left-1/2 -translate-x-1/2 z-20 glass-panel p-2 rounded-2xl flex items-center space-x-2 border border-slate-700/80 shadow-2xl">
        <!-- Tools -->
        <div class="flex items-center space-x-1 bg-slate-900/80 p-1 rounded-xl">
          <button 
            *ngFor="let t of tools" 
            (click)="selectedTool = t.id"
            [class.bg-indigo-600]="selectedTool === t.id"
            [class.text-white]="selectedTool === t.id"
            [class.text-slate-400]="selectedTool !== t.id"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all">
            <span>{{ t.label }}</span>
          </button>
        </div>

        <div class="h-5 w-px bg-slate-800"></div>

        <!-- Color Palette -->
        <div class="flex items-center space-x-1.5">
          <button 
            *ngFor="let color of colors" 
            (click)="selectedColor = color"
            [style.backgroundColor]="color"
            [class.ring-2]="selectedColor === color"
            class="w-6 h-6 rounded-full ring-offset-2 ring-offset-slate-950 transition-all hover:scale-110">
          </button>
        </div>

        <div class="h-5 w-px bg-slate-800"></div>

        <!-- Stroke Width -->
        <div class="flex items-center space-x-2 px-2 text-xs text-slate-400">
          <span>Width:</span>
          <input 
            type="range" 
            min="2" 
            max="16" 
            [(ngModel)]="selectedWidth" 
            class="w-16 accent-indigo-500">
          <span class="font-mono text-slate-200">{{ selectedWidth }}px</span>
        </div>

        <div class="h-5 w-px bg-slate-800"></div>

        <!-- Actions -->
        <button 
          (click)="clearCanvas()" 
          class="px-3 py-1.5 bg-rose-950/60 border border-rose-600/40 hover:bg-rose-900/80 text-rose-200 rounded-lg text-xs font-medium transition-all">
          Clear Canvas
        </button>
      </div>

      <!-- Canvas Area -->
      <div class="flex-1 relative w-full h-full cursor-crosshair">
        <canvas 
          #mainCanvas 
          (mousedown)="onMouseDown($event)"
          (mousemove)="onMouseMove($event)"
          (mouseup)="onMouseUp($event)"
          (mouseleave)="onMouseUp($event)"
          class="w-full h-full block">
        </canvas>

        <!-- Remote Canvas Mouse Cursors Overlay -->
        @for (user of getRemoteCanvasUsers(); track user.userId) {
          <div 
            class="absolute pointer-events-none z-30 transition-all duration-75"
            [style.transform]="'translate(' + (user.canvasX || 0) + 'px, ' + (user.canvasY || 0) + 'px)'">
            <svg class="w-5 h-5 drop-shadow-md" [style.fill]="user.color" viewBox="0 0 24 24">
              <path d="M3 3l7 18 3-7 7-3L3 3z"/>
            </svg>
            <div 
              class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow-md whitespace-nowrap ml-3 -mt-2"
              [style.backgroundColor]="user.color">
              {{ user.username }}
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class WhiteboardComponent implements OnInit {
  @ViewChild('mainCanvas', { static: true }) mainCanvas!: ElementRef<HTMLCanvasElement>;
  @Output() elementAdded = new EventEmitter<CanvasElement>();
  @Output() elementDeleted = new EventEmitter<string>();
  @Output() canvasCleared = new EventEmitter<void>();
  @Output() presenceEmitted = new EventEmitter<UserPresence>();

  public tools = [
    { id: 'pen', label: 'Pen' },
    { id: 'rectangle', label: 'Rectangle' },
    { id: 'circle', label: 'Circle' },
    { id: 'line', label: 'Line' },
    { id: 'sticky', label: 'Sticky Note' }
  ];

  public colors = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#ffffff', '#a855f7'];
  public selectedTool = 'pen';
  public selectedColor = '#6366f1';
  public selectedWidth = 3;

  private isDrawing = false;
  private currentElement: CanvasElement | null = null;
  private ctx!: CanvasRenderingContext2D;

  constructor(public roomService: RoomService) {
    // Angular Signal effect: whenever roomService.canvasElements() signal changes, redraw canvas!
    effect(() => {
      const elems = this.roomService.canvasElements();
      this.redrawAll();
    });
  }

  ngOnInit() {
    const canvas = this.mainCanvas.nativeElement;
    this.resizeCanvas();
    this.ctx = canvas.getContext('2d')!;
    this.redrawAll();
  }

  @HostListener('window:resize')
  resizeCanvas() {
    const canvas = this.mainCanvas?.nativeElement;
    if (canvas) {
      canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
      this.redrawAll();
    }
  }

  onMouseDown(e: MouseEvent) {
    this.isDrawing = true;
    const rect = this.mainCanvas.nativeElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const id = Math.random().toString(36).substring(2, 9);
    this.currentElement = {
      id,
      type: this.selectedTool as any,
      x,
      y,
      width: 0,
      height: 0,
      strokeColor: this.selectedColor,
      strokeWidth: this.selectedWidth,
      authorId: this.roomService.userId(),
      authorName: this.roomService.username(),
      points: this.selectedTool === 'pen' ? [{ x, y }] : [],
      timestamp: Date.now()
    };
  }

  onMouseMove(e: MouseEvent) {
    const rect = this.mainCanvas.nativeElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Emit mouse presence to remote clients
    this.presenceEmitted.emit({
      userId: this.roomService.userId(),
      username: this.roomService.username(),
      color: this.roomService.userColor(),
      activeMode: 'whiteboard',
      canvasX: x,
      canvasY: y,
      isDrawing: this.isDrawing
    });

    if (!this.isDrawing || !this.currentElement) return;

    if (this.selectedTool === 'pen') {
      this.currentElement.points?.push({ x, y });
    } else {
      this.currentElement.width = x - this.currentElement.x;
      this.currentElement.height = y - this.currentElement.y;
    }

    this.redrawAll();
    this.drawElement(this.ctx, this.currentElement);
  }

  onMouseUp(e: MouseEvent) {
    if (this.isDrawing && this.currentElement) {
      this.isDrawing = false;
      this.roomService.addOrUpdateCanvasElement(this.currentElement);
      this.elementAdded.emit(this.currentElement);
      this.currentElement = null;
      this.redrawAll();
    }
  }

  redrawAll() {
    if (!this.ctx || !this.mainCanvas) return;
    const canvas = this.mainCanvas.nativeElement;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw grid background
    this.drawGrid(this.ctx, canvas.width, canvas.height);

    // Draw saved elements from roomService signal map
    for (const elem of this.roomService.canvasElements().values()) {
      this.drawElement(this.ctx, elem);
    }
  }

  drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    const gridSize = 30;

    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  drawElement(ctx: CanvasRenderingContext2D, elem: CanvasElement) {
    ctx.strokeStyle = elem.strokeColor;
    ctx.lineWidth = elem.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (elem.type === 'pen' && elem.points && elem.points.length > 0) {
      ctx.beginPath();
      ctx.moveTo(elem.points[0].x, elem.points[0].y);
      for (let i = 1; i < elem.points.length; i++) {
        ctx.lineTo(elem.points[i].x, elem.points[i].y);
      }
      ctx.stroke();
    } else if (elem.type === 'rectangle') {
      ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
    } else if (elem.type === 'circle') {
      const radius = Math.sqrt(elem.width * elem.width + elem.height * elem.height) / 2;
      ctx.beginPath();
      ctx.arc(elem.x + elem.width / 2, elem.y + elem.height / 2, Math.max(radius, 5), 0, Math.PI * 2);
      ctx.stroke();
    } else if (elem.type === 'line') {
      ctx.beginPath();
      ctx.moveTo(elem.x, elem.y);
      ctx.lineTo(elem.x + elem.width, elem.y + elem.height);
      ctx.stroke();
    } else if (elem.type === 'sticky') {
      ctx.fillStyle = elem.strokeColor + '30';
      ctx.strokeStyle = elem.strokeColor;
      const w = Math.max(Math.abs(elem.width), 120);
      const h = Math.max(Math.abs(elem.height), 120);
      ctx.fillRect(elem.x, elem.y, w, h);
      ctx.strokeRect(elem.x, elem.y, w, h);

      ctx.fillStyle = '#ffffff';
      ctx.font = '12px Inter, sans-serif';
      ctx.fillText(elem.authorName ? `Sticky (${elem.authorName})` : 'Note', elem.x + 10, elem.y + 25);
    }
  }

  clearCanvas() {
    this.roomService.clearCanvasElements();
    this.redrawAll();
    this.canvasCleared.emit();
  }

  getRemoteCanvasUsers(): UserPresence[] {
    return Array.from(this.roomService.activeUsers().values())
      .filter(u => u.userId !== this.roomService.userId() && u.activeMode === 'whiteboard' && u.canvasX !== undefined);
  }
}
