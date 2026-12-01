export enum MessageType {
  JOIN_ROOM = 'JOIN_ROOM',
  LEAVE_ROOM = 'LEAVE_ROOM',
  TEXT_OP = 'TEXT_OP',
  TEXT_ACK = 'TEXT_ACK',
  CANVAS_ELEMENT_ADD = 'CANVAS_ELEMENT_ADD',
  CANVAS_ELEMENT_UPDATE = 'CANVAS_ELEMENT_UPDATE',
  CANVAS_ELEMENT_DELETE = 'CANVAS_ELEMENT_DELETE',
  CANVAS_CLEAR = 'CANVAS_CLEAR',
  PRESENCE_UPDATE = 'PRESENCE_UPDATE',
  ROOM_SNAPSHOT = 'ROOM_SNAPSHOT'
}

export interface TextOperation {
  opId: string;
  roomId: string;
  userId: string;
  username: string;
  opType: 'INSERT' | 'DELETE';
  position: number;
  text: string;
  clientVersion: number;
  serverVersion?: number;
  timestamp: number;
}

export interface SyncEvent {
  eventId?: string;
  messageType: MessageType;
  roomId: string;
  senderId: string;
  senderName: string;
  nodeOrigin?: string;
  timestamp?: number;
  textOp?: TextOperation;
  canvasElement?: any;
  canvasElementId?: string;
  presence?: any;
  roomSnapshot?: any;
}
