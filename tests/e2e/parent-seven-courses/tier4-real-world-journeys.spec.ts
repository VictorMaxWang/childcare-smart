import { expect, test, type Page } from "@playwright/test";

const BASE_URL = process.env.BASE_URL?.trim().replace(/\/+$/u, "") || "";
const READ_ONLY = ["1", "true", "yes"].includes(
  (process.env.E2E_READ_ONLY ?? "").trim().toLowerCase()
);
const ALLOW_ONE_AI =
  !READ_ONLY &&
  ["1", "true", "yes"].includes(
    (process.env.E2E_ALLOW_ONE_RECOMMENDATION ?? "").trim().toLowerCase()
  );

const SEVEN_DIMENSION_LABELS = [
  "运动与健康",
  "营养与食育",
  "情绪心理与社会性",
  "认知探索",
  "语言与多元启蒙",
  "艺术审美与表现",
  "生活保育与习惯养成",
];

const EXCLUDED_REFERENCE_VIDEOS = [
  { shortCode: "lcOeBAT", bvId: "BV1oL411x7En" },
  { shortCode: "zqnERj7", bvId: "BV1tr3Q6xE7b" },
  { shortCode: "VhZhru3", bvId: "BV1Sqq6Y8EKb" },
  { shortCode: "ZhnW84N", bvId: "BV1Jb4y1X78m" },
  { shortCode: "C4YGwCn", bvId: "BV1144y187pm" },
  { shortCode: "HjGcapk", bvId: "BV1Xr4y157yt" },
];

const EXCLUDED_VIDEO_TOKENS = EXCLUDED_REFERENCE_VIDEOS.flatMap((v) => [
  v.shortCode,
  v.bvId,
]);

const RECOMMENDABLE_CURRICULUM_VIDEOS = [
  { shortCode: "0EB6S5z", bvId: "BV14v4y137ke" },
  { shortCode: "v4EDlO9", bvId: "BV14c411N7RL" },
];

const REQUIRED_EXTERNAL_URLS = [
  "https://www.nhc.gov.cn/rkjcyjtfzs/c100147/202101/28ad10c0d35c49d288a5a1567ca1d74e.shtml",
  "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
  "https://www.nhc.gov.cn/fys/c100077/202211/6e6de36e041f4308a0b1d887ec9a1eb4.shtml",
  "https://pz.harvard.edu/projects/multiple-intelligence-schools",
  "https://cce.hk.edu.tw/",
  "https://pdf.hanspub.org/ap_1135773.pdf",
  "http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060",
  "https://qikan.cqvip.com/Qikan/Article/Detail?id=7110513256",
  "https://www.gov.cn/zhengce/zhengceku/202502/content_7002859.htm",
  "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
  "https://higher.smartedu.cn/course/6786f058225d72705e5dd197",
];

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const server500s: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      server500s.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, server500s };
}

async function signInAsDemo(page: Page, accountId: "u-parent" | "u-teacher" | "u-admin") {
  const res = await page.request.post("/api/auth/demo-login", {
    data: { accountId },
  });
  return res.status() === 200;
}

async function signInReadOnlyParent(page: Page): Promise<{ ok: boolean; coursesPath: string; isDemo: boolean }> {
  const demoRes = await page.request.post("/api/auth/demo-login", {
    data: { accountId: "u-parent" },
  });
  if (demoRes.status() === 200) {
    return { ok: true, coursesPath: "/parent/courses?child=c-4", isDemo: true };
  }
  const username = process.env.E2E_TEST_USERNAME?.trim();
  const password = process.env.E2E_TEST_PASSWORD;
  if ((demoRes.status() === 403 || demoRes.status() === 404) && username && password) {
    const loginRes = await page.request.post("/api/auth/login", {
      data: { username, password },
    });
    if (loginRes.status() === 200) {
      return { ok: true, coursesPath: "/parent/courses", isDemo: false };
    }
  }
  return { ok: false, coursesPath: "/parent/courses?child=c-4", isDemo: true };
}

