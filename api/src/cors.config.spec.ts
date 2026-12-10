import { createCorsOptions, parseCorsOrigins } from './cors.config';

function evaluateOrigin(
  options: ReturnType<typeof createCorsOptions>,
  origin: string | undefined,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (typeof options.origin !== 'function') {
      reject(new Error('Expected custom origin callback'));
      return;
    }

    options.origin(origin, (err, allowed) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(Boolean(allowed));
    });
  });
}

describe('cors.config', () => {
  it('parses comma-separated origins and strips whitespace and trailing slashes', () => {
    expect(
      parseCorsOrigins(
        ' http://localhost:5173/ , https://library.example.com/ , ',
      ),
    ).toEqual(['http://localhost:5173', 'https://library.example.com']);
  });

  it('allows explicitly configured origins and rejects unknown origins', async () => {
    const options = createCorsOptions(
      'http://localhost:5173,https://app.example.com',
      'production',
    );

    await expect(
      evaluateOrigin(options, 'http://localhost:5173'),
    ).resolves.toBe(true);
    await expect(
      evaluateOrigin(options, 'https://app.example.com/'),
    ).resolves.toBe(true);
    await expect(
      evaluateOrigin(options, 'https://evil.example.com'),
    ).resolves.toBe(false);
    await expect(evaluateOrigin(options, undefined)).resolves.toBe(true);
  });

  it('defaults to local dev origins outside production and denies browser origins in production when unset', async () => {
    const devOptions = createCorsOptions(undefined, 'development');
    await expect(
      evaluateOrigin(devOptions, 'http://localhost:5173'),
    ).resolves.toBe(true);

    const prodOptions = createCorsOptions(undefined, 'production');
    await expect(
      evaluateOrigin(prodOptions, 'http://localhost:5173'),
    ).resolves.toBe(false);
    await expect(evaluateOrigin(prodOptions, undefined)).resolves.toBe(true);
  });
});
