import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

/** Fails the build when code crosses a layer boundary. Rules are described in README.md. */
const SRC = path.resolve(import.meta.dirname, "../src");

type Import = { file: string; target: string; typeOnly: boolean };

const imports: Import[] = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
  .flatMap((file) =>
    [
      ...readFileSync(path.join(SRC, file), "utf8").matchAll(
        /(?:^|\n)(?:import|export)(\s+type)?\s(?:[^;"]*\sfrom\s+)?"([^"]+)"/g,
      ),
    ].map(([, typeOnly, target = ""]) => ({
      typeOnly: typeOnly !== undefined,
      file,
      target: target.startsWith("@/")
        ? target.slice(2)
        : target.startsWith(".")
          ? path.posix.join(path.posix.dirname(file), target)
          : `npm:${target}`,
    })),
  );

const moduleOf = (value: string) => /^modules\/([^/]+)/.exec(value)?.[1];
const isContract = (target: string) => /^modules\/[^/]+\/contract$/.test(target);

const rules: Record<string, (i: Import) => boolean> = {
  "shared depends on nothing above it, except the type of the API": ({ file, target, typeOnly }) =>
    file.startsWith("shared/") &&
    !(typeOnly && target === "server/trpc/root") &&
    /^(app|features|modules|server)\//.test(target),
  "features reach the server only through contracts and the API": ({ file, target }) =>
    file.startsWith("features/") &&
    (/^(app|server)\//.test(target) || (target.startsWith("modules/") && !isContract(target))),
  "modules use each other through index or contract": ({ file, target }) => {
    const [from, to] = [moduleOf(file), moduleOf(target)];
    if (!to || from === to) return false;
    return target !== `modules/${to}` && !isContract(target);
  },
  "modules do not know the web framework": ({ file, target }) =>
    file.startsWith("modules/") &&
    (/^(app|features|server\/(http|trpc))\//.test(target) ||
      /^npm:(next|react|@tanstack|@trpc)/.test(target)),
  "domain rules stay pure": ({ file, target }) =>
    /^modules\/[^/]+\/domain$/.test(file.replace(/\.ts$/, "")) &&
    !isContract(target) &&
    !target.startsWith("shared/lib/"),
  "only repositories touch tables": ({ file, target }) =>
    target === "server/db/schema" &&
    !/^(modules\/[^/]+\/repository|server\/db\/client)\.ts$/.test(file),
  "pages and endpoints do not query the database": ({ file, target }) =>
    file.startsWith("app/") && target.startsWith("server/db"),
};

it.each(Object.entries(rules))("%s", (_name, broken) => {
  expect(imports.filter(broken).map((i) => `${i.file} -> ${i.target}`)).toEqual([]);
});

it("reads the source tree", () => expect(imports.length).toBeGreaterThan(50));
