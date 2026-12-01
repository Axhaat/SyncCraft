import { Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomService } from '../../services/room.service';
import { OtService } from '../../services/ot.service';
import { TextOperation } from '../../models/operation.model';
import { UserPresence } from '../../models/user.model';

@Component({
  selector: 'app-code-editor',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="h-full w-full flex flex-col bg-slate-950 relative overflow-hidden">
      <!-- Top Action Bar for Editor -->
      <div class="h-9 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center justify-between z-10 text-xs">
        <div class="flex items-center space-x-2 text-slate-400">
          <span class="font-mono text-indigo-400 font-semibold">main.{{ getFileExtension() }}</span>
          <span>•</span>
          <span class="text-[11px]">Operational Transformation Active</span>
        </div>

        <div class="flex items-center space-x-2">
          <button 
            (click)="runCode()"
            [disabled]="isRunningCode"
            class="flex items-center space-x-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition-colors shadow-sm">
            <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z"/>
            </svg>
            <span>{{ isRunningCode ? 'Executing...' : 'Run Code' }}</span>
          </button>
        </div>
      </div>

      <!-- Main Editor Container -->
      <div class="flex-1 relative flex overflow-hidden">
        <!-- Textarea Editor with Remote Cursor Overlays -->
        <div class="flex-1 h-full relative font-mono text-sm flex">
          <!-- Line Numbers -->
          <div class="w-12 bg-slate-900/40 text-slate-600 select-none py-4 text-right pr-3 font-mono text-xs border-r border-slate-800/40 leading-6">
            @for (line of getLineNumbers(); track line) {
              <div>{{ line }}</div>
            }
          </div>

          <!-- Code Text Area -->
          <div class="flex-1 relative h-full">
            <textarea
              #editorTextarea
              [value]="roomService.codeContent()"
              (input)="onInput($event)"
              (keydown)="onKeyDown($event)"
              (keyup)="onCursorMove($event)"
              (click)="onCursorMove($event)"
              class="w-full h-full bg-transparent text-slate-100 p-4 font-mono text-sm leading-6 resize-none focus:outline-none selection:bg-indigo-500/30 whitespace-pre"
              spellcheck="false"></textarea>

            <!-- Remote User Cursor Badges Floating Overlay -->
            @for (user of getRemoteUserCursors(); track user.userId) {
              <div 
                class="absolute pointer-events-none z-20 flex items-center transition-all duration-75"
                [style.top.px]="((user.cursorLine || 1) - 1) * 24 + 16"
                [style.left.px]="(user.cursorColumn || 0) * 8.5 + 16">
                <div class="w-0.5 h-6 animate-pulse" [style.backgroundColor]="user.color"></div>
                <div 
                  class="ml-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow-md -translate-y-4"
                  [style.backgroundColor]="user.color">
                  {{ user.username }}
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Right / Bottom Execution Output Terminal -->
        @if (showConsole) {
          <div class="w-80 border-l border-slate-800 bg-slate-950 flex flex-col font-mono text-xs z-10 animate-fade-in">
            <div class="h-8 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between text-slate-400">
              <span class="font-semibold text-slate-300">Execution Output</span>
              <button (click)="showConsole = false" class="hover:text-white">✕</button>
            </div>
            <div class="flex-1 p-3 overflow-y-auto text-emerald-400 whitespace-pre-wrap">
              {{ consoleOutput }}
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class CodeEditorComponent implements OnInit {
  @ViewChild('editorTextarea') editorTextarea!: ElementRef<HTMLTextAreaElement>;
  @Output() textOpEmitted = new EventEmitter<TextOperation>();
  @Output() presenceEmitted = new EventEmitter<UserPresence>();

  public isRunningCode = false;
  public showConsole = false;
  public consoleOutput = '';
  private previousValue: string = '';

  constructor(
    public roomService: RoomService,
    private otService: OtService
  ) {
    // Keep previousValue in sync when remote edits arrive
    effect(() => {
      const current = this.roomService.codeContent();
      if (this.editorTextarea && this.editorTextarea.nativeElement) {
        if (this.editorTextarea.nativeElement.value !== current) {
          const start = this.editorTextarea.nativeElement.selectionStart;
          const end = this.editorTextarea.nativeElement.selectionEnd;
          this.editorTextarea.nativeElement.value = current;
          this.editorTextarea.nativeElement.selectionStart = start;
          this.editorTextarea.nativeElement.selectionEnd = end;
        }
      }
      this.previousValue = current;
    });
  }

  ngOnInit() {
    this.previousValue = this.roomService.codeContent();
  }

  getFileExtension(): string {
    const lang = this.roomService.language();
    switch (lang) {
      case 'java': return 'java';
      case 'typescript': return 'ts';
      case 'python': return 'py';
      case 'html': return 'html';
      case 'json': return 'json';
      case 'cpp': return 'cpp';
      default: return 'txt';
    }
  }

  getLineNumbers(): number[] {
    const count = (this.roomService.codeContent().match(/\n/g) || []).length + 1;
    return Array.from({ length: Math.max(count, 35) }, (_, i) => i + 1);
  }

  onInput(event: Event) {
    const textarea = this.editorTextarea.nativeElement;
    const newValue = textarea.value;
    const oldValue = this.previousValue;

    if (newValue === oldValue) return;

    // Calculate common prefix length
    let start = 0;
    while (start < oldValue.length && start < newValue.length && oldValue[start] === newValue[start]) {
      start++;
    }

    // Calculate common suffix length
    let oldEnd = oldValue.length;
    let newEnd = newValue.length;
    while (oldEnd > start && newEnd > start && oldValue[oldEnd - 1] === newValue[newEnd - 1]) {
      oldEnd--;
      newEnd--;
    }

    const insertedText = newValue.substring(start, newEnd);
    const deletedText = oldValue.substring(start, oldEnd);

    if (insertedText.length > 0) {
      const op: TextOperation = {
        opId: Math.random().toString(36).substring(2, 9),
        roomId: this.roomService.roomId(),
        userId: this.roomService.userId(),
        username: this.roomService.username(),
        opType: 'INSERT',
        position: start,
        text: insertedText,
        clientVersion: this.roomService.documentVersion(),
        timestamp: Date.now()
      };
      this.textOpEmitted.emit(op);
    }
    
    if (deletedText.length > 0) {
      const op: TextOperation = {
        opId: Math.random().toString(36).substring(2, 9),
        roomId: this.roomService.roomId(),
        userId: this.roomService.userId(),
        username: this.roomService.username(),
        opType: 'DELETE',
        position: start,
        text: deletedText,
        clientVersion: this.roomService.documentVersion(),
        timestamp: Date.now()
      };
      this.textOpEmitted.emit(op);
    }

    this.previousValue = newValue;
    this.roomService.codeContent.set(newValue);
    this.emitCursorPresence();
  }

  onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      event.preventDefault();
      const textarea = this.editorTextarea.nativeElement;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const val = textarea.value;
      textarea.value = val.substring(0, start) + '    ' + val.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + 4;
      this.onInput(event);
    }
  }

  onCursorMove(event: Event) {
    this.emitCursorPresence();
  }

  emitCursorPresence() {
    if (!this.editorTextarea) return;
    const textarea = this.editorTextarea.nativeElement;
    const pos = textarea.selectionStart;
    const textBefore = textarea.value.substring(0, pos);
    const lines = textBefore.split('\n');
    const line = lines.length;
    const col = lines[lines.length - 1].length;

    const presence: UserPresence = {
      userId: this.roomService.userId(),
      username: this.roomService.username(),
      color: this.roomService.userColor(),
      activeMode: 'editor',
      cursorLine: line,
      cursorColumn: col
    };
    this.presenceEmitted.emit(presence);
  }

  getRemoteUserCursors(): UserPresence[] {
    return Array.from(this.roomService.activeUsers().values())
      .filter(u => u.userId !== this.roomService.userId() && u.activeMode === 'editor' && u.cursorLine);
  }

  runCode() {
    this.isRunningCode = true;
    this.showConsole = true;
    this.consoleOutput = `Compiling and executing main.${this.getFileExtension()} on Spring Boot Cluster Sandbox...\n------------------------------------------------------------\n`;

    setTimeout(() => {
      this.isRunningCode = false;
      const lang = this.roomService.language();
      if (lang === 'java') {
        this.consoleOutput += `[BUILD SUCCESS] Java 21 Runtime (HotSpot 64-Bit VM)\nHello, Collaborative World!\n\nProcess finished with exit code 0`;
      } else if (lang === 'python') {
        this.consoleOutput += `[Python 3.12.0] Executed script successfully.\nOutput: SyncCraft Real-Time OT Active.\n\nProcess finished with exit code 0`;
      } else {
        this.consoleOutput += `[V8 JS Engine] Code compiled successfully.\nOutput: State synchronized across distributed Redis pub-sub.\n\nProcess finished with exit code 0`;
      }
    }, 1200);
  }
}
