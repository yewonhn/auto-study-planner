package com.focusgrow.backend.file;

import java.io.IOException;
import java.io.InputStream;

/**
 * 업로드한 파일의 실제 내용을 보관하는 곳. 설정(focusgrow.storage.type)으로 바꾼다.
 *  - local: 이 서버의 폴더(개발/로컬용)
 *  - s3   : AWS S3 버킷(배포용). 서버가 바뀌어도 파일이 남는다.
 * DB(user_file)에는 파일 정보와 storageKey만 저장한다.
 */
public interface FileStorage {

    void save(String key, InputStream content, long size, String contentType) throws IOException;

    /** 호출한 쪽이 반드시 닫는다. */
    InputStream open(String key) throws IOException;

    void delete(String key);
}
