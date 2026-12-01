package com.synccraft.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserPresence {
    private String userId;
    private String username;
    private String color; // Assign visual avatar / cursor color hex
    private String activeMode; // "editor" or "whiteboard"
    
    // Code Editor cursor position
    private int cursorLine;
    private int cursorColumn;
    private int selectionStartLine;
    private int selectionStartColumn;
    private int selectionEndLine;
    private int selectionEndColumn;
    
    // Whiteboard mouse position
    private double canvasX;
    private double canvasY;
    private boolean isDrawing;

    private String nodeOrigin; // ID of the Spring Boot pod serving this client
    private long lastSeenTimestamp;
}
