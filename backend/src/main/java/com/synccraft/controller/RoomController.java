package com.synccraft.controller;

import com.synccraft.model.RoomSession;
import com.synccraft.service.RoomManagerService;
import com.synccraft.util.NodeIdentifier;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class RoomController {

    private final RoomManagerService roomManagerService;
    private final NodeIdentifier nodeIdentifier;

    public RoomController(RoomManagerService roomManagerService, NodeIdentifier nodeIdentifier) {
        this.roomManagerService = roomManagerService;
        this.nodeIdentifier = nodeIdentifier;
    }

    @GetMapping("/rooms/{roomId}")
    public ResponseEntity<RoomSession> getRoomSnapshot(@PathVariable String roomId) {
        RoomSession room = roomManagerService.getOrCreateRoom(roomId);
        return ResponseEntity.ok(room);
    }

    @PostMapping("/rooms/{roomId}/language")
    public ResponseEntity<Map<String, String>> changeLanguage(@PathVariable String roomId, @RequestBody Map<String, String> payload) {
        String newLang = payload.get("language");
        if (newLang != null) {
            roomManagerService.updateLanguage(roomId, newLang);
        }
        return ResponseEntity.ok(Map.of("status", "success", "language", newLang));
    }

    @GetMapping("/node-info")
    public ResponseEntity<Map<String, Object>> getNodeInfo() {
        return ResponseEntity.ok(Map.of(
                "nodeId", nodeIdentifier.getNodeId(),
                "status", "UP",
                "timestamp", System.currentTimeMillis()
        ));
    }
}
