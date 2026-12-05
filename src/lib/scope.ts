export type ScopeLink = {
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

export type ScopeSummary = {
  label: string;
  subjectNames: string[];
  chapterNames: string[];
  topicCount: number;
  chapterCount: number;
  subjectCount: number;
};

export function primarySubject(links: ScopeLink[]): {
  id: string;
  name: string;
} {
  const subjects = new Map<string, string>();
  for (const link of links) {
    const subject = link.topic.chapter.subject;
    subjects.set(subject.id, subject.name);
  }

  const list = [...subjects.entries()];
  if (list.length === 1) return { id: list[0][0], name: list[0][1] };
  if (list.length === 0) return { id: "general", name: "General" };
  return { id: "mixed", name: "Multiple subjects" };
}

export function summarizeScope(links: ScopeLink[]): ScopeSummary {
  const topicNames = new Map<string, string>();
  const chapterNames = new Map<string, string>();
  const subjectNames = new Map<string, string>();

  for (const link of links) {
    const { topic } = link;
    const { chapter } = topic;
    const { subject } = chapter;

    topicNames.set(topic.id, topic.name);
    chapterNames.set(chapter.id, chapter.name);
    subjectNames.set(subject.id, subject.name);
  }

  const topics = [...topicNames.values()];
  const chapters = [...chapterNames.values()];
  const subjects = [...subjectNames.values()];

  let label = "No topics";
  if (topics.length === 1) {
    label = topics[0];
  } else if (topics.length > 1 && chapters.length === 1) {
    label = `${subjects[0]} · ${chapters[0]} · ${topics.length} topics`;
  } else if (topics.length > 1 && subjects.length === 1) {
    label = `${subjects[0]} · ${chapters.length} chapters · ${topics.length} topics`;
  } else if (topics.length > 1) {
    label = `${subjects.length} subjects · ${chapters.length} chapters`;
  }

  return {
    label,
    subjectNames: subjects,
    chapterNames: chapters,
    topicCount: topics.length,
    chapterCount: chapters.length,
    subjectCount: subjects.length,
  };
}
