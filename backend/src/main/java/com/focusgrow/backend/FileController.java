package com.focusgrow.backend.file;

import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 파일 업로드 API. 모든 요청에 Authorization: Bearer JWT 가 필요하고, 본인 파일만 다룰 수 있다.
 *  POST   /api/files               multipart(file, kind=MATERIAL|PROOF, scheduleId 선택)
 *  GET    /api/files?kind=...      내 파일 목록
 *  GET    /api/files/{id}/content  파일 내용(이미지/PDF)
 *  DELETE /api/files/{id}
 */
@RestController
@RequestMapping("/api/files")
public class FileController {

    private final FileService service;

    public FileController(FileService service) {
        this.service = service;
    }

    public record FileResponse(Long fileId, String kind, String originalName, String contentType,
                               long sizeBytes, Long scheduleId, LocalDateTime createdAt) {
        static FileResponse of(UserFile f) {
            return new FileResponse(f.getFileId(), f.getKind().name(), f.getOriginalName(), f.getContentType(),
                    f.getSizeBytes(), f.getScheduleId(), f.getCreatedAt());
        }
    }

    public record FileListResponse(List<FileResponse> items) {}

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FileResponse upload(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam String kind,
            @RequestParam(required = false) Long scheduleId
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("파일을 선택해 주세요.");
        }
        return FileResponse.of(service.upload(userId, kind, scheduleId, file.getOriginalFilename(), file.getBytes()));
    }

    @GetMapping
    public FileListResponse list(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam String kind
    ) {
        return new FileListResponse(service.list(userId, kind).stream().map(FileResponse::of).toList());
    }

    @GetMapping("/{fileId}/content")
    public ResponseEntity<InputStreamResource> content(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long fileId
    ) {
        FileService.Download d = service.open(userId, fileId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(d.contentType()))
                .contentLength(d.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename(d.originalName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(new InputStreamResource(d.content()));
    }

    @DeleteMapping("/{fileId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long fileId
    ) {
        service.delete(userId, fileId);
    }
}
