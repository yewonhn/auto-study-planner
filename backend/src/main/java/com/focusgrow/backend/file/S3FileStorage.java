package com.focusgrow.backend.file;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.io.InputStream;

/**
 * 배포용: AWS S3 버킷에 저장한다. focusgrow.storage.type=s3 일 때만 만들어진다.
 * 자격 증명은 코드에 쓰지 않는다. EC2에 붙인 IAM 역할(또는 AWS 기본 자격 증명 체인)을 쓴다.
 * 버킷은 비공개로 두고, 파일은 항상 이 서버가 로그인 확인 후 대신 읽어서 내려 준다.
 */
@Component
@ConditionalOnProperty(name = "focusgrow.storage.type", havingValue = "s3")
public class S3FileStorage implements FileStorage {

    private final S3Client s3;
    private final String bucket;

    public S3FileStorage(
            @Value("${focusgrow.storage.s3.bucket}") String bucket,
            @Value("${focusgrow.storage.s3.region:ap-northeast-2}") String region
    ) {
        this.bucket = bucket;
        this.s3 = S3Client.builder().region(Region.of(region)).build();
    }

    @Override
    public void save(String key, InputStream content, long size, String contentType) throws IOException {
        s3.putObject(
                PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType).build(),
                RequestBody.fromInputStream(content, size));
    }

    @Override
    public InputStream open(String key) throws IOException {
        return s3.getObject(GetObjectRequest.builder().bucket(bucket).key(key).build());
    }

    @Override
    public void delete(String key) {
        try {
            s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (RuntimeException ignored) {
            // S3에서 지우지 못해도 DB 기록은 지운다(사용자 화면에서는 사라진다).
        }
    }
}
