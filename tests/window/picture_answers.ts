// The answers of the command `picture` that a window test gives the stand-in for the shell, as the
// stand-in checks them against the copy of the contract (TEST-04): the operation of a picture's
// path, and the check of an answer.

import { checkRefusal, conforms, copy, type Json, objectOf } from './contract';
import type { Reply } from './shell';

/** Why each answer of the command `picture` that a test gave, since they were last given, is one that the copy of the contract doesn't document. */
let undocumented: string[] = [];

/** Gives why each answer of the command `picture` that a test gave since the last call is undocumented ({@link checkPicture}). */
export function undocumentedPictures(): string[] {
  const each = undocumented;
  undocumented = [];
  return each;
}

/** The operations whose answer of 200 is a picture's bytes, which the shell sends for the command `picture` (SHELL-086). */
const PICTURES = ['GET /v1/public/avatars/{avatar_id}', 'GET /v1/public/workspace-pictures/{picture_id}'];

/**
 * The operation of the two whose answer of 200 is a picture's bytes, `GET
 * /v1/public/avatars/{avatar_id}` and `GET /v1/public/workspace-pictures/{picture_id}`, whose path
 * `path` is: the operation's path with, in its parameter's place, a value without `/` that the
 * schema of the parameter in the copy describes, a text of the format `uuid`. Throws where `path`
 * is the path of neither.
 */
export function pictureOperation(path: string): string {
  for (const operation of PICTURES) {
    const [, template = ''] = operation.split(' ');
    const [before = '', name = '', after = ''] = template.split(/\{([a-z_]+)\}/);
    const value = path.slice(before.length, path.length - after.length);
    if (!path.startsWith(before) || !path.endsWith(after) || value === '' || value.includes('/')) {
      continue;
    }
    const item = objectOf(objectOf(objectOf(copy().paths)?.[template])?.get);
    const parameter = (item?.parameters as readonly Json[] | undefined)
      ?.map((each) => objectOf(each))
      .find((each) => each?.in === 'path' && each.name === name);
    if (parameter?.schema === undefined) {
      throw new Error(`the copy names no parameter ${name} of ${operation}`);
    }
    try {
      conforms(parameter.schema, value, `${operation} ${name}`);
    } catch {
      continue;
    }
    return operation;
  }
  throw new Error(`${path} is the path of neither ${PICTURES.join(' nor ')}`);
}

/**
 * Checks `given`, the answer that a test gave the command `picture` of `input`, once it settles,
 * against the copy of the contract (TEST-04). Bytes, and a failure that is an object, are of a path
 * of `GET /v1/public/avatars/{avatar_id}` or of `GET /v1/public/workspace-pictures/{picture_id}`,
 * as {@link pictureOperation} says, since the shell sends a request of no other path (SHELL-086),
 * and a refusal is one that the copy documents for that operation, with its wait and its field
 * errors, as `checkRefusal` in `contract.ts` says. A refusal that holds `checked: false` is checked
 * of its path alone: only a test of what the client does with an answer that the contract doesn't
 * document, TEST-04's exception, gives one, and says so. A text, with which Tauri refuses a path
 * that is no path of a picture (SHELL-086), is checked of nothing. The window takes `given` as it
 * is, and where it fails a check, the reason waits for {@link undocumentedPictures}, of which
 * `removeStandInShell` throws, since the window takes it as a picture that it couldn't read
 * (SHELL-088).
 */
export function checkPicture(input: unknown, given: unknown): void {
  const path = String(Reflect.get(Object(input), 'path'));
  const into = undocumented;
  const checked = (check: () => void): void => {
    try {
      check();
    } catch (why) {
      into.push(`${path}: ${why instanceof Error ? why.message : String(why)}`);
    }
  };
  Promise.resolve(given).then(
    () => checked(() => pictureOperation(path)),
    (failure: unknown) => {
      if (typeof failure !== 'object' || failure === null) {
        return;
      }
      checked(() => {
        const operation = pictureOperation(path);
        const refused = failure as Partial<Extract<Reply, { kind: 'refusal' }>>;
        if (refused.kind === 'refusal' && refused.checked !== false) {
          checkRefusal(operation, Number(refused.status), String(refused.code), {
            ...(refused.retry_after === undefined ? {} : { retry_after: refused.retry_after }),
            ...(refused.errors === undefined ? {} : { errors: refused.errors }),
          });
        }
      });
    },
  );
}
