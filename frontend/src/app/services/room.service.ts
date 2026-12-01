import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { UserPresence } from '../models/user.model';
import { CanvasElement } from '../models/canvas.model';

@Injectable({
  providedIn: 'root'
})
export class RoomService {
  public roomId = signal<string>('demo-room');
  public userId = signal<string>('user-' + Math.random().toString(36).substring(2, 8));
  public username = signal<string>('DevUser-' + Math.floor(100 + Math.random() * 900));
  public userColor = signal<string>(this.getRandomColor());
  public activeMode = signal<'editor' | 'whiteboard'>('editor');

  public codeContent = signal<string>('');
  public language = signal<string>('java');
  public documentVersion = signal<number>(0);
  
  public activeUsers = signal<Map<string, UserPresence>>(new Map());
  public canvasElements = signal<Map<string, CanvasElement>>(new Map());
  public currentNodeOrigin = signal<string>('connecting...');

  constructor(private http: HttpClient) {}

  public getRandomColor(): string {
    const colors = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#a855f7', '#06b6d4', '#f43f5e'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  public getBackendUrl(): string {
    const host = window.location.hostname;
    return `http://${host}:8080`;
  }

  public addOrUpdateCanvasElement(element: CanvasElement) {
    this.canvasElements.update(map => {
      const newMap = new Map(map);
      newMap.set(element.id, element);
      return newMap;
    });
  }

  public removeCanvasElement(elementId: string) {
    this.canvasElements.update(map => {
      const newMap = new Map(map);
      newMap.delete(elementId);
      return newMap;
    });
  }

  public clearCanvasElements() {
    this.canvasElements.set(new Map());
  }

  public updateUserPresenceSignal(presence: UserPresence) {
    this.activeUsers.update(map => {
      const newMap = new Map(map);
      newMap.set(presence.userId, presence);
      return newMap;
    });
  }

  public removeUserPresenceSignal(userId: string) {
    this.activeUsers.update(map => {
      const newMap = new Map(map);
      newMap.delete(userId);
      return newMap;
    });
  }

  public fetchNodeInfo() {
    const url = `${this.getBackendUrl()}/api/node-info`;
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (res && res.nodeId) {
          this.currentNodeOrigin.set(res.nodeId);
        }
      },
      error: (err) => {
        console.warn('Could not fetch node info from backend REST API', err);
      }
    });
  }

  public fetchRoomSnapshot(roomId: string) {
    const url = `${this.getBackendUrl()}/api/rooms/${roomId}`;
    this.http.get<any>(url).subscribe({
      next: (room) => {
        if (room) {
          if (room.codeContent !== undefined && !this.codeContent()) {
            this.codeContent.set(room.codeContent);
          }
          if (room.documentVersion !== undefined) {
            this.documentVersion.set(room.documentVersion);
          }
          if (room.language) {
            this.language.set(room.language);
          }
          if (room.canvasElements) {
            const map = new Map<string, CanvasElement>();
            Object.keys(room.canvasElements).forEach(k => {
              map.set(k, room.canvasElements[k]);
            });
            this.canvasElements.set(map);
          }
        }
      },
      error: (err) => {
        console.warn('Could not fetch room snapshot from backend REST API', err);
      }
    });
  }
}
