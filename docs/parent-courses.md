# 家长七元课程与智慧推荐

家长入口为 `/parent/courses`，全面采用 **0—3岁托育七元课程体系**（`SEVEN_DOMAIN_CURRICULUM`，`COURSE_CATALOG_VERSION = "care-seven-domains-20261206-v1"`）。体系依据国家卫生健康委《托育机构保育指导大纲（试行）》（国卫人口发〔2021〕2号）与国家卫生健康委办公厅《婴幼儿早期发展服务指南（试行）》（国卫办妇幼函〔2024〕467号）确定发展目标与7—12、13—24、25—36个月分段要求，依据加德纳多元智能理论组织活动路径；与原“三元课程”的关系方面，原“三元课程”不再作为顶层分类，原营养、心理、体育内容分别保留并归入“营养与食育”“情绪心理与社会性”“运动与健康”三个维度，并补齐“认知探索”“语言与多元启蒙”“艺术审美与表现”“生活保育与习惯养成”四个维度。

20 个原创微课（`CARE_COURSES` v2）按表1顺序覆盖全部7个维度：1 运动与健康、2 营养与食育、3 情绪心理与社会性、4 认知探索、5 语言与多元启蒙、6 艺术审美与表现、7 生活保育与习惯养成，包含知识卡、情境自检、家庭实践与实施规范（四项基本原则、三条禁止项、师资配置 `乳儿班 1:3` / `托小班 1:5` / `托大班 1:7`、成长记录及十节参考链接与发布时间）。政策链接、文献链接与B站视频仅作外链展示与补充，不代表大学MOOC授权、专业诊断或与视频作者的合作。

## 来源、外链规范与视频分级核验（R2）

算法根据用户授权从 `newbot_agent3.0` 的 `RecommendationOptimizer.java` 及语义推荐流程适配，未复制源项目的账号、密钥、私库、课程实例、Java运行环境或桌面应用。知识卡、自检与实践文字为本项目原创；未复制 MOOC 正文或下载视频，没有使用其完整 CoursePlayer 或任意 HTML 互动执行器。

- **外链清洗与安全校验**：通过 `lib/courses/catalog.ts` 中的 `safeExternalUrl`、`safeBilibiliUrl` 与 `sanitizeExternalUrl` 统一清洗并校验外链（修正粘贴导致的空格及 `U+2011` 非标准连字符，例如 `https://pz.harvard.edu/projects/multiple-intelligence-schools` 与智慧教育平台 URL），拒绝非法协议或未授权域名。
- **可参与智能推荐的视频（`recommendable: true`，11门微课）**：仅经过公开可用性、免费状态、单P及真实时长核验且适龄适合0—3岁家长端的微课视频参与智能推荐（原保留7段视频对应9门微课：营养 `BV13X4y1u7VE` P1/P2（101/102秒）、`BV1wQ1sB9EGQ`（44秒）；心理 `BV1MT4y1i7Xn`（232秒）、`BV1vcNa68EmW/?p=1`（650秒）、`BV1S1421d77j`（134秒）；运动 `BV1Yf4y1u7c2`（63秒）、`BV1UMQiB5Eay`（41秒）；以及新增核验通过的 `0EB6S5z`/`BV14v4y137ke` 幼儿情绪管理（312秒）与 `v4EDlO9`/`BV14c411N7RL` 0—2岁语言启蒙（494秒））。
- **图文实践微课与仅参考展示视频（`recommendable: false`，9门微课 / 6条参考视频）**：9门图文与家庭实践微课不设 `course.video`；6条不适合直接作为0—3岁家长端视频推荐候选的B站视频（长时公开课 `lcOeBAT`/`BV1oL411x7En`，幼儿园大班课程 `zqnERj7`/`BV1tr3Q6xE7b`、`VhZhru3`/`BV1Sqq6Y8EKb`、`ZhnW84N`/`BV1Jb4y1X78m`，托育师培训 `C4YGwCn`/`BV1144y187pm` 及 `HjGcapk`/`BV1Xr4y157yt`）明确标注“仅参考展示 · 不进入智能推荐”，在课程页面与详情中作为参考资源展示，严格禁止进入推荐优化候选。

不将整条合集总时长当作单P时长；两门微课可引用同一视频，推荐时归为重复组，不会重复占用推荐位。

## 推荐机制

使用 MaaS GLM 从服务端授权档案的最小汇总事实选择学习目标，使用单独 embedding 模型计算语义相关与重复度；服务端通过 `selectBalancedCandidates(..., COURSE_MODULE_KEYS, 20)` 在最多20个已核验推荐候选中按七个维度轮转均衡挑选候选并穷举1–3项。视频预算为5/10/20分钟硬约束，评分包含目标覆盖、相关性、互补性、明确反馈偏好和重复惩罚。当所选维度/月龄仅提供图文实践微课而无 `recommendable` 视频候选（如认知探索、艺术审美与表现、生活保育与习惯养成等）时，服务在调用B站或MaaS之前即明确返回提示，零外部付费调用，并引导阅读微课或切换“全部七元课程”。

