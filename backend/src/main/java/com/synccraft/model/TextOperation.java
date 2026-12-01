package com.synccraft.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TextOperation {
    private String opId;
    private String roomId;
    private String userId;
    private String username;
    private String opType; // "INSERT" or "DELETE"
    private int position;
    private String text;
    private long clientVersion;
    private long serverVersion;
    private long timestamp;
}
