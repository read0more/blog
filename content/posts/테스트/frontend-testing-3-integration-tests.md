---
title: "프론트엔드 테스트 3편: 통합 테스트에서 요소는 무엇으로 찾고, 서버 응답은 어디서 고정할까"
date: "2026-12-10T09:00:00.000Z"
description: "회원가입 폼을 렌더링해 비밀번호 안내 문구와 서버 에러 문구를 확인하고, 이 블로그의 테마 버튼을 div로 바꿔도 testid로 찾은 테스트 다섯 개가 통과한 이유를 살펴보기"
tags: ["테스트"]
---

> **시리즈 목차**
>
> 1. [무엇을 확인하고, 어떤 환경에서 확인할까](../frontend-testing-1-what-and-where/)
> 2. [유닛 테스트로 무엇을 지키고, 그 테스트는 어떻게 검사할까](../frontend-testing-2-unit-tests/)
> 3. 통합 테스트에서 요소는 무엇으로 찾고, 서버 응답은 어디서 고정할까 (이 글)
> 4. [무엇을 E2E로 올리고, 통과한 E2E는 얼마나 믿을 수 있을까](../frontend-testing-4-e2e-tests/)
> 5. 시각적 회귀 테스트 (준비 중)
> 6. 웹뷰 실기기 테스트 (준비 중)
> 7. 테스트가 없는 코드에서 시작하기 (준비 중)

## 함수가 맞아도 화면은 틀릴 수 있다

[2편](../frontend-testing-2-unit-tests/)에서 `validatePassword`의 경계를 7자, 8자, 9자로 지켰습니다. 그 테스트가 통과해도 폼이 이 함수를 부르는지, 결과에 따라 안내 문구를 그리는지는 알 수 없습니다. 회원가입 폼의 제출 처리에서 이 글에 필요한 부분만 적으면 이렇습니다.

```tsx
async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  if (!validatePassword(String(data.get("password")))) {
    setMessage("비밀번호는 8자 이상이고 숫자를 포함해야 합니다.");
    return;
  }
  const response = await fetch("/api/signup", {
    method: "POST",
    body: JSON.stringify(Object.fromEntries(data)),
  });
  if (response.status === 409) {
    setMessage("이미 가입된 이메일입니다.");
    return;
  }
  // ...
  onSuccess();
}
```

`validatePassword`를 부르는 줄을 빼먹어도, 문구를 화면에 그리는 줄을 지워도 2편의 유닛 테스트는 그대로 통과합니다.

이 글에서 **통합 테스트**라고 부르는 것은 컴포넌트를 jsdom에 렌더링하고, 사용자처럼 입력하고 누른 뒤, 화면에 나온 결과를 확인하는 테스트입니다. 함수와 상태와 마크업은 실제 코드가 함께 돌고, 서버만 정해 둔 응답으로 바꿉니다. 1편의 두 번째 테스트가 이 테스트였습니다. 도구는 React Testing Library(RTL)와 user-event를 씁니다.

```tsx
test("숫자가 없는 비밀번호로 가입하면 안내 문구가 보인다", async () => {
  const user = userEvent.setup();
  render(<SignupForm onSuccess={() => {}} />);

  await user.type(screen.getByLabelText("이메일"), "me@example.com");
  await user.type(screen.getByLabelText("비밀번호"), "abcdefgh");
  await user.click(screen.getByRole("button", { name: "가입하기" }));

  expect(
    screen.getByText("비밀번호는 8자 이상이고 숫자를 포함해야 합니다."),
  ).toBeInTheDocument();
});
```

경계값은 다시 넣지 않았습니다. 7자와 8자의 차이는 유닛 테스트가 지키고 있으니, 여기서는 규칙을 어긴 입력 하나로 "어기면 문구가 보인다"는 연결만 확인합니다.

유닛 테스트보다는 느리지만, 브라우저를 띄우지 않으므로 E2E보다는 빠릅니다. 이 블로그의 CI에서 유닛과 통합 테스트 84개는 6초에 끝나고, 브라우저를 띄우는 E2E 7개는 브라우저 설치를 빼고도 21초가 걸립니다.

