import { db } from "@/lib/db";

export type SubjectPerformance = {
  id: string;
  name: string;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  questionCount: number;
  testCount: number;
  chapterCount: number;
};

export type ChapterPerformance = {
  id: string;
  name: string;
  subjectId: string;
  subjectName: string;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  questionCount: number;
  testCount: number;
};

export type TopicPerformance = {
  id: string;
  name: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  questionCount: number;
  testCount: number;
};

export type StudentPerformance = {
  subjects: SubjectPerformance[];
  chapters: ChapterPerformance[];
  topics: TopicPerformance[];
  gradedAttemptCount: number;
  totalAwarded: number;
  totalMax: number;
};

type PerformanceAnswer = {
  questionId: string;
  marksAwarded: number;
};

export type PerformanceAttempt = {
  testId: string;
  answers: PerformanceAnswer[];
  test: {
    questions: {
      questionId: string;
      marks: number | null;
      question: {
        marks: number;
        topic: {
          id: string;
          name: string;
          chapter: {
            id: string;
            name: string;
            subject: { id: string; name: string };
          };
        };
      };
    }[];
  };
};

type Bucket = {
  awarded: number;
  maxMarks: number;
  questionCount: number;
  testIds: Set<string>;
};

type SubjectBucket = Bucket & {
  name: string;
  chapterIds: Set<string>;
};

type ChapterBucket = Bucket & {
  name: string;
  subjectId: string;
  subjectName: string;
};

type TopicBucket = Bucket & {
  name: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
};

function percentage(awarded: number, maxMarks: number) {
  if (maxMarks <= 0) return null;
  return Math.round((awarded / maxMarks) * 100);
}

function emptyBucket(): Bucket {
  return {
    awarded: 0,
    maxMarks: 0,
    questionCount: 0,
    testIds: new Set<string>(),
  };
}

export function aggregateStudentPerformance(
  attempts: PerformanceAttempt[],
): StudentPerformance {
  const subjects = new Map<string, SubjectBucket>();
  const chapters = new Map<string, ChapterBucket>();
  const topics = new Map<string, TopicBucket>();

  for (const attempt of attempts) {
    const answersByQuestion = new Map(
      attempt.answers.map((answer) => [answer.questionId, answer]),
    );

    for (const testQuestion of attempt.test.questions) {
      const answer = answersByQuestion.get(testQuestion.questionId);
      if (!answer) continue;

      const maxMarks = testQuestion.marks ?? testQuestion.question.marks;
      if (!Number.isFinite(maxMarks) || maxMarks <= 0) continue;

      const awarded = Math.max(0, Math.min(maxMarks, answer.marksAwarded));
      const topic = testQuestion.question.topic;
      const chapter = topic.chapter;
      const subject = chapter.subject;

      let subjectBucket = subjects.get(subject.id);
      if (!subjectBucket) {
        subjectBucket = {
          ...emptyBucket(),
          name: subject.name,
          chapterIds: new Set<string>(),
        };
        subjects.set(subject.id, subjectBucket);
      }
      subjectBucket.awarded += awarded;
      subjectBucket.maxMarks += maxMarks;
      subjectBucket.questionCount += 1;
      subjectBucket.testIds.add(attempt.testId);
      subjectBucket.chapterIds.add(chapter.id);

      let chapterBucket = chapters.get(chapter.id);
      if (!chapterBucket) {
        chapterBucket = {
          ...emptyBucket(),
          name: chapter.name,
          subjectId: subject.id,
          subjectName: subject.name,
        };
        chapters.set(chapter.id, chapterBucket);
      }
      chapterBucket.awarded += awarded;
      chapterBucket.maxMarks += maxMarks;
      chapterBucket.questionCount += 1;
      chapterBucket.testIds.add(attempt.testId);

      let topicBucket = topics.get(topic.id);
      if (!topicBucket) {
        topicBucket = {
          ...emptyBucket(),
          name: topic.name,
          subjectId: subject.id,
          subjectName: subject.name,
          chapterId: chapter.id,
          chapterName: chapter.name,
        };
        topics.set(topic.id, topicBucket);
      }
      topicBucket.awarded += awarded;
      topicBucket.maxMarks += maxMarks;
      topicBucket.questionCount += 1;
      topicBucket.testIds.add(attempt.testId);
    }
  }

  const subjectRows = [...subjects.entries()]
    .map(([id, bucket]) => ({
      id,
      name: bucket.name,
      awarded: bucket.awarded,
      maxMarks: bucket.maxMarks,
      percentage: percentage(bucket.awarded, bucket.maxMarks),
      questionCount: bucket.questionCount,
      testCount: bucket.testIds.size,
      chapterCount: bucket.chapterIds.size,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));

  const chapterRows = [...chapters.entries()]
    .map(([id, bucket]) => ({
      id,
      name: bucket.name,
      subjectId: bucket.subjectId,
      subjectName: bucket.subjectName,
      awarded: bucket.awarded,
      maxMarks: bucket.maxMarks,
      percentage: percentage(bucket.awarded, bucket.maxMarks),
      questionCount: bucket.questionCount,
      testCount: bucket.testIds.size,
    }))
    .sort(
      (left, right) =>
        left.subjectName.localeCompare(right.subjectName) ||
        left.name.localeCompare(right.name),
    );

  const topicRows = [...topics.entries()]
    .map(([id, bucket]) => ({
      id,
      name: bucket.name,
      subjectId: bucket.subjectId,
      subjectName: bucket.subjectName,
      chapterId: bucket.chapterId,
      chapterName: bucket.chapterName,
      awarded: bucket.awarded,
      maxMarks: bucket.maxMarks,
      percentage: percentage(bucket.awarded, bucket.maxMarks),
      questionCount: bucket.questionCount,
      testCount: bucket.testIds.size,
    }))
    .sort(
      (left, right) =>
        left.subjectName.localeCompare(right.subjectName) ||
        left.chapterName.localeCompare(right.chapterName) ||
        left.name.localeCompare(right.name),
    );

  const totalAwarded = subjectRows.reduce((sum, row) => sum + row.awarded, 0);
  const totalMax = subjectRows.reduce((sum, row) => sum + row.maxMarks, 0);

  return {
    subjects: subjectRows,
    chapters: chapterRows,
    topics: topicRows,
    gradedAttemptCount: attempts.length,
    totalAwarded,
    totalMax,
  };
}

export async function getStudentPerformance(
  studentId: string,
): Promise<StudentPerformance> {
  const attempts = await db.attempt.findMany({
    where: { studentId, status: "graded" },
    select: {
      testId: true,
      answers: {
        select: { questionId: true, marksAwarded: true },
      },
      test: {
        select: {
          questions: {
            select: {
              questionId: true,
              marks: true,
              question: {
                select: {
                  marks: true,
                  topic: {
                    select: {
                      id: true,
                      name: true,
                      chapter: {
                        select: {
                          id: true,
                          name: true,
                          subject: { select: { id: true, name: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return aggregateStudentPerformance(attempts);
}
