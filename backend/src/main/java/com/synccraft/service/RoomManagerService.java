package com.synccraft.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.synccraft.model.*;
import com.synccraft.util.NodeIdentifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RoomManagerService {

    private static final Logger log = LoggerFactory.getLogger(RoomManagerService.class);

    private final Map<String, RoomSession> activeRooms = new ConcurrentHashMap<>();
    private final OperationalTransformationService otService;
    private final NodeIdentifier nodeIdentifier;
    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    public RoomManagerService(OperationalTransformationService otService,
                              NodeIdentifier nodeIdentifier,
                              RedisTemplate<String, Object> redisTemplate,
                              ObjectMapper objectMapper) {
        this.otService = otService;
        this.nodeIdentifier = nodeIdentifier;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public RoomSession getOrCreateRoom(String roomId) {
        return activeRooms.computeIfAbsent(roomId, id -> {
            log.info("Creating or loading RoomSession from Redis for roomId: [{}]", id);

            // Attempt to load persisted content from Redis
            String savedContent = (String) redisTemplate.opsForValue().get("room:" + id + ":code");
            String savedLang = (String) redisTemplate.opsForValue().get("room:" + id + ":lang");
            Object savedVer = redisTemplate.opsForValue().get("room:" + id + ":ver");

            String initialCode = savedContent != null ? savedContent : "// Welcome to SyncCraft Real-Time Collaborative Workspace!\n// Type code or switch to Whiteboard mode.\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, Collaborative World!\");\n    }\n}\n";
            String initialLanguage = savedLang != null ? savedLang : "java";
            long version = savedVer != null ? Long.parseLong(savedVer.toString()) : 0L;

            RoomSession session = RoomSession.builder()
                    .roomId(id)
                    .roomName("Room " + id)
                    .codeContent(initialCode)
                    .language(initialLanguage)
                    .documentVersion(version)
                    .canvasElements(new ConcurrentHashMap<>())
                    .activeUsers(new ConcurrentHashMap<>())
                    .operationHistory(new ArrayList<>())
                    .createdAt(System.currentTimeMillis())
                    .updatedAt(System.currentTimeMillis())
                    .build();

            // Load saved canvas elements from Redis hash
            try {
                Map<Object, Object> savedCanvas = redisTemplate.opsForHash().entries("room:" + id + ":canvas");
                if (savedCanvas != null && !savedCanvas.isEmpty()) {
                    for (Map.Entry<Object, Object> entry : savedCanvas.entrySet()) {
                        String elementJson = entry.getValue().toString();
                        CanvasElement elem = objectMapper.readValue(elementJson, CanvasElement.class);
                        session.getCanvasElements().put(elem.getId(), elem);
                    }
                }
            } catch (Exception e) {
                log.warn("Could not load canvas elements from Redis for room [{}]", id, e);
            }

            return session;
        });
    }

    public synchronized TextOperation processTextOperation(String roomId, TextOperation op) {
        RoomSession room = getOrCreateRoom(roomId);
        
        // Retrieve concurrent history since clientVersion
        long clientVer = op.getClientVersion();
        List<TextOperation> concurrentOps = new ArrayList<>();
        
        for (TextOperation histOp : room.getOperationHistory()) {
            if (histOp.getServerVersion() > clientVer) {
                concurrentOps.add(histOp);
            }
        }

        // Apply Operational Transformation
        TextOperation transformedOp = otService.transformAgainstHistory(op, concurrentOps);

        // Update document content & version
        String newContent = otService.applyOperationToContent(room.getCodeContent(), transformedOp);
        room.setCodeContent(newContent);
        long newVersion = room.getDocumentVersion() + 1;
        room.setDocumentVersion(newVersion);
        room.setUpdatedAt(System.currentTimeMillis());

        transformedOp.setServerVersion(newVersion);
        room.getOperationHistory().add(transformedOp);

        // Persist to Redis
        try {
            redisTemplate.opsForValue().set("room:" + roomId + ":code", newContent);
            redisTemplate.opsForValue().set("room:" + roomId + ":ver", String.valueOf(newVersion));
        } catch (Exception e) {
            log.warn("Failed to persist code edit to Redis", e);
        }

        log.debug("Processed OT for room [{}]: version [{}] content length [{}]", roomId, newVersion, newContent.length());
        return transformedOp;
    }

    public void updateCanvasElement(String roomId, CanvasElement element) {
        RoomSession room = getOrCreateRoom(roomId);
        element.setTimestamp(System.currentTimeMillis());
        room.getCanvasElements().put(element.getId(), element);
        room.setUpdatedAt(System.currentTimeMillis());

        // Persist to Redis
        try {
            String json = objectMapper.writeValueAsString(element);
            redisTemplate.opsForHash().put("room:" + roomId + ":canvas", element.getId(), json);
        } catch (Exception e) {
            log.warn("Failed to persist canvas element to Redis", e);
        }
    }

    public void removeCanvasElement(String roomId, String elementId) {
        RoomSession room = getOrCreateRoom(roomId);
        if (elementId != null) {
            room.getCanvasElements().remove(elementId);
            room.setUpdatedAt(System.currentTimeMillis());
            try {
                redisTemplate.opsForHash().delete("room:" + roomId + ":canvas", elementId);
            } catch (Exception e) {
                log.warn("Failed to delete canvas element from Redis", e);
            }
        }
    }

    public void clearCanvas(String roomId) {
        RoomSession room = getOrCreateRoom(roomId);
        room.getCanvasElements().clear();
        room.setUpdatedAt(System.currentTimeMillis());
        try {
            redisTemplate.delete("room:" + roomId + ":canvas");
        } catch (Exception e) {
            log.warn("Failed to clear canvas in Redis", e);
        }
    }

    public UserPresence updatePresence(String roomId, UserPresence presence) {
        RoomSession room = getOrCreateRoom(roomId);
        presence.setNodeOrigin(nodeIdentifier.getNodeId());
        presence.setLastSeenTimestamp(System.currentTimeMillis());
        room.getActiveUsers().put(presence.getUserId(), presence);
        return presence;
    }

    public void removeUserFromRoom(String roomId, String userId) {
        RoomSession room = activeRooms.get(roomId);
        if (room != null && userId != null) {
            room.getActiveUsers().remove(userId);
        }
    }

    public void updateLanguage(String roomId, String language) {
        RoomSession room = getOrCreateRoom(roomId);
        room.setLanguage(language);
        room.setUpdatedAt(System.currentTimeMillis());
        try {
            redisTemplate.opsForValue().set("room:" + roomId + ":lang", language);
        } catch (Exception e) {
            log.warn("Failed to persist language to Redis", e);
        }
    }
}
