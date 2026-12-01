package com.synccraft.service;

import com.synccraft.model.TextOperation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class OperationalTransformationService {

    private static final Logger log = LoggerFactory.getLogger(OperationalTransformationService.class);

    /**
     * Applies a validated, transformed operation directly onto the in-memory text buffer.
     */
    public String applyOperationToContent(String currentContent, TextOperation op) {
        if (currentContent == null) {
            currentContent = "";
        }
        int pos = Math.min(Math.max(0, op.getPosition()), currentContent.length());

        if ("INSERT".equalsIgnoreCase(op.getOpType())) {
            String insertText = op.getText() != null ? op.getText() : "";
            return currentContent.substring(0, pos) + insertText + currentContent.substring(pos);
        } else if ("DELETE".equalsIgnoreCase(op.getOpType())) {
            String deleteText = op.getText() != null ? op.getText() : "";
            int len = deleteText.length();
            if (len == 0 && op.getPosition() < currentContent.length()) {
                len = 1; // Default single character deletion fallback
            }
            int endPos = Math.min(pos + len, currentContent.length());
            return currentContent.substring(0, pos) + currentContent.substring(endPos);
        }
        return currentContent;
    }

    /**
     * Transforms an incoming operation against a sequence of concurrent operations
     * executed by the server since the client's base version.
     */
    public TextOperation transformAgainstHistory(TextOperation incomingOp, List<TextOperation> concurrentHistory) {
        TextOperation transformed = copyOp(incomingOp);
        for (TextOperation historicOp : concurrentHistory) {
            // Ignore ops from the exact same client request if opId matches
            if (transformed.getOpId() != null && transformed.getOpId().equals(historicOp.getOpId())) {
                continue;
            }
            transformed = transformTwo(transformed, historicOp);
        }
        return transformed;
    }

    /**
     * Core OT algorithm: transforms operation A (incoming) against operation B (already applied).
     */
    public TextOperation transformTwo(TextOperation opA, TextOperation opB) {
        TextOperation res = copyOp(opA);

        int posA = opA.getPosition();
        int posB = opB.getPosition();
        String textA = opA.getText() != null ? opA.getText() : "";
        String textB = opB.getText() != null ? opB.getText() : "";
        int lenA = textA.length();
        int lenB = textB.length();

        boolean isInsertA = "INSERT".equalsIgnoreCase(opA.getOpType());
        boolean isInsertB = "INSERT".equalsIgnoreCase(opB.getOpType());

        if (isInsertA && isInsertB) {
            // Both are insertions
            if (posA < posB || (posA == posB && opA.getUserId() != null && opA.getUserId().compareTo(opB.getUserId() != null ? opB.getUserId() : "") <= 0)) {
                // A stays at posA
                res.setPosition(posA);
            } else {
                // B happened before or at tie-break posA -> A shifts right by lenB
                res.setPosition(posA + lenB);
            }
        } else if (isInsertA && !isInsertB) {
            // A inserts, B deletes
            if (posA <= posB) {
                // A is before or at deletion start
                res.setPosition(posA);
            } else if (posA > posB + lenB) {
                // A is after deletion end -> shift left by lenB
                res.setPosition(posA - lenB);
            } else {
                // A is inside deleted region -> shift left to posB
                res.setPosition(posB);
            }
        } else if (!isInsertA && isInsertB) {
            // A deletes, B inserts
            if (posA < posB) {
                // Deletion region starts before insertion B
                res.setPosition(posA);
            } else {
                // Deletion region starts at or after insertion B -> shift right by lenB
                res.setPosition(posA + lenB);
            }
        } else {
            // Both are deletions
            if (posA + lenA <= posB) {
                // A is entirely before B
                res.setPosition(posA);
            } else if (posA >= posB + lenB) {
                // A is entirely after B -> shift left by lenB
                res.setPosition(posA - lenB);
            } else {
                // Overlapping deletions calculation
                if (posA < posB) {
                    res.setPosition(posA);
                    int remainingLen = Math.max(0, posB - posA);
                    res.setText(textA.substring(0, Math.min(lenA, remainingLen)));
                } else {
                    int offset = (posA + lenA) - (posB + lenB);
                    if (offset > 0) {
                        res.setPosition(posB);
                        res.setText(textA.substring(Math.max(0, lenA - offset)));
                    } else {
                        // Entirely subsumed by B -> no-op deletion
                        res.setPosition(posB);
                        res.setText("");
                    }
                }
            }
        }

        return res;
    }

    private TextOperation copyOp(TextOperation source) {
        return TextOperation.builder()
                .opId(source.getOpId())
                .roomId(source.getRoomId())
                .userId(source.getUserId())
                .username(source.getUsername())
                .opType(source.getOpType())
                .position(source.getPosition())
                .text(source.getText())
                .clientVersion(source.getClientVersion())
                .serverVersion(source.getServerVersion())
                .timestamp(source.getTimestamp())
                .build();
    }
}
