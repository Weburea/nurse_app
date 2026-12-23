import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { meansNone, readBloodGroup, readConsents, readInhaler, readVaccines } from "@/lib/import/answers";
import { guessColumns } from "@/lib/import/columns";
import { parseCsv, toTable } from "@/lib/import/csv";
import { guessOrder, longDate, parseDate, parseTimestamp } from "@/lib/import/dates";
import { buildRow, repeatsInFile } from "@/lib/import/rows";
import { namesLookAlike } from "@/lib/people/similar";

const example = toTable(readFileSync("tests/fixtures/parent-form-example.csv", "utf8"));
const map = guessColumns(example.headers, example.rows);
const built = example.rows.map((cells, i) => buildRow(cells, i + 2, map, "mdy"));
const byName = (name: string) => built.find((b) => b.person.fullName === name)!;

describe("reading the CSV file", () => {
  test("quotes, commas and line breaks inside answers", () => {
    expect(parseCsv('a,"b, c","say ""hi""\nthere"\r\n1,2,3\n\n')).toEqual([
      ["a", "b, c", 'say "hi"\nthere'],
      ["1", "2", "3"],
    ]);
  });

  test("the example has 10 rows and every column is matched", () => {
    expect(example.rows).toHaveLength(10);
    for (const key of ["fullName", "sex", "dateOfBirth", "className", "parentName", "parentEmail", "bloodGroup", "conditions", "vaccines", "allergiesAnswer", "allergyDetails", "menstruation", "consents", "asthma", "timestamp"] as const) {
      expect(map[key], key).toBeGreaterThanOrEqual(0);
    }
    expect(map.agreements).toHaveLength(4);
    expect(map.genotype).toBe(-1);
  });
});

describe("dates", () => {
  const today = new Date("2026-12-22T12:00:00Z");

  test("month first (the form) and day first (the notebook)", () => {
    expect(parseDate("02/14/2023", "mdy", today)).toEqual({ status: "ok", iso: "2023-02-14" });
    expect(parseDate("14/02/2023", "dmy", today)).toEqual({ status: "ok", iso: "2023-02-14" });
    expect(longDate("2023-02-14")).toBe("14 February 2023");
  });

  test("impossible dates are flagged, never guessed", () => {
    expect(parseDate("02/30/2019", "mdy", today).status).toBe("impossible");
    expect(parseDate("13/04/2021", "mdy", today).status).toBe("impossible");
    expect(parseDate("01/01/2030", "mdy", today).status).toBe("impossible");
    expect(parseDate("last spring", "mdy", today).status).toBe("unreadable");
    expect(parseDate("", "mdy", today).status).toBe("blank");
  });

  test("guessing the order from the column", () => {
    expect(guessOrder(["02/14/2023", "11/03/2020"])).toBe("mdy");
    expect(guessOrder(["14/02/2023"])).toBe("dmy");
    expect(guessOrder(["01/02/2023"])).toBeNull();
  });

  test("the form's timestamp is read as Lagos time", () => {
    expect(parseTimestamp("8/14/2026 14:59:03", "mdy")).toBe("2026-08-14T14:59:03+01:00");
  });
});

