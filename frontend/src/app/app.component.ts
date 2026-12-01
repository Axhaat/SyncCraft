import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from './components/navbar/navbar.component';
import { PresenceBarComponent } from './components/presence-bar/presence-bar.component';
import { CodeEditorComponent } from './components/code-editor/code-editor.component';
import { WhiteboardComponent } from './components/whiteboard/whiteboard.component';
import { RoomJoinComponent } from './components/room-join/room-join.component';
import { RoomService } from './services/room.service';
import { WebSocketService } from './services/websocket.service';
import { OtService } from './services/ot.service';
import { MessageType, SyncEvent, TextOperation } from './models/operation.model';
import { CanvasElement } from './models/canvas.model';
import { UserPresence } from './models/user.model';
import { Subscription, interval } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    NavbarComponent,
    PresenceBarComponent,
    CodeEditorComponent,
    WhiteboardComponent,
    RoomJoinComponent
  ],
  template: `
    <div class="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 font-sans overflow-hidden">
      <!-- Navbar -->
      <app-navbar (languageChange)="onLanguageChanged($event)"></app-navbar>

      <!-- Presence & Status Sub-header -->
      <app-presence-bar></app-presence-bar>

      <!-- Main Workspace Container -->
      <main class="flex-1 relative overflow-hidden">
        @if (roomService.activeMode() === 'editor') {
          <app-code-editor 
            (textOpEmitted)="onTextOpEmitted($event)"
            (presenceEmitted)="onPresenceEmitted($event)">
          </app-code-editor>
        } @else {
          <app-whiteboard
            (elementAdded)="onCanvasElementAdded($event)"
            (canvasCleared)="onCanvasCleared()"
            (presenceEmitted)="onPresenceEmitted($event)">
          </app-whiteboard>
        }
      </main>

      <!-- Room Join Modal if requested -->
      @if (showJoinModal) {
        <app-room-join (joined)="onRoomJoined($event)"></app-room-join>
      }
    </div>
  `
})
export class AppComponent implements OnInit, OnDestroy {
  public showJoinModal = false;
  private wsSubscription?: Subscription;
  private onConnectedSub?: Subscription;
  private heartbeatSub?: Subscription;

  constructor(
    public roomService: RoomService,
    private wsService: WebSocketService,
    private otService: OtService
  ) {}

  ngOnInit() {
    this.roomService.fetchNodeInfo();
    this.roomService.fetchRoomSnapshot(this.roomService.roomId());
    this.connectToRoom(this.roomService.roomId());

    // Automatic 4-second presence heartbeat so users never need to refresh
    this.heartbeatSub = interval(4000).subscribe(() => {
      if (this.wsService.isConnected()) {
        const presence: UserPresence = {
          userId: this.roomService.userId(),
          username: this.roomService.username(),
          color: this.roomService.userColor(),
          activeMode: this.roomService.activeMode()
        };
        this.onPresenceEmitted(presence);
      }
    });
  }

  ngOnDestroy() {
    this.wsSubscription?.unsubscribe();
    this.onConnectedSub?.unsubscribe();
    this.heartbeatSub?.unsubscribe();
    this.wsService.disconnect();
  }

  connectToRoom(roomId: string) {
    const backendUrl = this.roomService.getBackendUrl();
    
    this.wsSubscription?.unsubscribe();
    this.onConnectedSub?.unsubscribe();

    // 1. Subscribe to STOMP message events
    this.wsSubscription = this.wsService.connect(backendUrl, roomId).subscribe((event: SyncEvent) => {
      this.handleIncomingSyncEvent(event);
    });

    // 2. Subscribe to connected event (fires automatically on connect & reconnects)
    this.onConnectedSub = this.wsService.onConnected$.subscribe(() => {
      const joinEvent: SyncEvent = {
        messageType: MessageType.JOIN_ROOM,
        roomId: roomId,
        senderId: this.roomService.userId(),
        senderName: this.roomService.username(),
        presence: {
          userId: this.roomService.userId(),
          username: this.roomService.username(),
          color: this.roomService.userColor(),
          activeMode: this.roomService.activeMode(),
          cursorLine: 1,
          cursorColumn: 0
        }
      };
      this.wsService.send(roomId, joinEvent);
    });
  }

