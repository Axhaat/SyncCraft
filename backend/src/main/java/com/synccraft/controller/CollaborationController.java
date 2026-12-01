package com.synccraft.controller;

import com.synccraft.model.*;
import com.synccraft.service.RedisPublisher;
import com.synccraft.service.RoomManagerService;
import com.synccraft.util.NodeIdentifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.UUID;

@Controller
public class CollaborationController {

    private static final Logger log = LoggerFactory.getLogger(CollaborationController.class);

    private final RoomManagerService roomManagerService;
    private final RedisPublisher redisPublisher;
    private final SimpMessagingTemplate messagingTemplate;
    private final NodeIdentifier nodeIdentifier;

    public CollaborationController(RoomManagerService roomManagerService,
                                   RedisPublisher redisPublisher,
                                   SimpMessagingTemplate messagingTemplate,
                                   NodeIdentifier nodeIdentifier) {
        this.roomManagerService = roomManagerService;
        this.redisPublisher = redisPublisher;
        this.messagingTemplate = messagingTemplate;
        this.nodeIdentifier = nodeIdentifier;
    }

    @MessageMapping("/room/{roomId}/send")
    public void handleMessage(@DestinationVariable String roomId, @Payload SyncEvent incomingEvent) {
        if (incomingEvent == null || incomingEvent.getMessageType() == null) {
            log.warn("Received null event or messageType for room [{}]", roomId);
            return;
        }

        log.debug("Received event [{}] from user [{}] for room [{}] on node [{}]",
                incomingEvent.getMessageType(), incomingEvent.getSenderName(), roomId, nodeIdentifier.getNodeId());

        SyncEvent outgoingEvent = SyncEvent.builder()
                .eventId(UUID.randomUUID().toString())
                .messageType(incomingEvent.getMessageType())
                .roomId(roomId)
                .senderId(incomingEvent.getSenderId())
                .senderName(incomingEvent.getSenderName())
                .nodeOrigin(nodeIdentifier.getNodeId())
                .timestamp(System.currentTimeMillis())
                .build();

        switch (incomingEvent.getMessageType()) {
            case JOIN_ROOM:
                if (incomingEvent.getPresence() != null) {
                    UserPresence presence = roomManagerService.updatePresence(roomId, incomingEvent.getPresence());
                    outgoingEvent.setPresence(presence);
                    outgoingEvent.setRoomSnapshot(roomManagerService.getOrCreateRoom(roomId));
                }
                break;

            case LEAVE_ROOM:
                if (incomingEvent.getSenderId() != null) {
                    roomManagerService.removeUserFromRoom(roomId, incomingEvent.getSenderId());
                }
                break;

            case TEXT_OP:
                if (incomingEvent.getTextOp() != null) {
                    TextOperation transformedOp = roomManagerService.processTextOperation(roomId, incomingEvent.getTextOp());
                    outgoingEvent.setTextOp(transformedOp);
                }
                break;

            case CANVAS_ELEMENT_ADD:
            case CANVAS_ELEMENT_UPDATE:
                if (incomingEvent.getCanvasElement() != null) {
                    roomManagerService.updateCanvasElement(roomId, incomingEvent.getCanvasElement());
                    outgoingEvent.setCanvasElement(incomingEvent.getCanvasElement());
                }
                break;

            case CANVAS_ELEMENT_DELETE:
                if (incomingEvent.getCanvasElementId() != null) {
                    roomManagerService.removeCanvasElement(roomId, incomingEvent.getCanvasElementId());
                    outgoingEvent.setCanvasElementId(incomingEvent.getCanvasElementId());
                }
                break;

            case CANVAS_CLEAR:
                roomManagerService.clearCanvas(roomId);
                break;

            case PRESENCE_UPDATE:
                if (incomingEvent.getPresence() != null) {
                    UserPresence presence = roomManagerService.updatePresence(roomId, incomingEvent.getPresence());
                    outgoingEvent.setPresence(presence);
                }
                break;

            default:
                log.warn("Unhandled message type: {}", incomingEvent.getMessageType());
                return;
        }

        // 1. Dispatch immediately to local WebSocket clients connected to this pod
        String destination = "/topic/room/" + roomId;
        messagingTemplate.convertAndSend(destination, outgoingEvent);

        // 2. Publish to Redis Pub/Sub for other backend pods in cluster
        redisPublisher.publish(outgoingEvent);
    }
}
