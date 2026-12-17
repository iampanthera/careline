import { CallHandler, ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { of } from 'rxjs';
import { ChaosInterceptor } from './chaos.interceptor';

function run(enabled = true, bypass = false) {
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ get: () => (bypass ? 'true' : undefined) }) }),
  } as unknown as ExecutionContext;
  const next: CallHandler = { handle: jest.fn(() => of('ok')) };
  return { next, result: new ChaosInterceptor({ chaosEnabled: enabled }).intercept(context, next) };
}

afterEach(() => jest.restoreAllMocks());
it('bypasses both delay and failure for tests or disabled chaos', async () => {
  const random = jest.spyOn(Math, 'random');
  for (const { result, next } of [run(false), run(true, true)]) {
    await result;
    expect(next.handle).toHaveBeenCalledTimes(1);
  }
  expect(random).not.toHaveBeenCalled();
});
it('rejects a simulated failure before handing off to a write', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  const { result, next } = run();
  await expect(result).rejects.toThrow(ServiceUnavailableException);
  expect(next.handle).not.toHaveBeenCalled();
});
it('passes through at the 10 percent boundary', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.1);
  const { result, next } = run();
  await result;
  expect(next.handle).toHaveBeenCalledTimes(1);
});
