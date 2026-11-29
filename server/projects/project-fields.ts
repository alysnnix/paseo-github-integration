import type { ProjectField } from "../../shared/projects";
import { nodesOf } from "../github/graphql";
import { asNode } from "./project-items";

/** A field id out of a `{ id }` node, or null. */
export function idOf(value: unknown): string | null {
  const id = asNode(value)?.id;
  return typeof id === "string" ? id : null;
}

function optionsOf(value: unknown): ProjectField["options"] {
  const options: ProjectField["options"] = [];
  if (!Array.isArray(value)) return options;
  for (const raw of value) {
    const option = asNode(raw);
    const id = idOf(option);
    if (option === null || id === null || typeof option.name !== "string") continue;
    options.push({ id, name: option.name, color: typeof option.color === "string" ? option.color : "" });
  }
  return options;
}

/**
 * The project's fields in GitHub's order, each with its `dataType` and, for a
 * single select, its options in the order the project declares them. A node
 * without an id or a name is skipped.
 */
export function toProjectFields(connection: unknown): ProjectField[] {
  const fields: ProjectField[] = [];
  for (const raw of nodesOf(connection)) {
    const node = asNode(raw);
    const id = idOf(node);
    if (node === null || id === null || typeof node.name !== "string") continue;
    fields.push({
      id,
      name: node.name,
      dataType: typeof node.dataType === "string" ? node.dataType : "",
      options: optionsOf(node.options),
    });
  }
  return fields;
}
