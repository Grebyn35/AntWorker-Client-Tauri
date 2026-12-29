// The deployment's terms of service, as the screens before the app speak of them: their opening in the
// system's browser, at the capabilities' address (SEC-07, ADR-0045), and the line that says what
// accepts them, with its link.

import { Link } from '../components';
import { openTerms, toastFailed } from '../shell';
import { LineWithLink } from './line_with_link';
import { say } from './words';

/** Has the shell open the terms of service, and shows the toast where it fails (SIGN_IN-049). */
export function readTheTerms(): void {
  openTerms().catch(() => toastFailed(say.couldntOpenTerms, say.nothingChanged));
}

/** What {@link TermsLine} takes. */
interface TermsLineProps {
  /** The words of the line, which take the words of the link. */
  readonly line: (link: string) => string;
  /** Whether the line appears, or comes to say another thing, after an answer, which a screen reader then hears as a status. */
  readonly isStatus: boolean;
  /** Whether the line stands in stronger text, as one that says that the terms changed. */
  readonly isStrong?: boolean;
  /** Whether the link takes no press, as while a request of the screen is under way. */
  readonly isDisabled: boolean;
}

/** The line that says what accepts the terms of service, whose link opens them (SIGN_IN-061, SIGN_IN-074, SIGN_IN-083). */
export function TermsLine({ line, isStatus, isStrong = false, isDisabled }: TermsLineProps) {
  return (
    <p
      {...(isStatus ? { role: 'status' } : {})}
      className={`type-table m-0 ${isStrong ? 'text-ink' : 'text-ink-2'}`}
    >
      <LineWithLink
        line={line}
        link={
          <Link isDisabled={isDisabled} onPress={readTheTerms}>
            {say.termsOfService}
          </Link>
        }
      />
    </p>
  );
}
