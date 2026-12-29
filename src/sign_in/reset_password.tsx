// `Screen-07-Reset-password.dc.html`: a new password for the account that uses an email address, set
// with the code of an email to it, `POST /v1/password-resets/confirm`, and another such code,
// `POST /v1/password-resets`.

import type { ReactNode } from 'react';
import { Button, Description, FieldError, Input, Label, Link, TextField } from '../components';
import { Panel, WaitLine } from '../shell';
import { useCapabilities } from '../startup';
import { PasswordField } from './password_field';
import { RecoveryCodeField } from './recovery_code_field';
import { type ResetProps, useReset } from './reset';
import { TermsLine } from './terms';
import { say } from './words';

/**
 * Reset password, of the account that uses `email`, whose button sends the code and the new password,
 * with the authenticator app's code or a recovery code once the API asks for one, and with the version
 * of the terms of service once it asks for that, and shows what the API answered (SIGN_IN-070 to
 * SIGN_IN-076).
 */
export function ResetPassword(props: ResetProps) {
  const reset = useReset(props);
  const { working, until } = reset;
  const terms = useCapabilities().terms_of_service;
  return (
    <Panel>
      <h1 className="type-title">{say.resetPassword}</h1>
      <p className="type-body m-0 text-ink-2 [overflow-wrap:anywhere]">{say.resetCodeSent(props.email)}</p>
      {/* The screen checks nothing that the person typed before it sends it, as UI-05 says. */}
      <form className="flex flex-col gap-5" noValidate onSubmit={reset.submit}>
        <Fields reset={reset} />
        {reset.accepts && terms !== null ? (
          <TermsLine line={say.settingAccepts} isStatus isDisabled={working !== null} />
        ) : null}
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            variant="primary"
            isPending={working === 'reset'}
            isWaiting={until !== null}
            isDisabled={working === 'send'}
          >
            {say.resetPassword}
          </Button>
          {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        </div>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link isWaiting={working === 'send'} isDisabled={working === 'reset'} onPress={reset.sendAnother}>
          {say.sendAnotherCode}
        </Link>
        <Link isDisabled={working !== null} onPress={props.toSignIn}>
          {say.backToSignIn}
        </Link>
      </div>
    </Panel>
  );
}

/** The fields: the code, the new password, and the one of the second factor once it shows, with its link. */
function Fields({ reset }: { readonly reset: ReturnType<typeof useReset> }): ReactNode {
  const { code, password, second, kind, working } = reset;
  const isWaiting = working !== null;
  return (
    <div className="flex flex-col gap-3.5">
      <TextField
        name="code"
        purpose="one-time-code"
        value={code.typed}
        onChange={code.type}
        isWaiting={isWaiting}
        isInvalid={code.error !== null}
        validationBehavior="aria"
        autoFocus
      >
        <Label>{say.codeFromEmail}</Label>
        <Input ref={code.field} placeholder={say.resetCodeForm} spellCheck={false} />
        {code.error === null ? null : <FieldError>{code.error}</FieldError>}
      </TextField>
      <PasswordField
        chosen="new_password"
        value={password.typed}
        onChange={password.type}
        isWaiting={isWaiting}
        error={password.error}
        autoFocus={false}
        inputRef={password.field}
      />
      {kind === 'app' ? (
        <TextField
          name="second_factor_code"
          purpose="one-time-code"
          value={second.typed}
          onChange={second.type}
          isWaiting={isWaiting}
          isInvalid={second.error !== null}
          validationBehavior="aria"
        >
          <Label>{say.authenticatorCode}</Label>
          <Input ref={second.field} placeholder={say.sixDigits} />
          {second.error === null ? (
            <Description>{say.hasTwoStep}</Description>
          ) : (
            <FieldError>{second.error}</FieldError>
          )}
        </TextField>
      ) : null}
      {kind === 'recovery' ? (
        <RecoveryCodeField
          value={second.typed}
          onChange={second.type}
          isWaiting={isWaiting}
          wrong={second.error !== null}
          inputRef={second.field}
        />
      ) : null}
      {kind === 'none' ? null : (
        <div className="flex justify-end">
          <Link isDisabled={isWaiting} onPress={reset.switchKind}>
            {kind === 'app' ? say.useRecoveryCode : say.useApp}
          </Link>
        </div>
      )}
    </div>
  );
}
