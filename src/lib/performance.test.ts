import { describe, expect, it } from "vitest";
import {
  aggregateStudentPerformance,
  type PerformanceAttempt,
} from "./performance";

const math = { id: "subject-math", name: "Mathematics" };
const science = { id: "subject-science", name: "Science" };

const algebra = { id: "chapter-algebra", name: "Algebra", subject: math };
const geometry = { id: "chapter-geometry", name: "Geometry", subject: math };
const physics = { id: "chapter-physics", name: "Physics", subject: science };

const linear = {
  id: "topic-linear",
  name: "Linear Equations",
  chapter: algebra,
};
const triangles = {
  id: "topic-triangles",
  name: "Triangles",
  chapter: geometry,
};
const motion = { id: "topic-motion", name: "Motion", chapter: physics };

function question(
  id: string,
  marks: number,
  topic: typeof linear | typeof triangles | typeof motion,
) {
  return {
    questionId: id,
    marks: null,
    question: { marks, topic },
  };
}

function answer(questionId: string, marksAwarded: number) {
  return { questionId, marksAwarded };
}

describe("aggregateStudentPerformance", () => {
  it("aggregates marks by subject, chapter and topic", () => {
    const attempts: PerformanceAttempt[] = [
      {
        testId: "test-1",
        answers: [answer("q1", 2), answer("q2", 0), answer("q3", 1)],
        test: {
          questions: [
            question("q1", 2, linear),
            question("q2", 2, linear),
            question("q3", 1, motion),
          ],
        },
      },
      {
        testId: "test-2",
        answers: [answer("q1", 1), answer("q4", 2)],
        test: {
          questions: [
            { ...question("q1", 2, linear), marks: 3 },
            question("q4", 4, triangles),
          ],
        },
      },
    ];

    const result = aggregateStudentPerformance(attempts);

    expect(result.gradedAttemptCount).toBe(2);
    expect(result.totalAwarded).toBe(6);
    expect(result.totalMax).toBe(12);

    expect(result.subjects).toEqual([
      {
        id: "subject-math",
        name: "Mathematics",
        awarded: 5,
        maxMarks: 11,
        percentage: 45,
        questionCount: 4,
        testCount: 2,
        chapterCount: 2,
      },
      {
        id: "subject-science",
        name: "Science",
        awarded: 1,
        maxMarks: 1,
        percentage: 100,
        questionCount: 1,
        testCount: 1,
        chapterCount: 1,
      },
    ]);

    expect(result.chapters).toEqual([
      {
        id: "chapter-algebra",
        name: "Algebra",
        subjectId: "subject-math",
        subjectName: "Mathematics",
        awarded: 3,
        maxMarks: 7,
        percentage: 43,
        questionCount: 3,
        testCount: 2,
      },
      {
        id: "chapter-geometry",
        name: "Geometry",
        subjectId: "subject-math",
        subjectName: "Mathematics",
        awarded: 2,
        maxMarks: 4,
        percentage: 50,
        questionCount: 1,
        testCount: 1,
      },
      {
        id: "chapter-physics",
        name: "Physics",
        subjectId: "subject-science",
        subjectName: "Science",
        awarded: 1,
        maxMarks: 1,
        percentage: 100,
        questionCount: 1,
        testCount: 1,
      },
    ]);

    expect(result.topics).toEqual([
      {
        id: "topic-linear",
        name: "Linear Equations",
        subjectId: "subject-math",
        subjectName: "Mathematics",
        chapterId: "chapter-algebra",
        chapterName: "Algebra",
        awarded: 3,
        maxMarks: 7,
        percentage: 43,
        questionCount: 3,
        testCount: 2,
      },
      {
        id: "topic-triangles",
        name: "Triangles",
        subjectId: "subject-math",
        subjectName: "Mathematics",
        chapterId: "chapter-geometry",
        chapterName: "Geometry",
        awarded: 2,
        maxMarks: 4,
        percentage: 50,
        questionCount: 1,
        testCount: 1,
      },
      {
        id: "topic-motion",
        name: "Motion",
        subjectId: "subject-science",
        subjectName: "Science",
        chapterId: "chapter-physics",
        chapterName: "Physics",
        awarded: 1,
        maxMarks: 1,
        percentage: 100,
        questionCount: 1,
        testCount: 1,
      },
    ]);
  });

  it("uses the test question marks override and clamps awarded marks", () => {
    const attempts: PerformanceAttempt[] = [
      {
        testId: "test-1",
        answers: [answer("q1", 5)],
        test: {
          questions: [{ ...question("q1", 2, linear), marks: 3 }],
        },
      },
    ];

    const result = aggregateStudentPerformance(attempts);

    expect(result.subjects[0]).toMatchObject({
      awarded: 3,
      maxMarks: 3,
      percentage: 100,
    });
  });

  it("ignores unanswered questions and questions with no marks", () => {
    const attempts: PerformanceAttempt[] = [
      {
        testId: "test-1",
        answers: [answer("q2", 1)],
        test: {
          questions: [
            question("q1", 2, linear),
            question("q2", 0, linear),
          ],
        },
      },
    ];

    const result = aggregateStudentPerformance(attempts);

    expect(result.subjects).toEqual([]);
    expect(result.chapters).toEqual([]);
    expect(result.topics).toEqual([]);
    expect(result.totalAwarded).toBe(0);
    expect(result.totalMax).toBe(0);
  });
});
