import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomService } from '../../services/room.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="h-14 glass-panel border-b border-slate-800/80 px-4 flex items-center justify-between z-30 relative">
      <!-- Left: Logo & Room Badge -->
      <div class="flex items-center space-x-3">
        <div class="flex items-center space-x-2">
          <div class="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <span class="text-white font-bold text-sm">SC</span>
          </div>
          <span class="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            SyncCraft
          </span>
        </div>
        
        <span class="text-slate-600">|</span>
        
        <div class="flex items-center space-x-2 bg-slate-900/80 border border-slate-800 rounded-md px-2.5 py-1 text-xs">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span class="text-slate-400">Room:</span>
          <span class="font-semibold text-indigo-400 font-mono">{{ roomService.roomId() }}</span>
        </div>

        <!-- Node Origin Pill (Cluster Node Scalability Badge) -->
        <div class="hidden md:flex items-center space-x-1.5 bg-indigo-950/40 border border-indigo-500/30 rounded-md px-2 py-0.5 text-xs text-indigo-300"
             title="Distributed Pod Origin serving your WebSocket Connection">
          <svg class="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
          <span class="font-mono text-[11px]">Pod: {{ roomService.currentNodeOrigin() }}</span>
        </div>
      </div>

      <!-- Center: Mode Switcher -->
      <div class="flex items-center bg-slate-900/90 p-1 rounded-lg border border-slate-800">
        <button 
          (click)="setMode('editor')"
          [class.bg-indigo-600]="roomService.activeMode() === 'editor'"
          [class.text-white]="roomService.activeMode() === 'editor'"
          [class.text-slate-400]="roomService.activeMode() !== 'editor'"
          class="flex items-center space-x-2 px-3 py-1 rounded-md text-xs font-medium transition-all duration-200">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"/>
          </svg>
          <span>Code Editor</span>
        </button>

        <button 
          (click)="setMode('whiteboard')"
          [class.bg-purple-600]="roomService.activeMode() === 'whiteboard'"
          [class.text-white]="roomService.activeMode() === 'whiteboard'"
          [class.text-slate-400]="roomService.activeMode() !== 'whiteboard'"
          class="flex items-center space-x-2 px-3 py-1 rounded-md text-xs font-medium transition-all duration-200">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/>
          </svg>
          <span>Whiteboard</span>
        </button>
      </div>

      <!-- Right Actions: Language Selector & Share -->
      <div class="flex items-center space-x-3">
        @if (roomService.activeMode() === 'editor') {
          <select 
            [value]="roomService.language()"
            (change)="onLanguageChange($event)"
            class="bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-md px-2.5 py-1 focus:outline-none focus:border-indigo-500">
            <option value="java">Java</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="html">HTML/CSS</option>
            <option value="json">JSON</option>
            <option value="cpp">C++</option>
          </select>
        }

        <button 
          (click)="copyShareLink()"
          class="glass-button flex items-center space-x-1.5 px-3 py-1 rounded-md text-xs font-medium">
          <svg class="w-3.5 h-3.5 text-indigo-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/>
          </svg>
          <span>{{ copied ? 'Copied!' : 'Share Room' }}</span>
        </button>
      </div>
    </header>
  `
})
export class NavbarComponent {
  @Output() languageChange = new EventEmitter<string>();
  public copied = false;

  constructor(public roomService: RoomService) {}

  setMode(mode: 'editor' | 'whiteboard') {
    this.roomService.activeMode.set(mode);
  }

  onLanguageChange(event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.roomService.language.set(val);
    this.languageChange.emit(val);
  }

  copyShareLink() {
    navigator.clipboard.writeText(window.location.href);
    this.copied = true;
    setTimeout(() => this.copied = false, 2000);
  }
}
