"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpen, CheckCircle2, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { RolePageShell } from "@/components/role-shell/RoleScaffold";
import { Button } from "@/components/ui/button";
import { safeBilibiliUrl, safeExternalUrl } from "@/lib/courses/catalog";
import { SEVEN_DOMAIN_CURRICULUM } from "@/lib/courses/curriculum";
import { CourseJobReadError, courseJobStorageKey, startCourseJobPolling } from "@/lib/courses/job-polling";
import {
  COURSE_MODULE_KEYS,
  COURSE_MODULE_LABELS,
  type CareCourse,
  type CourseLearningEvent,
  type CourseModule,
  type CourseRecommendationJob,
} from "@/lib/courses/types";
import { useApp } from "@/lib/store";

type CatalogResponse = {
  catalogVersion?: string;
  children: { id: string; name: string }[];
  selectedChildId: string | null;
  ageMonths: number | null;
  courses: CareCourse[];
  learning: CourseLearningEvent[];
  canSave: boolean;
  ageWarning?: string | null;
};

async function readApi<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok) {
    throw new CourseJobReadError(payload.error || "课程请求未完成，请稍后重试。", response.status);
  }
  return payload.data as T;
}

function duration(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined) return "时长待复核";
  return `${Math.floor(seconds / 60)}分${seconds % 60}秒`;
}

