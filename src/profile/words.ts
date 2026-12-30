// The `profile` area's words (UI-03): those of `Acct-01-Profile.dc.html`,
// `Acct-02-Profile-states.dc.html` and `Dlg-03-Change-email.dc.html`, and those of what the boards draw
// with no words, as the spec's Design says.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    profile: 'Profile',
    photo: 'Photo',
    shownBesideName:
      'Shown beside your name to the people you work with. Without one, your initials stand in.',
    uploadPhoto: 'Upload photo',
    photoChanged: 'Photo changed',
    peopleSeePhoto: 'The people you work with see the new photo.',
    photoRemoved: 'Photo removed',
    initialsStandIn: 'Your initials stand in.',
    couldntUploadPhoto: "Couldn't upload the photo",
    couldntRemovePhoto: "Couldn't remove the photo",
    name: 'Name',
    yourName: 'Your name',
    nameChanged: 'Name changed',
    peopleSeeName: 'The people you work with see the new name.',
    renamedElsewhere: 'Your name was changed on another device while you were typing. The latest is shown.',
    nameOfLength: 'Enter a name of 1 to 100 characters.',
    couldntSaveName: "Couldn't save your name",
    tooManyTries: (until: string) => `Too many tries. Try again ${until}.`,
    email: 'Email',
    whereCodesGo: 'Where codes and notices about your account are sent, and what you sign in with.',
    change: 'Change',
    cantBeChanged:
      "It can't be changed here. A new address is confirmed by a code sent to it, and this deployment sends no email.",
    changeEmailAddress: 'Change email address',
    codeGoesToNew: 'A code is sent to the new address. Your address changes once you enter it here.',
    newEmail: 'New email address',
    emailExample: 'you@example.com',
    cancel: 'Cancel',
    sendCode: 'Send code',
    codeSentTo: (email: string) => `A code was sent to ${email}. It works once, for 10 minutes.`,
    codeFromEmail: 'Code from the email',
    codeForm: 'XXXX XXXX XXXX XXXX',
    sendAnother: 'Send another code',
    useDifferent: 'Use a different address',
    changeEmail: 'Change email',
    emailChanged: 'Email address changed',
    nowSignInWith: (email: string) => `You now sign in with ${email}.`,
    addressInUse: 'An account already uses this address.',
    validEmail: 'Enter a valid email address.',
    wrongCode: 'That code is not right. Check it and try again.',
    codeRanOut: 'That code has run out. Send another one.',
    tooManyCodes: (until: string) => `Too many codes were sent to this address. Try again ${until}.`,
    newCodeSent: 'A new code is on its way',
    useNewestEmail: 'Use the newest email. Earlier codes no longer work.',
    couldntSendCode: "Couldn't send the code",
    couldntChangeEmail: "Couldn't change the email address",
  },
});
