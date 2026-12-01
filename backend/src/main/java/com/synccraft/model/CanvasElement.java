package com.synccraft.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CanvasElement {
    private String id;
    private String type; // "pen", "rectangle", "circle", "line", "text", "sticky"
    private double x;
    private double y;
    private double width;
    private double height;
    private String strokeColor;
    private String fillColor;
    private double strokeWidth;
    private String text;
    private List<Point> points; // For freehand pen paths
    private String authorId;
    private String authorName;
    private long timestamp;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Point {
        private double x;
        private double y;
    }
}
