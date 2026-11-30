package com.focusgrow.backend.study;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * 알림을 Redis 채널에 올린다. 이 채널을 구독 중인 모든 서버가 받아서 자기 화면들에 전달한다.
 * Redis가 응답하지 않으면 최소한 이 서버에 붙은 화면에는 직접 보낸다.
 */
@Component
@ConditionalOnProperty(name = "focusgrow.live.broadcast", havingValue = "redis")
public class RedisStudyLiveBroadcaster implements StudyLiveBroadcaster {

    private static final Logger log = LoggerFactory.getLogger(RedisStudyLiveBroadcaster.class);

    private final StringRedisTemplate redis;
    private final StudyLiveWebSocketHandler handler;
    private final String channel;

    public RedisStudyLiveBroadcaster(
            StringRedisTemplate redis, StudyLiveWebSocketHandler handler,
            @Value("${focusgrow.live.channel:study-channel}") String channel
    ) {
        this.redis = redis;
        this.handler = handler;
        this.channel = channel;
    }

    @Override
    public void publish(StudyLiveEvent event) {
        String json = event.toJson();
        try {
            redis.convertAndSend(channel, json);
        } catch (RuntimeException e) {
            log.warn("Redis로 실시간 알림을 보내지 못해 이 서버의 화면에만 전달합니다: {}", e.toString());
            handler.broadcast(json);
        }
    }
}