describe("answers", () => {
  test("None and No are recorded answers; blank is not recorded", () => {
    expect(meansNone("None")).toBe(true);
    expect(meansNone("No but I understand that the school should be notified")).toBe(true);
    expect(meansNone("N/A")).toBe(true);
    expect(meansNone("")).toBe(false);
    expect(meansNone("Peanuts")).toBe(false);
  });

  test("blood group, including the parent's Not Known", () => {
    expect(readBloodGroup("A positive")).toBe("A+");
    expect(readBloodGroup("O-")).toBe("O-");
    expect(readBloodGroup("Not Known")).toBe("unknown");
    expect(readBloodGroup("")).toBeNull();
    expect(readBloodGroup("type 2")).toBe("unclear");
  });

  test("immunisations", () => {
    expect(readVaccines("")).toBeNull();
    expect(readVaccines("None of the Above")).toEqual([]);
    expect(readVaccines("All of the Above")).toHaveLength(10);
    expect(readVaccines("MMR (or separate), Polio")).toEqual(["MMR", "Polio"]);
  });

  test("unticked medicine boxes count as refused, a blank answer as not recorded", () => {
    expect(readConsents("Paracetamol syrup")).toMatchObject({
      "Paracetamol syrup": "allowed",
      "Paracetamol tablets": "refused",
      "Cough sweets and throat lozenges": "refused",
    });
    expect(readConsents("None of the above")["Paracetamol syrup"]).toBe("refused");
    expect(readConsents("")["Paracetamol syrup"]).toBe("not_recorded");
  });

  test("asthma inhaler", () => {
    expect(readInhaler("I consent to the emergency asthma inhaler being administered").answer).toBe("allowed");
    expect(readInhaler("I do not consent to my child being treated").answer).toBe("refused");
    expect(readInhaler("My child has not been diagnosed with asthma.").answer).toBe("not_recorded");
    expect(readInhaler("Other: inhaler kept at home").unclear).toBe(true);
  });
});

describe("rows from the example file", () => {
  test("a complete form with None answers keeps None, not blank", () => {
    const amaka = byName("Amaka Testperson").person;
    expect(amaka).toMatchObject({
      sex: "F",
      dateOfBirth: "2023-02-14",
      className: "Toddler Class",
      bloodGroup: "A+",
      conditions: "None",
      allergyStatus: "none",
      prescriptions: "None",
      surgeries: "None",
      menstruation: "no",
      agreementsAccepted: true,
      parentEmail: "amaka.parent@example.com",
    });
  });

  test("allergy details are kept in the parent's words", () => {
    const chinedu = byName("Chinedu Example").person;
    expect(chinedu.allergyStatus).toBe("listed");
    expect(chinedu.allergyNotes).toContain("Give antihistamine");
    expect(chinedu.consents["Emergency asthma inhaler"]).toBe("allowed");
    expect(chinedu.physicianPhone).toBe("+234 800 000 1111");
    expect(chinedu.vaccines).toEqual(["MMR", "Polio", "BCG"]);
  });

  test("a form left completely blank stays Not recorded everywhere", () => {
    const bisi = byName("Bisi Invented");
    expect(bisi.person).toMatchObject({
      allergyStatus: "not_recorded",
      conditions: null,
      bloodGroup: null,
      vaccines: null,
      prescriptions: null,
      agreementsAccepted: null,
    });
    expect(bisi.person.consents["Paracetamol syrup"]).toBe("not_recorded");
    expect(bisi.blanks).toBeGreaterThan(20);
  });

  test("problems are flagged", () => {
    const errorsFor = (name: string) => byName(name).issues.filter((i) => i.level === "error");
    expect(errorsFor("Zara Demo")[0].message).toMatch(/not possible/);
    expect(errorsFor("Femi Sample")[0].message).toMatch(/not possible/);
    const noName = built.find((b) => b.person.fullName === "")!;
    expect(noName.issues[0]).toMatchObject({ level: "error", message: expect.stringMatching(/No name/) });
    expect(byName("Kunle Fictional").issues.map((i) => i.message).join(" ")).toMatch(/Gender .* unclear/);
    expect(byName("Toby Sample").person.bloodGroup).toBe("unknown");
    expect(byName("Kunle Fictional").person.agreementsAccepted).toBe(false);
  });

  test("the same child twice in one file is spotted", () => {
    const repeats = repeatsInFile(built, namesLookAlike);
    const ifeoma = built.filter((b) => namesLookAlike(b.person.fullName, "Ifeoma Placeholder"));
    expect(ifeoma).toHaveLength(2);
    expect(repeats.get(ifeoma[0].person.rowNumber)).toEqual([ifeoma[1].person.rowNumber]);
  });
});
