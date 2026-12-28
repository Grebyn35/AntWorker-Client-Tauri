// The `startup` area's part of the window: the start-up screen, also while the reads that the
// window's frame shows are under way, the capabilities and the session that the start read, which
// it reads again where `reads.ts` says, and which an area's answer, such as a sign-in's or a
// sign-out's, changes, the end of that session, of which it tells each area that asks, the frames of
// the stream, which it gives each area that asks for them, and whether the area's part of the shell
// reconnects the stream.
//
// This is the area's index file (ARCH-10).

export type { ReadAgainEnd } from './reads';
export { useReconnecting } from './reconnecting';
export {
  Start,
  useCapabilities,
  useFrames,
  useHoldSession,
  useReadCapabilitiesAgain,
  useReadSessionAgain,
  useSession,
  useUntilSessionEnds,
} from './start';
export { Waits } from './waits';
