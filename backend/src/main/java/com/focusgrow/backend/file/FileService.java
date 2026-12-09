package com.focusgrow.backend.file;

import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.schedule.ScheduleRepository;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * 자료(공부할 때 볼 PDF/이미지)와 인증 사진 업로드.
 *  - 파일은 올린 본인만 볼 수 있다(남의 파일은 404). 친구에게도 공개하지 않는다.
 *  - 형식은 파일 앞부분(매직 바이트)으로 확인한다. 이름의 확장자나 브라우저가 알려 준 형식은 믿지 않는다.
 */
@Service
public class FileService {

    public static final long MAX_FILE_BYTES = 10L * 1024 * 1024;          // 파일 하나 10MB
    public static final long MAX_TOTAL_BYTES = 200L * 1024 * 1024;        // 사용자당 총 200MB
    public static final int MAX_FILES = 50;                               // 사용자당 50개
    public static final int MAX_PROOFS_PER_SCHEDULE = 3;                  // 일정 하나당 인증 사진 3장

    private final UserFileRepository files;
    private final UserRepository users;
    private final ScheduleRepository schedules;
    private final GoalRepository goals;
    private final FileStorage storage;
    private final Clock clock;

    public FileService(UserFileRepository files, UserRepository users, ScheduleRepository schedules,
                       GoalRepository goals, FileStorage storage, Clock clock) {
        this.files = files;
        this.users = users;
        this.schedules = schedules;
        this.goals = goals;
        this.storage = storage;
        this.clock = clock;
    }

    /** 열어 볼 때 쓰는 값. content는 호출한 쪽이 닫는다. */
    public record Download(String originalName, String contentType, long size, InputStream content) {}

    @Transactional
    public UserFile upload(Long userId, String kindText, Long scheduleId, Long goalId, String originalName, byte[] data) {
        UserFile.Kind kind = parseKind(kindText);
        if (data == null || data.length == 0) {
            throw new IllegalArgumentException("파일을 선택해 주세요.");
        }
        if (data.length > MAX_FILE_BYTES) {
            throw new IllegalArgumentException("파일은 10MB까지 올릴 수 있어요.");
        }
        String contentType = detectType(data);
        if (contentType == null) {
            throw new IllegalArgumentException("이미지(JPG, PNG, GIF, WEBP)와 PDF만 올릴 수 있어요.");
        }
        boolean image = contentType.startsWith("image/");
        if (kind == UserFile.Kind.PROOF && !image) {
            throw new IllegalArgumentException("인증 사진은 이미지만 올릴 수 있어요.");
        }
        if (kind == UserFile.Kind.MATERIAL && scheduleId != null) {
            throw new IllegalArgumentException("자료에는 일정을 연결할 수 없어요.");
        }
        if (kind == UserFile.Kind.PROOF && goalId != null) {
            throw new IllegalArgumentException("인증 사진에는 목표를 연결할 수 없어요. 일정을 연결해 주세요.");
        }
        if (goalId != null) {
            goals.findByGoalIdAndUser_UserId(goalId, userId).orElseThrow(() -> new NotFoundException("목표를 찾을 수 없습니다."));
        }
        if (files.countByUser(userId) >= MAX_FILES) {
            throw new IllegalArgumentException("파일은 최대 " + MAX_FILES + "개까지 올릴 수 있어요. 안 쓰는 파일을 지워 주세요.");
        }
        if (files.totalSizeByUser(userId) + data.length > MAX_TOTAL_BYTES) {
            throw new IllegalArgumentException("저장 공간(200MB)이 부족해요. 안 쓰는 파일을 지워 주세요.");
        }
        if (scheduleId != null) {
            Long scheduleGoalId = schedules.findGoalId(scheduleId).orElseThrow(() -> new NotFoundException("일정을 찾을 수 없습니다."));
            goals.findByGoalIdAndUser_UserId(scheduleGoalId, userId).orElseThrow(() -> new NotFoundException("일정을 찾을 수 없습니다."));
            if (files.countByUserAndSchedule(userId, scheduleId) >= MAX_PROOFS_PER_SCHEDULE) {
                throw new IllegalArgumentException("인증 사진은 일정 하나에 " + MAX_PROOFS_PER_SCHEDULE + "장까지 올릴 수 있어요.");
            }
        }

        User user = users.findById(userId).orElseThrow(() -> new NotFoundException("사용자를 찾을 수 없습니다."));
        String key = userId + "/" + UUID.randomUUID() + extensionOf(contentType);
        UserFile saved = files.save(new UserFile(user, kind, cleanName(originalName), contentType,
                data.length, key, scheduleId, goalId, LocalDateTime.now(clock)));
        try {
            storage.save(key, new ByteArrayInputStream(data), data.length, contentType);
        } catch (IOException e) {
            throw new UncheckedIOException(e); // DB 기록도 함께 취소된다
        }
        return saved;
    }

