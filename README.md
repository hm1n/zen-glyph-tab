# Zen Glyph Tab

Zen Browser의 새 탭을 대체하는 정적 웹페이지예요. 조명을 받는 ASCII 글리프로 그려진 생물들이 화면 전체를 자유롭게 움직이고, 가운데에는 시계, 인사말, 검색창만 둬요.

빌드 도구, 의존성, 서버 코드가 없어요. 파일을 그대로 열거나 아무 정적 호스팅에 올리면 돼요. WebGL2가 필요하고, 없으면 정지된 배경으로 바뀌어요. 검색과 UI는 그대로 동작해요.

## 실행

```sh
python3 -m http.server 5173
# http://localhost:5173 열기
```

`index.html`을 `file://`로 바로 열어도 동작해요. ES 모듈 대신 일반 스크립트를 써서 Firefox 계열의 file:// 제한에 걸리지 않아요.

## Zen Browser 새 탭으로 지정하기

배포된 주소: https://hm1n.github.io/zen-glyph-tab/

Zen은 Firefox 기반이라 새 탭 주소를 바꾸려면 확장 프로그램이 필요해요.

### 1. 확장 설치

1. Zen에서 [New Tab Override](https://addons.mozilla.org/firefox/addon/new-tab-override/) 페이지를 열어요.
2. `Add to Firefox` 버튼을 눌러 설치해요. Zen은 Firefox 확장을 그대로 쓸 수 있어요.

### 2. 새 탭 주소 지정

1. 주소창에 `about:addons`를 입력하고 New Tab Override의 옵션으로 들어가요.
2. `Custom URL`을 고르고 `https://hm1n.github.io/zen-glyph-tab/`을 넣어요.
3. "Set focus to the web page instead of the address bar"를 켜면 새 탭을 열자마자 검색창에 입력할 수 있어요.

### 3. Cmd + T를 크롬처럼 바꾸기

Zen은 `Cmd + T`를 누르면 새 탭 대신 화면 가운데에 주소창이 떠요. 실제 새 탭이 열리게 하려면 설정을 하나 바꿔요.

1. 주소창에 `about:config`를 입력하고 경고 화면에서 계속 진행해요.
2. `zen.urlbar.replace-newtab`을 검색해요.
3. 오른쪽 토글 버튼을 눌러 값을 `false`로 바꿔요.

재시작하지 않아도 바로 적용돼요. 항목이 보이지 않으면 `zen.urlbar`로 검색해서 비슷한 이름을 찾아요. Zen 버전에 따라 이름이 조금 다를 수 있어요.

### 직접 호스팅하기

다른 주소를 쓰고 싶다면 이 레포를 fork해서 GitHub Pages를 켜거나, Vercel이나 Netlify 같은 정적 호스팅에 올려요. 빌드 과정 없이 폴더를 그대로 올리면 돼요.

## 사용법

- 빈 곳 클릭: 잉어는 모여들고, 나비는 흩어지고, 해파리는 밀려나고, 반딧불은 파동처럼 번쩍여요.
- 마우스: 가까이 가면 피하거나 다가와요. 꽃잎과 눈은 커서가 지나간 바람에 날려요.
- 아무 키나 입력: 검색창으로 바로 들어가요. `/`도 같아요.
- `[` `]`: 테마 전환
- 오른쪽 아래 버튼: 이름, 검색 엔진, 새 탭을 열 때 테마, 스타일(ASCII 또는 픽셀)

## 렌더링 구조

`ascii-christmas`의 ASCII 렌더링 엔진에서 검증된 부분을 가져와 2D 새 탭에 맞게 다시 짰어요.

```
한 프레임
  clear → 개체 그리기(painter) → 배경 필드 → glow → finalize → GPU 업로드 → glyph / bloom / composite
```

| 단계 | 하는 일 | 출처 |
| --- | --- | --- |
| `core/grid.js` | 셀마다 선형 밝기, 재질, 깊이, 글리프 힌트를 저장해요. 재질별 글리프 사다리, Bayer 디더링, ACES 톤매핑, 채도 보정으로 글리프를 골라요. 발광 셀의 빛은 헤일로 글리프와 주변 표면의 번짐으로 퍼져요. | 엔진의 `CellGrid` |
| `core/gl.js` | 글리프 아틀라스, 1/4 해상도 블룸, 비네팅 합성을 처리해요. 픽셀 스타일에서는 글리프 대신 밝기에 따라 크기가 바뀌는 둥근 블록을 그려요. | 엔진의 `GLView` |
| `core/painter.js` | 높이를 가진 2.5D 도형(둥근 튜브, 돔 타원, 방향 글리프 선)을 셀에 직접 그려요. 법선으로 확산광, 반사광, 림 라이트, 깊이 안개를 계산해요. | 새로 작성 |
| `fields/` | 빈 셀을 채우는 테마별 배경이에요. 연못 바닥 물결, 심해 빛줄기, 보케, 풀숲 실루엣이 있어요. 2~3프레임마다 계산해서 캐시해요. | 엔진의 지면, 숲 실루엣 기법 |

엔진에서 가져오지 않은 것은 3D 카메라와 투영, 그림자 맵, 사진 기반 장면 복원, 크리스마스 장면 전용 로직이에요.

## 폴더

```
config.js            기본 설정 (셀 크기, fps, 검색 엔진, 스타일)
src/core/            테마와 무관한 엔진 (grid, painter, gl, renderer, world, steer, loop, air)
src/behaviors/       움직임 (swim, pulse, flutter, glow, fall, drift, waft, float)
src/sprites/         그리는 방법 (koi, jelly, butterfly, firefly, crystal, feather, speck, mote, image)
src/fields/          배경 (caustics, rays, bokeh, grass)
src/themes/          위 요소를 조합하고 조명을 정하는 테마 선언
src/app/             검색, 시계, 테마 선택, 설정 UI
```

## 깃털 테마

어둠 속에서 빛을 머금은 깃털이 공기에 실려 천천히 내려와요. 깃털은 고정된 그림이 아니라 매 프레임 다시 만들어지는 유연한 몸체예요.

- `src/core/air.js`: 공기 흐름 필드예요. 마우스는 깃털을 직접 밀지 않고, 지나간 자리에 바람 덩어리를 남겨요. 이 바람은 퍼지면서 느려지고 양옆으로 소용돌이가 말려요. 클릭하면 바깥으로 터지는 바람이 생겨요. 바람이 지나간 곳일수록 잔잔한 난류도 강해져요. 테마와 무관한 범용 모듈이라 다른 테마에서도 `NT.Air.of(world).sample(...)`로 쓸 수 있어요.
- `src/behaviors/waft.js`: 깃털 몸체예요. 깃대를 따라 공기를 측정해서 몸체는 관성을 가지고 바람을 따라가요. 위치마다 바람이 다르면 깃털이 돌거나, 길이 방향으로 뒤틀리거나, 깃대가 휘어요. 깃대는 스프링 사슬이라 끝으로 갈수록 유연하고, 외력이 사라진 뒤에도 잔떨림이 남았다가 가라앉아요.
- `src/sprites/feather.js`: 깃대와 깃가지를 그려요. 깃가지는 한 가닥씩 따로 움직이는 스프링이에요. 지나가는 바람에 쓸리고, 저마다 다른 주기로 떨리고, 이웃 가닥을 당겨 움직임이 깃털을 따라 번져요. 휘는 정도는 끝부분으로 갈수록 커져요.
- 깃털 모양은 `plume`, `quill`, `down` 세 가지이고 테마의 `variants`에서 `type`으로 골라요.
- `src/sprites/speck.js`, `src/behaviors/float.js`: 공기 중의 미세 입자예요. 작은 글자 하나로 된 먼지와 초점이 흐려진 빛망울 두 종류가 있어요. 거리에 따라 크기, 밝기, 선명도가 달라요. 깃털과 같은 공기 흐름에 실려 떠다니고, 천천히 움직이는 밀도 분포를 따라 어떤 곳에는 모이고 어떤 곳은 비어 있어요.

## 새 테마 추가하기

이미지만 있으면 코드를 작성하지 않아도 돼요. `image` 스프라이트가 PNG, WebP, SVG를 셀 단위로 샘플링해요. 알파 경계에서 법선을 만들어 조명을 받게 하고, 가는 선은 방향 글리프로 그려요.

```js
NT.themes.register({
  id: 'leaves',
  label: { en: 'Leaves', ko: '낙엽' },
  accent: '#e0a050',
  palette: { bg: '#0a0806' },
  light: { dir: [-0.4, -0.6, 0.7], key: '#fff1de', keyI: 1.1, amb: '#2a1e14', rim: '#ffc890' },
  field: { type: 'bokeh', colors: ['#4a2a10', '#3a2410'] },
  species: [
    {
      sprite: 'image',          // 어떤 이미지든 조명된 글리프로 그려져요
      behavior: 'fall',         // swim, pulse, flutter, glow, fall, drift, waft 중 선택
      density: 24,              // 화면 100만 px²당 개수
      min: 10, max: 60,
      size: [40, 60],           // CSS px
      depth: [0, 1],            // 0은 가깝고 크고 밝게, 1은 멀고 작고 흐리게
      params: { fall: [14, 26], wind: 30 },
      variants: [
        { w: 2, src: 'assets/leaf-a.png' },
        { w: 1, src: 'assets/leaf-b.png' },
      ],
    },
  ],
});
```

직접 그리는 스프라이트는 `NT.sprites.이름 = { init(e), draw(P, e, world) }` 형태로 등록해요. `draw`에서는 `P.tube`, `P.ellipse`, `P.line`, `P.point`, `P.glow`, `P.shadow`로 형태만 정하면 돼요. 조명과 글리프 선택은 엔진이 처리해요. 재질은 `P.mat('이름', { ramp, spec, gloss, rim, ... })`로 스프라이트가 직접 정의해요.

## 성능

- 화면을 글자 셀(1280×800 기준 약 2.4만 개) 단위로 계산해요. 프레임당 CPU 시간은 테마에 따라 1.4~3.3ms예요.
- 도형은 화면에서 차지하는 셀만 계산하고, 배경 필드는 몇 프레임마다 한 번만 계산해요.
- 탭이 숨겨지면 멈추고, 창이 포커스를 잃으면 30fps로 낮춰요. 기기 픽셀 비율은 2로 제한해요.
- 파티클은 고정 크기 풀을 재사용하고, 셀 버퍼는 리사이즈할 때만 다시 만들어요.
- 느린 기기에서는 개체 수를 자동으로 줄이고, `prefers-reduced-motion`이면 느리고 적게 움직여요.
