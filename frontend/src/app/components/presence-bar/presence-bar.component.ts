import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomService } from '../../services/room.service';

@Component({
  selector: 'app-presence-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="h-10 glass-panel border-b border-slate-800/60 px-4 flex items-center justify-between z-20 text-xs select-none">
      <!-- Active Users List -->
      <div class="flex items-center space-x-2">
        <span class="text-slate-400 font-medium mr-1">Active Collaborators:</span>
        
        <div class="flex items-center space-x-1.5">
          <!-- Current Local User Avatar -->
          <div 
            class="flex items-center space-x-1.5 px-2 py-0.5 rounded-full border border-slate-700 bg-slate-900/90 text-white font-medium"
            [style.borderColor]="roomService.userColor()">
            <span class="w-2 h-2 rounded-full" [style.backgroundColor]="roomService.userColor()"></span>
            <span>{{ roomService.username() }} (You)</span>
          </div>

          <!-- Remote Active Users -->
          @for (user of getRemoteUsers(); track user.userId) {
            <div 
              class="flex items-center space-x-1.5 px-2 py-0.5 rounded-full border border-slate-800 bg-slate-900/60 text-slate-300 transition-all hover:bg-slate-800"
              [style.borderColor]="user.color + '80'">
              <span class="w-2 h-2 rounded-full" [style.backgroundColor]="user.color"></span>
              <span>{{ user.username }}</span>
              <span class="text-[10px] text-slate-500 font-mono">
                ({{ user.activeMode === 'editor' ? 'Ln ' + (user.cursorLine || 1) : 'Canvas' }})
              </span>
            </div>
          }
        </div>
      </div>

      <!-- Sync Status Pill -->
      <div class="flex items-center space-x-3 text-slate-400 font-mono text-[11px]">
        <div class="flex items-center space-x-1">
          <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>Redis Pub/Sub Syncing</span>
        </div>
        <span>|</span>
        <span>Version: v{{ roomService.documentVersion() }}</span>
      </div>
    </div>
  `
})
export class PresenceBarComponent {
  constructor(public roomService: RoomService) {}

  getRemoteUsers() {
    const list = Array.from(this.roomService.activeUsers().values());
    return list.filter(u => u.userId !== this.roomService.userId());
  }
}