视频元数据与语义缓存24小时。向量模型、端点、维度或课程目录版本号变化会使派生的语义/推荐缓存自动失效重建；未知、未核验、非推荐或付费视频不参与推荐，平台412/429不绕过。推荐任务按机构、家长和儿童隔离，保存到 MySQL；同一请求幂等，同一数据条件下复用进行中或有效结果。已运行但结果未知的任务不会因刷新自动重复付费。

## 数据与部署（R3 历史兼容）

增量迁移 `supabase/sql/20261031_parent_courses.sql` 保持不变（4条 `CREATE TABLE IF NOT EXISTS`），应用账号仍仅使用常规业务 CRUD，不在 GET 中创建表。升级至七元课程目录（`COURSE_CATALOG_VERSION = "care-seven-domains-20261206-v1"`）后：

- **存量历史记录完整保留**：`parent_course_learning_events` 与 `parent_course_recommendation_jobs` 中的历史学习事件、反馈与推荐任务记录均保持完整，不删除、不覆盖、不截断；
- **派生缓存隔离与重建**：`COURSE_CATALOG_VERSION` 变更自动隔离推荐任务缓存键与 `parent_course_semantic_cache` 语义向量缓存，并按新目录重新生成派生缓存；`loadCourseCatalog()` 仅在课程 `version` 一致且 `recommendable !== false` 时采纳公共视频元数据覆盖，避免旧版本（v1）记录或非推荐课程被注入无效视频。
- 课程阅读与元数据查询不调用收费模型，只有家长主动生成推荐才启动模型请求。打开B站只记录 `opened`；自检、实践及课程反馈分别记录，不能推断站外播放完成。

公共目录种子可以离线生成，再交由独立管理账号导入；脚本不读取环境变量或凭据：

```powershell
node --import ./scripts/register-test-path-loader.mjs scripts/export-parent-course-seed.mjs > artifacts/implementation-20261031/parent-course-seed.sql
```

## 普通账号真实验收夹具与回归验证入口

`scripts/parent-courses-real-matrix.mjs` 使用正常注册、监护同意建档和园长邀请码流程，不注入数据库身份、不启动浏览器、不调用收费AI。默认只输出计划：

```powershell
node scripts/parent-courses-real-matrix.mjs --prefix=qa-care-20261031
```

在旧生产先准备同一数据集作为性能基线（只建账号、儿童和邀请，不访问新课程API）：

```powershell
node scripts/parent-courses-real-matrix.mjs --execute --setup-only --prefix=qa-care-20261031 --manifest=artifacts/implementation-20261031/real-matrix.private.json
```

候选版本部署后复用上述凭据执行普通业务验收，不增加AI费用：

```powershell
node scripts/parent-courses-real-matrix.mjs --execute --prefix=qa-care-20261031 --manifest=artifacts/implementation-20261031/real-matrix.private.json --report=artifacts/implementation-20261031/parent-courses-real-report.json
```

本地回归与七元课程 E2E 验收入口（不访问真实付费模型）：

```powershell
node --import ./scripts/register-test-path-loader.mjs --test lib/courses/optimizer.test.ts lib/server/parent-course-service.test.ts lib/navigation/primary-nav.test.ts scripts/parent-courses-real-matrix.test.mjs scripts/bugfix-recovery-real-smoke.test.mjs
$env:E2E_READ_ONLY='1'; node --import ./scripts/register-test-path-loader.mjs --test tests/e2e/parent-seven-courses/tier1-feature-coverage.test.mjs tests/e2e/parent-seven-courses/tier2-boundary-and-corners.test.mjs tests/e2e/parent-seven-courses/tier3-cross-feature-combinations.test.mjs
```

Playwright 浏览器端到端回归（含桌面 `1280x800` 与移动端 `390x844` 无横向溢出及外链 DOM 核验）：

```powershell
npx playwright test tests/e2e/parent-seven-courses/tier4-real-world-journeys.spec.ts
```

## 本地真实MySQL集成回归

`scripts/parent-courses-sql-integration.mjs` 固定连接 `127.0.0.1:13306` 的 `childcare` 隔离库，以私有凭据文件的 `app` 字段读取密码，覆盖继承的数据库配置，不能传入生产地址。先完成上述4表迁移，再执行：

```powershell
node --import ./scripts/register-test-path-loader.mjs scripts/parent-courses-sql-integration.mjs --execute --credentials-file=<私有本地凭据JSON> --report=artifacts/implementation-20261031/parent-courses-sql-integration.json
```

本地隔离MySQL集成回归覆盖并发事件与推荐意图去重、JSON幂等、预算冲突、用户/机构/儿童隔离、同秒最新反馈、模型身份与目录版本缓存隔离、撤销授权、合成结果回放、七元新维度受理及零视频维度无外部调用失败处理、任务领取与连接池重建持久化；全局 `fetch` 在发送前注入离线故障，实际AI调用与外部网络请求均为0。
