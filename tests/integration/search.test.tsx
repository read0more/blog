import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { DesktopSearch } from "@/components/search/DesktopSearch";
import { useSearch } from "@/components/search/useSearch";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const server = setupServer(
  http.get("http://localhost/search-index.json", () =>
    HttpResponse.json([
      {
        slug: "container-query",
        title: "Container Query",
        categories: ["CSS"],
        text: "뷰포트가 아니라 컨테이너",
      },
      {
        slug: "effect",
        title: "의존성 배열",
        categories: ["React"],
        text: "effect의 의존성 Hooks",
      },
    ]),
  ),
);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function SearchScreen() {
  return <DesktopSearch search={useSearch()} tags={["Hooks", "렌더링"]} />;
}

test("본문 검색은 결과와 강조를 보여주고 지우면 결과 패널을 닫는다", async () => {
  const user = userEvent.setup();
  render(<SearchScreen />);
  await user.type(screen.getByRole("textbox"), "컨테이너");
  const result = await screen.findByRole("link", { name: /Container Query/ });
  expect(result).toHaveAttribute("href", "/posts/container-query");
  expect(screen.getByText("1개의 결과")).toBeInTheDocument();
  expect(
    within(result).getByText("컨테이너", { selector: "mark" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "지우기" }));
  expect(screen.getByRole("textbox")).toHaveValue("");
  expect(
    screen.queryByRole("link", { name: /Container Query/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("1개의 결과")).not.toBeInTheDocument();
});

test("# 검색은 글 대신 맞는 태그 칩만 보여주고, 맞는 태그가 없으면 결과 없음 안내로 넘어간다", async () => {
  const user = userEvent.setup();
  render(<SearchScreen />);
  const input = screen.getByRole("textbox");
  await user.type(input, "#hOO");
  expect(screen.getByRole("link", { name: "#Hooks" })).toHaveAttribute(
    "href",
    "/tag/Hooks",
  );
  expect(
    screen.queryByRole("link", { name: "#렌더링" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /의존성 배열/ }),
  ).not.toBeInTheDocument();
  await user.clear(input);
  await user.type(input, "#graphql");
  expect(
    await screen.findByText(/#graphql.*결과가 없습니다/),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "#렌더링" })).toBeInTheDocument();
});

test("태그 검색 후 미일치 검색은 이전 결과를 지우고 태그 탐색을 안내한다", async () => {
  const user = userEvent.setup();
  render(<SearchScreen />);
  const input = screen.getByRole("textbox");
  await user.type(input, "Hooks");
  expect(
    await screen.findByRole("link", { name: /의존성 배열/ }),
  ).toHaveAttribute("href", "/posts/effect");
  await user.clear(input);
  await user.type(input, "graphql");
  expect(
    await screen.findByText(/graphql.*결과가 없습니다/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /의존성 배열/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "#Hooks" })).toHaveAttribute(
    "href",
    "/tag/Hooks",
  );
  expect(screen.getByRole("link", { name: "#렌더링" })).toHaveAttribute(
    "href",
    `/tag/${encodeURIComponent("렌더링")}`,
  );
});

/** 가짜 타이머로 검색 훅을 띄운다. 인덱스 응답은 respond 를 부를 때까지 오지 않는다. */
function setupTracking() {
  vi.useFakeTimers();
  const gtag = vi.fn();
  vi.stubGlobal("gtag", gtag);
  let respond!: (response: Response) => void;
  vi.stubGlobal("fetch", () => new Promise((done) => (respond = done)));
  const { result } = renderHook(() => useSearch());
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  act(() => result.current.ensureIndex());
  return {
    gtag,
    pass,
    type: (query: string) => act(() => result.current.setQuery(query)),
    receiveIndex: (response: Response) =>
      act(async () => {
        respond(response);
        await vi.advanceTimersByTimeAsync(0);
      }),
  };
}
const searchIndex = () =>
  Response.json([
    { slug: "a", title: "A", categories: ["CSS"], text: "컨테이너" },
  ]);

test("글 검색어는 결과가 나오고 1초 동안 그대로일 때 결과 수와 함께 GA4로 한 번 보낸다", async () => {
  const { gtag, pass, type, receiveIndex } = setupTracking();
  type("컨테이너 ");
  await pass(3000);
  expect(gtag).not.toHaveBeenCalled(); // 인덱스를 기다리는 동안
  await receiveIndex(searchIndex());
  await pass(120); // 검색 디바운스
  await pass(999);
  expect(gtag).not.toHaveBeenCalled();
  await pass(1);
  await pass(3000);
  expect(gtag.mock.calls).toEqual([
    ["event", "search", { search_term: "컨테이너", results_count: 1 }],
  ]);
});

test("입력 중이던 검색어와 태그 검색은 GA4로 보내지 않는다", async () => {
  const { gtag, pass, type, receiveIndex } = setupTracking();
  await receiveIndex(searchIndex());
  for (const query of ["컨테이너", "#컨테이너"]) {
    type(query);
    await pass(120);
    await pass(500);
  }
  await pass(3000);
  expect(gtag).not.toHaveBeenCalled();
  type("graphql");
  await pass(120);
  await pass(1000);
  expect(gtag.mock.calls).toEqual([
    ["event", "search", { search_term: "graphql", results_count: 0 }],
  ]);
});

test("검색 인덱스를 받지 못하면 GA4에 결과 0건으로 보내지 않는다", async () => {
  const { gtag, pass, type, receiveIndex } = setupTracking();
  await receiveIndex(new Response(null, { status: 404 }));
  type("컨테이너");
  await pass(120);
  await pass(3000);
  expect(gtag).not.toHaveBeenCalled();
});
