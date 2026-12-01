package com.synccraft.model;

public enum MessageType {
    JOIN_ROOM,
    LEAVE_ROOM,
    TEXT_OP,
    TEXT_ACK,
    CANVAS_ELEMENT_ADD,
    CANVAS_ELEMENT_UPDATE,
    CANVAS_ELEMENT_DELETE,
    CANVAS_CLEAR,
    PRESENCE_UPDATE,
    ROOM_SNAPSHOT
}
