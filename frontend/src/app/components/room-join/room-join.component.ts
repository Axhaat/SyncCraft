import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomService } from '../../services/room.service';

@Component({
  selector: 'app-room-join',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div class="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-700/80 animate-fade-in">
        <div class="flex items-center space-x-3 mb-6">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <span class="text-white font-extrabold text-lg">SC</span>
          </div>
          <div>
            <h2 class="text-xl font-bold text-white tracking-tight">Join SyncCraft Room</h2>
            <p class="text-xs text-slate-400">Real-Time Distributed Collaborative Workspace</p>
          </div>
        </div>

        <form (ngSubmit)="joinRoom()" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-300 mb-1.5">Your Name</label>
            <input 
              type="text" 
              [(ngModel)]="tempUsername" 
              name="username"
              required
              class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
              placeholder="Enter your name (e.g. Alice)">
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-300 mb-1.5">Room Code / ID</label>
            <input 
              type="text" 
              [(ngModel)]="tempRoomId" 
              name="roomId"
              required
              class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-500 transition-colors"
              placeholder="Enter room ID (e.g. system-design-interview)">
          </div>

          <button 
            type="submit"
            class="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 transition-all duration-200">
            Join Collaborative Session
          </button>
        </form>
      </div>
    </div>
  `
})
export class RoomJoinComponent {
  @Output() joined = new EventEmitter<{ roomId: string; username: string }>();

  public tempUsername: string = '';
  public tempRoomId: string = '';

  constructor(private roomService: RoomService) {
    this.tempUsername = this.roomService.username();
    this.tempRoomId = this.roomService.roomId();
  }

  joinRoom() {
    if (this.tempUsername.trim() && this.tempRoomId.trim()) {
      this.roomService.username.set(this.tempUsername.trim());
      this.roomService.roomId.set(this.tempRoomId.trim());
      this.joined.emit({ roomId: this.tempRoomId.trim(), username: this.tempUsername.trim() });
    }
  }
}