## 요소는 무엇으로 찾을까

위 테스트는 요소를 세 가지 방법으로 찾았습니다. 인풋은 레이블로, 버튼은 역할과 이름으로, 안내 문구는 글자로 찾았습니다. Testing Library 문서는 [쿼리를 고르는 순서](https://testing-library.com/docs/queries/about#priority)를 정해 두고 있습니다.

| 순서 | 쿼리                        | 찾는 기준                  |
| ---- | --------------------------- | -------------------------- |
| 1    | `getByRole`                 | 역할과 접근 가능한 이름    |
| 2    | `getByLabelText`            | 연결된 레이블              |
| 3    | `getByPlaceholderText`      | placeholder                |
| 4    | `getByText`                 | 화면에 보이는 글자         |
| 5    | `getByDisplayValue`         | 인풋에 들어 있는 값        |
| 6    | `getByAltText`, `getByTitle` | `alt`, `title` 속성        |
| 7    | `getByTestId`               | `data-testid` 속성         |

위에 있을수록 사용자가 요소를 알아보는 방식과 같습니다. **역할**은 그 요소가 버튼인지 링크인지 입력칸인지를 말하고, **접근 가능한 이름**은 스크린 리더가 그 요소를 읽어 주는 이름입니다. 버튼 안의 글자, 인풋에 연결된 레이블, `aria-label`이 이름이 됩니다. `getByRole("button", { name: "가입하기" })`는 "가입하기"라고 읽히는 버튼을 찾으므로, 글자가 그대로여도 버튼이 아니게 되면 찾지 못합니다.

비밀번호 인풋을 역할이 아니라 레이블로 찾은 데에는 이유가 있습니다. `getByRole("textbox", { name: "비밀번호" })`로 찾아 보면 실패합니다. `type="password"`인 인풋에는 textbox 역할이 없어서, 실패 메시지가 보여 주는 역할 목록에도 이메일 textbox와 가입하기 button만 나옵니다. `getByLabelText`는 인풋 종류와 상관없이 찾고, 문서도 폼 필드에는 이 쿼리를 권합니다.

### testid로 찾으면 놓치는 것

`getByTestId`가 마지막인 이유를 문서는 사용자가 `data-testid`를 보지도 듣지도 못하기 때문이라고 설명하고, 역할이나 글자로 찾을 수 없을 때만 쓰라고 합니다. 2편의 말로 하면 `data-testid`는 [테스트 사용자](../frontend-testing-2-unit-tests/#테스트-사용자-테스트-때문에-코드를-바꿔도-될까)만 쓰는 표식입니다. 그래서 testid는 가능한 한 쓰지 않는 편이 좋습니다.

이 블로그의 테마 전환 버튼 테스트에서 그 차이를 확인했습니다. AI에게 맡겨 쓴 테스트인데, 여섯 개 가운데 다섯은 버튼을 testid로 찾고 하나는 역할로 찾고 있었습니다.

```tsx
// 다섯 개가 쓰던 방식
const toggle = screen.getByTestId("theme-toggle");
expect(toggle).toHaveAccessibleName("다크 모드로 전환");
```

```tsx
// 하나가 쓰던 방식
const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
```

2편에서 한 것처럼 코드를 망가뜨려 봤습니다. 컴포넌트의 `<button>`을 `<div>`로 바꾸고 테스트를 돌렸더니 testid로 찾은 다섯 개는 통과했고, 역할로 찾은 하나만 실패했습니다. `<div>`가 된 버튼은 마우스로는 눌리지만 Tab으로 포커스가 가지 않고, 스크린 리더가 버튼이라고 읽어 주지도 않습니다. `user.click`은 `<div>`에서도 동작하고 `aria-label`도 남아 있어서 다섯 개는 달라진 것을 알아채지 못했습니다.

`<button>`을 `<div>`로 바꿨다면 여섯 개가 모두 깨져야 맞습니다. 깨져야 할 테스트 다섯 개가 통과했습니다. AI에게 테스트를 맡길 때 찾는 기준까지 정해 주지 않으면 이런 테스트가 통과한 채로 남으니 조심해야 합니다.

testid로 찾는 편이 나아 보이는 자리도 있습니다. 같은 블로그의 모바일 메뉴는 바깥의 어두운 배경을 누르면 닫히는데, 이 배경은 `aria-hidden`인 빈 `<div>`라 역할도 이름도 글자도 없습니다. 이런 요소는 `getByTestId("sidebar-scrim")`으로 찾습니다.

### 있어야 하는 것, 없어야 하는 것, 나중에 나타나는 것

쿼리 이름의 앞부분은 요소를 찾지 못했을 때 무엇을 할지를 정합니다.

| 쿼리      | 찾지 못하면                          | 쓰는 곳               |
| --------- | ------------------------------------ | --------------------- |
| `getBy`   | 바로 에러를 냅니다.                  | 지금 있어야 하는 요소 |
| `queryBy` | `null`을 돌려줍니다.                 | 없어야 하는 요소      |
| `findBy`  | 기본 1000ms 동안 다시 찾다가 에러를 냅니다. | 나중에 나타나는 요소  |

이 블로그의 검색 테스트에 셋이 다 나옵니다.

```tsx
await user.type(screen.getByRole("textbox"), "컨테이너");
const result = await screen.findByRole("link", { name: /Container Query/ });
// ...
await user.click(screen.getByRole("button", { name: "지우기" }));
expect(
  screen.queryByRole("link", { name: /Container Query/ }),
).not.toBeInTheDocument();
```

검색 인덱스는 첫 검색 때 받아 오므로 결과 링크는 입력하고 조금 뒤에 나타납니다. 그래서 `findByRole`에 `await`를 붙여 기다립니다. 문서는 `findBy`를 `getBy`와 `waitFor`를 합친 것이라고 설명합니다. 지우기를 누른 뒤에는 링크가 없어야 하므로 `queryByRole`로 찾습니다. 여기에 `getByRole`을 쓰면 링크가 없는 것이 맞는데도 찾지 못했다는 에러로 테스트가 실패합니다.

## 서버 응답은 네트워크에서 고정한다

1편에서는 [확인할 것마다 필요한 환경을 표로 나눴습니다](../frontend-testing-1-what-and-where/#어떤-환경에서-확인할까). 그 표에서 이미 가입된 이메일로 가입했을 때 나오는 서버 에러 문구는 jsdom과 고정한 네트워크 응답이 있으면 확인할 수 있는 것이었습니다. 앞의 코드에서 폼은 `fetch`로 `/api/signup`에 요청을 보내고, 응답이 409이면 "이미 가입된 이메일입니다."를 보여 줍니다.

서버 없이 확인하려면 응답을 정해 둬야 합니다. 먼저 떠오르는 방법은 `fetch`를 바꿔 넣는 것입니다.

```tsx
vi.spyOn(globalThis, "fetch").mockResolvedValue(
  new Response(null, { status: 409 }),
);
```

이렇게 쓴 테스트도 통과합니다. 그런데 이 테스트는 폼이 `fetch`를 부른다는 사실에 기대고 있습니다. 요청을 `XMLHttpRequest`로 보내도록 폼을 바꿔 봤습니다. `fetch`를 직접 부르던 코드를 HTTP 클라이언트 라이브러리로 옮길 때 생기는 변화입니다. 화면의 동작은 그대로인데 가짜 `fetch`는 한 번도 불리지 않았고, 테스트는 문구를 찾지 못해 실패했습니다. 2편에서 말한 false positive입니다. 테스트가 요청을 보내는 방법이라는 구현 세부사항을 알고 있어서 생긴 일입니다.

[MSW](https://mswjs.io/)를 쓰면 이 문제가 생기지 않습니다. 코드가 요청을 무엇으로 보내든 네트워크로 나가는 요청을 가로채서, 주소와 메서드가 맞는 핸들러의 응답을 돌려줍니다.

```tsx
const server = setupServer(
  http.post("http://localhost/api/signup", () =>
    HttpResponse.json({ id: 1 }, { status: 201 }),
  ),
);

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test("이미 가입된 이메일이면 서버 에러 문구가 보인다", async () => {
  server.use(
    http.post("http://localhost/api/signup", () =>
      HttpResponse.json({ code: "EMAIL_TAKEN" }, { status: 409 }),
    ),
  );
  const user = userEvent.setup();
  render(<SignupForm onSuccess={() => {}} />);

  await user.type(screen.getByLabelText("이메일"), "me@example.com");
  await user.type(screen.getByLabelText("비밀번호"), "abcdefg1");
  await user.click(screen.getByRole("button", { name: "가입하기" }));

  expect(
    await screen.findByText("이미 가입된 이메일입니다."),
  ).toBeInTheDocument();
});
```

`setupServer`에 넘긴 핸들러가 기본 응답이고, `server.use()`는 이 테스트에서만 쓸 응답을 그 앞에 끼워 넣습니다. `afterEach`의 `server.resetHandlers()`가 끼워 넣은 핸들러를 지우므로 다음 테스트는 다시 기본 응답으로 시작합니다. 이 테스트는 `XMLHttpRequest`로 바꾼 폼에서도 그대로 통과했습니다.

`onUnhandledFrame: "error"`는 핸들러가 없는 요청을 에러로 만듭니다. 기본값인 `"warn"`은 경고만 남기고 요청을 그대로 내보내므로, 핸들러를 빠뜨린 요청이 실제 네트워크로 나갑니다. 이 글의 코드는 MSW 3 기준입니다. 이 블로그의 테스트도 MSW 3으로 올리면서 `onUnhandledRequest`를 `onUnhandledFrame`으로 바꿨습니다.

핸들러에 `{ once: true }`를 주면 한 번만 쓰이고 빠집니다. 실패한 뒤 다시 눌러 성공하는 흐름은 이것으로 만듭니다.

## 테스트를 믿지 못하게 만드는 것들

통합 테스트에는 기다림과 테스트 사이의 상태가 끼어듭니다. 그래서 맞는 코드에서 가끔 실패하거나 틀린 코드에서 통과하는 테스트가 만들어지기 쉽습니다.

### `findBy`로 되는 것을 `waitFor`로 감싸기

```tsx
await waitFor(() =>
  expect(screen.getByText("이미 가입된 이메일입니다.")).toBeInTheDocument(),
);
```

`await screen.findByText("이미 가입된 이메일입니다.")`가 같은 일을 합니다. Kent C. Dodds의 [Common mistakes with React Testing Library](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)도 `findBy`로 찾을 수 있는 요소를 `waitFor`로 기다리는 것을 실수로 꼽습니다.

`waitFor`는 기다릴 요소가 없을 때 씁니다. 이 블로그의 댓글 테스트는 테마가 바뀌면 댓글 iframe에 설정 변경 메시지를 보내는지 확인합니다. 화면에 새로 나타나는 요소가 없어서 호출을 기다립니다.

```tsx
await waitFor(() =>
  expect(postMessage).toHaveBeenLastCalledWith(...setConfig("light")),
);
```

### 정해 둔 시간만큼 기다리기

```tsx
await new Promise((resolve) => setTimeout(resolve, 1000));
expect(screen.getByText("이미 가입된 이메일입니다.")).toBeInTheDocument();
```

응답이 1초보다 늦은 날에는 실패하고, 빠른 날에는 남은 시간을 그냥 기다립니다. 시간이 아니라 조건을 기다리는 `findBy`로 바꿉니다.

### 앞 테스트가 남긴 상태

렌더링한 화면, 끼워 넣은 핸들러, `localStorage`, 주소가 다음 테스트로 넘어가면 테스트를 돌리는 순서에 따라 결과가 달라집니다.

RTL은 테스트 프레임워크에 전역 `afterEach`가 있을 때만 렌더링한 화면을 자동으로 치웁니다. 이 블로그는 Vitest의 전역 API를 켜지 않아서, 테스트 설정 파일에서 `afterEach(cleanup)`을 직접 부릅니다. 이 블로그의 404 페이지 테스트는 주소와 `<html lang>`, 환경 변수를 바꾸므로 `afterEach`에서 셋을 모두 되돌립니다.

### 무엇을 확인하는지 보이지 않는 단언

```tsx
expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
```

버튼이 하나라도 있으면 통과합니다. 가입하기 버튼이 사라져도 다른 버튼이 남아 있으면 테스트는 성공합니다. 확인하려는 것이 가입하기 버튼이라면 `getByRole("button", { name: "가입하기" })`로 그 버튼을 찾습니다.

## 통합 테스트로는 확인할 수 없는 것

아래는 통합 테스트로는 제대로 확인할 수 없는 것들입니다.

- 레이아웃: 버튼에 너비 200px, 높이 48px, 위 여백 300px을 주고 `getBoundingClientRect()`를 불렀더니 모든 값이 0이었습니다. jsdom의 [README](https://github.com/jsdom/jsdom#unimplemented-parts-of-the-web-platform)에도 레이아웃을 계산하지 않고 관련 값에 0을 돌려준다고 적혀 있습니다. 1편의 환경 표에서 실제 브라우저가 필요하다고 한, 쿠키 배너에 가려 눌리지 않는 가입 버튼은 여기서 잡을 수 없습니다.
- 쿠키: MSW 응답에 `Set-Cookie` 헤더를 넣어 받아 봤습니다. 이 블로그의 테스트 환경(Vitest의 jsdom 환경, MSW 3)에서 `fetch`로 받으면 `document.cookie`가 비어 있었고 다음 요청에 `Cookie` 헤더도 실리지 않았습니다. 같은 응답을 `XMLHttpRequest`로 받으면 쿠키가 저장되고 다음 요청에도 실렸습니다. 요청을 보내는 방법에 따라 결과가 달라서, 응답을 받은 뒤 화면이 바뀌는지는 확인할 수 있어도 쿠키가 저장되고 다음 요청에 실리는지는 여기서 확인할 수 없습니다.
- 미디어 쿼리: jsdom에는 `window.matchMedia`가 없어서 이 블로그의 테스트 설정이 가짜를 채워 넣습니다. 다크 모드 테스트가 읽는 시스템 설정은 테스트가 정해 준 값입니다.
- 서버: 409 응답은 테스트가 적은 것입니다. 실제 서버가 중복 이메일에 409를 주는지, 응답의 모양이 핸들러와 같은지는 이 테스트가 알려 주지 않습니다.

네 가지 모두 실제 브라우저나 실제 서버가 있어야 확인됩니다.

## 정리

이 글에서 확인한 것은 다음과 같습니다.

- 함수의 결과가 화면의 문구로 이어지는지는 폼을 렌더링해서 확인했습니다.
- 요소는 역할과 이름, 레이블, 글자 순서로 찾았습니다.
- 이 블로그의 테마 버튼을 `<div>`로 바꿔도 testid로 찾은 테스트 다섯 개는 통과했습니다. 깨져야 할 테스트가 깨지지 않았으므로, testid는 역할이나 글자로 찾을 수 없을 때만 써야 합니다.
- `fetch`를 바꿔 넣은 테스트는 요청을 `XMLHttpRequest`로 보내도록 바꾸자 실패했고, MSW로 응답을 고정한 테스트는 그대로 통과했습니다.
- 레이아웃, `fetch`로 받은 쿠키, 미디어 쿼리, 실제 서버의 응답은 통합 테스트로는 확인할 수 없었습니다.

다음 글은 E2E 테스트입니다. 실제 브라우저와 서버가 있어야 하는 확인 가운데 무엇을 E2E로 올릴지, 이 블로그에서 50개였던 E2E를 줄이면서 무엇을 남기고 무엇을 포기했는지 정리하려고 합니다.
