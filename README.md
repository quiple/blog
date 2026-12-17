# quiple.dev

[quiple.dev](https://quiple.dev)의 SvelteKit 블로그입니다. Cloudflare Workers에서 실행하며, 이미지 원본은 Cloudflare R2에 저장합니다.

## 로컬 개발

Node.js 26과 pnpm 12.29.0을 사용합니다. pnpm 버전은 [package.json](package.json)의 `packageManager` 필드에, 설치할 의존성 버전은 [pnpm-lock.yaml](pnpm-lock.yaml)에 기록합니다.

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

`pnpm run check`와 `pnpm run check:watch`는 `svelte-kit sync` 후 TypeScript 7.1 RC와 Svelte 콘텐츠 매퍼로 앱을 검사합니다. `svelte-check --tsgo`는 실험적 기능입니다. 기본 `typescript` 패키지는 TypeScript 6을 사용하는 도구와의 호환을 위해 함께 설치합니다.

가사 데이터 형식과 가져오기 명령은 [가사 작성 안내](src/posts/lyric/README.md)에 정리되어 있습니다.

## 빌드와 배포

| 명령                  | 용도                                 |
| --------------------- | ------------------------------------ |
| `pnpm run build:fast` | 기본 빌드                            |
| `pnpm run build`      | OG 이미지 사전 생성을 포함한 빌드    |
| `pnpm run preview`    | Wrangler로 빌드 결과를 로컬에서 실행 |

자체 배포하려면 [wrangler.toml](wrangler.toml)의 Worker와 R2 설정을 배포 환경에 맞게 지정하고 R2에 이미지 원본을 준비하세요. 인증 토큰과 운영 비밀값은 배포 환경에서 관리합니다. [이미지 접근용 Secret 설정](docs/image-access-secret.md)을 참고하세요.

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