    @Transactional(readOnly = true)
    public List<UserFile> list(Long userId, String kindText, Long goalId) {
        UserFile.Kind kind = parseKind(kindText);
        return goalId == null ? files.findMine(userId, kind) : files.findMineByGoal(userId, kind, goalId);
    }

    /**
     * 필기를 합쳐 만든 새 PDF로 자료를 바꿔 저장한다: 새 내용을 저장하고 기존 내용은 지운다.
     * 파일 번호, 이름, 연결된 목표는 그대로다. 자료(PDF)만 바꿀 수 있고, 새 파일도 PDF여야 한다.
     */
    @Transactional
    public UserFile replace(Long userId, Long fileId, byte[] data) {
        UserFile file = files.findOwned(fileId, userId).orElseThrow(() -> new NotFoundException("파일을 찾을 수 없습니다."));
        if (file.getKind() != UserFile.Kind.MATERIAL || !"application/pdf".equals(file.getContentType())) {
            throw new IllegalArgumentException("PDF 자료만 수정해서 저장할 수 있어요.");
        }
        if (data == null || data.length == 0) {
            throw new IllegalArgumentException("파일을 선택해 주세요.");
        }
        if (data.length > MAX_FILE_BYTES) {
            throw new IllegalArgumentException("파일은 10MB까지 올릴 수 있어요.");
        }
        if (!"application/pdf".equals(detectType(data))) {
            throw new IllegalArgumentException("PDF 파일만 저장할 수 있어요.");
        }
        long others = files.totalSizeByUser(userId) - file.getSizeBytes();
        if (others + data.length > MAX_TOTAL_BYTES) {
            throw new IllegalArgumentException("저장 공간(200MB)이 부족해요. 안 쓰는 파일을 지워 주세요.");
        }
        String oldKey = file.getStorageKey();
        String newKey = userId + "/" + UUID.randomUUID() + ".pdf";
        try {
            storage.save(newKey, new ByteArrayInputStream(data), data.length, "application/pdf");
        } catch (IOException e) {
            throw new UncheckedIOException(e); // 기존 내용은 그대로 남는다
        }
        file.replaceContent(newKey, data.length);
        storage.delete(oldKey);
        return file;
    }

    @Transactional(readOnly = true)
    public Download open(Long userId, Long fileId) {
        UserFile file = files.findOwned(fileId, userId).orElseThrow(() -> new NotFoundException("파일을 찾을 수 없습니다."));
        try {
            return new Download(file.getOriginalName(), file.getContentType(), file.getSizeBytes(),
                    storage.open(file.getStorageKey()));
        } catch (IOException | RuntimeException e) {
            throw new NotFoundException("파일을 불러오지 못했어요.");
        }
    }

    @Transactional
    public void delete(Long userId, Long fileId) {
        UserFile file = files.findOwned(fileId, userId).orElseThrow(() -> new NotFoundException("파일을 찾을 수 없습니다."));
        files.delete(file);
        storage.delete(file.getStorageKey());
    }

    private static UserFile.Kind parseKind(String text) {
        try {
            return UserFile.Kind.valueOf(text == null ? "" : text.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("파일 종류는 MATERIAL 또는 PROOF 여야 해요.");
        }
    }

    /** 파일 앞부분으로 형식을 확인한다. 허용하지 않는 형식이면 null. */
    static String detectType(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G'
                && d[4] == 0x0D && d[5] == 0x0A && d[6] == 0x1A && d[7] == 0x0A) return "image/png";
        if (d.length >= 6 && d[0] == 'G' && d[1] == 'I' && d[2] == 'F' && d[3] == '8') return "image/gif";
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') return "image/webp";
        if (d.length >= 5 && d[0] == '%' && d[1] == 'P' && d[2] == 'D' && d[3] == 'F' && d[4] == '-') return "application/pdf";
        return null;
    }

    private static String extensionOf(String contentType) {
        return switch (contentType) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/gif" -> ".gif";
            case "image/webp" -> ".webp";
            default -> ".pdf";
        };
    }

    /** 경로와 제어문자를 지우고 길이를 줄인다. 화면에 보여 주는 이름일 뿐이고 저장 경로에는 쓰지 않는다. */
    static String cleanName(String name) {
        String n = name == null ? "" : name;
        n = n.substring(Math.max(n.lastIndexOf('/'), n.lastIndexOf('\\')) + 1)
                .replaceAll("[\\p{Cntrl}]", "").trim();
        if (n.isEmpty()) n = "파일";
        return n.length() > 100 ? n.substring(0, 100) : n;
    }
}