async function signUpNormalParentWithChild(page: Page, ageMonth = 24) {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const password = `E2eBrowser!${suffix}`;
  const regRes = await page.request.post("/api/auth/register", {
    data: {
      username: `e2e-ui-${suffix}`,
      displayName: `七元家长-${suffix}`,
      role: "家长",
      className: "七元验收班",
      password,
      confirmPassword: password,
    },
  });
  expect(regRes.status()).toBe(200);

  const childRes = await page.request.post("/api/parent/children", {
    data: {
      requestId: `e2e-ui-child-${suffix}`,
      name: `七元宝宝-${suffix}`,
      ageMonth,
      gender: "女",
      consentAccepted: true,
    },
  });
  expect(childRes.status()).toBe(201);
  const childJson = (await childRes.json()) as { data: { id: string; name: string } };
  return { childId: childJson.data.id, childName: childJson.data.name };
}

test.describe("Parent Seven-Domain Courses Real-Browser Journeys (Tier 4)", () => {
  test.beforeEach(() => {
    test.skip(!BASE_URL, "BASE_URL is required for Tier 4 Playwright browser tests");
  });

  test("T4-UI-01: Unauthenticated redirect to /login and authenticated parent lands on 七元课程 nav and 7-dim filter", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto("/parent/courses");
    await expect(page).toHaveURL(/\/login/u);

    const auth = await signInReadOnlyParent(page);
    test.skip(!auth.ok, "Parent login unavailable on target BASE_URL");

    await page.goto(auth.coursesPath);
    await expect(page.getByTestId("parent-courses-page")).toBeVisible();

    const parentQuickNav = page.getByRole("navigation", { name: "家长端快捷导航" });
    await expect(parentQuickNav).toBeVisible();
    const navText = await parentQuickNav.innerText();
    expect(navText).toContain("七元课程");
    const allNavText = (await page.locator("nav").allInnerTexts()).join("\n");
    expect(allNavText).not.toContain("三元课程");

    const pageText = await page.getByTestId("parent-courses-page").innerText();
    expect(pageText).toContain("七元课程");
    expect(pageText).not.toContain("三元课程与智慧推荐");
    expect(pageText).not.toContain("全部三元课程");

    const moduleSelect = page.getByLabel("课程模块");
    await expect(moduleSelect).toBeVisible();
    const optionsText = await moduleSelect.locator("option").allInnerTexts();
    expect(optionsText[0]).toContain("七元课程");
    for (const label of SEVEN_DIMENSION_LABELS) {
      expect(optionsText.some((opt) => opt.includes(label))).toBe(true);
    }

    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-02: Curriculum DOM renders all 7 dimensions, Table 1, policy bases, stages, principles, prohibitions, ratios & growth records", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const auth = await signInReadOnlyParent(page);
    test.skip(!auth.ok, "Parent login unavailable on target BASE_URL");

    await page.goto(auth.coursesPath);
    await expect(page.getByTestId("parent-courses-page")).toBeVisible();
    const bodyText = await page.getByTestId("parent-courses-page").innerText();

    for (const label of SEVEN_DIMENSION_LABELS) {
      expect(bodyText).toContain(label);
    }
    expect(bodyText).toContain("国卫人口发〔2021〕2号");
    expect(bodyText).toContain("国卫办妇幼函〔2024〕467号");
    expect(bodyText).toContain("智能的结构");
    expect(bodyText).toContain("7—12个月");
    expect(bodyText).toContain("13—24个月");
    expect(bodyText).toContain("25—36个月");
    expect(bodyText).toContain("同一活动、分层目标");
    for (const principle of ["尊重儿童", "安全健康", "积极回应", "科学规范"]) {
      expect(bodyText).toContain(principle);
    }
    for (const prohibition of [
      "不进行识字、计算等超前训练",
      "外语浸润不挤占母语互动时间",
      "艺术活动不追求成品与技巧评比",
    ]) {
      expect(bodyText).toContain(prohibition);
    }
    expect(bodyText).toMatch(/乳儿班\s*[:：]?\s*1:3/u);
    expect(bodyText).toMatch(/托小班\s*[:：]?\s*1:5/u);
    expect(bodyText).toMatch(/托大班\s*[:：]?\s*1:7/u);
    expect(bodyText).toContain("成长记录");

    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-03: Outbound link audit across Sections 1-10 (Harvard PZ, SmartEdu, rel=noopener noreferrer, reference-only vs recommendable video badges)", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const auth = await signInReadOnlyParent(page);
    test.skip(!auth.ok, "Parent login unavailable on target BASE_URL");

    await page.goto(auth.coursesPath);
    await expect(page.getByTestId("parent-courses-page")).toBeVisible();

    const pageText = await page.getByTestId("parent-courses-page").innerText();
    expect(pageText).toContain("2026年11月11日");
    expect(pageText).toMatch(/仅.*参考|不进入.*推荐/u);

    const externalLinks = await page
      .getByTestId("parent-courses-page")
      .locator('a[href^="http"]')
      .evaluateAll((anchors) =>
        anchors.map((a) => ({
          href: a.getAttribute("href") ?? "",
          rel: a.getAttribute("rel") ?? "",
          target: a.getAttribute("target") ?? "",
          text: a.textContent?.trim() ?? "",
          sectionText: (
            a.closest("li")?.textContent ??
            a.parentElement?.textContent ??
            ""
          ).trim(),
        }))
      );

    for (const requiredUrl of REQUIRED_EXTERNAL_URLS) {
      const normalizedRequired = requiredUrl.replace(/\/+$/u, "");
      expect(
        externalLinks.some(
          (l) =>
            l.href === requiredUrl ||
            l.href.replace(/\/+$/u, "") === normalizedRequired
        ),
        `Missing required Section 2-10 external link in DOM: ${requiredUrl}`
      ).toBe(true);
    }

    for (const link of externalLinks) {
      expect(link.href).not.toMatch(/[\s\u00a0\u00ad\u200b-\u200f\u202a-\u202e\u2010-\u2015\u2212\ufeff]/u);
      expect(() => new URL(link.href)).not.toThrow();
      if (link.target === "_blank") {
        expect(link.rel).toContain("noopener");
        expect(link.rel).toContain("noreferrer");
      }
    }

    for (const refVideo of EXCLUDED_REFERENCE_VIDEOS) {
      const matches = externalLinks.filter(
        (l) =>
          l.href.includes(refVideo.shortCode) || l.href.includes(refVideo.bvId)
      );
      expect(
        matches.length,
        `Reference-only Bilibili video ${refVideo.shortCode} (${refVideo.bvId}) must be rendered in /parent/courses DOM`
      ).toBeGreaterThanOrEqual(1);
      expect(
        matches.every(
          (m) =>
            /仅.*参考|不进入.*推荐/u.test(m.sectionText) &&
            !/已核验.*可参与智能推荐/u.test(m.sectionText)
        ),
        `Reference-only video ${refVideo.shortCode} (${refVideo.bvId}) must be labeled reference-only / non-recommendable in its li container`
      ).toBe(true);
    }

    for (const recVideo of RECOMMENDABLE_CURRICULUM_VIDEOS) {
      const matches = externalLinks.filter(
        (l) =>
          l.href.includes(recVideo.shortCode) || l.href.includes(recVideo.bvId)
      );
      expect(
        matches.length,
        `Recommendable curriculum video ${recVideo.shortCode} (${recVideo.bvId}) must be rendered in /parent/courses DOM`
      ).toBeGreaterThanOrEqual(1);
      expect(
        matches.every(
          (m) =>
            /已核验.*可参与智能推荐/u.test(m.sectionText) &&
            !/仅参考展示/u.test(m.sectionText)
        ),
        `Recommendable curriculum video ${recVideo.shortCode} (${recVideo.bvId}) must be badged 已核验 · 可参与智能推荐 in its li container`
      ).toBe(true);
    }

    expect(errors.consoleErrors).toEqual([]);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-04: Interactive micro-lesson flow across new dimensions with reload persistence (or read-only demo check)", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    if (READ_ONLY) {
      const auth = await signInReadOnlyParent(page);
      test.skip(!auth.ok, "Parent login unavailable in read-only mode");
      await page.goto(auth.coursesPath);
      await page.getByLabel("课程模块").selectOption("cognition");
      await page.getByRole("button", { name: /开始微课/u }).first().click();
      await expect(page.getByLabel("课程详情")).toBeVisible();
      if (auth.isDemo) {
        await expect(page.getByRole("button", { name: /保存实践反馈/u })).toBeDisabled();
      }
      expect(errors.pageErrors).toEqual([]);
      return;
    }

    const { childId } = await signUpNormalParentWithChild(page, 24);
    await page.goto(`/parent/courses?child=${encodeURIComponent(childId)}`);
    await expect(page.getByTestId("parent-courses-page")).toBeVisible();

    await page.getByLabel("课程模块").selectOption("cognition");
    await page.getByRole("button", { name: /开始微课/u }).first().click();
    const detail = page.getByLabel("课程详情");
    await expect(detail).toBeVisible();

    const firstChoice = detail.locator('input[type="radio"]').first();
    await firstChoice.check();
    await detail.getByRole("button", { name: /提交自检并保存/u }).click();
    await expect(detail.getByRole("status")).toBeVisible();

    await detail.getByLabel("观察与反馈").fill("七元课程E2E浏览器实践观察");
    await detail.getByRole("button", { name: /保存实践反馈/u }).click();
    await expect(
      page.getByRole("status").filter({ hasText: /家庭实践反馈已保存/u })
    ).toBeVisible();
    await expect(detail.getByText(/已保存本版本实践反馈/u)).toBeVisible();

    await page.reload();
    await expect(page.getByText("已反馈家庭实践").first()).toBeVisible();
    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-05: Responsive layout (1280x800 desktop & 390x844 mobile) has zero horizontal overflow across 7 dimension filters", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const auth = await signInReadOnlyParent(page);
    test.skip(!auth.ok, "Parent login unavailable on target BASE_URL");

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(auth.coursesPath);
      await expect(page.getByTestId("parent-courses-page")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow, `Horizontal overflow detected at ${viewport.width}x${viewport.height}`).toBe(false);

      const select = page.getByLabel("课程模块");
      for (const modKey of ["movement", "nutrition", "psychology", "cognition", "language", "art", "life-care", "all"]) {
        await select.selectOption(modKey);
        const overflowAfterFilter = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
        );
        expect(
          overflowAfterFilter,
          `Horizontal overflow detected at ${viewport.width}x${viewport.height} after selecting module=${modKey}`
        ).toBe(false);
      }

      // Expand a course containing both referenceVideos and referenceLinks (nutrition) and check detail panel overflow
      await select.selectOption("nutrition");
      await page.getByRole("button", { name: /开始微课/u }).first().click();
      const detail = page.getByLabel("课程详情");
      await expect(detail).toBeVisible();
      await expect(detail.getByText(/参考视频/u)).toBeVisible();
      await expect(detail.getByText(/延伸政策与课程链接/u)).toBeVisible();
      const overflowInDetail = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(
        overflowInDetail,
        `Horizontal overflow detected at ${viewport.width}x${viewport.height} with expanded Course Detail (referenceVideos + referenceLinks)`
      ).toBe(false);
    }

    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-06a: Non-parent role (u-teacher) redirects away from /parent/courses", async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const teacherOk = await signInAsDemo(page, "u-teacher");
    test.skip(!teacherOk, "Demo login unavailable on target BASE_URL");

    await page.goto("/parent/courses");
    await expect(page).not.toHaveURL(/^.*\/parent\/courses(\?.*)?$/u);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });

  test("T4-UI-06b: Gated live smart recommendation UI verification as normal parent (independent of demo login)", async ({
    page,
  }) => {
    test.skip(
      !ALLOW_ONE_AI,
      "Live recommendation check gated behind E2E_ALLOW_ONE_RECOMMENDATION=1 and non-read-only mode"
    );
    const errors = attachErrorCollectors(page);

    const { childId } = await signUpNormalParentWithChild(page, 25);
    await page.goto(`/parent/courses?child=${encodeURIComponent(childId)}`);
    await expect(page.getByTestId("parent-courses-page")).toBeVisible();

    const [recResponse] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/parent/course-recommendations") &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /生成智慧推荐/u }).click(),
    ]);

    expect([200, 202, 503]).toContain(recResponse.status());
    if (recResponse.status() === 503) {
      await expect(page.getByRole("alert")).toBeVisible();
      expect(errors.pageErrors).toEqual([]);
      return;
    }

    const recSection = page.getByLabel("智慧推荐结果");
    await expect(recSection).toBeVisible({ timeout: 30_000 });
    await expect(
      recSection.getByText(/真实模型：|重新生成|暂未完成/u).first()
    ).toBeVisible({ timeout: 90_000 });

    const recText = await recSection.innerText();
    for (const tok of EXCLUDED_VIDEO_TOKENS) {
      expect(recText).not.toContain(tok);
    }
    expect(errors.pageErrors).toEqual([]);
    expect(errors.server500s).toEqual([]);
  });
});
