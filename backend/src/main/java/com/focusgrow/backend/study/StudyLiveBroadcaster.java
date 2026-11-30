package com.focusgrow.backend.study;

/**
 * 공부 시작/종료 알림을 접속 중인 모든 화면에 퍼뜨린다.
 * 구현 둘: 이 서버에만 보내는 Local(기본), Redis를 거쳐 모든 서버에 보내는 Redis.
 * focusgrow.live.broadcast = local | redis 로 고른다.
 */
public interface StudyLiveBroadcaster {

    void publish(StudyLiveEvent event);
}
