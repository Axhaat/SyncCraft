package com.synccraft.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.util.UUID;

@Component
public class NodeIdentifier {

    private final String nodeId;

    public NodeIdentifier(@Value("${synccraft.node-id:node-default}") String envNodeId) {
        String resolvedId = envNodeId;
        if ("node-default".equals(envNodeId)) {
            try {
                resolvedId = InetAddress.getLocalHost().getHostName();
            } catch (Exception e) {
                resolvedId = "pod-" + UUID.randomUUID().toString().substring(0, 6);
            }
        }
        this.nodeId = resolvedId;
    }

    public String getNodeId() {
        return nodeId;
    }
}
