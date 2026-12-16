# assets — 출처 (2026-12-12 내려받음)

모두 무료 공개 자료. 출처 표기 의무 없음(CC0), three.js 는 MIT.

## vendor/three-0.187.0
- three.js 0.187.0, npm 공식 패키지 `three` (registry.npmjs.org/three/-/three-0.187.0.tgz)
- `three.module.js` + `three.core.js` + `jsm/` (예제 모듈: HDRLoader, GLTFLoader, Sky, Water 등), LICENSE (MIT)
- 기존 화면(index.html)은 아직 r128 `three.min.js` 를 씀. 새 정원부터 이 버전으로.

## vendor/ez-tree-1.1.0
- ez-tree 1.1.0 (MIT), npm 공식 패키지 `@dgreenheck/ez-tree` (2026-12-12 받음). 절차적 나무 생성기, 줄기·잎 재질 내장. `forest.js` 가 씀.

## hdri (Poly Haven, CC0, 2K .hdr)
| 파일 | 원본 | 용도 |
|---|---|---|
| kloofendal_48d_partly_cloudy_puresky-2k.hdr | polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | 맑은 한낮, 구름 조금 |
| kloofendal_overcast_puresky-2k.hdr | polyhaven.com/a/kloofendal_overcast_puresky | 흐린 날, 부드러운 빛 |

땅이 없는 "하늘만" HDRI라 우리 지형과 겹치지 않음.

## textures (2K jpg: 색 / 노멀(OpenGL) / 거칠기)
| 폴더 | 원본 | 정원에서 쓸 곳 |
|---|---|---|
| Grass004 | ambientcg.com/a/Grass004 | 잔디밭 |
| Moss002 | ambientcg.com/a/Moss002 | 이끼정원, 그늘진 바닥 |
| forest_leaves_02 | polyhaven.com/a/forest_leaves_02 | 숲 바닥(낙엽·잔가지) |
| gravelly_sand | polyhaven.com/a/gravelly_sand | 흙길·마사토 길 |
| granite_tile | polyhaven.com/a/granite_tile | 화강석 판석 광장(현대정원) |

## 아직 없는 것
- 1:5000 수치지형도(5 m 등고선): 국토정보플랫폼(map.ngii.go.kr)이 자동 접속을 막아(400 Request Blocked) 직접 받아야 함. 받으면 `tools/data/` 에.
