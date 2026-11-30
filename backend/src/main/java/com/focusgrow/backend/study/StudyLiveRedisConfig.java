package com.focusgrow.backend.study;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

/** focusgrow.live.broadcast=redis 일 때만 Redis 채널을 구독한다. 연결이 끊기면 자동으로 다시 구독한다. */
@Configuration
@ConditionalOnProperty(name = "focusgrow.live.broadcast", havingValue = "redis")
public class StudyLiveRedisConfig {

    @Bean
    RedisMessageListenerContainer studyLiveListenerContainer(
            RedisConnectionFactory connectionFactory, StudyLiveWebSocketHandler handler,
            @Value("${focusgrow.live.channel:study-channel}") String channel
    ) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(new StudyLiveRedisListener(handler), new ChannelTopic(channel));
        return container;
    }
}
