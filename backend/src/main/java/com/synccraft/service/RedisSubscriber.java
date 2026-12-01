package com.synccraft.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.synccraft.model.SyncEvent;
import com.synccraft.util.NodeIdentifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

@Service
public class RedisSubscriber implements MessageListener {

    private static final Logger log = LoggerFactory.getLogger(RedisSubscriber.class);

    private final ObjectMapper objectMapper;
    private final SimpMessagingTemplate messagingTemplate;
    private final NodeIdentifier nodeIdentifier;

    public RedisSubscriber(ObjectMapper objectMapper,
                            SimpMessagingTemplate messagingTemplate,
                            NodeIdentifier nodeIdentifier) {
        this.objectMapper = objectMapper;
        this.messagingTemplate = messagingTemplate;
        this.nodeIdentifier = nodeIdentifier;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            String body = new String(message.getBody(), StandardCharsets.UTF_8);
            SyncEvent event = objectMapper.readValue(body, SyncEvent.class);

            // Skip message if it originated from THIS node (already dispatched locally)
            if (nodeIdentifier.getNodeId().equals(event.getNodeOrigin())) {
                return;
            }

            log.debug("Node [{}] processing Redis event [{}] from origin node [{}] for room [{}]",
                    nodeIdentifier.getNodeId(), event.getMessageType(), event.getNodeOrigin(), event.getRoomId());

            // Broadcast to local WebSocket subscribers connected to this pod
            String destination = "/topic/room/" + event.getRoomId();
            messagingTemplate.convertAndSend(destination, event);

        } catch (Exception e) {
            log.error("Error processing Redis subscriber message", e);
        }
    }
}
