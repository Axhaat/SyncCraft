package com.synccraft.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SyncEvent {
    private String eventId;
    private MessageType messageType;
    private String roomId;
    private String senderId;
    private String senderName;
    private String nodeOrigin; // ID of the Spring Boot pod instance origin
    private long timestamp;

    // Payload polymorphism
    private TextOperation textOp;
    private CanvasElement canvasElement;
    private String canvasElementId; // For canvas delete operations
    private UserPresence presence;
    private RoomSession roomSnapshot;
}
