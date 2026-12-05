import {
  DIFFICULTIES,
  QUESTION_TYPES,
  type Difficulty,
  type QuestionType,
} from "@/lib/difficulty";

export type PoolQuestion = {
  id: string;
  type: string;
  difficulty: string;
  marks: number;
};

export type DifficultyCounts = Record<Difficulty, number>;

export type SelectionResult<T extends PoolQuestion> = {
  selected: T[];
  shortages: Partial<Record<Difficulty, number>>;
};

function shuffle<T>(items: T[], random: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectByDifficulty<T extends PoolQuestion>({
  pool,
  counts,
  types,
  excludeIds = new Set<string>(),
  random = Math.random,
}: {
  pool: T[];
  counts: DifficultyCounts;
  types?: string[];
  excludeIds?: Set<string>;
  random?: () => number;
}): SelectionResult<T> {
  const selected: T[] = [];
  const shortages: Partial<Record<Difficulty, number>> = {};

  const eligible = pool.filter(
    (question) =>
      !excludeIds.has(question.id) &&
      (!types || types.length === 0 || types.includes(question.type)),
  );

  (Object.keys(counts) as Difficulty[]).forEach((difficulty) => {
    const wanted = Math.max(0, Math.floor(counts[difficulty] ?? 0));
    if (wanted === 0) return;

    const matches = shuffle(
      eligible.filter((question) => question.difficulty === difficulty),
      random,
    );
    const picked = matches.slice(0, wanted);
    selected.push(...picked);

    if (picked.length < wanted) {
      shortages[difficulty] = wanted - picked.length;
    }
  });

  return { selected: shuffle(selected, random), shortages };
}

export type TypeCounts = Partial<Record<QuestionType, number>>;

export type MixSelectionResult<T extends PoolQuestion> = {
  selected: T[];
  shortages: Partial<Record<QuestionType, number>>;
  difficultyTargets: DifficultyCounts;
};

function emptyDifficultyCounts(): DifficultyCounts {
  return { easy: 0, moderate: 0, difficult: 0 };
}

function normalizeCount(value: number | undefined) {
  return Math.max(0, Math.floor(value ?? 0));
}

function scaleDifficultyCounts(
  counts: DifficultyCounts,
  total: number,
): DifficultyCounts {
  const sum = DIFFICULTIES.reduce(
    (result, difficulty) => result + counts[difficulty],
    0,
  );
  if (total <= 0 || sum <= 0) return emptyDifficultyCounts();
  if (sum === total) return { ...counts };

  const shares = DIFFICULTIES.map((difficulty, order) => {
    const exact = (counts[difficulty] * total) / sum;
    return {
      difficulty,
      order,
      count: Math.floor(exact),
      fraction: exact - Math.floor(exact),
    };
  });
  let remaining =
    total - shares.reduce((result, share) => result + share.count, 0);

  shares
    .slice()
    .sort((a, b) => b.fraction - a.fraction || a.order - b.order)
    .forEach((share) => {
      if (remaining <= 0) return;
      share.count += 1;
      remaining -= 1;
    });

  return shares.reduce((result, share) => {
    result[share.difficulty] = share.count;
    return result;
  }, emptyDifficultyCounts());
}

/**
 * Picks a test with exact question-type totals and a difficulty mix that is as
 * close as the available bank allows. Difficulty counts are treated as relative
 * weights when their total differs from the requested number of questions.
 */
export function selectByTypeAndDifficulty<T extends PoolQuestion>({
  pool,
  typeCounts,
  difficultyCounts,
  excludeIds = new Set<string>(),
  random = Math.random,
}: {
  pool: T[];
  typeCounts: TypeCounts;
  difficultyCounts: DifficultyCounts;
  excludeIds?: Set<string>;
  random?: () => number;
}): MixSelectionResult<T> {
  const requestedTypes = QUESTION_TYPES.map((type) => ({
    type,
    count: normalizeCount(typeCounts[type]),
  })).filter((item) => item.count > 0);

  const totalWanted = requestedTypes.reduce(
    (result, item) => result + item.count,
    0,
  );
  if (totalWanted === 0) {
    return {
      selected: [],
      shortages: {},
      difficultyTargets: emptyDifficultyCounts(),
    };
  }

  const normalizedDifficulty = DIFFICULTIES.reduce((result, difficulty) => {
    result[difficulty] = normalizeCount(difficultyCounts[difficulty]);
    return result;
  }, emptyDifficultyCounts());

  // With no difficulty preference, spread the test as evenly as possible.
  const difficultyTotal = DIFFICULTIES.reduce(
    (result, difficulty) => result + normalizedDifficulty[difficulty],
    0,
  );
  const difficultyTargets =
    difficultyTotal === 0
      ? scaleDifficultyCounts(
          { easy: 1, moderate: 1, difficult: 1 },
          totalWanted,
        )
      : scaleDifficultyCounts(normalizedDifficulty, totalWanted);

  const eligible = pool.filter((question) => !excludeIds.has(question.id));
  const cells = QUESTION_TYPES.reduce(
    (result, type) => {
      result[type] = DIFFICULTIES.reduce(
        (byDifficulty, difficulty) => {
          byDifficulty[difficulty] = shuffle(
            eligible.filter(
              (question) =>
                question.type === type && question.difficulty === difficulty,
            ),
            random,
          );
          return byDifficulty;
        },
        {} as Record<Difficulty, T[]>,
      );
      return result;
    },
    {} as Record<QuestionType, Record<Difficulty, T[]>>,
  );

  const typeCountMap = QUESTION_TYPES.reduce((result, type) => {
    result[type] = normalizeCount(typeCounts[type]);
    return result;
  }, {} as Record<QuestionType, number>);

  const allocation = QUESTION_TYPES.reduce((result, type) => {
    result[type] = emptyDifficultyCounts();
    return result;
  }, {} as Record<QuestionType, DifficultyCounts>);

  const rowRemaining = { ...typeCountMap };
  const columnRemaining = { ...difficultyTargets };
  const fractions: {
    type: QuestionType;
    difficulty: Difficulty;
    fraction: number;
    order: number;
  }[] = [];
  let allocated = 0;
  let order = 0;

  for (const { type, count } of requestedTypes) {
    for (const difficulty of DIFFICULTIES) {
      const exact = (count * difficultyTargets[difficulty]) / totalWanted;
      const base = Math.floor(exact);
      allocation[type][difficulty] = base;
      allocated += base;
      rowRemaining[type] -= base;
      columnRemaining[difficulty] -= base;
      fractions.push({
        type,
        difficulty,
        fraction: exact - base,
        order: order++,
      });
    }
  }

  let remaining = totalWanted - allocated;
  fractions
    .slice()
    .sort((a, b) => b.fraction - a.fraction || a.order - b.order)
    .forEach((fraction) => {
      if (remaining <= 0) return;
      if (
        rowRemaining[fraction.type] <= 0 ||
        columnRemaining[fraction.difficulty] <= 0
      ) {
        return;
      }
      allocation[fraction.type][fraction.difficulty] += 1;
      rowRemaining[fraction.type] -= 1;
      columnRemaining[fraction.difficulty] -= 1;
      remaining -= 1;
    });

  const taken = QUESTION_TYPES.reduce((result, type) => {
    result[type] = emptyDifficultyCounts();
    return result;
  }, {} as Record<QuestionType, DifficultyCounts>);
  const assignedByDifficulty = emptyDifficultyCounts();

  // Reserve the proportional difficulty slots that actually exist in the bank.
  for (const { type } of requestedTypes) {
    for (const difficulty of DIFFICULTIES) {
      const wanted = allocation[type][difficulty];
      const available = cells[type][difficulty].length;
      const take = Math.min(wanted, available);
      taken[type][difficulty] = take;
      assignedByDifficulty[difficulty] += take;
    }
  }

  // If the requested difficulty mix is impossible for a type, keep the type
  // total intact by filling from other difficulty levels first. This matters
  // for banks where, for example, every short answer is "moderate".
  for (const { type, count } of requestedTypes) {
    let deficit =
      count -
      DIFFICULTIES.reduce(
        (result, difficulty) => result + taken[type][difficulty],
        0,
      );

    while (deficit > 0) {
      let bestDifficulty: Difficulty | null = null;
      let bestScore = -Infinity;
      let bestAvailable = 0;

      for (const difficulty of DIFFICULTIES) {
        const available =
          cells[type][difficulty].length - taken[type][difficulty];
        if (available <= 0) continue;

        const score =
          difficultyTargets[difficulty] - assignedByDifficulty[difficulty];
        if (
          score > bestScore ||
          (score === bestScore && available > bestAvailable)
        ) {
          bestDifficulty = difficulty;
          bestScore = score;
          bestAvailable = available;
        }
      }

      if (bestDifficulty === null) break;
      taken[type][bestDifficulty] += 1;
      assignedByDifficulty[bestDifficulty] += 1;
      deficit -= 1;
    }
  }

  // The first pass can leave easy questions unused when a type only exists at
  // one difficulty (for example, every short answer is "moderate"). Move
  // questions between difficulties within a type whenever that gets the
  // overall mix closer to the requested target.
  const deviation = () =>
    DIFFICULTIES.reduce(
      (total, difficulty) =>
        total +
        Math.abs(
          assignedByDifficulty[difficulty] - difficultyTargets[difficulty],
        ),
      0,
    );

  let improved = true;
  let passes = 0;
  const maxPasses = totalWanted * 2 + DIFFICULTIES.length;

  while (improved && passes < maxPasses) {
    improved = false;
    passes += 1;

    for (const { type } of requestedTypes) {
      for (const from of DIFFICULTIES) {
        if (taken[type][from] <= 0) continue;

        for (const to of DIFFICULTIES) {
          if (from === to) continue;
          if (cells[type][to].length - taken[type][to] <= 0) continue;

          const before = deviation();
          assignedByDifficulty[from] -= 1;
          assignedByDifficulty[to] += 1;
          const after = deviation();

          if (after < before) {
            taken[type][from] -= 1;
            taken[type][to] += 1;
            improved = true;
          } else {
            assignedByDifficulty[from] += 1;
            assignedByDifficulty[to] -= 1;
          }

          if (improved) break;
        }

        if (improved) break;
      }

      if (improved) break;
    }
  }

  const selected: T[] = [];
  const shortages: Partial<Record<QuestionType, number>> = {};

  for (const { type, count } of requestedTypes) {
    let picked = 0;
    for (const difficulty of DIFFICULTIES) {
      const take = taken[type][difficulty];
      if (take <= 0) continue;
      selected.push(...cells[type][difficulty].slice(0, take));
      picked += take;
    }
    if (picked < count) shortages[type] = count - picked;
  }

  return {
    selected: shuffle(selected, random),
    shortages,
    difficultyTargets,
  };
}
