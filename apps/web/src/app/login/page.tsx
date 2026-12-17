import { Brand, ThemeToggle } from '@/components/brand';
import { SignIn } from './sign-in';
import { Landscape } from './landscape';

export default function Login() {
  return (
    <main className="flex min-h-dvh bg-card">
      <section className="relative hidden w-[46%] max-w-[860px] flex-col overflow-hidden bg-linear-to-b from-[#083d40] via-[#0d635f] to-[#7bc5ab] px-[5vw] pt-[6vh] text-white lg:flex">
        <Brand inverse />
        <div className="z-10 mt-[14vh]">
          <p className="max-w-xl text-[clamp(42px,4.4vw,80px)] leading-[1.09] font-semibold tracking-[-0.055em]">
            Patient care
            <br />
            starts here<span className="text-teal-200">.</span>
          </p>
          <p className="mt-5 max-w-[360px] text-lg leading-relaxed text-teal-50">
            One place to find and manage your clinic’s patient records.
          </p>
        </div>
        <Landscape />
      </section>
      <section className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-6 pt-5 sm:px-10 sm:pt-8">
          <div className="lg:invisible">
            <Brand />
          </div>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-6 py-10 sm:pb-24">
          <SignIn />
        </div>
      </section>
    </main>
  );
}
