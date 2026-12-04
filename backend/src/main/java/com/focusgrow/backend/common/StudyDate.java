package com.focusgrow.backend.common;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;

public final class StudyDate {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int RESET_HOUR = 4;

    private StudyDate() {}

    public static LocalDate today(Clock clock) {
        return clock.instant().atZone(SEOUL).minusHours(RESET_HOUR).toLocalDate();
    }
}
