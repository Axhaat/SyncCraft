package com.synccraft.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.synccraft.model.SyncEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.stereotype.Service;

@Service
public class RedisPublisher {

    private static final Logger log = LoggerFactory.getLogger(RedisPublisher.class);

    private final RedisTemplate<String, Object> redisTemplate;
    private final ChannelTopic channelTopic;
    private final ObjectMapper objectMapper;

    public RedisPublisher(RedisTemplate<String, Object> redisTemplate,
                          ChannelTopic channelTopic,
                          ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.channelTopic = channelTopic;
        this.objectMapper = objectMapper;
    }

    public void publish(SyncEvent event) {
        try {
            String jsonMessage = objectMapper.writeValueAsString(event);
            redisTemplate.convertAndSend(channelTopic.getTopic(), jsonMessage);
            log.debug("Published event [{}] to Redis topic [{}]", event.getMessageType(), channelTopic.getTopic());
        } catch (Exception e) {
            log.error("Failed to publish SyncEvent to Redis topic", e);
        }
    }
}