export default function ParentCoursesPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { currentUser } = useApp();
  const childFromQuery = params.get("child");
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [module, setModule] = useState<CourseModule | "all">("all");
  const [budget, setBudget] = useState<5 | 10 | 20>(10);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [job, setJob] = useState<CourseRecommendationJob | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [answer, setAnswer] = useState<number | null>(null);
  const [answerResult, setAnswerResult] = useState<string | null>(null);
  const [practiceNote, setPracticeNote] = useState("");
  const detailRef = useRef<HTMLElement | null>(null);
  const generationController = useRef<AbortController | null>(null);
  const jobPolling = useRef<ReturnType<typeof startCourseJobPolling> | null>(null);
  const currentChildQuery = useRef(childFromQuery);

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    const result = await readApi<CatalogResponse>(
      `/api/parent/courses${childFromQuery ? `?child=${encodeURIComponent(childFromQuery)}` : ""}`,
      undefined,
      signal,
    );
    // 切换儿童后，旧请求可以完成，但不能覆盖新儿童的页面状态。
    if (!signal?.aborted && currentChildQuery.current === childFromQuery) setCatalog(result);
    return result;
  }, [childFromQuery]);

  useEffect(() => {
    currentChildQuery.current = childFromQuery;
    generationController.current?.abort();
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setGenerating(false);
      setCatalog(null);
      setError(null);
      setMessage(null);
      setSelectedId(null);
      setJob(null);
      setActiveJobId(null);
      setJobError(null);
      loadCatalog(controller.signal)
        .catch(issue => {
          if (!controller.signal.aborted) setError(issue instanceof Error ? issue.message : "课程加载失败。");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      generationController.current?.abort();
    };
  }, [loadCatalog, childFromQuery]);

  useEffect(() => {
    if (selectedId) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  useEffect(() => {
    if (!catalog?.selectedChildId) return;
    const childId = catalog.selectedChildId;
    const timer = window.setTimeout(() => {
      try {
        const key = courseJobStorageKey(currentUser.institutionId, currentUser.id, childId);
        // 旧键只提供待核验的jobId；后续GET必须通过账号/儿童校验，成功后迁移至隔离键。
        const stored = localStorage.getItem(key) ?? localStorage.getItem(`childcare-course-job:${childId}`);
        if (stored && stored.length <= 120) setActiveJobId(stored);
      } catch {
        /* 浏览器禁止存储时，不自动创建新的收费任务。 */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [catalog?.selectedChildId, currentUser.id, currentUser.institutionId]);

  useEffect(() => {
    const childId = catalog?.selectedChildId;
    if (!activeJobId || !childId) return;
    const poller = startCourseJobPolling({
      jobId: activeJobId,
      childId,
      readJob: (jobId, signal) =>
        readApi<CourseRecommendationJob>(`/api/parent/course-recommendations/${encodeURIComponent(jobId)}`, undefined, signal),
      onJob: result => {
        setJob(result);
        try {
          localStorage.setItem(courseJobStorageKey(currentUser.institutionId, currentUser.id, childId), result.jobId);
        } catch {
          /* 已授权结果仍可在当前页面使用。 */
        }
      },
      onError: setJobError,
      runtime: {
        isOnline: () => navigator.onLine,
        isVisible: () => document.visibilityState === "visible",
        setTimer: (callback, delay) => window.setTimeout(callback, delay),
        clearTimer: timer => window.clearTimeout(timer as number),
        subscribe(resume) {
          window.addEventListener("online", resume);
          document.addEventListener("visibilitychange", resume);
          return () => {
            window.removeEventListener("online", resume);
            document.removeEventListener("visibilitychange", resume);
          };
        },
      },
    });
    jobPolling.current = poller;
    return () => {
      poller.stop();
      if (jobPolling.current === poller) jobPolling.current = null;
    };
  }, [activeJobId, catalog?.selectedChildId, currentUser.id, currentUser.institutionId]);

  const visibleCourses = useMemo(
    () => (catalog?.courses ?? []).filter(course => module === "all" || course.module === module),
    [catalog?.courses, module],
  );
  const recommendablePool = useMemo(
    () => visibleCourses.filter(course => course.recommendable && Boolean(course.video && safeBilibiliUrl(course.video.url))),
    [visibleCourses],
  );
  const selected = catalog?.courses.find(course => course.id === selectedId) ?? null;
  const selectedEvents = catalog?.learning.filter(event => event.courseId === selectedId && event.courseVersion === selected?.version) ?? [];
  const practiceSaved = selectedEvents.some(event => event.type === "practice" && event.completed);
  const recommendedCourseIds = Array.isArray(job?.result?.courseIds) ? job.result.courseIds : [];
  const recommendedCourses = recommendedCourseIds
    .map(id => catalog?.courses.find(course => course.id === id))
    .filter((course): course is CareCourse => Boolean(course));

  function openCourse(courseId: string) {
    setSelectedId(courseId);
    setAnswer(null);
    setAnswerResult(null);
    setPracticeNote("");
    setMessage(null);
  }

  async function record(course: CareCourse, event: Partial<CourseLearningEvent>) {
    if (!catalog?.selectedChildId || !catalog.canSave) throw new Error("请先用普通家长账号创建或选择儿童档案。");
    const result = await readApi<{ correct: boolean | null; explanation: string | null }>(
      `/api/parent/courses/${course.id}/events`,
      { childId: catalog.selectedChildId, requestId: crypto.randomUUID(), ...event },
    );
    await loadCatalog();
    return result;
  }

  async function saveEvent(event: Partial<CourseLearningEvent>) {
    if (!selected) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await record(selected, event);
      if (event.type === "answer") {
        setAnswerResult(`${result.correct ? "回答正确。" : "再想一想。"}${result.explanation ?? ""}`);
      } else {
        setMessage(event.type === "practice" ? "家庭实践反馈已保存。" : "推荐反馈已保存，下次生成会参考这次反馈。");
      }
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "保存失败。");
    } finally {
      setSaving(false);
    }
  }

  async function generate() {
    if (!catalog?.selectedChildId || generating || generationController.current) return;
    const childId = catalog.selectedChildId;
    const controller = new AbortController();
    generationController.current = controller;
    setGenerating(true);
    setError(null);
    setJobError(null);
    try {
      const result = await readApi<CourseRecommendationJob>(
        "/api/parent/course-recommendations",
        { requestId: crypto.randomUUID(), childId, module, budgetMinutes: budget },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setJob(result);
      setActiveJobId(result.jobId);
      try {
        localStorage.setItem(courseJobStorageKey(currentUser.institutionId, currentUser.id, childId), result.jobId);
      } catch {
        /* 浏览器禁用存储时，服务端任务仍然有效。 */
      }
    } catch (issue) {
      if (!controller.signal.aborted) setError(issue instanceof Error ? issue.message : "推荐请求失败。");
    } finally {
      if (generationController.current === controller) {
        generationController.current = null;
        if (!controller.signal.aborted) setGenerating(false);
      }
    }
  }

  const selectedVideoHref = selected?.video ? safeBilibiliUrl(selected.video.url) : null;

  return (
    <RolePageShell
      badge="家长端"
      title="0—3岁托育七元课程体系与智慧推荐"
      description="依据国家卫健委两份文件与加德纳多元智能理论构建七个发展维度，支持分龄微课学习与时长预算智慧推荐。"
      testId="parent-courses-page"
    >
      <div className="min-w-0 space-y-6">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
            <label className="min-w-0 flex-1 text-sm font-medium">
              当前儿童
              <select
                className="mt-2 block w-full min-w-0 rounded-xl border p-3"
                aria-label="当前儿童"
                value={catalog?.selectedChildId ?? ""}
                onChange={event => router.replace(`/parent/courses?child=${encodeURIComponent(event.target.value)}`)}
              >
                {!catalog?.children.length && <option value="">尚未创建儿童档案</option>}
                {catalog?.children.map(child => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm font-medium">
              课程模块
              <select
                className="mt-2 block w-full min-w-0 rounded-xl border p-3"
                aria-label="课程模块"
                value={module}
                onChange={event => {
                  setModule(event.target.value as CourseModule | "all");
                  setSelectedId(null);
                }}
              >
                <option value="all">全部七元课程</option>
                {COURSE_MODULE_KEYS.map(key => (
                  <option key={key} value={key}>
                    {COURSE_MODULE_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm font-medium">
              视频时间预算
              <select
                className="mt-2 block w-full min-w-0 rounded-xl border p-3"
                aria-label="视频时间预算"
                value={budget}
                onChange={event => setBudget(Number(event.target.value) as 5 | 10 | 20)}
              >
                {[5, 10, 20].map(minutes => (
                  <option key={minutes} value={minutes}>
                    {minutes} 分钟
                  </option>
                ))}
              </select>
            </label>
            <Button
              disabled={loading || !catalog?.canSave || generating || Boolean(job && ["pending", "running"].includes(job.status))}
              loading={generating}
              onClick={generate}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              生成智慧推荐
            </Button>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            最多推荐3项，视频总时长不超过预算；知识卡、自检和家庭实践另行安排。进入页面不会自动调用模型，仅经公开可用性与时长核验的视频会参与智能推荐。
          </p>
          {catalog && !loading && visibleCourses.length > 0 && recommendablePool.length === 0 && (
            <p role="note" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              当前所选维度或月龄暂无适合视频推荐的候选课程（仅提供图文微课与参考链接，可正常阅读并保存学习记录；如需生成视频组合推荐，请切换至“全部七元课程”或含已核验视频的维度）。
            </p>
          )}
          {catalog?.ageWarning && (
            <p role="alert" className="mt-3 text-sm text-amber-800">
              {catalog.ageWarning}
            </p>
          )}
          {!catalog?.canSave && !loading && (
            <p className="mt-3 text-sm text-amber-800">
              可先阅读课程；保存进度和个性化推荐需要普通家长账号及儿童档案。
              <Link href="/parent/onboarding/child" className="ml-2 underline">
                创建成长档案
              </Link>
            </p>
          )}
        </section>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
            <Button
              variant="link"
              onClick={() => {
                setError(null);
                void loadCatalog().catch(issue => setError(String(issue.message)));
              }}
            >
              重新加载课程
            </Button>
          </div>
        )}

        {activeJobId && (
          <div className="rounded-xl border bg-white p-4">
            {jobError && (
              <p role="alert" className="text-amber-900">
                {jobError}
              </p>
            )}
            {!job && !jobError && <p role="status">正在恢复已创建的推荐任务……</p>}
            <Button variant="link" onClick={() => jobPolling.current?.refresh()}>
              刷新推荐状态
            </Button>
            <p className="text-xs text-slate-500">仅查询原任务，不重新生成或调用收费模型。</p>
          </div>
        )}

        {message && (
          <div role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">
            {message}
          </div>
        )}

        {job && (
          <section className="rounded-2xl border bg-indigo-50 p-5" aria-label="智慧推荐结果">
            <h2 className="text-lg font-bold">智慧推荐</h2>
            <p className="mt-1 text-xs text-slate-500">
              任务创建：{new Date(job.createdAt).toLocaleString("zh-CN")} · 有效期至 {new Date(job.expiresAt).toLocaleString("zh-CN")}
            </p>
            {["pending", "running"].includes(job.status) && (
              <p role="status" className="mt-2">
                正在结合已授权档案与课程语义计算推荐，刷新后可恢复进度……
              </p>
            )}
            {job.result && (
              <>
                <p className="mt-2">{job.result.reason}</p>
                <p className="mt-2 text-sm text-slate-600">
                  视频合计 {duration(job.result.score.durationSeconds)} · {job.result.reused ? "已复核并沿用适合的组合" : "已通过预算与去重复核"}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {recommendedCourses.map(course => (
                    <Button variant="outline" key={course.id} onClick={() => openCourse(course.id)}>
                      {course.title}
                    </Button>
                  ))}
                </div>
                <p className="mt-3 break-all text-xs text-slate-500">
                  真实模型：{job.result.model} · 语义模型：{job.result.embeddingModel}
                </p>
              </>
            )}
            {["failed", "unknown"].includes(job.status) && (
              <>
                <p className="mt-2 text-amber-900">{job.error}</p>
                {job.status === "unknown" && <p className="mt-1 text-sm">上游可能已经计费，重新生成将发起新的请求。</p>}
                <Button variant="outline" className="mt-3" onClick={generate} disabled={generating}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  重新生成
                </Button>
              </>
            )}
          </section>
        )}

        {loading ? (
          <p role="status">正在加载适龄课程……</p>
        ) : !visibleCourses.length ? (
          <div className="rounded-xl border bg-white p-5">当前没有适合所选月龄和模块的课程。可以切换模块，或先完善儿童档案。</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleCourses.map(course => {
              const done = catalog?.learning.some(
                event => event.courseId === course.id && event.courseVersion === course.version && event.type === "practice" && event.completed,
              );
              return (
                <article key={course.id} className="min-w-0 rounded-2xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-indigo-700">
                      {course.curriculumDimensionOrder} {COURSE_MODULE_LABELS[course.module]} · {course.minAgeMonths}–{course.maxAgeMonths}月龄
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        course.recommendable && course.video
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {course.recommendable && course.video ? "已核验视频 · 可推荐" : "图文实践微课"}
                    </span>
                    {course.subModuleLegacyLabel && (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">{course.subModuleLegacyLabel}</span>
                    )}
                  </div>
                  <h2 className="mt-2 text-lg font-bold">{course.title}</h2>
                  <p className="mt-2 text-sm text-slate-600">{course.summary}</p>
                  <p className="mt-2 text-xs text-slate-500">多元智能：{course.multipleIntelligences.join("、")}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {course.video
                      ? `知识卡约 ${course.estimatedMinutes} 分钟 · 视频 ${duration(course.video.durationSeconds)}`
                      : `知识卡约 ${course.estimatedMinutes} 分钟 · 图文与家庭实践`}
                  </p>
                  {done && (
                    <p className="mt-2 flex items-center gap-1 text-sm text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      已反馈家庭实践
                    </p>
                  )}
                  <Button variant="outline" className="mt-4 w-full" onClick={() => openCourse(course.id)}>
                    <BookOpen className="mr-2 h-4 w-4" />
                    开始微课
                  </Button>
                </article>
              );
            })}
          </div>
        )}

        {selected && (
          <section ref={detailRef} className="min-w-0 scroll-mt-24 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm" aria-label="课程详情">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-xl font-bold">{selected.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selected.curriculumDimensionOrder} {COURSE_MODULE_LABELS[selected.module]} · {selected.minAgeMonths}–{selected.maxAgeMonths}月龄 · 版本{" "}
                  {selected.version}
                  {selected.subModuleLegacyLabel ? ` · ${selected.subModuleLegacyLabel}` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-500">多元智能通道：{selected.multipleIntelligences.join("、")}</p>
              </div>
              <Button variant="ghost" onClick={() => setSelectedId(null)}>
                关闭
              </Button>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {selected.cards.map(card => (
                <div className="rounded-xl bg-slate-50 p-4" key={card.title}>
                  <h3 className="font-semibold">{card.title}</h3>
                  <p className="mt-2 leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>

            {selected.video ? (
              <div className="mt-5 rounded-xl border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">补充视频：{selected.video.title}</h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    已核验 · 可参与智能推荐
                  </span>
                </div>
                <p className="mt-2 text-sm">
                  来源：{selected.video.author} · {duration(selected.video.durationSeconds)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  最近核验：{selected.video.verifiedAt ? new Date(selected.video.verifiedAt).toLocaleString("zh-CN") : "待核验"}
                  。视频在B站打开，不下载或转载，打开不等于完成观看。
                </p>
                {selectedVideoHref && (
                  <a
                    className="mt-3 inline-flex items-center gap-2 rounded-xl border px-4 py-3 font-medium text-indigo-700"
                    href={selectedVideoHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (catalog?.canSave) {
                        void record(selected, { type: "opened" }).catch(() => setMessage("视频已打开，学习记录暂未保存。"));
                      }
                    }}
                  >
                    在B站观看
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                本微课以图文知识卡与家庭实践为主（不纳入视频推荐候选）；请阅读上方知识卡、完成情境自检与家庭实践，并可按需查阅下方参考资源。
              </div>
            )}

            {selected.referenceVideos && selected.referenceVideos.length > 0 && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <h3 className="font-semibold text-slate-900">参考视频（仅参考展示 · 不进入智能推荐）</h3>
                <ul className="mt-3 space-y-3">
                  {selected.referenceVideos.map(ref => {
                    const canonicalHref = safeBilibiliUrl(ref.canonicalUrl) ?? safeExternalUrl(ref.canonicalUrl);
                    const shortHref = safeExternalUrl(ref.shortUrl);
                    return (
                      <li key={ref.bvid} className="rounded-lg border border-amber-200 bg-white p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">{ref.title}</span>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            仅参考展示 · 不进入智能推荐
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          作者：{ref.author} · {duration(ref.durationSeconds)} · {ref.recommendationNote}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs">
                          {canonicalHref && (
                            <a
                              href={canonicalHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 break-all text-indigo-700 underline"
                            >
                              {canonicalHref}
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          )}
                          {shortHref && (
                            <a
                              href={shortHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 break-all text-slate-600 underline"
                            >
                              短链：{shortHref}
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {selected.referenceLinks && selected.referenceLinks.length > 0 && (
              <div className="mt-5 rounded-xl border p-4">
                <h3 className="font-semibold">延伸政策与课程链接</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {selected.referenceLinks.map(link => {
                    const safeHref = safeExternalUrl(link.url);
                    return (
                      <li key={`${link.title}-${link.url}`} className="min-w-0">
                        <span className="font-medium text-slate-800">{link.title}：</span>
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 break-all text-indigo-700 underline"
                          >
                            {safeHref}
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          </a>
                        ) : (
                          <span className="break-all text-slate-500">{link.url}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <fieldset className="mt-5 rounded-xl border p-4">
              <legend className="px-2 font-semibold">情境自检</legend>
              <p>{selected.question.prompt}</p>
              <div className="mt-3 space-y-2">
                {selected.question.choices.map((choice, index) => (
                  <label className="flex cursor-pointer gap-3 rounded-lg bg-slate-50 p-3" key={choice}>
                    <input
                      type="radio"
                      name={`course-answer-${selected.id}`}
                      checked={answer === index}
                      onChange={() => setAnswer(index)}
                    />
                    {choice}
                  </label>
                ))}
              </div>
              <Button
                className="mt-3"
                disabled={answer === null || !catalog?.canSave || saving}
                onClick={() => saveEvent({ type: "answer", answer: answer! })}
                loading={saving}
              >
                提交自检并保存
              </Button>
              {answerResult && (
                <p className="mt-3" role="status">
                  {answerResult}
                </p>
              )}
            </fieldset>

            <div className="mt-5 rounded-xl border p-4">
              <h3 className="font-semibold">家庭实践</h3>
              <p className="mt-2">{selected.practice}</p>
              {practiceSaved && <p className="mt-2 text-sm text-emerald-700">已保存本版本实践反馈，可继续补充。</p>}
              <label className="mt-3 block text-sm">
                观察与反馈
                <textarea
                  className="mt-2 block min-h-24 w-full rounded-xl border p-3"
                  maxLength={500}
                  value={practiceNote}
                  onChange={event => setPracticeNote(event.target.value)}
                  placeholder="只记录实际观察，不必填写隐私细节。"
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button
                  disabled={!catalog?.canSave || saving}
                  loading={saving}
                  onClick={() => saveEvent({ type: "practice", completed: true, note: practiceNote })}
                >
                  保存实践反馈
                </Button>
                <Button
                  variant="outline"
                  disabled={!catalog?.canSave || saving}
                  onClick={() => saveEvent({ type: "practice", completed: false, note: practiceNote })}
                >
                  暂未完成，记录原因
                </Button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm">这门课：</span>
              {(
                [
                  ["helpful", "有帮助"],
                  ["not-helpful", "没帮助"],
                  ["too-long", "太长"],
                  ["tried", "试过了"],
                ] as const
              ).map(([feedback, label]) => (
                <Button
                  key={feedback}
                  variant="outline"
                  disabled={!catalog?.canSave || saving}
                  onClick={() =>
                    saveEvent({
                      type: "feedback",
                      feedback,
                      ...(job && recommendedCourseIds.includes(selected.id) ? { recommendationJobId: job.jobId } : {}),
                    })
                  }
                >
                  {label}
                </Button>
              ))}
            </div>
          </section>
        )}

        {/* Complete 7-Domain Curriculum Specification (rendered visibly by default for parent transparency & DOM audit) */}
        <section className="min-w-0 space-y-6 rounded-2xl border bg-white p-5 shadow-sm" aria-label={SEVEN_DOMAIN_CURRICULUM.title}>
          <div className="border-b pb-4">
            <h2 className="text-xl font-bold text-slate-900">{SEVEN_DOMAIN_CURRICULUM.title}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {SEVEN_DOMAIN_CURRICULUM.policyBases.sectionTitle} · {SEVEN_DOMAIN_CURRICULUM.policyBases.subSectionTitle}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{SEVEN_DOMAIN_CURRICULUM.policyBases.overview}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {SEVEN_DOMAIN_CURRICULUM.policyBases.documents.map(doc => (
              <article key={doc.documentNumber} className="min-w-0 rounded-xl border bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">
                  {doc.title}（{doc.documentNumber}）
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {doc.issuer} · 发布/印发日期：{doc.issuedDate}［{doc.citationNumber}］
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{doc.summary}</p>
              </article>
            ))}
          </div>

          <div className="rounded-xl border bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900">
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.title}（{SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.theorist}，
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.initialYear}年，
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.initialBook}）
            </h3>
            <p className="mt-1 text-sm text-slate-700">
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.expansionPeriod}，形成八种智能：
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.intelligences.join("、")}。
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.functions.map(fn => (
                <li key={fn}>{fn}</li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-slate-700">{SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.actionResearchNote}</p>
          </div>

          <div className="rounded-xl border p-4">
            <h3 className="font-semibold text-slate-900">{SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.sectionTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.summary}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.policyRationale}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.legacyRetainedMappings.map(item => (
                <span key={item.targetModule} className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-800">
                  原“{item.legacyName}” → {item.targetDimensionTitle}
                </span>
              ))}
              {SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.addedDimensions.map(item => (
                <span key={item.module} className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
                  新增：{item.title}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900">
              {SEVEN_DOMAIN_CURRICULUM.table1.sectionTitle} — {SEVEN_DOMAIN_CURRICULUM.table1.title}
            </h3>
            <p className="text-sm text-slate-700">{SEVEN_DOMAIN_CURRICULUM.table1.note}</p>

            {/* Mobile stacked Table 1 cards to prevent horizontal overflow at 390px */}
            <div className="space-y-2 md:hidden">
              {SEVEN_DOMAIN_CURRICULUM.table1.rows.map(row => (
                <div key={row.module} className="rounded-xl border bg-slate-50 p-3 text-sm">
                  <p className="font-semibold text-slate-900">{row.dimensionLabel}</p>
                  <p className="mt-1 text-slate-700">对应大纲方面：{row.outlineAspect}</p>
                  <p className="mt-1 text-slate-600">对应多元智能：{row.multipleIntelligences}</p>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="border-b px-4 py-2.5 font-semibold">七元课程</th>
                    <th className="border-b px-4 py-2.5 font-semibold">对应《托育机构保育指导大纲（试行）》方面</th>
                    <th className="border-b px-4 py-2.5 font-semibold">对应多元智能</th>
                  </tr>
                </thead>
                <tbody>
                  {SEVEN_DOMAIN_CURRICULUM.table1.rows.map(row => (
                    <tr key={row.module} className="border-b last:border-b-0">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{row.dimensionLabel}</td>
                      <td className="px-4 py-2.5 text-slate-700">{row.outlineAspect}</td>
                      <td className="px-4 py-2.5 text-slate-700">{row.multipleIntelligences}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900">七大课程维度详述与推荐书目、参考链接</h3>
            {SEVEN_DOMAIN_CURRICULUM.dimensions.map(dim => (
              <article key={dim.module} className="min-w-0 rounded-xl border bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-slate-900">{dim.sectionHeading}</h4>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                    多元智能：{dim.multipleIntelligencesDisplay}
                  </span>
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs text-slate-700">
                    对应大纲：{dim.outlineAspect}
                  </span>
                  {dim.subModuleLegacyLabel && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800">{dim.subModuleLegacyLabel}</span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{dim.intro}</p>
                {dim.boundaryNote && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">{dim.boundaryNote}</p>
                )}

                <ol className="mt-3 space-y-2 text-sm text-slate-700">
                  {dim.subItems.map(item => (
                    <li key={item.number} className="rounded-lg bg-white p-3">
                      <span className="font-semibold text-slate-900">
                        {item.number}. {item.title}：
                      </span>
                      <span>{item.details}</span>
                      {item.boundaryNote && <span className="ml-1 text-xs text-amber-800">（{item.boundaryNote}）</span>}
                    </li>
                  ))}
                </ol>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="min-w-0 rounded-lg bg-white p-3 text-sm">
                    <p className="font-semibold text-slate-900">参考书目</p>
                    <ul className="mt-1.5 space-y-1 text-slate-700">
                      {dim.books.map(book => (
                        <li key={`${book.index}-${book.title}`}>
                          {book.index}. {book.title} {book.authors}，{book.publisher}
                          {book.note ? `（${book.note}）` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="min-w-0 rounded-lg bg-white p-3 text-sm">
                    <p className="font-semibold text-slate-900">政策、MOOC与文献参考链接</p>
                    <ul className="mt-1.5 space-y-1.5 text-slate-700">
                      {dim.externalLinks.map(link => {
                        const safeHref = safeExternalUrl(link.url);
                        return (
                          <li key={`${link.title}-${link.url}`} className="min-w-0">
                            <span className="font-medium">{link.title}：</span>
                            {safeHref ? (
                              <a
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 break-all text-indigo-700 underline"
                              >
                                {safeHref}
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              </a>
                            ) : (
                              <span className="break-all text-slate-500">{link.url}</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>

                {dim.videoLinks.length > 0 && (
                  <div className="mt-3 min-w-0 rounded-lg bg-white p-3 text-sm">
                    <p className="font-semibold text-slate-900">B站课程与参考视频</p>
                    <ul className="mt-2 space-y-2">
                      {dim.videoLinks.map(video => {
                        const canonicalHref = safeBilibiliUrl(video.canonicalUrl) ?? safeExternalUrl(video.canonicalUrl);
                        const shortHref = safeExternalUrl(video.shortUrl);
                        return (
                          <li key={video.bvid} className="min-w-0 rounded-lg border p-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-slate-900">{video.title}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                  video.recommendable ? "bg-emerald-50 text-emerald-700" : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {video.recommendable ? "已核验 · 可参与智能推荐" : "仅参考展示 · 不进入智能推荐"}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              作者：{video.author} · {duration(video.durationSeconds)} · {video.recommendationNote}
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                              {canonicalHref && (
                                <a
                                  href={canonicalHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 break-all text-indigo-700 underline"
                                >
                                  {canonicalHref}
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                </a>
                              )}
                              {shortHref && (
                                <a
                                  href={shortHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 break-all text-slate-600 underline"
                                >
                                  {shortHref}
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                </a>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="rounded-xl border bg-slate-50 p-4">
            <h3 className="text-base font-bold text-slate-900">{SEVEN_DOMAIN_CURRICULUM.implementationRules.sectionTitle}</h3>
            <p className="mt-1 text-sm text-slate-700">{SEVEN_DOMAIN_CURRICULUM.implementationRules.intro}</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold text-slate-900">1. 四项基本原则</p>
                <ul className="mt-1.5 space-y-1 text-slate-700">
                  {SEVEN_DOMAIN_CURRICULUM.implementationRules.principles.map(p => (
                    <li key={p.name}>
                      <span className="font-medium text-slate-900">{p.name}</span>：{p.operationalization}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold text-slate-900">2. 三个年龄段分段落实</p>
                <p className="mt-1.5 text-slate-700">{SEVEN_DOMAIN_CURRICULUM.implementationRules.ageStageRule.summary}</p>
                <p className="mt-1 text-slate-700">{SEVEN_DOMAIN_CURRICULUM.implementationRules.ageStageRule.mixedAgeRule}</p>
              </div>
              <div className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold text-slate-900">3. 游戏化与一日生活渗透</p>
                <p className="mt-1.5 text-slate-700">{SEVEN_DOMAIN_CURRICULUM.implementationRules.playAndDailyLifeRule}</p>
              </div>
              <div className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold text-slate-900">
                  4. 师资配置与成长记录（{SEVEN_DOMAIN_CURRICULUM.implementationRules.teacherRatioAndGrowthRecord.standardBasis}）
                </p>
                <p className="mt-1.5 text-slate-700">
                  {SEVEN_DOMAIN_CURRICULUM.implementationRules.teacherRatioAndGrowthRecord.ratios
                    .map(r => `${r.classType} ${r.ratio}`)
                    .join("、")}
                </p>
                <p className="mt-1 text-slate-700">
                  {SEVEN_DOMAIN_CURRICULUM.implementationRules.teacherRatioAndGrowthRecord.growthRecordRule}
                </p>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">三条禁止项</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {SEVEN_DOMAIN_CURRICULUM.implementationRules.prohibitions.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border p-4">
            <h3 className="text-base font-bold text-slate-900">{SEVEN_DOMAIN_CURRICULUM.referencesSection.sectionTitle}</h3>
            <p className="mt-1 text-sm text-slate-700">{SEVEN_DOMAIN_CURRICULUM.referencesSection.intro}</p>
            <p className="mt-1 text-xs text-slate-500">
              统一访问日期：{SEVEN_DOMAIN_CURRICULUM.referencesSection.unifiedAccessDate}
            </p>
            <ol className="mt-3 space-y-2 text-sm text-slate-700">
              {SEVEN_DOMAIN_CURRICULUM.referencesSection.references.map(ref => {
                const safeHref = safeExternalUrl(ref.url);
                return (
                  <li key={ref.number} className="min-w-0 rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-900">
                      [{ref.number}] {ref.citationText}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      发布日期：{ref.publishedDate} · 访问日期：{SEVEN_DOMAIN_CURRICULUM.referencesSection.unifiedAccessDate}
                      {ref.note ? ` · ${ref.note}` : ""}
                    </p>
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 break-all text-xs text-indigo-700 underline"
                      >
                        {safeHref}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="mt-1 block break-all text-xs text-slate-500">{ref.url}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      </div>
    </RolePageShell>
  );
}
