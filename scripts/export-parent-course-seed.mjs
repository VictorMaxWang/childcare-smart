import {
  CARE_COURSES,
  COURSE_CATALOG_VERSION,
  safeBilibiliUrl,
  safeExternalUrl,
} from "../lib/courses/catalog.ts";

// 只输出公开课程元数据，不读取环境文件、账号或数据库；可交给独立管理身份导入。
const literal = (value) => `CONVERT(0x${Buffer.from(value, "utf8").toString("hex")} USING utf8mb4)`;

for (const course of CARE_COURSES) {
  if (course.recommendable) {
    if (
      !course.video ||
      !safeBilibiliUrl(course.video.url) ||
      !Number.isInteger(course.video.durationSeconds) ||
      course.video.durationSeconds <= 0
    ) {
      throw new Error(`Invalid recommendable course video: ${course.id}`);
    }
  } else if (course.video && !safeBilibiliUrl(course.video.url)) {
    throw new Error(`Invalid course video source: ${course.id}`);
  }

  for (const refVideo of course.referenceVideos ?? []) {
    if (!safeExternalUrl(refVideo.shortUrl) || !safeBilibiliUrl(refVideo.canonicalUrl)) {
      throw new Error(`Invalid reference video link in ${course.id}: ${refVideo.bvid}`);
    }
  }

  for (const refLink of course.referenceLinks ?? []) {
    if (!safeExternalUrl(refLink.url)) {
      throw new Error(`Invalid reference external link in ${course.id}: ${refLink.url}`);
    }
  }

  console.log(
    `INSERT INTO parent_course_catalog (course_id,catalog_version,course_json) VALUES (${literal(course.id)},${literal(COURSE_CATALOG_VERSION)},${literal(JSON.stringify(course))}) ON DUPLICATE KEY UPDATE catalog_version=VALUES(catalog_version),course_json=VALUES(course_json);`,
  );
}
