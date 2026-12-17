# 이미지 접근과 배포

공개 이미지 API는 게시된 글의 본문과 메타데이터에 연결된 이미지를 글에서 쓰는 크기로 변환합니다. 픽셀 이미지로 지정된 글의 대표 이미지는 원본으로 제공됩니다.

20 MB 이하의 원본은 R2에서 읽어 Images 바인딩으로 변환합니다. 더 큰 원본은 Worker가 해당 파일의 임시 서명 URL을 만들어 Cloudflare URL 변환에 전달합니다. 기존 URL 방식의 100 MB 한도와 이미지 형식·픽셀 수 제한이 적용됩니다. R2에 저장된 원본은 다시 인코딩할 필요가 없습니다. [Cloudflare Images 형식과 한도](https://developers.cloudflare.com/images/get-started/limits/)

`INTERNAL_IMAGE_SECRET`은 대용량 원본의 임시 서명, 이미지 크기 수집, 아직 배포되지 않은 글의 OG 이미지 사전 생성에 쓰입니다. 이미지 크기 수집과 비공개 OG 요청은 `x-internal-secret` 헤더로 인증합니다. 대용량 원본의 서명 URL은 변환 서비스에만 전달되며, 원본에는 `private, no-store`가 지정됩니다.

## 운영 환경

1. Cloudflare 대시보드의 **R2 → blog → Settings**에서 **Public Development URL**을 끄고, 이 블로그의 내부 원본을 직접 노출하는 **Custom Domains**가 있다면 비활성화합니다. 다른 서비스가 사용하는 도메인은 해당 서비스를 확인한 뒤 변경합니다.
2. [wrangler.toml](../wrangler.toml)의 `IMAGES` 바인딩과 R2 버킷을 확인하고, Cloudflare 대시보드에서 해당 도메인의 이미지 변환 기능이 켜져 있는지 확인합니다. 다른 도메인에서 자체 배포할 때는 `IMAGE_TRANSFORM_ORIGIN`에 Worker의 HTTPS 사용자 지정 도메인을 지정합니다. 기본값은 `https://quiple.dev`입니다.
3. Worker의 **Settings → Variables and Secrets**에서 기존의 유효한 `INTERNAL_IMAGE_SECRET`을 확인합니다. 새로 설정해야 하는 경우 `pnpm exec wrangler secret put INTERNAL_IMAGE_SECRET`을 실행해 프롬프트에 입력합니다. `pnpm run sync-images`를 쓰는 로컬 환경에도 같은 값을 설정합니다.
4. `pnpm run deploy`로 배포합니다. Cloudflare **Caching → Cache Rules**에 `/img/` 또는 `/api/img/*/source`를 강제로 캐시하는 규칙이 있다면 두 원본 경로를 캐시에서 제외합니다. 이전에 원본을 캐시했다면 **Purge Cache**에서 해당 URL을 제거합니다. 기존 WAF 규칙으로 `/img/`를 제한할 수 있으며 대용량 변환 서비스가 호출하는 `/api/img/*/source`에는 별도 인증이 적용됩니다.
5. 처음 여는 글의 썸네일·히어로·본문 이미지, 픽셀 폰트 글의 대표 이미지, OG 이미지, giscus 댓글을 확인합니다. 대용량 원본이 있다면 해당 글에서 아직 캐시되지 않은 이미지 크기도 확인합니다. giscus가 쓰는 `/giscus/*`와 `/fonts/*`의 CORS 헤더는 Worker 정적 파일 설정에 포함되어 있습니다.

R2에 읽기 전용 S3 자격 증명으로 연결한 AWS CLI가 있다면 다음 명령으로 URL 변환 경로를 사용할 객체를 확인할 수 있습니다. `<계정 ID>`는 Cloudflare 대시보드에 표시되는 값입니다.

```sh
aws s3api list-objects-v2 \
  --endpoint-url 'https://<계정 ID>.r2.cloudflarestorage.com' \
  --bucket blog --prefix img/ \
  --query 'Contents[?Size > `20000000`].[Key, Size]' --output text
```

## 로컬 개발

`.env.example`을 참고해 `.env.local`에 `INTERNAL_IMAGE_SECRET`을 설정합니다. `pnpm run sync-images`는 이 파일이나 셸 환경의 값을 읽습니다. Wrangler에서 원본 접근을 확인할 때는 `.dev.vars`에 넣을 수 있습니다. 비밀값은 명령 인수나 `wrangler.toml`의 일반 변수로 전달하지 않습니다.

새 글의 이미지 파일은 OG 사전 생성 전에 R2에 올립니다. 배포 전의 이미지를 읽을 때는 로컬의 `INTERNAL_IMAGE_SECRET`을 사용합니다. 사전 생성은 현재 운영 Worker에서 변환한 이미지를 사용합니다. 운영 버전이 아직 20 MB 초과 원본을 처리하지 못해 사전 생성에 실패하면 `pnpm run deploy:fast`로 이번 변경을 먼저 배포합니다. 그 상태에서는 요청 시 OG 이미지가 생성되며, 다음부터는 `pnpm run deploy`로 사전 생성할 수 있습니다.

교체된 값은 Git 이력에 남아 있을 수 있습니다. 이력을 다시 쓰더라도 배포된 값의 유효성이나 이미 공유된 복제본에는 영향을 주지 않으므로, 운영에는 폐기한 값을 사용하지 않습니다.
