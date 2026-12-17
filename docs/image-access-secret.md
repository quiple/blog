# 이미지 접근과 배포

공개 이미지 API는 게시된 글의 본문과 메타데이터에 연결된 이미지만 변환합니다. Worker는 R2에서 읽은 파일을 Images 바인딩으로 변환하고, 글에서 쓰는 크기만 받습니다. 픽셀 이미지로 지정된 글의 대표 이미지는 원본으로 제공됩니다.

`INTERNAL_IMAGE_SECRET`은 이미지 크기 수집과 아직 배포되지 않은 글의 OG 이미지 사전 생성에 쓰입니다. Worker가 `x-internal-secret` 헤더를 확인합니다. 일반 글 이미지 변환은 이 값 없이 동작합니다.

## 운영 환경

1. Cloudflare 대시보드의 **R2 → blog → Settings**에서 **Public Development URL**을 끄고, 이 블로그의 내부 원본을 직접 노출하는 **Custom Domains**가 있다면 비활성화합니다. 다른 서비스가 사용하는 도메인은 해당 서비스를 확인한 뒤 변경합니다.
2. [wrangler.toml](../wrangler.toml)의 `IMAGES` 바인딩과 R2 버킷을 확인합니다. Cloudflare Images에서 변환 사용량을 확인할 수 있습니다. Images 바인딩의 입력 한도는 파일당 20 MB입니다. 기존 R2 이미지가 한도를 넘는 경우에는 배포 전에 해당 객체를 원래 해상도를 유지하는 20 MB 이하 포맷으로 다시 인코딩합니다. [Cloudflare Images 형식과 한도](https://developers.cloudflare.com/images/get-started/limits/)
3. Worker의 **Settings → Variables and Secrets**에서 기존의 유효한 `INTERNAL_IMAGE_SECRET`을 확인합니다. 새로 설정해야 하는 경우 `pnpm exec wrangler secret put INTERNAL_IMAGE_SECRET`을 실행해 프롬프트에 입력합니다. `pnpm run sync-images`를 쓰는 로컬 환경에도 같은 값을 설정합니다.
4. `pnpm run deploy`로 배포합니다. Cloudflare **Caching → Cache Rules**에 `/img/`를 강제로 캐시하는 규칙이 있다면 그 경로를 캐시에서 제외합니다. 이전에 원본을 캐시했다면 **Purge Cache**에서 해당 URL을 제거합니다. 기존 WAF 규칙은 유지할 수 있습니다. WAF에서 `/img/`를 전부 막고 있다면 크기 수집용으로 올바른 인증 헤더가 있는 요청만 통과할 수 있게 합니다.
5. 처음 여는 글의 썸네일·히어로·본문 이미지, 픽셀 폰트 글의 대표 이미지, OG 이미지, giscus 댓글을 확인합니다. giscus가 쓰는 `/giscus/*`와 `/fonts/*`의 CORS 헤더는 Worker 정적 파일 설정에 포함되어 있습니다.

R2에 읽기 전용 S3 자격 증명으로 연결한 AWS CLI가 있다면 다음 명령으로 큰 객체의 키와 바이트 단위 용량을 확인할 수 있습니다. `<계정 ID>`는 Cloudflare 대시보드에 표시되는 값입니다.

```sh
aws s3api list-objects-v2 \
  --endpoint-url 'https://<계정 ID>.r2.cloudflarestorage.com' \
  --bucket blog --prefix img/ \
  --query 'Contents[?Size > `20000000`].[Key, Size]' --output text
```

## 로컬 개발

`.env.example`을 참고해 `.env.local`에 `INTERNAL_IMAGE_SECRET`을 설정합니다. `pnpm run sync-images`는 이 파일이나 셸 환경의 값을 읽습니다. Wrangler에서 원본 접근을 확인할 때는 `.dev.vars`에 넣을 수 있습니다. 비밀값은 명령 인수나 `wrangler.toml`의 일반 변수로 전달하지 않습니다.

새 글의 이미지 파일은 OG 사전 생성 전에 R2에 올립니다. 배포 전의 이미지를 읽을 때는 로컬의 `INTERNAL_IMAGE_SECRET`을 사용합니다. 빌드에서 배경 이미지를 다시 요청해도 받을 수 없으면 해당 OG 카드만 사전 생성에서 건너뛰고, 배포된 Worker가 요청 시 생성합니다.

교체된 값은 Git 이력에 남아 있을 수 있습니다. 이력을 다시 쓰더라도 배포된 값의 유효성이나 이미 공유된 복제본에는 영향을 주지 않으므로, 운영에는 폐기한 값을 사용하지 않습니다.
