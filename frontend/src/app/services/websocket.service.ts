import { Injectable, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import { Subject, Observable } from 'rxjs';
import { SyncEvent } from '../models/operation.model';

declare var SockJS: any;

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  private stompClient: Client | null = null;
  private syncEventSubject = new Subject<SyncEvent>();
  public onConnected$ = new Subject<void>();

  public isConnected = signal<boolean>(false);
  public connectionError = signal<string | null>(null);

  public connect(backendUrl: string, roomId: string): Observable<SyncEvent> {
    this.disconnect();

    const socketUrl = backendUrl.endsWith('/') ? `${backendUrl}ws` : `${backendUrl}/ws`;

    this.stompClient = new Client({
      webSocketFactory: () => new SockJS(socketUrl),
      reconnectDelay: 1500,
      heartbeatIncoming: 3000,
      heartbeatOutgoing: 3000,
      debug: (msg: string) => {
        // console.debug('[STOMP]', msg);
      }
    });

    this.stompClient.onConnect = (frame) => {
      console.log('Connected to WebSocket STOMP Broker for room:', roomId);
      this.isConnected.set(true);
      this.connectionError.set(null);

      // Subscribe to room topic
      this.stompClient?.subscribe(`/topic/room/${roomId}`, (message: IMessage) => {
        try {
          const event: SyncEvent = JSON.parse(message.body);
          this.syncEventSubject.next(event);
        } catch (e) {
          console.error('Failed to parse STOMP message payload', e);
        }
      });

      // Fire onConnected$ event so app can send JOIN_ROOM & request latest snapshot
      this.onConnected$.next();
    };

    this.stompClient.onStompError = (frame) => {
      console.error('STOMP protocol error:', frame.headers['message']);
      this.connectionError.set(frame.headers['message'] || 'Connection error');
      this.isConnected.set(false);
    };

    this.stompClient.onWebSocketClose = () => {
      this.isConnected.set(false);
    };

    this.stompClient.activate();
    return this.syncEventSubject.asObservable();
  }

  public send(roomId: string, event: SyncEvent): void {
    if (this.stompClient && this.stompClient.connected) {
      this.stompClient.publish({
        destination: `/app/room/${roomId}/send`,
        body: JSON.stringify(event)
      });
    }
  }

  public disconnect(): void {
    if (this.stompClient) {
      this.stompClient.deactivate();
      this.stompClient = null;
      this.isConnected.set(false);
    }
  }
}
