// The `startup` area's part of the window: the start-up screen, the capabilities and the session
// that the start read, which it reads again where the stream, the shell or an area says so, and
// which an area's answer, such as a sign-in's or a sign-out's, changes, and the frames of the
// stream, which it gives each area that asks for them.
//
// This is the area's index file (ARCH-10).

export type { ReadAgainEnd } from './reads';
export {
  Start,
  useCapabilities,
  useFrames,
  useHoldSession,
  useReadCapabilitiesAgain,
  useReadSessionAgain,
  useSession,
} from './start';
