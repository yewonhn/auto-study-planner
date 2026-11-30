package com.focusgrow.backend.study;

/**
 * "누군가 공부를 시작/종료했다"는 알림. 화면은 이 알림을 받으면 목록을 다시 조회하므로
 * 닉네임·각오 같은 개인 정보는 담지 않는다.
 */
public record StudyLiveEvent(Type type, String sessionId, long occurredAtMillis) {

    public enum Type { STARTED, STOPPED }

    /** WebSocket으로 내보내는 JSON. sessionId는 "s_" + 16진수라 따로 이스케이프할 문자가 없다. */
    public String toJson() {
        return "{\"type\":\"" + type + "\",\"sessionId\":\"" + sessionId + "\",\"at\":" + occurredAtMillis + "}";
    }
}
