import type { Processor } from "./processor.ts";

export class SequentialProcessor<T> implements Processor<T> {
  modules: Processor<T>[];

  constructor({ modules }: { modules: Processor<T>[] }) {
    this.modules = modules;
  }

  process(item: T): void | T {
    for (const module of this.modules) {
      if (typeof module.process(item) === "undefined") {
        break;
      }
    }
  }
}
