package com.focusgrow.backend.common;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 컨트롤러 파라미터(Long)에 붙이면 Authorization: Bearer JWT 를 검증해 로그인한 사용자 ID를 넣어 준다.
 * 토큰이 없거나 올바르지 않으면 401 을 돌려준다. 사용자 ID를 요청 값으로 받지 않으므로 다른 사람 행세를 할 수 없다.
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface AuthUserId {
}
