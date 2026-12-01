package com.synccraft.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomSession {
    private String roomId;
    private String roomName;
    private String codeContent;
    private String language; // "java", "typescript", "python", "html", "json", "cpp"
    private long documentVersion;

    @Builder.Default
    private Map<String, CanvasElement> canvasElements = new ConcurrentHashMap<>();

    @Builder.Default
    private Map<String, UserPresence> activeUsers = new ConcurrentHashMap<>();

    @Builder.Default
    private List<TextOperation> operationHistory = new ArrayList<>();
    
    private long createdAt;
    private long updatedAt;
}
