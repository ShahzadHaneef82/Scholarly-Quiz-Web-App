import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  computePValue,
  type Difficulty,
  type QuestionType,
} from "../src/lib/difficulty";

const db = new PrismaClient();

type SeedQuestion = {
  id: string;
  type: QuestionType;
  difficulty: Difficulty;
  marks: number;
  correctOption: string | null;
};

const questionBank: Record<string, SeedQuestion> = {};

async function createQuestion({
  key,
  topicId,
  type,
  prompt,
  options,
  correctOption,
  modelAnswer,
  explanation,
  marks,
  difficulty,
  difficultyLocked = false,
  createdById,
}: {
  key: string;
  topicId: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctOption?: string;
  modelAnswer?: string;
  explanation?: string;
  marks: number;
  difficulty: Difficulty;
  difficultyLocked?: boolean;
  createdById: string;
}) {
  const question = await db.question.create({
    data: {
      topicId,
      type,
      prompt,
      options: options ? JSON.stringify(options) : null,
      correctOption: correctOption ?? null,
      modelAnswer: modelAnswer ?? null,
      explanation: explanation ?? null,
      marks,
      difficulty,
      difficultyLocked,
      difficultySource: "admin",
      createdById,
    },
  });

  questionBank[key] = {
    id: question.id,
    type,
    difficulty,
    marks,
    correctOption: question.correctOption,
  };

  return question;
}

