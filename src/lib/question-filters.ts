import type { Prisma } from "@prisma/client";

export type QuestionFilterParams = {
  classId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  type?: string;
  difficulty?: string;
  priority?: string;
  syllabus?: string;
  q?: string;
};

export function questionFilterWhere(
  params: QuestionFilterParams,
): Prisma.QuestionWhereInput {
  return {
    ...(params.topicId
      ? { topicId: params.topicId }
      : params.chapterId
        ? { topic: { chapterId: params.chapterId } }
        : params.subjectId
          ? { topic: { chapter: { subjectId: params.subjectId } } }
          : params.classId
            ? { topic: { chapter: { subject: { classId: params.classId } } } }
            : {}),
    ...(params.type ? { type: params.type } : {}),
    ...(params.difficulty ? { difficulty: params.difficulty } : {}),
    ...(params.priority ? { priority: params.priority } : {}),
    ...(params.syllabus ? { syllabus: params.syllabus } : {}),
    ...(params.q
      ? {
          OR: [
            { prompt: { contains: params.q } },
            { promptUrdu: { contains: params.q } },
          ],
        }
      : {}),
  };
}

export function hasQuestionFilters(params: QuestionFilterParams) {
  return Boolean(
    params.classId ||
      params.subjectId ||
      params.chapterId ||
      params.topicId ||
      params.type ||
      params.difficulty ||
      params.priority ||
      params.syllabus ||
      params.q,
  );
}
