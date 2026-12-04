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
 * 금칙어 검사기. 목록은 resources 의 banned-words.txt(강한 욕설)와 banned-nickname-only.txt(닉네임 전용)이다.
 *
 * - 닉네임(containsBanned): 공백·숫자·특수문자를 끼워 넣어도 걸리도록 한글/영문 글자만 남기고 "포함 여부"를 본다.
 *   두 목록을 모두 쓴다.
 * - 글/댓글/쪽지(containsBannedText): 평범한 문장이 막히지 않도록 강한 욕설 목록만 쓰고, 공백은 남겨 둔다.
 *   숫자·특수문자를 끼운 경우("시1발")는 걸러진다.
 */
@Component
public class BannedWordFilter {

    private final List<String> strongWords;
    private final List<String> nicknameOnlyWords;

    public BannedWordFilter() {
        this.strongWords = load("banned-words.txt");
        this.nicknameOnlyWords = load("banned-nickname-only.txt");
    }

    /** 닉네임용: 강한 욕설 + 닉네임 전용 단어 모두 검사한다. */
    public boolean containsBanned(String text) {
        if (text == null) {
            return false;
        }
        String normalized = normalize(text, false, false);
        if (normalized.isEmpty()) {
            return false;
        }
        return containsAny(normalized, strongWords) || containsAny(normalized, nicknameOnlyWords);
    }

    /** 글·댓글·쪽지용: 강한 욕설만 검사한다. */
    public boolean containsBannedText(String text) {
        if (text == null) {
            return false;
        }
        String normalized = normalize(text, true, true);
        return !normalized.isEmpty() && containsAny(normalized, strongWords);
    }

    private static boolean containsAny(String normalized, List<String> words) {
        for (String word : words) {
            if (normalized.contains(word)) {
                return true;
            }
        }
        return false;
    }

    static String normalize(String text, boolean keepJamo, boolean keepSpace) {
        StringBuilder sb = new StringBuilder();
        text.toLowerCase(Locale.ROOT).codePoints().forEach(cp -> {
            boolean syllable = cp >= '가' && cp <= '힣';
            boolean latin = cp >= 'a' && cp <= 'z';
            boolean jamo = cp >= 'ㄱ' && cp <= 'ㅎ';
            if (syllable || latin || (keepJamo && jamo)) {
                sb.appendCodePoint(cp);
            } else if (keepSpace && Character.isWhitespace(cp)) {
                sb.append(' ');
            }
        });
        return sb.toString();
    }

    private static List<String> load(String resource) {
        List<String> words = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource(resource).getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String word = line.strip();
                if (word.isEmpty() || word.startsWith("#")) {
                    continue;
                }
                // 단어 안의 공백은 검사 대상 문자열과 맞추기 위해 제거한다.
                String normalized = normalize(word, true, false);
                if (!normalized.isEmpty()) {
                    words.add(normalized);
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(resource + " 를 읽을 수 없습니다.", e);
        }
        return List.copyOf(words);
    }
}
