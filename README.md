# quiple.dev

[quiple.dev](https://quiple.dev)의 SvelteKit 블로그입니다. Cloudflare Workers에서 실행하며, 이미지 원본은 Cloudflare R2에 저장합니다.

## 로컬 개발

Node.js 26과 pnpm을 사용합니다. [package.json](package.json)의 `packageManager` 필드에 지정한 pnpm 버전으로 [pnpm-lock.yaml](pnpm-lock.yaml)에 기록된 의존성을 설치하세요.

```sh
pnpm install
pnpm run dev
```

| 명령                    | 용도                             |
| ----------------------- | -------------------------------- |
| `pnpm run check`        | 앱과 Svelte 컴포넌트 타입 검사   |
| `pnpm run check:watch`  | 파일 변경 시 앱 타입 검사        |
| `pnpm run lint`         | Oxlint로 코드 검사               |
| `pnpm run check:import` | 가사 가져오기 스크립트 타입 검사 |
| `pnpm run check:render` | 렌더링 스크립트 타입 검사        |

`svelte-check`는 설치된 TypeScript 7.1을 자동으로 감지합니다. Svelte 컴포넌트 검사에 필요한 콘텐츠 매퍼는 [tsconfig.svelte.json](tsconfig.svelte.json)에서만 활성화합니다. Oxlint는 [tsconfig.json](tsconfig.json)을 사용합니다.

가사 데이터 형식과 가져오기 명령은 [가사 작성 안내](src/posts/lyric/README.md)에 정리되어 있습니다.

## 빌드와 배포

| 명령                                       | 용도                                            |
| ------------------------------------------ | ----------------------------------------------- |
| `pnpm run build:fast`                      | 기본 빌드                                       |
| `pnpm run build`                           | OG 이미지 사전 생성을 포함한 빌드               |
| `pnpm run preview`                         | Vite로 빌드한 Worker를 로컬에서 실행            |
| `pnpm exec cf deploy --prebuilt --dry-run` | 업로드 없이 직전 빌드의 배포 설정과 바인딩 확인 |
| `pnpm run deploy`                          | OG 이미지 사전 생성 후 배포                     |
| `pnpm run deploy:fast`                     | OG 이미지 사전 생성을 건너뛰고 배포             |

자체 배포하려면 [cloudflare.config.ts](cloudflare.config.ts)의 Worker와 R2 설정을 배포 환경에 맞게 지정하고 R2에 이미지 원본을 준비하세요. 인증 토큰과 운영 비밀값은 배포 환경에서 관리합니다. [이미지 접근용 Secret 설정](docs/image-access-secret.md)을 참고하세요.

Cloudflare Workers Builds에서는 빌드 명령을 `pnpm run build`, 배포 명령을 `pnpm exec cf deploy --prebuilt`로 설정하세요. 배포 단계에서는 SvelteKit 어댑터가 생성한 `.cloudflare/output/v1/`을 그대로 사용합니다.

## 소스 코드와 라이선스

공개 소스 코드는 [GitHub의 quiple/blog 저장소](https://github.com/quiple/blog)에서 확인할 수 있습니다.

Copyright © 2025–2026 Lee Minseo and contributors.

별도 고지가 없는 소프트웨어 소스 코드는 **GNU Affero General Public License v3.0 only (`AGPL-3.0-only`)**로 배포합니다. 스타일, 빌드·실행 스크립트, 설정, 게시물에 포함된 프로그램 실행 코드에도 같은 라이선스가 적용됩니다. 소프트웨어는 보증 없이 제공되며, 전체 조건은 [LICENSE](LICENSE)에 있습니다.

AGPL 조건에 따라 수정한 앱을 배포하거나 네트워크로 제공할 때는 배포 버전에 해당하는 대응 소스(Corresponding Source)를 제공해야 합니다. 대응 소스에는 필요한 실행 코드, 빌드·설치 스크립트, 의존성 정보와 소스, 수정 사항이 포함됩니다.

글, 가사와 번역, 이미지, 오디오, 영상 등 독립적인 콘텐츠의 권리는 별도 고지가 없는 한 각 권리자에게 유보됩니다. 제3자 패키지, 폰트, BDF 파일, 아이콘은 각 자료의 라이선스와 고지를 따릅니다. 브랜드명과 로고에는 해당 상표권이 적용됩니다.

가사 플레이어에 사용하는 `@applemusic-like-lyrics/core`와 `@applemusic-like-lyrics/ttml`도 AGPL-3.0-only입니다. 이 저장소에는 AMLL을 페이지 스크롤, 언어 표시, 재생 상태에 연결하는 수정·확장 코드가 포함되며, 변경 내역은 Git 커밋에 기록합니다.

## 의존성 고지 갱신

```sh
pnpm run licenses
```

설치된 직접·간접 의존성의 라이선스 정보와 동봉된 LICENSE, COPYING, NOTICE 문서를 수집해 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 갱신합니다. 의존성이나 배포 환경을 바꾸면 해당 환경에서 다시 생성하고 고지를 검토하세요. 플랫폼별 선택 의존성은 설치된 항목을 기준으로 포함합니다.