  handleIncomingSyncEvent(event: SyncEvent) {
    if (event.nodeOrigin) {
      this.roomService.currentNodeOrigin.set(event.nodeOrigin);
    }

    switch (event.messageType) {
      case MessageType.JOIN_ROOM:
      case MessageType.ROOM_SNAPSHOT:
        if (event.roomSnapshot) {
          if (event.roomSnapshot.codeContent !== undefined && !this.roomService.codeContent()) {
            this.roomService.codeContent.set(event.roomSnapshot.codeContent);
          }
          if (event.roomSnapshot.documentVersion !== undefined) {
            this.roomService.documentVersion.set(event.roomSnapshot.documentVersion);
          }
          if (event.roomSnapshot.language) {
            this.roomService.language.set(event.roomSnapshot.language);
          }
        }
        if (event.presence) {
          this.roomService.updateUserPresenceSignal(event.presence);
        }
        break;

      case MessageType.TEXT_OP:
        if (event.textOp && event.senderId !== this.roomService.userId()) {
          const currentContent = this.roomService.codeContent();
          const transformedContent = this.otService.applyOperation(currentContent, event.textOp);
          this.roomService.codeContent.set(transformedContent);
          if (event.textOp.serverVersion) {
            this.roomService.documentVersion.set(event.textOp.serverVersion);
          }
        } else if (event.textOp && event.textOp.serverVersion) {
          this.roomService.documentVersion.set(event.textOp.serverVersion);
        }
        break;

      case MessageType.CANVAS_ELEMENT_ADD:
      case MessageType.CANVAS_ELEMENT_UPDATE:
        if (event.canvasElement && event.senderId !== this.roomService.userId()) {
          const elem: CanvasElement = event.canvasElement;
          this.roomService.addOrUpdateCanvasElement(elem);
        }
        break;

      case MessageType.CANVAS_CLEAR:
        this.roomService.clearCanvasElements();
        break;

      case MessageType.PRESENCE_UPDATE:
        if (event.presence) {
          this.roomService.updateUserPresenceSignal(event.presence);
        }
        break;

      case MessageType.LEAVE_ROOM:
        if (event.senderId) {
          this.roomService.removeUserPresenceSignal(event.senderId);
        }
        break;
    }
  }

  updateUserPresence(presence: UserPresence) {
    this.roomService.updateUserPresenceSignal(presence);
  }

  onTextOpEmitted(op: TextOperation) {
    const event: SyncEvent = {
      messageType: MessageType.TEXT_OP,
      roomId: this.roomService.roomId(),
      senderId: this.roomService.userId(),
      senderName: this.roomService.username(),
      textOp: op
    };
    this.wsService.send(this.roomService.roomId(), event);
  }

  onCanvasElementAdded(elem: CanvasElement) {
    const event: SyncEvent = {
      messageType: MessageType.CANVAS_ELEMENT_ADD,
      roomId: this.roomService.roomId(),
      senderId: this.roomService.userId(),
      senderName: this.roomService.username(),
      canvasElement: elem
    };
    this.wsService.send(this.roomService.roomId(), event);
  }

  onCanvasCleared() {
    const event: SyncEvent = {
      messageType: MessageType.CANVAS_CLEAR,
      roomId: this.roomService.roomId(),
      senderId: this.roomService.userId(),
      senderName: this.roomService.username()
    };
    this.wsService.send(this.roomService.roomId(), event);
  }

  onPresenceEmitted(presence: UserPresence) {
    const event: SyncEvent = {
      messageType: MessageType.PRESENCE_UPDATE,
      roomId: this.roomService.roomId(),
      senderId: this.roomService.userId(),
      senderName: this.roomService.username(),
      presence: presence
    };
    this.wsService.send(this.roomService.roomId(), event);
  }

  onLanguageChanged(lang: string) {
    this.roomService.language.set(lang);
  }

  onRoomJoined(data: { roomId: string; username: string }) {
    this.showJoinModal = false;
    this.connectToRoom(data.roomId);
  }
}
