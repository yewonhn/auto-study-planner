package com.focusgrow.backend.common;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 금칙어 검사기. 목록은 resources/banned-words.txt 에서 읽는다.
 * 공백·숫자·특수문자를 끼워 넣어 피해 가는 경우(예: "시 1 발")를 막기 위해
 * 한글/영문 글자만 남기고 소문자로 바꾼 뒤 "포함 여부"를 본다.
 * 닉네임뿐 아니라 게시판 글/댓글 검사에도 그대로 쓸 수 있다.
 */
@Component
public class BannedWordFilter {

    private final List<String> bannedWords;

    public BannedWordFilter() {
        this.bannedWords = load();
    }

    public boolean containsBanned(String text) {
        if (text == null) {
            return false;
        }
        String normalized = normalize(text);
        if (normalized.isEmpty()) {
            return false;
        }
        for (String word : bannedWords) {
            if (normalized.contains(word)) {
                return true;
            }
        }
        return false;
    }

    static String normalize(String text) {
        StringBuilder sb = new StringBuilder();
        text.toLowerCase(Locale.ROOT).codePoints().forEach(cp -> {
            if ((cp >= '가' && cp <= '힣') || (cp >= 'a' && cp <= 'z')) {
                sb.appendCodePoint(cp);
            }
        });
        return sb.toString();
    }

    private static List<String> load() {
        List<String> words = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource("banned-words.txt").getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String word = line.strip();
                if (word.isEmpty() || word.startsWith("#")) {
                    continue;
                }
                String normalized = normalize(word);
                if (!normalized.isEmpty()) {
                    words.add(normalized);
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException("banned-words.txt 를 읽을 수 없습니다.", e);
        }
        return List.copyOf(words);
    }
}
