import { RequestMethod, type Type } from '@nestjs/common';

/** Helpers for the parts of the site that sit behind a switch (ลานสนทนา, ห้องสนทนาสด). */
export const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

/** Runs `fn` (starting an app, mostly) with these env values and puts the old ones back. */
export async function withEnv<T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(before))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
}

/** Every route of these controllers, read from the code so a new one cannot be forgotten in a test. */
export const routesOf = (controllers: Type[]) =>
  controllers.flatMap((ctrl) => {
    const prefix = Reflect.getMetadata('path', ctrl) as string;
    const proto = ctrl.prototype as unknown as Record<string, object>;
    return Object.getOwnPropertyNames(proto)
      .filter((n) => n !== 'constructor' && Reflect.hasMetadata('path', proto[n]!))
      .map((n) => {
        const path = (Reflect.getMetadata('path', proto[n]!) as string).replace(/^\/$/, '');
        const method = RequestMethod[Reflect.getMetadata('method', proto[n]!) as number]!;
        return {
          method: method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete',
          url: `/v1/${prefix}${path && `/${path}`}`.replace(/:[a-zA-Z]+/g, 'some-id'),
        };
      });
  });
