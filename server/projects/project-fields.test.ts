import { describe, expect, it } from "vitest";
import { toProjectFields } from "./project-fields";

describe("toProjectFields", () => {
  it("keeps option order; a field without options has none", () => {
    const fields = toProjectFields({
      nodes: [
        { id: "F1", name: "Title", dataType: "TITLE" },
        {
          id: "F2",
          name: "Status",
          dataType: "SINGLE_SELECT",
          options: [
            { id: "o2", name: "Doing", color: "YELLOW" },
            { id: "o1", name: "Backlog", color: "GRAY" },
          ],
        },
        { name: "no id" },
        { id: "F3", name: "Future", dataType: "SOMETHING_NEW" },
      ],
    });
    expect(fields.map((field) => field.name)).toEqual(["Title", "Status", "Future"]);
    expect(fields[0]?.options).toEqual([]);
    expect(fields[1]?.options.map((option) => option.name)).toEqual(["Doing", "Backlog"]);
    expect(fields[2]?.dataType).toBe("SOMETHING_NEW");
  });
});