async function main() {
  console.log("Resetting demo data…");

  await db.session.deleteMany();
  await db.questionDifficultyHistory.deleteMany();
  await db.answer.deleteMany();
  await db.attempt.deleteMany();
  await db.testAssignment.deleteMany();
  await db.testQuestion.deleteMany();
  await db.test.deleteMany();
  await db.question.deleteMany();
  await db.topic.deleteMany();
  await db.chapter.deleteMany();
  await db.subject.deleteMany();
  await db.schoolClass.deleteMany();
  await db.user.deleteMany();

  console.log("Creating users and classes…");

  const admin = await db.user.create({
    data: {
      name: "Sara Ahmed",
      email: "admin@example.com",
      passwordHash: await bcrypt.hash("Admin@123", 10),
      role: "admin",
    },
  });

  const studentHash = await bcrypt.hash("Student@123", 10);

  const class9 = await db.schoolClass.create({
    data: { name: "Class 9", section: "A" },
  });
  const class10 = await db.schoolClass.create({
    data: { name: "Class 10", section: "A" },
  });

  const ayesha = await db.user.create({
    data: {
      name: "Ayesha Khan",
      email: "ayesha@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class9.id,
    },
  });
  const bilal = await db.user.create({
    data: {
      name: "Bilal Ahmed",
      email: "bilal@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class9.id,
    },
  });
  const hamza = await db.user.create({
    data: {
      name: "Hamza Ali",
      email: "hamza@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class9.id,
    },
  });
  const zara = await db.user.create({
    data: {
      name: "Zara Sheikh",
      email: "zara@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class9.id,
    },
  });
  const maryam = await db.user.create({
    data: {
      name: "Maryam Noor",
      email: "maryam@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class10.id,
    },
  });
  const usman = await db.user.create({
    data: {
      name: "Usman Tariq",
      email: "usman@example.com",
      passwordHash: studentHash,
      role: "student",
      classId: class10.id,
    },
  });

  const class9Students = [ayesha, bilal, hamza, zara];
  const class10Students = [maryam, usman];

  console.log("Building curriculum…");

  const math9 = await db.subject.create({
    data: { classId: class9.id, name: "Mathematics" },
  });
  const science9 = await db.subject.create({
    data: { classId: class9.id, name: "Science" },
  });
  const english9 = await db.subject.create({
    data: { classId: class9.id, name: "English" },
  });
  const math10 = await db.subject.create({
    data: { classId: class10.id, name: "Mathematics" },
  });
  const science10 = await db.subject.create({
    data: { classId: class10.id, name: "Science" },
  });

  const algebra9 = await db.chapter.create({
    data: { subjectId: math9.id, name: "Algebra" },
  });
  const geometry9 = await db.chapter.create({
    data: { subjectId: math9.id, name: "Geometry" },
  });
  const physics9 = await db.chapter.create({
    data: { subjectId: science9.id, name: "Physics Fundamentals" },
  });
  const biology9 = await db.chapter.create({
    data: { subjectId: science9.id, name: "Biology Basics" },
  });
  const grammar9 = await db.chapter.create({
    data: { subjectId: english9.id, name: "Grammar" },
  });
  const quadratic10 = await db.chapter.create({
    data: { subjectId: math10.id, name: "Quadratic Equations" },
  });
  const chemistry10 = await db.chapter.create({
    data: { subjectId: science10.id, name: "Chemistry" },
  });

  const linearEquations = await db.topic.create({
    data: { chapterId: algebra9.id, name: "Linear Equations" },
  });
  const polynomials = await db.topic.create({
    data: { chapterId: algebra9.id, name: "Polynomials" },
  });
  const factorisation = await db.topic.create({
    data: { chapterId: algebra9.id, name: "Factorisation" },
  });
  const triangles = await db.topic.create({
    data: { chapterId: geometry9.id, name: "Triangles" },
  });
  const circles = await db.topic.create({
    data: { chapterId: geometry9.id, name: "Circles" },
  });
  const motion = await db.topic.create({
    data: { chapterId: physics9.id, name: "Motion" },
  });
  const force = await db.topic.create({
    data: { chapterId: physics9.id, name: "Force and Laws" },
  });
  const cells = await db.topic.create({
    data: { chapterId: biology9.id, name: "Cell Structure" },
  });
  const tenses = await db.topic.create({
    data: { chapterId: grammar9.id, name: "Tenses" },
  });
  const partsOfSpeech = await db.topic.create({
    data: { chapterId: grammar9.id, name: "Parts of Speech" },
  });
  const solvingQuadratics = await db.topic.create({
    data: { chapterId: quadratic10.id, name: "Solving Quadratics" },
  });
  const acidsBases = await db.topic.create({
    data: { chapterId: chemistry10.id, name: "Acids and Bases" },
  });

  console.log("Creating questions…");

  await createQuestion({
    key: "lin-easy-1",
    topicId: linearEquations.id,
    type: "mcq",
    prompt: "Solve for x: x + 5 = 12.",
    options: ["5", "6", "7", "8"],
    correctOption: "2",
    explanation: "Subtract 5 from both sides: x = 12 − 5 = 7.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "lin-easy-2",
    topicId: linearEquations.id,
    type: "mcq",
    prompt: "If 2x = 18, what is x?",
    options: ["6", "8", "9", "12"],
    correctOption: "2",
    explanation: "Divide both sides by 2: x = 9.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "lin-moderate-1",
    topicId: linearEquations.id,
    type: "mcq",
    prompt: "Solve 3x − 7 = 14.",
    options: ["5", "7", "8", "21"],
    correctOption: "1",
    explanation: "Add 7: 3x = 21. Divide by 3: x = 7.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "lin-moderate-2",
    topicId: linearEquations.id,
    type: "short",
    prompt: "Solve 2(x − 3) = 10 and show your steps.",
    modelAnswer: "2x − 6 = 10 → 2x = 16 → x = 8.",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "lin-difficult-1",
    topicId: linearEquations.id,
    type: "mcq",
    prompt: "If 5x + 3 = 2x + 18, what is x?",
    options: ["3", "5", "7", "9"],
    correctOption: "1",
    explanation: "Subtract 2x: 3x + 3 = 18 → 3x = 15 → x = 5.",
    marks: 1,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "lin-difficult-2",
    topicId: linearEquations.id,
    type: "long",
    prompt:
      "A father is three times as old as his son. In 12 years, he will be twice as old as his son. Find their present ages.",
    modelAnswer:
      "Let the son's age be x. The father is 3x. In 12 years: 3x + 12 = 2(x + 12). Solving gives x = 12 and 3x = 36. The son is 12 and the father is 36.",
    marks: 4,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "poly-easy-1",
    topicId: polynomials.id,
    type: "mcq",
    prompt: "Which of the following is a polynomial?",
    options: ["x⁻¹", "2x + 3", "1/x", "√x"],
    correctOption: "1",
    explanation: "A polynomial has only non-negative integer powers of x.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "poly-moderate-1",
    topicId: polynomials.id,
    type: "mcq",
    prompt: "What is the degree of 4x³ − 2x + 7?",
    options: ["1", "2", "3", "4"],
    correctOption: "2",
    explanation: "The highest power of x is 3.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "poly-moderate-2",
    topicId: polynomials.id,
    type: "short",
    prompt: "Expand (x + 3)(x − 2).",
    modelAnswer: "x² + x − 6.",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "poly-difficult-1",
    topicId: polynomials.id,
    type: "short",
    prompt: "Factorise x² − 5x + 6.",
    modelAnswer: "(x − 2)(x − 3).",
    marks: 2,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "poly-difficult-2",
    topicId: polynomials.id,
    type: "mcq",
    prompt: "If x − 2 is a factor of x² − kx + 4, what is k?",
    options: ["0", "2", "4", "6"],
    correctOption: "2",
    explanation: "Substitute x = 2: 4 − 2k + 4 = 0 → 8 = 2k → k = 4.",
    marks: 1,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "poly-easy-2",
    topicId: polynomials.id,
    type: "short",
    prompt: "Simplify 3x + 2x − x.",
    modelAnswer: "4x.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });

  await createQuestion({
    key: "fac-easy-1",
    topicId: factorisation.id,
    type: "mcq",
    prompt: "The HCF of 12x² and 18x is:",
    options: ["6x", "6x²", "3x", "12x"],
    correctOption: "0",
    explanation: "HCF of 12 and 18 is 6; the lowest power of x is x.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "fac-moderate-1",
    topicId: factorisation.id,
    type: "mcq",
    prompt: "Factorise 5x + 10.",
    options: ["5(x + 2)", "5(x + 10)", "x(5 + 10)", "5x(1 + 2)"],
    correctOption: "0",
    explanation: "Take out the common factor 5.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "fac-moderate-2",
    topicId: factorisation.id,
    type: "short",
    prompt: "Factorise 9x² − 16.",
    modelAnswer: "(3x − 4)(3x + 4).",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "fac-difficult-1",
    topicId: factorisation.id,
    type: "long",
    prompt: "Factorise completely: 2x² − 8.",
    modelAnswer:
      "Take out 2: 2(x² − 4). Then use the difference of squares: 2(x − 2)(x + 2).",
    marks: 3,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "fac-easy-2",
    topicId: factorisation.id,
    type: "short",
    prompt: "Factorise 7x + 14.",
    modelAnswer: "7(x + 2).",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });

  await createQuestion({
    key: "tri-easy-1",
    topicId: triangles.id,
    type: "mcq",
    prompt: "The sum of the interior angles of a triangle is:",
    options: ["90°", "180°", "270°", "360°"],
    correctOption: "1",
    explanation: "The three interior angles always add up to 180°.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tri-moderate-1",
    topicId: triangles.id,
    type: "short",
    prompt: "In a triangle, two angles are 45° and 65°. Find the third angle.",
    modelAnswer: "180° − (45° + 65°) = 70°.",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tri-moderate-2",
    topicId: triangles.id,
    type: "mcq",
    prompt: "Each angle of an equilateral triangle is:",
    options: ["45°", "60°", "90°", "120°"],
    correctOption: "1",
    explanation: "All three angles are equal, so each is 180° ÷ 3 = 60°.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tri-difficult-1",
    topicId: triangles.id,
    type: "long",
    prompt:
      "Prove that the angles opposite to equal sides of an isosceles triangle are equal.",
    modelAnswer:
      "Let ABC be isosceles with AB = AC. Draw the angle bisector AD of angle A meeting BC at D. In triangles ABD and ACD: AB = AC, angle BAD = angle CAD and AD is common. By SAS, triangle ABD is congruent to triangle ACD, so angle ABD = angle ACD. Therefore the angles opposite the equal sides are equal.",
    marks: 5,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tri-difficult-2",
    topicId: triangles.id,
    type: "mcq",
    prompt:
      "A triangle has sides 6 cm, 8 cm and 10 cm. What type of triangle is it?",
    options: ["Right-angled", "Acute-angled", "Obtuse-angled", "Equilateral"],
    correctOption: "0",
    explanation: "6² + 8² = 36 + 64 = 100 = 10², so it satisfies Pythagoras.",
    marks: 1,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "cir-easy-1",
    topicId: circles.id,
    type: "mcq",
    prompt: "The distance from the centre to any point on a circle is the:",
    options: ["diameter", "radius", "chord", "tangent"],
    correctOption: "1",
    explanation: "Every point on a circle is the radius away from the centre.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "cir-moderate-1",
    topicId: circles.id,
    type: "mcq",
    prompt: "A line that touches a circle at exactly one point is a:",
    options: ["secant", "chord", "tangent", "radius"],
    correctOption: "2",
    explanation: "A tangent meets the circle at exactly one point.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "cir-difficult-1",
    topicId: circles.id,
    type: "short",
    prompt: "State the angle in a semicircle theorem.",
    modelAnswer:
      "The angle subtended by a diameter at any point on the circumference is 90°.",
    marks: 2,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "motion-easy-1",
    topicId: motion.id,
    type: "mcq",
    prompt: "The SI unit of speed is:",
    options: ["m/s", "km/h", "m", "s"],
    correctOption: "0",
    explanation: "Speed is distance divided by time, so the SI unit is m/s.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "motion-moderate-1",
    topicId: motion.id,
    type: "mcq",
    prompt: "A car travels 120 km in 2 hours. Its average speed is:",
    options: ["40 km/h", "60 km/h", "80 km/h", "240 km/h"],
    correctOption: "1",
    explanation: "Average speed = total distance ÷ total time = 120 ÷ 2 = 60 km/h.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "motion-moderate-2",
    topicId: motion.id,
    type: "short",
    prompt: "Define uniform motion.",
    modelAnswer:
      "Uniform motion is motion in which equal distances are covered in equal intervals of time.",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "motion-difficult-1",
    topicId: motion.id,
    type: "short",
    prompt:
      "A body starts from rest and accelerates at 2 m/s² for 5 s. Find its final velocity.",
    modelAnswer: "v = u + at = 0 + (2 × 5) = 10 m/s.",
    marks: 2,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "motion-easy-2",
    topicId: motion.id,
    type: "short",
    prompt: "What is the SI unit of distance?",
    modelAnswer: "The metre (m).",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "force-easy-1",
    topicId: force.id,
    type: "mcq",
    prompt: "Newton's first law is also known as the law of:",
    options: ["inertia", "acceleration", "action-reaction", "gravitation"],
    correctOption: "0",
    explanation:
      "An object stays at rest or in uniform motion unless acted on by a force — the law of inertia.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "force-moderate-1",
    topicId: force.id,
    type: "mcq",
    prompt: "The SI unit of force is:",
    options: ["joule", "newton", "watt", "pascal"],
    correctOption: "1",
    explanation: "Force is measured in newtons (N).",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "force-difficult-1",
    topicId: force.id,
    type: "long",
    prompt: "State Newton's second law of motion and derive F = ma.",
    modelAnswer:
      "Newton's second law states that the rate of change of momentum of a body is directly proportional to the applied force and takes place in the direction of the force. Momentum p = mv. For constant mass, F ∝ dp/dt = m(dv/dt) = ma. Using consistent units gives F = ma.",
    marks: 4,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "cell-easy-1",
    topicId: cells.id,
    type: "mcq",
    prompt: "The basic structural and functional unit of life is the:",
    options: ["tissue", "cell", "organ", "organelle"],
    correctOption: "1",
    explanation: "All living organisms are made of one or more cells.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "cell-moderate-1",
    topicId: cells.id,
    type: "short",
    prompt:
      "Name two structures found in plant cells but not in animal cells.",
    modelAnswer:
      "The cell wall and chloroplasts (a large central vacuole is also typical of plant cells).",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "cell-moderate-2",
    topicId: cells.id,
    type: "mcq",
    prompt: "Which organelle is called the powerhouse of the cell?",
    options: ["nucleus", "ribosome", "mitochondrion", "Golgi apparatus"],
    correctOption: "2",
    explanation: "Mitochondria release energy through cellular respiration.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "cell-difficult-1",
    topicId: cells.id,
    type: "mcq",
    prompt: "Which of the following is absent in a prokaryotic cell?",
    options: ["cell membrane", "ribosomes", "nucleus", "cytoplasm"],
    correctOption: "2",
    explanation:
      "Prokaryotes have no membrane-bound nucleus; their genetic material lies in the cytoplasm.",
    marks: 1,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "tense-easy-1",
    topicId: tenses.id,
    type: "mcq",
    prompt: "Choose the correct form: She ___ to school every day.",
    options: ["go", "goes", "going", "gone"],
    correctOption: "1",
    explanation: "With a third-person singular subject in the present simple, add -s.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tense-moderate-1",
    topicId: tenses.id,
    type: "mcq",
    prompt: "Choose the correct past tense of 'write'.",
    options: ["writed", "wrote", "written", "writing"],
    correctOption: "1",
    explanation: "'Write' is irregular: write → wrote → written.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tense-moderate-2",
    topicId: tenses.id,
    type: "short",
    prompt: "Rewrite in the past continuous: 'They play football.'",
    modelAnswer: "They were playing football.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "tense-difficult-1",
    topicId: tenses.id,
    type: "long",
    prompt:
      "Write a paragraph of 80–100 words about your favourite hobby, using at least three tenses correctly.",
    modelAnswer:
      "Sample: I have always enjoyed reading. Every evening I read for at least thirty minutes, and I usually choose mystery novels. Last month I finished a book that kept me guessing until the final page. While I was reading it, I lost track of time. I will visit the library again next week to find another story. Reading has taught me patience and given me a quiet way to relax after a busy day.",
    marks: 5,
    difficulty: "difficult",
    createdById: admin.id,
  });
  await createQuestion({
    key: "pos-easy-1",
    topicId: partsOfSpeech.id,
    type: "mcq",
    prompt: "Which word is a noun in 'The quick fox jumps'?",
    options: ["quick", "fox", "jumps", "the"],
    correctOption: "1",
    explanation: "'Fox' names a person, place, animal, or thing.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "pos-moderate-1",
    topicId: partsOfSpeech.id,
    type: "mcq",
    prompt: "Identify the adverb: 'She sings beautifully.'",
    options: ["She", "sings", "beautifully", "none"],
    correctOption: "2",
    explanation: "'Beautifully' describes how she sings.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "pos-difficult-1",
    topicId: partsOfSpeech.id,
    type: "short",
    prompt:
      "Identify the part of speech of each word: 'Alas! The old man walked slowly.'",
    modelAnswer:
      "Alas! = interjection; The = article; old = adjective; man = noun; walked = verb; slowly = adverb.",
    marks: 3,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "quad-easy-1",
    topicId: solvingQuadratics.id,
    type: "mcq",
    prompt: "The standard form of a quadratic equation is:",
    options: ["ax + b = 0", "ax² + bx + c = 0", "ax³ + bx² + c = 0", "a/x + b = 0"],
    correctOption: "1",
    explanation: "A quadratic equation has degree 2 and the form ax² + bx + c = 0.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "quad-moderate-1",
    topicId: solvingQuadratics.id,
    type: "mcq",
    prompt: "What are the roots of x² − 5x + 6 = 0?",
    options: ["1 and 6", "2 and 3", "−2 and −3", "5 and 6"],
    correctOption: "1",
    explanation: "(x − 2)(x − 3) = 0, so x = 2 or x = 3.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "quad-moderate-2",
    topicId: solvingQuadratics.id,
    type: "short",
    prompt: "Find the discriminant of x² + 4x + 4 = 0.",
    modelAnswer: "b² − 4ac = 16 − 16 = 0.",
    marks: 2,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "quad-difficult-1",
    topicId: solvingQuadratics.id,
    type: "long",
    prompt:
      "Solve x² − 4x − 12 = 0 by factorisation and verify the roots.",
    modelAnswer:
      "x² − 4x − 12 = (x − 6)(x + 2) = 0, so x = 6 or x = −2. Verification: 6² − 4(6) − 12 = 36 − 24 − 12 = 0 and (−2)² − 4(−2) − 12 = 4 + 8 − 12 = 0.",
    marks: 4,
    difficulty: "difficult",
    createdById: admin.id,
  });

  await createQuestion({
    key: "acid-easy-1",
    topicId: acidsBases.id,
    type: "mcq",
    prompt: "Which of these is an acid?",
    options: ["NaOH", "HCl", "NaCl", "CaCO₃"],
    correctOption: "1",
    explanation: "HCl is hydrochloric acid; the others are a base and two salts.",
    marks: 1,
    difficulty: "easy",
    createdById: admin.id,
  });
  await createQuestion({
    key: "acid-moderate-1",
    topicId: acidsBases.id,
    type: "mcq",
    prompt: "Litmus paper turns ___ in an acid.",
    options: ["blue", "red", "green", "colourless"],
    correctOption: "1",
    explanation: "Acids turn blue litmus red.",
    marks: 1,
    difficulty: "moderate",
    createdById: admin.id,
  });
  await createQuestion({
    key: "acid-difficult-1",
    topicId: acidsBases.id,
    type: "short",
    prompt: "Explain why dilute hydrochloric acid conducts electricity.",
    modelAnswer:
      "Hydrochloric acid ionises in water to produce mobile H⁺ and Cl⁻ ions. These ions carry charge through the solution, so it conducts electricity.",
    marks: 3,
    difficulty: "difficult",
    createdById: admin.id,
  });

  console.log("Creating tests…");

  const practiceQuiz = await db.test.create({
    data: {
      title: "Algebra Basics — Practice Quiz",
      instructions:
        "A short quiz on linear equations, polynomials and factorisation. Choose the best answer for each question.",
      classId: class9.id,
      scopeTopics: {
        create: [
          { topicId: linearEquations.id },
          { topicId: polynomials.id },
          { topicId: factorisation.id },
        ],
      },
      mode: "auto",
      assignmentMode: "class",
      durationMinutes: 15,
      shuffleQuestions: true,
      showAnswers: true,
      totalMarks: 6,
      status: "published",
      publishedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      createdById: admin.id,
      questions: {
        create: [
          { questionId: questionBank["lin-easy-1"].id, position: 0, marks: 1 },
          { questionId: questionBank["lin-easy-2"].id, position: 1, marks: 1 },
          { questionId: questionBank["poly-easy-1"].id, position: 2, marks: 1 },
          { questionId: questionBank["poly-moderate-1"].id, position: 3, marks: 1 },
          { questionId: questionBank["lin-difficult-1"].id, position: 4, marks: 1 },
          { questionId: questionBank["fac-easy-1"].id, position: 5, marks: 1 },
        ],
      },
      assignments: {
        create: class9Students.map((student) => ({ studentId: student.id })),
      },
    },
  });

  const unitTest = await db.test.create({
    data: {
      title: "Algebra Unit Test",
      instructions:
        "Answer all questions. Show your working for short and long answers — your teacher will mark them manually.",
      classId: class9.id,
      scopeTopics: {
        create: [
          { topicId: linearEquations.id },
          { topicId: polynomials.id },
          { topicId: factorisation.id },
          { topicId: triangles.id },
        ],
      },
      mode: "manual",
      assignmentMode: "class",
      durationMinutes: 45,
      shuffleQuestions: true,
      showAnswers: true,
      totalMarks: 16,
      status: "published",
      publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      createdById: admin.id,
      questions: {
        create: [
          { questionId: questionBank["lin-easy-1"].id, position: 0, marks: 1 },
          { questionId: questionBank["lin-moderate-1"].id, position: 1, marks: 1 },
          { questionId: questionBank["lin-moderate-2"].id, position: 2, marks: 2 },
          { questionId: questionBank["poly-moderate-2"].id, position: 3, marks: 2 },
          { questionId: questionBank["poly-difficult-1"].id, position: 4, marks: 2 },
          { questionId: questionBank["lin-difficult-2"].id, position: 5, marks: 4 },
          { questionId: questionBank["tri-easy-1"].id, position: 6, marks: 1 },
          { questionId: questionBank["fac-difficult-1"].id, position: 7, marks: 3 },
        ],
      },
      assignments: {
        create: class9Students.map((student) => ({ studentId: student.id })),
      },
    },
  });

  await db.test.create({
    data: {
      title: "Geometry Checkpoint",
      instructions: "A draft checkpoint on triangles and circles.",
      classId: class9.id,
      scopeTopics: {
        create: [{ topicId: triangles.id }, { topicId: circles.id }],
      },
      mode: "manual",
      assignmentMode: "class",
      durationMinutes: 20,
      shuffleQuestions: false,
      showAnswers: true,
      totalMarks: 4,
      status: "draft",
      createdById: admin.id,
      questions: {
        create: [
          { questionId: questionBank["tri-easy-1"].id, position: 0, marks: 1 },
          { questionId: questionBank["tri-moderate-2"].id, position: 1, marks: 1 },
          { questionId: questionBank["cir-easy-1"].id, position: 2, marks: 1 },
          { questionId: questionBank["cir-moderate-1"].id, position: 3, marks: 1 },
        ],
      },
      assignments: {
        create: class9Students.map((student) => ({ studentId: student.id })),
      },
    },
  });

  await db.test.create({
    data: {
      title: "Motion & Force Quiz",
      instructions:
        "A quick science quiz. Read each question carefully and choose the best answer.",
      classId: class9.id,
      scopeTopics: {
        create: [{ topicId: motion.id }, { topicId: force.id }],
      },
      mode: "auto",
      assignmentMode: "class",
      durationMinutes: 20,
      shuffleQuestions: true,
      showAnswers: true,
      totalMarks: 5,
      status: "published",
      publishedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
      createdById: admin.id,
      questions: {
        create: [
          { questionId: questionBank["motion-easy-1"].id, position: 0, marks: 1 },
          { questionId: questionBank["motion-moderate-1"].id, position: 1, marks: 1 },
          { questionId: questionBank["motion-easy-2"].id, position: 2, marks: 1 },
          { questionId: questionBank["force-easy-1"].id, position: 3, marks: 1 },
          { questionId: questionBank["force-moderate-1"].id, position: 4, marks: 1 },
        ],
      },
      assignments: {
        create: class9Students.map((student) => ({ studentId: student.id })),
      },
    },
  });

  await db.test.create({
    data: {
      title: "Quadratic Equations Test",
      instructions:
        "Answer all questions. The long answer needs a complete method and verification.",
      classId: class10.id,
      scopeTopics: {
        create: [{ topicId: solvingQuadratics.id }],
      },
      mode: "manual",
      assignmentMode: "class",
      durationMinutes: 35,
      shuffleQuestions: false,
      showAnswers: true,
      totalMarks: 8,
      status: "published",
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      createdById: admin.id,
      questions: {
        create: [
          { questionId: questionBank["quad-easy-1"].id, position: 0, marks: 1 },
          { questionId: questionBank["quad-moderate-1"].id, position: 1, marks: 1 },
          { questionId: questionBank["quad-moderate-2"].id, position: 2, marks: 2 },
          { questionId: questionBank["quad-difficult-1"].id, position: 3, marks: 4 },
        ],
      },
      assignments: {
        create: class10Students.map((student) => ({ studentId: student.id })),
      },
    },
  });

  console.log("Creating sample attempts…");

  const quizOrder = [
    "lin-easy-1",
    "lin-easy-2",
    "poly-easy-1",
    "poly-moderate-1",
    "lin-difficult-1",
    "fac-easy-1",
  ];
  const ayeshaCorrect = [true, true, true, false, true, false];
  const quizStarted = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
  const quizSubmitted = new Date(quizStarted.getTime() + 9 * 60 * 1000);
  const quizGraded = new Date(quizSubmitted.getTime() + 45 * 60 * 1000);

  let quizObjective = 0;
  const quizAnswers = quizOrder.map((key, index) => {
    const question = questionBank[key];
    const isCorrect = ayeshaCorrect[index];
    if (isCorrect) quizObjective += question.marks;
    const selectedOption = isCorrect
      ? question.correctOption
      : question.correctOption === "0"
        ? "1"
        : "0";
    return {
      questionId: question.id,
      selectedOption,
      isCorrect,
      autoMarks: isCorrect ? question.marks : 0,
      marksAwarded: isCorrect ? question.marks : 0,
    };
  });

  await db.attempt.create({
    data: {
      testId: practiceQuiz.id,
      studentId: ayesha.id,
      status: "graded",
      questionOrder: JSON.stringify(
        quizOrder.map((key) => questionBank[key].id),
      ),
      startedAt: quizStarted,
      submittedAt: quizSubmitted,
      gradedAt: quizGraded,
      objectiveMarks: quizObjective,
      subjectiveMarks: 0,
      totalMarks: quizObjective,
      maxMarks: 6,
      statsApplied: true,
      answers: { create: quizAnswers },
    },
  });

  for (const [index, key] of quizOrder.entries()) {
    const question = questionBank[key];
    const signal = ayeshaCorrect[index] ? 1 : 0;
    const pValue = computePValue({
      attemptCount: 1,
      signalSum: signal,
      currentDifficulty: question.difficulty,
    });
    await db.question.update({
      where: { id: question.id },
      data: {
        attemptCount: 1,
        signalSum: signal,
        correctCount: signal,
        pValue,
      },
    });
  }

  const unitOrder = [
    "lin-easy-1",
    "lin-moderate-1",
    "lin-moderate-2",
    "poly-moderate-2",
    "poly-difficult-1",
    "lin-difficult-2",
    "tri-easy-1",
    "fac-difficult-1",
  ];
  const unitStarted = new Date(Date.now() - 22 * 60 * 60 * 1000);
  const unitSubmitted = new Date(unitStarted.getTime() + 32 * 60 * 1000);

  const writtenAnswers: Record<string, string> = {
    "lin-moderate-2": "2x - 6 = 10, so 2x = 16 and x = 8.",
    "poly-moderate-2": "x² + x - 6",
    "poly-difficult-1": "(x - 2)(x - 3)",
    "lin-difficult-2": "Son is 12 and father is 36.",
    "fac-difficult-1": "2(x² - 4)",
  };

  const unitAnswers = unitOrder.map((key) => {
    const question = questionBank[key];
    if (question.type === "mcq") {
      const isCorrect = key === "lin-easy-1" || key === "lin-moderate-1";
      return {
        questionId: question.id,
        selectedOption: isCorrect
          ? question.correctOption
          : question.correctOption === "1"
            ? "0"
            : "1",
        isCorrect,
        autoMarks: isCorrect ? question.marks : 0,
        marksAwarded: isCorrect ? question.marks : 0,
      };
    }
    return {
      questionId: question.id,
      answerText: writtenAnswers[key] ?? "",
      isCorrect: null,
      autoMarks: 0,
      marksAwarded: 0,
    };
  });

  await db.attempt.create({
    data: {
      testId: unitTest.id,
      studentId: bilal.id,
      status: "grading",
      questionOrder: JSON.stringify(
        unitOrder.map((key) => questionBank[key].id),
      ),
      startedAt: unitStarted,
      submittedAt: unitSubmitted,
      objectiveMarks: 2,
      subjectiveMarks: 0,
      totalMarks: 0,
      maxMarks: 16,
      statsApplied: false,
      answers: { create: unitAnswers },
    },
  });

  console.log("");
  console.log("Demo data ready.");
  console.log("  Admin   admin@example.com  / Admin@123");
  console.log("  Student ayesha@example.com / Student@123");
  console.log("  Student bilal@example.com  / Student@123");
  console.log("");
  console.log(
    `  ${Object.keys(questionBank).length} questions, 5 tests, 2 sample attempts.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
